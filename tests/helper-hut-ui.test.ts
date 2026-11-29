import { describe, expect, it } from 'vitest';
import { GameModel, makeBuilding } from '../src/game/model';
import { alchemistCap, CONVERT_RESOURCES, HELPER_KINDS, helperLevels } from '../src/game/helpers';
import { conversionQuote, helperSessionPreview, helperTargetDetail } from '../src/ui/helper-hut';

function village(th = 18) {
  const m = new GameModel();
  m.state.obstacles = [];
  m.state.buildings = [
    makeBuilding(1, 'townhall', 20, 20, th),
    makeBuilding(2, 'helperhut', 10, 10),
  ];
  let id = 10;
  for (const k of ['goldstorage', 'elixirstorage', 'darkstorage'] as const)
    for (let i = 0; i < m.maxCount(k); i++)
      m.state.buildings.push(makeBuilding(id++, k, 4 + i * 4, 28, m.maxLevel(k)));
  m.state.gems = 100_000;
  m.state.helpers = {};
  m.state.boosts = {};
  return m;
}

describe('Helper Hut display projections', () => {
  for (const kind of HELPER_KINDS) {
    it(`quotes each ${kind} level and exact TH/gem gate`, () => {
      const m = village();
      for (const row of helperLevels(kind)) {
        m.townhall!.level = row.townHall - 1;
        expect(m.helperNext(kind)).toEqual(row);
        expect(m.helperBlocker(kind)).toContain(`Town Hall level ${row.townHall}`);
        m.townhall!.level = row.townHall;
        if (row.cost) {
          m.state.gems = row.cost - 1;
          expect(m.helperBlocker(kind)).toBe('Not enough gems.');
        }
        m.state.gems = row.cost;
        expect(m.helperBlocker(kind)).toBeUndefined();
        expect(m.buyHelper(kind)).toBe(true);
        expect(m.state.gems).toBe(0);
        expect(m.helper(kind)?.level).toBe(row.level);
      }
      expect(m.helperNext(kind)).toBeUndefined();
      expect(m.helperBlocker(kind)).toContain('Maximum level');
    });
  }
  for (const row of helperLevels('alchemist'))
    for (const from of CONVERT_RESOURCES)
      for (const to of CONVERT_RESOURCES.filter((r) => r !== from))
        it(`matches model conversion ${from} → ${to} at level ${row.level}, capped and full storage`, () => {
          const m = village();
          m.state.helpers = { alchemist: { level: row.level } };
          const cap = alchemistCap(row.level, from);
          for (const room of [0, 123, m.resourceCap(to)]) {
            m.state.helpers.alchemist!.readyAt = undefined;
            m.state[from] = cap + 1234;
            m.state[to] = m.resourceCap(to) - room;
            const quote = conversionQuote(m, from, to, null);
            const before = m.state[to];
            expect(quote.max).toBe(cap);
            expect(quote.kept + quote.lost).toBe(quote.out);
            expect(m.convertResources(from, to, quote.take)).toBe(true);
            expect(m.state[from]).toBe(1234);
            expect(m.state[to] - before).toBe(quote.kept);
          }
        });
  it('clamps a source balance decrease, zero, and same-resource selection', () => {
    const m = village();
    m.state.helpers = { alchemist: { level: 1 } };
    m.state.gold = 1000;
    expect(conversionQuote(m, 'gold', 'elixir', 10000).take).toBe(1000);
    expect(conversionQuote(m, 'gold', 'elixir', 0).take).toBe(0);
    expect(conversionQuote(m, 'gold', 'gold', null).take).toBe(0);
    m.state.gold = 0;
    expect(conversionQuote(m, 'gold', 'dark', null)).toMatchObject({ take: 0, max: 0, out: 0 });
  });
  it('distinguishes ordinary, construction, weapon, guardian, gear-up, supercharge and module jobs', () => {
    const m = village();
    const b = makeBuilding(42, 'cannon', 8, 9, 12);
    m.state.buildings.push(b);
    const target = { building: b.id, level: b.level };
    expect(helperTargetDetail(m, target)).toBe('Defense upgrade · Level 12 → 13 · Tile 8, 9');
    b.constructing = true;
    expect(helperTargetDetail(m, target)).toContain('Construction');
    b.constructing = false;
    b.improving = 'gearup';
    expect(helperTargetDetail(m, target)).toContain('Gear-up');
    b.improving = 'supercharge';
    b.supercharge = 1;
    expect(helperTargetDetail(m, target)).toContain('Supercharge 1 → 2');
    b.improving = 'weapon';
    b.weaponLevel = 4;
    expect(helperTargetDetail(m, target)).toContain('Weapon · Level 4 → 5');
    b.improving = 'guardian';
    b.guardianLevel = 3;
    expect(helperTargetDetail(m, target)).toContain('Level 3 → 4');
    b.improving = 'module';
    b.moduleUpgrade = { kind: 'candle', module: 1 };
    b.craftedModules = { candle: [1, 6, 1] };
    expect(helperTargetDetail(m, target)).toContain('Level 6 → 7');
    expect(helperTargetDetail(m, { hero: 'king', level: 12 })).toBe('Hero upgrade · Level 12 → 13');
    expect(helperTargetDetail(m, { research: 'lightning', level: 3 })).toBe(
      'Research · Level 3 → 4',
    );
  });
  for (const kind of ['builder', 'lab'] as const) {
    it(`projects ${kind} early completion and potion expiry`, () => {
      const m = village();
      m.state.helpers = { [kind]: { level: 4 } };
      const boost = kind === 'builder' ? 'builders' : 'laboratory';
      const extra = kind === 'builder' ? 9 : 23;
      expect(helperSessionPreview(m, kind, m.clock + 600_000)).toEqual({
        elapsed: 120,
        saved: 480,
        finishes: true,
      });
      expect(helperSessionPreview(m, kind, m.clock + 100_000_000)).toEqual({
        elapsed: 3600,
        saved: 14400,
        finishes: false,
      });
      m.state.boosts = { [boost]: { start: m.clock, applied: m.clock, end: m.clock + 60_000 } };
      const total = (5 + extra) * 60 + 5 * 120;
      expect(helperSessionPreview(m, kind, m.clock + total * 1000)).toEqual({
        elapsed: 180,
        saved: 720,
        finishes: true,
      });
    });
  }
});
