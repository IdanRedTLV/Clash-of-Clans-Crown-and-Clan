import { describe, expect, it } from 'vitest';
import { GameModel, makeBuilding, type Building } from '../src/game/model';
import { BUILDER_MENU_TEXTS, SUGGESTED, builderMenu } from '../src/game/builder-menu';
import { BUILDINGS } from '../src/game/data';

/** The starter village at Town Hall 5 with plenty of gold and no elixir. */
function village() {
  const m = new GameModel();
  m.townhall!.level = 5;
  m.state.gold = 1_000_000;
  m.state.elixir = 0;
  return m;
}

describe('builder menu', () => {
  it('uses the client’s headings', () => {
    expect(BUILDER_MENU_TEXTS).toMatchObject({
      inProgress: 'Upgrades in progress:',
      suggested: 'Suggested upgrades:',
      other: 'Other upgrades:',
    });
  });

  it('lists builder jobs soonest first, excluding villager work', () => {
    const m = village();
    const cannon = m.state.buildings.find((b) => b.kind === 'cannon')!;
    m.upgrade(cannon.id);
    const mine = m.state.buildings.find((b) => b.kind === 'goldmine')!;
    mine.upgradeEnd = m.clock + 1000;
    const tree = m.obstacles[0];
    m.state.elixir = 100_000;
    m.removeObstacle(tree.id);
    const { jobs } = builderMenu(m);
    expect(jobs.map((j) => j.id)).toEqual([mine.id, cannon.id]);
    expect(jobs[1]).toMatchObject({ name: 'Cannon', detail: `Level ${cannon.level + 1}` });
  });

  const specialJobs: [Building['kind'], Partial<Building>, string][] = [
    ['cannon', { level: 7, improving: 'gearup' }, 'Gear Up'],
    ['townhall', { level: 17, improving: 'weapon', weaponLevel: 3 }, 'Weapon level 4'],
    ['townhall', { level: 18, improving: 'guardian', guardianLevel: 2 }, 'Guardian level 3'],
    ['cannon', { level: 21, improving: 'supercharge', supercharge: 1 }, 'Supercharge 2'],
    [
      'craftingstation',
      { improving: 'module', moduleUpgrade: { kind: 'candle', module: 1 } },
      'Damage level 2',
    ],
  ];
  it.each(specialJobs)('labels the timed %s job %j as %s', (kind, fields, detail) => {
    const m = village();
    const b = m.state.buildings.find((row) => row.kind === kind) ?? makeBuilding(999, kind, 30, 30);
    if (!m.state.buildings.includes(b)) m.state.buildings.push(b);
    Object.assign(b, fields, { upgradeEnd: m.clock + 1000 });
    expect(builderMenu(m).jobs).toEqual([
      { id: b.id, name: BUILDINGS[kind].name, detail, end: b.upgradeEnd },
    ]);
  });

  it('suggests the cheapest affordable upgrades and groups buildings of a kind and level', () => {
    const m = village();
    for (const b of m.state.buildings) if (b.kind === 'cannon') b.level = 2;
    const { suggested, other } = builderMenu(m);
    expect(suggested.length).toBeGreaterThan(0);
    expect(suggested.length).toBeLessThanOrEqual(SUGGESTED);
    expect(suggested.every((o) => o.affordable)).toBe(true);
    for (let i = 1; i < suggested.length; i++)
      expect(suggested[i].cost).toBeGreaterThanOrEqual(suggested[i - 1].cost);
    // Elixir upgrades with no elixir wait among the others, priced as they are.
    const camp = [...suggested, ...other].find((o) => o.kind === 'camp' && o.level > 0)!;
    expect(camp.affordable).toBe(false);
    expect(other).toContain(camp);
    // Both Cannons share a level and a row.
    const cannons = m.state.buildings.filter((b) => b.kind === 'cannon');
    const row = [...suggested, ...other].find((o) => o.kind === 'cannon' && o.level > 0)!;
    expect([...row.ids].sort((a, b) => a - b)).toEqual(
      cannons.map((b) => b.id).sort((a, b) => a - b),
    );
    // A new building the Town Hall allows appears once, priced from the Shop.
    const fresh = [...suggested, ...other].filter((o) => o.kind === 'cannon' && o.level === 0);
    expect(fresh).toHaveLength(1);
    expect(fresh[0].ids).toEqual([]);
    // Walls and traps need no builder and stay out, as in the original.
    expect([...suggested, ...other].some((o) => o.kind === 'wall' || o.kind === 'bomb')).toBe(
      false,
    );
  });

  it('leaves out buildings at their Town Hall’s ceiling or already upgrading', () => {
    const m = village();
    const th = m.townhall!;
    th.level = BUILDINGS.townhall.maxLevel;
    const cannon = m.state.buildings.find((b) => b.kind === 'cannon')!;
    m.upgrade(cannon.id);
    const options = [...builderMenu(m).suggested, ...builderMenu(m).other];
    expect(options.some((o) => o.kind === 'townhall')).toBe(false);
    expect(options.some((o) => o.ids.includes(cannon.id))).toBe(false);
  });
});

it('keeps each upgrading hero’s identity in the builder job list', () => {
  const m = village();
  m.state.heroes = {
    warden: { level: 5, upgradeStart: m.clock, upgradeEnd: m.clock + 2000 },
    queen: { level: 2, upgradeStart: m.clock, upgradeEnd: m.clock + 1000 },
  };
  expect(builderMenu(m).jobs).toEqual([
    { hero: 'queen', name: 'Archer Queen', detail: 'Level 3', end: m.clock + 1000 },
    { hero: 'warden', name: 'Grand Warden', detail: 'Level 6', end: m.clock + 2000 },
  ]);
});

it('separates ready, busy, resource and storage quotes without hiding eligible rows', () => {
  const m = village();
  const cannon = m.state.buildings.find((b) => b.kind === 'cannon')!;
  const read = () =>
    [...builderMenu(m).suggested, ...builderMenu(m).other].find((o) => o.ids.includes(cannon.id))!;
  expect(read()).toMatchObject({
    state: 'ready',
    affordable: true,
    missing: 0,
    seconds: m.upgradeSeconds(cannon),
  });
  const workers = m.state.buildings.filter((b) => b.kind === 'builder');
  for (const [i, b] of workers.entries()) b.upgradeEnd = m.clock + 1000 + i;
  expect(read()).toMatchObject({ state: 'builders', affordable: true });
  for (const b of workers) delete b.upgradeEnd;
  m.state.gold = 0;
  expect(read()).toMatchObject({
    state: 'resources',
    affordable: false,
    missing: m.upgradeCost(cannon),
  });
  m.townhall!.level = 18;
  const tower = makeBuilding(999, 'multigeartower', 30, 30, 1);
  m.state.buildings.push(tower);
  expect(m.upgradeCost(tower)).toBeGreaterThan(m.resourceCap('gold'));
  const quote = builderMenu(m).other.find((o) => o.ids.includes(tower.id));
  expect(quote).toMatchObject({
    state: 'storage',
    affordable: false,
    missing: m.upgradeCost(tower),
  });
});

it('does not suggest a Town Hall with a merge requirement even when all builders are busy', () => {
  const m = village();
  m.townhall!.level = 16;
  m.state.buildings.push(makeBuilding(999, 'herohall', 30, 30, m.maxLevel('herohall')));
  expect(m.townHallMergeIssue(16)).toBeTruthy();
  for (const b of m.state.buildings.filter((b) => b.kind === 'builder'))
    b.upgradeEnd = m.clock + 1000;
  expect(m.upgradeIssue(m.townhall!)?.kind).toBe('builders');
  const menu = builderMenu(m);
  expect([...menu.suggested, ...menu.other].some((o) => o.kind === 'townhall')).toBe(false);
});

it('uses the real model upgrade and construction quotes across all eighteen Town Hall tiers', () => {
  for (let tier = 1; tier <= 18; tier++) {
    const m = village();
    m.townhall!.level = tier;
    m.state.gold = m.state.elixir = m.state.dark = 1e9;
    m.state.buildings = m.state.buildings.filter(
      (b) => b.kind === 'townhall' || b.kind === 'builder',
    );
    let id = 1000;
    for (const kind of Object.keys(BUILDINGS) as Building['kind'][])
      if (
        kind !== 'townhall' &&
        kind !== 'builder' &&
        kind !== 'wall' &&
        m.maxCount(kind) > 0 &&
        m.maxLevel(kind) > 0
      )
        m.state.buildings.push(makeBuilding(id++, kind, 10, 10, 1));
    const menu = builderMenu(m);
    const options = [...menu.suggested, ...menu.other];
    expect(new Set(options.map((o) => `${o.kind}:${o.level}`)).size).toBe(options.length);
    expect(menu.suggested.length).toBeLessThanOrEqual(SUGGESTED);
    for (const o of options) {
      expect(o.state).toBe('ready');
      expect(o.affordable).toBe(true);
      if (o.level) {
        for (const id of o.ids) {
          const b = m.state.buildings.find((b) => b.id === id)!;
          expect(m.upgradeIssue(b)).toBeNull();
          expect(o.cost).toBe(m.upgradeCost(b));
          expect(o.seconds).toBe(m.upgradeSeconds(b));
        }
      } else {
        expect(o.seconds).toBe(BUILDINGS[o.kind].build);
        expect(m.countOf(o.kind)).toBeLessThan(m.maxCount(o.kind));
      }
    }
  }
});
