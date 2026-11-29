import { describe, expect, it } from 'vitest';
import { GameModel, makeBuilding } from '../src/game/model';
import { MAGIC_ITEMS, MAGIC_ITEM_KINDS } from '../src/game/magic-items';
import {
  magicBookTargets,
  magicInventorySummary,
  magicInventoryView,
} from '../src/ui/magic-inventory';
import { TROOP_KEYS, SPELL_KEYS } from '../src/game/data';

function village(th = 18) {
  const m = new GameModel();
  m.state.obstacles = [];
  m.state.buildings = [
    makeBuilding(1, 'townhall', 20, 20, th),
    makeBuilding(2, 'builder', 3, 3),
    makeBuilding(3, 'builder', 6, 3),
  ];
  m.state.king = undefined;
  m.state.heroes = {};
  m.state.heroLineup = [];
  m.state.pets = { levels: {}, assigned: {} };
  m.state.magicItems = {};
  m.state.boosts = {};
  m.state.troopLevels = Object.fromEntries(TROOP_KEYS.map((kind) => [kind, 1])) as NonNullable<
    typeof m.state.troopLevels
  >;
  m.state.spellLevels = Object.fromEntries(SPELL_KEYS.map((kind) => [kind, 1])) as NonNullable<
    typeof m.state.spellLevels
  >;
  m.state.gems = 0;
  m.state.gold = m.state.elixir = m.state.dark = 0;
  if (th === 18) {
    let id = 10;
    for (const k of [
      'laboratory',
      'herohall',
      'pethouse',
      'barracks',
      'darkbarracks',
      'spellfactory',
      'darkspellfactory',
      'workshop',
    ] as const)
      m.state.buildings.push(makeBuilding(id++, k, 4, 12, m.maxLevel(k)));
    m.state.king = { level: 20 };
    m.state.heroLineup = ['king'];
    m.state.pets.levels.lassi = 1;
  }
  return m;
}
describe('Magic inventory displays actual item transactions', () => {
  for (const kind of MAGIC_ITEM_KINDS)
    it(`${kind} count, limit, surplus, and sale`, () => {
      const m = village();
      const d = MAGIC_ITEMS[kind];
      expect(magicInventoryView(m, kind)).toMatchObject({ held: 0, space: d.max, surplus: 0 });
      m.addMagicItem(kind, d.max);
      expect(magicInventoryView(m, kind)).toMatchObject({ held: d.max, space: 0, surplus: 0 });
      m.state.magicItems![kind] = 99;
      expect(magicInventoryView(m, kind)).toMatchObject({
        held: 99,
        space: 0,
        surplus: 99 - d.max,
      });
      expect(m.sellMagicItem(kind)).toBe(d.gemValue > 0);
      expect(m.state.gems).toBe(d.gemValue);
      expect(m.magicItemCount(kind)).toBe(d.gemValue ? 98 : 99);
      expect(magicInventorySummary(m)).toMatchObject({
        held: m.magicItemCount(kind),
        owned: 1,
        active: 0,
      });
    });
  for (const kind of MAGIC_ITEM_KINDS.filter((k) => 'fill' in MAGIC_ITEMS[k].effect))
    it(`${kind}: preview to actual fill, full and empty storage`, () => {
      const m = village();
      m.addMagicItem(kind);
      const quote = magicInventoryView(m, kind).rune!;
      m.state[quote.resource] = Math.floor(quote.capacity / 2);
      const view = magicInventoryView(m, kind);
      expect(view.rune?.added).toBe(quote.capacity - m.state[quote.resource]);
      expect(m.useRune(kind)).toBe(true);
      expect(m.state[quote.resource]).toBe(quote.capacity);
      expect(magicInventoryView(m, kind).rune?.added).toBe(0);
      m.addMagicItem(kind);
      expect(m.useRune(kind)).toBe(false);
      expect(m.magicItemCount(kind)).toBe(1);
    });
  for (const kind of MAGIC_ITEM_KINDS.filter((k) => 'boost' in MAGIC_ITEMS[k].effect))
    it(`${kind}: exact duration, extension and empty active timer`, () => {
      const m = village();
      m.addMagicItem(kind, 2);
      const pre = magicInventoryView(m, kind).boost!;
      expect(pre.issue).toBeUndefined();
      expect(m.usePotion(kind)).toBe(true);
      expect(magicInventoryView(m, kind).boost?.left).toBe(pre.seconds);
      expect(m.usePotion(kind)).toBe(true);
      expect(magicInventoryView(m, kind)).toMatchObject({
        held: 0,
        boost: { left: pre.seconds * 2, issue: 'No potion held.' },
      });
      expect(magicInventorySummary(m).active).toBe(1);
    });
  it('does not offer invalid Power/Hero Potion use', () => {
    const m = village();
    m.addMagicItem('power-potion');
    m.addMagicItem('hero-potion');
    for (const k of TROOP_KEYS) m.state.troopLevels[k] = m.townHallTroopLevel(k);
    for (const k of SPELL_KEYS) m.state.spellLevels[k] = m.townHallSpellLevel(k);
    m.state.king!.level = m.townHallHeroLevel('king');
    m.state.pets!.levels.lassi = m.townHallPetLevel('lassi');
    expect(magicInventoryView(m, 'power-potion').boost?.issue).toContain('Town Hall maximum');
    expect(magicInventoryView(m, 'hero-potion').boost?.issue).toContain('Town Hall maximum');
    expect(m.usePotion('power-potion')).toBe(false);
    expect(m.usePotion('hero-potion')).toBe(false);
    m.state.king = undefined;
    m.state.heroLineup = [];
    m.state.pets = { levels: {}, assigned: {} };
    expect(magicInventoryView(m, 'hero-potion').boost?.issue).toContain('no hero');
  });
  it('names each job and the preferred specific Book before the fallback', () => {
    const m = village();
    const b = makeBuilding(100, 'cannon', 7, 8, 12),
      duplicate = makeBuilding(101, 'cannon', 12, 8, 12),
      module = makeBuilding(102, 'craftingstation', 20, 8);
    for (const target of [b, duplicate, module]) {
      target.upgradeStart = m.clock;
      target.upgradeEnd = m.clock + 600000;
      m.state.buildings.push(target);
    }
    module.improving = 'module';
    module.moduleUpgrade = { kind: 'candle', module: 1 };
    module.craftedModules = { candle: [1, 4, 1] };
    m.state.research = { kind: 'archer', end: m.clock + 600000 };
    m.state.king!.upgradeEnd = m.clock + 600000;
    m.state.pets!.research = { kind: 'lassi', start: m.clock, end: m.clock + 600000 };
    for (const k of MAGIC_ITEM_KINDS.filter((k) => 'finish' in MAGIC_ITEMS[k].effect))
      m.addMagicItem(k);
    const jobs = magicBookTargets(m);
    expect(jobs).toHaveLength(6);
    expect(jobs.map((j) => j.key)).toHaveLength(new Set(jobs.map((j) => j.key)).size);
    expect(jobs.find((j) => j.action === 'book-building:100')?.detail).toContain('Tile 7, 8');
    expect(jobs.find((j) => j.action === 'book-building:102')?.detail).toContain('Hot Candle');
    expect(jobs.find((j) => j.action === 'book-research')?.name).toBe('Archer');
    expect(jobs.find((j) => j.action === 'book-pet')?.name).toBe('L.A.S.S.I');
    expect(magicInventoryView(m, 'book-of-building').books).toHaveLength(3);
    expect(magicInventoryView(m, 'book-of-everything')).toMatchObject({ books: [], reserved: 6 });
    m.state.magicItems!['book-of-building'] = 0;
    expect(magicInventoryView(m, 'book-of-everything').books).toHaveLength(3);
    m.state.research = { kind: 'lightning', end: m.clock + 600000 };
    expect(magicInventoryView(m, 'book-of-spells').books[0].name).toContain('Lightning');
    expect(magicInventoryView(m, 'book-of-fighting').books).toHaveLength(0);
  });
});
