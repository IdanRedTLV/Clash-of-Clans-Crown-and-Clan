import { TROOPS, type TroopKind } from '../game/data';
import type { GameModel } from '../game/model';
import { isSiege, superOriginal } from '../game/special-troops';
import { prepareSiegeCargo, siegeCargoCapacity, type SiegeCargoEntry } from '../game/siege-cargo';
import { TROOP_ORDER } from './army-roster';

const regularTroops = TROOP_ORDER.filter((kind) => !isSiege(kind) && !superOriginal(kind));
const regularSet = new Set(regularTroops);

/** This is a local practice loadout, not donated siege or Clan Castle inventory. */
function cargoGate(model: GameModel) {
  const castle = model.clanCastle;
  const castleLevel = castle?.level ?? 0;
  const capacity = siegeCargoCapacity(castleLevel);
  const issue = model.battle
    ? 'Return to your village before preparing cargo.'
    : !castle || !castle.hp || !capacity
      ? 'A completed Clan Castle is required.'
      : !model.siegeCount
        ? 'Prepare a Siege Machine in your army first.'
        : '';
  return { castleLevel, capacity, issue };
}
export const canOpenPracticeCargo = (model: GameModel) => !cargoGate(model).issue;

export function practiceCargoView(model: GameModel, draft: readonly SiegeCargoEntry[]) {
  const { castleLevel, capacity, issue } = cargoGate(model);
  const counts = new Map<TroopKind, number>();
  let invalid = false;
  for (const entry of draft) {
    if (!regularSet.has(entry.kind) || !Number.isSafeInteger(entry.count) || entry.count < 1) {
      invalid = true;
      continue;
    }
    if (counts.has(entry.kind)) invalid = true;
    counts.set(entry.kind, (counts.get(entry.kind) ?? 0) + entry.count);
  }
  const housing = [...counts].reduce((sum, [kind, count]) => sum + TROOPS[kind].space * count, 0);
  const troopCount = [...counts.values()].reduce((sum, count) => sum + count, 0);
  const free = Math.max(0, capacity - housing);
  const over = Math.max(0, housing - capacity);
  const rows = regularTroops.flatMap((kind) => {
    const count = counts.get(kind) ?? 0;
    const locked = model.troopTrainingIssue(kind);
    if (locked && !count) return [];
    const { name, space } = TROOPS[kind];
    const addReason =
      issue || locked?.message || (space > free ? `Needs ${space} housing; ${free} free.` : '');
    return [
      {
        kind,
        name,
        space,
        count,
        level: model.troopLevel(kind),
        available: !locked,
        lockReason: locked?.message ?? '',
        addReason,
        canAdd: !addReason,
        canRemove: count > 0 && !model.battle,
      },
    ];
  });
  const stale = rows.find((row) => row.count && !row.available);
  const troops = rows
    .filter((row) => row.count)
    .map(({ kind, level, count }) => ({ kind, level, count }));
  const setup =
    !issue && !invalid && !stale && !over && troops.length
      ? prepareSiegeCargo({ castleLevel, troops })
      : undefined;
  const status =
    issue ||
    (invalid ? 'Clear the invalid cargo selection.' : '') ||
    (stale ? `${stale.name} is no longer available. Remove it from cargo.` : '') ||
    (over ? `Cargo is ${over} housing over capacity. Remove troops.` : '') ||
    (!rows.some((row) => row.available) ? 'No regular troops are unlocked.' : '') ||
    (!troopCount ? 'Add troops to prepare your cargo.' : '') ||
    (!setup ? 'Check the cargo selection before starting.' : 'Ready to start practice.');
  return {
    castleLevel,
    capacity,
    housing,
    troopCount,
    free,
    over,
    percent: capacity ? Math.min(100, Math.max(0, (housing / capacity) * 100)) : 0,
    capacityState: over
      ? 'over'
      : capacity && housing === capacity
        ? 'full'
        : housing
          ? 'partial'
          : 'empty',
    issue,
    status,
    rows,
    setup,
    canStart: !!setup,
    canClear: draft.length > 0 && !model.battle,
    sieges: TROOP_ORDER.filter((kind) => isSiege(kind) && model.state.army[kind] > 0).map(
      (kind) => ({
        kind,
        name: TROOPS[kind].name,
        count: model.state.army[kind],
        level: model.armyLevel(kind),
      }),
    ),
  };
}

/** The same current-state gate drives displayed buttons and dispatch. Never mutate the home army. */
export function changePracticeCargo(
  model: GameModel,
  draft: readonly SiegeCargoEntry[],
  kind: TroopKind,
  add: boolean,
): SiegeCargoEntry[] | null {
  const row = practiceCargoView(model, draft).rows.find((candidate) => candidate.kind === kind);
  if (!row || (add ? !row.canAdd : !row.canRemove)) return null;
  const count = row.count + (add ? 1 : -1);
  const remaining = draft.filter((entry) => entry.kind !== kind);
  return count ? [...remaining, { kind, level: row.level, count }] : remaining;
}
