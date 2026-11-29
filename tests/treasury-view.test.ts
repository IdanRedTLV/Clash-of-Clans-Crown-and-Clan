import { describe, expect, it } from 'vitest';
import { GameModel, makeBuilding } from '../src/game/model';
import {
  TREASURY_RESOURCES,
  emptyTreasury,
  validTreasury,
  treasuryCapacity,
  STAR_BONUS_STARS,
} from '../src/game/leagues';
import { treasuryView } from '../src/ui/treasury-view';
function village(th: number, castle = true) {
  const m = new GameModel();
  m.state.buildings = [makeBuilding(1, 'townhall', 20, 20, th), makeBuilding(2, 'builder', 3, 3)];
  if (castle)
    m.state.buildings.push(
      makeBuilding(3, 'clancastle', 28, 20, Math.max(1, m.maxLevel('clancastle'))),
    );
  let id = 10;
  for (const k of ['goldstorage', 'elixirstorage', 'darkstorage'] as const)
    for (let i = 0; i < m.maxCount(k); i++)
      m.state.buildings.push(makeBuilding(id++, k, 4 + i * 4, 28, m.maxLevel(k)));
  m.state.obstacles = [];
  m.state.gold = m.state.elixir = m.state.dark = 0;
  m.state.treasury = emptyTreasury();
  m.state.ores = { shiny: 0, glowy: 0, starry: 0 };
  m.state.starBonus = { stars: STAR_BONUS_STARS, readyAt: 0 };
  return m;
}
describe('Treasury previews are the actual whole-unit transactions', () => {
  for (let th = 1; th <= 18; th++) {
    it(`Town Hall ${th}: exact caps, partial collection, receipt and achievement quantities`, () => {
      const m = village(th),
        cap = treasuryCapacity(th);
      expect(treasuryView(m)).toMatchObject({ state: 'empty', canCollect: false });
      m.state.treasury = { ...cap };
      for (const k of TREASURY_RESOURCES) m.state[k] = m.resourceCap(k);
      expect(treasuryView(m)).toMatchObject({ state: 'blocked', canCollect: false });
      expect(m.collectTreasury()).toBe(false);
      for (const k of TREASURY_RESOURCES)
        m.state[k] = Math.max(0, m.resourceCap(k) - Math.floor(cap[k] / 3));
      const view = treasuryView(m),
        prior = { gold: m.state.gold, elixir: m.state.elixir, dark: m.state.dark },
        stats = m.state.stats.collected ?? 0,
        wealth = m.state.achievements?.counts.war_loot ?? 0;
      expect(view.state).toBe('partial');
      expect(view.canCollect).toBe(true);
      const moved = m.collectTreasury();
      expect(moved).toBeTruthy();
      let total = 0;
      for (const row of view.rows) {
        const k = row.kind;
        expect(row.capacity).toBe(cap[k]);
        expect(row.visible).toBe(cap[k] > 0);
        expect((moved as Record<string, number>)[k]).toBe(row.move);
        expect(m.treasury[k]).toBe(row.remain);
        expect(m.state[k] - prior[k]).toBe(row.move);
        total += row.move;
      }
      expect(m.state.stats.collected).toBe(stats + total);
      expect(m.state.achievements?.counts.war_loot ?? 0).toBe(wealth + view.rows[0].move);
      expect(validTreasury(m.treasury)).toBe(true);
    });
    it(`Town Hall ${th}: boosted and ordinary Star Bonus bank fit and loss`, () => {
      for (const boosted of [false, true]) {
        const m = village(th),
          cap = m.treasuryCapacity;
        m.state.treasury = {
          gold: Math.max(0, cap.gold - 100),
          elixir: Math.max(0, cap.elixir - 200),
          dark: Math.max(0, cap.dark - 25),
        };
        if (boosted) m.state.starBonus!.boostUntil = m.clock + 3600000;
        const view = treasuryView(m),
          before = { ...m.treasury },
          reward = m.starBonusPayout;
        const actual = m.collectStarBonus();
        expect(actual).toBeTruthy();
        for (const row of view.rows) {
          expect(row.bonus).toBe(reward[row.kind]);
          expect(row.bonusLost + row.bonusFit).toBe(row.bonus);
          expect((actual as Record<string, number>)[row.kind]).toBe(row.bonusFit);
          expect(m.treasury[row.kind] - before[row.kind]).toBe(row.bonusFit);
        }
        expect(view.boostLeft).toBe(boosted ? 3600 : 0);
        expect(m.state.gold).toBe(0);
        expect(m.ores.shiny).toBeGreaterThanOrEqual(0);
      }
    });
  }
  it('uses whole units even when storage has a fractional amount of room', () => {
    const m = village(18);
    m.state.treasury = { gold: 10, elixir: 0, dark: 0 };
    m.state.gold = m.resourceCap('gold') - 0.5;
    expect(treasuryView(m)).toMatchObject({ state: 'blocked', canCollect: false });
    expect(m.collectTreasury()).toBe(false);
    m.state.gold = m.resourceCap('gold') - 1.5;
    const view = treasuryView(m);
    expect(view.rows[0]).toMatchObject({ storageRoom: 1, move: 1, remain: 9 });
    expect(m.collectTreasury()).toEqual({ gold: 1, elixir: 0, dark: 0 });
    expect(validTreasury(m.treasury)).toBe(true);
    expect(m.treasury.gold).toBe(9);
  });
  it('retains and exposes legacy surplus including Dark Elixir before its normal gate', () => {
    const m = village(6);
    m.state.treasury = { gold: m.treasuryCapacity.gold + 100, elixir: 0, dark: 123 };
    const view = treasuryView(m);
    expect(view.rows[0]).toMatchObject({ over: 100, bankRoom: 0, full: true });
    expect(view.rows[2]).toMatchObject({
      visible: true,
      capacity: 0,
      held: 123,
      over: 123,
      move: 0,
      remain: 123,
    });
    expect(m.collectTreasury()).toBeTruthy();
    expect(m.treasury.dark).toBe(123);
  });
  it('does not collect without a completed Castle, but allows collection during an upgrade', () => {
    const locked = village(1, false);
    expect(treasuryView(locked).gate).toBe('locked');
    const missing = village(18, false);
    missing.state.treasury = { gold: 123, elixir: 0, dark: 0 };
    expect(treasuryView(missing)).toMatchObject({
      gate: 'missing',
      state: 'unavailable',
      canCollect: false,
    });
    expect(missing.collectTreasury()).toBe(false);
    const b = makeBuilding(3, 'clancastle', 28, 20);
    b.constructing = true;
    b.upgradeEnd = missing.clock + 600000;
    missing.state.buildings.push(b);
    expect(treasuryView(missing)).toMatchObject({ gate: 'constructing', canCollect: false });
    b.constructing = false;
    expect(treasuryView(missing)).toMatchObject({ gate: 'ready', canCollect: true });
    expect(missing.collectTreasury()).toEqual({ gold: 123, elixir: 0, dark: 0 });
  });
});
