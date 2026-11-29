import { describe, expect, it } from 'vitest';
import { GameModel, makeBuilding } from '../src/game/model';
import { emptyArmy, emptySpells } from '../src/game/army';
import { freshNativeCampaign, NATIVE_CAMPAIGN } from '../src/game/native-campaign';
import { practiceLevelAt } from '../src/game/practice-mode';
import { campaignResourceKeys, campaignAmount } from '../src/game/campaign-loot';
import { BUILDINGS, isTrap } from '../src/game/data';
import { NPC_BUILDINGS } from '../src/game/npc-buildings';
import { goblinWeaponFor } from '../src/game/late-goblin-buildings-stats';
import { buildingRange } from '../src/game/building-range';
import { battleDefenseInspection } from '../src/game/battle-inspection';
import { battleScoutView } from '../src/ui/battle-scout-view';

function village() {
  const m = new GameModel();
  m.townhall!.level = 18;
  m.state.nativeCampaign = freshNativeCampaign();
  m.state.nativeCampaign.stars.fill(1);
  m.state.army = { ...emptyArmy(), swordsman: 10, battleblimp: 1 };
  m.state.spells = { ...emptySpells(), lightning: 1 };
  m.state.king = undefined;
  m.state.heroes = {};
  m.state.heroLineup = [];
  m.state.gold = m.resourceCap('gold');
  m.state.elixir = Math.max(0, m.resourceCap('elixir') - 25);
  m.state.dark = 0;
  return m;
}

describe('all shipped battle scouting entries', () => {
  for (const [index, stage] of NATIVE_CAMPAIGN.entries())
    it(`${stage.stage} ${stage.name}: actual mode, loot snapshot and visible defense inspection`, () => {
      const m = village();
      m.startCampaign(index, false);
      const b = m.battle!;
      const view = battleScoutView(m)!;
      expect(view.name).toBe(stage.name);
      expect(view.mode).toBe(
        practiceLevelAt(index) ? 'provided' : stage.family === 'forged' ? 'fan-made' : 'campaign',
      );
      expect(view.timed).toBe(false);
      expect(view.seconds).toBeNull();
      expect(view.loot.map((row) => row.kind)).toEqual(campaignResourceKeys(b.availableLoot!));
      for (const row of view.loot) {
        expect(row.available).toBe(campaignAmount(b.availableLoot!, row.kind));
        expect(row.maxFits).toBe(campaignAmount(b.lootRoom!, row.kind));
        expect(row.excess).toBe(row.available - row.maxFits);
      }
      for (const building of b.buildings) {
        const inspect = battleDefenseInspection(m, building);
        if (isTrap(building.kind) || building.kind === 'tesla') expect(inspect).toBeNull();
        if (!inspect) continue;
        expect(inspect.name).toBe(
          building.npc ? NPC_BUILDINGS[building.npc].name : BUILDINGS[building.kind].name,
        );
        expect(inspect.level).toBe(building.level);
        expect(inspect.range).toBe(buildingRange(building));
        if (goblinWeaponFor(building)) expect(inspect.range).toBe(goblinWeaponFor(building)!.range);
        m.selected = building.id;
        expect(battleScoutView(m)?.inspection?.id).toBe(building.id);
      }
      expect(b.started).toBe(false);
      m.step(600);
      expect(b.started).toBe(false);
      m.activeSpell = 'lightning';
      expect(battleScoutView(m)?.status).toContain('Lightning Spell selected');
      expect(m.clearScoutingSelection()).toBe(true);
      expect(m.deploymentSelected).toBe(false);
      expect(battleScoutView(m)?.inspecting).toBe(true);
    });
});

it.each(['own', 'cargo', 'ladder'])('timed %s scouting uses real countdown and no loot', (mode) => {
  const m = village();
  if (mode === 'cargo') {
    m.state.buildings.push(makeBuilding(999, 'clancastle', 24, 24, 14));
    m.startBattle(0, true, 'valley-v1', undefined, [{ kind: 'archer', count: 2, level: 1 }]);
  } else if (mode === 'ladder') m.startLadder();
  else m.startBattle(0, true);
  const view = battleScoutView(m)!;
  expect(view).toMatchObject({ mode, timed: true, seconds: 30, loot: [] });
  const pending = battleScoutView(m, 'Loading village art…')!;
  expect(pending.status).toBe('Loading village art…');
  expect(pending.clockNote).toContain('paused');
  m.cycleBattleSpeed();
  expect(battleScoutView(m)?.speedNote).toContain('Scouting stays at 1×');
  m.battle!.prep = 0.1;
  expect(battleScoutView(m)?.seconds).toBe(1);
  m.step(0.1);
  expect(m.battle?.started).toBe(true);
  expect(battleScoutView(m)).toBeNull();
  expect(m.clearScoutingSelection()).toBe(false);
});

it('a guided Practice lesson retains its selected step until Skip, even during art preparation', () => {
  const m = village();
  m.startCampaign(90, true);
  expect(battleScoutView(m, 'Loading village art…')).toMatchObject({
    guided: true,
    canInspect: false,
    artNotice: 'Loading village art…',
  });
  const selected = m.activeTroop;
  expect(m.clearScoutingSelection()).toBe(false);
  expect(m.activeTroop).toBe(selected);
  m.skipPracticeGuide();
  expect(m.clearScoutingSelection()).toBe(true);
  expect(m.deploymentSelected).toBe(false);
  expect(battleScoutView(m)).toMatchObject({ guided: false, canInspect: true, inspecting: true });
});

it('inspection clears every deployment choice while preserving army, battle and inspected defense', () => {
  const m = village();
  m.startCampaign(0);
  const defense = m.battle!.buildings.find((b) => battleDefenseInspection(m, b))!;
  m.selected = defense.id;
  m.activeTroop = 'swordsman';
  m.activeSpell = 'lightning';
  m.activeHero = true;
  m.activeHeroKind = 'king';
  const state = structuredClone(m.state),
    battle = structuredClone(m.battle);
  expect(m.clearScoutingSelection()).toBe(true);
  expect(m.deploymentSelected).toBe(false);
  expect(m.selected).toBe(defense.id);
  expect(m.battle).toEqual(battle);
  expect(m.state).toEqual(state);
  expect(battleScoutView(m)?.inspection?.detail).toContain('Range');
  defense.hp = 0;
  expect(battleDefenseInspection(m, defense)).toBeNull();
});
