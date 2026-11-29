import {
  STARTER_CHALLENGES,
  STARTER_FIRST_TOWN_HALL,
  STARTER_END_TOWN_HALL,
  STARTER_MAX_POINTS,
  STARTER_TIERS,
  challengeUnavailable,
  type StarterGrant,
  type StarterChallenge,
} from '../game/starter-challenges';
import type { GameModel } from '../game/model';

export const starterRewardName = (grant: StarterGrant) =>
  grant.reward.kind === 'item'
    ? (grant.reward.item ?? 'Magic item')
    : ({ gold: 'Gold', elixir: 'Elixir', gems: 'Gems' } as const)[grant.reward.kind];
/** A single read of the model's revealed challenge progress and exact current reward outcomes. */
export function starterPassView(model: GameModel) {
  const townhall = model.townhallLevel;
  const challenges = model.starterChallenges;
  const points = challenges.reduce((sum, c) => sum + (c.done ? c.def.score : 0), 0);
  const active = model.starterActive && !model.battle;
  const state = model.state.starter?.ended
    ? 'ended'
    : townhall < STARTER_FIRST_TOWN_HALL
      ? 'locked'
      : townhall >= STARTER_END_TOWN_HALL
        ? 'past'
        : model.battle
          ? 'battle'
          : 'active';
  const issues = model.starterTierIssues;
  const claimed = new Set(model.state.starter?.claimed ?? []);
  const tiers = STARTER_TIERS.map((tier, index) => {
    const grant = model.starterRewardGrant(index)!;
    const issue = issues[index];
    const status = claimed.has(index)
      ? 'claimed'
      : !active
        ? 'inactive'
        : issue === null
          ? 'ready'
          : issue === 'Storage Full'
            ? 'storage'
            : 'points';
    return {
      tier,
      index,
      grant,
      issue,
      status,
      needed: Math.max(0, tier.score - points),
      missingRoom: grant.reward.kind === 'gold' || grant.reward.kind === 'elixir' ? grant.lost : 0,
    };
  });
  const groups = new Map<number, typeof challenges>();
  for (const c of challenges)
    groups.set(c.def.townhall, [...(groups.get(c.def.townhall) ?? []), c]);
  const rows = [...groups.entries()]
    .sort(([a], [b]) => b - a)
    .map(([th, list]) => ({
      th,
      done: list.filter((c) => c.done).length,
      total: list.length,
      rows: [...list].sort(
        (a, b) =>
          Number(a.done) - Number(b.done) || Number(!!a.unavailable) - Number(!!b.unavailable),
      ),
    }));
  const next = tiers.find((t) => t.needed > 0 && t.status !== 'claimed');
  return {
    state,
    active,
    townhall,
    points,
    progress: Math.min(points, STARTER_MAX_POINTS),
    target: STARTER_MAX_POINTS,
    tiers,
    groups: rows,
    claimed: claimed.size,
    ready: tiers.filter((t) => t.status === 'ready').length,
    blocked: tiers.filter((t) => t.status === 'storage').length,
    next,
    completed: challenges.filter((c) => c.done).length,
    revealed: challenges.length,
    unrevealed: STARTER_CHALLENGES.length - challenges.length,
    availablePoints: STARTER_CHALLENGES.filter((c) => !challengeUnavailable(c)).reduce(
      (sum, c) => sum + c.score,
      0,
    ),
    unavailable: challenges.filter((c) => c.unavailable).length,
  };
}

/** Local interpretations of source challenges that mention systems outside this village. */
export function starterChallengeScope(challenge: StarterChallenge): string {
  switch (challenge.type) {
    case 'ClearObstacles':
      return 'Home village obstacles only.';
    case 'LootResources':
      return 'Campaign loot counts before storage limits.';
    case 'GetTotalSinglePlayerStars':
      return 'Goblin map stars only.';
    case 'GetTotalPracticeStars':
      return 'Best stars on each Practice level.';
    case 'GetHomeStarsUnderTimeLimit':
      return 'Ladder stars earned before the combat time limit.';
    case 'GetHomeBattleStars':
    case 'DestroyHomeBuildings':
    case 'DestroyBuilding':
    case 'DeployTroopHousingSpace':
    case 'DeploySpellHousingSpace':
    case 'WinStarsUsingTroop':
      return 'Ladder matches count; Campaign and Practice do not.';
    case 'CollectResources':
      return 'Only resources moved into village storages.';
    default:
      return '';
  }
}
