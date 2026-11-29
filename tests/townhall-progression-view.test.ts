import { describe, expect, it } from 'vitest';
import {
  BUILDINGS,
  TROOP_KEYS,
  SPELL_KEYS,
  MAX_TOWNHALL,
  maxCountFor,
  maxLevelFor,
  type BuildingKind,
} from '../src/game/data';
import { GameModel, makeBuilding } from '../src/game/model';
import { MERGED_KINDS, townHallMergeInputs } from '../src/game/native-merges';
import { TROOP_UNLOCK, SPELL_UNLOCK, troopFacility, spellFactory } from '../src/game/army-unlocks';
import { superOriginal, superMinimum } from '../src/game/special-troops';
import {
  HERO_KINDS,
  heroUnlockTownHall,
  PET_KINDS,
  petLevelCap,
} from '../src/game/native-hero-data';
import { entryAllowance, townHallLadder, townHallOverview } from '../src/ui/townhall-progression';

describe('Town Hall progression view', () => {
  it('includes every count or cap change and uses the actual entry limits after required earlier merges', () => {
    const m = new GameModel(),
      ladder = townHallLadder(m);
    expect(ladder).toHaveLength(MAX_TOWNHALL);
    for (const tier of ladder) {
      const n = tier.level;
      m.state.buildings = [makeBuilding(1, 'townhall', 10, 10, n)];
      let id = 2;
      if (n > 1)
        for (const kind of MERGED_KINDS)
          for (let i = 0; i < maxCountFor(kind, n - 1); i++)
            m.state.buildings.push(makeBuilding(id++, kind, 20, 20, 1));
      for (const kind of Object.keys(BUILDINGS) as BuildingKind[]) {
        const before = entryAllowance(kind, n - 1),
          after = entryAllowance(kind, n);
        expect(after.count, `${kind} at TH${n}`).toBe(m.maxCount(kind));
        expect(after.level).toBe(after.count ? m.maxLevel(kind) : 0);
        if (kind === 'townhall') continue;
        const row = tier.buildings.filter((v) => v.kind === kind);
        const changed =
          before.count !== after.count ||
          before.baseCount !== after.baseCount ||
          before.level !== after.level;
        expect(row).toHaveLength(changed ? 1 : 0);
        if (changed) expect(row[0]).toMatchObject({ before, after });
      }
      if (n > 1) {
        m.townhall!.level = n - 1;
        expect(tier.cost).toBe(m.upgradeCost(m.townhall!));
        expect(tier.seconds).toBe(m.upgradeSeconds(m.townhall!));
      }
      expect(tier.consumed).toEqual(townHallMergeInputs(n));
      expect(tier.requiredHero).toBe(HERO_KINDS.find((h) => heroUnlockTownHall(h) === n - 1));
      expect(tier.requiredMerges).toEqual(
        MERGED_KINDS.map((kind) => ({ kind, count: n > 1 ? maxCountFor(kind, n - 1) : 0 })).filter(
          (r) => r.count,
        ),
      );
    }
    expect(ladder[16].buildings.find((b) => b.kind === 'eagleartillery')).toMatchObject({
      after: { count: 0, level: 0 },
      consumed: true,
    });
  });
  it('separates every normal army unlock from Super Troop boost gates', () => {
    const m = new GameModel(),
      ladder = townHallLadder(m);
    for (const kind of TROOP_KEYS) {
      const original = superOriginal(kind),
        facility = troopFacility(original ?? kind),
        required = TROOP_UNLOCK[original ?? kind];
      const first = original
        ? m.superMinimumTownHall(kind)
        : ladder.find((t) => required > 0 && entryAllowance(facility, t.level).level >= required)
            ?.level;
      const found = ladder.filter((t) => t.troops.some((v) => v.kind === kind));
      expect(
        found.map((t) => t.level),
        kind,
      ).toEqual(first ? [first] : []);
      if (original) {
        const row = found[0].troops.find((v) => v.kind === kind)!;
        expect(row).toMatchObject({ original, minimum: superMinimum(kind) });
        expect(first).toBeGreaterThanOrEqual(11);
      }
    }
    for (const kind of SPELL_KEYS) {
      const facility = spellFactory(kind),
        required = SPELL_UNLOCK[kind];
      const first = ladder.find(
        (t) => required > 0 && entryAllowance(facility, t.level).level >= required,
      )?.level;
      expect(
        ladder.filter((t) => t.spells.some((v) => v.kind === kind)).map((t) => t.level),
      ).toEqual(first ? [first] : []);
    }
  });
  it('tracks actual Hero Hall and Pet House ceilings and slots without treating later unlocks as already owned', () => {
    const m = new GameModel(),
      ladder = townHallLadder(m),
      heros = new Map<string, number>(),
      pets = new Map<string, number>();
    for (const tier of ladder) {
      m.state.buildings = [makeBuilding(1, 'townhall', 10, 10, tier.level)];
      const heroHall = m.maxLevel('herohall'),
        petHouse = m.maxLevel('pethouse');
      if (heroHall) m.state.buildings.push(makeBuilding(2, 'herohall', 20, 20, heroHall));
      if (petHouse) m.state.buildings.push(makeBuilding(3, 'pethouse', 30, 30, petHouse));
      for (const h of tier.heroes) {
        expect(h.before).toBe(heros.get(h.kind) ?? 0);
        heros.set(h.kind, h.after);
      }
      for (const p of tier.pets) {
        expect(p.before).toBe(pets.get(p.kind) ?? 0);
        pets.set(p.kind, p.after);
      }
      for (const kind of HERO_KINDS)
        expect(heros.get(kind) ?? 0, kind).toBe(
          kind === 'king' ? m.heroMaxLevel : m.heroLevelMax(kind),
        );
      for (const kind of PET_KINDS) expect(pets.get(kind) ?? 0).toBe(petLevelCap(kind, petHouse));
      expect(tier.slotsAfter).toBe(m.heroSlotCount);
    }
  });
  it('distinguishes the live quote, blockers, regular upgrade, special job and maximum tier', () => {
    const m = new GameModel();
    m.townhall!.level = 3;
    m.state.gold = 1e9;
    expect(townHallOverview(m)).toMatchObject({ level: 3, next: 4, blocker: null, active: null });
    const builder = m.state.buildings.filter((b) => b.kind === 'builder');
    for (const b of builder) b.upgradeEnd = m.clock + 10000;
    expect(townHallOverview(m).blocker).toContain('builders are busy');
    for (const b of builder) delete b.upgradeEnd;
    m.state.gold = 0;
    expect(townHallOverview(m).blocker).toBeTruthy();
    m.townhall!.level = 4;
    expect(townHallOverview(m).blocker).toContain('Hero Hall');
    m.townhall!.level = 16;
    m.state.gold = 0;
    const merge = townHallOverview(m);
    expect(merge.merge ?? merge.blocker).toMatch(/merge/i);
    m.townhall!.level = 3;
    m.state.gold = 1e9;
    m.townhall!.upgradeEnd = m.clock + 10000;
    expect(townHallOverview(m)).toMatchObject({ next: 4, active: 'Level 4' });
    m.townhall!.level = 18;
    m.townhall!.improving = 'guardian';
    m.townhall!.guardianLevel = 1;
    expect(townHallOverview(m)).toMatchObject({ next: null, active: 'Guardian level 2' });
    delete m.townhall!.upgradeEnd;
    delete m.townhall!.improving;
    expect(townHallOverview(m)).toMatchObject({ next: null, active: null, blocker: null });
  });
});
