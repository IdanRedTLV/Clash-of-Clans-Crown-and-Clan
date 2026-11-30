import { expect, test } from 'vitest';
import { GameModel } from '../src/game/model';
import { offlineSettingsView, settingsRows, settingsSaveStatus } from '../src/ui/settings-view';

const platform = { vibration: true, fullscreen: true, fullscreenActive: false };
test('all settings reflect actual saved values, OS motion and platform availability', () => {
  const m = new GameModel();
  const all = () => Object.values(settingsRows(m, platform)).flat();
  expect(all().map(r => r.key)).toEqual(['sound','music','hero-ability-auto','haptics','motion','battery','fullscreen']);
  expect(all().find(r => r.key === 'sound')).toMatchObject({on:true, volume:100});
  expect(all().find(r => r.key === 'music')).toMatchObject({on:false, volume:50});
  Object.assign(m.state.settings,{sound:false,music:true,effectsVolume:.31,musicVolume:.87,batterySaver:true,manualHeroAbilities:true,haptics:false});
  m.systemReducedMotion = true;
  expect(all().map(r => r.on)).toEqual([false,true,false,false,true,true,false]);
  expect(all().find(r => r.key==='sound')?.volume).toBe(31);
  expect(all().find(r => r.key==='music')?.volume).toBe(87);
  expect(all().find(r=>r.key==='motion')?.description).toContain('Your device requests reduced motion');
  m.toggleReducedMotion();
  expect(all().find(r=>r.key==='motion')).toMatchObject({on:false,description:expect.stringContaining('you chose full motion')});
  expect(settingsRows(m,{vibration:false,fullscreen:false,fullscreenActive:false}).gameplay.map(r=>r.key)).toEqual(['hero-ability-auto']);
  expect(settingsRows(m,{vibration:false,fullscreen:false,fullscreenActive:false}).display.map(r=>r.key)).toEqual(['motion','battery']);
  expect(settingsRows(m,{...platform,fullscreenPending:true,fullscreenActive:true}).display.at(-1)).toMatchObject({on:true,pending:true});
});
test('save and offline status are independent and never promise unverified storage',()=>{
  expect(settingsSaveStatus(false)).toMatchObject({state:'failed',title:'Saving unavailable',detail:expect.stringContaining('Export')});
  expect(settingsSaveStatus(true)).toMatchObject({state:'saved',detail:expect.stringContaining('last save succeeded')});
  expect(settingsSaveStatus(undefined).state).toBe('checking');
  expect(offlineSettingsView('unsupported')).toMatchObject({title:'Offline unavailable',retry:false});
  expect(offlineSettingsView('preparing')).toMatchObject({title:'Preparing offline play…',retry:false});
  expect(offlineSettingsView('ready')).toMatchObject({title:'Ready offline',detail:expect.stringContaining('unvisited campaign villages need a connection'),retry:false});
  expect(offlineSettingsView('partial')).toMatchObject({title:'Offline art incomplete',retry:true});
});
