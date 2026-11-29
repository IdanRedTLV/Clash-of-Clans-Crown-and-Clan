import { describe, it, expect } from 'vitest';
import { BUILDINGS } from '../src/game/data';
import { GameModel, makeBuilding } from '../src/game/model';
import { craftedModules } from '../src/game/crafted-defenses';
import { heroUnlockTownHall } from '../src/game/native-hero-data';
import {
  buildingListSearchText,
  buildingListTile,
  buildingStatusReader,
  matchesBuildingSearch,
  sortedVillageBuildings,
} from '../src/ui/building-list';

function village() {
  const m = new GameModel();
  const hall = makeBuilding(1, 'townhall', 20, 20, 18),
    worker = makeBuilding(2, 'builder', 26, 26),
    mine = makeBuilding(3, 'goldmine', 8, 8),
    wall = makeBuilding(4, 'wall', 12, 12, 4),
    cannon = makeBuilding(5, 'cannon', 14, 14);
  m.state.buildings = [
    hall,
    worker,
    mine,
    wall,
    cannon,
    makeBuilding(6, 'goldstorage', 30, 30, BUILDINGS.goldstorage.maxLevel),
    makeBuilding(7, 'elixirstorage', 32, 32, 1),
  ];
  m.state.obstacles = [];
  m.state.gold = m.state.elixir = m.state.dark = 1_000_000_000;
  return { m, hall, worker, mine, wall, cannon };
}
describe('building directory presentation', () => {
  it('sorts identical buildings by level and exact tile, without collapsing their identities', () => {
    const ar = makeBuilding(1, 'wall', 10, 10, 2),
      higher = makeBuilding(2, 'wall', 9, 9, 12),
      other = makeBuilding(3, 'wall', 6, 10, 2);
    expect(sortedVillageBuildings([ar, other, higher]).map((b) => b.id)).toEqual([2, 3, 1]);
    expect(buildingListTile(ar)).toBe('Tile 11, 11');
    const search = buildingListSearchText(ar);
    expect(matchesBuildingSearch(search, 'wall level 2')).toBe(true);
    expect(matchesBuildingSearch(search, 'Wall  TILE 11,11')).toBe(true);
    expect(matchesBuildingSearch(search, 'tile 1, 1')).toBe(false);
    expect(matchesBuildingSearch(buildingListSearchText(higher), 'level 2')).toBe(false);
    expect(matchesBuildingSearch(search, 'gold mine')).toBe(false);
  });
  it('separates maximum, Town Hall, resource, storage and builder constraints', () => {
    const { m, hall, cannon, worker } = village();
    expect(buildingStatusReader(m)(cannon).state).toBe('upgrade');
    cannon.level = BUILDINGS.cannon.maxLevel;
    expect(buildingStatusReader(m)(cannon).label).toBe('Max level');
    hall.level = 2;
    cannon.level = m.maxLevel('cannon');
    expect(buildingStatusReader(m)(cannon).state).toBe('townhall');
    hall.level = 18;
    cannon.level = 1;
    m.state.gold = 0;
    expect(buildingStatusReader(m)(cannon).label).toMatch(/^Need .* Gold$/);
    hall.level = 2;
    m.state.buildings = m.state.buildings.filter((b) => b.kind !== 'goldstorage');
    expect(m.upgradeCost(hall)).toBeGreaterThan(m.resourceCap('gold'));
    expect(buildingStatusReader(m)(hall).state).toBe('storage');
    cannon.level = 1;
    worker.upgradeEnd = m.clock + 60_000;
    expect(buildingStatusReader(m)(cannon).label).toBe('No free builder');
  });
  it('reads actual construction, ordinary and special jobs with live time', () => {
    const { m, cannon, hall } = village();
    cannon.constructing = true;
    cannon.upgradeEnd = m.clock + 90_000;
    expect(buildingStatusReader(m)(cannon).label).toBe('Construction · 1m 30s left');
    cannon.constructing = false;
    expect(buildingStatusReader(m)(cannon).label).toBe('Upgrade to level 2 · 1m 30s left');
    cannon.improving = 'gearup';
    expect(buildingStatusReader(m)(cannon).label).toBe('Gear Up · 1m 30s left');
    cannon.improving = 'supercharge';
    expect(buildingStatusReader(m)(cannon).label).toBe('Supercharge 1 · 1m 30s left');
    cannon.upgradeEnd = m.clock + 10_000;
    expect(buildingStatusReader(m)(cannon).label).toBe('Supercharge 1 · 10s left');
    hall.upgradeEnd = m.clock + 60_000;
    hall.improving = 'weapon';
    hall.weaponLevel = 3;
    expect(buildingStatusReader(m)(hall).label).toBe('Weapon level 4 · 1m left');
    hall.improving = 'guardian';
    hall.guardianLevel = 2;
    expect(buildingStatusReader(m)(hall).label).toBe('Guardian level 3 · 1m left');
    const station = makeBuilding(9, 'craftingstation', 36, 36);
    station.upgradeEnd = m.clock + 60_000;
    station.improving = 'module';
    station.moduleUpgrade = { kind: 'candle', module: 0 };
    expect(buildingStatusReader(m)(station).label).toBe(
      `${craftedModules('candle')[0].name} level 2 · 1m left`,
    );
  });
  it('reports a real Town Hall prerequisite rather than claiming that it is ready', () => {
    const { m, hall } = village();
    hall.level = heroUnlockTownHall('king');
    const view = buildingStatusReader(m)(hall);
    expect(view.state).toBe('prerequisite');
    expect(view.label).toBe('Hero Hall required');
    expect(view.detail).toContain('Complete Hero Hall level');
  });
  it('reports collectible quantity, partial storage and full storage without claiming a collection', () => {
    const { m, mine } = village();
    mine.stored = 100;
    const capacity = m.resourceCap('gold');
    m.state.gold = capacity - 35;
    const partial = buildingStatusReader(m)(mine);
    expect(partial.state).toBe('collect');
    expect(partial.label).toBe('35 Gold ready');
    expect(partial.detail).toContain('65 Gold will remain');
    m.state.gold = capacity;
    expect(buildingStatusReader(m)(mine).label).toBe('Storage full · 100 stored');
    m.state.gold = 0;
    expect(buildingStatusReader(m)(mine).label).toBe('100 Gold ready');
    expect(mine.stored).toBe(100);
  });
  it('uses Elixir and Wall Ring eligibility, including when every builder is occupied', () => {
    const { m, wall, worker } = village();
    m.state.gold = 0;
    expect(buildingStatusReader(m)(wall).state).toBe('upgrade');
    expect(buildingStatusReader(m)(wall).detail).toContain('Elixir');
    worker.upgradeEnd = m.clock + 60_000;
    expect(buildingStatusReader(m)(wall).state).toBe('builders');
    const ring = m.wallRingQuote([wall.id])!;
    m.addMagicItem('wall-ring', ring.rings);
    expect(buildingStatusReader(m)(wall).label).toBe('Wall Ring available');
  });
});
