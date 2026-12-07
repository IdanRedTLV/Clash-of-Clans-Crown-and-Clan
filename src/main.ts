import { armyFromLink } from './game/army-share';
import Phaser from 'phaser';
import './app.css';
import './game/import-retry';
import { GameModel } from './game/model';
import { VillageScene, prepareHomeArt } from './game/scene';
import { AudioManager } from './game/audio';
import { MUSIC_VOLUME } from './game/music';
import {
  loadSave,
  parseSaveFile,
  preserveDamagedSave,
  saveGame,
  SaveRecoveryError,
  MAX_SAVE_FILE_BYTES,
} from './game/save';
import { acquireVillage, SessionUnavailableError } from './game/session';
import { layoutFromLink } from './game/layout-share';
import { HUD } from './ui/hud';
import { developerToolsEnabled } from './dev/access';
import { configureDisplay, displaySize } from './game/display';
import { correctCappedClock } from './game/capped-clock';
import { recordBootResources, registerOfflineSupport } from './offline';
import { decodeLoadedImages } from './game/image-decode';
import { watchSystemMotion } from './ui/motion';
import { ScreenAwake } from './ui/screen-awake';
import { Haptics } from './ui/haptics';
import { onFirstAudioGesture } from './ui/first-audio-gesture';
import { visibleInterval } from './ui/visible-interval';
import { setStartupState, startupActions, startupReloadButton, sameRecoveryCopies, allRecoveryCopiesRequested } from './ui/startup-view';
import { downloadFile } from './ui/share-file';
import { initAnalytics } from './analytics/mixpanel';
recordBootResources();
decodeLoadedImages();
initAnalytics();
/** A 1×1 fully transparent PNG. */
const TRANSPARENT_PIXEL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADUlEQVQImWNgYGBgAAAABQABh6FO1AAAAABJRU5ErkJggg==';
async function boot() {
  const releaseSession = await acquireVillage();
  let cancelAudioGesture = () => {};
  try {
    let saved;
    try {
      saved = await loadSave();
    } catch (error) {
      releaseSession();
      throw error;
    }
    const model = new GameModel(saved);
    const audio = new AudioManager();
    audio.effectsVolume = model.state.settings.effectsVolume ?? 1;
    audio.musicVolume = model.state.settings.musicVolume ?? MUSIC_VOLUME;
    audio.enabled = model.state.settings.sound;
    // Vibration for the player's own raid: replays (the first-run Goblin raid among them) stay
    // still, and victory buzzes only when the raid earned a star.
    const haptics = new Haptics();
    audio.feedback = (cue) => {
      if (model.replay || model.state.settings.haptics === false) return;
      if (cue === 'deploy' || cue === 'destroy') haptics.pulse(cue);
      else if (cue === 'victory' && (model.battle?.stars ?? 0) > 0) haptics.pulse(cue);
    };
    watchSystemMotion(model);
    cancelAudioGesture = onFirstAudioGesture(() => {
      audio.unlock();
      if (model.state.settings.music) audio.music(true);
    });
    // Graphs kept out of the startup bundle, for the families this village already owns.
    await prepareHomeArt(model.buildings);
    const scene = new VillageScene(model, audio);
    const hud = new HUD(model, scene, audio);
    type SharedPreview = { kind: 'layout' | 'army'; code: string };
    const pendingPreview = (): SharedPreview | undefined => history.state?.pendingShare;
    const previewShare = ({ kind, code }: SharedPreview) => {
      if (kind === 'layout') hud.receiveLayout(code);
      else hud.receiveArmy(code);
    };
    const offerLink = (kind: SharedPreview['kind'], code: string) => {
      const url = new URL(location.href);
      url.searchParams.delete(kind);
      url.hash = '';
      const preview = { kind, code };
      // The current history entry survives reload in this tab and stays outside the save.
      history.replaceState(
        model.battle ? { pendingShare: preview } : null,
        '',
        url.pathname + url.search,
      );
      previewShare(preview);
    };
    const offerSharedLinks = () => {
      const layout = layoutFromLink(location.href);
      if (layout) offerLink('layout', layout);
      const army = armyFromLink(location.href);
      if (army) offerLink('army', army);
      return !!(layout || army);
    };
    hud.onSharedPreviewShown = (kind) => {
      if (pendingPreview()?.kind === kind) history.replaceState(null, '');
    };
    scene.onReveal = () => {
      // Keep the URL intact until the preview can be shown and focused. A terrain retry
      // reloads this address and must still have the original link.
      if (!offerSharedLinks()) {
        const pending = pendingPreview();
        if (pending) previewShare(pending);
      }
      window.addEventListener('hashchange', offerSharedLinks);
    };
    const game = new Phaser.Game({
      type: Phaser.WEBGL,
      parent: 'game',
      backgroundColor: '#45623d',
      antialias: true,
      roundPixels: false,
      powerPreference: 'high-performance',
      scale: {
        mode: Phaser.Scale.NONE,
        ...displaySize(window.innerWidth, window.innerHeight, 1),
      },
      callbacks: {
        postBoot: (game) => {
          correctCappedClock(game.loop);
          configureDisplay(game);
          // Phaser's autoMobileTextures drops mobile batching to 1 texture unit (~850 draw calls/frame).
          // Using up to 8 parallel texture units on mobile cuts draw calls by ~85% without hitting
          // 16-sampler register pressure on mobile GPUs.
          if (!game.device.os.desktop && game.renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer) {
            game.renderer.renderNodes.setMaxParallelTextureUnits(
              Math.min(8, game.renderer.maxTextures),
            );
          }
        },
      },
      // The artwork already carries smooth alpha edges. Multisampling the entire canvas adds
      // a large resolve/bandwidth cost, especially on mobile GPUs; retain linear texture filtering.
      render: { pixelArt: false, antialias: true, antialiasGL: false, autoMobileTextures: false },
      input: { activePointers: 3 },
      // A long press on a phone (streaming troops, holding a building) fires contextmenu;
      // the canvas has no menu of its own to offer.
      disableContextMenu: true,
      scene: [scene],
      // Phaser held every frame to ~16 ms for 120 frames after boot, focus or a return to the page
      // (panicMax), and below 5 FPS swapped each frame's time for an old one (min). On a device
      // drawing a few frames a second, battles and the practice countdown then crawled for most
      // of a minute. Real frame times now reach the scene up to a second (longer ones, such as the
      // first frame back from a hidden tab, still get a sane substitute), and the scene caps how
      // far one frame advances the game.
      fps: { target: 60, smoothStep: true, min: 1, panicMax: 0 },
      // Phaser's stock placeholder for a texture that has not loaded (lazy art still in
      // flight, a failed fetch) is an opaque black square; draw nothing instead.
      images: { missing: TRANSPARENT_PIXEL },
      loader: {
        // Hundreds of boot images: let the browser fetch and decode them as plain images
        // instead of XHR → Blob → object URL → Image, which copies every file twice on the
        // main thread. Phaser caps Android at 6 parallel requests (an HTTP/1.1 heuristic);
        // the host serves HTTP/2, so the boot queue should not drain six files at a time.
        imageLoadType: 'HTMLImageElement',
        maxParallelDownloads: 32,
      },
    });
    let ownsSession = true;
    let lastSavedRevision = -1;
    let lastSavedStructural = -1;
    let lastPersistAt = 0;
    /** Collector drift alone (no structural change) is written this often, not every 5 s. */
    const PASSIVE_SAVE_MS = 60_000;
    const savesInFlight = new Set<number>();
    let lastAttemptedRevision = -1;
    const persist = async (force = false) => {
      if (model.hasBuildingDrag) {
        // A live preview must never become a saved location.
        if (!force) return;
        model.endDrag(true);
      }
      const revision = model.revision;
      if (
        !scene.ready ||
        !ownsSession ||
        lastSavedRevision === revision ||
        savesInFlight.has(revision)
      )
        return;
      // A hidden tab can be discarded before a queued transaction finishes.
      // Forced saves must reach saveGame's synchronous backup immediately.
      if (!force && savesInFlight.size) return;
      // Battles mutate revision every step and collectors bump it every second:
      // persist at most every 5s so the full stringify stays off the hot path.
      // During an attack or replay only transient battle state changes, so timed
      // saves wait for the battle to settle (see the economy timer); a forced persist
      // (tab hidden, battle finished) skips both gates.
      const now = Date.now();
      if (!force && (model.battle || model.replay)) return;
      if (!force && now - lastPersistAt < 5000) return;
      // Only collector ticks since the last save: production is recomputed from lastTick on
      // load, so the full stringify and two storage writes wait for a real change or a minute.
      const structural = model.structuralRevision;
      if (!force && structural === lastSavedStructural && now - lastPersistAt < PASSIVE_SAVE_MS)
        return;
      // A failed write waits for the next window too, instead of retrying every second.
      lastPersistAt = now;
      lastAttemptedRevision = revision;
      savesInFlight.add(revision);
      try {
        // A raid in progress has spent its deployed troops but settles only on pagehide, which a
        // discarded hidden tab may never fire. Store the raid settled at its current score; if
        // the player returns, the raid continues and its real result is saved over it.
        const ok = await saveGame(model.battle ? model.settledState() : model.state);
        if (ownsSession && revision === lastAttemptedRevision) hud.setSaveState(ok);
        if (ok && revision > lastSavedRevision) {
          lastSavedRevision = revision;
          lastSavedStructural = structural;
        }
      } finally {
        savesInFlight.delete(revision);
      }
    };
    // 'none' | 'active' | 'finished': a finished raid's result and the return home
    // are written as soon as they happen rather than on the next timed save.
    const battlePhase = () =>
      !model.battle ? 'none' : model.battle.finished ? 'finished' : 'active';
    let lastBattlePhase = battlePhase();
    const screenAwake = new ScreenAwake();
    const stopEconomyTimer = visibleInterval(() => {
      if (!scene.ready) return;
      model.tick(Date.now());
      const phase = battlePhase();
      const settled = phase !== lastBattlePhase && phase !== 'active';
      lastBattlePhase = phase;
      void persist(settled);
      // A live raid or a playing replay (the first-run Goblin raid is one) keeps the
      // phone's screen on; the village and a finished raid's results do not.
      screenAwake.hold(
        model.replay ? !model.replay.paused && !model.replay.complete : phase === 'active',
      );
    }, 1000);
    window.addEventListener('pagehide', () => {
      cancelAudioGesture();
      audio.samples.stopAll();
      stopEconomyTimer();
      if (scene.ready) {
        model.endDrag(true);
        model.tick(Date.now());
        // A raid in progress has already spent its troops; settle it before the state is stored.
        model.suspendBattle();
        // saveGame writes its backup synchronously, superseding any pre-settlement write.
        void saveGame(model.state);
      }
      ownsSession = false;
      releaseSession();
    });
    window.addEventListener('pageshow', (event) => {
      // A restored document must reacquire ownership and reload the latest state.
      if (event.persisted) window.location.reload();
    });
    document.addEventListener('visibilitychange', () => {
      if (!ownsSession || !scene.ready) return;
      if (document.hidden) {
        audio.samples.stopAll();
        void persist(true);
        audio.music(false);
      } else {
        model.tick(Date.now());
        if (model.state.settings.music) audio.music(true);
      }
    });
    scene.onReady = () => {
      hud.showMapUpgrade();
      void saveGame(model.state);
      // After the boot preload, on idle: the worker install must not compete with it.
      if (!import.meta.env.DEV) registerOfflineSupport();
    };
    // Structured browser QA surface; no renderer internals in saved data.
    const debug = { model, scene, game, hud, audio };
    if (import.meta.env.DEV)
      Object.assign(window, {
        __game: debug,
        advanceTime: (ms: number) => {
          for (let t = 0; t < ms; t += 50) model.step(0.05);
          model.tick(model.clock + ms);
          model.changed();
        },
      });
    Object.assign(window, {
      render_game_to_text: () =>
        JSON.stringify({
          mode: model.battle ? 'battle' : 'village',
          resources: {
            gold: model.state.gold,
            elixir: model.state.elixir,
            dark: model.state.dark,
            gems: model.state.gems,
          },
          army: model.state.army,
          capacity: model.capacity,
          hero: model.state.king,
          selectedWalls: model.selectedWalls.map((b) => b.id),
          wallPreview: model.wallPreview,
          obstacles: model.battle
            ? []
            : model.obstacles.map((o) => ({
                id: o.id,
                type: o.kind,
                x: o.x,
                y: o.y,
                size: 2,
                removalSeconds:
                  o.removeEnd === undefined
                    ? null
                    : Math.max(0, (o.removeEnd - model.clock) / 1000),
              })),
          buildings: model.buildings
            .filter((b) => model.visibleBuilding(b))
            .map((b) => ({
              id: b.id,
              type: b.kind,
              ...(b.npc ? { npc: b.npc } : {}),
              x: b.x,
              y: b.y,
              hp: Math.round(b.hp),
              level: b.level,
              upgrading: !!b.upgradeEnd,
              ...(b.kind === 'skeletontrap' ? { skeletonMode: b.skeletonMode ?? 'ground' } : {}),
              ...(b.kind === 'inferno' ? { infernoMode: b.infernoMode ?? 'single' } : {}),
              ...(b.kind === 'xbow' ? { xbowMode: b.xbowMode ?? 'ground' } : {}),
            })),
          replay: model.replay,
          battle: model.battle
            ? {
                time: model.battle.elapsed,
                catalog: model.battle.catalog,
                scenery: model.battle.scenery,
                timeLimit: model.battle.practice ? 180 : null,
                scouting: !model.battle.started,
                availableLoot: model.battle.availableLoot,
                lootTaken: model.battle.lootTaken,
                loot: model.battle.loot,
                result: model.battle.result,
                destruction: model.battle.destruction,
                stars: model.battle.stars,
                remaining: model.battle.remaining,
                hero: model.battle.hero,
                heroes: model.battle.nativeHeroes,
                units: model.battle.units.filter((u) => u.hp > 0).length,
                troops: model.battle.units
                  .filter((u) => u.hp > 0)
                  .map((u) => ({
                    kind: u.kind,
                    hero: u.hero,
                    summoned: u.summoned,
                    x: u.x,
                    y: u.y,
                    hp: Math.round(u.hp),
                    target: u.target,
                    defenderTarget: u.defenderTarget,
                    ...(u.shrink ? { shrink: u.shrink } : {}),
                  })),
                shells: model.battle.shells,
                mortars: model.battle.mortars ?? {},
                legacyMortarFlight: !!model.battle.legacyMortarFlight,
                cannons: model.battle.cannons ?? {},
                legacyCannonFlight: !!model.battle.legacyCannonFlight,
                projectiles: model.battle.projectiles ?? [],
                xbows: model.battle.xbows ?? {},
                airSweepers: model.battle.airSweepers ?? {},
                sweepers: model.battle.sweepers ?? {},
                gusts: model.battle.gusts ?? [],
                seekingMines: Object.entries(model.battle.traps).flatMap(([id, state]) => {
                  const mine = model.battle!.buildings.find((b) => b.id === Number(id));
                  return mine?.kind === 'seekingairmine'
                    ? [{ sourceId: mine.id, level: mine.level, ...state }]
                    : [];
                }),
                shrinkTraps: Object.entries(model.battle.traps).flatMap(([id, state]) =>
                  state.shrink ? [{ sourceId: Number(id), ...state }] : [],
                ),
                defenders: (model.battle.defenders ?? [])
                  .filter((d) => d.hp > 0)
                  .map((d) => ({
                    id: d.id,
                    mode: d.mode,
                    x: d.x,
                    y: d.y,
                    hp: d.hp,
                    target: d.target,
                  })),
                deathBombs: Object.values(model.battle.deathBombs ?? {}).filter(
                  (b) => !b.resolved && !b.cancelled,
                ),
                finished: model.battle.finished,
              }
            : null,
          coordinates: '48×48 isometric grid; x toward lower-right, y toward lower-left',
        }),
    });
    if (developerToolsEnabled(import.meta.env.DEV, location.hostname, location.search)) {
      const { installDeveloperTools } = await import('./dev/panel');
      installDeveloperTools(model, scene);
    }
  } catch (error) {
    cancelAudioGesture();
    releaseSession();
    throw error;
  }
}
boot().catch((error) => {
  console.error(error);
  if (error instanceof SaveRecoveryError) {
    setStartupState('recovery', error.message);
    showSaveRecovery(error);
  } else {
    setStartupState(error instanceof SessionUnavailableError ? 'session-error' : 'startup-error',
      error instanceof SessionUnavailableError ? error.message : 'Your village could not start. Try again to reload the page.');
    startupActions()?.replaceChildren(startupReloadButton('retry-startup'));
  }
});

/** Each damaged store has a separate download and status. Never treat one as both. */
function showSaveRecovery(error: SaveRecoveryError) {
  const requested = new Set<string>();
  const actions = document.createElement('div');
  actions.className = 'save-recovery-actions';
  const list = document.createElement('div');
  list.className = 'recovery-copy-list';
  for (const copy of error.copies) {
    const card = document.createElement('section');
    card.className = 'recovery-copy';
    const detail = document.createElement('div');
    const heading = document.createElement('strong');
    heading.textContent = copy.source === 'primary' ? 'Primary browser save' : 'Local backup';
    const status = document.createElement('span');
    status.className = 'recovery-copy-status';
    status.setAttribute('role', 'status');
    status.textContent = 'Not downloaded';
    detail.append(heading, status);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'game-btn blue';
    button.textContent = `Download ${copy.source}`;
    button.onclick = () => {
      try {
        downloadFile(copy.text, `crown-and-clan-${copy.source}-recovery.json`);
        requested.add(copy.source);
        status.textContent = 'Download requested';
        card.dataset.recoveryDownloaded = 'true';
      } catch {
        status.textContent = 'Download could not start';
      }
    };
    card.append(detail, button);
    list.append(card);
  }
  const note = document.createElement('p');
  note.className = 'recovery-note';
  note.textContent = 'Choose a valid backup to restore it immediately. The game first tries to keep every damaged copy. Download all listed copies if your browser cannot keep them.';
  const commands = document.createElement('div');
  commands.className = 'recovery-command-row';
  commands.append(recoveryImport(error, requested, actions), startupReloadButton('retry-recovery'));
  actions.append(list,note,commands);
  startupActions()?.replaceChildren(actions);
}

/** Restore a valid backup under the same single-writer lock that protects normal startup. */
function recoveryImport(error: SaveRecoveryError, requested: Set<string>, actions: HTMLElement) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'application/json,.json';
  input.hidden = true;
  input.id = 'recovery-import-file';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'game-btn green';
  button.textContent = 'Import backup';
  button.onclick = () => input.click();
  let busy = false;
  const setBusy = (value: boolean) => {
    busy = value;
    actions.querySelectorAll('button').forEach(control => control.disabled = value);
    button.textContent = value ? 'Restoring…' : 'Import backup';
    if (value) button.setAttribute('aria-busy','true');
    else button.removeAttribute('aria-busy');
  };
  input.onchange = async () => {
    const file = input.files?.[0];
    input.value = '';
    if (!file || busy) return;
    setBusy(true);
    setStartupState('restoring','Checking your selected backup…');
    let release: (() => void) | undefined;
    let reloading = false;
    const say = (message: string) => setStartupState('recovery',message);
    try {
      const data = file.size <= MAX_SAVE_FILE_BYTES ? parseSaveFile(await file.text().catch(() => '')) : null;
      if (!data) {
        say(file.size > MAX_SAVE_FILE_BYTES ? 'That backup exceeds the 16 MB file limit.' : 'That backup is not a valid Crown & Clan village.');
        return;
      }
      release = await acquireVillage();
      setStartupState('restoring','Checking the damaged saved data before restoring…');
      let unchanged = false;
      try { await loadSave(); }
      catch (current) { unchanged = current instanceof SaveRecoveryError && sameRecoveryCopies(error.copies,current.copies); }
      if (!unchanged) { say('The saved data has changed since this screen opened. Try again to reopen your village safely.'); return; }
      if (!(await preserveDamagedSave(error.copies)) && !allRecoveryCopiesRequested(error.copies,requested)) {
        say('The damaged save could not be kept aside. Download every listed copy first, then import again.');
        return;
      }
      setStartupState('restoring','Saving your restored village…');
      if (!(await saveGame(data))) { say('The backup could not be saved in this browser. Check your storage and try again.'); return; }
      reloading = true;
      setStartupState('restoring','Village restored. Reloading…');
      window.location.reload();
    } catch {
      say('The backup could not be restored. Try again to reopen the recovery screen.');
    } finally {
      release?.();
      if (!reloading) setBusy(false);
    }
  };
  const wrapper = document.createElement('span');
  wrapper.append(button, input);
  return wrapper;
}
