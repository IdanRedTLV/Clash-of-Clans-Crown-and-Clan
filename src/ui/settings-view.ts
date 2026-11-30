import type { GameModel } from '../game/model';
import type { OfflineStatus } from '../offline';
import { MUSIC_VOLUME } from '../game/music';

export type SettingAction = 'sound' | 'music' | 'motion' | 'battery' | 'hero-ability-auto' | 'haptics' | 'fullscreen';
export interface SettingRow {
  key: SettingAction;
  title: string;
  description: string;
  on: boolean;
  volume?: number;
  pending?: boolean;
}
export interface SettingPlatform { vibration: boolean; fullscreen: boolean; fullscreenActive: boolean; fullscreenPending?: boolean }

export function settingsRows(model: GameModel, platform: SettingPlatform) {
  const s = model.state.settings;
  const percent = (value: number) => Math.round(value * 100);
  const audio: SettingRow[] = [
    { key: 'sound', title: 'Sound effects', description: 'Interface, village and battle sounds.', on: s.sound, volume: percent(s.effectsVolume ?? 1) },
    { key: 'music', title: 'Music', description: 'Village and battle music.', on: s.music, volume: percent(s.musicVolume ?? MUSIC_VOLUME) },
  ];
  const gameplay: SettingRow[] = [
    { key: 'hero-ability-auto', title: 'Automatic Hero abilities', description: 'Use an unspent Hero ability when the Hero takes lethal damage. Off means manual activation only.', on: !s.manualHeroAbilities },
    ...(platform.vibration ? [{ key: 'haptics' as const, title: 'Vibration', description: 'Light feedback on deployments, destroyed buildings and stars.', on: s.haptics !== false }] : []),
  ];
  const display: SettingRow[] = [
    { key: 'motion', title: 'Reduced motion', description: `Reduce camera shake and decorative movement.${model.systemReducedMotion ? s.fullMotion && !s.reducedMotion ? ' Your device requests reduced motion; you chose full motion.' : ' Your device requests reduced motion.' : ''}`, on: model.reducedMotion },
    { key: 'battery', title: 'Battery saver', description: 'Limits gameplay to 30 frames per second and up to 2× display resolution.', on: !!s.batterySaver },
    ...(platform.fullscreen ? [{ key: 'fullscreen' as const, title: 'Full screen', description: 'Hide browser bars while playing. Use this switch or your browser’s back gesture or Esc to leave. Resets on reload.', on: platform.fullscreenActive, pending: platform.fullscreenPending }] : []),
  ];
  return { audio, gameplay, display };
}

export function settingsSaveStatus(ok: boolean | undefined) {
  return ok === false
    ? { state: 'failed', title: 'Saving unavailable', detail: 'This browser could not save your progress. Export your village now to keep a copy.' }
    : ok === true
      ? { state: 'saved', title: 'Automatic saving', detail: 'The last save succeeded in this browser. Export a backup to keep progress or move to another device.' }
      : { state: 'checking', title: 'Automatic saving', detail: 'The game saves progress in this browser. Export a backup to keep progress or move to another device.' };
}

export function offlineSettingsView(status: OfflineStatus) {
  if (status === 'unsupported') return { state: status, title: 'Offline unavailable', detail: 'Offline play is not available in this browser session.', retry: false };
  if (status === 'preparing') return { state: status, title: 'Preparing offline play…', detail: 'The game is storing the art loaded in this session.', retry: false };
  const scope = 'Your village and art you have already seen are saved; unvisited campaign villages need a connection.';
  if (status === 'ready') return { state: status, title: 'Ready offline', detail: scope, retry: false };
  return { state: status, title: 'Offline art incomplete', detail: `Some art could not be saved. ${scope}`, retry: true };
}
