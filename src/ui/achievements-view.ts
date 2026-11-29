import { ACHIEVEMENTS, UNAVAILABLE_ACHIEVEMENTS } from '../game/achievements';
import { ORE_KEYS, ORES } from '../game/equipment';
import { STAR_BONUS_STARS, TREASURY_RESOURCES, type StarBonusReview } from '../game/leagues';
import type { GameModel } from '../game/model';

export function achievementView(model: GameModel) {
  const rows = model.achievements
    .map((entry, order) => ({
      ...entry,
      order,
      state: !entry.next ? 'complete' : entry.ready ? 'ready' : 'progress',
      shown: Math.min(entry.value, entry.next?.count ?? entry.value),
      percent: entry.next
        ? Math.min(100, Math.max(0, (entry.value / entry.next.count) * 100))
        : 100,
    }))
    .sort(
      (a, b) =>
        Number(b.ready) - Number(a.ready) || Number(!a.next) - Number(!b.next) || a.order - b.order,
    );
  return {
    rows,
    ready: rows.filter((r) => r.ready).length,
    claimed: rows.reduce((sum, r) => sum + r.claimed, 0),
    total: ACHIEVEMENTS.reduce((sum, def) => sum + def.tiers.length, 0),
    complete: rows.filter((r) => !r.next).length,
    available: ACHIEVEMENTS.length,
    unavailable: UNAVAILABLE_ACHIEVEMENTS.length,
  };
}
const RESOURCE_NAMES = { gold: 'Gold', elixir: 'Elixir', dark: 'Dark Elixir' } as const;
export function starBonusView(model: GameModel, review: StarBonusReview = model.starBonusReview) {
  const { deposit, stars, readyAt } = review;
  const waiting = Math.max(0, readyAt - model.clock);
  const missing = Math.max(0, STAR_BONUS_STARS - stars);
  const carried = Math.max(0, stars - STAR_BONUS_STARS);
  const state = model.battle
    ? 'battle'
    : missing && waiting
      ? 'waiting-stars'
      : missing
        ? 'stars'
        : waiting
          ? 'cooldown'
          : 'ready';
  const rows = [...TREASURY_RESOURCES, ...ORE_KEYS].map((kind) => ({
    kind,
    name:
      kind in RESOURCE_NAMES
        ? RESOURCE_NAMES[kind as keyof typeof RESOURCE_NAMES]
        : ORES[kind as (typeof ORE_KEYS)[number]].name,
    reward: deposit.reward[kind],
    fits: deposit.taken[kind],
    lost: deposit.lost[kind],
    ore: ORE_KEYS.includes(kind as (typeof ORE_KEYS)[number]),
  }));
  return {
    review,
    rows,
    waiting,
    missing,
    carried,
    state,
    shown: Math.min(stars, STAR_BONUS_STARS),
    stacked: model.starBonusStacked,
    boostLeft: model.starBonusBoosted
      ? Math.max(0, (model.starBonus.boostUntil ?? 0) - model.clock) / 1000
      : 0,
    canCollect: state === 'ready',
    hasLoss: rows.some((r) => r.lost > 0),
  };
}
