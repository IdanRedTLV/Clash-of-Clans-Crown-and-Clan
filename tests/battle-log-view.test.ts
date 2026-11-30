import { describe, expect, it } from 'vitest';
import { GameModel, makeBuilding, type RaidRecord } from '../src/game/model';
import { emptyArmy, emptySpells } from '../src/game/army';
import { CAMPAIGN, isTrap } from '../src/game/data';
import { NATIVE_CAMPAIGN, freshNativeCampaign } from '../src/game/native-campaign';
import { practiceLevelAt } from '../src/game/practice-mode';
import { campaignAmount } from '../src/game/campaign-loot';
import { campaignGate } from '../src/ui/campaign-view';
import {
  battleLogRow,
  battleLogView,
  recordedCargoDraft,
  recordedPracticeCargo,
} from '../src/ui/battle-log-view';
import { prepareSiegeCargo, type SiegeCargoEntry } from '../src/game/siege-cargo';
import { validateSave, villageSnapshot, parseSaveFile, saveFileText } from '../src/game/save';
import { REPLAY_LIMIT } from '../src/game/replay';

function village() {
  const m = new GameModel();
  m.townhall!.level = 18;
  m.state.nativeCampaign = freshNativeCampaign();
  m.state.nativeCampaign.stars.fill(1);
  m.state.stars.fill(1);
  m.state.army = { ...emptyArmy(), swordsman: 20, archer: 10, battleblimp: 1 };
  m.state.spells = { ...emptySpells(), lightning: 2 };
  m.state.king = undefined;
  m.state.heroes = {};
  m.state.heroLineup = [];
  m.state.gold = m.resourceCap('gold');
  m.state.elixir = 0;
  m.state.dark = 0;
  return m;
}
function finish(m: GameModel) {
  const b = m.battle!;
  b.started = true;
  b.elapsed = 245.25;
  m.discardRecording();
  for (const building of b.buildings)
    if (building.kind !== 'wall' && !isTrap(building.kind))
      building.hp = building.kind === 'townhall' ? 0 : Math.ceil(building.maxHp / 2);
  m.refreshBattleScore();
  m.finishBattle();
  m.returnHome();
  return m.state.raidLog![0];
}
describe('Every campaign history row shares the current scout gate', () => {
  for (const [index, stage] of NATIVE_CAMPAIGN.entries())
    it(`${stage.stage} ${stage.name}`, () => {
      const m = village();
      m.startCampaign(index, false);
      const record = finish(m);
      const state = structuredClone(m.state);
      for (const profile of ['ready', 'empty', 'locked', 'low-th']) {
        m.state = structuredClone(state);
        if (profile === 'empty') {
          m.state.army = emptyArmy();
          m.state.spells = emptySpells();
        }
        if (profile === 'locked') m.state.nativeCampaign!.stars.fill(0);
        if (profile === 'low-th') m.townhall!.level = 1;
        const row = battleLogRow(m, record, 0);
        const gate = campaignGate(m, index),
          supplied = !!practiceLevelAt(index);
        expect(row.name).toBe(stage.name);
        expect(row.mode).toBe(
          supplied ? 'provided' : stage.family === 'forged' ? 'fan-made' : 'campaign',
        );
        expect(row.retry!.enabled).toBe(gate.open);
        expect(row.retry!.action).toBe(
          supplied || !m.armyReady || !gate.open ? `campaign-scout:${index}` : `attack:${index}`,
        );
        if (!gate.open) expect(row.retry!.reason).toBe(gate.reason);
        for (const l of row.loot) {
          expect(l.received).toBe(campaignAmount(record.result, l.kind));
          expect(l.lost).toBe(
            campaignAmount(record.result.lostLoot ?? { gold: 0, elixir: 0 }, l.kind),
          );
        }
        expect(row.canReplay).toBe(false);
        expect(row.replayReason).toContain('No recording');
      }
    });
});
it('retains every legacy valley identity without accidentally routing its index to the native campaign', () => {
  const m = village();
  for (const [i, stage] of CAMPAIGN.entries()) {
    m.startBattle(i, false, 'valley-v1');
    const record = finish(m),
      row = battleLogRow(m, record, 0);
    expect(row.name).toBe(stage.name);
    expect(row.mode).toBe('legacy');
    expect(row.retry).toBeNull();
  }
});
it('Ladder records show actual stake including zero and always offer the next match or preparation', () => {
  const m = village();
  m.state.trophies = 0;
  m.startLadder();
  m.battle!.started = true;
  m.finishBattle();
  m.returnHome();
  const record = m.state.raidLog![0];
  let row = battleLogRow(m, record, 0);
  expect(row.mode).toBe('ladder');
  expect(row.record.result.trophies).toBe(0);
  expect(row.loot).toEqual([]);
  expect(row.retry).toMatchObject({ action: 'ladder', label: 'Next ladder match', enabled: true });
  m.state.army = emptyArmy();
  m.state.spells = emptySpells();
  row = battleLogRow(m, record, 0);
  expect(row.retry).toMatchObject({
    action: 'ladder',
    label: 'Prepare army for Ladder',
    enabled: true,
  });
});
it('empty and local Practice histories can prepare an army instead of dead-ending', () => {
  const m = village();
  expect(battleLogView(m)).toMatchObject({ rows: [], recordings: 0, armyReady: true });
  m.startBattle(0, true);
  const record = finish(m);
  expect(battleLogRow(m, record, 0)).toMatchObject({
    mode: 'practice',
    name: 'Your village',
    loot: [],
    retry: { action: 'practice', enabled: true },
  });
  m.state.army = emptyArmy();
  m.state.spells = emptySpells();
  expect(battleLogRow(m, record, 0).retry).toMatchObject({
    action: `log-prepare:${record.id}`,
    label: 'Prepare army',
    enabled: true,
  });
});

const cargo = [
  { kind: 'swordsman', level: 2, count: 2 },
  { kind: 'archer', level: 1, count: 1 },
  { kind: 'swordsman', level: 1, count: 1 },
] satisfies SiegeCargoEntry[];
function cargoVillage() {
  const m = new GameModel();
  m.state.obstacles = [];
  m.townhall!.level = 15;
  m.state.buildings.push(
    makeBuilding(m.state.nextId++, 'clancastle', 36, 32, 9),
    makeBuilding(m.state.nextId++, 'workshop', 30, 32, 7),
  );
  m.state.army = { ...emptyArmy(), battleblimp: 1, battledrill: 1 };
  m.state.spells = emptySpells();
  expect(validateSave(m.state)).toBe(true);
  return m;
}
it('cargo identity and exact original loadout survive checkpoint settlement, save/backup and replay pruning', () => {
  const m = cargoVillage();
  m.startBattle(0, true, 'valley-v1', undefined, cargo);
  m.activeTroop = 'battleblimp';
  expect(m.deploy(2, 2)).toBe(true);
  const expected = prepareSiegeCargo({ castleLevel: 9, troops: cargo });
  // Even a checkpoint without a recording must retain the cargo history.
  m.discardRecording();
  const before = structuredClone(m.state);
  const checkpoint = m.settledState();
  expect(checkpoint.raidLog![0].practiceCargo).toEqual(expected);
  expect(m.state).toEqual(before);
  expect(m.battle!.finished).toBe(false);
  m.finishBattle();
  m.returnHome();
  const id = m.state.raidLog![0].id;
  expect(m.state.raidLog![0].practiceCargo).toEqual(expected);
  for (let i = 0; i < REPLAY_LIMIT + 1; i++) {
    m.startBattle(0, true);
    m.finishBattle();
    m.returnHome();
  }
  const record = m.state.raidLog!.find((r) => r.id === id)!;
  expect(record.replay).toBeUndefined();
  expect(recordedPracticeCargo(record)).toEqual(expected);
  const row = battleLogRow(m, record, m.state.raidLog!.indexOf(record));
  expect(row.mode).toBe('cargo');
  expect(row.retry).toMatchObject({
    action: `log-cargo:${id}`,
    label: 'Review cargo',
    enabled: true,
  });
  expect(recordedCargoDraft(m, record)).toEqual([
    { kind: 'swordsman', count: 3, level: m.troopLevel('swordsman') },
    { kind: 'archer', count: 1, level: m.troopLevel('archer') },
  ]);
  expect(validateSave(villageSnapshot(m.state))).toBe(true);
  const restored = parseSaveFile(saveFileText(m.state, false).text)!;
  expect(restored.raidLog!.find((r) => r.id === id)!.practiceCargo).toEqual(expected);
  const invalid = structuredClone(m.state);
  invalid.raidLog!.find((r) => r.id === id)!.practiceCargo = {
    castleLevel: 9,
    troops: [{ kind: 'battleblimp', level: 1, count: 1 }],
  };
  expect(validateSave(invalid)).toBe(false);
});
it('older cargo replays recover their loadout; current saved cargo and replay must agree', () => {
  const m = cargoVillage();
  m.startBattle(0, true, 'valley-v1', undefined, cargo);
  m.activeTroop = 'battleblimp';
  expect(m.deploy(2, 2)).toBe(true);
  m.step(0.05);
  m.finishBattle();
  m.returnHome();
  const record = m.state.raidLog![0];
  expect(record.replay).toBeTruthy();
  expect(validateSave(m.state)).toBe(true);
  const old = { ...record };
  delete old.practiceCargo;
  expect(recordedPracticeCargo(old)).toEqual(record.practiceCargo);
  const invalid = structuredClone(m.state);
  invalid.raidLog![0].practiceCargo = {
    castleLevel: 9,
    troops: [{ kind: 'archer', level: 1, count: 2 }],
  };
  expect(validateSave(invalid)).toBe(false);
  const nonpractice = structuredClone(m.state);
  nonpractice.raidLog![0].practice = false;
  expect(validateSave(nonpractice)).toBe(false);
  m.state.raidLog = [old];
  expect(validateSave(m.state)).toBe(true);
  const cargoSetup = record.practiceCargo;
  expect(villageSnapshot(m.state).raidLog![0].practiceCargo).toEqual(cargoSetup);
  expect(parseSaveFile(saveFileText(m.state, false).text)!.raidLog![0].practiceCargo).toEqual(
    cargoSetup,
  );
  expect(old.practiceCargo).toBeUndefined();
  for (let i = 0; i < REPLAY_LIMIT + 1; i++) {
    m.startBattle(0, true);
    m.finishBattle();
    m.returnHome();
  }
  const archived = m.state.raidLog!.find((r) => r.id === old.id)!;
  expect(archived.replay).toBeUndefined();
  expect(archived.practiceCargo).toEqual(cargoSetup);
});
it('replay availability is per record, with separate old, limit, recent missing and retention states', () => {
  const m = cargoVillage();
  m.startBattle(0, true);
  m.finishBattle();
  m.returnHome();
  const r = m.state.raidLog![0];
  expect(battleLogRow(m, r, 0).canReplay).toBe(true);
  const old = structuredClone(r);
  old.replay!.version = 1;
  expect(battleLogRow(m, old, 0)).toMatchObject({
    canReplay: false,
    replayReason: 'Recorded before a combat update.',
  });
  const absent = { ...r };
  delete absent.replay;
  expect(battleLogRow(m, absent, 0).replayReason).toContain('No recording');
  expect(battleLogRow(m, absent, REPLAY_LIMIT).replayReason).toContain('latest 5 attacks');
  const limited: RaidRecord = { ...absent, replayUnavailable: 'limit' };
  expect(battleLogRow(m, limited, 0).replayReason).toContain('recording limit');
});
