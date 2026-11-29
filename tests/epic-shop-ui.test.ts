import { describe, expect, it } from 'vitest';
import { EPIC_ITEM_GEMS, GameModel, makeBuilding } from '../src/game/model';
import {
  HERO_KINDS,
  heroDefaultItems,
  itemHero,
  itemMaxLevel,
  itemRarity,
  itemStats,
  type HeroKind,
} from '../src/game/native-hero-data';
import {
  epicItemsFor,
  epicShopItemView,
  epicShopPreview,
  epicShopRoster,
} from '../src/ui/epic-shop';
import { blacksmithView } from '../src/ui/blacksmith-view';
import { equipmentAttributes, EQUIPMENT_DESCRIPTIONS } from '../src/ui/equipment-attributes';
function village(smith = 10, heroes = HERO_KINDS) {
  const m = new GameModel();
  m.state.buildings = [
    makeBuilding(1, 'townhall', 20, 20, 18),
    makeBuilding(2, 'builder', 3, 3),
    makeBuilding(3, 'herohall', 28, 20, 12),
  ];
  if (smith) m.state.buildings.push(makeBuilding(4, 'blacksmith', 28, 26, smith));
  m.state.king = undefined;
  m.state.heroes = {};
  m.state.heroLineup = [];
  m.state.gear = { levels: {}, loadouts: {} };
  delete m.state.equipment;
  m.state.ores = { shiny: 200, glowy: 100, starry: 20 };
  m.state.gems = 50000;
  m.state.trader = { week: 1, bought: { 'free-glowy-ore': 1 } };
  for (const hero of heroes) {
    if (hero === 'king') m.state.king = { level: 20 };
    else m.state.heroes[hero] = { level: 20 };
    const base = heroDefaultItems(hero);
    m.state.gear.loadouts[hero] = base;
    for (const slug of base) m.state.gear.levels[slug] = 1;
  }
  return m;
}
const catalog = HERO_KINDS.flatMap((hero) => epicItemsFor(hero).map((slug) => ({ hero, slug })));
describe('Epic shop uses the permanent source catalogue and Blacksmith rules', () => {
  it('shows every item for the actual recruited roster, including each single-hero and empty state', () => {
    const m = village();
    const roster = epicShopRoster(m);
    expect(roster.map((r) => r.hero)).toEqual(HERO_KINDS);
    expect(roster.flatMap((r) => r.catalog)).toHaveLength(18);
    expect(new Set(roster.flatMap((r) => r.catalog)).size).toBe(18);
    for (const hero of HERO_KINDS)
      expect(epicShopRoster(village(10, [hero]))).toEqual([
        { hero, catalog: epicItemsFor(hero), owned: 0 },
      ]);
    expect(epicShopRoster(village(0, []))).toEqual([]);
  });
  for (const { hero, slug } of catalog) {
    it(`${slug} exact purchase, forge and wallet gates, ownership and unchanged loadout`, () => {
      const m = village();
      const before = structuredClone(m.gear.loadouts),
        weekly = structuredClone(m.state.trader),
        ore = structuredClone(m.ores);
      expect(itemHero(slug)).toBe(hero);
      expect(itemRarity(slug)).toBe('EPIC');
      expect(epicShopItemView(m, slug)).toMatchObject({
        state: 'ready',
        price: EPIC_ITEM_GEMS,
        inspectLevel: 1,
        canBuyEpic: true,
        afterGems: 50000 - EPIC_ITEM_GEMS,
      });
      const missing = village(0);
      expect(epicShopItemView(missing, slug)).toMatchObject({ state: 'forge', canBuyEpic: false });
      expect(missing.buyEpicItem(slug)).toBe(false);
      const building = makeBuilding(4, 'blacksmith', 28, 26);
      building.constructing = true;
      building.upgradeEnd = missing.clock + 600000;
      missing.state.buildings.push(building);
      expect(epicShopItemView(missing, slug)).toMatchObject({
        state: 'constructing',
        canBuyEpic: false,
      });
      expect(missing.buyEpicItem(slug)).toBe(false);
      m.state.gems = 1499;
      expect(epicShopItemView(m, slug)).toMatchObject({
        state: 'gems',
        missingGems: 1,
        canBuyEpic: false,
      });
      expect(m.buyEpicItem(slug)).toBe(false);
      m.state.gems = 1500;
      expect(epicShopItemView(m, slug).canBuyEpic).toBe(blacksmithView(m, slug).canBuyEpic);
      expect(m.buyEpicItem(slug)).toBe(true);
      expect(epicShopItemView(m, slug)).toMatchObject({
        state: 'owned',
        level: 1,
        equippedSlot: -1,
        canBuyEpic: false,
      });
      expect(m.state.gems).toBe(0);
      expect(m.gear.loadouts).toEqual(before);
      expect(m.state.trader).toEqual(weekly);
      expect(m.ores).toEqual(ore);
      expect(m.buyEpicItem(slug)).toBe(false);
      expect(epicShopRoster(m).find((r) => r.hero === hero)?.owned).toBe(1);
    });
    it(`${slug} preview at every level, both slots and legacy cap`, () => {
      const m = village(1);
      for (let level = 1; level <= itemMaxLevel(slug); level++) {
        const preview = epicShopPreview(slug, level),
          all = equipmentAttributes(slug, level);
        expect(preview.passive).toBe(itemStats(slug, level).passive);
        expect(preview.description).toBe(EQUIPMENT_DESCRIPTIONS[slug]);
        expect(preview.attributes.length).toBeGreaterThan(0);
        for (const row of preview.attributes) expect(all).toContainEqual(row);
      }
      m.gear.levels[slug] = itemMaxLevel(slug);
      const base = heroDefaultItems(hero);
      m.gear.loadouts[hero] = [slug, base[1]];
      expect(epicShopItemView(m, slug)).toMatchObject({
        state: 'owned',
        equippedSlot: 0,
        level: itemMaxLevel(slug),
        surplusCap: true,
      });
      m.gear.loadouts[hero] = [base[0], slug];
      expect(epicShopItemView(m, slug).equippedSlot).toBe(1);
    });
  }
});
