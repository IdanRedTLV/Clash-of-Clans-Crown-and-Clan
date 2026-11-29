import { BUILDINGS, isDefense, isTrap } from '../game/data';
import {
  nativeBuildings,
  nativeDefendingHeroes,
  NATIVE_CAMPAIGN,
  nativeCampaignPending,
} from '../game/native-campaign';
import { NPC_BUILDINGS } from '../game/npc-buildings';
import { builderHutWeapon } from '../game/builder-hut-stats';
import { goblinWeaponFor } from '../game/late-goblin-buildings-stats';
import { campaignResourceKeys, campaignAmount } from '../game/campaign-loot';
import { campaignStageView } from './campaign-view';
import type { Building, GameModel } from '../game/model';

/** Only defenses visible in the scouting layout (no concealed Teslas or trap counts). */
export function visibleScoutDefense(b: Building) {
  return (
    b.kind !== 'tesla' &&
    !isTrap(b.kind) &&
    !!(
      isDefense(b.kind) ||
      (b.kind === 'builder' && !b.npc && builderHutWeapon(b.level)) ||
      goblinWeaponFor(b)
    )
  );
}
function defenseMode(b: Building): string | null {
  if (b.kind === 'xbow') return b.xbowMode === 'both' ? 'Ground & air' : 'Ground';
  if (b.kind === 'inferno') return b.infernoMode === 'multi' ? 'Multi-target' : 'Single-target';
  if (b.kind === 'multigeartower') return b.gearMode === 'fast' ? 'Fast attack' : 'Long range';
  if (b.kind === 'spelltower') {
    const mode = b.spellMode ?? b.spellTowerWeapon ?? 'rage';
    return mode[0].toUpperCase() + mode.slice(1);
  }
  return null;
}
function readScoutDefenses(index: number) {
  if (!NATIVE_CAMPAIGN[index] || nativeCampaignPending(index)) return [];
  const groups = new Map<
    string,
    { name: string; count: number; levels: Map<number, number>; modes: Map<string, number> }
  >();
  for (const b of nativeBuildings(index)) {
    if (!visibleScoutDefense(b)) continue;
    const label =
      (b.npc ? NPC_BUILDINGS[b.npc].name : BUILDINGS[b.kind].name) +
      (b.geared ? (b.kind === 'archertower' ? ' · Fast Attack' : ' · Burst mode') : '');
    const group = groups.get(label) ?? {
      name: label,
      count: 0,
      levels: new Map(),
      modes: new Map(),
    };
    group.count++;
    group.levels.set(b.level, (group.levels.get(b.level) ?? 0) + 1);
    const mode = defenseMode(b);
    if (mode) group.modes.set(mode, (group.modes.get(mode) ?? 0) + 1);
    groups.set(label, group);
  }
  return [...groups.values()]
    .map((group) => ({
      name: group.name,
      count: group.count,
      levels: [...group.levels]
        .sort(([a], [b]) => a - b)
        .map(([level, count]) => ({ level, count })),
      modes: [...group.modes].map(([mode, count]) => ({ mode, count })),
    }))
    .sort((a, b) => b.count - a.count);
}
const defenseCache = new Map<number, ReturnType<typeof readScoutDefenses>>();
export function scoutDefenseSummary(index: number) {
  let rows = defenseCache.get(index);
  if (!rows) {
    rows = readScoutDefenses(index);
    defenseCache.set(index, rows);
  }
  return rows;
}
export function scoutView(model: GameModel, index: number) {
  if (!Number.isInteger(index) || !NATIVE_CAMPAIGN[index]) return null;
  const row = campaignStageView(model, index),
    { gate, drill, score, loot } = row;
  const payout = model.campaignLootRoom(index, 'goblin-v1');
  const rewards = campaignResourceKeys(loot).map((kind) => ({
    kind,
    remaining: campaignAmount(loot, kind),
    held: model.state[kind],
    capacity: model.resourceCap(kind),
    room: Math.max(0, Math.floor(model.resourceCap(kind) - model.state[kind])),
    fits: campaignAmount(payout, kind),
    excess: campaignAmount(loot, kind) - campaignAmount(payout, kind),
  }));
  const state = model.battle
    ? 'battle'
    : gate.pending
      ? 'pending'
      : !gate.open
        ? 'locked'
        : !drill && !model.armyReady
          ? 'prepare'
          : 'ready';
  const heroSetups = drill ? drill.heroes : model.heroSetups();
  return {
    row,
    rewards,
    state,
    canAttack: state === 'ready',
    canPrepare: state === 'prepare' || (state === 'ready' && !drill),
    canGuide: state === 'ready' && !!drill?.steps.length && score > 0,
    automaticGuide: !!drill?.steps.length && !score,
    army: {
      housing: model.armySize,
      capacity: model.capacity,
      spellHousing: model.spellHousing,
      spellCapacity: model.spellCapacity,
      siege: model.siegeCount,
      heroes: heroSetups,
    },
    overflow: rewards.some((r) => r.excess > 0),
    defenses: scoutDefenseSummary(index),
    defendingHeroes: gate.pending ? [] : nativeDefendingHeroes(index),
  };
}
