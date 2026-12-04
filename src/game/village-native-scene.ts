import type Phaser from 'phaser';
import { BUILDINGS, type BuildingKind, sourceKind } from './data';
import type { Building, Battle } from './model';
import { NativeSceneView, quantizedDensity } from './native-scene-view';
import { nativeMeshTexture } from './native-mesh-scene';
import {
  markSharedPoses,
  nativeScenePoses,
  nativeScenePosesShared,
  nativeResourceFrames,
  type NativeMeshGraph,
  type NativeScenePose,
  type NativeMatrix,
} from './native-mesh';
import { nativeSharedFrame } from './native-loop-period';
import { hasNativeDefenseBody, nativeDefenseBody } from './native-defense-poses';
import { nativeClipDuration } from './native-effects';
import { nativeTrapValues } from './native-traps';
import { nativeExportBounds, type NativeGeometryExtent } from './native-geometry-bounds';
import { cameraShakePadding } from './camera-shake-layer';
import { DecodedImageCache } from './decoded-image-cache';
import { goblinMap, NATIVE_CAMPAIGN } from './native-campaign';
import { campaignStorageFill } from './campaign-storage-fill';
import { runtimeBudget } from './runtime-budget';
import progressionSource from '../../reference/full-client/progression.json' with { type: 'json' };
const progression = progressionSource as unknown as {
  buildings: Record<string, (typeof progressionSource.buildings)['townhall']>;
};
import index from '../../reference/full-client/village-art.json' with { type: 'json' };

interface Reference {
  scene: string;
  export: string;
}
interface Pack {
  levels: { level: number; refs: Record<string, Reference> }[];
  scenes: Record<string, NativeMeshGraph>;
}
type Point = { x: number; y: number };
const packs = index.buildings as unknown as Record<
  string,
  { path: string; variants?: Record<string, { path: string }> }
>;
export const hasVillageNativeArt = (kind: string) => Object.hasOwn(packs, sourceKind(kind));
/** Pack key of one building family, or of one of its per-level battle-mode variant packs. */
const packKey = (kind: string, variant?: string) =>
  variant ? `${sourceKind(kind)}/${variant}` : sourceKind(kind);
const packPath = (kind: string, variant?: string) =>
  variant ? packs[sourceKind(kind)]?.variants?.[variant]?.path : packs[sourceKind(kind)]?.path;

/** In-flight and finished pack downloads by pack key, shared by every presentation. */
const fetched = new Map<string, Promise<Pack>>();
function fetchPack(key: string, path: string) {
  let pending = fetched.get(key);
  if (pending) return pending;
  pending = (async () => {
    const response = await fetch('/' + path);
    if (!response.ok) throw Error(`HTTP ${response.status}`);
    return (await response.json()) as Pack;
  })();
  // A failed download is retried by the next request instead of failing for good.
  pending.catch(() => fetched.delete(key));
  fetched.set(key, pending);
  return pending;
}
/** Recent decoded pages; active Phaser textures independently retain their own images. */
const decoded = new DecodedImageCache<HTMLImageElement>(runtimeBudget.decodedImageBytes);
/**
 * The textures one level of a pack draws, decoded and ready to upload. A paged pack (see
 * scripts/native-pages.mjs) tags each page with the levels that draw it, so a village fetches
 * only its own levels' art; every texture of an unpaged pack serves every level.
 */
function fetchLevel(key: string, pack: Pack, level: number) {
  const images = new Map<string, HTMLImageElement>();
  return Promise.all(
    Object.entries(pack.scenes).flatMap(([name, graph]) =>
      Object.entries(graph.textures)
        .filter(([, texture]) => !texture.levels || texture.levels.includes(level))
        .map(async ([id, texture]) => {
          const textureKey = nativeMeshTexture(`village:${key}:${name}`, id);
          const image = decoded.get(textureKey, async () => {
            const element = new Image();
            element.src = '/' + texture.path;
            await element.decode();
            return element;
          });
          images.set(textureKey, await image);
        }),
    ),
  ).then(() => images);
}
/**
 * Starts downloading the packs and level pages these buildings draw without waiting for a scene,
 * so a boot can fetch the home village's art alongside the Phaser preload rather than after it.
 */
export function prefetchVillageArt(buildings: Iterable<Pick<Building, 'kind' | 'level'>>) {
  const levels = new Map<string, Set<number>>();
  for (const b of buildings) {
    if (!hasVillageNativeArt(b.kind)) continue;
    if (!levels.has(b.kind)) levels.set(b.kind, new Set());
    levels.get(b.kind)!.add(b.level);
  }
  const started: Promise<unknown>[] = [];
  for (const [kind, wanted] of levels) {
    const path = packPath(kind);
    if (!path) continue;
    const key = packKey(kind);
    started.push(
      fetchPack(key, path)
        .then((pack) => Promise.all([...wanted].map((level) => fetchLevel(key, pack, level))))
        .catch(() => undefined),
    );
  }
  return Promise.all(started).then(() => undefined);
}

/** The pack row for a level (first match, as `find` returned), through a per-pack map. */
const levelRows = new WeakMap<Pack, Map<number, Pack['levels'][number]>>();
function levelRow(pack: Pack, level: number) {
  let rows = levelRows.get(pack);
  if (!rows) {
    rows = new Map();
    for (const row of pack.levels) if (!rows.has(row.level)) rows.set(row.level, row);
    levelRows.set(pack, rows);
  }
  return rows.get(level);
}

const levelExtents = new WeakMap<object, NativeGeometryExtent>();
/** Every field may become active; include all states before skipping pose sampling. */
function levelExtent(pack: Pack, level: Pack['levels'][number]): NativeGeometryExtent {
  if (levelExtents.has(level)) return levelExtents.get(level);
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  for (const ref of Object.values(level.refs)) {
    const graph = pack.scenes[ref.scene];
    const bounds = graph ? nativeExportBounds(graph, ref.export) : undefined;
    if (bounds === undefined) {
      levelExtents.set(level, undefined);
      return undefined;
    }
    if (bounds === false) continue;
    left = Math.min(left, bounds[0]);
    top = Math.min(top, bounds[1]);
    right = Math.max(right, bounds[2]);
    bottom = Math.max(bottom, bounds[3]);
  }
  const result: NativeGeometryExtent = left === Infinity ? false : [left, top, right, bottom];
  levelExtents.set(level, result);
  return result;
}
/**
 * Whether every field of a level row resolves to a static, resource-free export in this pack:
 * such a building's poses depend on nothing but its level and the field set. Cached per row
 * and field set (the field sets are the shared constants below).
 */
const stillRows = new WeakMap<object, Map<readonly string[], boolean>>();
function stillFields(pack: Pack, level: Pack['levels'][number], fields: readonly string[]) {
  let byFields = stillRows.get(level);
  if (!byFields) stillRows.set(level, (byFields = new Map()));
  let still = byFields.get(fields);
  if (still === undefined) {
    still = true;
    for (const field of fields) {
      const ref = level.refs[field];
      if (!ref) continue;
      const graph = pack.scenes[ref.scene];
      if (
        !graph ||
        !nativeStaticExport(graph, ref.export) ||
        nativeResourceFrames(graph, ref.export)
      ) {
        still = false;
        break;
      }
    }
    byFields.set(fields, still);
  }
  return still;
}
/**
 * True when every clip reachable from the export has a single frame: its pose is then the same
 * at every clock (controls still apply and are part of the render signature).
 */
const staticExports = new WeakMap<NativeMeshGraph, Map<string, boolean>>();
export function nativeStaticExport(graph: NativeMeshGraph, name: string) {
  let cache = staticExports.get(graph);
  if (!cache) staticExports.set(graph, (cache = new Map()));
  let result = cache.get(name);
  if (result === undefined) {
    result = true;
    const root = graph.exports[name];
    const seen = new Set<number>();
    const stack = root === undefined ? [] : [root];
    while (stack.length && result) {
      const id = stack.pop()!;
      if (seen.has(id)) continue;
      seen.add(id);
      const clip = graph.clips[id];
      if (!clip) continue;
      if (clip.timeline.length > 1) result = false;
      for (const child of clip.children) stack.push(child);
    }
    cache.set(name, result);
  }
  return result;
}

const graphIds = new WeakMap<NativeMeshGraph, number>();
let nextGraphId = 1;
const graphId = (graph: NativeMeshGraph) => {
  let id = graphIds.get(graph);
  if (id === undefined) graphIds.set(graph, (id = nextGraphId++));
  return id;
};

interface RefMeta {
  gId: number;
  clipId: number | undefined;
  fps: number;
  isStatic: boolean;
  resource: number;
}
const refMetas = new WeakMap<Reference, RefMeta>();
function getRefMeta(ref: Reference, graph: NativeMeshGraph): RefMeta {
  let meta = refMetas.get(ref);
  if (meta) return meta;
  const clipId = graph.exports[ref.export];
  const fps = clipId !== undefined ? (graph.clips[clipId]?.fps ?? 1) : 1;
  meta = {
    gId: graphId(graph),
    clipId,
    fps,
    isStatic: nativeStaticExport(graph, ref.export),
    resource: nativeResourceFrames(graph, ref.export),
  };
  refMetas.set(ref, meta);
  return meta;
}

const VILLAGE_ROOTS: Record<number, NativeMatrix> = Object.create(null);
function villageRoot(size: number): NativeMatrix {
  let root = VILLAGE_ROOTS[size];
  if (!root) VILLAGE_ROOTS[size] = root = [1.2, 0, 0, 0, 1.2, -32 * size];
  return root;
}

interface ViewEntry {
  view: NativeSceneView;
  /** Group pose signature from the last render (also inspected by tests); numeric inputs live beside it to avoid per-frame string formatting. */
  signature?: string;
  x?: number;
  y?: number;
  depth?: number;
  alpha?: number;
  density?: number;
  /** Object list tagged with the building id (first and last object, and count). */
  tagged?: { first: unknown; last: unknown; count: number };
}

interface ScratchPart {
  graph: NativeMeshGraph;
  name: string;
  clock: number;
  controls: Readonly<Record<string, number | false>>;
}
interface ScratchGroup {
  prefix: string;
  parts: ScratchPart[];
  signature: string;
}
const EMPTY_CONTROLS: Readonly<Record<string, number | false>> = Object.freeze({});

/** Source timelines are fetched only for families actually visible in the village or battle. */
export class VillageNativePresentation {
  private packs = new Map<string, Pack>();
  private pending = new Set<string>();
  /** Failed graph downloads back off from five seconds to five minutes. */
  private failed = new Map<string, { attempts: number; retryAt: number }>();
  /** Levels whose textures are uploaded, by pack key, and level loads in flight. */
  private levelsReady = new Map<string, Set<number>>();
  private pendingLevels = new Map<string, object>();
  /** A level whose pages failed waits this long (performance.now ms) before asking again. */
  private levelRetryAt = new Map<string, number>();
  /** Missing art used by the last render; offscreen failures must not wake cached frames. */
  private wantedPacks = new Set<string>();
  private wantedLevels = new Set<string>();
  private revision = 0;
  /** Art completion or a due retry invalidates an otherwise unchanged scouting/replay frame. */
  get artRevision() {
    const now = performance.now();
    let due: number | undefined;
    for (const key of this.wantedPacks) {
      const at = this.failed.get(key)?.retryAt;
      if (at !== undefined && at <= now && !this.pending.has(key))
        due = Math.min(due ?? Infinity, at);
    }
    for (const job of this.wantedLevels) {
      const at = this.levelRetryAt.get(job);
      if (at !== undefined && at <= now && !this.pendingLevels.has(job))
        due = Math.min(due ?? Infinity, at);
    }
    return `${this.revision}:${due ?? ''}`;
  }
  /** Scene views per building id, then per pack scene. */
  private views = new Map<number, Map<string, ViewEntry>>();
  /**
   * Inputs of the last render of a still building (every field export static, no trap, no
   * defense body, no resource fill): while they hold, nothing in its views can change, so the
   * per-field signature strings are not even built. Walls are most of a large layout.
   */
  private still = new Map<
    number,
    {
      fields: readonly string[];
      kind: BuildingKind;
      level: number;
      density: number;
      x: number;
      y: number;
      constructing: boolean;
    }
  >();
  /** Buildings whose views are currently hidden by the viewport cull. */
  private hidden = new Set<number>();
  private aims = new Map<number, Point>();
  private alive = true;
  private online = () => {
    for (const failure of this.failed.values()) failure.retryAt = 0;
    for (const job of this.levelRetryAt.keys()) this.levelRetryAt.set(job, 0);
  };
  private placement?: { building: Building; valid: boolean };
  private seen = new Set<number>();
  private used = new Set<string>();
  private point: Point = { x: 0, y: 0 };
  private scratchGroups = new Map<string, ScratchGroup>();
  private scratchGroupPool: ScratchGroup[] = [];
  /** Identical building samples share poses only for this pass; never retain a timeline cache. */
  private frameSamples = new Map<string, readonly NativeScenePose[]>();
  preview(building?: Building, valid = true) {
    this.placement =
      building && hasVillageNativeArt(building.kind)
        ? { building: { ...building, id: -1 }, valid }
        : undefined;
    return (
      !!building &&
      this.packs.has(packKey(building.kind)) &&
      this.ready(packKey(building.kind), building.level)
    );
  }
  private ready(key: string, level: number) {
    return !!this.levelsReady.get(key)?.has(level);
  }
  constructor(
    private scene: Phaser.Scene,
    private notify: (message: string) => void,
    private storageFill: (resource: 'gold' | 'elixir') => number,
  ) {
    if (typeof window !== 'undefined') window.addEventListener('online', this.online);
    // Skipped renders never repaint isolated group buffers: context loss must force them.
    (
      scene.game?.renderer as { on?: (event: string, fn: () => void, context?: unknown) => void }
    )?.on?.('losewebgl', this.invalidate, this);
  }
  private invalidate() {
    this.revision++;
    for (const entries of this.views.values())
      for (const entry of entries.values()) entry.signature = undefined;
  }
  private async load(kind: BuildingKind | string, variant?: string) {
    const key = packKey(kind, variant);
    this.wantedPacks.add(key);
    const path = packPath(kind, variant);
    if (!this.alive || !path || this.pending.has(key) || this.packs.has(key)) return;
    const failure = this.failed.get(key);
    if (failure && performance.now() < failure.retryAt) return;
    this.pending.add(key);
    try {
      const pack = await fetchPack(key, path);
      if (this.alive) {
        this.packs.set(key, pack);
        this.failed.delete(key);
        this.revision++;
      }
    } catch (error) {
      if (!this.alive) return;
      const attempts = (failure?.attempts ?? 0) + 1;
      this.failed.set(key, {
        attempts,
        retryAt: performance.now() + Math.min(300_000, 5000 * 2 ** (attempts - 1)),
      });
      if (!variant && !failure)
        this.notify(
          `Could not load ${BUILDINGS[kind as BuildingKind]?.name ?? kind} animation. It will retry automatically.`,
        );
      console.error('Native village artwork', key, error);
    } finally {
      this.pending.delete(key);
    }
  }
  /** Upload the pages one level of a loaded pack draws. */
  private async loadLevel(kind: BuildingKind | string, variant: string | undefined, level: number) {
    const key = packKey(kind, variant);
    const pack = this.packs.get(key);
    const job = `${key}#${level}`;
    this.wantedLevels.add(job);
    if (!this.alive || !pack || this.pendingLevels.has(job) || this.ready(key, level)) return;
    if ((this.levelRetryAt.get(job) ?? 0) > performance.now()) return;
    const request = {};
    this.pendingLevels.set(job, request);
    try {
      const images = await fetchLevel(key, pack, level);
      if (!this.alive || this.pendingLevels.get(job) !== request) return;
      for (const [textureKey, image] of images)
        if (!this.scene.textures.exists(textureKey))
          this.scene.textures.addImage(textureKey, image);
      if (!this.levelsReady.has(key)) this.levelsReady.set(key, new Set());
      this.levelsReady.get(key)!.add(level);
      this.levelRetryAt.delete(job);
      this.revision++;
    } catch (error) {
      // A frame drawing this level asks again after a pause; the fallback sprite covers.
      if (this.alive && this.pendingLevels.get(job) === request) {
        this.levelRetryAt.set(job, performance.now() + 5000);
        console.error('Native village artwork', job, error);
      }
    } finally {
      if (this.pendingLevels.get(job) === request) this.pendingLevels.delete(job);
    }
  }
  private drop(id: number) {
    const entries = this.views.get(id);
    if (!entries) return;
    for (const entry of entries.values()) entry.view.destroy();
    this.views.delete(id);
    this.hidden.delete(id);
    this.still.delete(id);
  }
  clear() {
    for (const id of [...this.views.keys()]) this.drop(id);
    this.frameSamples.clear();
    this.aims.clear();
    this.wantedPacks.clear();
    this.wantedLevels.clear();
  }
  /**
   * Keep GPU pages for home and the current village when changing modes. Recent decoded images
   * stay warm within the cache budget; obsolete uploads (including pending ones) are released.
   * Clear the old views first so no mesh references a removed texture.
   */
  releaseExcept(buildings: Iterable<Pick<Building, 'kind' | 'level'>>) {
    this.clear();
    const wanted = new Map<string, Set<number>>();
    for (const b of buildings) {
      if (!hasVillageNativeArt(b.kind)) continue;
      const key = packKey(b.kind);
      if (!wanted.has(key)) wanted.set(key, new Set());
      wanted.get(key)!.add(b.level);
    }
    // Mode variants can map a building level to the pack's first row. Retain their pages
    // while the family is present; base packs can keep exactly the levels the villages own.
    const levelsFor = (key: string) => wanted.get(key.split('/')[0]);
    const keepLevel = (key: string, level: number) => {
      const levels = levelsFor(key);
      return !!levels && (key.includes('/') || levels.has(level));
    };
    for (const job of this.pendingLevels.keys()) {
      const split = job.lastIndexOf('#');
      if (!keepLevel(job.slice(0, split), Number(job.slice(split + 1))))
        this.pendingLevels.delete(job);
    }
    for (const [key, ready] of this.levelsReady) {
      for (const level of ready) if (!keepLevel(key, level)) ready.delete(level);
      if (!ready.size) this.levelsReady.delete(key);
    }
    for (const [key, pack] of this.packs) {
      const levels = levelsFor(key);
      for (const [name, graph] of Object.entries(pack.scenes))
        for (const [id, texture] of Object.entries(graph.textures)) {
          if (
            levels &&
            (key.includes('/') || !texture.levels || texture.levels.some((l) => levels.has(l)))
          )
            continue;
          const textureKey = nativeMeshTexture(`village:${key}:${name}`, id);
          if (this.scene.textures.exists(textureKey)) {
            this.scene.textures.remove(textureKey);
            this.revision++;
          }
        }
    }
  }
  private resolveSource(
    kind: BuildingKind,
    bLevel: number,
    pack: Pack,
    level: Pack['levels'][number],
    sk: string,
    field: string,
    variant?: string,
  ) {
    if (!variant) {
      const ref = level.refs[field];
      const graph = ref ? pack.scenes[ref.scene] : undefined;
      return ref && graph ? { ref, graph, variant: undefined } : undefined;
    }
    const vKey = `${sk}/${variant}`;
    const from = this.packs.get(vKey);
    if (!from) {
      void this.load(kind, variant);
      return undefined;
    }
    const row = levelRow(from, bLevel) ?? from.levels[0];
    if (row && !this.ready(vKey, row.level)) {
      void this.loadLevel(kind, variant, row.level);
      return undefined;
    }
    const ref = row?.refs[field];
    const graph = ref ? from.scenes[ref.scene] : undefined;
    return ref && graph ? { ref, graph, variant } : undefined;
  }
  destroy() {
    this.alive = false;
    if (typeof window !== 'undefined') window.removeEventListener('online', this.online);
    (
      this.scene.game?.renderer as {
        off?: (event: string, fn: () => void, context?: unknown) => void;
      }
    )?.off?.('losewebgl', this.invalidate, this);
    this.releaseExcept([]);
  }
  render(
    buildings: Building[],
    battle: Battle | null | undefined,
    seconds: number,
    iso: (x: number, y: number) => { x: number; y: number },
    sprites: Map<number, Phaser.GameObjects.Image>,
    projectInto?: (out: Point, x: number, y: number) => void,
    homeBusy = 0,
  ) {
    const goblinBattle =
      battle?.catalog === 'goblin-v1' && !battle.practice && !battle.ladder &&
      goblinMap(NATIVE_CAMPAIGN[battle.index])
        ? battle
        : null;
    this.wantedPacks.clear();
    this.wantedLevels.clear();
    const seen = this.seen;
    seen.clear();
    const cam = (
      this.scene as unknown as {
        cameras?: {
          main?: Phaser.Cameras.Scene2D.Camera & { rotation?: number };
        };
      }
    ).cameras?.main;
    const camView = cam?.worldView;
    // Group buffers follow the physical zoom (NativeSceneView's density): part of the signature.
    const density = quantizedDensity(Math.max(1, cam?.zoomX ?? 1, cam?.zoomY ?? 1));
    const cx = camView?.centerX ?? 0;
    const cy = camView?.centerY ?? 0;
    const hw = (camView?.width ?? 0) / 2;
    const hh = (camView?.height ?? 0) / 2;
    const settled =
      cam &&
      camView &&
      cam.rotation === 0 &&
      !cam.shakeEffect?.isRunning &&
      Math.abs(cam.scrollX + cam.width / 2 - cx) < 1e-6 &&
      Math.abs(cam.scrollY + cam.height / 2 - cy) < 1e-6 &&
      Math.abs(cam.width / cam.zoomX - camView.width) < 1e-6 &&
      Math.abs(cam.height / cam.zoomY - camView.height) < 1e-6;
    const padding = settled
      ? Math.max(1, 2 / Math.min(Math.abs(cam.zoomX), Math.abs(cam.zoomY))) +
        cameraShakePadding(cam)
      : 0;
    const count = buildings.length + (this.placement ? 1 : 0);
    // Home saves track reservations, not the identity of the worker. Use completed
    // huts in village order, before viewport culling, so panning cannot move a sign.
    let remainingBusyHuts = homeBusy;
    const groups = this.scratchGroups;
    const groupPool = this.scratchGroupPool;
    for (let i = 0; i < count; i++) {
      const b = i < buildings.length ? buildings[i] : this.placement!.building;
      if (b.npc) continue;
      const sk = sourceKind(b.kind);
      const packMeta = packs[sk];
      if (!packMeta) continue;
      const homeHut = !battle && b.kind === 'builder';
      const builderOut = homeHut && b.id !== -1 && !b.constructing && remainingBusyHuts > 0;
      if (builderOut) remainingBusyHuts--;
      const size = BUILDINGS[b.kind].size;
      const pack = this.packs.get(sk);
      const level = pack ? levelRow(pack, b.level) : undefined;
      // Viewport cull before pose sampling; retain hidden views so scrolling
      // back never reallocates their RenderTextures.
      let earlyPoint: Point;
      if (projectInto) {
        earlyPoint = this.point;
        projectInto(earlyPoint, b.x + size / 2, b.y + size / 2);
      } else earlyPoint = iso(b.x + size / 2, b.y + size / 2);
      if (camView && b.id !== -1) {
        // Mode variants may supply another graph. Keep the existing broad margin until
        // their complete geometry is known; ordinary packs include every field/state.
        const bounds =
          settled && pack && level && !packMeta.variants ? levelExtent(pack, level) : undefined;
        const margin = 450;
        const outside = bounds
          ? earlyPoint.x + bounds[2] * 1.2 < cx - hw - padding ||
            earlyPoint.x + bounds[0] * 1.2 > cx + hw + padding ||
            earlyPoint.y + bounds[3] * 1.2 - 32 * size < cy - hh - padding ||
            earlyPoint.y + bounds[1] * 1.2 - 32 * size > cy + hh + padding
          : Math.abs(earlyPoint.x - cx) > hw + margin || Math.abs(earlyPoint.y - cy) > hh + margin;
        if (outside) {
          const entries = this.views.get(b.id);
          if (entries) {
            seen.add(b.id);
            if (!this.hidden.has(b.id)) {
              this.hidden.add(b.id);
              this.still.delete(b.id);
              for (const entry of entries.values()) {
                for (const object of entry.view.objects) object.setVisible(false);
                // Reshow through a full render.
                entry.signature = undefined;
              }
            }
            // The native views stand in for this building; its fallback stays hidden off screen.
            const fallback = sprites.get(b.id);
            if (fallback?.visible) fallback.setVisible(false);
          }
          continue;
        }
      }
      if (!pack) {
        void this.load(b.kind);
        continue;
      }
      if (!level) continue;
      if (!this.ready(sk, b.level)) {
        void this.loadLevel(b.kind, undefined, b.level);
        continue;
      }
      const trap = battle?.traps[b.id];
      // A resolved Tornado Trap keeps playing its triggered swirl for the spell's own duration.
      const spinning =
        b.kind === 'tornadotrap' &&
        trap &&
        seconds - trap.activatedAt < nativeTrapValues(b.kind, b.level).duration;
      // Spring damage/ejection resolves at activation. The pinned triggered body
      // still has a finite clip to play before switching to the spent export.
      const spring = b.kind === 'springtrap' && level.refs.ExportNameTriggered;
      const springAge = (battle?.elapsed ?? 0) - (trap?.activatedAt ?? 0);
      const springing =
        trap &&
        spring &&
        springAge >= 0 &&
        springAge < nativeClipDuration(pack.scenes[spring.scene], spring.export);
      const fields =
        b.hp <= 0
          ? DAMAGED
          : trap?.resolved && !spinning && !springing
            ? BROKEN
            : trap
              ? TRIGGERED
              : b.constructing
                ? CONSTRUCTION
                : b.upgradeEnd
                  ? UPGRADING
                  : IDLE;
      const isDefenseBody = !b.constructing && b.hp > 0 && !trap && hasNativeDefenseBody(b.kind);
      if (
        b.id !== -1 &&
        !trap &&
        !isDefenseBody &&
        stillFields(pack, level, fields)
      ) {
        const last = this.still.get(b.id);
        if (
          last &&
          last.fields === fields &&
          last.kind === b.kind &&
          last.level === b.level &&
          last.density === density &&
          last.x === earlyPoint.x &&
          last.y === earlyPoint.y &&
          last.constructing === !!b.constructing &&
          this.views.has(b.id)
        ) {
          seen.add(b.id);
          const fallback = sprites.get(b.id);
          if (fallback?.visible) fallback.setVisible(false);
          continue;
        }
        this.still.set(b.id, {
          fields,
          kind: b.kind,
          level: b.level,
          density,
          x: earlyPoint.x,
          y: earlyPoint.y,
          constructing: !!b.constructing,
        });
      }
      // Battle bodies (turret aim, attack, activation and mode) of the Town Hall 11-18 defenses.
      const body = isDefenseBody
        ? nativeDefenseBody(
            b,
            battle ?? null,
            seconds,
            (field, variant) => {
              const found = this.resolveSource(b.kind, b.level, pack, level, sk, field, variant);
              return found ? { graph: found.graph, export: found.ref.export } : undefined;
            },
            { actionFrame: (level as { action?: number }).action, lastAim: this.aims.get(b.id) },
          )
        : undefined;
      if (body?.aim && b.id !== -1) this.aims.set(b.id, body.aim);
      const tintedPreview = b.id === -1 && !this.placement?.valid;
      // Resolve fields to scene groups and their render signatures before sampling any pose.
      for (const group of groups.values()) {
        group.parts.length = 0;
        group.signature = '';
        groupPool.push(group);
      }
      groups.clear();
      for (let fi = 0; fi < fields.length; fi++) {
        const field = fields[fi];
        let ref: Reference | undefined;
        let graph: NativeMeshGraph | undefined;
        let variant: string | undefined;
        if (field === 'ExportName' && body?.field) {
          const selected = this.resolveSource(
            b.kind,
            b.level,
            pack,
            level,
            sk,
            body.field,
            body.variant,
          );
          if (!selected) continue;
          ref = selected.ref;
          graph = selected.graph;
          variant = selected.variant;
        } else {
          ref = level.refs[field];
          graph = ref ? pack.scenes[ref.scene] : undefined;
          if (!ref || !graph) continue;
        }
        const meta = getRefMeta(ref, graph);
        const clock =
          field === 'ExportNameBase' ||
          field === 'ExportNameDamaged' ||
          field === 'ExportNameBroken' ||
          (field === 'ExportName' && builderOut)
            ? 0
            : field === 'ExportName' && body?.clock !== undefined
              ? body.clock
              : trap
                ? Math.max(0, seconds - trap.activatedAt)
                : seconds;
        const resource = meta.resource;
        const needControls =
          (field === 'ExportName' && (!!body || homeHut)) || !!resource;
        let controls: Readonly<Record<string, number | false>> = EMPTY_CONTROLS;
        if (needControls) {
          const mutable: Record<string, number | false> =
            field === 'ExportName' && body ? { ...body.controls } : {};
          if (field === 'ExportName' && homeHut) mutable.builder_out = builderOut ? 0 : false;
          if (resource) {
            const storage =
              b.kind === 'goldstorage' ? 'gold' : b.kind === 'elixirstorage' ? 'elixir' : null;
            const fraction = storage
              ? goblinBattle
                ? campaignStorageFill(b, goblinBattle, storage)
                : this.storageFill(storage)
              : b.stored /
                Math.max(
                  1,
                  progression.buildings[b.kind].levels[b.level - 1]?.productionCapacity ?? 1,
                );
            mutable.resource = Math.round(Math.max(0, Math.min(1, fraction)) * (resource - 1));
          }
          controls = mutable;
        }
        const pk = variant ? `${sk}/${variant}` : sk;
        const key = `${pk}:${ref.scene}`;
        let group = groups.get(key);
        if (!group) {
          group = groupPool.pop() ?? { prefix: '', parts: [], signature: '' };
          group.prefix = `village:${key}`;
          groups.set(key, group);
        }
        group.parts.push({ graph, name: ref.export, clock, controls });
        // Poses depend only on the looped shared clip frame (see sharedPoses) and controls;
        // single-frame exports look the same at every clock.
        const rawFrame = meta.isStatic
          ? 0
          : Math.floor((Number.isFinite(clock) ? Math.max(0, clock) : 0) * meta.fps + 1e-9);
        const frame =
          meta.clipId !== undefined ? nativeSharedFrame(graph, meta.clipId, rawFrame) : rawFrame;
        let controlKey = '';
        if (controls !== EMPTY_CONTROLS)
          for (const name in controls) controlKey += `${name}=${controls[name]},`;
        group.signature += `${meta.gId}/${ref.export}/${frame}/${controlKey};`;
      }
      if (!groups.size) continue;
      seen.add(b.id);
      this.hidden.delete(b.id);
      const fallback = sprites.get(b.id);
      if (fallback?.visible) fallback.setVisible(false);
      const point = earlyPoint;
      let entries = this.views.get(b.id);
      if (!entries) this.views.set(b.id, (entries = new Map()));
      const used = this.used;
      used.clear();
      let order = 0;
      for (const [name, group] of groups) {
        const key = `${b.kind}:${name}`;
        used.add(key);
        let entry = entries.get(key);
        if (!entry) {
          const view = new NativeSceneView(this.scene, group.prefix);
          // Consecutive leaves sharing draw state concatenate in exact draw order: fewer Mesh2D
          // objects on the display list for walls and buildings with identical pixel output.
          view.mergeLeaves = true;
          entries.set(key, (entry = { view }));
        }
        const depth = b.id === -1 ? 6600 + order++ * 0.01 : point.y + order++ * 0.01;
        const alpha = b.id === -1 ? 0.72 : b.constructing ? 0.8 : 1;
        // Static walls and idle buildings: nothing baked into the view changed, skip the
        // resample, retessellation and object updates entirely. The placement preview (tinted
        // per validity) always renders.
        if (
          b.id !== -1 &&
          entry.signature === group.signature &&
          entry.x === point.x &&
          entry.y === point.y &&
          entry.depth === depth &&
          entry.alpha === alpha &&
          entry.density === density
        )
          continue;
        const sampleKey = `${group.prefix}|${group.signature}|${size}`;
        let poses = tintedPreview ? undefined : this.frameSamples.get(sampleKey);
        if (!poses) {
          const root = villageRoot(size);
          if (!tintedPreview && group.parts.length === 1) {
            const part = group.parts[0];
            // Memoized immutable pose array: reused across every identical building and across
            // animation loop cycles, letting NativeMeshView hit its CompiledPlan cache.
            poses = nativeScenePosesShared(
              part.graph,
              part.name,
              part.clock,
              part.controls,
              root,
            ) as NativeScenePose[];
          } else {
            const sampledPoses: NativeScenePose[] = [];
            for (let pi = 0; pi < group.parts.length; pi++) {
              const part = group.parts[pi];
              const sampled = tintedPreview
                ? nativeScenePoses(part.graph, part.name, part.clock, part.controls, root)
                : nativeScenePosesShared(part.graph, part.name, part.clock, part.controls, root);
              if (tintedPreview)
                for (let si = 0; si < sampled.length; si++) {
                  const m = sampled[si].multiply;
                  sampled[si].multiply = [m[0], m[1] * 0.45, m[2] * 0.45, m[3]];
                }
              for (let si = 0; si < sampled.length; si++) sampledPoses.push(sampled[si]);
            }
            poses = tintedPreview ? sampledPoses : markSharedPoses(sampledPoses);
          }
          // Invalid previews mutate their tint. Shared building samples stay read-only across frames
          // so multi-part buildings (base + body) hit NativeSceneView's preparedCache & CompiledPlan.
          if (!tintedPreview) {
            if (this.frameSamples.size >= 2048)
              this.frameSamples.delete(this.frameSamples.keys().next().value!);
            this.frameSamples.set(sampleKey, poses);
          }
        }
        entry.view.render(poses, point.x, point.y, depth, alpha);
        if (b.id === -1) {
          entry.signature = undefined;
        } else {
          entry.signature = group.signature;
          entry.x = point.x;
          entry.y = point.y;
          entry.depth = depth;
          entry.alpha = alpha;
          entry.density = density;
        }
        // Tag objects with the building id when the drawn object list changes.
        const objects = entry.view.objects;
        const tagged = entry.tagged;
        if (
          !tagged ||
          tagged.count !== objects.length ||
          tagged.first !== objects[0] ||
          tagged.last !== objects[objects.length - 1]
        ) {
          for (let oi = 0; oi < objects.length; oi++) {
            const object = objects[oi];
            const list = object.data?.list as Record<string, unknown> | undefined;
            if (list) {
              if (list['nativeVillage'] !== b.id) list['nativeVillage'] = b.id;
            } else {
              object.setData('nativeVillage', b.id);
            }
          }
          entry.tagged = {
            first: objects[0],
            last: objects[objects.length - 1],
            count: objects.length,
          };
        }
      }
      for (const [key, entry] of entries)
        if (!used.has(key)) {
          entry.view.destroy();
          entries.delete(key);
        }
    }
    for (const id of this.views.keys()) if (!seen.has(id)) this.drop(id);
  }
}

const DAMAGED = ['ExportNameDamaged'];
const BROKEN = ['ExportNameBroken'];
const TRIGGERED = ['ExportNameTriggered'];
const CONSTRUCTION = ['ExportNameBase', 'ExportNameConstruction'];
const UPGRADING = ['ExportNameBase', 'ExportName', 'ExportNameBuildAnim'];
const IDLE = ['ExportNameBase', 'ExportName'];
