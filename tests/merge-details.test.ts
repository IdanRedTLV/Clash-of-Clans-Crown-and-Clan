import { describe, expect, it } from 'vitest';
import { GameModel, makeBuilding } from '../src/game/model';
import { MERGED_KINDS, mergeInputs, mergeQuote, type MergedKind } from '../src/game/native-merges';
import { mergeDetailsView, mergeInputViews, mergeFundingView } from '../src/ui/merge-details';

function village(kind: MergedKind) {
  const m = new GameModel(),
    q = mergeQuote(kind);
  m.state.buildings = [
    makeBuilding(1, 'townhall', 20, 20, q.townhall),
    makeBuilding(2, 'builder', 2, 2, 1),
  ];
  const inputs = mergeInputs(kind).map((input, i) => {
    const b = makeBuilding(10 + i, input.kind, 4 + i * 4, 10, input.level);
    b.geared = input.geared ? true : undefined;
    return b;
  });
  m.state.buildings.push(...inputs);
  for (let i = 0; i < 4; i++)
    m.state.buildings.push(
      makeBuilding(20 + i, 'goldstorage', 4 + i * 3, 28, m.maxLevel('goldstorage')),
    );
  m.state[q.resource] = q.cost;
  return { m, q, inputs };
}

describe('defense merge detail projection', () => {
  for (const kind of MERGED_KINDS) {
    it(`${kind}: distinct candidates agree with the model through all prerequisite states`, () => {
      const { m, q, inputs } = village(kind);
      const original = structuredClone(m.state);
      const baseline = mergeDetailsView(m, kind);
      expect(baseline.requirements.map((r) => r.requirement)).toEqual(mergeInputs(kind));
      expect(baseline.requirements.map((r) => r.building?.id)).toEqual(
        m.mergeCandidates(kind).inputs!.map((b) => b.id),
      );
      expect(baseline.requirements.every((r) => r.state === 'ready')).toBe(true);
      expect(m.state).toEqual(original);
      const first = inputs[0];
      const firstLevel = first.level,
        firstGear = first.geared;
      first.level--;
      expect(mergeInputViews(m, kind).find((r) => r.building?.id === first.id)?.state).toBe(
        'level',
      );
      expect(m.mergeCandidates(kind).inputs).toBeUndefined();
      first.level = firstLevel;
      first.geared = firstGear ? undefined : true;
      expect(mergeInputViews(m, kind).find((r) => r.building?.id === first.id)?.state).toBe('gear');
      first.geared = firstGear;
      first.upgradeEnd = m.clock + 60_000;
      expect(mergeInputViews(m, kind).find((r) => r.building?.id === first.id)?.state).toBe(
        'working',
      );
      first.constructing = true;
      expect(mergeInputViews(m, kind).find((r) => r.building?.id === first.id)?.state).toBe(
        'constructing',
      );
      first.constructing = false;
      delete first.upgradeEnd;
      m.state.buildings = m.state.buildings.filter((b) => b.id !== first.id);
      const partial = mergeInputViews(m, kind);
      expect(partial.map((r) => r.state).sort()).toEqual(['missing', 'ready']);
      expect(partial.filter((r) => r.building).map((r) => r.building!.id)).toEqual([inputs[1].id]);
      m.state.buildings.push(first);
      m.townhall!.level = q.townhall - 1;
      expect(mergeDetailsView(m, kind).issue).toBe(`Requires Town Hall ${q.townhall}`);
      m.townhall!.level = q.townhall;
      const limit = m.maxCount(kind);
      for (let i = 0; i < limit; i++) {
        const b = makeBuilding(100 + i, kind, 5 + 4 * i, 35, 1);
        if (!i) {
          b.constructing = true;
          b.upgradeEnd = m.clock + 60_000;
        }
        m.state.buildings.push(b);
      }
      expect(mergeDetailsView(m, kind)).toMatchObject({
        count: limit,
        limit,
        constructing: 1,
        completed: limit - 1,
        issue: 'All merges built',
      });
    });
    it(`${kind}: resource availability and storage blockers follow the exact cost`, () => {
      const { m, q } = village(kind);
      expect(mergeFundingView(m, kind)).toMatchObject({
        state: 'ready',
        balance: q.cost,
        missing: 0,
        quote: q,
      });
      m.state[q.resource] = q.cost - 10;
      expect(mergeFundingView(m, kind)).toMatchObject({ state: 'short', missing: 10 });
      m.state.buildings = m.state.buildings.filter((b) => b.kind !== 'goldstorage');
      m.state[q.resource] = 0;
      expect(mergeFundingView(m, kind)).toMatchObject({ state: 'storage', missing: q.cost });
      m.state[q.resource] = q.cost;
      expect(mergeFundingView(m, kind).state).toBe('ready');
    });
  }
});
