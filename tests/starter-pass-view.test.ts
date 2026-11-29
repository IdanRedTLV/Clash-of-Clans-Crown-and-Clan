import { describe, expect, it } from 'vitest';
import { GameModel, makeBuilding } from '../src/game/model';
import {
  STARTER_CHALLENGES,
  STARTER_TIERS,
  challengeBuilding,
  challengeUnavailable,
  type StarterChallenge,
} from '../src/game/starter-challenges';
import { MAGIC_ITEMS, MAGIC_ITEM_KINDS } from '../src/game/magic-items';
import { ACHIEVEMENTS } from '../src/game/achievements';
import { freshNativeCampaign, NATIVE_CAMPAIGN, goblinMap } from '../src/game/native-campaign';
import { PRACTICE_LEVELS } from '../src/game/practice-mode';
import { starterChallengeScope, starterPassView } from '../src/ui/starter-pass-view';

function village(th = 6) {
  const m = new GameModel();
  m.state.buildings = [makeBuilding(1, 'townhall', 20, 20, th)];
  m.state.nextId = 100;
  m.state.obstacles = [];
  m.state.decorations = [];
  m.state.king = undefined;
  m.state.heroes = {};
  m.state.heroLineup = [];
  m.state.gold = m.state.elixir = m.state.dark = m.state.gems = 0;
  m.state.starter = { counts: {}, claimed: [] };
  m.state.magicItems = {};
  m.state.achievements = { counts: {}, claimed: {} };
  m.state.nativeCampaign = freshNativeCampaign();
  return m;
}
function addRequired(m: GameModel, c: StarterChallenge, count: number) {
  if (c.type === 'UpgradeBuilding' || c.type === 'RepairBuilding') {
    const kind = challengeBuilding(c)!;
    for (
      let i = m.state.buildings.filter(
        (b) => b.kind === kind && !b.constructing && b.level >= (c.quantity2 ?? 1),
      ).length;
      i < count;
      i++
    )
      m.state.buildings.push(makeBuilding(m.state.nextId++, kind, 2 + i * 2, 10, c.quantity2 ?? 1));
  } else if (c.type === 'ClaimTotalAchievements') {
    m.state.achievements!.claimed = Object.fromEntries(
      ACHIEVEMENTS.slice(0, count).map((d) => [d.id, 1]),
    );
  } else if (c.type === 'GetTotalSinglePlayerStars' || c.type === 'GetTotalPracticeStars') {
    const indices =
      c.type === 'GetTotalSinglePlayerStars'
        ? NATIVE_CAMPAIGN.flatMap((stage, i) => (goblinMap(stage) ? [i] : []))
        : PRACTICE_LEVELS.flatMap((level) => (level.stage ? [level.stage - 1] : []));
    let remaining = count;
    for (const i of indices) {
      const n = Math.min(3, remaining);
      m.state.nativeCampaign!.stars[i] = n;
      remaining -= n;
    }
  } else m.state.starter!.counts[c.id] = count;
}
function fullyRevealed() {
  const m = village(6);
  for (const kind of ['goldstorage', 'elixirstorage'] as const)
    for (let i = 0; i < m.maxCount(kind); i++)
      m.state.buildings.push(makeBuilding(m.state.nextId++, kind, 4 + i * 4, 28, m.maxLevel(kind)));
  // Revealed, fully completed fixtures use the model's real read/count paths, not a mocked points total.
  for (const c of STARTER_CHALLENGES) if (!challengeUnavailable(c)) addRequired(m, c, c.quantity);
  return m;
}
const challengeRow = (m: GameModel, id: string) =>
  starterPassView(m)
    .groups.flatMap((g) => g.rows)
    .find((c) => c.def.id === id);

describe('every challenge and Town Hall reveal', () => {
  for (const c of STARTER_CHALLENGES)
    it(`${c.id}: reveals at TH${c.townhall}, progress, points and scope`, () => {
      const m = village(c.townhall - 1);
      expect(challengeRow(m, c.id)).toBeUndefined();
      m.townhall!.level = c.townhall;
      const unavailable = challengeUnavailable(c);
      if (unavailable) {
        m.state.starter!.counts[c.id] = c.quantity * 2;
        expect(challengeRow(m, c.id)).toMatchObject({ progress: 0, done: false, unavailable });
        return;
      }
      addRequired(m, c, Math.max(0, c.quantity - 1));
      expect(challengeRow(m, c.id)).toMatchObject({
        progress: Math.max(0, c.quantity - 1),
        done: false,
      });
      addRequired(m, c, c.quantity);
      expect(challengeRow(m, c.id)).toMatchObject({ progress: c.quantity, done: true });
      const v = starterPassView(m);
      expect(v.points).toBe(
        v.groups
          .flatMap((g) => g.rows)
          .reduce((sum, row) => sum + (row.done ? row.def.score : 0), 0),
      );
      if (c.type === 'GetHomeBattleStars' || c.type === 'WinStarsUsingTroop')
        expect(starterChallengeScope(c)).toContain('Ladder');
    });
  it('counts all 55 supported challenges and preserves the 5,000-point reward threshold', () => {
    const m = fullyRevealed(),
      v = starterPassView(m);
    expect(v).toMatchObject({
      active: true,
      points: 5125,
      progress: 5000,
      target: 5000,
      availablePoints: 5125,
      completed: 55,
      revealed: 60,
      unavailable: 5,
      unrevealed: 0,
      ready: 26,
    });
    expect(v.groups.map((g) => [g.th, g.total])).toEqual([
      [6, 9],
      [5, 13],
      [4, 11],
      [3, 14],
      [2, 13],
    ]);
    expect(v.next).toBeUndefined();
  });
});

describe('all 26 reward tiers and exact payout previews', () => {
  for (const [index, tier] of STARTER_TIERS.entries())
    it(`tier ${index + 1}: ${tier.score} points and exact grant`, () => {
      const m = fullyRevealed();
      const { kind, amount, item } = tier.reward;
      if (kind === 'gold' || kind === 'elixir') {
        m.state[kind] = m.resourceCap(kind) - amount + 1;
        const blocked = starterPassView(m).tiers[index];
        expect(blocked).toMatchObject({ status: 'storage', missingRoom: 1 });
        expect(m.claimStarterTier(index, blocked.grant)).toBe(false);
        m.state[kind]--;
      } else if (kind === 'item') {
        const magic = MAGIC_ITEM_KINDS.find((k) => MAGIC_ITEMS[k].name === item)!;
        m.state.magicItems![magic] = Math.max(0, MAGIC_ITEMS[magic].max - 1);
        const reviewed = starterPassView(m).tiers[index].grant;
        m.state.magicItems![magic] = MAGIC_ITEMS[magic].max;
        expect(m.claimStarterTier(index, reviewed)).toBe(false);
      }
      const row = starterPassView(m).tiers[index];
      expect(row.status).toBe('ready');
      expect(row.grant.reward).toEqual(tier.reward);
      const before = structuredClone(m.state);
      expect(m.claimStarterTier(index, row.grant)).toBe(true);
      expect(m.state.gems).toBe(before.gems + row.grant.gems);
      if (kind === 'gold' || kind === 'elixir') expect(m.state[kind] - before[kind]).toBe(amount);
      if (kind === 'item') {
        const magic = MAGIC_ITEM_KINDS.find((k) => MAGIC_ITEMS[k].name === item)!;
        expect(m.magicItemCount(magic) - (before.magicItems?.[magic] ?? 0)).toBe(row.grant.kept);
      }
      expect(starterPassView(m).tiers[index].status).toBe('claimed');
      expect(m.claimStarterTier(index, row.grant)).toBe(false);
    });
  it('distinguishes points, capacity, claimed and inactive states at each Town Hall', () => {
    for (let th = 1; th <= 8; th++) {
      const m = village(th),
        v = starterPassView(m);
      expect(v.state).toBe(th < 2 ? 'locked' : th >= 7 ? 'past' : 'active');
      expect(v.revealed).toBe(STARTER_CHALLENGES.filter((c) => c.townhall <= th).length);
      if (!v.active) expect(v.tiers.every((t) => t.status === 'inactive')).toBe(true);
      if (th === 2) expect(v.tiers[0].status).toBe('points');
    }
  });
  it('records every remaining actual Town Hall 7 grant once, including whole-unit limits and item sales', () => {
    const m = fullyRevealed();
    m.state.starter!.claimed = [2];
    m.state.gems = 123;
    // Keep the pre-upgrade stores nearly full; the final grants will compete for the same room.
    m.state.gold = m.resourceCap('gold') - 0.5;
    m.state.elixir = m.resourceCap('elixir') + 5000;
    m.state.magicItems = Object.fromEntries(MAGIC_ITEM_KINDS.map((k) => [k, MAGIC_ITEMS[k].max]));
    const before = structuredClone(m.state);
    const th = m.townhall!;
    th.upgradeStart = m.clock;
    th.upgradeEnd = m.clock + 1000;
    m.tick(th.upgradeEnd);
    const grants = m.starterFinalGrants!;
    expect(th.level).toBe(7);
    expect(grants).toHaveLength(25);
    expect(grants.some((g) => g.index === 2)).toBe(false);
    expect(starterPassView(m)).toMatchObject({ state: 'ended', ready: 0, claimed: 26 });
    for (const g of grants) {
      expect(Number.isInteger(g.kept)).toBe(true);
      expect(g.reward.amount).toBe(g.kept + g.lost + g.sold);
    }
    expect(m.state.gold - before.gold).toBe(
      grants.filter((g) => g.reward.kind === 'gold').reduce((sum, g) => sum + g.kept, 0),
    );
    expect(m.state.elixir - before.elixir).toBe(
      grants.filter((g) => g.reward.kind === 'elixir').reduce((sum, g) => sum + g.kept, 0),
    );
    expect(m.state.gems - before.gems).toBe(grants.reduce((sum, g) => sum + g.gems, 0));
    const snapshot = structuredClone(m.state);
    m.tick(m.clock + 1000);
    expect(m.state.starter?.claimed).toHaveLength(26);
    expect(m.state.gems).toBe(snapshot.gems);
    const restored = new GameModel(snapshot, m.clock);
    expect(restored.starterFinalGrants).toBeNull();
    expect(restored.state.starter?.claimed).toHaveLength(26);
    expect(restored.claimStarterTier(0)).toBe(false);
  });
});
