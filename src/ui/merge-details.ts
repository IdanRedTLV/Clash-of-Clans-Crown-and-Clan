import { BUILDINGS } from '../game/data';
import type { Building, GameModel } from '../game/model';
import { mergeInputs, mergeQuote, type MergeInput, type MergedKind } from '../game/native-merges';

export type MergeInputState = 'ready' | 'missing' | 'level' | 'gear' | 'working' | 'constructing';
export interface MergeInputView {
  requirement: MergeInput;
  building?: Building;
  state: MergeInputState;
  notes: string[];
}

function eligible(building: Building, input: MergeInput) {
  return (
    building.kind === input.kind &&
    building.level >= input.level &&
    !!building.geared === input.geared &&
    !building.constructing &&
    !building.upgradeEnd
  );
}

/** Track each requirement separately, never assigning the same owned defense twice. */
export function mergeInputViews(model: GameModel, kind: MergedKind): MergeInputView[] {
  const pool = [...model.state.buildings].sort((a, b) => a.id - b.id);
  const used = new Set<number>();
  // Allocate all eligible inputs first, in the exact unanchored model order.
  const rows = mergeInputs(kind).map((requirement) => {
    const building = pool.find((b) => !used.has(b.id) && eligible(b, requirement));
    if (building) used.add(building.id);
    return { requirement, building };
  });
  return rows.map(({ requirement, building }) => {
    if (building)
      return { requirement, building, state: 'ready', notes: ['Completed and eligible'] };
    // When a slot is incomplete, surface the nearest distinct owned candidate to locate.
    const candidate = pool
      .filter((b) => b.kind === requirement.kind && !used.has(b.id))
      .sort(
        (a, b) =>
          Number(!!b.geared === requirement.geared) - Number(!!a.geared === requirement.geared) ||
          b.level - a.level ||
          Number(!!a.upgradeEnd || !!a.constructing) - Number(!!b.upgradeEnd || !!b.constructing) ||
          a.id - b.id,
      )[0];
    if (!candidate)
      return {
        requirement,
        state: 'missing',
        notes: [`No additional ${BUILDINGS[requirement.kind].name} available`],
      };
    used.add(candidate.id);
    const notes: string[] = [];
    if (candidate.constructing) notes.push('Under construction');
    else if (candidate.upgradeEnd) notes.push('Upgrade or gear-up in progress');
    if (candidate.level < requirement.level) notes.push(`Needs level ${requirement.level}`);
    if (!!candidate.geared !== requirement.geared)
      notes.push(requirement.geared ? 'Gear-up required' : 'Requires a non-geared defense');
    const state = candidate.constructing
      ? 'constructing'
      : candidate.upgradeEnd
        ? 'working'
        : !!candidate.geared !== requirement.geared
          ? 'gear'
          : 'level';
    return { requirement, building: candidate, state, notes };
  });
}

/** Match the model's resource and storage check, including already-held legacy balances. */
export function mergeFundingView(model: GameModel, kind: MergedKind) {
  const quote = mergeQuote(kind);
  const balance = model.state[quote.resource],
    capacity = model.resourceCap(quote.resource);
  const missing = Math.max(0, quote.cost - balance);
  const state = !missing ? 'ready' : quote.cost > capacity ? 'storage' : 'short';
  const currency =
    quote.resource === 'gold' ? 'Gold' : quote.resource === 'elixir' ? 'Elixir' : 'Dark elixir';
  return { quote, balance, capacity, missing, state, currency };
}

export function mergeDetailsView(model: GameModel, kind: MergedKind) {
  const candidates = model.mergeCandidates(kind),
    quote = mergeQuote(kind);
  const placed = model.state.buildings.filter((b) => b.kind === kind);
  return {
    ...candidates,
    quote,
    requirements: mergeInputViews(model, kind),
    completed: placed.filter((b) => !b.constructing).length,
    constructing: placed.filter((b) => b.constructing).length,
    count: placed.length,
    limit: model.maxCount(kind),
    freeBuilders: Math.max(0, model.builders - model.busy),
    funding: mergeFundingView(model, kind),
  };
}
