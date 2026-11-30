import { describe, expect, it } from 'vitest';
import { GameModel } from '../src/game/model';
import { emptyArmy, emptySpells } from '../src/game/army';
import { NATIVE_CAMPAIGN, freshNativeCampaign } from '../src/game/native-campaign';
import { practiceLevelAt } from '../src/game/practice-mode';
import { campaignAmount } from '../src/game/campaign-loot';
import { replayTransportView } from '../src/ui/replay-transport-view';

function village() {
  const m = new GameModel();
  m.townhall!.level = 18;
  m.state.nativeCampaign = freshNativeCampaign();
  m.state.nativeCampaign.stars.fill(1);
  m.state.army = { ...emptyArmy(), swordsman: 20, archer: 10 };
  m.state.spells = { ...emptySpells(), lightning: 2 };
  m.state.king = undefined;
  m.state.heroes = {};
  m.state.heroLineup = [];
  return m;
}
function settle(m: GameModel) {
  while (m.replay?.seeking) m.step(0.05);
}
function recordedPractice() {
  const m = village();
  m.startBattle(0, true);
  for (let i = 0; i < 50; i++) m.step(0.05);
  m.activeTroop = 'swordsman';
  expect(m.deploy(2, 2)).toBe(true);
  for (let i = 0; i < 1200; i++) m.step(0.05);
  m.finishBattle();
  return m;
}
describe('all shipped campaign recordings identify mode and exact empty-timeline state', () => {
  for (const [i, stage] of NATIVE_CAMPAIGN.entries())
    it(`${stage.stage} ${stage.name}`, () => {
      const m = village();
      m.startCampaign(i, false);
      m.finishBattle();
      const record = m.state.raidLog![0],
        home = structuredClone(m.state);
      expect(m.startReplay(record.id)).toBe(true);
      const v = replayTransportView(m)!;
      expect(v.name).toBe(stage.name);
      expect(v.mode).toBe(
        practiceLevelAt(i) ? 'provided' : stage.family === 'forged' ? 'fan-made' : 'campaign',
      );
      expect(v.origin).toBe('local');
      expect(v.phase).toBe('complete');
      expect(v.duration).toBe(0);
      expect(v.canSeek).toBe(false);
      expect(v.canPlay).toBe(false);
      expect(v.canBack).toBe(false);
      expect(v.canForward).toBe(false);
      expect(v.canFirst).toBe(false);
      expect(v.canRestart).toBe(true);
      expect(v.canExport).toBe(true);
      expect(v.firstDeployment).toBeNull();
      expect(v.loot.every((row) => row.remaining === row.total && !row.received && !row.lost)).toBe(
        true,
      );
      expect(m.state).toEqual(home);
    });
});
it('playback controls distinguish actual reconstruction, requested target, scrub, art and completion', () => {
  const m = recordedPractice(),
    id = m.state.raidLog![0].id,
    home = structuredClone(m.state);
  m.startReplay(id);
  let v = replayTransportView(m)!;
  expect(v).toMatchObject({
    origin: 'local',
    mode: 'own',
    phase: 'playing',
    status: 'Watching replay',
    playbackAction: 'Pause',
    canBack: false,
    canForward: true,
    canFirst: true,
    canPlay: true,
  });
  expect(v.firstDeployment).toBeCloseTo(2.5);
  expect(replayTransportView(m, 'loading')!.status).toBe('Loading replay art…');
  expect(replayTransportView(m, 'offline')!.status).toBe('Reconnect to load replay art');
  m.pauseReplayForScrub();
  expect(replayTransportView(m, 'ready', 40)).toMatchObject({
    phase: 'scrubbing',
    position: 40,
    time: 0,
    canPlay: false,
    canBack: false,
    canForward: false,
    canFirst: false,
    canSeek: true,
  });
  m.seekReplay(50);
  v = replayTransportView(m)!;
  expect(v.phase).toBe('seeking');
  expect(v.position).toBe(50);
  expect(v.time).toBeLessThan(v.position);
  expect(v.status).toBe('Seeking…');
  m.toggleReplay();
  expect(replayTransportView(m)!.status).toBe('Seeking… then playing');
  expect(replayTransportView(m, 'loading')!.status).toBe('Seeking… then playing · art loading');
  expect(replayTransportView(m, 'offline')!.status).toBe(
    'Seeking… then playing · reconnect for art',
  );
  m.pauseReplayForScrub();
  m.seekReplay(10);
  settle(m);
  expect(replayTransportView(m)).toMatchObject({
    phase: 'paused',
    playbackAction: 'Play',
    canBack: true,
    canForward: true,
  });
  m.setReplaySpeed(4);
  m.seekReplay(m.replay!.duration);
  settle(m);
  expect(replayTransportView(m)).toMatchObject({
    phase: 'complete',
    canPlay: false,
    canBack: true,
    canForward: false,
  });
  expect(m.restartReplay()).toBe(true);
  expect(replayTransportView(m)).toMatchObject({
    phase: 'playing',
    speed: 4,
    time: 0,
  });
  expect(m.state).toEqual(home);
});
it('First deployment is unavailable for a timed Ladder recording with no actual deployment', () => {
  const m = village();
  m.state.trophies = 0;
  m.startLadder();
  for (let i = 0; i < 620; i++) m.step(0.05);
  m.finishBattle();
  const record = m.state.raidLog![0],
    data = record.replay!;
  expect(record.result.trophies).toBe(0);
  expect(m.startReplay(record.id)).toBe(true);
  expect(replayTransportView(m)).toMatchObject({
    mode: 'ladder',
    firstDeployment: null,
    canSeek: true,
    canFirst: false,
  });
  expect(m.skipReplayScouting()).toBe(false);
  expect(m.replay!.time).toBe(0);
  m.seekReplay(m.replay!.duration);
  settle(m);
  expect(replayTransportView(m)!.ladder!.recordedChange).toBe(0);
  m.openReplay(data, null);
  m.seekReplay(m.replay!.duration);
  settle(m);
  expect(replayTransportView(m)!.ladder!.recordedChange).toBeUndefined();
  expect(replayTransportView(m)!.ladder!.scoreStake).toBeLessThan(0);
});
it('recorded loot uses the attack snapshot and result, not the viewing village wallet', () => {
  const m = village();
  m.state.gold = m.resourceCap('gold');
  m.state.elixir = 0;
  m.state.army.goblin = 10;
  m.startCampaign(0, false);
  const target =
    m.battle!.buildings.find((b) => b.kind === 'goldstorage') ??
    m.battle!.buildings.find((b) => b.kind === 'townhall')!;
  const points: { x: number; y: number; dist: number }[] = [];
  for (let x = 1.5; x < 47; x++)
    for (let y = 1.5; y < 47; y++)
      if (!m.deployBlocked(x, y))
        points.push({ x, y, dist: Math.hypot(x - target.x - 1.5, y - target.y - 1.5) });
  const point = points.sort((a, b) => a.dist - b.dist)[0];
  m.activeTroop = 'goblin';
  for (let i = 0; i < 6; i++) expect(m.deploy(point.x, point.y)).toBe(true);
  for (let i = 0; i < 1200 && m.battle!.lootTaken!.gold === 0 && !m.battle!.finished; i++)
    m.step(0.05);
  expect(m.battle!.lootTaken!.gold).toBeGreaterThan(0);
  m.finishBattle();
  const record = m.state.raidLog![0],
    data = record.replay!;
  expect(record.result.gold).toBe(0);
  expect(record.result.lostLoot!.gold).toBeGreaterThan(0);
  m.startReplay(record.id);
  m.state.gold = 0;
  m.state.elixir = m.resourceCap('elixir');
  m.seekReplay(m.replay!.duration);
  settle(m);
  const v = replayTransportView(m)!;
  for (const row of v.loot) {
    expect(row.received).toBe(campaignAmount(record.result, row.kind));
    expect(row.lost).toBe(
      campaignAmount(record.result.lostLoot ?? { gold: 0, elixir: 0 }, row.kind),
    );
  }
  m.openReplay(data, null);
  m.seekReplay(m.replay!.duration);
  settle(m);
  expect(replayTransportView(m)!.loot).toEqual(v.loot);
});
it('shared Practice names its village and the opening raid keeps only simple playback controls', () => {
  const m = recordedPractice(),
    data = m.state.raidLog![0].replay!;
  m.openReplay(data, null);
  expect(replayTransportView(m)).toMatchObject({
    origin: 'shared',
    originLabel: 'SHARED REPLAY',
    name: 'Shared village',
    canExport: true,
  });
  m.goblinRaid = true;
  expect(replayTransportView(m)).toMatchObject({
    origin: 'opening',
    originLabel: 'GOBLIN RAID',
    name: 'Your village',
    status: 'Goblins attacking…',
    canSeek: false,
    canPlay: false,
    canRestart: false,
    canExport: false,
  });
});
