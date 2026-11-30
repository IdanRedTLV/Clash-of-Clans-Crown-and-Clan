import { raidHeroes, type GameModel, type RaidRecord } from '../game/model';
import { campaignStage } from '../game/campaign-catalog';
import { campaignAmount, campaignResourceKeys } from '../game/campaign-loot';
import { NATIVE_CAMPAIGN } from '../game/native-campaign';
import { practiceLevelAt } from '../game/practice-mode';
import { compatibleReplayVersion, REPLAY_LIMIT } from '../game/replay';
import { historyPracticeCargo, type SiegeCargoEntry } from '../game/siege-cargo';
import { TROOP_KEYS, SPELL_KEYS, type TroopKind } from '../game/data';
import { isSiege } from '../game/special-troops';
import { campaignGate } from './campaign-view';

export function recordedPracticeCargo(record: RaidRecord) {
  return historyPracticeCargo(record);
}
export function recordedCargoDraft(model: GameModel, record: RaidRecord): SiegeCargoEntry[] {
  const counts = new Map<TroopKind, number>();
  for (const t of recordedPracticeCargo(record)?.troops ?? [])
    counts.set(t.kind, (counts.get(t.kind) ?? 0) + t.count);
  return [...counts].map(([kind, count]) => ({ kind, count, level: model.troopLevel(kind) }));
}

export function battleLogRow(model: GameModel, record: RaidRecord, position: number) {
  const r = record.result;
  const cargo = recordedPracticeCargo(record);
  const native = record.catalog === 'goblin-v1' && !record.practice && !record.ladder;
  const supplied = native && !!practiceLevelAt(record.index);
  const mode = record.ladder
    ? 'ladder'
    : record.practice
      ? cargo
        ? 'cargo'
        : 'practice'
      : supplied
        ? 'provided'
        : !native
          ? 'legacy'
          : NATIVE_CAMPAIGN[record.index]?.family === 'forged'
            ? 'fan-made'
            : 'campaign';
  const modeLabel =
    mode === 'ladder'
      ? 'LADDER MATCH'
      : mode === 'cargo'
        ? 'PRACTICE · SIEGE CARGO'
        : mode === 'practice'
          ? 'LOCAL PRACTICE'
          : mode === 'provided'
            ? 'PRACTICE · PROVIDED ARMY'
            : mode === 'legacy'
              ? 'LEGACY VALLEY RAID'
              : mode === 'fan-made'
                ? 'FAN-MADE RAID'
                : 'CAMPAIGN RAID';
  const ready = model.armyReady;
  const home = !model.battle;
  const gate = native ? campaignGate(model, record.index) : null;
  const retry =
    mode === 'legacy'
      ? null
      : mode === 'ladder'
        ? {
            action: 'ladder',
            label: ready ? 'Next ladder match' : 'Prepare army for Ladder',
            enabled: home,
            reason: ready
              ? 'Review the current Ladder offer and start a new match.'
              : 'Prepare an army; return to this record.',
          }
        : mode === 'cargo'
          ? {
              action: `log-cargo:${record.id}`,
              label: 'Review cargo',
              enabled: home,
              reason:
                'Review the recorded troop counts using current Clan Castle, siege and research rules.',
            }
          : mode === 'practice'
            ? {
                action: ready ? 'practice' : `log-prepare:${record.id}`,
                label: ready ? 'Practice again' : 'Prepare army',
                enabled: home,
                reason: ready
                  ? 'Practice against your village without spending the home army.'
                  : 'Prepare an army before practicing.',
              }
            : {
                action:
                  supplied || !ready || !gate?.open
                    ? `campaign-scout:${record.index}`
                    : `attack:${record.index}`,
                label: supplied
                  ? 'Scout lesson'
                  : gate?.open
                    ? ready
                      ? 'Attack village'
                      : 'Prepare army'
                    : 'Village locked',
                enabled: home && !!gate?.open,
                reason:
                  gate?.reason ||
                  (supplied
                    ? 'Review the supplied-army lesson.'
                    : ready
                      ? 'Attack the same campaign village with your current army.'
                      : 'Open the scout and prepare an army.'),
              };
  const canReplay = !!record.replay && compatibleReplayVersion(record.replay.version);
  const replayReason = canReplay
    ? ''
    : record.replay
      ? 'Recorded before a combat update.'
      : record.replayUnavailable === 'limit'
        ? 'This attack exceeded the recording limit.'
        : position >= REPLAY_LIMIT
          ? `Recordings are retained for the latest ${REPLAY_LIMIT} attacks.`
          : 'No recording was saved or retained for this attack.';
  const loot =
    record.practice || record.ladder
      ? []
      : campaignResourceKeys(r).map((kind) => ({
          kind,
          received: campaignAmount(r, kind),
          lost: campaignAmount(r.lostLoot ?? { gold: 0, elixir: 0 }, kind),
        }));
  return {
    record,
    mode,
    modeLabel,
    cargo,
    name: record.practice ? 'Your village' : campaignStage(record.index, record.catalog).name,
    title: record.practice ? 'Practice complete' : r.stars ? 'Victory' : 'Defeat',
    loot,
    lost: loot.some((row) => row.lost > 0),
    heroes: raidHeroes(record),
    troops: TROOP_KEYS.filter((k) => !isSiege(k)).reduce(
      (n, k) => n + (record.deployed[k] ?? 0),
      0,
    ),
    siege: TROOP_KEYS.filter(isSiege).reduce((n, k) => n + (record.deployed[k] ?? 0), 0),
    spellCount: SPELL_KEYS.reduce((n, k) => n + (record.spells[k] ?? 0), 0),
    canReplay,
    replayReason,
    retry,
  };
}
export function battleLogView(model: GameModel) {
  const rows = (model.state.raidLog ?? []).map((r, i) => battleLogRow(model, r, i));
  return {
    rows,
    recordings: rows.filter((row) => row.canReplay).length,
    armyReady: model.armyReady,
  };
}
