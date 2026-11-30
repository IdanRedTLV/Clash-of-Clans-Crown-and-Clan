import { expect, test } from 'vitest';
import { GameModel } from '../src/game/model';
import { backupReviewView } from '../src/ui/backup-review-view';

test('backup review compares the stored village data rather than a default or the current wallet', () => {
  const m = new GameModel();
  m.saveLayout(0);
  const current = structuredClone(m.state), backup = structuredClone(m.state);
  backup.buildings.find(b => b.kind === 'townhall')!.level = 18;
  backup.gold = 12345678; backup.elixir = 23456789; backup.dark = 345678; backup.gems = 4567; backup.trophies = 321; backup.xp = 999;
  backup.layouts = []; backup.armyPresets = []; backup.lastTick -= 86400000; backup.mapUpgrade = { moved: 3 };
  const view = backupReviewView(current, backup);
  expect(view.to).toMatchObject({townhall:18,gold:12345678,elixir:23456789,dark:345678,gems:4567,trophies:321,xp:999,layouts:0,presets:0,raids:0,recordings:0});
  expect(view.from.layouts).toBe(1);
  expect(view.earlier).toBe(true);
  expect(view.moved).toBe(3);
  expect(view.rows).toHaveLength(12);
  expect(view.rows.find(r=>r.key==='buildings')?.changed).toBe(false);
  expect(view.rows.find(r=>r.key==='gold')).toMatchObject({current:current.gold,backup:12345678,changed:true});
  expect(m.state).toEqual(current);
});

test('stored recordings are counted separately from raid summaries without asserting compatibility', () => {
  const m = new GameModel();
  m.startCampaign(0); m.finishBattle(); m.returnHome();
  expect(m.state.raidLog?.[0]?.replay).toBeTruthy();
  const backup=structuredClone(m.state);
  delete backup.raidLog![0].replay;
  const view=backupReviewView(m.state,backup);
  expect(view.rows.find(r=>r.key==='raids')).toMatchObject({current:1,backup:1,changed:false});
  expect(view.rows.find(r=>r.key==='recordings')).toMatchObject({current:1,backup:0,changed:true});
});
