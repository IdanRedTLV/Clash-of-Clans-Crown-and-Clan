import { describe, expect, it } from 'vitest';
import { GameModel, makeBuilding } from '../src/game/model';
import {
  HERO_KINDS,
  heroRow,
  heroMaxLevel,
  heroUpgradeQuote,
  type HeroKind,
} from '../src/game/native-hero-data';
import { heroNextRequirement, heroUpgradeCost, heroUpgradeSeconds } from '../src/game/heroes';
import { num } from '../src/game/native-data';
import { heroHallState, heroHallUpgradeView } from '../src/ui/hero-hall';

function village(th: number, hallLevel?: number) {
  const m = new GameModel();
  m.state.buildings = [
    makeBuilding(1, 'townhall', 20, 20, th),
    makeBuilding(2, 'builder', 2, 2, 1),
    makeBuilding(3, 'builder', 5, 2, 1),
  ];
  const max = m.maxLevel('herohall');
  if (hallLevel ?? max)
    m.state.buildings.push(makeBuilding(4, 'herohall', 30, 20, hallLevel ?? max));
  m.state.king = undefined;
  m.state.heroes = {};
  m.state.heroLineup = [];
  m.state.magicItems = { 'hammer-of-heroes': 1 };
  m.state.gold = m.state.elixir = 1e9;
  m.state.dark = 1e7;
  m.state.gems = 1e6;
  for (const kind of HERO_KINDS.filter((k) => m.heroUnlocked(k)))
    if (kind === 'king') m.state.king = { level: 1 };
    else m.state.heroes[kind] = { level: 1 };
  for (const storage of ['goldstorage', 'elixirstorage', 'darkstorage'] as const)
    for (let i = 0; i < m.maxCount(storage); i++)
      m.state.buildings.push(
        makeBuilding(100 + m.state.buildings.length, storage, 4 + i * 4, 28, m.maxLevel(storage)),
      );
  return m;
}
describe('Hero Hall readiness and exact next-level gates', () => {
  it('distinguishes locked, missing and constructing from a completed hall', () => {
    expect(heroHallState(village(3)).state).toBe('locked');
    const m = village(4);
    const hall = m.heroHall!;
    hall.constructing = true;
    hall.upgradeEnd = m.clock + 60000;
    expect(heroHallState(m).state).toBe('building');
    hall.constructing = false;
    expect(heroHallState(m).state).toBe('ready');
    m.state.buildings = m.state.buildings.filter((b) => b.kind !== 'herohall');
    expect(heroHallState(m).state).toBe('missing');
  });
  for (let th = 4; th <= 18; th++)
    it(`TH${th} names the actual gate at the current cap for every unlocked hero`, () => {
      const m = village(th);
      for (const kind of HERO_KINDS) {
        const p = m.heroProgress(kind);
        if (!p) continue;
        p.level = kind === 'king' ? m.heroMaxLevel : m.heroLevelMax(kind);
        const view = heroHallUpgradeView(m, kind)!;
        expect(view.max).toBe(p.level);
        expect(view.canUpgrade).toBe(false);
        const next =
          kind === 'king'
            ? heroNextRequirement(p.level)
            : p.level < heroMaxLevel(kind)
              ? {
                  townhall: num(heroRow(kind, p.level + 1), 'RequiredTownHallLevel'),
                  hall: num(heroRow(kind, p.level + 1), 'RequiredHeroTavernLevel'),
                }
              : undefined;
        expect(view.state).toBe(next ? 'capped' : 'maximum');
        expect(view.requirement).toEqual(next);
        if (next)
          expect(view.missingGates).toEqual([
            ...(next.townhall > th ? [`Town Hall ${next.townhall}`] : []),
            ...(next.hall > m.heroHallLevel ? [`Hero Hall ${next.hall}`] : []),
          ]);
      }
    });
  for (const kind of HERO_KINDS)
    it(`${kind}: exact cost, timer, builder, funding and gem finish states`, () => {
      const m = village(18),
        p = m.heroProgress(kind)!;
      const v = heroHallUpgradeView(m, kind)!;
      const q =
        kind === 'king'
          ? { level: 2, resource: 'dark', cost: heroUpgradeCost(1), seconds: heroUpgradeSeconds(1) }
          : heroUpgradeQuote(kind, 1)!;
      expect(v.quote).toEqual(q);
      expect(v.canUpgrade).toBe(true);
      m.state[v.quote!.resource] = 0;
      expect(heroHallUpgradeView(m, kind)?.state).toBe(kind === 'king' ? 'short' : 'offer');
      expect(heroHallUpgradeView(m, kind)?.canUpgrade).toBe(kind !== 'king');
      m.state.buildings = m.state.buildings.filter(
        (b) => !['goldstorage', 'elixirstorage', 'darkstorage'].includes(b.kind),
      );
      m.state[v.quote!.resource] = q.cost;
      expect(heroHallUpgradeView(m, kind)?.state).toBe('ready');
      for (const b of m.state.buildings.filter((b) => b.kind === 'builder'))
        b.upgradeEnd = m.clock + 60000;
      expect(heroHallUpgradeView(m, kind)?.state).toBe('busy');
      expect(heroHallUpgradeView(m, kind)?.canHammer).toBe(false);
      p.upgradeStart = m.clock;
      p.upgradeEnd = m.clock + 3600000;
      m.state.gems = 0;
      m.state.magicItems = { 'book-of-heroes': 1 };
      const work = heroHallUpgradeView(m, kind)!;
      expect(work.state).toBe('working');
      expect(work.canFinish).toBe(false);
      expect(work.books).toEqual(['book-of-heroes']);
      m.state.gems = work.finishCost;
      expect(heroHallUpgradeView(m, kind)?.canFinish).toBe(true);
    });
  for (const kind of HERO_KINDS.filter((k) => k !== 'king'))
    it(`${kind}: gem offer rejects stale level before payment`, () => {
      const m = village(18),
        q = heroUpgradeQuote(kind, 1)!,
        p = m.heroProgress(kind)!;
      m.state[q.resource] = q.cost - 1000;
      const gems = m.state.gems;
      expect(m.upgradeRosterHero(kind)).toBe(false);
      expect(m.shortfallOffer?.missing).toBe(1000);
      p.level++;
      expect(m.buyShortfall()).toBe(false);
      expect(m.state.gems).toBe(gems);
      expect(m.state[q.resource]).toBe(q.cost - 1000);
      expect(p.upgradeEnd).toBeUndefined();
      p.level--;
      expect(m.upgradeRosterHero(kind)).toBe(false);
      expect(m.buyShortfall()).toBe(true);
      expect(p.upgradeEnd).toBe(m.clock + q.seconds * 1000);
    });
});
