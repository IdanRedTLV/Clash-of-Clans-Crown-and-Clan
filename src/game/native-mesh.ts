import { nativeSharedFrame } from './native-loop-period';

/** Retained native scene data. Source UVs are normalized after lossless packing. */
export interface NativeMeshGraph {
  exports: Record<string, number>;
  shapes: Record<string, [texture: number, vertices: number[]][]>;
  clips: Record<
    string,
    {
      fps: number;
      children: number[];
      names: string[];
      blending: number[];
      frames: number[][][];
      timeline: number[];
      /** Retained source frame labels: activation, battle idle, attack and reload segments. */
      labels?: [frame: number, label: string][];
    }
  >;
  matrices: number[][];
  colors: number[][];
  /** `levels`: a level page (scripts/native-pages.mjs) drawn only by these pack levels. */
  textures: Record<string, { path: string; width: number; height: number; levels?: number[] }>;
}
/** Frame count of the resource slot reachable from this export, or 0 without one. */
const resourceFrames = new WeakMap<NativeMeshGraph, Map<string, number>>();
export function nativeResourceFrames(graph: NativeMeshGraph, name: string) {
  let counts = resourceFrames.get(graph);
  if (!counts) resourceFrames.set(graph, (counts = new Map()));
  const cached = counts.get(name);
  if (cached !== undefined) return cached;

  const root = graph.exports[name];
  const pending = root === undefined ? [] : [root];
  const seen = new Set<number>();
  while (pending.length) {
    const id = pending.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    const clip = graph.clips[id];
    if (!clip) continue;
    const slot = clip.names.indexOf('resource');
    if (slot >= 0) {
      const count = graph.clips[clip.children[slot]]?.timeline.length ?? 1;
      counts.set(name, count);
      return count;
    }
    pending.push(...clip.children);
  }
  counts.set(name, 0);
  return 0;
}

export type NativeMatrix = [number, number, number, number, number, number];
export type NativeBlend = 0 | 3 | 4 | 8;
export interface NativeMeshPose {
  key: string;
  texture: number;
  vertices: number[];
  matrix: NativeMatrix;
  multiply: number[];
  add: number[];
  blend: NativeBlend;
  /**
   * A leaf lifted out of a disjoint blend group (flattenDisjointGroups): its color already
   * includes the group's and applies on the GPU after filtering, as the group buffer's would.
   */
  folded?: boolean;
}
export interface NativeGroupPose {
  key: string;
  group: NativeScenePose[];
  multiply: number[];
  add: number[];
  blend: 3 | 4 | 8;
}
export type NativeScenePose = NativeMeshPose | NativeGroupPose;
export const NATIVE_IDENTITY: NativeMatrix = [1, 0, 0, 0, 1, 0];
/** Texture key of one retained source texture page inside a renderer namespace. */
export const nativeMeshTexture = (prefix: string, id: string | number) => {
  // Every troop characters scene uses the same small skull/ghost page at texture 2.
  // Keep one upload; pack ownership and pending loads use this canonical key too.
  if ((id === 2 || id === '2') && prefix.startsWith('troop:') && prefix.endsWith(':characters'))
    return 'troop:shared:characters:mesh:2';
  // Golden Dragon and Dragon 7 have separately posed graphs but exactly the same
  // imported page and UVs. One Phaser key keeps them on a single GPU allocation.
  if (prefix === 'character-golden-dragon' && (id === 0 || id === '0'))
    return 'garrison-dragon:mesh:0';
  // The pinned siege packs share this complete characters page. Other scenes
  // and pages retain their own keys, including each machine's body atlas.
  if (id === 8 || id === '8')
    switch (prefix) {
      case 'troop:flameflinger:characters':
      case 'troop:loglauncher:characters':
      case 'troop:trooplauncher:characters':
      case 'troop:wallwrecker:characters':
        return 'troop:battledrill:characters:mesh:8';
    }
  return `${prefix}:mesh:${id}`;
};

export function nativeMatrix(a: readonly number[], b: readonly number[]): NativeMatrix {
  return [
    a[0] * b[0] + a[1] * b[3],
    a[0] * b[1] + a[1] * b[4],
    a[0] * b[2] + a[1] * b[5] + a[2],
    a[3] * b[0] + a[4] * b[3],
    a[3] * b[1] + a[4] * b[4],
    a[3] * b[2] + a[4] * b[5] + a[5],
  ];
}

const ages = new WeakMap<NativeMeshGraph, Map<number, Map<number, number[]>>>();
/** -1 means the slot is continuously present across the complete source loop. */
function placementAges(graph: NativeMeshGraph, id: number, slot: number) {
  let byClip = ages.get(graph);
  if (!byClip) ages.set(graph, (byClip = new Map()));
  let bySlot = byClip.get(id);
  if (!bySlot) byClip.set(id, (bySlot = new Map()));
  let result = bySlot.get(slot);
  if (result) return result;
  const clip = graph.clips[id];
  const timeline = clip.timeline;
  const len = timeline.length;
  const frames = clip.frames;
  let absent = -1;
  const present = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    const placements = frames[timeline[i]];
    let found = 0;
    for (let p = 0; p < placements.length; p++) {
      if (placements[p][0] === slot) {
        found = 1;
        break;
      }
    }
    present[i] = found;
    if (!found && absent < 0) absent = i;
  }
  result = new Array<number>(len);
  if (absent < 0) result.fill(-1);
  else {
    // Start after an absence so a run spanning the loop boundary has its full age.
    // One circular pass avoids scanning backwards from every visible source frame.
    let frame = absent,
      age = 0;
    for (let count = 0; count < len; count++) {
      if (++frame === len) frame = 0;
      result[frame] = present[frame] ? age++ : (age = 0);
    }
  }
  bySlot.set(slot, result);
  return result;
}

/**
 * Deterministic source playback. Named controls select source frames directly;
 * native engine direction mapping and subclip clocks need separate validation.
 * Sampling cost is independent of how long the battle has been running.
 */
export function nativeMeshPoses(
  graph: NativeMeshGraph,
  name: string,
  seconds: number,
  controls: Readonly<Record<string, number | false>> = {},
  root: NativeMatrix = NATIVE_IDENTITY,
): NativeMeshPose[] {
  return sampleNativeScene(graph, name, seconds, controls, root, false, 1) as NativeMeshPose[];
}

/**
 * Retains screen/additive container boundaries instead of distributing their blend to leaves.
 * `alpha` scales the root opacity: top-level leaves and groups carry it in `multiply[3]`, exactly
 * as multiplying each returned pose's alpha afterwards would, without copying the poses.
 */
export function nativeScenePoses(
  graph: NativeMeshGraph,
  name: string,
  seconds: number,
  controls: Readonly<Record<string, number | false>> = {},
  root: NativeMatrix = NATIVE_IDENTITY,
  alpha = 1,
): NativeScenePose[] {
  return sampleNativeScene(graph, name, seconds, controls, root, true, alpha);
}

/** Integer source frame an export plays at `seconds` (the sampling clock of sampleNativeScene). */
function sourceFrame(graph: NativeMeshGraph, id: number, seconds: number) {
  const fps = graph.clips[id]?.fps ?? 1;
  return Math.floor((Number.isFinite(seconds) ? Math.max(0, seconds) : 0) * fps + 1e-9);
}

/** Matrix of a named source locator at the same nested timeline sample as the drawn body. */
export function nativeSceneLocator(
  graph: NativeMeshGraph,
  name: string,
  seconds: number,
  locator: string,
  controls: Readonly<Record<string, number | false>> = {},
  root: NativeMatrix = NATIVE_IDENTITY,
): NativeMatrix | undefined {
  const id = graph.exports[name];
  if (id === undefined) throw Error(`Unknown native export: ${name}`);
  const ancestors = new Set<number>();
  function walk(id: number, frame: number, matrix: NativeMatrix): NativeMatrix | undefined {
    if (ancestors.has(id) || ancestors.size >= 32) throw Error('Recursive native scene');
    const clip = graph.clips[id];
    if (!clip) return undefined;
    ancestors.add(id);
    const f = frame % clip.timeline.length;
    for (const [slot, transform] of clip.frames[clip.timeline[f]]) {
      const label = clip.names[slot];
      const control = controls[label];
      if (control === false) continue;
      const next = nativeMatrix(matrix, graph.matrices[transform]);
      if (label === locator) {
        ancestors.delete(id);
        return next;
      }
      const child = clip.children[slot];
      const nested = graph.clips[child];
      if (!nested) continue;
      const age = placementAges(graph, id, slot)[f];
      const elapsed = age < 0 ? frame : Math.min(frame, age);
      const phase = Number.isFinite(control)
        ? Math.max(0, Math.floor(control))
        : Math.floor((elapsed * nested.fps) / clip.fps);
      const found = walk(child, phase, next);
      if (found) {
        ancestors.delete(id);
        return found;
      }
    }
    ancestors.delete(id);
    return undefined;
  }
  return walk(id, sourceFrame(graph, id, seconds), root);
}

const SHARED_LIMIT = 512;
const sharedPoseSet = new WeakSet<readonly NativeScenePose[]>();
const EMPTY_CONTROLS: Readonly<Record<string, number | false>> = {};
const shared = new WeakMap<NativeMeshGraph, Map<string, NativeScenePose[]>>();
/** Zero-string-allocation fast cache for uncontrolled identity-root isolated samples (particles/beams/projectiles). */
const fastShared = new WeakMap<NativeMeshGraph, Map<number, Map<number, NativeScenePose[]>>>();
const fastSharedCount = new WeakMap<NativeMeshGraph, number>();

/** Marks a pose array as memoized/immutable so downstream caches only track reusable lists. */
export function markSharedPoses<T extends readonly NativeScenePose[]>(poses: T): T {
  sharedPoseSet.add(poses);
  return poses;
}
/** True for pose arrays created by shared memoization (safe to cache in WeakMaps/CompiledPlan). */
export function isSharedPoses(poses: readonly NativeScenePose[]): boolean {
  return sharedPoseSet.has(poses);
}

function controlsKey(controls: Readonly<Record<string, number | false>>) {
  let key = '';
  for (const name in controls) {
    const value = controls[name];
    key +=
      name +
      '=' +
      (value === false ? 'x' : Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 'n') +
      ';';
  }
  return key;
}
function sharedPoses(
  graph: NativeMeshGraph,
  name: string,
  seconds: number,
  controls: Readonly<Record<string, number | false>>,
  root: NativeMatrix,
  isolate: boolean,
) {
  const id = graph.exports[name];
  if (id === undefined) throw Error(`Unknown native export: ${name}`);
  const frame = nativeSharedFrame(graph, id, sourceFrame(graph, id, seconds));
  // Fast integer-keyed path for uncontrolled identity-root isolated samples (100% of
  // nativeScenePosesTransformed calls): avoids template strings, controlsKey, and Map churn.
  if (isolate && controls === EMPTY_CONTROLS && root === NATIVE_IDENTITY) {
    let byId = fastShared.get(graph);
    if (!byId) {
      byId = new Map();
      fastShared.set(graph, byId);
      fastSharedCount.set(graph, 0);
    }
    let byFrame = byId.get(id);
    if (byFrame) {
      const hit = byFrame.get(frame);
      if (hit) return hit;
    } else {
      byFrame = new Map();
      byId.set(id, byFrame);
    }
    const poses = markSharedPoses(
      sampleNativeScene(graph, name, seconds, controls, root, true, 1),
    );
    const total = (fastSharedCount.get(graph) ?? 0) + 1;
    if (total > SHARED_LIMIT) {
      byId.clear();
      byFrame = new Map();
      byId.set(id, byFrame);
      fastSharedCount.set(graph, 1);
    } else {
      fastSharedCount.set(graph, total);
    }
    byFrame.set(frame, poses);
    return poses;
  }
  let cache = shared.get(graph);
  if (!cache) shared.set(graph, (cache = new Map()));
  const rootKey =
    root === NATIVE_IDENTITY ||
    (root[0] === 1 &&
      root[1] === 0 &&
      root[2] === 0 &&
      root[3] === 0 &&
      root[4] === 1 &&
      root[5] === 0)
      ? 'I'
      : `${root[0]},${root[1]},${root[2]},${root[3]},${root[4]},${root[5]}`;
  const cKey = controls === EMPTY_CONTROLS ? '' : controlsKey(controls);
  const key = (isolate ? 's|' : 'm|') + name + '|' + frame + '|' + cKey + '|' + rootKey;
  let poses = cache.get(key);
  if (poses) return poses;
  poses = markSharedPoses(sampleNativeScene(graph, name, seconds, controls, root, isolate, 1));
  cache.set(key, poses);
  if (cache.size > SHARED_LIMIT) cache.delete(cache.keys().next().value!);
  return poses;
}

function transformGroup(poses: readonly NativeScenePose[], root: NativeMatrix): NativeScenePose[] {
  const out = new Array<NativeScenePose>(poses.length);
  for (let i = 0; i < poses.length; i++) {
    const p = poses[i];
    if ('group' in p) {
      out[i] = {
        key: p.key,
        group: transformGroup(p.group, root),
        multiply: p.multiply,
        add: p.add,
        blend: p.blend,
      };
    } else {
      const leaf: NativeMeshPose = {
        key: p.key,
        texture: p.texture,
        vertices: p.vertices,
        matrix: nativeMatrix(root, p.matrix),
        multiply: p.multiply,
        add: p.add,
        blend: p.blend,
      };
      if (p.folded !== undefined) leaf.folded = p.folded;
      out[i] = leaf;
    }
  }
  return out;
}

/**
 * Samples an uncontrolled export from the shared identity-root cache and applies `root` (plus
 * optional top-level `alpha`) in a flat pass, avoiding repeated clip-graph traversal for particles,
 * beams and projectiles whose root matrix varies per instance.
 */
export function nativeScenePosesTransformed(
  graph: NativeMeshGraph,
  name: string,
  seconds: number,
  root: NativeMatrix = NATIVE_IDENTITY,
  alpha = 1,
): NativeScenePose[] {
  const base = sharedPoses(graph, name, seconds, EMPTY_CONTROLS, NATIVE_IDENTITY, true);
  const len = base.length;
  const out = new Array<NativeScenePose>(len);
  const scaleAlpha = alpha !== 1;
  for (let i = 0; i < len; i++) {
    const p = base[i];
    const m = p.multiply;
    const multiply = scaleAlpha ? [m[0], m[1], m[2], m[3] * alpha] : m;
    if ('group' in p) {
      out[i] = {
        key: p.key,
        group: transformGroup(p.group, root),
        multiply,
        add: p.add,
        blend: p.blend,
      };
    } else {
      const leaf: NativeMeshPose = {
        key: p.key,
        texture: p.texture,
        vertices: p.vertices,
        matrix: nativeMatrix(root, p.matrix),
        multiply,
        add: p.add,
        blend: p.blend,
      };
      if (p.folded !== undefined) leaf.folded = p.folded;
      out[i] = leaf;
    }
  }
  return out;
}

/**
 * Memoized nativeScenePoses: identical requests (same export, integer source frame, controls and
 * root matrix) within and across frames return the same arrays, so identical units sample once.
 * The result is shared and must be treated as immutable — no pushing into the array and no
 * reassigning pose fields. Callers that edit poses must keep using nativeScenePoses.
 */
export function nativeScenePosesShared(
  graph: NativeMeshGraph,
  name: string,
  seconds: number,
  controls: Readonly<Record<string, number | false>> = {},
  root: NativeMatrix = NATIVE_IDENTITY,
): readonly NativeScenePose[] {
  return sharedPoses(graph, name, seconds, controls, root, true);
}

/** Memoized nativeMeshPoses with the same immutability contract as nativeScenePosesShared. */
export function nativeMeshPosesShared(
  graph: NativeMeshGraph,
  name: string,
  seconds: number,
  controls: Readonly<Record<string, number | false>> = {},
  root: NativeMatrix = NATIVE_IDENTITY,
): readonly NativeMeshPose[] {
  return sharedPoses(graph, name, seconds, controls, root, false) as NativeMeshPose[];
}

function sampleNativeScene(
  graph: NativeMeshGraph,
  name: string,
  seconds: number,
  controls: Readonly<Record<string, number | false>>,
  root: NativeMatrix,
  isolate: boolean,
  alpha: number,
): NativeScenePose[] {
  const id = graph.exports[name];
  if (id === undefined) throw Error(`Unknown native export: ${name}`);
  const poses: NativeScenePose[] = [];
  const ancestors: number[] = [];
  const walk = (
    id: number,
    frame: number,
    matrix: NativeMatrix,
    multiply: number[],
    add: number[],
    blend: NativeBlend,
    path: string,
    output: NativeScenePose[],
  ) => {
    if (ancestors.includes(id) || ancestors.length >= 32) throw Error('Recursive native scene');
    const commands = graph.shapes[id];
    if (commands) {
      for (let index = 0; index < commands.length; index++) {
        const command = commands[index];
        output.push({
          key: `${path}:${index}`,
          texture: command[0],
          vertices: command[1],
          matrix,
          multiply,
          add,
          blend,
        });
      }
      return;
    }
    const clip = graph.clips[id];
    if (!clip) throw Error(`Missing native object: ${id}`);
    const f = frame % clip.timeline.length;
    const placements = clip.frames[clip.timeline[f]];
    for (let pi = 0; pi < placements.length; pi++) {
      const placement = placements[pi];
      const slot = placement[0];
      const transform = placement[1];
      const tint = placement[2];
      const control = controls[clip.names[slot]];
      if (control === false) continue;
      const child = clip.children[slot];
      const nested = graph.clips[child];
      let phase = 0;
      if (Number.isFinite(control)) {
        phase = Math.max(0, Math.floor(control as number));
      } else if (nested) {
        const age = placementAges(graph, id, slot)[f];
        const elapsed = age < 0 ? frame : Math.min(frame, age);
        phase = Math.floor((elapsed * nested.fps) / clip.fps);
      }
      const mode = clip.blending[slot];
      if (mode !== 0 && mode !== 3 && mode !== 4 && mode !== 8)
        throw Error('Unsupported native blend');
      const color = graph.colors[tint];
      if (color[7] !== 0) throw Error('Additive native alpha is unsupported');
      const nextMatrix = nativeMatrix(matrix, graph.matrices[transform]);
      // Identity tints (1,1,1,1,0,0,0,0) are common: reuse the parent arrays.
      const identity =
        color[0] === 1 &&
        color[1] === 1 &&
        color[2] === 1 &&
        color[3] === 1 &&
        color[4] === 0 &&
        color[5] === 0 &&
        color[6] === 0 &&
        color[7] === 0;
      const nextMultiply = identity
        ? multiply
        : [
            multiply[0] * color[0],
            multiply[1] * color[1],
            multiply[2] * color[2],
            multiply[3] * color[3],
          ];
      const nextAdd = identity
        ? add
        : [
            multiply[0] * color[4] + add[0],
            multiply[1] * color[5] + add[1],
            multiply[2] * color[6] + add[2],
            multiply[3] * color[7] + add[3],
          ];
      if (mode === 3 || ((mode === 4 || mode === 8) && nested?.children.length)) {
        if (!isolate) throw Error('Native blend group requires isolated compositing');
        const group: NativeScenePose[] = [];
        output.push({
          key: `${path}/${slot}`,
          group,
          multiply: nextMultiply,
          add: nextAdd,
          blend: mode,
        });
        ancestors.push(id);
        walk(child, phase, nextMatrix, [1, 1, 1, 1], [0, 0, 0, 0], 0, `${path}/${slot}`, group);
        ancestors.pop();
        continue;
      }
      ancestors.push(id);
      walk(
        child,
        phase,
        nextMatrix,
        nextMultiply,
        nextAdd,
        mode || blend,
        `${path}/${slot}`,
        output,
      );
      ancestors.pop();
    }
  };
  walk(
    id,
    sourceFrame(graph, id, seconds),
    root,
    [1, 1, 1, alpha],
    [0, 0, 0, 0],
    0,
    String(id),
    poses,
  );
  return poses;
}

/** Triangle topology depends only on vertex count: cache per strip length. */
const triangleCache = new Map<number, number[]>();
export function nativeTriangles(vertices: readonly number[]) {
  const quads = vertices.length / 4 - 2;
  let cached = triangleCache.get(quads);
  if (!cached) {
    cached = [];
    for (let i = 0; i < quads; i++) cached.push(i % 2 ? i + 1 : i, i % 2 ? i : i + 1, i + 2, 0);
    triangleCache.set(quads, cached);
  }
  return cached;
}

/** Grows `bounds` ([left, top, right, bottom]) by a leaf's transformed vertices, allocation-free. */
export function includeNativeVertices(pose: NativeMeshPose, bounds: number[]) {
  const m = pose.matrix,
    src = pose.vertices;
  const a = m[0],
    c = m[1],
    x = m[2],
    b = m[3],
    d = m[4],
    y = m[5];
  let left = bounds[0],
    top = bounds[1],
    right = bounds[2],
    bottom = bounds[3];
  for (let i = 0; i < src.length; i += 4) {
    const px = a * src[i] + c * src[i + 1] + x,
      py = b * src[i] + d * src[i + 1] + y;
    if (px < left) left = px;
    if (px > right) right = px;
    if (py < top) top = py;
    if (py > bottom) bottom = py;
  }
  bounds[0] = left;
  bounds[1] = top;
  bounds[2] = right;
  bounds[3] = bottom;
}

export function nativeVertices(pose: NativeMeshPose) {
  const [a, c, x, b, d, y] = pose.matrix;
  const src = pose.vertices;
  const out = new Array<number>(src.length);
  for (let i = 0; i < src.length; i += 4) {
    out[i] = a * src[i] + c * src[i + 1] + x;
    out[i + 1] = b * src[i] + d * src[i + 1] + y;
    out[i + 2] = src[i + 2];
    out[i + 3] = src[i + 3];
  }
  return out;
}
