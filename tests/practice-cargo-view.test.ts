import { describe, expect, it } from 'vitest';
import { GameModel, makeBuilding } from '../src/game/model';
import { emptyArmy, emptySpells } from '../src/game/army';
import { TROOPS, TROOP_KEYS, type TroopKind } from '../src/game/data';
import { isSiege, superOriginal } from '../src/game/special-troops';
import {
  prepareSiegeCargo,
  siegeCargoCapacity,
  type SiegeCargoEntry,
} from '../src/game/siege-cargo';
import {
  canOpenPracticeCargo,
  changePracticeCargo,
  practiceCargoView,
} from '../src/ui/practice-cargo-view';
import { campaignView } from '../src/ui/campaign-view';

function village(castleLevel: number) {
  const model = new GameModel();
  model.state.buildings = [
    makeBuilding(1, 'townhall', 24, 18, 18),
    makeBuilding(2, 'clancastle', 36, 32, castleLevel),
    makeBuilding(3, 'cannon', 34, 18, 1),
    makeBuilding(4, 'workshop', 30, 32, 8),
    makeBuilding(5, 'barracks', 32, 22, 1),
    makeBuilding(6, 'darkbarracks', 16, 22, 1),
  ];
  for (const b of model.state.buildings.filter(
    (b) => b.kind === 'barracks' || b.kind === 'darkbarracks' || b.kind === 'workshop',
  ))
    b.level = model.maxLevel(b.kind);
  model.state.nextId = 100;
  model.state.army = { ...emptyArmy(), battledrill: 1, battleblimp: 2 };
  model.state.spells = emptySpells();
  return model;
}

const regular = TROOP_KEYS.filter((k) => !isSiege(k) && !superOriginal(k));
const capacities = [10, 15, 20, 25, 30, 35, 35, 40, 45, 45, 50, 50, 55, 55];
const draft = (kind: TroopKind, count = 1, level = 1): SiegeCargoEntry[] => [
  { kind, count, level },
];

describe('each Clan Castle level and ordinary troop has the exact capacity and action gate', () => {
  for (const [i, capacity] of capacities.entries()) {
    it(`Clan Castle ${i + 1} has ${capacity} troop housing`, () => {
      const m = village(i + 1);
      const before = structuredClone(m.state);
      expect(siegeCargoCapacity(i + 1)).toBe(capacity);
      expect(canOpenPracticeCargo(m)).toBe(true);
      const empty = practiceCargoView(m, []);
      expect(empty).toMatchObject({
        capacity,
        housing: 0,
        free: capacity,
        canStart: false,
        canClear: false,
        capacityState: 'empty',
      });
      expect(new Set(empty.rows.map((r) => r.kind))).toEqual(new Set(regular));
      expect(empty.sieges.map(({ kind, count }) => [kind, count])).toEqual(
        expect.arrayContaining([
          ['battledrill', 1],
          ['battleblimp', 2],
        ]),
      );
      for (const kind of regular) {
        const space = TROOPS[kind].space;
        const max = Math.floor(capacity / space);
        const row = empty.rows.find((r) => r.kind === kind)!;
        expect(row).toMatchObject({
          name: TROOPS[kind].name,
          level: m.troopLevel(kind),
          space,
          count: 0,
          canRemove: false,
          canAdd: max > 0,
        });
        expect(changePracticeCargo(m, [], kind, false)).toBeNull();
        const first = changePracticeCargo(m, [], kind, true);
        if (!max) {
          expect(first).toBeNull();
          continue;
        }
        expect(first).toEqual(draft(kind, 1, m.troopLevel(kind)));
        const full = draft(kind, max);
        const view = practiceCargoView(m, full);
        expect(view.housing).toBe(max * space);
        expect(view.free).toBe(capacity - max * space);
        expect(view.canStart).toBe(true);
        expect(view.setup).toEqual(
          prepareSiegeCargo({ castleLevel: i + 1, troops: draft(kind, max, m.troopLevel(kind)) }),
        );
        expect(view.rows.find((r) => r.kind === kind)?.canAdd).toBe(false);
        expect(changePracticeCargo(m, full, kind, true)).toBeNull();
        expect(changePracticeCargo(m, full, kind, false)).toEqual(
          max > 1 ? draft(kind, max - 1, m.troopLevel(kind)) : [],
        );
        const excess = practiceCargoView(m, draft(kind, max + 1));
        expect(excess).toMatchObject({
          canStart: false,
          capacityState: 'over',
          free: 0,
          over: (max + 1) * space - capacity,
        });
      }
      for (const kind of TROOP_KEYS.filter((k) => isSiege(k) || superOriginal(k))) {
        expect(empty.rows.some((r) => r.kind === kind)).toBe(false);
        expect(changePracticeCargo(m, [], kind, true)).toBeNull();
      }
      expect(m.state).toEqual(before);
    });
    it(`level ${i + 1} starts a validated full draft and keeps the home army`, () => {
      const m = village(i + 1);
      const full = practiceCargoView(m, draft('swordsman', capacity));
      expect(full).toMatchObject({
        housing: capacity,
        free: 0,
        capacityState: 'full',
        percent: 100,
        canStart: true,
      });
      const before = structuredClone(m.state.army);
      m.startBattle(0, true, 'valley-v1', undefined, full.setup!.troops);
      expect(m.battle?.practice).toBe(true);
      expect(m.battle?.siegeCargo?.troops).toEqual(full.setup!.troops);
      expect(m.state.army).toEqual(before);
      expect(practiceCargoView(m, draft('archer'))).toMatchObject({
        canStart: false,
        canClear: false,
      });
      m.returnHome();
      expect(m.state.army).toEqual(before);
    });
  }
});

describe('local draft state changes and recovery', () => {
  it('shows a selected troop that is no longer unlocked and permits removal, never start', () => {
    const m = village(14);
    const selection = draft('rootrider');
    expect(practiceCargoView(m, selection).canStart).toBe(true);
    m.state.buildings = m.state.buildings.filter((b) => b.kind !== 'barracks');
    const stale = practiceCargoView(m, selection);
    expect(stale.canStart).toBe(false);
    expect(stale.rows.find((r) => r.kind === 'rootrider')).toMatchObject({
      count: 1,
      available: false,
      canAdd: false,
      canRemove: true,
    });
    expect(stale.status).toContain('no longer available');
    expect(changePracticeCargo(m, selection, 'rootrider', true)).toBeNull();
    expect(changePracticeCargo(m, selection, 'rootrider', false)).toEqual([]);
    m.state.buildings = m.state.buildings.filter((b) => b.kind !== 'darkbarracks');
    expect(practiceCargoView(m, []).rows).toHaveLength(0);
    expect(practiceCargoView(m, []).status).toContain('No regular troops');
  });
  it('blocks missing / constructing / depleted Castle and missing siege, but permits draft cleanup', () => {
    for (const state of ['missing', 'constructing', 'damaged', 'siege'] as const) {
      const m = village(14);
      const selection = draft('archer');
      if (state === 'missing')
        m.state.buildings = m.state.buildings.filter((b) => b.kind !== 'clancastle');
      else if (state === 'constructing') m.clanCastle!.constructing = true;
      else if (state === 'damaged') m.clanCastle!.hp = 0;
      else m.state.army = emptyArmy();
      const view = practiceCargoView(m, selection);
      expect(canOpenPracticeCargo(m)).toBe(false);
      expect(campaignView(m).cargoReady).toBe(false);
      expect(view.canStart).toBe(false);
      expect(view.canClear).toBe(true);
      expect(view.status).toContain(state === 'siege' ? 'Siege Machine' : 'Clan Castle');
      expect(changePracticeCargo(m, selection, 'archer', true)).toBeNull();
      expect(changePracticeCargo(m, selection, 'archer', false)).toEqual([]);
    }
  });
  it('uses the current researched level, not a stale draft level, and preserves valid order', () => {
    const m = village(9);
    const entries = [
      ...draft('giant', 1, 1),
      ...draft('archer', 2, 1),
      ...draft('swordsman', 2, 1),
    ];
    m.state.troopLevels = { ...m.state.troopLevels, giant: 3, archer: 4, swordsman: 2 };
    const view = practiceCargoView(m, entries);
    expect(view.setup?.troops).toEqual([
      ...draft('swordsman', 2, 2),
      ...draft('archer', 2, 4),
      ...draft('giant', 1, 3),
    ]);
    expect(view.housing).toBe(9);
    expect(entries[0].level).toBe(1);
  });
  it('refuses malformed, super, siege and duplicate selections rather than hiding and launching them', () => {
    const m = village(14);
    for (const selection of [
      draft('archer', 0),
      draft('archer', 1.5),
      draft('battledrill'),
      draft('superbarbarian' as TroopKind),
      [...draft('archer'), ...draft('archer')],
    ]) {
      expect(practiceCargoView(m, selection)).toMatchObject({ canStart: false, canClear: true });
    }
    expect(changePracticeCargo(m, [], 'unknown' as TroopKind, true)).toBeNull();
  });
});
