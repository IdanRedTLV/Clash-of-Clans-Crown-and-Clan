import { describe, expect, it } from 'vitest';
import { GameModel, makeBuilding } from '../src/game/model';
import { emptyArmy, emptySpells } from '../src/game/army';
import { NATIVE_CAMPAIGN, freshNativeCampaign } from '../src/game/native-campaign';
import { campaignAmount, campaignResourceKeys } from '../src/game/campaign-loot';
import { isTrap } from '../src/game/data';
import { leagueFor, STAR_BONUS_STARS, TREASURY_RESOURCES } from '../src/game/leagues';
import { ORE_KEYS } from '../src/game/equipment';
import type { HeroKind } from '../src/game/native-hero-data';
import { battleResultView, nextResultScout } from '../src/ui/battle-result-view';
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
function score(m: GameModel, profile: 'defeat' | 'hall' | 'clear') {
  m.discardRecording();
  const b = m.battle!;
  b.started = true;
  b.elapsed = 25.75;
  for (const building of b.buildings) {
    if (building.kind === 'wall' || isTrap(building.kind)) continue;
    if (profile === 'clear' || (profile === 'hall' && building.kind === 'townhall'))
      building.hp = 0;
  }
  m.refreshBattleScore();
}

describe('actual battle receipts across the full shipped campaign', () => {
  for (const [i, stage] of NATIVE_CAMPAIGN.entries())
    it(`${stage.stage} ${stage.name}`, () => {
      for (const [profile, room] of [
        ['defeat', 0],
        ['hall', 100],
        ['clear', Infinity],
      ] as const) {
        const m = village();
        for (const k of TREASURY_RESOURCES) m.state[k] = Math.max(0, m.resourceCap(k) - room);
        m.state.starBonus = { stars: 2, readyAt: 0 };
        m.startCampaign(i, false);
        expect(battleResultView(m)).toBeNull();
        score(m, profile);
        const preview = surrenderView(m)!;
        const initial = structuredClone(m.state);
        m.finishBattle();
        const v = battleResultView(m)!;
        expect(v.mode).toBe(preview.mode);
        expect(v.name).toBe(stage.name);
        expect(v.result).toEqual(preview.settlement);
        expect(v.title).toBe(v.result.stars ? 'Victory!' : 'Defeat');
        expect(v.duration).toBe(25.75);
        expect(v.guided).toBe(!!m.battle!.fixedArmy);
        expect(v.campaign).toMatchObject({ bestBefore: 1, bestAfter: Math.max(1, v.result.stars) });
        for (const row of v.loot) {
          expect(row.received).toBe(campaignAmount(v.result, row.kind));
          expect(row.lost).toBe(
            campaignAmount(v.result.lostLoot ?? { gold: 0, elixir: 0 }, row.kind),
          );
          expect(m.state[row.kind] - initial[row.kind]).toBe(row.received);
          expect(campaignAmount(v.campaign!.remaining, row.kind)).toBe(
            campaignAmount(m.state.nativeCampaign!.remaining[i], row.kind),
          );
        }
        expect(v.bonus).toMatchObject({
          before: 2,
          earned: v.result.stars,
          after: 2 + v.result.stars,
        });
        expect(v.bonus!.payout).toBeUndefined();
        expect(v.xp).toBe(m.state.xp - initial.xp);
        expect(v.usage.army).toEqual(m.state.raidLog![0].deployed);
        expect(v.usage.spells).toEqual(m.state.raidLog![0].spells);
        expect(v.recordId).toBe(m.state.raidLog![0].id);
        expect(v.replay.id).toBeNull();
        expect(v.replay.reason).toContain('No recording');
        expect(m.battle).not.toHaveProperty('receipt');
        expect(m.state.raidLog![0]).not.toHaveProperty('receipt');
        const receipt = structuredClone(m.battleReceipt);
        m.finishBattle();
        expect(m.battleReceipt).toEqual(receipt);
        expect(m.state.raidLog!.length).toBe(1);
      }
    });
});

it('the Ladder result preserves the actual settled trophy band, and banked/rejected Star Bonus resources', () => {
  for (const castle of [false, true])
    for (const ready of [false, true])
      for (const win of [false, true]) {
        const m = village();
        m.state.trophies = win ? 1399 : 2;
        m.state.starBonus = { stars: STAR_BONUS_STARS - 1, readyAt: ready ? 0 : m.clock + 3600000 };
        if (castle) m.state.buildings.push(makeBuilding(991, 'clancastle', 23, 23, 1));
        // Gold has no room, while elixir and ores have a different room/capacity.
        if (castle) m.state.treasury = { gold: m.treasuryCapacity.gold, elixir: 0, dark: 0 };
        else m.state.gold = m.resourceCap('gold');
        const before = {
          trophies: m.state.trophies,
          resources: castle
            ? { ...m.treasury }
            : { gold: m.state.gold, elixir: m.state.elixir, dark: m.state.dark },
          ores: { ...m.ores },
        };
        m.startLadder();
        score(m, win ? 'hall' : 'defeat');
        const quote = surrenderView(m)!;
        m.finishBattle();
        const v = battleResultView(m)!;
        expect(v.mode).toBe('ladder');
        expect(v.loot).toEqual([]);
        expect(v.ladder).toEqual({
          before: before.trophies,
          after: m.state.trophies,
          delta: quote.settlement.trophies,
          beforeLeague: leagueFor(before.trophies).name,
          afterLeague: leagueFor(m.state.trophies).name,
        });
        expect(!!v.bonus!.payout).toBe(ready && win);
        if (v.bonus!.payout) {
          const payout = v.bonus!.payout;
          expect(payout.destination).toBe(castle ? 'treasury' : 'village');
          for (const k of TREASURY_RESOURCES) {
            expect(payout.taken[k]).toBe(
              (castle ? m.treasury[k] : m.state[k]) - before.resources[k],
            );
            expect(payout.reward[k]).toBe(payout.taken[k] + payout.lost[k]);
          }
          for (const k of ORE_KEYS) expect(payout.taken[k]).toBe(m.ores[k] - before.ores[k]);
          expect(payout.taken.gold).toBe(0);
          expect(v.bonus!.after).toBe(v.bonus!.earned - 1);
        }
        const settled = structuredClone(v);
        m.state.trophies += 1000;
        m.state.starBonus = { stars: 99, readyAt: 0 };
        expect(battleResultView(m)!.ladder).toEqual(settled.ladder);
        expect(battleResultView(m)!.bonus).toEqual(settled.bonus);
      }
});

it('own-village and cargo practice show no rewards, with distinct repeat descriptions', () => {
  for (const cargo of [false, true]) {
    const m = village();
    if (cargo) m.state.buildings.push(makeBuilding(991, 'clancastle', 23, 23, 14));
    m.startBattle(
      0,
      true,
      'valley-v1',
      undefined,
      cargo ? [{ kind: 'archer', count: 2, level: 1 }] : undefined,
    );
    score(m, 'clear');
    m.finishBattle();
    const v = battleResultView(m)!;
    expect(v.mode).toBe(cargo ? 'cargo' : 'own');
    expect(v.title).toBe('Practice complete');
    expect(v.loot).toEqual([]);
    expect(v.bonus).toBeUndefined();
    expect(v.campaign).toBeUndefined();
    expect(v.ladder).toBeUndefined();
    expect(v.xp).toBe(0);
    expect(v.repeatLabel).toBe('Practice again');
    expect(v.rematchNote.includes('cargo')).toBe(cargo);
  }
});

it('Replay identity is tied to the actual result, not the newest arbitrary history item', () => {
  const m = village();
  m.startCampaign(0, false);
  m.activeTroop = 'swordsman';
  expect(m.deploy(2, 2)).toBe(true);
  m.step(0.05);
  m.finishBattle();
  const record = m.state.raidLog![0];
  expect(record.replay).toBeTruthy();
  const id = record.id;
  expect(battleResultView(m)!.replay.id).toBe(id);
  expect(battleResultView(m)!.usage).toMatchObject({ troops: 1, siege: 0, spellCount: 0 });
  const other = { ...structuredClone(record), id: id + 999 };
  m.state.raidLog!.unshift(other);
  expect(battleResultView(m)!.replay.id).toBe(id);
  const version = record.replay!.version;
  record.replay!.version = 1;
  expect(battleResultView(m)!.replay).toMatchObject({
    id: null,
    reason: expect.stringContaining('incompatible'),
  });
  record.replay!.version = version;
  const data = record.replay;
  delete record.replay;
  record.replayUnavailable = 'limit';
  expect(battleResultView(m)!.replay).toMatchObject({
    id: null,
    reason: expect.stringContaining('recording limit'),
  });
  record.replay = data;
  delete record.replayUnavailable;
  const home = structuredClone(m.state);
  expect(m.startReplay(id)).toBe(true);
  expect(m.battleReceipt).toBeUndefined();
  expect(battleResultView(m)).toBeNull();
  while (m.replay?.seeking) m.step(0.05);
  m.returnHome();
  expect(m.state).toEqual(home);
});

it('next Scout is offered only after a qualifying clear to an accessible unstarred Goblin stage', () => {
  const m = village();
  m.state.nativeCampaign!.stars.fill(0);
  m.startCampaign(1, false);
  expect(nextResultScout(m)).toBeUndefined();
  score(m, 'clear');
  m.finishBattle();
  const next = nextResultScout(m);
  expect(next).not.toBeUndefined();
  expect(NATIVE_CAMPAIGN[next!].dependencies).toContain(2);
  expect(m.campaignOpen(next!)).toBe(true);
  m.state.nativeCampaign!.stars.fill(1);
  expect(nextResultScout(m)).toBeUndefined();
});

it('army-use receipt includes all six deployed hero identities, actual ability and spell use', () => {
  for (const lineup of [
    ['king', 'queen', 'warden', 'champion'],
    ['prince', 'duke', 'king', 'queen'],
  ] as HeroKind[][]) {
    const m = village();
    m.state.king = { level: 20 };
    m.state.heroes = {
      queen: { level: 20 },
      warden: { level: 20 },
      champion: { level: 20 },
      prince: { level: 20 },
      duke: { level: 20 },
    };
    m.state.heroLineup = lineup;
    m.state.buildings.push(makeBuilding(900, 'herohall', 20, 20, m.maxLevel('herohall')));
    m.startBattle(0, true);
    for (const [i, kind] of lineup.entries()) {
      expect(m.deployNativeHero(kind, 2 + i, 2)).toBe(true);
      if (i % 2 === 0) expect(m.activateNativeHeroAbility(kind)).toBe(true);
    }
    m.activeSpell = 'lightning';
    expect(m.castSpell(20, 20)).toBe(true);
    m.finishBattle();
    const usage = battleResultView(m)!.usage;
    expect(usage.spellCount).toBe(1);
    expect(usage.heroes.map((h) => [h.kind, h.level, h.abilityUsed])).toEqual(
      lineup.map((kind, i) => [kind, 20, i % 2 === 0]),
    );
  }
});
