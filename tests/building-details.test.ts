import { describe, expect, it } from 'vitest';
import { buildingDetailDestination, compareBuildingStats } from '../src/ui/building-details';
import { makeBuilding } from '../src/game/model';

describe('building details comparisons', () => {
  it('joins rows by label, including new and removed rows and non-numeric changes', () => {
    expect(
      compareBuildingStats(
        [
          ['Heart', 'HP', '1,000'],
          ['Gauge', 'Attack speed', '2s'],
          ['Radar', 'Mode', 'Single'],
          ['X', 'Removed', '10'],
        ],
        [
          ['Target', 'Range', '8 tiles'],
          ['Radar', 'Mode', 'Multi'],
          ['Gauge', 'Attack speed', '1s'],
          ['Heart', 'HP', '1,200'],
        ],
      ),
    ).toEqual([
      { icon: 'Heart', label: 'HP', current: '1,000', next: '1,200', change: 'better' },
      { icon: 'Gauge', label: 'Attack speed', current: '2s', next: '1s', change: 'lower' },
      { icon: 'Radar', label: 'Mode', current: 'Single', next: 'Multi', change: 'changed' },
      { icon: 'X', label: 'Removed', current: '10', next: '—', change: 'changed' },
      { icon: 'Target', label: 'Range', current: '—', next: '8 tiles', change: 'changed' },
    ]);
  });
  it('does not mark an unavailable next level as an improvement', () => {
    expect(compareBuildingStats([['Heart', 'HP', '100']], [], true)[0]).toMatchObject({
      next: '—',
      change: 'same',
    });
  });
  it('previews regular construction and special jobs without mutating the building', () => {
    const b = makeBuilding(1, 'cannon', 0, 0, 8);
    expect(buildingDetailDestination(b)?.building.level).toBe(9);
    expect(buildingDetailDestination({ ...b, constructing: true })).toBeNull();
    expect(
      buildingDetailDestination({ ...b, upgradeEnd: 100, improving: 'gearup' })?.building,
    ).toMatchObject({ level: 8, geared: true });
    const station = {
      ...makeBuilding(2, 'craftingstation', 0, 0, 1),
      crafted: 'candle' as const,
      craftedModules: { candle: [1, 2, 3] as [number, number, number] },
      moduleUpgrade: { kind: 'candle' as const, module: 1 },
      improving: 'module' as const,
      upgradeEnd: 100,
    };
    expect(buildingDetailDestination(station)?.building.craftedModules?.candle).toEqual([1, 3, 3]);
    expect(station.craftedModules.candle).toEqual([1, 2, 3]);
  });
});
