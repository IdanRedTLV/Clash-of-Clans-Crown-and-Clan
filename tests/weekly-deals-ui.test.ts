import { describe, expect, it } from 'vitest';
import { GameModel, makeBuilding } from '../src/game/model';
import {
  FREE_OFFER,
  TRADER_OFFERS,
  traderWeek,
  traderWeekEnds,
  weeklyDeals,
} from '../src/game/trader';
import {
  traderDealView,
  weeklyCountdown,
  weeklyDealsView,
  weeklyResetDate,
} from '../src/ui/weekly-deals';
const EPOCH = Date.UTC(2027, 0, 5, 9),
  WEEK = 7 * 86400000;
function village(th = 18, smith = true) {
  const m = new GameModel();
  m.clock = EPOCH;
  m.state.lastTick = m.clock;
  m.state.buildings = [makeBuilding(1, 'townhall', 20, 20, th), makeBuilding(2, 'builder', 3, 3)];
  if (smith)
    m.state.buildings.push(makeBuilding(3, 'blacksmith', 28, 20, m.maxLevel('blacksmith')));
  m.state.obstacles = [];
  m.state.magicItems = {};
  m.state.ores = { shiny: 0, glowy: 0, starry: 0 };
  m.state.gems = 100000;
  delete m.state.trader;
  return m;
}
function weekFor(id: string) {
  for (let i = 0; i < 26; i++)
    if (weeklyDeals(traderWeek(EPOCH) + i).some((d) => d.id === id)) return EPOCH + i * WEEK;
  throw Error(`No offer ${id}`);
}
describe('Weekly Deals quote and actual transactions', () => {
  for (const offer of [FREE_OFFER, ...TRADER_OFFERS])
    it(`${offer.id} quote, capacity, exact gems, purchase and stock`, () => {
      const m = village();
      m.clock = weekFor(offer.id);
      m.state.lastTick = m.clock;
      const d = m.traderDeals.find((d) => d.id === offer.id)!;
      const view = traderDealView(m, d);
      expect(view).toMatchObject({
        state: 'ready',
        held: 0,
        left: d.quantity,
        afterHeld: d.amount,
        afterGems: 100000 - d.gems,
      });
      const setHeld = (value: number) => {
        if ('item' in d.good) m.state.magicItems![d.good.item] = value;
        else m.state.ores![d.good.ore] = value;
      };
      setHeld(view.capacity - d.amount + 1);
      expect(traderDealView(m, d)).toMatchObject({ state: 'storage', missingRoom: 1 });
      expect(m.buyDeal(d.id)).toBe(false);
      expect(m.state.gems).toBe(100000);
      setHeld(view.capacity - d.amount);
      if (d.gems) {
        m.state.gems = d.gems - 1;
        expect(traderDealView(m, d)).toMatchObject({ state: 'gems', missingGems: 1 });
        expect(m.buyDeal(d.id)).toBe(false);
      }
      m.state.gems = d.gems;
      expect(traderDealView(m, d).state).toBe('ready');
      expect(m.buyDeal(d.id, traderWeek(m.clock))).toBe(true);
      expect(traderDealView(m, d)).toMatchObject({
        held: view.capacity,
        left: d.quantity - 1,
        gems: 0,
      });
      setHeld(0);
      m.state.gems = 100000;
      for (let i = 1; i < d.quantity; i++) expect(m.buyDeal(d.id)).toBe(true);
      expect(traderDealView(m, d)).toMatchObject({ state: 'sold', left: 0 });
      expect(m.buyDeal(d.id)).toBe(false);
    });
  it('includes old surplus in the storage deficit, not just the bundle size', () => {
    const m = village();
    m.clock = weekFor('wall-rings');
    const deal = m.traderDeals.find((d) => d.id === 'wall-rings')!;
    m.state.magicItems!['wall-ring'] = 99;
    expect(traderDealView(m, deal)).toMatchObject({
      state: 'storage',
      room: 0,
      capacity: 25,
      missingRoom: 79,
    });
  });
  it('uses all native-model gates and allows ore before a Blacksmith', () => {
    for (const th of [5, 6, 7, 8, 18]) {
      const m = village(th, false);
      const view = traderDealView(m, FREE_OFFER);
      expect(view.state).toBe(th < 6 ? 'arrival' : th < 8 ? 'unlock' : 'ready');
      if (th >= 8) {
        expect(view.capacity).toBeGreaterThanOrEqual(10);
        expect(m.buyDeal(FREE_OFFER.id)).toBe(true);
      }
    }
  });
  it('tracks 26 fixed rotations and rejects an old review before any debit', () => {
    const m = village();
    const all = new Set<string>();
    for (let i = 0; i < 26; i++) {
      m.clock = EPOCH + i * WEEK;
      const view = weeklyDealsView(m);
      expect(view.deals[0].deal).toEqual(FREE_OFFER);
      expect(view.deals).toHaveLength(7);
      expect(view.ready).toBe(7);
      expect(view.left).toBe(view.total);
      view.deals.forEach((v) => all.add(v.deal.id));
    }
    expect(all.size).toBe(TRADER_OFFERS.length + 1);
    const old = traderWeek(m.clock);
    m.clock = traderWeekEnds(m.clock);
    const before = structuredClone(m.state);
    expect(m.buyDeal(FREE_OFFER.id, old)).toBe(false);
    expect(m.state).toEqual(before);
    expect(m.buyDeal(FREE_OFFER.id, traderWeek(m.clock))).toBe(true);
    expect(weeklyDealsView(m).deals[0].state).toBe('sold');
  });
  it('prices a stale paid offer from the same ID in a consecutive week only after review', () => {
    const m = village();
    let found = false;
    for (let i = 0; i < 26 && !found; i++) {
      m.clock = EPOCH + i * WEEK;
      const old = traderWeek(m.clock);
      const paid = m.traderDeals.find(
        (d) => d.gems && weeklyDeals(old + 1).some((n) => n.id === d.id),
      );
      if (!paid) continue;
      found = true;
      m.clock = traderWeekEnds(m.clock);
      const before = m.state.gems;
      expect(m.buyDeal(paid.id, old)).toBe(false);
      expect(m.state.gems).toBe(before);
      expect(m.traderBought(paid.id)).toBe(0);
      expect(m.buyDeal(paid.id, traderWeek(m.clock))).toBe(true);
      expect(m.state.gems).toBe(before - paid.gems);
    }
    expect(found).toBe(true);
  });
  it('counts down precisely to Tuesday, in days and UTC, then restarts', () => {
    const reset = traderWeekEnds(EPOCH);
    expect(weeklyCountdown(EPOCH)).toBe('6d 23h');
    expect(weeklyCountdown(reset - 2001)).toBe('3s');
    expect(weeklyCountdown(reset - 1)).toBe('1s');
    expect(weeklyCountdown(reset)).toBe('7d');
    expect(weeklyResetDate(reset)).toContain('Tue');
    expect(weeklyResetDate(reset)).toContain('08:00');
    expect(weeklyResetDate(reset)).toContain('UTC');
  });
});
