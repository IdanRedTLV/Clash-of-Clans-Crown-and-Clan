import { describe, expect, it } from 'vitest';
import { GameModel, makeBuilding, EPIC_ITEM_GEMS } from '../src/game/model';
import {
  HERO_KINDS,
  heroDefaultItems,
  heroItems,
  itemLevelCap,
  itemMaxLevel,
  itemRarity,
  itemRow,
  itemUpgradeCost,
  type HeroKind,
} from '../src/game/native-hero-data';
import { ORE_KEYS, ORES } from '../src/game/equipment';
import { num } from '../src/game/native-data';
import { blacksmithView } from '../src/ui/blacksmith-view';
import { EQUIPMENT_DESCRIPTIONS, equipmentAttributes } from '../src/ui/equipment-attributes';

function village(smith = 10) {
  const m = new GameModel();
  m.state.buildings = [
    makeBuilding(1, 'townhall', 20, 20, 18),
    makeBuilding(2, 'herohall', 30, 20, 12),
    makeBuilding(3, 'builder', 3, 3, 1),
  ];
  if (smith) m.state.buildings.push(makeBuilding(4, 'blacksmith', 30, 26, smith));
  m.state.king = { level: 1 };
  m.state.heroes = Object.fromEntries(
    HERO_KINDS.filter((h) => h !== 'king').map((h) => [h, { level: 1 }]),
  );
  m.state.gear = {
    levels: Object.fromEntries(HERO_KINDS.flatMap((h) => heroDefaultItems(h).map((s) => [s, 1]))),
    loadouts: Object.fromEntries(HERO_KINDS.map((h) => [h, heroDefaultItems(h)])),
  };
  delete m.state.equipment;
  m.state.ores = { shiny: 0, glowy: 0, starry: 0 };
  m.state.gems = 1e6;
  return m;
}
const all = HERO_KINDS.flatMap((h) => heroItems(h));

describe('Blacksmith equipment view', () => {
  it('has authored, comprehensible ability attributes for every item and every level', () => {
    expect(Object.keys(EQUIPMENT_DESCRIPTIONS).sort()).toEqual([...all].sort());
    for (const slug of all) {
      const labels = equipmentAttributes(slug, 1).map(([label]) => label);
      expect(labels.length, slug).toBeGreaterThan(4);
      expect(new Set(labels).size).toBe(labels.length);
      for (let level = 1; level <= itemMaxLevel(slug); level++) {
        const rows = equipmentAttributes(slug, level);
        expect(
          rows.map(([label]) => label),
          `${slug} level ${level}`,
        ).toEqual(labels);
        expect(
          rows.every(([, v]) => v && !/\b(?:undefined|NaN|Infinity)\b/.test(v)),
          `${slug} level ${level}`,
        ).toBe(true);
      }
    }
  });
  for (const slug of all)
    it(`${slug}: exact level gate, cap, ore and reviewed payment`, () => {
      for (let smith = 1; smith <= 10; smith++) {
        const m = village(smith),
          cap = itemLevelCap(slug, smith),
          max = itemMaxLevel(slug);
        m.gear.levels[slug] = Math.max(1, cap);
        const view = blacksmithView(m, slug);
        expect(view.cap).toBe(cap);
        expect(view.max).toBe(max);
        expect(view.canUpgrade).toBe(false);
        if (cap < max) {
          expect(view.state).toBe('capped');
          expect(view.nextGate).toBe(
            num(itemRow(slug, Math.max(1, cap) + 1), 'RequiredBlacksmithLevel', 1),
          );
        } else expect(view.state).toBe('maximum');
      }
      const m = village(10);
      m.gear.levels[slug] = 8;
      const cost = itemUpgradeCost(slug, 8)!;
      m.state.ores = { shiny: Math.floor(cost.shiny / 2), glowy: 0, starry: 0 };
      const view = blacksmithView(m, slug);
      expect(view.cost).toEqual(cost);
      expect(view.canUpgrade).toBe(true);
      expect(view.rows.map((r) => [r.kind, r.required, r.used, r.missing, r.gems])).toEqual(
        ORE_KEYS.filter((k) => cost[k]).map((k) => [
          k,
          cost[k],
          Math.min(cost[k], m.ores[k]),
          Math.max(0, cost[k] - m.ores[k]),
          Math.max(0, cost[k] - m.ores[k]) * ORES[k].gems,
        ]),
      );
      const purchase = { slug, level: 8, gems: view.gems },
        oldWallet = m.state.gems;
      expect(blacksmithView(m, slug, purchase).canConfirm).toBe(true);
      m.state.ores = { ...cost };
      expect(blacksmithView(m, slug, purchase).canConfirm).toBe(true);
      expect(blacksmithView(m, slug, purchase).gems).toBe(0);
      m.state.ores = { shiny: 0, glowy: 0, starry: 0 };
      expect(blacksmithView(m, slug, purchase).canConfirm).toBe(false);
      expect(m.upgradeItem(slug, 8, purchase.gems)).toBe(false);
      expect(m.state.gems).toBe(oldWallet);
      m.gear.levels[slug] = 9;
      expect(blacksmithView(m, slug, purchase).canConfirm).toBe(false);
      expect(m.upgradeItem(slug, 8, purchase.gems)).toBe(false);
    });
  it('distinguishes locked common equipment, unowned Epics and preview defaults', () => {
    const m = village(0),
      puppet = blacksmithView(m, 'barbarian-puppet');
    expect(puppet).toMatchObject({
      owned: true,
      canUpgrade: false,
      canEquip: false,
      state: 'preview',
    });
    expect(blacksmithView(m, 'piercing-arrow')).toMatchObject({
      state: 'locked',
      unlockLevel: 2,
      owned: false,
    });
    expect(blacksmithView(m, 'fireball')).toMatchObject({
      state: 'epic',
      owned: false,
      canBuyEpic: false,
    });
    const forge = village(10);
    forge.state.gems = EPIC_ITEM_GEMS - 1;
    expect(blacksmithView(forge, 'fireball').canBuyEpic).toBe(false);
    forge.state.gems = EPIC_ITEM_GEMS;
    expect(blacksmithView(forge, 'fireball').canBuyEpic).toBe(true);
    expect(forge.buyEpicItem('fireball')).toBe(true);
    expect(blacksmithView(forge, 'fireball').owned).toBe(true);
    expect(blacksmithView(forge, 'fireball').canBuyEpic).toBe(false);
  });
});
