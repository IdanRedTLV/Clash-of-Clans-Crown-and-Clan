import { describe, expect, it } from 'vitest';
import { GameModel, makeBuilding } from '../src/game/model';
import { emptyArmy, emptySpells } from '../src/game/army';
import { NATIVE_CAMPAIGN, freshNativeCampaign } from '../src/game/native-campaign';
import { campaignAmount, campaignResourceKeys } from '../src/game/campaign-loot';
import { isTrap } from '../src/game/data';
import { STAR_BONUS_STARS } from '../src/game/leagues';
import { surrenderView } from '../src/ui/surrender-view';

function village() {
  const m = new GameModel();
  m.townhall!.level = 18;
  m.state.nativeCampaign = freshNativeCampaign();
  m.state.nativeCampaign.stars.fill(1);
  m.state.army = { ...emptyArmy(), swordsman: 20, archer: 10, battleblimp: 1 };
  m.state.spells = { ...emptySpells(), lightning: 2 };
  m.state.gold = m.state.elixir = m.state.dark = 0;
  return m;
}
function damage(m: GameModel, clearHall = false) {
  const b = m.battle!;
  b.started = true;
  for (const building of b.buildings)
    if (building.kind !== 'wall' && !isTrap(building.kind))
      building.hp = clearHall && building.kind === 'townhall' ? 0 : Math.floor(building.maxHp / 2);
  m.refreshBattleScore();
}

describe('Surrender reviews actual settlement for the full campaign', () => {
  for (const [index, stage] of NATIVE_CAMPAIGN.entries()) {
    it(`${stage.stage} ${stage.name}: empty, partial, full and over-cap storage`, () => {
      for (const room of [Infinity, 100, 0, -1000]) {
        const m = village();
        for (const k of ['gold', 'elixir', 'dark'] as const)
          m.state[k] = Math.max(0, m.resourceCap(k) - room);
        m.startCampaign(index, false);
        expect(surrenderView(m)).toBeNull();
        damage(m, true);
        const state = structuredClone(m.state);
        const b = m.battle!;
        const before = structuredClone(b);
        const v = surrenderView(m)!;
        expect(v.name).toBe(stage.name);
        expect(v.best).toEqual({ before: 1, after: Math.max(1, b.stars) });
        expect(v.homeUnchanged).toBe(!!b.fixedArmy);
        expect(v.loot.map((r) => r.kind)).toEqual(campaignResourceKeys(b.availableLoot!));
        for (const row of v.loot) {
          expect(row.taken).toBe(campaignAmount(b.lootTaken!, row.kind));
          expect(row.keep + row.lost).toBe(row.taken);
          expect(row.keep).toBeLessThanOrEqual(
            Math.max(0, m.resourceCap(row.kind) - state[row.kind]),
          );
        }
        expect(m.state).toEqual(state);
        expect(b).toEqual(before);
        m.finishBattle();
        expect(b.result).toEqual(v.settlement);
        expect(m.battleSettlementQuote()).toEqual(v.settlement);
        expect(surrenderView(m)).toBeNull();
        expect(m.state.nativeCampaign!.stars[index]).toBe(v.best!.after);
        expect(m.state.trophies).toBe(state.trophies);
        expect(m.state.raidLog!.length).toBe((state.raidLog?.length ?? 0) + 1);
        const completed = structuredClone(m.state);
        m.finishBattle();
        expect(m.state).toEqual(completed);
      }
    });
  }
});

it('Ladder reports the clamped loss, current score and bonus bank only when eligible', () => {
  for (const trophies of [0, 1180])
    for (const ready of [true, false])
      for (const win of [true, false]) {
        const m = village();
        m.state.trophies = trophies;
        m.state.starBonus = { stars: STAR_BONUS_STARS - 1, readyAt: ready ? 0 : m.clock + 3600000 };
        m.startLadder();
        m.battle!.started = true;
        if (win) damage(m, true);
        m.refreshBattleScore();
        const v = surrenderView(m)!;
        expect(v.mode).toBe('ladder');
        expect(v.loot).toEqual([]);
        expect(v.trophiesAfter).toBeGreaterThanOrEqual(0);
        if (!win && !trophies) expect(v.settlement.trophies).toBe(0);
        expect(v.bonus!.auto).toBe(win && ready);
        m.finishBattle();
        expect(m.battle!.result).toEqual(v.settlement);
        expect(m.state.trophies).toBe(v.trophiesAfter);
        expect(m.starBonus.stars).toBe(v.bonus!.total - (v.bonus!.auto ? STAR_BONUS_STARS : 0));
      }
});

it('reports actual home army consumption, but own-village, cargo and provided army do not spend it', () => {
  for (const mode of ['campaign', 'provided', 'own', 'cargo']) {
    const m = village();
    if (mode === 'campaign') m.startCampaign(0, false);
    if (mode === 'provided') {
      const i = NATIVE_CAMPAIGN.findIndex((s, index) => {
        m.startCampaign(index, false);
        const fixed = !!m.battle?.fixedArmy;
        m.returnHome();
        return fixed;
      });
      expect(i).toBeGreaterThanOrEqual(0);
      m.startCampaign(i, false);
    }
    if (mode === 'own') m.startBattle(0, true);
    if (mode === 'cargo') {
      m.state.buildings.push(makeBuilding(991, 'clancastle', 23, 23, 14));
      m.startBattle(0, true, 'valley-v1', undefined, [{ kind: 'archer', count: 2, level: 1 }]);
    }
    const b = m.battle!;
    b.started = true;
    const initialArmy = structuredClone(m.state.army);
    if (mode !== 'provided') {
      m.activeTroop = 'swordsman';
      expect(m.deploy(2, 2)).toBe(true);
    }
    const v = surrenderView(m)!;
    const unchanged = mode !== 'campaign' || !!b.fixedArmy;
    expect(v.homeUnchanged).toBe(unchanged);
    if (mode !== 'provided')
      expect(v.groups.find((g) => g.kind === 'troops')!.home).toBe(unchanged ? 30 : 29);
    if (unchanged) expect(m.state.army).toEqual(initialArmy);
    const army = structuredClone(m.state.army);
    const spells = structuredClone(m.state.spells);
    m.finishBattle();
    expect(m.state.army).toEqual(army);
    expect(m.state.spells).toEqual(spells);
    if (b.practice) {
      expect(v.bonus).toBeNull();
      expect(v.settlement).toMatchObject({ gold: 0, elixir: 0, trophies: 0 });
    }
  }
});

it('recalled split cards are described separately from home stock', () => {
  const m = village();
  m.startCampaign(0, false);
  m.battle!.started = true;
  m.battle!.recalledSplits = {
    superhog: [{ level: 1, hp: 10 }],
    superrider: [{ level: 2, hp: 20 }],
  };
  const army = structuredClone(m.state.army);
  const view = surrenderView(m)!;
  expect(view.splitRetained).toBe(2);
  expect(view.groups.find((g) => g.kind === 'troops')!.home).toBe(30);
  m.finishBattle();
  expect(m.state.army).toEqual(army);
});
