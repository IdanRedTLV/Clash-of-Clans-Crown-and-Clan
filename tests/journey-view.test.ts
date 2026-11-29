import { describe, expect, it } from 'vitest';
import { GameModel, makeBuilding } from '../src/game/model';
import {
  HERO_KINDS,
  heroDefaultItems,
  heroMaxLevel,
  itemName,
  type HeroKind,
} from '../src/game/native-hero-data';
import {
  JOURNEY_TIERS,
  JOURNEY_EPICS,
  JOURNEY_QUEST_MS,
  questTarget,
  journeyMagicItem,
} from '../src/game/heroes-journey';
import { MAGIC_ITEMS, MAGIC_ITEM_KINDS } from '../src/game/magic-items';
import { journeyView, journeyRewardPreview, journeyQuestReadiness } from '../src/ui/journey-view';

function village(points = 480, profile = 'normal') {
  const m = new GameModel();
  m.state.buildings = [
    makeBuilding(1, 'townhall', 20, 20, 18),
    makeBuilding(2, 'herohall', 28, 20, 12),
    makeBuilding(3, 'blacksmith', 28, 26, 10),
    makeBuilding(4, 'builder', 3, 3, 1),
  ];
  for (const kind of ['elixirstorage', 'darkstorage'] as const)
    for (let i = 0; i < m.maxCount(kind); i++)
      m.state.buildings.push(
        makeBuilding(100 + m.state.buildings.length, kind, 4 + i * 4, 28, m.maxLevel(kind)),
      );
  m.state.king = undefined;
  m.state.heroes = {};
  m.state.heroLineup = [];
  let left = points;
  for (const kind of HERO_KINDS) {
    if (!left) break;
    const level = Math.min(left, heroMaxLevel(kind));
    if (kind === 'king') m.state.king = { level };
    else m.state.heroes[kind] = { level };
    left -= level;
  }
  m.state.gear = {
    levels: Object.fromEntries(HERO_KINDS.flatMap((h) => heroDefaultItems(h).map((s) => [s, 1]))),
    loadouts: Object.fromEntries(HERO_KINDS.map((h) => [h, heroDefaultItems(h)])),
  };
  delete m.state.equipment;
  m.state.journey = { claimed: [] };
  m.state.magicItems = {};
  m.state.ores = { shiny: 0, glowy: 0, starry: 0 };
  m.state.elixir = m.state.dark = 0;
  m.state.gems = 100;
  if (profile === 'full' || profile === 'partial') {
    const room = profile === 'full' ? 0 : 2;
    m.state.elixir = m.resourceCap('elixir') - room;
    m.state.dark = m.resourceCap('dark') - room;
    m.state.ores = {
      shiny: m.oreCapacity.shiny - room,
      glowy: m.oreCapacity.glowy - room,
      starry: m.oreCapacity.starry - room,
    };
    m.state.magicItems = Object.fromEntries(
      MAGIC_ITEM_KINDS.map((k) => [
        k,
        Math.max(0, MAGIC_ITEMS[k].max - (profile === 'partial' ? 1 : 0)),
      ]),
    );
  }
  if (profile !== 'normal')
    for (const slugs of Object.values(JOURNEY_EPICS))
      for (const slug of slugs) m.gear.levels[slug] = 1;
  return m;
}
describe('Journey view', () => {
  it('shows every exact milestone boundary and claimability without treating reached as claimed', () => {
    for (const [index, tier] of JOURNEY_TIERS.entries())
      for (const points of [tier.level - 1, tier.level]) {
        const m = village(points),
          view = journeyView(m);
        expect(view.points).toBe(points);
        expect(view.rows[index].state).toBe(points < tier.level ? 'locked' : 'claimable');
        expect(view.claimable).toEqual(m.journeyClaimable);
        expect(view.next).toBe(JOURNEY_TIERS.findIndex((t) => t.level > points));
      }
    const all = journeyView(village());
    expect(all.reached).toBe(113);
    expect(all.claimed).toBe(0);
    expect(all.next).toBe(-1);
  });
  for (const [index, tier] of JOURNEY_TIERS.entries())
    it(`milestone ${tier.level}: ${tier.reward.type} preview agrees with the actual model transaction`, () => {
      for (const profile of ['normal', 'full', 'partial']) {
        const m = village(480, profile),
          r = tier.reward,
          preview = journeyRewardPreview(m, index),
          before = {
            elixir: m.state.elixir,
            dark: m.state.dark,
            ores: { ...m.ores },
            gems: m.state.gems,
            items: { ...m.state.magicItems },
          };
        expect(m.claimJourney(index)).toBe(true);
        expect(m.claimJourney(index)).toBe(false);
        if (r.type === 'dark' || r.type === 'elixir')
          expect(m.state[r.type] - before[r.type]).toBe(preview.kept);
        if (r.type === 'ore') expect(m.ores[r.ore] - before.ores[r.ore]).toBe(preview.kept);
        if (r.type === 'item') {
          const kind = journeyMagicItem(r.item)!;
          expect(m.magicItemCount(kind) - (before.items[kind] ?? 0)).toBe(preview.kept);
          expect(m.state.gems - before.gems).toBe(preview.gems);
        }
        if (r.type === 'equipment') {
          if (preview.slug) expect(m.gear.levels[preview.slug]).toBe(preview.level);
          else expect(m.ores.starry - before.ores.starry).toBe(preview.kept);
        }
        if (r.type === 'quest') {
          expect(m.journey.quest).toMatchObject({
            tier: index,
            ...questTarget(index),
            stars: 0,
            ends: m.clock + JOURNEY_QUEST_MS,
          });
          expect(journeyView(m).rows[index].state).toBe('quest-active');
        } else
          expect(journeyView(m).rows[index]).toMatchObject({ state: 'claimed', preview: null });
      }
    });
  it('reports the exact effective quest item, deployment and quest states for every quest', () => {
    const m = village();
    for (const [index, tier] of JOURNEY_TIERS.entries()) {
      if (tier.reward.type !== 'quest') continue;
      const target = questTarget(index)!;
      m.state.heroLineup = [
        target.hero,
        ...HERO_KINDS.filter((h) => h !== target.hero).slice(0, 3),
      ];
      if (target.item) {
        delete m.gear.levels[target.item];
        m.gear.loadouts[target.hero] = heroDefaultItems(target.hero);
        const fallback = journeyQuestReadiness(m, target);
        const unowned = m.gear.levels[target.item] === undefined;
        expect(fallback.fallback).toBe(unowned);
        expect(fallback.effectiveItem).toBe(
          unowned ? heroDefaultItems(target.hero)[0] : target.item,
        );
        m.gear.levels[target.item] = 1;
        m.gear.loadouts[target.hero] = heroDefaultItems(target.hero).filter(
          (s) => s !== target.item,
        );
        expect(journeyQuestReadiness(m, target).issue).toBe('equipment');
        m.gear.loadouts[target.hero] = [
          target.item,
          ...heroDefaultItems(target.hero)
            .filter((s) => s !== target.item)
            .slice(0, 1),
        ];
      }
      expect(journeyQuestReadiness(m, target).ready).toBe(true);
      m.heroProgress(target.hero)!.upgradeEnd = m.clock + 60000;
      expect(journeyQuestReadiness(m, target).issue).toBe('hero-upgrading');
      delete m.heroProgress(target.hero)!.upgradeEnd;
      m.state.heroLineup = HERO_KINDS.filter((h) => h !== target.hero).slice(0, 4);
      expect(journeyQuestReadiness(m, target).issue).toBe('hero-benched');
      m.state.heroLineup = [
        target.hero,
        ...HERO_KINDS.filter((h) => h !== target.hero).slice(0, 3),
      ];
      m.state.journey = {
        claimed: [index],
        quest: { tier: index, ...target, stars: 7, ends: m.clock + 60000 },
      };
      const active = journeyView(m);
      expect(active.rows[index].state).toBe('quest-active');
      expect(
        active.rows
          .filter((r) => r.tier.reward.type === 'quest' && r.index !== index)
          .every((r) => r.state === 'quest-blocked'),
      ).toBe(true);
      delete m.state.journey.quest;
      expect(journeyView(m).rows[index].state).toBe('quest-ended');
      m.state.journey.completed = [index];
      expect(journeyView(m).rows[index].state).toBe('quest-completed');
    }
  });
});
