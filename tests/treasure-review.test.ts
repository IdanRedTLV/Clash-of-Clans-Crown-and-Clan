import { describe, expect, it } from 'vitest';
import { GameModel, makeBuilding } from '../src/game/model';
import { TREASURE_PACKS, packAmount, resourceGems } from '../src/game/gem-costs';
import { reviewTreasure, treasureReviewView } from '../src/ui/treasure-review';
function village(th = 18) {
  const m = new GameModel();
  m.state.buildings = [makeBuilding(1, 'townhall', 20, 20, th), makeBuilding(2, 'builder', 3, 3)];
  let id = 10;
  for (const k of ['goldstorage', 'elixirstorage', 'darkstorage'] as const)
    for (let i = 0; i < m.maxCount(k); i++)
      m.state.buildings.push(makeBuilding(id++, k, 4 + i * 4, 28, m.maxLevel(k)));
  m.state.obstacles = [];
  m.state.gold = m.state.elixir = m.state.dark = 0;
  m.state.gems = 100000;
  return m;
}
describe('Treasure review uses the actual model price and purchase', () => {
  for (let th = 1; th <= 18; th++)
    it(`Town Hall ${th}: all nine storage pack terms and exact purchase`, () => {
      for (const p of TREASURE_PACKS) {
        const m = village(th),
          cap = m.resourceCap(p.resource),
          review = reviewTreasure(m, p.resource, p.share),
          view = treasureReviewView(m, review);
        const amount = p.share === 100 ? cap : Math.floor((cap * p.share) / 100);
        expect(view.quote.amount).toBe(amount);
        expect(view.quote.gems).toBe(resourceGems(p.resource, amount));
        expect(view.capacity).toBe(cap);
        expect(view.room).toBe(cap);
        if (!amount) {
          expect(view.state).toBe('storage');
          expect(m.buyResourcePack(p.resource, p.share, review.reviewed)).toBe(false);
          continue;
        }
        expect(view.canBuy).toBe(true);
        const wallet = m.state.gems;
        expect(m.buyResourcePack(p.resource, p.share, review.reviewed)).toBe(true);
        expect(m.state[p.resource]).toBe(amount);
        expect(m.state.gems).toBe(wallet - view.quote.gems);
      }
    });
  for (const p of TREASURE_PACKS) {
    it(`${p.resource} ${p.share}% storage threshold and exact gem balance`, () => {
      const m = village(),
        cap = m.resourceCap(p.resource),
        expected = p.share === 100 ? 1 : Math.floor((cap * p.share) / 100);
      m.state[p.resource] = cap - expected;
      const review = reviewTreasure(m, p.resource, p.share),
        view = treasureReviewView(m, review);
      expect(view.quote.amount).toBe(expected);
      m.state.gems = view.quote.gems - 1;
      expect(treasureReviewView(m, review)).toMatchObject({
        state: 'gems',
        missingGems: 1,
        canBuy: false,
      });
      expect(m.buyResourcePack(p.resource, p.share, review.reviewed)).toBe(false);
      m.state.gems = view.quote.gems;
      m.state[p.resource] += 1;
      expect(treasureReviewView(m, review)).toMatchObject({ state: 'storage', canBuy: false });
      expect(m.buyResourcePack(p.resource, p.share, review.reviewed)).toBe(false);
      m.state[p.resource] -= 1;
      expect(treasureReviewView(m, review).canBuy).toBe(true);
      expect(m.buyResourcePack(p.resource, p.share, review.reviewed)).toBe(true);
      expect(m.state[p.resource]).toBe(cap);
      expect(m.state.gems).toBe(0);
    });
  }
  for (const r of ['gold', 'elixir', 'dark'] as const) {
    it(`${r}: fill pack changes both up and down, no stale debit`, () => {
      const m = village(),
        cap = m.resourceCap(r);
      m.state[r] = Math.floor(cap / 2);
      const reviewed = reviewTreasure(m, r, 100);
      m.state[r] = Math.floor(cap / 3);
      let v = treasureReviewView(m, reviewed);
      expect(v.state).toBe('changed');
      expect(v.canReview).toBe(true);
      expect(v.quote.amount).toBeGreaterThan(reviewed.reviewed.amount);
      const balance = m.state[r],
        gems = m.state.gems;
      expect(m.buyResourcePack(r, 100, reviewed.reviewed)).toBe(false);
      expect(m.state[r]).toBe(balance);
      expect(m.state.gems).toBe(gems);
      m.state[r] = Math.floor((cap * 3) / 4);
      v = treasureReviewView(m, reviewed);
      expect(v.quote.amount).toBeLessThan(reviewed.reviewed.amount);
      expect(v.canBuy).toBe(false);
      const refreshed = reviewTreasure(m, r, 100);
      expect(treasureReviewView(m, refreshed).canBuy).toBe(true);
      expect(m.buyResourcePack(r, 100, refreshed.reviewed)).toBe(true);
      expect(m.state[r]).toBe(cap);
      expect(m.state.gems).toBe(gems - refreshed.reviewed.gems);
    });
  }
  it('only changes fixed-size packs when capacity changes, not ordinary room', () => {
    const m = village(),
      r = 'gold',
      review = reviewTreasure(m, r, 10);
    m.state.gold = 1000;
    expect(treasureReviewView(m, review).changed).toBe(false);
    m.state.buildings = m.state.buildings.filter((b) => b.kind !== 'goldstorage');
    const view = treasureReviewView(m, review);
    expect(view.changed).toBe(true);
    expect(m.buyResourcePack(r, 10, review.reviewed)).toBe(false);
    expect(m.state.gold).toBe(1000);
    expect(m.state.gems).toBe(100000);
  });
  it('does not sell fractional units or charge a stale same-price amount', () => {
    expect(packAmount(100, 6999.5, 7000)).toBe(0);
    expect(packAmount(100, 6998.5, 7000)).toBe(1);
    const m = village(2),
      cap = m.resourceCap('gold');
    m.state.gold = cap - 2;
    const review = reviewTreasure(m, 'gold', 100);
    m.state.gold = cap - 1;
    const actual = treasureReviewView(m, review);
    expect(actual.quote.gems).toBe(review.reviewed.gems);
    expect(actual.changed).toBe(true);
    expect(m.buyResourcePack('gold', 100, review.reviewed)).toBe(false);
    expect(m.state.gems).toBe(100000);
  });
});
