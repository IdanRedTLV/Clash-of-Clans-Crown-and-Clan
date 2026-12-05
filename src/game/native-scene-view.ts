import Phaser from 'phaser';
import { NativeMeshView } from './native-mesh-scene';
import { nativeBlendMode, nativeMultiplyModes } from './native-blend';
import { NativeGroupColor } from './native-group-color';
import { PART_DEPTH_STEP } from './unit-depth';
import {
  groupBufferAreaLimit,
  groupBufferPool,
  registerGroupFlushHook,
  unregisterGroupFlushHook,
  type NativeGroupBuffer,
} from './native-group-buffer';
import { runtimeBudget } from './runtime-budget';
import {
  configureNativeQuadColor,
  NATIVE_ADDITIVE_TINT_MODE,
  NATIVE_COLOR_TINT_MODE,
} from './quad-renderer';
import {
  colorless,
  flattenDisjointGroups,
  inUnitRange,
  nativeSceneStats,
} from './native-scene-flatten';
import {
  includeNativeVertices,
  isSharedPoses,
  markSharedPoses,
  nativeMatrix,
  type NativeGroupPose,
  type NativeMatrix,
  type NativeScenePose,
} from './native-mesh';

type NativeObject = Phaser.GameObjects.Mesh2D | Phaser.GameObjects.Image;
type Renderer = Phaser.Renderer.WebGL.WebGLRenderer;

/**
 * Quantize density up to half steps: zoom gestures reuse isolated blend buffers, and a buffer is
 * never rendered below the display density (zoom 1.24 renders at 1.5, not a blurry 1.0).
 */
export function quantizedDensity(density: number) {
  return Math.max(1, Math.ceil(density * 2 - 1e-6) / 2);
}

// Numeric signature of everything baked into an isolated buffer: leaf keys (which select the
// vertex strips), textures, blends, transforms and colors, including nested groups' colors,
// blends and alpha. Two independent 32-bit hashes combine into one 53-bit number.
const f64 = new Float64Array(1);
const u32 = new Uint32Array(f64.buffer);
let h1 = 0,
  h2 = 0;
const word = (v: number) => {
  h1 = Math.imul(h1 ^ v, 0x01000193);
  h2 = Math.imul(h2 ^ v, 0x5bd1e995);
  h2 ^= h2 >>> 15;
};
const num = (v: number) => {
  f64[0] = v;
  word(u32[0]);
  word(u32[1]);
};
const str = (s: string) => {
  for (let i = 0; i < s.length; i++) word(s.charCodeAt(i));
  word(0x2f2f);
};
const numbers = (list: readonly number[], count: number) => {
  for (let i = 0; i < count; i++) num(list[i]);
};
function hashPoses(poses: readonly NativeScenePose[]) {
  for (let i = 0; i < poses.length; i++) {
    const p = poses[i];
    if ('group' in p) {
      word(0x4747);
      str(p.key);
      word(p.blend);
      numbers(p.multiply, 4);
      numbers(p.add, 4);
      hashPoses(p.group);
      word(0x3b3b);
    } else {
      word(0x4c4c);
      str(p.key);
      word(p.texture);
      word(p.blend);
      numbers(p.matrix, 6);
      numbers(p.multiply, 4);
      numbers(p.add, 4);
    }
  }
}
function groupSignature(pose: NativeGroupPose, density: number, colored: boolean): number {
  h1 = 0x811c9dc5;
  h2 = 0x9747b28c;
  num(density);
  // Group multiply/add are baked into colored buffers; alpha, blend and position are image state.
  if (colored) {
    numbers(pose.multiply, 3);
    numbers(pose.add, 3);
  } else word(0x5757);
  hashPoses(pose.group);
  return (h1 >>> 0) * 0x200000 + ((h2 >>> 0) & 0x1fffff);
}

const scratchBounds = [0, 0, 0, 0];
function includeBounds(poses: readonly NativeScenePose[], bounds: number[]) {
  for (let i = 0; i < poses.length; i++) {
    const pose = poses[i];
    if ('group' in pose) includeBounds(pose.group, bounds);
    else includeNativeVertices(pose, bounds);
  }
}

export function nativeSceneBounds(
  poses: readonly NativeScenePose[],
): [number, number, number, number] | undefined {
  const bounds = [Infinity, Infinity, -Infinity, -Infinity];
  includeBounds(poses, bounds);
  return bounds[0] === Infinity ? undefined : [bounds[0], bounds[1], bounds[2], bounds[3]];
}

function transformed(poses: readonly NativeScenePose[], matrix: NativeMatrix): NativeScenePose[] {
  const n = poses.length;
  const out = new Array<NativeScenePose>(n);
  for (let i = 0; i < n; i++) {
    const pose = poses[i];
    out[i] =
      'group' in pose
        ? {
            key: pose.key,
            group: transformed(pose.group, matrix),
            multiply: pose.multiply,
            add: pose.add,
            blend: pose.blend,
          }
        : {
            key: pose.key,
            texture: pose.texture,
            vertices: pose.vertices,
            matrix: nativeMatrix(matrix, pose.matrix),
            multiply: pose.multiply,
            add: pose.add,
            blend: pose.blend,
            folded: pose.folded,
          };
  }
  return out;
}

const IDENTITY_COLOR = [1, 1, 1, 1],
  NO_ADD = [0, 0, 0, 0];
const byte = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 255);
const rgb = (c: readonly number[]) => (byte(c[0]) << 16) | (byte(c[1]) << 8) | byte(c[2]);
type ColoredImage = Phaser.GameObjects.Image & {
  tint2TopLeft: number;
  tint2TopRight: number;
  tint2BottomLeft: number;
  tint2BottomRight: number;
  tintMode: number;
  /** Carries a group color in its tint (status tints combine with it, as on leaf meshes). */
  nativeColored?: boolean;
  /** The real additive blend slot, for a status tint mode that must replace the additive tint. */
  nativeAdditiveBlend?: number;
};
/** Group multiply/add as the quad renderer's native color tint on the drawn buffer image. */
function setGroupColor(image: Phaser.GameObjects.Image, tint: number, tint2: number, mode: number) {
  const colored = image as ColoredImage;
  colored.nativeColored = tint !== 0xffffff || tint2 !== 0;
  if (colored.tint !== tint) colored.setTint(tint);
  if (colored.tint2TopLeft !== tint2)
    colored.tint2TopLeft =
      colored.tint2TopRight =
      colored.tint2BottomLeft =
      colored.tint2BottomRight =
        tint2;
  if (colored.tintMode !== mode) colored.setTintMode(mode);
}

/**
 * Single-leaf group flattening and multiply-leaf isolation, once per shared pose list: shared
 * samples are immutable, so the result is cached by list identity (like
 * flattenDisjointGroups), which also keeps the pose objects stable for the mesh fast path.
 */
interface PreparedPoses {
  poses: readonly NativeScenePose[];
  hasGroup: boolean;
}
const preparedCache = new WeakMap<readonly NativeScenePose[], PreparedPoses>();
const preparedDirectMultiplyCache = new WeakMap<readonly NativeScenePose[], PreparedPoses>();
const transientPrep: PreparedPoses = { poses: [], hasGroup: false };
function prepareTransient(
  poses: readonly NativeScenePose[],
  allocate: boolean,
  directMultiply: boolean,
): PreparedPoses {
  let needsWork = false;
  for (let i = 0; i < poses.length; i++) {
    const p = poses[i];
    if ('group' in p || (!directMultiply && p.blend === 3)) {
      needsWork = true;
      break;
    }
  }
  if (!needsWork) {
    if (allocate) return { poses, hasGroup: false };
    transientPrep.poses = poses;
    transientPrep.hasGroup = false;
    return transientPrep;
  }
  const flattened = flattenSingleLeafGroups(poses, directMultiply);
  const out = directMultiply ? flattened : isolateMultiplyLeaves(flattened);
  let hasGroup = false;
  for (let i = 0; i < out.length; i++) {
    if ('group' in out[i]) {
      hasGroup = true;
      break;
    }
  }
  if (allocate) return { poses: out, hasGroup };
  transientPrep.poses = out;
  transientPrep.hasGroup = hasGroup;
  return transientPrep;
}
function prepared(poses: readonly NativeScenePose[], directMultiply = false): PreparedPoses {
  if (!isSharedPoses(poses)) return prepareTransient(poses, false, directMultiply);
  const cache = directMultiply ? preparedDirectMultiplyCache : preparedCache;
  const cached = cache.get(poses);
  if (cached) return cached;
  const result = prepareTransient(poses, true, directMultiply);
  if (result.poses !== poses) markSharedPoses(result.poses);
  cache.set(poses, result);
  return result;
}
/** Direct multiply leaves also need isolation before the two destination passes. */
function isolateMultiplyLeaves(poses: readonly NativeScenePose[]): readonly NativeScenePose[] {
  let found = false;
  for (let i = 0; i < poses.length && !found; i++) {
    const p = poses[i];
    found = !('group' in p) && p.blend === 3;
  }
  if (!found) return poses;
  return poses.map((p) =>
    !('group' in p) && p.blend === 3
      ? {
          key: p.key,
          blend: 3,
          multiply: p.multiply,
          add: p.add,
          group: [{ ...p, blend: 0, multiply: IDENTITY_COLOR, add: NO_ADD }],
        }
      : p,
  );
}

/**
 * A screen/additive group holding one colorless-composited leaf needs no buffer: the leaf lands
 * on a cleared buffer unchanged (normal, screen and additive all reduce to the source there), so
 * compositing that buffer equals drawing the leaf with the group's blend and folded alpha. Group
 * multiply is folded only when it has no color (the group color would clamp after the leaf's).
 * On an opaque backbuffer (`directMultiply`), a colorless single-leaf multiply group also draws
 * directly with single-pass multiply blend (pass two multiplies by `1 - Ad = 0`).
 */
export function flattenSingleLeafGroups(
  poses: readonly NativeScenePose[],
  directMultiply = false,
): readonly NativeScenePose[] {
  let result: NativeScenePose[] | undefined;
  for (let i = 0; i < poses.length; i++) {
    const pose = poses[i];
    if (
      !('group' in pose) ||
      (pose.blend === 3 && !directMultiply) ||
      pose.group.length !== 1 ||
      'group' in pose.group[0] ||
      pose.group[0].blend === 3 ||
      !colorless(pose)
    )
      continue;
    const leaf = pose.group[0];
    result ??= poses.slice();
    result[i] = {
      key: pose.key,
      texture: leaf.texture,
      vertices: leaf.vertices,
      matrix: leaf.matrix,
      multiply: [
        leaf.multiply[0],
        leaf.multiply[1],
        leaf.multiply[2],
        leaf.multiply[3] * pose.multiply[3],
      ],
      add: leaf.add,
      blend: pose.blend,
    };
  }
  return result ?? poses;
}

/** Frames content must stay small enough to fall outside the pool's buffer retention limit. */
const SHRINK_FRAMES = 120;
/** Renders a vanished group stays parked (hidden, buffer and meshes kept) before release. */
const PARK_FRAMES = 30;
/** Idle shared group textures stay warm across animation loops before returning to the pool. */
const SHARED_GROUP_IDLE_MS = 5000;
const SHARED_IMAGE_SPARE_LIMIT = 256;

interface SharedGroupTexture {
  pose: NativeGroupPose;
  prefix: string;
  bucketKey: string;
  d: number;
  gpuSaturate: boolean;
  flattenDisjoint: boolean;
  left: number;
  top: number;
  width: number;
  height: number;
  buffer: NativeGroupBuffer;
  bytes: number;
  refs: number;
  lastUsed: number;
  evicted: boolean;
}

/**
 * Scene-wide flyweight cache of offscreen blend-group textures keyed by immutable shared
 * `NativeGroupPose` identity. Troops cycling through the same animation frames share one baked
 * GPU buffer across instances and across loop cycles, avoiding redundant FBO paints, nested
 * `NativeSceneView` allocations, and duplicate texture slots in the sprite batch.
 */
class SharedGroupCache {
  private buckets = new Map<string, WeakMap<NativeGroupPose, SharedGroupTexture>>();
  private entries = new Set<SharedGroupTexture>();
  private scratches = new Map<string, NativeSceneView>();
  private spareImages: Phaser.GameObjects.Image[] = [];
  private bytes = 0;
  private sweepAt = 0;
  private readonly flushHook = () => this.flushIdle();
  private readonly restoreHook = () => this.repaintLive();
  constructor(private scene: Phaser.Scene) {
    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, this.sweep, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
    scene.events.once(Phaser.Scenes.Events.DESTROY, this.destroy, this);
    registerGroupFlushHook(scene, this.flushHook);
    const renderer = scene.game.renderer as Renderer;
    renderer.on(Phaser.Renderer.Events.RESTORE_WEBGL, this.restoreHook);
  }
  private now() {
    return this.scene.game.loop.time;
  }
  private budget() {
    return Math.min(runtimeBudget.freeGroupBytes, 24 << 20);
  }
  private paintShared(entry: SharedGroupTexture) {
    let scratch = this.scratches.get(entry.prefix);
    if (!scratch) {
      scratch = new NativeSceneView(this.scene, entry.prefix, true);
      scratch.gpuGroupColor = true;
      scratch.mergeLeaves = true;
      scratch.bakeBudget = true;
      this.scratches.set(entry.prefix, scratch);
    }
    scratch.flattenDisjoint = entry.flattenDisjoint;
    scratch.gpuSaturate = entry.gpuSaturate;
    scratch.render(
      transformed(entry.pose.group, [entry.d, 0, -entry.left, 0, entry.d, -entry.top]),
      0,
      0,
      0,
      1,
      1,
    );
    nativeSceneStats.paints++;
    entry.buffer.image.clear().draw(scratch.objects).render();
  }
  acquire(
    pose: NativeGroupPose,
    prefix: string,
    density: number,
    gpuSaturate: boolean,
    flattenDisjoint: boolean,
    maxTextureSize: number,
  ): SharedGroupTexture | undefined {
    const bucketKey = `${prefix}|${density}|${gpuSaturate ? 1 : 0}|${flattenDisjoint ? 1 : 0}`;
    let bucket = this.buckets.get(bucketKey);
    const existing = bucket?.get(pose);
    if (existing && !existing.evicted) {
      existing.lastUsed = this.now();
      return existing;
    }
    const bounds = scratchBounds;
    bounds[0] = bounds[1] = Infinity;
    bounds[2] = bounds[3] = -Infinity;
    includeBounds(pose.group, bounds);
    if (bounds[0] === Infinity) return undefined;
    const limit = maxTextureSize - 8;
    const span = Math.max(bounds[2] - bounds[0], bounds[3] - bounds[1], 1e-6);
    const d = Math.min(density, limit / span);
    const left = Math.floor(bounds[0] * d) - 1,
      top = Math.floor(bounds[1] * d) - 1;
    const width = Math.ceil(bounds[2] * d) - left + 1,
      height = Math.ceil(bounds[3] * d) - top + 1;
    const buffer = groupBufferPool(this.scene).acquire(width, height, false);
    const entry: SharedGroupTexture = {
      pose,
      prefix,
      bucketKey,
      d,
      gpuSaturate,
      flattenDisjoint,
      left,
      top,
      width,
      height,
      buffer,
      bytes: buffer.width * buffer.height * 4,
      refs: 0,
      lastUsed: this.now(),
      evicted: false,
    };
    this.paintShared(entry);
    if (!bucket) this.buckets.set(bucketKey, (bucket = new WeakMap()));
    bucket.set(pose, entry);
    this.entries.add(entry);
    this.bytes += entry.bytes;
    if (this.bytes > this.budget()) this.trim(0);
    return entry;
  }
  releaseRef(entry: SharedGroupTexture) {
    if (entry.refs > 0) entry.refs--;
    entry.lastUsed = this.now();
    if (entry.refs === 0 && (entry.evicted || this.bytes > this.budget())) {
      if (entry.evicted) {
        groupBufferPool(this.scene).release(entry.buffer);
      } else {
        this.trim(0);
      }
    }
  }
  invalidateEntry(entry: SharedGroupTexture) {
    if (entry.evicted) return;
    entry.evicted = true;
    this.buckets.get(entry.bucketKey)?.delete(entry.pose);
    this.entries.delete(entry);
    this.bytes -= entry.bytes;
    if (entry.refs === 0) groupBufferPool(this.scene).release(entry.buffer);
  }
  repaintLive() {
    const pool = groupBufferPool(this.scene);
    for (const entry of [...this.entries]) {
      if (entry.refs > 0) {
        this.paintShared(entry);
      } else {
        entry.evicted = true;
        this.buckets.get(entry.bucketKey)?.delete(entry.pose);
        this.entries.delete(entry);
        this.bytes -= entry.bytes;
        pool.release(entry.buffer);
      }
    }
  }
  takeImage(texture: Phaser.Textures.Texture) {
    while (this.spareImages.length) {
      const image = this.spareImages.pop()!;
      if (image.scene === this.scene && image.displayList) {
        if (image.texture !== texture) image.setTexture(texture as unknown as string);
        return image;
      }
    }
    const image = new Phaser.GameObjects.Image(
      this.scene,
      0,
      0,
      texture as unknown as string,
    ).setOrigin(0, 0);
    this.scene.add.existing(image);
    return image;
  }
  parkImage(image: Phaser.GameObjects.Image) {
    if (!image.scene) return;
    image.data?.reset();
    if (this.spareImages.length >= SHARED_IMAGE_SPARE_LIMIT) {
      image.destroy();
      return;
    }
    if (image.visible) image.setVisible(false);
    this.spareImages.push(image);
  }
  private sweep() {
    const now = this.now();
    if (now < this.sweepAt) return;
    this.sweepAt = now + 500;
    this.trim(now - SHARED_GROUP_IDLE_MS);
  }
  flushIdle() {
    this.trim(Infinity);
  }
  private trim(before: number) {
    if (!this.entries.size) return;
    const budget = this.budget();
    const idle: SharedGroupTexture[] = [];
    for (const entry of this.entries) if (entry.refs === 0) idle.push(entry);
    if (!idle.length) return;
    idle.sort((a, b) => a.lastUsed - b.lastUsed);
    const pool = groupBufferPool(this.scene);
    for (let i = 0; i < idle.length; i++) {
      const entry = idle[i];
      if (entry.lastUsed >= before && this.bytes <= budget) break;
      entry.evicted = true;
      this.buckets.get(entry.bucketKey)?.delete(entry.pose);
      this.entries.delete(entry);
      this.bytes -= entry.bytes;
      pool.release(entry.buffer);
    }
  }
  destroy() {
    this.scene.events.off(Phaser.Scenes.Events.POST_UPDATE, this.sweep, this);
    unregisterGroupFlushHook(this.scene, this.flushHook);
    const renderer = this.scene.game.renderer as Renderer;
    renderer.off(Phaser.Renderer.Events.RESTORE_WEBGL, this.restoreHook);
    const pool = groupBufferPool(this.scene);
    for (const entry of this.entries) {
      entry.evicted = true;
      pool.release(entry.buffer);
    }
    this.entries.clear();
    this.buckets.clear();
    this.bytes = 0;
    for (const scratch of this.scratches.values()) scratch.destroy();
    this.scratches.clear();
    for (const image of this.spareImages) if (image.scene) image.destroy();
    this.spareImages.length = 0;
    sharedGroupCaches.delete(this.scene);
  }
}

const sharedGroupCaches = new Map<Phaser.Scene, SharedGroupCache>();
function sharedGroupCache(scene: Phaser.Scene) {
  let cache = sharedGroupCaches.get(scene);
  if (!cache) sharedGroupCaches.set(scene, (cache = new SharedGroupCache(scene)));
  return cache;
}

interface GroupEntry {
  /** Composited buffer the scene (or an enclosing group) draws. */
  buffer?: NativeGroupBuffer;
  /** The drawn group image (`buffer.image` or `sharedImage`), kept for callers of the earlier API. */
  image?: Phaser.GameObjects.RenderTexture | Phaser.GameObjects.Image;
  /** Flyweight shared group texture (when drawn via SharedGroupCache). */
  shared?: SharedGroupTexture;
  /** Lightweight per-instance Image referencing `shared.buffer.image.texture`. */
  sharedImage?: Phaser.GameObjects.Image;
  /** Crop (width * 65536 + height) last applied to `sharedImage`. */
  sharedCrop: number;
  /** Colored groups: children compose here first, then paint `buffer` through the color filter. */
  source?: NativeGroupBuffer;
  content?: NativeSceneView;
  multiplyImage?: Phaser.GameObjects.Image;
  /** Crop (width * 65536 + height) last applied to multiplyImage. */
  multiplyCrop: number;
  signature: number;
  stamp: number;
  density: number;
  left: number;
  top: number;
  width: number;
  height: number;
  /** Consecutive frames a buffer exceeded the pool's bucketed area limit. */
  oversized: number;
  multiply: number[];
  add: number[];
  /** The group pose object last hashed at `lastDensity`: the same object again is the same signature. */
  lastPose?: NativeGroupPose;
  lastDensity: number;
}

// One context-loss listener pair per renderer serves every live top-level view.
const liveViews = new Map<Renderer, Set<NativeSceneView>>();
export function invalidateLostFramebuffers(renderer: Renderer) {
  // Phaser 4.2.1 otherwise deletes stale handles in the restored context.
  // Filters also use pooled framebuffers outside the views' own textures.
  // Every handle belongs to the lost context and is already invalidated;
  // retain the wrappers/attachment descriptions so Phaser can recreate them.
  for (const framebuffer of renderer.glFramebufferWrappers) framebuffer.webGLFramebuffer = null;
}
function onContextLost(this: Renderer) {
  invalidateLostFramebuffers(this);
}
function onContextRestored(this: Renderer) {
  // Restored buffers are empty: repaint every live private group from its retained content,
  // since a caller may never call render() again while its own signature stays unchanged.
  for (const view of liveViews.get(this) ?? []) view.repaint();
}
function track(renderer: Renderer, view: NativeSceneView) {
  let views = liveViews.get(renderer);
  if (!views) {
    liveViews.set(renderer, (views = new Set()));
    renderer.on(Phaser.Renderer.Events.LOSE_WEBGL, onContextLost, renderer);
    renderer.on(Phaser.Renderer.Events.RESTORE_WEBGL, onContextRestored, renderer);
  }
  views.add(view);
}
function untrack(renderer: Renderer, view: NativeSceneView) {
  const views = liveViews.get(renderer);
  if (!views?.delete(view) || views.size) return;
  liveViews.delete(renderer);
  renderer.off(Phaser.Renderer.Events.LOSE_WEBGL, onContextLost, renderer);
  renderer.off(Phaser.Renderer.Events.RESTORE_WEBGL, onContextRestored, renderer);
}

/**
 * A view for transient combat effects: beams, bursts, trails and projectiles.
 *
 * These carry their group colors as the quad renderer's GPU tint instead of a float filter pass.
 * The filter costs a second offscreen buffer the size of the effect and a pooled drawing context
 * per group per frame, and a beam that spans the base is a buffer of several hundred pixels a
 * side; an effect has no source-pixel comparison to hold it to the float path, and the two agree
 * within half a step per channel. Building bodies keep the plain view (and the filter).
 */
export function effectSceneView(scene: Phaser.Scene, prefix: string) {
  const view = new NativeSceneView(scene, prefix);
  view.gpuGroupColor = true;
  // A blinking burst keeps its buffer parked between appearances instead of giving it back and
  // painting a new one. Its groups stay groups (specs count them across context restoration).
  view.parkGroups = true;
  view.mergeLeaves = true;
  // No bake budget here: an effect's mesh set must be the same whether a color bakes on its
  // first frame or later (replay-seek specs compare the two), and a burst rarely saturates.
  return view;
}

/** Retains native polygons and composites native blend groups in separate GPU buffers. */
export class NativeSceneView {
  private leaves: NativeMeshView;
  private renderer: Renderer;
  private stamp = 0;
  private tracked = false;
  readonly groups = new Map<string, GroupEntry>();
  /** Drawn objects in final order, rebuilt by every render(). */
  objects: NativeObject[] = [];
  /** Draw disjoint screen/additive groups as plain leaves (see flattenDisjointGroups). */
  flattenDisjoint = false;
  /** Keep a vanished group's buffer and content parked for PARK_FRAMES renders (animated units). */
  parkGroups = false;
  /**
   * Carry group colors as an 8-bit GPU tint on the drawn buffer instead of a float-precision
   * filter pass (which takes a pooled framebuffer per group per frame). Within half a step per
   * channel of the filter; on by the troop presentation, off where source pixels are compared.
   */
  gpuGroupColor = false;
  /** Clamp saturating leaf colors on the GPU instead of baking texel copies (see NativeMeshView). */
  get gpuSaturate() {
    return this.leaves.gpuSaturate;
  }
  set gpuSaturate(value: boolean) {
    if (this.leaves.gpuSaturate === value) return;
    this.leaves.gpuSaturate = value;
    // Group content views copy the flag when they are created; a flip must reach them too.
    for (const entry of this.groups.values()) if (entry.content) entry.content.gpuSaturate = value;
  }
  /** Draw consecutive same-state leaves as one mesh (see NativeMeshView.mergeLeaves). */
  get mergeLeaves() {
    return this.leaves.mergeLeaves;
  }
  set mergeLeaves(value: boolean) {
    this.leaves.mergeLeaves = value;
  }
  /** Defer texel bakes past the frame's bake budget (see NativeMeshView.bakeBudget). */
  get bakeBudget() {
    return this.leaves.bakeBudget;
  }
  set bakeBudget(value: boolean) {
    this.leaves.bakeBudget = value;
  }
  /** The quad shader carries group colors, so colored groups need no filter pass. */
  private gpuColor: boolean;
  private maxTextureSize: number;
  private lastRawPoses?: readonly NativeScenePose[];
  private lastFlatten = false;
  private lastPreparedPoses?: readonly NativeScenePose[];
  private lastHasGroups = false;
  constructor(
    private scene: Phaser.Scene,
    private prefix: string,
    private detached = false,
  ) {
    this.renderer = scene.game.renderer as Renderer;
    this.gpuColor = configureNativeQuadColor(this.renderer);
    this.maxTextureSize = this.renderer.getMaxTextureSize();
    this.leaves = new NativeMeshView(scene, prefix, detached);
    if (!detached) {
      track(this.renderer, this);
      this.tracked = true;
    }
  }
  /** Force isolated buffers to repaint on the next render. */
  invalidate() {
    const cache = sharedGroupCaches.get(this.scene);
    for (const entry of this.groups.values()) {
      entry.signature = NaN;
      entry.lastPose = undefined;
      if (entry.shared && cache) cache.invalidateEntry(entry.shared);
      entry.content?.invalidate();
    }
  }
  /** Repaints every isolated buffer from retained content, innermost first. */
  repaint() {
    for (const entry of this.groups.values()) {
      if (entry.shared) continue;
      entry.content?.repaint();
      this.paint(entry);
    }
  }
  get meshes() {
    return this.leaves.meshes;
  }
  render(
    rawPoses: readonly NativeScenePose[],
    x: number,
    y: number,
    depth: number,
    alpha = 1,
    density?: number,
  ) {
    // Leaf-only views rendering the exact same input pose list keep identical prepared poses
    // and identical mesh objects: bypass flattenDisjointGroups, prepared(), and WeakMap lookups.
    if (
      rawPoses === this.lastRawPoses &&
      this.flattenDisjoint === this.lastFlatten &&
      this.groups.size === 0 &&
      !this.lastHasGroups &&
      this.lastPreparedPoses !== undefined &&
      this.leaves.matchesFastPath(this.lastPreparedPoses)
    ) {
      nativeSceneStats.renders++;
      this.leaves.render(this.lastPreparedPoses, x, y, depth, alpha, true);
      return;
    }
    // Keep the prepared list cached by input identity so shared samples (troops, buildings,
    // defenses) skip repeated single-leaf flattening / multiply isolation and hit the mesh
    // view's identical-pose-list fast path.
    const directMultiply = this.flattenDisjoint && !this.detached;
    const input = this.flattenDisjoint ? flattenDisjointGroups(rawPoses) : rawPoses;
    const prep = prepared(input, directMultiply);
    const poses = prep.poses;
    const prepHasGroup = prep.hasGroup;
    const sharedList = isSharedPoses(poses);
    // Leaf-only views whose prepared list matches the previous render keep identical objects.
    if (
      poses === this.lastPreparedPoses &&
      this.groups.size === 0 &&
      !this.lastHasGroups &&
      this.leaves.matchesFastPath(poses)
    ) {
      nativeSceneStats.renders++;
      this.leaves.render(poses, x, y, depth, alpha, true);
      this.lastRawPoses = rawPoses;
      this.lastFlatten = this.flattenDisjoint;
      return;
    }
    // Leaf-only fast path: when no active groups exist and the incoming poses have no groups,
    // let NativeMeshView assign final depths directly and copy its active run meshes in O(runs).
    if (!prepHasGroup && this.groups.size === 0) {
      nativeSceneStats.renders++;
      this.leaves.render(poses, x, y, depth, alpha, true);
      const runs = this.leaves.lastRunMeshes;
      const objects = this.objects;
      const len = runs.length;
      objects.length = len;
      for (let i = 0; i < len; i++) objects[i] = runs[i];
      this.lastRawPoses = rawPoses;
      this.lastFlatten = this.flattenDisjoint;
      this.lastPreparedPoses = poses;
      this.lastHasGroups = false;
      return;
    }
    const resolvedDensity = quantizedDensity(
      density ?? Math.max(1, this.scene.cameras.main.zoomX, this.scene.cameras.main.zoomY),
    );
    // Final depths are assigned below in full pose order (leaves interleaved
    // with blend groups), not in leaf-list order.
    this.leaves.render(poses, x, y, depth, alpha, false);
    const objects = this.objects;
    objects.length = 0;
    const stamp = ++this.stamp;
    nativeSceneStats.renders++;
    if (this.groups.size) {
      // Release vanished groups first, so new groups can reuse their pooled buffers.
      let wanted = 0;
      for (let i = 0; i < poses.length; i++) {
        const pose = poses[i];
        const entry = 'group' in pose ? this.groups.get(pose.key) : undefined;
        if (entry) {
          entry.stamp = stamp;
          wanted++;
        }
      }
      if (wanted !== this.groups.size)
        for (const [key, entry] of this.groups)
          if (entry.stamp !== stamp) {
            // A blinking group keeps its buffer and content meshes parked for a while: releasing
            // and rebuilding them a frame later costs a full paint and mesh churn.
            if (this.parkGroups && stamp - entry.stamp <= PARK_FRAMES) {
              const image = entry.sharedImage ?? entry.buffer?.image;
              if (image?.visible) image.setVisible(false);
              if (entry.multiplyImage?.visible) entry.multiplyImage.setVisible(false);
            } else {
              this.release(entry);
              this.groups.delete(key);
            }
          }
    }
    let hasGroups = false;
    for (let order = 0; order < poses.length; order++) {
      const pose = poses[order];
      const wantDepth = depth + order * PART_DEPTH_STEP;
      let object: NativeObject;
      let entry: GroupEntry | undefined;
      if ('group' in pose) {
        hasGroups = true;
        nativeSceneStats.groups++;
        if (nativeSceneStats.skipGroups) continue;
        entry = this.renderGroup(pose, x, y, alpha, resolvedDensity, stamp, sharedList);
        if (!entry) {
          // Nothing to draw (no vertices): give its buffer back.
          const empty = this.groups.get(pose.key);
          if (empty) {
            this.release(empty);
            this.groups.delete(pose.key);
          }
          continue;
        }
        object = (entry.sharedImage ?? entry.buffer!.image)!;
      } else {
        // A leaf merged into an earlier run has no mesh of its own.
        const mesh = this.leaves.runMeshes[order];
        if (!mesh) continue;
        object = mesh;
      }
      // Guard depth writes: any assignment queues a full stable sort of the display list.
      if (object.depth !== wantDepth) object.setDepth(wantDepth);
      if (!object.visible) object.setVisible(true);
      objects.push(object);
      if (entry?.multiplyImage) {
        const second = entry.multiplyImage;
        const wantSecondDepth = wantDepth + PART_DEPTH_STEP / 2;
        if (second.depth !== wantSecondDepth) second.setDepth(wantSecondDepth);
        if (!second.visible) second.setVisible(true);
        objects.push(second);
      }
    }
    this.lastRawPoses = rawPoses;
    this.lastFlatten = this.flattenDisjoint;
    this.lastPreparedPoses = poses;
    this.lastHasGroups = hasGroups;
  }
  private renderGroup(
    pose: NativeGroupPose,
    x: number,
    y: number,
    alpha: number,
    density: number,
    stamp: number,
    sharedList = false,
  ): GroupEntry | undefined {
    const colored = !colorless(pose);
    // Group colors within 0..1 ride on the drawn image as a GPU tint; the filter pass (and its
    // second buffer) stays only for other colors and for renderers without the tint branch.
    const filtered = colored && !(this.gpuGroupColor && this.gpuColor && inUnitRange(pose));
    let entry = this.groups.get(pose.key);
    let image: Phaser.GameObjects.Image;
    if (sharedList && this.gpuGroupColor && !this.detached && !filtered) {
      const cache = sharedGroupCache(this.scene);
      const shared = cache.acquire(
        pose,
        this.prefix,
        density,
        this.gpuSaturate,
        this.flattenDisjoint,
        this.maxTextureSize,
      );
      if (!shared) return undefined;
      if (entry && !entry.shared) {
        // Switching from a private buffer to the flyweight cache: release private resources.
        this.release(entry);
        entry = undefined;
      }
      if (!entry) {
        shared.refs++;
        const sharedImage = cache.takeImage(shared.buffer.image.texture);
        const crop = shared.width * 0x10000 + shared.height;
        sharedImage.setCrop(0, 0, shared.width, shared.height);
        entry = {
          shared,
          sharedImage,
          sharedCrop: crop,
          image: sharedImage,
          multiplyCrop: 0,
          signature: 0,
          stamp,
          density: shared.d,
          left: shared.left,
          top: shared.top,
          width: shared.width,
          height: shared.height,
          oversized: 0,
          multiply: [1, 1, 1],
          add: [0, 0, 0],
          lastPose: pose,
          lastDensity: density,
        };
        this.groups.set(pose.key, entry);
      } else {
        if (entry.shared !== shared) {
          shared.refs++;
          if (entry.shared) cache.releaseRef(entry.shared);
          entry.shared = shared;
          const sharedImage = entry.sharedImage!;
          const tex = shared.buffer.image.texture;
          if (sharedImage.texture !== tex) {
            sharedImage.setTexture(tex as unknown as string);
            entry.sharedCrop = 0;
          }
          const crop = shared.width * 0x10000 + shared.height;
          if (entry.sharedCrop !== crop) {
            sharedImage.setCrop(0, 0, shared.width, shared.height);
            entry.sharedCrop = crop;
          }
          entry.density = shared.d;
          entry.left = shared.left;
          entry.top = shared.top;
          entry.width = shared.width;
          entry.height = shared.height;
        }
        entry.lastPose = pose;
        entry.lastDensity = density;
        entry.stamp = stamp;
      }
      image = entry.sharedImage!;
    } else {
      if (entry?.shared) {
        this.release(entry);
        entry = undefined;
      }
      if (entry && entry.oversized > SHRINK_FRAMES) {
        entry.signature = NaN;
        entry.lastPose = undefined;
      }
      // A shared sample drawn again at the same density hashes to the same signature: skip it.
      const unchanged = !!entry && entry.lastPose === pose && entry.lastDensity === density;
      const signature = unchanged ? entry!.signature : groupSignature(pose, density, filtered);
      if (!entry || entry.signature !== signature) {
        const bounds = scratchBounds;
        bounds[0] = bounds[1] = Infinity;
        bounds[2] = bounds[3] = -Infinity;
        includeBounds(pose.group, bounds);
        if (bounds[0] === Infinity) return undefined;
        // Keep the buffer within the GPU's texture limit: an oversized framebuffer fails its
        // completeness check and Phaser throws out of the game loop.
        const limit = this.maxTextureSize - 8;
        const span = Math.max(bounds[2] - bounds[0], bounds[3] - bounds[1], 1e-6);
        const d = Math.min(density, limit / span);
        // Pixel-aligned edges and a transparent guard texel avoid clipping the
        // source strips. Buffers follow physical camera zoom, including retina.
        const left = Math.floor(bounds[0] * d) - 1,
          top = Math.floor(bounds[1] * d) - 1;
        const width = Math.ceil(bounds[2] * d) - left + 1,
          height = Math.ceil(bounds[3] * d) - top + 1;
        if (!entry) {
          const content = new NativeSceneView(this.scene, this.prefix, true);
          // Nested groups draw the way this view's do: a colored group inside an effect otherwise
          // took the filter pass (and a pooled framebuffer) its parent had opted out of.
          content.gpuGroupColor = this.gpuGroupColor;
          content.flattenDisjoint = this.flattenDisjoint;
          content.parkGroups = this.parkGroups;
          content.mergeLeaves = this.mergeLeaves;
          content.bakeBudget = this.bakeBudget;
          content.gpuSaturate = this.gpuSaturate;
          entry = {
            content,
            sharedCrop: 0,
            multiplyCrop: 0,
            signature: NaN,
            stamp,
            density: d,
            left,
            top,
            width,
            height,
            oversized: 0,
            multiply: [1, 1, 1],
            add: [0, 0, 0],
            lastDensity: NaN,
          };
          this.groups.set(pose.key, entry);
        }
        Object.assign(entry, { density: d, left, top, width, height });
        for (let i = 0; i < 3; i++) {
          entry.multiply[i] = pose.multiply[i];
          entry.add[i] = pose.add[i];
        }
        this.allocate(entry, filtered);
        entry.content!.render(transformed(pose.group, [d, 0, -left, 0, d, -top]), 0, 0, 0, 1, 1);
        this.paint(entry);
        entry.signature = signature;
      }
      entry.lastPose = pose;
      entry.lastDensity = density;
      entry.stamp = stamp;
      const buffer = entry.buffer!;
      const areaLimit = groupBufferAreaLimit(entry.width, entry.height);
      entry.oversized =
        buffer.width * buffer.height > areaLimit ||
        (entry.source && entry.source.width * entry.source.height > areaLimit)
          ? entry.oversized + 1
          : 0;
      image = buffer.image;
    }
    const tint = colored && !filtered ? rgb(pose.multiply) : 0xffffff;
    const tint2 = colored && !filtered ? rgb(pose.add) : 0;
    // A scene-drawn additive group image uses the additive tint mode in the normal blend state
    // (see NATIVE_ADDITIVE_TINT_MODE); nested ones compose into transparent buffers and keep the
    // real mode.
    const additive = pose.blend === 8 && this.gpuColor && !this.detached;
    setGroupColor(
      image,
      tint,
      tint2,
      additive ? NATIVE_ADDITIVE_TINT_MODE : NATIVE_COLOR_TINT_MODE,
    );
    if (additive) (image as ColoredImage).nativeAdditiveBlend = nativeBlendMode(this.renderer, 8);
    const blend = additive
      ? Phaser.BlendModes.NORMAL
      : pose.blend === 3
        ? nativeMultiplyModes(this.renderer)[0]
        : nativeBlendMode(this.renderer, pose.blend);
    if (image.blendMode !== blend) image.setBlendMode(blend);
    let wantX = x + entry.left / entry.density,
      wantY = y + entry.top / entry.density;
    if (!this.detached) {
      // Snap the buffer to the device-pixel grid so its texels map 1:1 at matching zoom.
      const camera = this.scene.cameras.main;
      const zx = camera.zoomX,
        zy = camera.zoomY;
      const ox = camera.width * camera.originX,
        oy = camera.height * camera.originY;
      wantX = (Math.round(ox + (wantX - camera.scrollX - ox) * zx) - ox) / zx + camera.scrollX + ox;
      wantY = (Math.round(oy + (wantY - camera.scrollY - oy) * zy) - oy) / zy + camera.scrollY + oy;
    }
    const wantScale = 1 / entry.density;
    const wantAlpha = alpha * pose.multiply[3];
    if (image.x !== wantX || image.y !== wantY) image.setPosition(wantX, wantY);
    if (image.scaleX !== wantScale || image.scaleY !== wantScale) image.setScale(wantScale);
    if ((image as unknown as { _alpha: number })._alpha !== wantAlpha) image.setAlpha(wantAlpha);
    // On the opaque backbuffer (flattenDisjoint && !detached), Ad === 1 so pass 2 (`1 - Ad`) is a no-op.
    if (pose.blend === 3 && (this.detached || !this.flattenDisjoint)) {
      let second = entry.multiplyImage;
      if (!second) {
        second = entry.multiplyImage = new Phaser.GameObjects.Image(
          this.scene,
          0,
          0,
          image.texture,
        ).setOrigin(0, 0);
        second.setBlendMode(nativeMultiplyModes(this.renderer)[1]);
        if (!this.detached) this.scene.add.existing(second);
      }
      if (second.texture !== image.texture) {
        // Phaser accepts a Texture instance here; its declaration only lists keys.
        second.setTexture(image.texture as unknown as string);
        entry.multiplyCrop = 0;
      }
      const crop = entry.width * 0x10000 + entry.height;
      if (entry.multiplyCrop !== crop) {
        second.setCrop(0, 0, entry.width, entry.height);
        entry.multiplyCrop = crop;
      }
      setGroupColor(second, tint, tint2, NATIVE_COLOR_TINT_MODE);
      if (second.x !== wantX || second.y !== wantY) second.setPosition(wantX, wantY);
      if (second.scaleX !== wantScale || second.scaleY !== wantScale) second.setScale(wantScale);
      if ((second as unknown as { _alpha: number })._alpha !== wantAlpha)
        second.setAlpha(wantAlpha);
    } else if (entry.multiplyImage) {
      entry.multiplyImage.destroy();
      entry.multiplyImage = undefined;
    }
    return entry;
  }
  /** Grow-only buffers: reallocate when content outgrows them or stays far smaller for a while. */
  private allocate(entry: GroupEntry, filtered: boolean) {
    const pool = groupBufferPool(this.scene);
    const { width, height } = entry;
    const current = entry.buffer;
    const shrink = entry.oversized > SHRINK_FRAMES;
    const fits = current && current.width >= width && current.height >= height;
    if (current && !fits) {
      // Grow in place with headroom: same framebuffer wrapper, no pool churn while content grows.
      pool.resize(
        current,
        Math.max(current.width, Math.ceil(width * 1.25)),
        Math.max(current.height, Math.ceil(height * 1.25)),
      );
      entry.oversized = 0;
    } else if (!current || shrink) {
      if (current) pool.release(current);
      entry.buffer = pool.acquire(width, height);
      entry.image = entry.buffer.image;
      const image = entry.buffer.image;
      if (!this.detached) this.scene.add.existing(image);
      image.setVisible(true);
      entry.oversized = 0;
    }
    const buffer = entry.buffer!;
    if (buffer.cropWidth !== width || buffer.cropHeight !== height) {
      buffer.image.setCrop(0, 0, width, height);
      buffer.cropWidth = width;
      buffer.cropHeight = height;
    }
    if (filtered) {
      // The source only needs to cover the content; it is drawn unscaled at the buffer origin.
      let source = entry.source;
      if (!source || source.width < width || source.height < height || shrink) {
        if (source) pool.release(source);
        source = entry.source = pool.acquire(width, height, true);
        const image = source.image;
        image.setVisible(true).setPosition(0, 0).setScale(1).setAlpha(1);
        image.setBlendMode(Phaser.BlendModes.NORMAL);
        source.color ??= new NativeGroupColor(image);
      }
    } else if (entry.source) {
      pool.release(entry.source);
      entry.source = undefined;
    }
  }
  /** Draws retained content into the group buffer (through the color filter when colored). */
  private paint(entry: GroupEntry) {
    const buffer = entry.buffer;
    if (!buffer || !entry.content) return;
    nativeSceneStats.paints++;
    const target = buffer.image;
    const content = entry.content.objects;
    if (entry.source) {
      const source = entry.source.image;
      const color = entry.source.color!;
      color.active = true;
      color.setColor(entry.multiply, entry.add);
      source.clear().draw(content).render();
      target.clear().draw(source).render();
    } else target.clear().draw(content).render();
  }
  private release(entry: GroupEntry) {
    if (entry.shared) {
      const cache = sharedGroupCaches.get(this.scene);
      if (cache) {
        cache.releaseRef(entry.shared);
        if (entry.sharedImage) cache.parkImage(entry.sharedImage);
      } else {
        entry.sharedImage?.destroy();
      }
      entry.multiplyImage?.destroy();
      entry.shared = entry.sharedImage = entry.multiplyImage = entry.image = undefined;
      return;
    }
    const pool = groupBufferPool(this.scene);
    entry.content?.destroy();
    entry.multiplyImage?.destroy();
    if (entry.buffer) pool.release(entry.buffer);
    if (entry.source) pool.release(entry.source);
    entry.content = entry.buffer = entry.source = entry.multiplyImage = entry.image = undefined;
  }
  clear() {
    this.leaves.clear();
    for (const entry of this.groups.values()) this.release(entry);
    this.groups.clear();
    this.objects.length = 0;
    this.lastRawPoses = undefined;
    this.lastPreparedPoses = undefined;
    this.lastHasGroups = false;
  }
  destroy() {
    if (this.tracked) {
      untrack(this.renderer, this);
      this.tracked = false;
    }
    this.clear();
  }
  /**
   * Ends the view like `destroy`, but its meshes park in the scene-wide spare pool (hidden,
   * still listed) for the next view instead of being spliced out of the display list one by
   * one. Group buffers return to their pool as they do on destroy.
   */
  retire() {
    if (this.tracked) {
      untrack(this.renderer, this);
      this.tracked = false;
    }
    this.leaves.retire();
    for (const entry of this.groups.values()) this.release(entry);
    this.groups.clear();
    this.objects.length = 0;
    this.lastRawPoses = undefined;
    this.lastPreparedPoses = undefined;
    this.lastHasGroups = false;
  }
}
