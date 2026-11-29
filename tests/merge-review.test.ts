import { describe, it, expect } from 'vitest';
import { GameModel, makeBuilding } from '../src/game/model';
import { MERGED_KINDS, mergeInputs, mergeQuote, type MergedKind } from '../src/game/native-merges';
import { createMergeReview, mergeReviewView } from '../src/ui/merge-review';
import { resourceGems } from '../src/game/gem-costs';

function fixture(kind: MergedKind, anchorIndex = 1) {
  const m = new GameModel(),
    q = mergeQuote(kind);
  m.state.buildings = [
    makeBuilding(1, 'townhall', 20, 20, q.townhall),
    makeBuilding(2, 'builder', 2, 2, 1),
    makeBuilding(3, 'builder', 5, 2, 1),
  ];
  const pair = mergeInputs(kind).map((input, i) => {
    const b = makeBuilding(10 + i, input.kind, 6 + i * 4, 10, input.level);
    b.geared = input.geared ? true : undefined;
    return b;
  });
  m.state.buildings.push(...pair);
  for (let i = 0; i < 4; i++)
    m.state.buildings.push(
      makeBuilding(20 + i, 'goldstorage', 4 + i * 4, 28, m.maxLevel('goldstorage')),
    );
  m.state.nextId = 100;
  m.state[q.resource] = q.cost;
  m.state.gems = 100000;
  const pending = createMergeReview(m, kind, pair[anchorIndex].id)!;
  return { m, q, pair, pending };
}

describe('defense merge review', () => {
  for (const kind of MERGED_KINDS)
    for (const anchorIndex of [0, 1]) {
      it(`${kind} anchor ${anchorIndex}: keeps the exact ordered reviewed pair and result site`, () => {
        const { m, q, pair, pending } = fixture(kind, anchorIndex);
        const initial = structuredClone(m.state),
          view = mergeReviewView(m, pending);
        expect(m.state).toEqual(initial);
        expect(view.state).toBe('ready');
        expect(view.action).toBe('Start merge');
        expect(view.rows.map((r) => r.id)).toEqual(
          m.mergeCandidates(kind, pending.anchor).inputs!.map((b) => b.id),
        );
        expect(view.rows.filter((r) => r.selected).map((r) => r.id)).toEqual([
          pair[anchorIndex].id,
        ]);
        expect(view.site?.id).toBe(pending.inputs[0]);
        const partner = pair[1 - anchorIndex];
        const alternative = makeBuilding(8, partner.kind, 16, 10, partner.level);
        alternative.geared = partner.geared;
        m.state.buildings.push(alternative);
        expect(mergeReviewView(m, pending).rows.map((r) => r.id)).toEqual(pending.inputs);
        m.state.buildings = m.state.buildings.filter((b) => b.id !== partner.id);
        const stale = mergeReviewView(m, pending);
        expect(stale.state).toBe('blocked');
        expect(stale.site).toBeUndefined();
        expect(stale.rows.find((r) => r.id === partner.id)).toMatchObject({
          display: { id: partner.id, x: partner.x, y: partner.y },
          eligible: false,
          notes: ['No longer in your village'],
        });
        expect(stale.rows.map((r) => r.id)).not.toContain(alternative.id);
        expect(m.merge(kind, pending.anchor, pending.inputs)).toBe(false);
        expect(m.state[q.resource]).toBe(q.cost);
      });
      it(`${kind} anchor ${anchorIndex}: quote, builder, and stale gem review stay transactional`, () => {
        const { m, q, pair, pending } = fixture(kind, anchorIndex);
        m.state[q.resource] = q.cost - 1000;
        const short = mergeReviewView(m, pending);
        expect(short).toMatchObject({
          state: 'short',
          action: 'Review missing resources',
          funding: { missing: 1000 },
          gems: resourceGems(q.resource, 1000),
        });
        expect(m.merge(kind, pending.anchor, pending.inputs)).toBe(false);
        expect(m.shortfallOffer).toMatchObject({ missing: 1000, gems: short.gems });
        const wallet = m.state.gems,
          balance = m.state[q.resource],
          partner = pair[1 - anchorIndex];
        partner.upgradeEnd = m.clock + 60000;
        expect(m.buyShortfall()).toBe(false);
        expect(m.state.gems).toBe(wallet);
        expect(m.state[q.resource]).toBe(balance);
        expect(m.state.buildings.find((b) => b.id === partner.id)).toBe(partner);
        delete partner.upgradeEnd;
        expect(m.merge(kind, pending.anchor, pending.inputs)).toBe(false);
        for (const b of m.state.buildings.filter((b) => b.kind === 'builder'))
          b.upgradeEnd = m.clock + 60000;
        expect(m.buyShortfall()).toBe(false);
        expect(m.state.gems).toBe(wallet);
        expect(m.state[q.resource]).toBe(balance);
        for (const b of m.state.buildings.filter((b) => b.kind === 'builder')) delete b.upgradeEnd;
        expect(m.merge(kind, pending.anchor, pending.inputs)).toBe(false);
        m.state.buildings = m.state.buildings.filter((b) => b.kind !== 'goldstorage');
        expect(mergeReviewView(m, pending).funding.state).toBe('storage');
        expect(m.buyShortfall()).toBe(false);
        expect(m.state.gems).toBe(wallet);
        for (let i = 0; i < 4; i++)
          m.state.buildings.push(
            makeBuilding(20 + i, 'goldstorage', 4 + i * 4, 28, m.maxLevel('goldstorage')),
          );
        expect(m.merge(kind, pending.anchor, pending.inputs)).toBe(false);
        const site = mergeReviewView(m, pending).site!;
        expect(m.buyShortfall()).toBe(true);
        const merged = m.state.buildings.find((b) => b.id === m.selected)!;
        expect(merged).toMatchObject({
          kind,
          x: site.x,
          y: site.y,
          level: 1,
          constructing: true,
          upgradeEnd: m.clock + q.seconds * 1000,
        });
        expect(m.state[q.resource]).toBe(0);
        expect(m.state.gems).toBe(wallet - short.gems);
        expect(m.state.buildings.some((b) => pending.inputs.includes(b.id))).toBe(false);
      });
    }
});
