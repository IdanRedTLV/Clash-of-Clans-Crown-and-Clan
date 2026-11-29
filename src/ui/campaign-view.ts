import { NATIVE_CAMPAIGN, nativeCampaignPending } from '../game/native-campaign';
import { practiceLevelAt } from '../game/practice-mode';
import type { GameModel } from '../game/model';
import { canOpenPracticeCargo } from './practice-cargo-view';

export type CampaignFilter = 'all' | 'open' | 'stars' | 'done';
export const CAMPAIGN_FILTERS: readonly CampaignFilter[] = ['all', 'open', 'stars', 'done'];
/** Shared gate for the list and its scout entry. Dependencies are alternative paths. */
export function campaignGate(model: GameModel, index: number) {
  const stage = NATIVE_CAMPAIGN[index];
  if (!stage) return { pending: true, open: false, reason: 'Unknown village.' };
  const pending = nativeCampaignPending(index),
    open = model.campaignOpen(index) && !pending;
  if (pending) return { pending, open, reason: 'This village is coming soon.' };
  if (open) return { pending, open, reason: '' };
  const drill = practiceLevelAt(index);
  if (drill && model.townhallLevel < drill.townHall)
    return { pending, open, reason: `Opens at Town Hall ${drill.townHall}.` };
  const names = stage.dependencies.map((i) => NATIVE_CAMPAIGN[i - 1]?.name).filter(Boolean);
  return {
    pending,
    open,
    reason: names.length
      ? `Earn a star in ${names.join(' or ')} to unlock.`
      : 'This village is locked.',
  };
}
/** Consecutive ranges, not a single family boundary: later provided-army lessons follow the fan-made tail. */
export const CAMPAIGN_RANGES = NATIVE_CAMPAIGN.reduce<
  { family: 'goblin' | 'challenge' | 'forged'; first: number; last: number }[]
>((ranges, stage, index) => {
  const family = stage.family ?? 'goblin',
    previous = ranges.at(-1);
  if (previous?.family === family) previous.last = index;
  else ranges.push({ family, first: index, last: index });
  return ranges;
}, []);
export function campaignStageView(model: GameModel, index: number, armyReady = model.armyReady) {
  const stage = NATIVE_CAMPAIGN[index];
  const gate = campaignGate(model, index),
    score = Math.min(3, Math.max(0, model.state.nativeCampaign?.stars[index] ?? 0)),
    drill = practiceLevelAt(index);
  const loot = model.campaignLoot(index, 'goblin-v1');
  const hasLoot = loot.gold + loot.elixir + (loot.dark ?? 0) > 0;
  const originallyHadLoot = stage.gold + stage.elixir + stage.darkElixir > 0;
  const state = gate.pending
    ? 'pending'
    : !gate.open
      ? 'locked'
      : score === 3
        ? 'complete'
        : score
          ? 'partial'
          : 'unwon';
  return {
    index,
    stage,
    gate,
    score,
    drill,
    state,
    loot,
    hasLoot,
    originallyHadLoot,
    needsArmy: gate.open && !drill && !armyReady,
    family: stage.family ?? 'goblin',
  };
}
export type CampaignStageView = ReturnType<typeof campaignStageView>;
export function campaignMatches(row: CampaignStageView, filter: CampaignFilter) {
  return (
    filter === 'all' ||
    (filter === 'open'
      ? row.gate.open && !row.score
      : filter === 'stars'
        ? row.gate.open && row.score < 3
        : row.score === 3)
  );
}
export function campaignView(model: GameModel, filter: CampaignFilter = 'all') {
  const armyReady = model.armyReady;
  const rows = NATIVE_CAMPAIGN.map((_, i) => campaignStageView(model, i, armyReady));
  const visible = rows.filter((row) => campaignMatches(row, filter));
  const counts = Object.fromEntries(
    CAMPAIGN_FILTERS.map((k) => [k, rows.filter((row) => campaignMatches(row, k)).length]),
  ) as Record<CampaignFilter, number>;
  const next =
    rows.find((r) => r.gate.open && !r.score) ?? rows.find((r) => r.gate.open && r.score < 3);
  const familyCounts = { goblin: 0, challenge: 0, forged: 0 };
  for (const row of rows) familyCounts[row.family]++;
  return {
    rows,
    visible,
    counts,
    next: next?.index ?? null,
    total: rows.length,
    stars: rows.reduce((s, r) => s + r.score, 0),
    maxStars: rows.length * 3,
    familyCounts,
    complete: rows.filter((r) => r.score === 3).length,
    locked: rows.filter((r) => !r.gate.open).length,
    armyReady,
    cargoReady: canOpenPracticeCargo(model),
    ladder: model.ladderPreview,
  };
}
