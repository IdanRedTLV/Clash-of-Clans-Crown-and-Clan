import { describe, expect, it } from 'vitest';
import { GameModel, makeBuilding } from '../src/game/model';
import {
  CRAFTED_KINDS,
  craftedArtTier,
  craftedLevel,
  craftedModules,
  moduleUpgrade,
  type CraftedKind,
  type ModuleLevels,
} from '../src/game/crafted-defenses';
import {
  craftingDefenseSummary,
  craftingModuleValue,
  craftingModuleView,
} from '../src/ui/crafting-station';
import { resourceGems } from '../src/game/gem-costs';

function village(storage = true) {
  const m = new GameModel();
  const b = makeBuilding(4, 'craftingstation', 20, 12);
  m.state.buildings = [
    makeBuilding(1, 'townhall', 20, 20, 18),
    makeBuilding(2, 'builder', 30, 30),
    makeBuilding(3, 'builder', 34, 30),
    b,
  ];
  m.state.obstacles = [];
  m.state.king = undefined;
  m.state.heroes = {};
  let id = 10;
  if (storage)
    for (const k of ['goldstorage', 'elixirstorage', 'darkstorage'] as const)
      for (let i = 0; i < m.maxCount(k); i++)
        m.state.buildings.push(makeBuilding(id++, k, 4 + i * 4, 28, m.maxLevel(k)));
  m.state.nextId = id;
  m.state.gold = m.resourceCap('gold');
  m.state.elixir = m.resourceCap('elixir');
  m.state.dark = m.resourceCap('dark');
  m.state.gems = 100000;
  return { m, b };
}
function levelAt(b: ReturnType<typeof village>['b'], kind: CraftedKind, i: number, level: number) {
  const levels: ModuleLevels = [1, 1, 1];
  levels[i] = level;
  b.craftedModules = { ...b.craftedModules, [kind]: levels };
}
describe('Crafting Station UI quote and transaction', () => {
  for (const kind of CRAFTED_KINDS)
    for (let i = 0; i < 3; i++)
      for (let level = 1; level < 10; level++) {
        it(`${kind} module ${i}: level ${level} to ${level + 1} uses the exact quoted cost, duration and result`, () => {
          const { m, b } = village();
          levelAt(b, kind, i, level);
          const q = moduleUpgrade(kind, i, level)!;
          const view = craftingModuleView(m, b, kind, i);
          expect(view.state).toBe('ready');
          expect(view.quote).toEqual(q);
          expect(view.currentValue).toBe(craftingModuleValue(kind, i, level));
          expect(view.nextValue).toBe(craftingModuleValue(kind, i, level + 1));
          expect(view.nextTotal).toBe(view.total + 1);
          const afterLevels = [...b.craftedModules![kind]!] as ModuleLevels;
          afterLevels[i]++;
          expect(view.nextTier).toBe(craftedArtTier(kind, afterLevels));
          m.townhall!.level = q.townHall - 1;
          expect(craftingModuleView(m, b, kind, i).state).toBe('gate');
          m.townhall!.level = 18;
          m.state[q.resource] = q.cost;
          expect(m.upgradeCraftedModule(b.id, kind, i)).toBe(true);
          expect(m.state[q.resource]).toBe(0);
          expect(b.upgradeEnd).toBe(m.clock + q.seconds * 1000);
          expect(craftingModuleView(m, b, kind, i).state).toBe('running');
          expect(
            craftingModuleView(
              m,
              b,
              CRAFTED_KINDS.find((k) => k !== kind)!,
              0,
            ).state,
          ).toBe('station-busy');
          m.tick(b.upgradeEnd!);
          expect(b.craftedModules![kind]![i]).toBe(level + 1);
          expect(craftedLevel(b.craftedModules![kind]!)).toBe(view.nextTotal);
          expect(b.moduleUpgrade).toBeUndefined();
        });
      }
  for (const kind of CRAFTED_KINDS)
    for (let i = 0; i < 3; i++)
      it(`${kind} module ${i} max, shortfall, busy and storage states`, () => {
        const { m, b } = village();
        levelAt(b, kind, i, 10);
        expect(craftingModuleView(m, b, kind, i)).toMatchObject({
          quote: null,
          state: 'maximum',
          canRequest: false,
        });
        levelAt(b, kind, i, 1);
        const q = moduleUpgrade(kind, i, 1)!;
        m.state[q.resource] = q.cost - 1000;
        expect(craftingModuleView(m, b, kind, i)).toMatchObject({
          state: 'short',
          missing: 1000,
          gems: resourceGems(q.resource, 1000),
          canRequest: true,
        });
        expect(m.upgradeCraftedModule(b.id, kind, i)).toBe(false);
        expect(m.shortfallOffer?.missing).toBe(1000);
        const before = m.state.gems;
        expect(m.buyShortfall()).toBe(true);
        expect(m.state.gems).toBe(before - resourceGems(q.resource, 1000));
        expect(b.moduleUpgrade).toEqual({ kind, module: i });
        const low = village(false);
        levelAt(low.b, kind, i, 9);
        const expensive = moduleUpgrade(kind, i, 9)!;
        low.m.state[expensive.resource] = 0;
        expect(craftingModuleView(low.m, low.b, kind, i).state).toBe('storage');
        expect(low.m.upgradeCraftedModule(low.b.id, kind, i)).toBe(false);
        expect(low.m.shortfallOffer).toBeNull();
        for (let j = 0; j < 2; j++) {
          const job = makeBuilding(100 + j, 'goldmine', 4 + j * 4, 8);
          job.upgradeEnd = low.m.clock + 600000;
          low.m.state.buildings.push(job);
        }
        expect(craftingModuleView(low.m, low.b, kind, i).state).toBe('builders');
      });
  for (const scenario of [
    'level',
    'station gone',
    'station replaced',
    'working',
    'builders',
    'gate',
    'storage',
  ] as const)
    it(`rejects stale gem offer when ${scenario} changes without taking gems`, () => {
      const { m, b } = village();
      const kind = 'candle',
        module = 0,
        level = 9;
      levelAt(b, kind, module, level);
      const q = moduleUpgrade(kind, module, level)!;
      m.state[q.resource] = 0;
      expect(m.upgradeCraftedModule(b.id, kind, module)).toBe(false);
      expect(m.shortfallOffer).not.toBeNull();
      if (scenario === 'level') levelAt(b, kind, module, 8);
      if (scenario === 'station gone') m.state.buildings = m.state.buildings.filter((v) => v !== b);
      if (scenario === 'station replaced')
        m.state.buildings = m.state.buildings.map((v) => (v === b ? { ...b } : v));
      if (scenario === 'working') b.upgradeEnd = m.clock + 100000;
      if (scenario === 'builders')
        m.state.buildings = m.state.buildings.filter((v) => v.kind !== 'builder');
      if (scenario === 'gate') m.townhall!.level = q.townHall - 1;
      if (scenario === 'storage')
        m.state.buildings = m.state.buildings.filter((v) => v.kind !== 'elixirstorage');
      const before = m.state.gems;
      expect(m.buyShortfall()).toBe(false);
      expect(m.state.gems).toBe(before);
      expect(m.state[q.resource]).toBe(0);
      expect(m.shortfallOffer).toBeNull();
    });
  it('summaries retain all three module special effects and ranges', () => {
    const { b } = village();
    expect(craftingDefenseSummary(b, 'candle')).toMatchObject({
      range: '10.5',
      stats: { stageTargets: [6, 4, 3], stageStarts: [60, 95] },
    });
    expect(craftingDefenseSummary(b, 'hunter')).toMatchObject({
      range: '9.5',
      stats: { heroMultiplier: 2, poisonSeconds: 3 },
    });
    expect(craftingDefenseSummary(b, 'cake')).toMatchObject({
      range: '3–12',
      stats: { bombDelay: 1.999 },
    });
    expect(craftingModuleValue('hunter', 2, 10)).toBe('Poison level 12');
    expect(craftingModuleValue('cake', 2, 10)).toBe('950 explosion damage');
    for (const kind of CRAFTED_KINDS) expect(craftedModules(kind)).toHaveLength(3);
  });
});
