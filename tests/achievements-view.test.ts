import { describe, expect, it } from 'vitest';
import { GameModel, makeBuilding } from '../src/game/model';
import { ACHIEVEMENTS } from '../src/game/achievements';
import {
  LEAGUES,
  STAR_BONUS_COOLDOWN,
  STAR_BONUS_STARS,
  TREASURY_RESOURCES,
  type StarBonusReward,
} from '../src/game/leagues';
import { ORE_KEYS } from '../src/game/equipment';
import { NATIVE_CAMPAIGN, freshNativeCampaign } from '../src/game/native-campaign';
import { achievementView, starBonusView } from '../src/ui/achievements-view';

function village(castle = true) {
  const m = new GameModel();
  m.state.buildings = [makeBuilding(1, 'townhall', 20, 20, 18), makeBuilding(2, 'builder', 2, 2)];
  m.state.nextId = 100;
  if (castle)
    m.state.buildings.push(
      makeBuilding(m.state.nextId++, 'clancastle', 26, 20, m.maxLevel('clancastle')),
    );
  m.state.buildings.push(
    makeBuilding(m.state.nextId++, 'barracks', 25, 28, m.maxLevel('barracks')),
  );
  for (const kind of ['goldstorage', 'elixirstorage', 'darkstorage'] as const)
    for (let i = 0; i < m.maxCount(kind); i++)
      m.state.buildings.push(makeBuilding(m.state.nextId++, kind, 4 + i * 4, 28, m.maxLevel(kind)));
  m.state.king = undefined;
  m.state.heroes = {};
  m.state.heroLineup = [];
  m.state.gems = 100000;
  m.state.xp = 1850;
  m.state.gold = m.state.elixir = m.state.dark = 0;
  m.state.trophies = 5000;
  m.state.nativeCampaign = freshNativeCampaign();
  m.state.nativeCampaign.stars = NATIVE_CAMPAIGN.map(() => 3);
  m.state.achievements = { counts: {}, claimed: {} };
  m.state.treasury = { gold: 0, elixir: 0, dark: 0 };
  m.state.ores = { shiny: 0, glowy: 0, starry: 0 };
  return m;
}
const keys = [...TREASURY_RESOURCES, ...ORE_KEYS];
const rowFor = (m: GameModel, id: string) => achievementView(m).rows.find((r) => r.def.id === id)!;

describe('achievement tiers and claims', () => {
  for (const def of ACHIEVEMENTS)
    it(`${def.id}: every tier, displayed requirement, reward and stale command`, () => {
      const m = village();
      m.state.achievements!.counts[def.id] = def.tiers.at(-1)!.count;
      for (const [i, tier] of def.tiers.entries()) {
        const row = rowFor(m, def.id);
        expect(row.def).toBe(def);
        expect(row.claimed).toBe(i);
        expect(row.next).toBe(tier);
        expect(row.state).toBe('ready');
        expect(row.shown).toBe(tier.count);
        expect(row.percent).toBe(100);
        const before = { gems: m.state.gems, xp: m.state.xp };
        expect(m.claimAchievement(def.id, i)).toBe(true);
        expect(m.state.gems).toBe(before.gems + tier.gems);
        expect(m.state.xp).toBe(before.xp + tier.xp);
        expect(m.claimAchievement(def.id, i)).toBe(false);
        expect(m.state.gems).toBe(before.gems + tier.gems);
        expect(m.state.xp).toBe(before.xp + tier.xp);
      }
      expect(rowFor(m, def.id)).toMatchObject({
        claimed: def.tiers.length,
        state: 'complete',
        ready: false,
      });
      expect(m.claimAchievement(def.id, def.tiers.length)).toBe(false);
    });
  it('sorts only currently claimable tiers first and counts claimed/completed and unavailable separately', () => {
    const m = new GameModel();
    const view = achievementView(m);
    expect(view.rows).toHaveLength(36);
    expect(view.unavailable).toBe(15);
    expect(view.total).toBe(ACHIEVEMENTS.reduce((sum, d) => sum + d.tiers.length, 0));
    expect(view.ready).toBe(m.achievementsReady);
    expect(view.rows.slice(0, view.ready).every((r) => r.ready)).toBe(true);
    expect(view.rows.slice(view.ready).every((r) => !r.ready)).toBe(true);
    m.state.achievements = { counts: { loot_gold: 123 }, claimed: {} };
    const row = rowFor(m, 'loot_gold');
    expect(row.state).toBe('progress');
    expect(row.shown).toBe(123);
    expect(row.percent).toBeCloseTo((123 / row.next!.count) * 100);
    expect(m.claimAchievement('loot_gold', 0)).toBe(false);
  });
});

describe('Star Bonus actual destination and preview', () => {
  for (const [index, league] of LEAGUES.entries())
    for (const castle of [false, true])
      for (const boosted of [false, true])
        it(`${index} ${league.name}: ${castle ? 'Treasury' : 'village'} ${boosted ? 'boosted' : 'ordinary'} deposit matches the preview`, () => {
          const m = village(castle);
          m.state.trophies = league.trophies;
          m.state.starBonus = {
            stars: 7,
            readyAt: 0,
            ...(boosted ? { boostUntil: m.clock + 3600000 } : {}),
          };
          const current = m.starBonusPayout;
          for (const k of TREASURY_RESOURCES) {
            const cap = castle ? m.treasuryCapacity[k] : m.resourceCap(k);
            const held = Math.max(0, cap - Math.floor(current[k] / 2));
            if (castle) m.state.treasury![k] = held;
            else m.state[k] = held;
          }
          for (const k of ORE_KEYS)
            m.state.ores![k] = Math.max(0, m.oreCapacity[k] - Math.floor(current[k] / 2));
          const before = structuredClone(m.state),
            view = starBonusView(m),
            quote = view.review.deposit;
          expect(view.state).toBe('ready');
          expect(view.carried).toBe(2);
          expect(quote.destination).toBe(castle ? 'treasury' : 'village');
          expect(quote.reward).toEqual(
            Object.fromEntries(keys.map((k) => [k, league.reward[k] * (boosted ? 4 : 1)])),
          );
          for (const r of view.rows) {
            expect(r.reward).toBe(r.fits + r.lost);
            expect(Number.isInteger(r.fits)).toBe(true);
          }
          expect(m.collectStarBonus(view.review)).toEqual(quote.taken);
          for (const k of TREASURY_RESOURCES)
            expect(
              (castle ? m.treasury[k] : m.state[k]) - (castle ? before.treasury![k] : before[k]),
            ).toBe(quote.taken[k]);
          for (const k of ORE_KEYS) expect(m.ores[k] - before.ores![k]).toBe(quote.taken[k]);
          expect(m.starBonus.stars).toBe(2);
          expect(m.collectStarBonus(view.review)).toBe(false);
          expect(m.state.stats.collected - before.stats.collected).toBe(
            castle ? 0 : TREASURY_RESOURCES.reduce((sum, k) => sum + quote.taken[k], 0),
          );
        });
  it('represents independent stars, cooldown, stacking and overflow across every condition', () => {
    const m = village();
    for (const stars of [0, 4, 5, 7, 15])
      for (const [readyAt, waiting, stacked] of [
        [0, false, false],
        [m.clock + 1000, true, false],
        [m.clock - 1000, false, false],
        [m.clock - STAR_BONUS_COOLDOWN, false, true],
      ] as const) {
        m.state.starBonus = { stars, readyAt };
        const v = starBonusView(m);
        expect(v.shown).toBe(Math.min(5, stars));
        expect(v.carried).toBe(Math.max(0, stars - 5));
        expect(v.missing).toBe(Math.max(0, 5 - stars));
        expect(v.waiting > 0).toBe(waiting);
        expect(v.stacked).toBe(stacked);
        expect(v.canCollect).toBe(stars >= STAR_BONUS_STARS && !waiting);
        expect(v.state).toBe(
          stars < 5 ? (waiting ? 'waiting-stars' : 'stars') : waiting ? 'cooldown' : 'ready',
        );
      }
  });
  it('clamps fractional capacity, over-cap balances, and full ore to whole accepted units', () => {
    const m = village(false);
    m.state.starBonus = { stars: 5, readyAt: 0 };
    m.state.gold = m.resourceCap('gold') - 0.5;
    m.state.elixir = m.resourceCap('elixir') - 1.5;
    m.state.dark = m.resourceCap('dark') + 20;
    m.state.ores = { ...m.oreCapacity };
    const quote = m.starBonusReview;
    expect(quote.deposit.taken).toEqual({
      gold: 0,
      elixir: 1,
      dark: 0,
      shiny: 0,
      glowy: 0,
      starry: 0,
    });
    expect(m.collectStarBonus(quote)).toEqual(quote.deposit.taken);
    const full = starBonusView(m);
    expect(full.hasLoss).toBe(true);
    expect(Object.values(full.review.deposit.taken).every((x) => x === 0)).toBe(true);
  });
  it('rejects a stale displayed reward, room, destination or stacked cycle without consuming stars', () => {
    const m = village(true);
    m.state.starBonus = {
      stars: 15,
      readyAt: m.clock - STAR_BONUS_COOLDOWN,
      boostUntil: m.clock + 1000,
    };
    let review = m.starBonusReview;
    m.clock += 1000;
    const unchanged = () => expect(m.starBonus.stars).toBe(15);
    expect(m.collectStarBonus(review)).toBe(false);
    unchanged();
    review = m.starBonusReview;
    m.state.treasury!.gold = m.treasuryCapacity.gold;
    expect(m.collectStarBonus(review)).toBe(false);
    unchanged();
    review = m.starBonusReview;
    m.state.buildings = m.state.buildings.filter((b) => b.kind !== 'clancastle');
    expect(m.collectStarBonus(review)).toBe(false);
    unchanged();
    review = m.starBonusReview;
    const taken = m.collectStarBonus(review) as StarBonusReward;
    expect(taken).toEqual(review.deposit.taken);
    expect(m.starBonus.stars).toBe(10);
    expect(m.starBonusReady).toBe(true);
    expect(m.collectStarBonus(review)).toBe(false);
    expect(m.starBonus.stars).toBe(10);
    expect(m.collectStarBonus(m.starBonusReview)).toBeTruthy();
    expect(m.starBonus.stars).toBe(5);
    expect(m.starBonusReady).toBe(false);
  });
});
