import {
  CRAFTED_KINDS,
  craftedArtTier,
  craftedLevel,
  craftedStats,
  moduleUpgrade,
  type CraftedKind,
  type ModuleLevels,
} from '../game/crafted-defenses';
import { resourceGems } from '../game/gem-costs';
import type { Building, GameModel } from '../game/model';

export const craftingLevels = (b: Building, kind: CraftedKind): ModuleLevels =>
  b.craftedModules?.[kind] ?? [1, 1, 1];

export type CraftingModuleState =
  'running' | 'maximum' | 'gate' | 'station-busy' | 'builders' | 'storage' | 'short' | 'ready';

const number = (value: number) => value.toLocaleString('en-US');

/** The visible value of one module, projected by the same stats used by battle. */
export function craftingModuleValue(kind: CraftedKind, module: number, level: number) {
  const levels: ModuleLevels = [1, 1, 1];
  levels[module] = level;
  const s = craftedStats(kind, levels);
  if (module === 0) return `${number(s.hp)} hitpoints`;
  if (module === 1)
    return `${number(s.damage)} per ${kind === 'candle' ? 'flame' : kind === 'hunter' ? 'card' : 'cake'}`;
  if (kind === 'candle') return `${s.stageStarts![0]}s to 4 flames · ${s.stageStarts![1]}s to 3`;
  if (kind === 'hunter') return `Poison level ${s.poisonLevel}`;
  return `${number(s.bombDamage!)} explosion damage`;
}

/** Upgrade eligibility and funding are separate; a shortage can use the existing gem offer. */
export function craftingModuleView(m: GameModel, b: Building, kind: CraftedKind, module: number) {
  const levels = craftingLevels(b, kind);
  const level = levels[module];
  const quote = moduleUpgrade(kind, module, level);
  const running =
    !!b.upgradeEnd && b.moduleUpgrade?.kind === kind && b.moduleUpgrade.module === module;
  const balance = quote ? m.state[quote.resource] : 0;
  const capacity = quote ? m.resourceCap(quote.resource) : 0;
  const missing = quote ? Math.max(0, quote.cost - balance) : 0;
  const state: CraftingModuleState = running
    ? 'running'
    : !quote
      ? 'maximum'
      : quote.townHall > m.townhallLevel
        ? 'gate'
        : b.constructing || !!b.upgradeEnd
          ? 'station-busy'
          : m.busy >= m.builders
            ? 'builders'
            : missing && quote.cost > capacity
              ? 'storage'
              : missing
                ? 'short'
                : 'ready';
  const nextLevels: ModuleLevels = [...levels];
  if (quote) nextLevels[module] = quote.level;
  return {
    quote,
    level,
    state,
    balance,
    capacity,
    missing,
    gems: quote ? resourceGems(quote.resource, missing) : 0,
    currentValue: craftingModuleValue(kind, module, level),
    nextValue: quote ? craftingModuleValue(kind, module, quote.level) : null,
    total: craftedLevel(levels),
    nextTotal: craftedLevel(nextLevels),
    tier: craftedArtTier(kind, levels),
    nextTier: craftedArtTier(kind, nextLevels),
    canRequest: state === 'ready' || state === 'short',
  };
}

export function craftingDefenseSummary(b: Building, kind: CraftedKind) {
  const levels = craftingLevels(b, kind);
  const stats = craftedStats(kind, levels);
  const range = stats.minRange ? `${stats.minRange}–${stats.range}` : String(stats.range);
  const detail =
    kind === 'candle'
      ? `${stats.stageTargets!.join(' → ')} flames per volley as the candle melts.`
      : kind === 'hunter'
        ? `Targets heroes first when acquiring a new target. ${stats.heroMultiplier}× hero damage; poison lasts ${stats.poisonSeconds}s.`
        : `Cake splash: ${stats.splashRadius} tiles. Explosion radius: ${stats.bombRadius} tiles after ${stats.bombDelay}s.`;
  return { levels, stats, range, detail };
}

/** A station can have only one builder job, independent of which defense is deployed. */
export function craftingRunningJob(b: Building) {
  return b.upgradeEnd && b.moduleUpgrade && CRAFTED_KINDS.includes(b.moduleUpgrade.kind)
    ? b.moduleUpgrade
    : null;
}
