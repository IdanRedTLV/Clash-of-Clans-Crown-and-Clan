import { describe, expect, it } from 'vitest';
import { GameModel, makeBuilding } from '../src/game/model';
import { emptyArmy, emptySpells } from '../src/game/army';
import { NATIVE_CAMPAIGN, freshNativeCampaign } from '../src/game/native-campaign';
import { campaignAmount, campaignResourceKeys } from '../src/game/campaign-loot';
import { TROOP_KEYS, SPELL_KEYS, isTrap } from '../src/game/data';
import { isSiege } from '../src/game/special-troops';
import {
  battleLiveView,
  battleTroopView,
  battleSpellView,
  battleHeroView,
  battleHeroHotkey,
} from '../src/ui/battle-live-view';
import { battleScoutView } from '../src/ui/battle-scout-view';
import { ladderTrophies } from '../src/game/ladder';
import { type HeroKind } from '../src/game/native-hero-data';

function village() {
  const m = new GameModel();
  m.townhall!.level = 18;
  m.state.nativeCampaign = freshNativeCampaign();
  m.state.nativeCampaign.stars.fill(1);
  m.state.army = { ...emptyArmy(), swordsman: 10, battleblimp: 1, battledrill: 1 };
  m.state.spells = { ...emptySpells(), lightning: 1, revive: 2 };
  m.state.king = { level: 20 };
  m.state.heroes = {
    queen: { level: 20 },
    warden: { level: 20 },
    champion: { level: 10 },
    prince: { level: 10 },
    duke: { level: 10 },
  };
  m.state.heroLineup = ['king', 'queen', 'warden', 'champion'];
  m.state.buildings.push(makeBuilding(900, 'herohall', 20, 20, m.maxLevel('herohall')));
  m.state.gold = m.resourceCap('gold');
  m.state.elixir = Math.max(0, m.resourceCap('elixir') - 100);
  m.state.dark = 0;
  return m;
}
describe('live settlement readout matches the actual battle result for every stage', () => {
  for (const [i, stage] of NATIVE_CAMPAIGN.entries())
    it(`${stage.stage} ${stage.name}`, () => {
      const m = village();
      m.startCampaign(i, false);
      const b = m.battle!,
        scout = battleScoutView(m)!;
      expect(battleLiveView(m)).toBeNull();
      b.started = true;
      for (const building of b.buildings)
        if (building.kind !== 'wall' && !isTrap(building.kind))
          building.hp = Math.floor(building.maxHp / 2);
      m.refreshBattleScore();
      const view = battleLiveView(m)!;
      expect(view.mode).toBe(scout.mode);
      expect(view.modeLabel).toBe(scout.modeLabel);
      expect(view.name).toBe(stage.name);
      expect(view.loot.map((r) => r.kind)).toEqual(campaignResourceKeys(b.availableLoot!));
      for (const r of view.loot) {
        expect(r.taken).toBe(campaignAmount(b.lootTaken!, r.kind));
        expect(r.remaining + r.taken).toBe(r.total);
        expect(r.keep + r.lost).toBe(r.taken);
      }
      m.finishBattle();
      for (const r of view.loot) {
        expect(campaignAmount(b.result!, r.kind)).toBe(r.keep);
        expect(campaignAmount(b.result!.lostLoot ?? { gold: 0, elixir: 0 }, r.kind)).toBe(r.lost);
      }
      expect(battleLiveView(m)).toBeNull();
    });
});
it('Ladder and own-village practice expose only the actual stake', () => {
  const m = village();
  m.startLadder();
  const b = m.battle!;
  b.started = true;
  for (const stars of [0, 1, 2, 3]) {
    b.stars = stars;
    const v = battleLiveView(m)!;
    expect(v.loot).toEqual([]);
    expect(v.ladderDelta).toBe(
      Math.max(0, m.state.trophies + ladderTrophies(b.ladder!, stars)) - m.state.trophies,
    );
  }
  m.returnHome();
  m.startBattle(0, true);
  m.battle!.started = true;
  expect(battleLiveView(m)).toMatchObject({ mode: 'own', loot: [], timed: true });
});
it('all troop and spell cards reflect stock, selection, depletion, restricted siege and current recall level', () => {
  const m = village();
  for (const k of TROOP_KEYS) m.state.army[k] = 1;
  for (const k of SPELL_KEYS) m.state.spells[k] = 1;
  m.startBattle(0, true);
  const b = m.battle!;
  b.started = true;
  for (const kind of TROOP_KEYS) {
    m.activeTroop = kind;
    m.activeSpell = null;
    expect(battleTroopView(m, kind)).toMatchObject({
      count: 1,
      selected: true,
      canSelect: true,
      state: 'selected',
    });
    b.remaining[kind] = 0;
    expect(battleTroopView(m, kind)).toMatchObject({
      count: 0,
      canSelect: false,
      state: 'depleted',
    });
    b.remaining[kind] = 1;
  }
  b.siegeDeployed = true;
  for (const kind of TROOP_KEYS.filter(isSiege))
    expect(battleTroopView(m, kind)).toMatchObject({
      count: 1,
      canSelect: false,
      state: 'restricted',
    });
  for (const kind of SPELL_KEYS) {
    m.activeSpell = kind;
    expect(battleSpellView(m, kind)).toMatchObject({
      count: 1,
      canSelect: true,
      selected: true,
      state: 'selected',
    });
    b.spells[kind] = 0;
    expect(battleSpellView(m, kind)).toMatchObject({
      count: 0,
      canSelect: false,
      state: 'depleted',
    });
  }
  b.recalledSplits = {
    superhog: [
      { level: 1, hp: 10 },
      { level: 2, hp: 10 },
    ],
  };
  const first = battleTroopView(m, 'superhog');
  b.recalledSplits.superhog!.shift();
  expect(battleTroopView(m, 'superhog').level).toBe(first.level + 1);
});
it('Hero shortcut points at the actual next action, and deployed, spent, defeated, recalled and reviving states remain distinct', () => {
  for (const lineup of [
    ['king', 'queen', 'warden', 'champion'],
    ['prince', 'duke', 'king', 'queen'],
  ] as HeroKind[][]) {
    const m = village();
    m.state.heroLineup = lineup;
    m.startBattle(0, true);
    const b = m.battle!;
    b.started = true;
    const heroes = b.nativeHeroes!;
    expect(heroes.map((h) => h.kind)).toEqual(lineup);
    expect(battleHeroHotkey(m)).toBe(lineup[0]);
    for (const [idx, h] of heroes.entries()) {
      const kind = h.kind;
      expect(battleHeroView(m, kind)).toMatchObject({
        state: 'ready',
        intent: 'deploy',
        enabled: true,
        fraction: 1,
      });
      m.selectNativeHero(kind);
      expect(battleHeroHotkey(m)).toBe(lineup[(idx + 1) % lineup.length]);
      expect(m.deployNativeHero(kind, 2 + idx, 2)).toBe(true);
      const u = b.units.find((x) => x.id === h.unitId)!;
      u.hp = u.maxHp / 2;
      expect(battleHeroView(m, kind)).toMatchObject({
        state: 'ability-ready',
        intent: 'ability',
        fraction: 0.5,
      });
      expect(battleHeroHotkey(m)).toBe(kind);
      h.abilityUsed = true;
      expect(battleHeroView(m, kind)).toMatchObject({ state: 'ability-used', enabled: false });
      const unitId = h.unitId;
      h.unitId = null;
      h.recalledHp = u.maxHp / 2;
      expect(battleHeroView(m, kind)).toMatchObject({
        state: 'recalled',
        intent: 'deploy',
        enabled: true,
        fraction: 0.5,
      });
      h.unitId = unitId;
      u.hp = 0;
      expect(battleHeroView(m, kind)).toMatchObject({ state: 'defeated', enabled: false });
      h.phoenix = { used: true, eggId: null, pending: true };
      expect(battleHeroView(m, kind)).toMatchObject({ state: 'reviving', enabled: false });
      h.phoenix = undefined;
      h.unitId = null;
      h.recalledHp = undefined;
      h.abilityUsed = false;
    }
  }
});
