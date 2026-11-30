import { expect, test } from 'vitest';
import { GameModel, PREP_SECONDS, BATTLE_SECONDS } from '../src/game/model';
import { MAX_TOWNHALL } from '../src/game/data';
import { PRACTICE_TOWN_HALL } from '../src/game/practice-mode';
import { GUIDE_TOPICS, GUIDE_VILLAGE, GUIDE_TOUCH, GUIDE_KEYS, guideBattleModes } from '../src/ui/guide-view';

test('guide distinguishes each battle mode and reflects real Town Hall and army gates',()=>{
  const model=new GameModel();
  for(let th=1;th<=MAX_TOWNHALL;th++){
    model.townhall!.level=th;
    const modes=guideBattleModes(model);
    expect(modes.map(m=>m.key)).toEqual(['campaign','guided','home','ladder']);
    expect(modes[0]).toMatchObject({badge:'No time limit',detail:expect.stringContaining('Trophies do not change')});
    expect(modes[1]).toMatchObject({badge:'No time limit',state:th<PRACTICE_TOWN_HALL?`Opens at Town Hall ${PRACTICE_TOWN_HALL}`:'Lessons available by Town Hall',detail:expect.stringContaining('supplied army')});
    expect(modes[2]).toMatchObject({badge:`${PREP_SECONDS}s scouting · ${BATTLE_SECONDS/60} min battle`,detail:expect.stringContaining('army and village are unchanged')});
    expect(modes[3]).toMatchObject({badge:modes[2].badge,detail:expect.stringContaining('not online multiplayer')});
    expect(modes[0].state).toBe(model.armyReady?'Prepared army ready':'Prepare an army first');
  }
});

test('guide content covers actual capacity, village actions, touch and key controls without obsolete fixed collection limit',()=>{
  expect(GUIDE_TOPICS.map(t=>t.key)).toEqual(['village','battle','controls','progress']);
  expect(GUIDE_VILLAGE.map(v=>v.detail).join(' ')).toContain('until its own capacity is full');
  expect(GUIDE_VILLAGE.map(v=>v.detail).join(' ')).not.toContain('8 hours');
  expect(GUIDE_TOUCH.find(r=>r[0].startsWith('Double-tap'))?.[1]).toContain('up to five');
  expect(GUIDE_KEYS.find(r=>r[0]==='M')?.[1]).toContain('Enter or Space');
  expect(GUIDE_KEYS.find(r=>r[0]==='B')?.[1]).toContain('Buildings list');
});
