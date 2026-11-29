import { describe, expect, it } from 'vitest';
import { GameModel, makeBuilding } from '../src/game/model';
import { BUILDINGS, isDefense, isTrap } from '../src/game/data';
import { emptyArmy, emptySpells } from '../src/game/army';
import {
  freshNativeCampaign,
  NATIVE_CAMPAIGN,
  nativeBuildings,
  nativeDefendingHeroes,
  nativeCampaignPending,
} from '../src/game/native-campaign';
import { NPC_BUILDINGS } from '../src/game/npc-buildings';
import { builderHutWeapon } from '../src/game/builder-hut-stats';
import { goblinWeaponFor } from '../src/game/late-goblin-buildings-stats';
import { practiceLevelAt } from '../src/game/practice-mode';
import { campaignResourceKeys, campaignAmount } from '../src/game/campaign-loot';
import { scoutView, scoutDefenseSummary, visibleScoutDefense } from '../src/ui/scout-view';

function village(th = 18, ready = true) {
  const m = new GameModel();
  m.townhall!.level = th;
  m.state.nativeCampaign = freshNativeCampaign();
  m.state.nativeCampaign.stars.fill(1);
  m.state.army = emptyArmy();
  m.state.spells = emptySpells();
  m.state.king = undefined;
  m.state.heroes = {};
  m.state.heroLineup = [];
  if (ready) m.state.army.swordsman = 1;
  m.state.gold = m.state.elixir = m.state.dark = 0;
  return m;
}

describe('every source scout preview agrees with visible entities and the battle-entry loot room', () => {
  for (const [index, stage] of NATIVE_CAMPAIGN.entries())
    it(`${stage.stage} ${stage.family ?? 'goblin'}: defense grouping, loot and battle`, () => {
      const m = village();
      const scout = scoutView(m, index)!;
      expect(scout.row.stage).toBe(stage);
      expect(scout.row.score).toBe(1);
      if (nativeCampaignPending(index)) {
        expect(scout.state).toBe('pending');
        expect(scout.defenses).toEqual([]);
        return;
      }
      const expected = new Map<string, number>(),
        entities = nativeBuildings(index);
      for (const b of entities) {
        if (isTrap(b.kind) || b.kind === 'tesla') {
          expect(visibleScoutDefense(b)).toBe(false);
          continue;
        }
        if (!(
          isDefense(b.kind) ||
          (b.kind === 'builder' && !b.npc && builderHutWeapon(b.level)) ||
          goblinWeaponFor(b)
        ))
          continue;
        const name =
          (b.npc ? NPC_BUILDINGS[b.npc].name : BUILDINGS[b.kind].name) +
          (b.geared ? (b.kind === 'archertower' ? ' · Fast Attack' : ' · Burst mode') : '');
        expected.set(name, (expected.get(name) ?? 0) + 1);
      }
      expect(new Map(scout.defenses.map((d) => [d.name, d.count]))).toEqual(expected);
      for (const d of scout.defenses) {
        expect(d.levels.reduce((sum, l) => sum + l.count, 0)).toBe(d.count);
        expect(d.modes.reduce((sum, mode) => sum + mode.count, 0)).toBeLessThanOrEqual(d.count);
      }
      expect(scout.defendingHeroes).toEqual(nativeDefendingHeroes(index));
      const orig = m.campaignLoot(index, 'goblin-v1');
      expect(scout.rewards.map((r) => r.kind)).toEqual(campaignResourceKeys(orig));
      for (const profile of ['empty', 'partial', 'full', 'over', 'fraction', 'depleted']) {
        for (const k of campaignResourceKeys(orig)) {
          const cap = m.resourceCap(k);
          m.state[k] =
            profile === 'empty'
              ? 0
              : profile === 'partial'
                ? Math.max(0, cap - 123)
                : profile === 'full'
                  ? cap
                  : profile === 'over'
                    ? cap + 10
                    : profile === 'fraction'
                      ? Math.max(0, cap - 0.5)
                      : 0;
        }
        if (profile === 'depleted')
          m.state.nativeCampaign!.remaining[index] = { gold: 0, elixir: 0, dark: 0 };
        const v = scoutView(m, index)!;
        for (const r of v.rewards) {
          expect(r.remaining).toBe(campaignAmount(m.campaignLoot(index, 'goblin-v1'), r.kind));
          expect(r.room).toBe(Math.max(0, Math.floor(m.resourceCap(r.kind) - m.state[r.kind])));
          expect(r.fits).toBe(Math.min(r.remaining, r.room));
          expect(r.excess).toBe(r.remaining - r.fits);
          expect(r.fits).toBe(campaignAmount(m.campaignLootRoom(index, 'goblin-v1'), r.kind));
        }
        expect(v.overflow).toBe(v.rewards.some((r) => r.excess > 0));
      }
      m.state.nativeCampaign!.remaining[index] = {
        gold: orig.gold,
        elixir: orig.elixir,
        dark: orig.dark ?? 0,
      };
      m.state.gold = Math.max(0, m.resourceCap('gold') - 50);
      m.state.elixir = Math.max(0, m.resourceCap('elixir') - 0.5);
      const preview = scoutView(m, index)!;
      expect(preview.canAttack).toBe(true);
      m.startCampaign(index);
      expect(m.battle?.index).toBe(index);
      expect(m.battle?.availableLoot).toEqual(m.campaignLoot(index, 'goblin-v1'));
      expect(m.battle?.lootRoom).toEqual(m.campaignLootRoom(index, 'goblin-v1'));
      expect(
        preview.rewards.every((r) => campaignAmount(m.battle!.lootRoom!, r.kind) === r.fits),
      ).toBe(true);
      expect(!!m.battle?.fixedArmy).toBe(!!practiceLevelAt(index));
    });
});

describe('Scout action states and provided-army guide', () => {
  for (const [index, stage] of NATIVE_CAMPAIGN.entries())
    if (practiceLevelAt(index))
      it(`${stage.name}: own gate, automatic guide and replay`, () => {
        const drill = practiceLevelAt(index)!;
        const m = village(drill.townHall - 1, false);
        m.state.nativeCampaign!.stars[index] = 0;
        expect(scoutView(m, index)).toMatchObject({
          state: 'locked',
          canAttack: false,
          canPrepare: false,
          canGuide: false,
        });
        m.townhall!.level = drill.townHall;
        const first = scoutView(m, index)!;
        expect(first.row.drill).toBe(drill);
        expect(first.canAttack).toBe(true);
        expect(first.canPrepare).toBe(false);
        expect(first.automaticGuide).toBe(!!drill.steps.length);
        expect(first.canGuide).toBe(false);
        expect(first.army.heroes).toEqual(drill.heroes);
        m.startCampaign(index);
        expect(m.battle?.fixedArmy).toBe(true);
        expect(m.battle?.remaining).toEqual(drill.army);
        expect(m.battle?.spells).toEqual(drill.spells);
        expect(!!m.practiceGuide).toBe(!!drill.steps.length);
        const replay = village(drill.townHall, false);
        replay.state.nativeCampaign!.stars[index] = 1;
        expect(scoutView(replay, index)?.canGuide).toBe(!!drill.steps.length);
        replay.startCampaign(index, true);
        expect(!!replay.practiceGuide).toBe(!!drill.steps.length);
      });
  it('distinguishes an empty/spells-only army, troop, siege, hero and locked path', () => {
    const m = village(2, false);
    m.state.nativeCampaign!.stars.fill(0);
    expect(scoutView(m, 2)).toMatchObject({ state: 'locked', canPrepare: false, canAttack: false });
    expect(scoutView(m, 0)).toMatchObject({ state: 'prepare', canPrepare: true, canAttack: false });
    m.state.spells.lightning = 1;
    expect(scoutView(m, 0)?.state).toBe('prepare');
    m.state.army.swordsman = 1;
    expect(scoutView(m, 0)).toMatchObject({ state: 'ready', canPrepare: true, canAttack: true });
    m.state.army.swordsman = 0;
    m.state.army.wallwrecker = 1;
    expect(scoutView(m, 0)?.state).toBe('ready');
    m.state.army.wallwrecker = 0;
    m.townhall!.level = 8;
    m.state.buildings.push(makeBuilding(m.state.nextId++, 'herohall', 24, 8, 2));
    m.state.king = { level: 1 };
    m.state.heroLineup = ['king'];
    expect(scoutView(m, 0)).toMatchObject({
      state: 'ready',
      army: { heroes: [{ kind: 'king', level: 1 }] },
    });
    m.state.king.upgradeEnd = m.clock + 60000;
    expect(scoutView(m, 0)?.state).toBe('prepare');
  });
  it('represents invalid selection safely and retains legacy valley whole-unit room', () => {
    const m = village();
    expect(scoutView(m, -1)).toBeNull();
    expect(scoutView(m, 154)).toBeNull();
    expect(scoutDefenseSummary(-1)).toEqual([]);
    m.state.gold = m.resourceCap('gold') - 0.5;
    expect(m.campaignLootRoom(0).gold).toBe(0);
  });
});
