import { BUILDINGS, isTrap } from './data';
import { distance2D } from './distance';
import { GoalDistanceAxes } from './goal-distance-axes';
import { MAP_SIZE, FULL_MAP_SIZE, battleMapSize, type BattleMapSize } from './grid';
import type { Building } from './model';

/**
 * Client sub-tile collision for version-44 native campaign battles.
 *
 * The pathfinder in the public client reconstruction (bns34/Supercell.Magic-my-turn @52c5953,
 * `LogicTileMap.IsPassablePathFinder`, `LogicTile.RefreshSubTiles`,
 * `LogicBuilding.PassableSubtilesAtEdge`) splits every tile into 2×2 sub-tiles. A building
 * blocks its footprint except `max(1, Width − BuildingW)` sub-tiles along each edge, so adjacent
 * buildings leave a walkable lane between them. Width-1 objects block their whole tile; in this
 * engine walls stay passable at a breaking cost, exactly as on the legacy tile grid.
 */
export const SUBTILES = 2;
const CELLS = (FULL_MAP_SIZE * SUBTILES) ** 2;
const PADDED_SIDE = FULL_MAP_SIZE * SUBTILES + 2;
const PADDED_CELLS = PADDED_SIDE * PADDED_SIDE;

/**
 * Step-scoped validity lock: during a single `GameModel.step`, building identities, kinds,
 * coordinates and array membership never change, and alive state only flips when `damage()`
 * destroys a building (`notifySubtileBuildingsChanged`). Outside `step()`, full verification
 * always runs so unit tests mutating building arrays directly never see stale grids.
 */
let stepLockDepth = 0;
let stepBuildingEpoch = 1;
let stepStructureCounter = 1;
export function beginSubtileStep() {
  stepLockDepth++;
  stepBuildingEpoch++;
  stepStructureCounter++;
}
export function notifySubtileBuildingsChanged() {
  stepBuildingEpoch++;
}
export function endSubtileStep() {
  if (stepLockDepth > 0) stepLockDepth--;
  stepBuildingEpoch++;
  stepStructureCounter++;
}
/** Positive monotonic token while inside `GameModel.step`, or `-1` outside. */
export function subtileStructureEpoch() {
  return stepLockDepth > 0 ? stepStructureCounter : -1;
}

/** `LogicBuilding.PassableSubtilesAtEdge`; every native campaign building except the cave uses 1. */
export function passableSubtilesAtEdge(b: Pick<Building, 'kind' | 'npc'>) {
  if (b.kind === 'wall') return 0;
  // max(1, Width − BuildingW) from the client's own tables: the Army Camp and the Foreboding
  // Cave (a Camp in the source) are the only families whose collision core is two sub-tiles
  // narrower than their footprint on each side.
  return b.kind === 'camp' ? 2 : 1;
}

/**
 * Exact snapshot of what collision reads from a building list: each entry's identity,
 * footprint (kind, npc, position) and whether it stands. Two lists match only when every
 * entry matches, so a cached grid can never serve another battle's (or stage's) layout.
 * The previous 32-bit hash of ids and alive flags collided across campaign stages of the
 * same size (ids are 1000 + index), routing a new battle through the last one's buildings.
 */
export class BuildingListSnapshot {
  private refs: Building[];
  private kinds: string[];
  private npcs: (string | undefined)[];
  private coords: Float64Array;
  private alive: Uint8Array;
  /** The last two array objects fully verified against this snapshot. */
  private verifiedA: readonly Building[] | null;
  private verifiedB: readonly Building[] | null = null;
  private verifiedEpoch: number;
  /** Fast clone preserving refs/kinds/npcs/coords when only `alive` flags changed on the same array. */
  cloneWithAlive(buildings: readonly Building[], changed: readonly number[]): BuildingListSnapshot {
    const alive = this.alive.slice();
    for (let i = 0; i < changed.length; i++) {
      const idx = changed[i];
      alive[idx] = buildings[idx].hp > 0 ? 1 : 0;
    }
    return new BuildingListSnapshot(buildings, this, alive);
  }
  constructor(
    buildings: readonly Building[],
    base?: BuildingListSnapshot,
    aliveOverride?: Uint8Array,
  ) {
    if (base && aliveOverride) {
      this.refs = base.refs;
      this.kinds = base.kinds;
      this.npcs = base.npcs;
      this.coords = base.coords;
      this.alive = aliveOverride;
      this.verifiedA = buildings;
      this.verifiedEpoch = stepLockDepth > 0 ? stepBuildingEpoch : -1;
      return;
    }
    const n = buildings.length;
    this.refs = buildings.slice();
    this.kinds = new Array(n);
    this.npcs = new Array(n);
    this.coords = new Float64Array(n * 2);
    this.alive = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const b = buildings[i];
      this.kinds[i] = b.kind;
      this.npcs[i] = b.npc;
      this.coords[i * 2] = b.x;
      this.coords[i * 2 + 1] = b.y;
      this.alive[i] = b.hp > 0 ? 1 : 0;
    }
    this.verifiedA = buildings;
    this.verifiedEpoch = stepLockDepth > 0 ? stepBuildingEpoch : -1;
  }
  matches(buildings: readonly Building[]) {
    const n = buildings.length;
    if (n !== this.refs.length) return false;
    if (buildings === this.verifiedA || buildings === this.verifiedB) {
      if (stepLockDepth > 0 && this.verifiedEpoch === stepBuildingEpoch) return true;
      // Same array, same length: the simulation never reassigns list slots or moves a
      // footprint, so only standing/fallen can have changed since it was verified.
      const alive = this.alive;
      for (let i = 0; i < n; i++) if (alive[i] !== (buildings[i].hp > 0 ? 1 : 0)) return false;
      if (stepLockDepth > 0) this.verifiedEpoch = stepBuildingEpoch;
      return true;
    }
    const { refs, kinds, npcs, coords, alive } = this;
    for (let i = 0; i < n; i++) {
      const b = buildings[i];
      if (
        refs[i] !== b ||
        alive[i] !== (b.hp > 0 ? 1 : 0) ||
        kinds[i] !== b.kind ||
        coords[i * 2] !== b.x ||
        coords[i * 2 + 1] !== b.y ||
        npcs[i] !== b.npc
      )
        return false;
    }
    this.verifiedB = this.verifiedA;
    this.verifiedA = buildings;
    if (stepLockDepth > 0) this.verifiedEpoch = stepBuildingEpoch;
    return true;
  }
  /** Returns indices of buildings whose alive flag changed on the same verified array, or false if structure differs. */
  diffAlive(buildings: readonly Building[], out: number[]): boolean {
    if (buildings !== this.verifiedA && buildings !== this.verifiedB) return false;
    const n = this.refs.length;
    if (buildings.length !== n) return false;
    out.length = 0;
    const alive = this.alive;
    for (let i = 0; i < n; i++) {
      if (alive[i] !== (buildings[i].hp > 0 ? 1 : 0)) out.push(i);
    }
    return true;
  }
}

/** Result memo bound: a grid rarely lives long, but a quiet battle must not grow without end. */
export const PATH_MEMO_LIMIT = 8192;

/** One collision grid built for an exact building list, with the routes searched on it. */
interface SubtileGrid {
  size: number;
  stride: number;
  key: BuildingListSnapshot;
  blocked: Uint8Array;
  wall: Uint8Array;
  /** Bit 0 = wall, bit 1 = blocked: single-byte collision read for A* and line-of-sight. */
  cell: Uint8Array;
  /** 1-cell blocked border around `cell` so A* neighbor checks need zero bounds branches. */
  paddedCell: Uint8Array;
  /** True if any two living non-trap buildings stamped the same sub-tile (disables fast incremental clear). */
  hasOverlap: boolean;
  /** Static building routes keyed by range bucket -> 31-bit SMI (zero string allocation). */
  staticPaths: Map<number, Map<number, readonly number[]>>;
  /** Fallback routes for moving/fractional targets. */
  paths: Map<string, readonly number[]>;
  pathCount: number;
  /** Lazy wall-blocked connected components for non-attacking rubble seekers. */
  regions?: Int32Array;
  nextRegion?: number;
}
/**
 * Routes, crowd separation and movement effects alternate between a few lists every tick
 * (known, solid, jump-filtered, defender structures); each keeps its own grid instead of
 * rebuilding one shared grid whenever the caller changes. A rebuilt grid gets fresh arrays,
 * so a collision test captured earlier keeps reading the snapshot it was made from.
 */
const GRID_SLOTS = 6;
const grids: SubtileGrid[] = [];
/** At most 64 axis pairs per board size, shared across that board's collision grids. */
const goalAxes = new Map<BattleMapSize, GoalDistanceAxes>([
  [MAP_SIZE, new GoalDistanceAxes(MAP_SIZE * SUBTILES, SUBTILES, 512)],
  [FULL_MAP_SIZE, new GoalDistanceAxes(FULL_MAP_SIZE * SUBTILES, SUBTILES, 512)],
]);
/** Drop every cached grid and route (new battle or replay runner). Never needed for results. */
export function resetSubtileGrids() {
  grids.length = 0;
  for (const axes of goalAxes.values()) axes.clear();
}
const aliveDiffScratch: number[] = [];

/** Collision for the living, non-trap buildings the caller knows about. */
function gridFor(buildings: readonly Building[], mapSize: BattleMapSize): SubtileGrid {
  const SIZE = mapSize * SUBTILES;
  const first = grids[0];
  if (first && first.size === SIZE && first.key.matches(buildings)) return first;
  let incrementalSource: SubtileGrid | undefined;
  for (let i = 1; i < grids.length; i++) {
    const grid = grids[i];
    if (grid.size !== SIZE) continue;
    if (grid.key.matches(buildings)) {
      grids.splice(i, 1);
      grids.unshift(grid);
      return grid;
    }
  }
  // Fast incremental copy when only a few buildings fell on an already-verified non-overlapping grid.
  for (let i = 0; i < grids.length; i++) {
    const cand = grids[i];
    if (cand.size === SIZE && !cand.hasOverlap && cand.key.diffAlive(buildings, aliveDiffScratch)) {
      let onlyFell = aliveDiffScratch.length > 0 && aliveDiffScratch.length <= 16;
      if (onlyFell) {
        for (let k = 0; k < aliveDiffScratch.length; k++) {
          if (buildings[aliveDiffScratch[k]].hp > 0) {
            onlyFell = false;
            break;
          }
        }
      }
      if (onlyFell) {
        incrementalSource = cand;
        break;
      }
    }
  }
  if (incrementalSource) {
    const stride = incrementalSource.stride;
    const blocked = incrementalSource.blocked.slice();
    const wall = incrementalSource.wall.slice();
    const cell = incrementalSource.cell.slice();
    const paddedCell = incrementalSource.paddedCell.slice();
    for (let k = 0; k < aliveDiffScratch.length; k++) {
      const b = buildings[aliveDiffScratch[k]];
      if (isTrap(b.kind)) continue;
      const size = BUILDINGS[b.kind].size * SUBTILES;
      const edge = size === SUBTILES ? 0 : passableSubtilesAtEdge(b);
      const isWall = b.kind === 'wall';
      const target = isWall ? wall : blocked;
      const clearMask = isWall ? ~1 : ~2;
      const y0 = b.y * SUBTILES + edge,
        y1 = b.y * SUBTILES + size - edge;
      const x0 = b.x * SUBTILES + edge,
        x1 = b.x * SUBTILES + size - edge;
      for (let y = y0; y < y1; y++) {
        const row = y * SIZE;
        const pRow = (y + 1) * stride + 1;
        for (let x = x0; x < x1; x++) {
          const idx = row + x;
          target[idx] = 0;
          cell[idx] &= clearMask;
          paddedCell[pRow + x] &= clearMask;
        }
      }
    }
    const grid: SubtileGrid = {
      size: SIZE,
      stride,
      key: incrementalSource.key.cloneWithAlive(buildings, aliveDiffScratch),
      blocked,
      wall,
      cell,
      paddedCell,
      hasOverlap: false,
      staticPaths: new Map(),
      paths: new Map(),
      pathCount: 0,
    };
    grids.unshift(grid);
    if (grids.length > GRID_SLOTS) grids.pop();
    return grid;
  }
  const total = SIZE * SIZE;
  const stride = SIZE + 2;
  const blocked = new Uint8Array(total),
    wall = new Uint8Array(total),
    cell = new Uint8Array(total),
    paddedCell = new Uint8Array(stride * stride);
  // 1-cell sentinel border marked blocked (bit 1) on all four sides.
  paddedCell.fill(2, 0, stride);
  paddedCell.fill(2, (stride - 1) * stride);
  for (let y = 1; y <= SIZE; y++) {
    const row = y * stride;
    paddedCell[row] = 2;
    paddedCell[row + SIZE + 1] = 2;
  }
  let hasOverlap = false;
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    if (b.hp <= 0 || isTrap(b.kind)) continue;
    const size = BUILDINGS[b.kind].size * SUBTILES;
    const edge = size === SUBTILES ? 0 : passableSubtilesAtEdge(b);
    const isWall = b.kind === 'wall';
    const target = isWall ? wall : blocked;
    const bit = isWall ? 1 : 2;
    const y0 = b.y * SUBTILES + edge,
      y1 = b.y * SUBTILES + size - edge;
    const x0 = b.x * SUBTILES + edge,
      x1 = b.x * SUBTILES + size - edge;
    for (let y = y0; y < y1; y++) {
      const row = y * SIZE;
      const pRow = (y + 1) * stride + 1;
      for (let x = x0; x < x1; x++) {
        const idx = row + x;
        if (cell[idx] !== 0) hasOverlap = true;
        target[idx] = 1;
        cell[idx] |= bit;
        paddedCell[pRow + x] |= bit;
      }
    }
  }
  const grid: SubtileGrid = {
    size: SIZE,
    stride,
    key: new BuildingListSnapshot(buildings),
    blocked,
    wall,
    cell,
    paddedCell,
    hasOverlap,
    staticPaths: new Map(),
    paths: new Map(),
    pathCount: 0,
  };
  grids.unshift(grid);
  if (grids.length > GRID_SLOTS) grids.pop();
  return grid;
}
/** The grid the current search reads (set at the start of every search). */
let cellState: Uint8Array = new Uint8Array(CELLS),
  paddedCellState: Uint8Array = new Uint8Array(PADDED_CELLS);

/** Shared BFS queue for lazy region maps (synchronous, no reentrancy). */
const reachQueue = new Int32Array(CELLS);

/** Connected open ground, including Jump-opened walls already removed by the caller. */
export function subtileReachability(
  start: { x: number; y: number },
  buildings: readonly Building[],
  mapSize: BattleMapSize = MAP_SIZE,
) {
  return gridReachability(gridFor(buildings, mapSize), start, SUBTILES);
}

/** The whole-tile and sub-tile grids share a lazy per-component wall-blocked region map. */
export function gridReachability(
  grid: {
    blocked: Uint8Array;
    wall: Uint8Array;
    cell?: Uint8Array;
    regions?: Int32Array;
    nextRegion?: number;
    size?: number;
  },
  start: { x: number; y: number },
  resolution: 1 | 2,
) {
  const size = grid.size ?? MAP_SIZE * resolution,
    cells = size * size;
  const regions = (grid.regions ??= new Int32Array(cells));
  const gridCell = grid.cell;
  const gridBlocked = grid.blocked;
  const gridWall = grid.wall;
  const sizeMinus1 = size - 1;
  const floodFrom = (seed: number) => {
    const existing = regions[seed];
    if (existing) return existing;
    if (gridCell ? gridCell[seed] : gridBlocked[seed] || gridWall[seed]) return 0;
    const id = (grid.nextRegion = (grid.nextRegion ?? 0) + 1);
    const queue = cells <= reachQueue.length ? reachQueue : new Int32Array(cells);
    regions[seed] = id;
    let head = 0,
      tail = 1;
    queue[0] = seed;
    while (head < tail) {
      const n = queue[head++];
      const y = (n / size) | 0;
      const x = n - y * size;
      if (x < sizeMinus1) {
        const next = n + 1;
        if (!regions[next] && !(gridCell ? gridCell[next] : gridBlocked[next] || gridWall[next])) {
          regions[next] = id;
          queue[tail++] = next;
        }
      }
      if (x > 0) {
        const next = n - 1;
        if (!regions[next] && !(gridCell ? gridCell[next] : gridBlocked[next] || gridWall[next])) {
          regions[next] = id;
          queue[tail++] = next;
        }
      }
      if (y < sizeMinus1) {
        const next = n + size;
        if (!regions[next] && !(gridCell ? gridCell[next] : gridBlocked[next] || gridWall[next])) {
          regions[next] = id;
          queue[tail++] = next;
        }
      }
      if (y > 0) {
        const next = n - size;
        if (!regions[next] && !(gridCell ? gridCell[next] : gridBlocked[next] || gridWall[next])) {
          regions[next] = id;
          queue[tail++] = next;
        }
      }
    }
    return id;
  };
  const sx = Math.max(0, Math.min(size - 1, Math.floor(start.x * resolution))),
    sy = Math.max(0, Math.min(size - 1, Math.floor(start.y * resolution)));
  let region = floodFrom(sy * size + sx);
  // Jump coverage can end with a body on a wall. Let it leave for the closest
  // adjacent open region, without treating a chain of wall cells as walkable.
  if (!region) {
    let best = Infinity;
    for (let d = 0; d < 4; d++) {
      const x = sx + (d === 0 ? 1 : d === 1 ? -1 : 0),
        y = sy + (d === 2 ? 1 : d === 3 ? -1 : 0);
      if (x < 0 || y < 0 || x >= size || y >= size) continue;
      const adjRegion = floodFrom(y * size + x);
      if (!adjRegion) continue;
      const dx = (x + 0.5) / resolution - start.x,
        dy = (y + 0.5) / resolution - start.y,
        distance = dx * dx + dy * dy;
      if (distance < best) {
        best = distance;
        region = adjRegion;
      }
    }
  }
  return (target: Pick<Building, 'kind' | 'x' | 'y'>) => {
    if (!region) return false;
    const width = BUILDINGS[target.kind].size,
      x0 = Math.max(0, Math.floor(target.x * resolution)),
      y0 = Math.max(0, Math.floor(target.y * resolution)),
      x1 = Math.min(size, Math.ceil((target.x + width) * resolution)),
      y1 = Math.min(size, Math.ceil((target.y + width) * resolution));
    for (let y = y0; y < y1; y++) {
      const row = y * size;
      for (let x = x0; x < x1; x++) if (regions[row + x] === region) return true;
    }
    return false;
  };
}

/**
 * Point collision for ground movement (crowd separation, pushback, vortex pulls): any
 * standing non-trap footprint sub-tile, walls included. Shares the route grid for the list.
 */
export function subtileSolid(buildings: readonly Building[], mapSize: BattleMapSize = MAP_SIZE) {
  const grid = gridFor(buildings, mapSize);
  const SIZE = grid.size;
  const solidCell = grid.cell;
  return (x: number, y: number) => {
    const n = Math.floor(y * SUBTILES) * SIZE + Math.floor(x * SUBTILES);
    // Out-of-grid indices read undefined: not solid, exactly like the old Set lookup.
    return solidCell[n] >= 1;
  };
}
/** Direct access to the shared sub-tile cell mask for tight loops like crowd separation. */
export function subtileCellGrid(buildings: readonly Building[], mapSize: BattleMapSize = MAP_SIZE) {
  const grid = gridFor(buildings, mapSize);
  return { size: grid.size, cell: grid.cell };
}

// Reused search buffers: pathfinding is synchronous and each call resets what it reads.
// Packed 8-byte per-node state in one Int32Array keeps stamp, cost2, firstOrd, closed bit
// and prev pointer in a single cache line:
//   ns[p << 1]       = (generation << 16) | cost2
//   ns[(p << 1) | 1] = (closedBit) | (firstOrd << 14) | prev
// Lazy deletion on decrease-key (<0.05% of pushes) eliminates the random-write position[] array.
const nodeState = new Int32Array(PADDED_CELLS * 2);
let epoch = 0;

/**
 * Hot/cold bucketed priority queue (radix calendar queue + tiny binary hot min-heap):
 * - Cold buckets partition `score` into exact 1/64-tile strips above `baseF` using O(1)
 *   intrusive linked lists and a 64-word (256-byte) bitmask, so high-f nodes (like walls at
 *   +3.5) never touch the heap at all.
 * - Because multiplying by 64 is an exact IEEE-754 exponent shift, `floor((score - baseF) * 64)`
 *   is strictly monotonic in `score`: every hot entry has `score < every cold entry`, preserving
 *   exact IEEE-754 `(score, order)` tie-breaking with zero floating-point boundary checks.
 */
const BUCKET_COUNT = 1024;
const BUCKET_WORDS = BUCKET_COUNT >> 5;
const BUCKET_SCALE = 64;
const heapPri = new Float64Array(PADDED_CELLS * 4);
const heapMeta = new Int32Array(PADDED_CELLS * 4);
const bucketMask = new Uint32Array(BUCKET_WORDS);
let lastMaxBucketWord = BUCKET_WORDS - 1;
const bucketHead = new Int32Array(BUCKET_COUNT);
const poolPri = new Float64Array(PADDED_CELLS * 4);
const poolMeta = new Int32Array(PADDED_CELLS * 4);
const poolNext = new Int32Array(PADDED_CELLS * 4);

/** Board coordinates indexed by padded cell index `(row + 1) * (size + 2) + (col + 1)`. */
function searchGeometry(size: number) {
  const stride = size + 2;
  const x = new Uint8Array(stride * stride);
  const y = new Uint8Array(stride * stride);
  for (let row = 0; row < size; row++)
    for (let col = 0; col < size; col++) {
      const cell = (row + 1) * stride + (col + 1);
      x[cell] = col;
      y[cell] = row;
    }
  return { x, y };
}
const homeSearchGeometry = searchGeometry(MAP_SIZE * SUBTILES);
const fullSearchGeometry = searchGeometry(FULL_MAP_SIZE * SUBTILES);

/** `LogicPathFinderNew.IsLineOfSightClearImpl`: a 4-connected sub-tile walk; walls collide. */
function sightLine(xA: number, yA: number, xB: number, yB: number, SIZE: number) {
  const directionX = xB > xA ? 1 : -1,
    directionY = yB > yA ? 1 : -1,
    distanceX = Math.abs(xB - xA),
    distanceY = Math.abs(yB - yA);
  let direction = distanceX - distanceY;
  for (let i = distanceX + distanceY, x = xA, y = yA; i >= 0; i--) {
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE || cellState[y * SIZE + x] !== 0)
      return false;
    if (direction > 0) {
      direction -= distanceY * 2;
      x += directionX;
    } else {
      direction += distanceX * 2;
      y += directionY;
    }
  }
  return true;
}

/** `LogicPathFinderNew.IsLineOfSightClear`: the sight line and both lines one sub-tile over. */
function lineOfSight(xA: number, yA: number, xB: number, yB: number, SIZE: number) {
  const directionX = Math.sign(xB - xA),
    directionY = Math.sign(yB - yA);
  return (
    sightLine(xA, yA, xB, yB, SIZE) &&
    sightLine(xA + directionX, yA, xB, yB - directionY, SIZE) &&
    sightLine(xA, yA + directionY, xB - directionX, yB, SIZE)
  );
}

/**
 * The legacy A* (stable heap, first-in ties, wall break-through cost, in-range goal and short
 * melee approach) on sub-tiles. Costs stay in tile units: a step is half a tile and crossing a
 * wall tile costs the same seven tiles as before. When the client's sight-line test between the
 * start and goal sub-tiles is clear, the route is the goal point alone.
 */
export function findSubtilePath(
  start: { x: number; y: number },
  target: Building | { x: number; y: number },
  buildings: readonly Building[],
  range: number,
  blockWalls = false,
  mapSize: BattleMapSize = MAP_SIZE,
): { x: number; y: number }[] {
  const grid = gridFor(buildings, mapSize);
  const SIZE = grid.size;
  cellState = grid.cell;
  paddedCellState = grid.paddedCell;
  const sx = Math.max(0, Math.min(SIZE - 1, Math.floor(start.x * SUBTILES))),
    sy = Math.max(0, Math.min(SIZE - 1, Math.floor(start.y * SUBTILES))),
    first = sy * SIZE + sx;
  const goalSize = 'kind' in target && target.kind in BUILDINGS ? BUILDINGS[target.kind].size : 0;
  const tx = target.x,
    ty = target.y;
  // The start point matters only through its cell and whether it is already in range.
  const far =
    distance2D(Math.max(tx - start.x, 0, start.x - tx - goalSize), Math.max(ty - start.y, 0, start.y - ty - goalSize)) >
    range;
  if (
    goalSize > 0 &&
    goalSize < 8 &&
    (tx | 0) === tx &&
    (ty | 0) === ty &&
    tx >= 0 &&
    tx < 64 &&
    ty >= 0 &&
    ty < 64
  ) {
    const rangeKey = blockWalls ? -range - 1 : range;
    let bucket = grid.staticPaths.get(rangeKey);
    const smiKey = (first << 16) | (tx << 10) | (ty << 4) | (goalSize << 1) | (far ? 1 : 0);
    if (bucket) {
      const known = bucket.get(smiKey);
      if (known) return unpackPath(known);
    }
    const path = searchSubtilePath(sx, sy, tx, ty, goalSize, range, far, blockWalls, mapSize);
    if (grid.pathCount >= PATH_MEMO_LIMIT) {
      grid.staticPaths.clear();
      grid.paths.clear();
      grid.pathCount = 0;
      bucket = undefined;
    }
    if (!bucket) {
      bucket = new Map();
      grid.staticPaths.set(rangeKey, bucket);
    }
    bucket.set(smiKey, packPath(path));
    grid.pathCount++;
    return path;
  }
  const key = `${first},${tx},${ty},${goalSize},${range},${far ? 1 : 0}${blockWalls ? ',solid' : ''}`;
  const known = grid.paths.get(key);
  if (known) return unpackPath(known);
  const path = searchSubtilePath(sx, sy, tx, ty, goalSize, range, far, blockWalls, mapSize);
  if (grid.pathCount >= PATH_MEMO_LIMIT) {
    grid.staticPaths.clear();
    grid.paths.clear();
    grid.pathCount = 0;
  }
  grid.paths.set(key, packPath(path));
  grid.pathCount++;
  return path;
}
const EMPTY_PACKED_PATH: readonly number[] = [];
/** Memo coordinates retain double precision without retaining waypoint objects. */
function packPath(path: readonly { x: number; y: number }[]) {
  if (!path.length) return EMPTY_PACKED_PATH;
  if (path.length === 1) return [path[0].x, path[0].y];
  const packed = new Array<number>(path.length * 2);
  for (let i = 0; i < path.length; i++) {
    packed[i * 2] = path[i].x;
    packed[i * 2 + 1] = path[i].y;
  }
  return packed;
}
/** Waypoints are fresh objects per caller: units shift and compare them by identity. */
function unpackPath(path: readonly number[]) {
  if (path.length === 2) return [{ x: path[0], y: path[1] }];
  const copy = new Array<{ x: number; y: number }>(path.length / 2);
  for (let i = 0; i < copy.length; i++) copy[i] = { x: path[i * 2], y: path[i * 2 + 1] };
  return copy;
}
function searchSubtilePath(
  sx: number,
  sy: number,
  targetX: number,
  targetY: number,
  goalSize: number,
  range: number,
  far: boolean,
  blockWalls: boolean,
  mapSize: BattleMapSize,
): { x: number; y: number }[] {
  const SIZE = mapSize * SUBTILES;
  const stride = SIZE + 2;
  const step = 1 / SUBTILES;
  const axes = goalSize ? goalAxes.get(mapSize)!.get(targetX, targetY, goalSize) : undefined;
  const startHx = (sx + 0.5) * 0.5,
    startHy = (sy + 0.5) * 0.5;
  const startH = axes
    ? Math.sqrt(axes.x[sx] + axes.y[sy])
    : distance2D(
        Math.max(targetX - startHx, 0, startHx - targetX - goalSize),
        Math.max(targetY - startHy, 0, startHy - targetY - goalSize),
      );
  if (startH <= range) return far ? [{ x: startHx, y: startHy }] : [];

  const { x: columns, y: rows } = mapSize === MAP_SIZE ? homeSearchGeometry : fullSearchGeometry;
  if (epoch === 0x7ffe) {
    nodeState.fill(0);
    epoch = 0;
  }
  const genHi = ++epoch << 16;
  const ns = nodeState;
  const hPri = heapPri,
    hMeta = heapMeta;
  const bMask = bucketMask,
    bHead = bucketHead;
  const pPri = poolPri,
    pMeta = poolMeta,
    pNext = poolNext;
  bMask.fill(0, 0, lastMaxBucketWord + 1);
  let maxBucketWord = 0;
  let poolTop = 0;
  const baseF = startH;
  let curBucket = 0;
  let hotBound = 1;
  const cells = paddedCellState;
  const blockMask = blockWalls ? 3 : 2;
  // An approach point inside this cell is less than one step from its center and at
  // most max(0, range) from the goal. Farther centers cannot contain that endpoint.
  // Use a whole step rather than the half-diagonal to leave room at cell boundaries.
  const approachLimit = Math.max(0, range) + step;
  const rangeSqLow = Math.max(0, range - 1e-12) ** 2;
  const rangeSqHigh = (range + 1e-12) ** 2;
  const checkSq = range < 0.5 ? (approachLimit + 1e-12) ** 2 : rangeSqHigh;
  const pFirst = (sy + 1) * stride + (sx + 1);
  ns[pFirst << 1] = genHi;
  ns[(pFirst << 1) | 1] = pFirst;
  hPri[0] = startH;
  hMeta[0] = pFirst;
  let size = 1;
  let sequence = 1;
  let goal = -1;
  let approach: { x: number; y: number } | undefined;

  if (axes) {
    const axesX = axes.x;
    const axesY = axes.y;
    for (;;) {
      let curMeta: number;
      if (size === 0) {
        let w = (curBucket + 1) >> 5;
        let bits = w <= maxBucketWord ? bMask[w] & (-1 << ((curBucket + 1) & 31)) : 0;
        while (bits === 0) {
          w++;
          if (w > maxBucketWord) break;
          bits = bMask[w];
        }
        if (bits === 0) break;
        const lowBit = bits & -bits;
        bMask[w] ^= lowBit;
        curBucket = (w << 5) + (31 - Math.clz32(lowBit));
        hotBound = curBucket < BUCKET_COUNT - 1 ? curBucket + 1 : Infinity;
        let idx = bHead[curBucket];
        const nextIdx = pNext[idx];
        if (nextIdx === -1) {
          // Single-entry bucket: pop directly without touching the hot heap.
          curMeta = pMeta[idx];
        } else if (pNext[nextIdx] === -1) {
          // Two-entry bucket: single compare avoids heap sift altogether.
          const p0 = pPri[idx],
            m0 = pMeta[idx];
          const p1 = pPri[nextIdx],
            m1 = pMeta[nextIdx];
          if (p0 < p1 || (p0 === p1 && m0 < m1)) {
            curMeta = m0;
            hPri[0] = p1;
            hMeta[0] = m1;
          } else {
            curMeta = m1;
            hPri[0] = p0;
            hMeta[0] = m0;
          }
          size = 1;
        } else {
          // Drain cold bucket into the hot binary min-heap.
          hPri[0] = pPri[idx];
          hMeta[0] = pMeta[idx];
          size = 1;
          idx = nextIdx;
          do {
            const sp = pPri[idx];
            const sm = pMeta[idx];
            let at = size++;
            while (at > 0) {
              const parent = (at - 1) >> 1;
              const aboveP = hPri[parent];
              if (sp > aboveP || (sp === aboveP && sm >= hMeta[parent])) break;
              hPri[at] = aboveP;
              hMeta[at] = hMeta[parent];
              at = parent;
            }
            hPri[at] = sp;
            hMeta[at] = sm;
            idx = pNext[idx];
          } while (idx !== -1);
          curMeta = hMeta[0];
          size--;
          if (size) {
            const lastPri = hPri[size],
              lastMeta = hMeta[size];
            let at = 0;
            for (;;) {
              let child = (at << 1) + 1;
              if (child >= size) break;
              let bestPri = hPri[child],
                bestMeta = hMeta[child];
              const right = child + 1;
              if (right < size) {
                const rp = hPri[right];
                if (rp < bestPri || (rp === bestPri && hMeta[right] < bestMeta)) {
                  child = right;
                  bestPri = rp;
                  bestMeta = hMeta[right];
                }
              }
              if (bestPri > lastPri || (bestPri === lastPri && bestMeta >= lastMeta)) break;
              hPri[at] = bestPri;
              hMeta[at] = bestMeta;
              at = child;
            }
            hPri[at] = lastPri;
            hMeta[at] = lastMeta;
          }
        }
      } else {
        curMeta = hMeta[0];
        size--;
        if (size) {
          const lastPri = hPri[size],
            lastMeta = hMeta[size];
          let at = 0;
          for (;;) {
            let child = (at << 1) + 1;
            if (child >= size) break;
            let bestPri = hPri[child],
              bestMeta = hMeta[child];
            const right = child + 1;
            if (right < size) {
              const rp = hPri[right];
              if (rp < bestPri || (rp === bestPri && hMeta[right] < bestMeta)) {
                child = right;
                bestPri = rp;
                bestMeta = hMeta[right];
              }
            }
            if (bestPri > lastPri || (bestPri === lastPri && bestMeta >= lastMeta)) break;
            hPri[at] = bestPri;
            hMeta[at] = bestMeta;
            at = child;
          }
          hPri[at] = lastPri;
          hMeta[at] = lastMeta;
        }
      }
      const current = curMeta & 0x3fff;
      const ci = current << 1;
      const cw1 = ns[ci | 1];
      if (cw1 < 0) continue;
      ns[ci | 1] = cw1 | -0x80000000;
      const base2 = ns[ci] & 0xffff;
      const cx = columns[current],
        cy = rows[current];
      const axCur = axesX[cx],
        ayCur = axesY[cy];
      const curH2 = axCur + ayCur;
      if (curH2 <= checkSq) {
        if (curH2 <= rangeSqLow || (curH2 <= rangeSqHigh && Math.sqrt(curH2) <= range)) {
          goal = current;
          break;
        }
        if (range < 0.5 && (cells[current] & 2) === 0 && Math.sqrt(curH2) <= approachLimit) {
          const hx = (cx + 0.5) * 0.5,
            hy = (cy + 0.5) * 0.5;
          const s = goalSize;
          const tx = Math.max(targetX, Math.min(hx, targetX + s));
          const ty = Math.max(targetY, Math.min(hy, targetY + s));
          const dx = hx - tx,
            dy = hy - ty,
            distance = distance2D(dx, dy);
          if (distance <= 1e-9) {
            goal = current;
            break;
          }
          const reach = Math.max(0, range - 1e-6);
          const point = { x: tx + (dx * reach) / distance, y: ty + (dy * reach) / distance };
          if (Math.floor(point.x * SUBTILES) === cx && Math.floor(point.y * SUBTILES) === cy) {
            approach = point;
            goal = current;
            break;
          }
        }
      }

      // Unrolled neighbours in the exact original DIRS order: +x, -x, +y, -y.
      let n = current + 1;
      let st = cells[n];
      if ((st & blockMask) === 0) {
        const next2 = base2 + (st & 1 ? 7 : 1);
        const ni = n << 1;
        const w0 = ns[ni];
        let meta = -1;
        if ((w0 & 0x7fff0000) !== genHi) {
          ns[ni] = genHi | next2;
          const ordShift = sequence++ << 14;
          ns[ni | 1] = ordShift | current;
          meta = ordShift | n;
        } else {
          const w1 = ns[ni | 1];
          if (w1 >= 0 && next2 < (w0 & 0xffff)) {
            ns[ni] = genHi | next2;
            const ordShift = w1 & 0x0fffc000;
            ns[ni | 1] = ordShift | current;
            meta = ordShift | n;
          }
        }
        if (meta >= 0) {
          const score = next2 * 0.5 + Math.sqrt(axesX[cx + 1] + ayCur);
          const scaled = (score - baseF) * BUCKET_SCALE;
          if (scaled < hotBound) {
            let at = size++;
            while (at > 0) {
              const parent = (at - 1) >> 1;
              const aboveP = hPri[parent];
              if (score > aboveP || (score === aboveP && meta >= hMeta[parent])) break;
              hPri[at] = aboveP;
              hMeta[at] = hMeta[parent];
              at = parent;
            }
            hPri[at] = score;
            hMeta[at] = meta;
          } else {
            const b = scaled >= BUCKET_COUNT ? BUCKET_COUNT - 1 : scaled | 0;
            const idx = poolTop++;
            pPri[idx] = score;
            pMeta[idx] = meta;
            const bw = b >> 5;
            if (bw > maxBucketWord) maxBucketWord = bw;
            const bit = 1 << (b & 31);
            if (bMask[bw] & bit) pNext[idx] = bHead[b];
            else {
              bMask[bw] |= bit;
              pNext[idx] = -1;
            }
            bHead[b] = idx;
          }
        }
      }

      n = current - 1;
      st = cells[n];
      if ((st & blockMask) === 0) {
        const next2 = base2 + (st & 1 ? 7 : 1);
        const ni = n << 1;
        const w0 = ns[ni];
        let meta = -1;
        if ((w0 & 0x7fff0000) !== genHi) {
          ns[ni] = genHi | next2;
          const ordShift = sequence++ << 14;
          ns[ni | 1] = ordShift | current;
          meta = ordShift | n;
        } else {
          const w1 = ns[ni | 1];
          if (w1 >= 0 && next2 < (w0 & 0xffff)) {
            ns[ni] = genHi | next2;
            const ordShift = w1 & 0x0fffc000;
            ns[ni | 1] = ordShift | current;
            meta = ordShift | n;
          }
        }
        if (meta >= 0) {
          const score = next2 * 0.5 + Math.sqrt(axesX[cx - 1] + ayCur);
          const scaled = (score - baseF) * BUCKET_SCALE;
          if (scaled < hotBound) {
            let at = size++;
            while (at > 0) {
              const parent = (at - 1) >> 1;
              const aboveP = hPri[parent];
              if (score > aboveP || (score === aboveP && meta >= hMeta[parent])) break;
              hPri[at] = aboveP;
              hMeta[at] = hMeta[parent];
              at = parent;
            }
            hPri[at] = score;
            hMeta[at] = meta;
          } else {
            const b = scaled >= BUCKET_COUNT ? BUCKET_COUNT - 1 : scaled | 0;
            const idx = poolTop++;
            pPri[idx] = score;
            pMeta[idx] = meta;
            const bw = b >> 5;
            if (bw > maxBucketWord) maxBucketWord = bw;
            const bit = 1 << (b & 31);
            if (bMask[bw] & bit) pNext[idx] = bHead[b];
            else {
              bMask[bw] |= bit;
              pNext[idx] = -1;
            }
            bHead[b] = idx;
          }
        }
      }

      n = current + stride;
      st = cells[n];
      if ((st & blockMask) === 0) {
        const next2 = base2 + (st & 1 ? 7 : 1);
        const ni = n << 1;
        const w0 = ns[ni];
        let meta = -1;
        if ((w0 & 0x7fff0000) !== genHi) {
          ns[ni] = genHi | next2;
          const ordShift = sequence++ << 14;
          ns[ni | 1] = ordShift | current;
          meta = ordShift | n;
        } else {
          const w1 = ns[ni | 1];
          if (w1 >= 0 && next2 < (w0 & 0xffff)) {
            ns[ni] = genHi | next2;
            const ordShift = w1 & 0x0fffc000;
            ns[ni | 1] = ordShift | current;
            meta = ordShift | n;
          }
        }
        if (meta >= 0) {
          const score = next2 * 0.5 + Math.sqrt(axCur + axesY[cy + 1]);
          const scaled = (score - baseF) * BUCKET_SCALE;
          if (scaled < hotBound) {
            let at = size++;
            while (at > 0) {
              const parent = (at - 1) >> 1;
              const aboveP = hPri[parent];
              if (score > aboveP || (score === aboveP && meta >= hMeta[parent])) break;
              hPri[at] = aboveP;
              hMeta[at] = hMeta[parent];
              at = parent;
            }
            hPri[at] = score;
            hMeta[at] = meta;
          } else {
            const b = scaled >= BUCKET_COUNT ? BUCKET_COUNT - 1 : scaled | 0;
            const idx = poolTop++;
            pPri[idx] = score;
            pMeta[idx] = meta;
            const bw = b >> 5;
            if (bw > maxBucketWord) maxBucketWord = bw;
            const bit = 1 << (b & 31);
            if (bMask[bw] & bit) pNext[idx] = bHead[b];
            else {
              bMask[bw] |= bit;
              pNext[idx] = -1;
            }
            bHead[b] = idx;
          }
        }
      }

      n = current - stride;
      st = cells[n];
      if ((st & blockMask) === 0) {
        const next2 = base2 + (st & 1 ? 7 : 1);
        const ni = n << 1;
        const w0 = ns[ni];
        let meta = -1;
        if ((w0 & 0x7fff0000) !== genHi) {
          ns[ni] = genHi | next2;
          const ordShift = sequence++ << 14;
          ns[ni | 1] = ordShift | current;
          meta = ordShift | n;
        } else {
          const w1 = ns[ni | 1];
          if (w1 >= 0 && next2 < (w0 & 0xffff)) {
            ns[ni] = genHi | next2;
            const ordShift = w1 & 0x0fffc000;
            ns[ni | 1] = ordShift | current;
            meta = ordShift | n;
          }
        }
        if (meta >= 0) {
          const score = next2 * 0.5 + Math.sqrt(axCur + axesY[cy - 1]);
          const scaled = (score - baseF) * BUCKET_SCALE;
          if (scaled < hotBound) {
            let at = size++;
            while (at > 0) {
              const parent = (at - 1) >> 1;
              const aboveP = hPri[parent];
              if (score > aboveP || (score === aboveP && meta >= hMeta[parent])) break;
              hPri[at] = aboveP;
              hMeta[at] = hMeta[parent];
              at = parent;
            }
            hPri[at] = score;
            hMeta[at] = meta;
          } else {
            const b = scaled >= BUCKET_COUNT ? BUCKET_COUNT - 1 : scaled | 0;
            const idx = poolTop++;
            pPri[idx] = score;
            pMeta[idx] = meta;
            const bw = b >> 5;
            if (bw > maxBucketWord) maxBucketWord = bw;
            const bit = 1 << (b & 31);
            if (bMask[bw] & bit) pNext[idx] = bHead[b];
            else {
              bMask[bw] |= bit;
              pNext[idx] = -1;
            }
            bHead[b] = idx;
          }
        }
      }
    }
    lastMaxBucketWord = maxBucketWord;
  } else {
    const checkBound = approachLimit + 1e-9;
    while (size) {
      const curMeta = hMeta[0];
      const curF = hPri[0];
      size--;
      if (size) {
        const lastPri = hPri[size],
          lastMeta = hMeta[size];
        let at = 0;
        for (;;) {
          const c0 = (at << 2) + 1;
          if (c0 >= size) break;
          let best = c0;
          let bestPri = hPri[c0];
          let bestMeta = hMeta[c0];
          if (c0 + 3 < size) {
            const p1 = hPri[c0 + 1];
            if (p1 < bestPri || (p1 === bestPri && hMeta[c0 + 1] < bestMeta)) {
              best = c0 + 1;
              bestPri = p1;
              bestMeta = hMeta[c0 + 1];
            }
            const p2 = hPri[c0 + 2];
            if (p2 < bestPri || (p2 === bestPri && hMeta[c0 + 2] < bestMeta)) {
              best = c0 + 2;
              bestPri = p2;
              bestMeta = hMeta[c0 + 2];
            }
            const p3 = hPri[c0 + 3];
            if (p3 < bestPri || (p3 === bestPri && hMeta[c0 + 3] < bestMeta)) {
              best = c0 + 3;
              bestPri = p3;
              bestMeta = hMeta[c0 + 3];
            }
          } else {
            for (let c = c0 + 1; c < size; c++) {
              const cp = hPri[c];
              if (cp < bestPri || (cp === bestPri && hMeta[c] < bestMeta)) {
                best = c;
                bestPri = cp;
                bestMeta = hMeta[c];
              }
            }
          }
          if (bestPri > lastPri || (bestPri === lastPri && bestMeta >= lastMeta)) break;
          hPri[at] = bestPri;
          hMeta[at] = bestMeta;
          at = best;
        }
        hPri[at] = lastPri;
        hMeta[at] = lastMeta;
      }
      const current = curMeta & 0x3fff;
      const ci = current << 1;
      const cw1 = ns[ci | 1];
      if (cw1 < 0) continue;
      ns[ci | 1] = cw1 | -0x80000000;
      const base2 = ns[ci] & 0xffff;
      const cx = columns[current],
        cy = rows[current];
      if (curF - base2 * 0.5 <= checkBound) {
        const hx = (cx + 0.5) * 0.5,
          hy = (cy + 0.5) * 0.5;
        const curH = distance2D(
          Math.max(targetX - hx, 0, hx - targetX - goalSize),
          Math.max(targetY - hy, 0, hy - targetY - goalSize),
        );
        if (curH <= range) {
          goal = current;
          break;
        }
        if (range < 0.5 && curH <= approachLimit && (cells[current] & 2) === 0) {
          const s = goalSize;
          const tx = Math.max(targetX, Math.min(hx, targetX + s));
          const ty = Math.max(targetY, Math.min(hy, targetY + s));
          const dx = hx - tx,
            dy = hy - ty,
            distance = distance2D(dx, dy);
          if (distance <= 1e-9) {
            goal = current;
            break;
          }
          const reach = Math.max(0, range - 1e-6);
          const point = { x: tx + (dx * reach) / distance, y: ty + (dy * reach) / distance };
          if (Math.floor(point.x * SUBTILES) === cx && Math.floor(point.y * SUBTILES) === cy) {
            approach = point;
            goal = current;
            break;
          }
        }
      }
      for (let d = 0; d < 4; d++) {
        let n: number, nx: number, ny: number;
        if (d === 0) {
          n = current + 1;
          nx = cx + 1;
          ny = cy;
        } else if (d === 1) {
          n = current - 1;
          nx = cx - 1;
          ny = cy;
        } else if (d === 2) {
          n = current + stride;
          nx = cx;
          ny = cy + 1;
        } else {
          n = current - stride;
          nx = cx;
          ny = cy - 1;
        }
        const st = cells[n];
        if (st & blockMask) continue;
        const next2 = base2 + (st & 1 ? 7 : 1);
        const ni = n << 1;
        const w0 = ns[ni];
        if ((w0 & 0x7fff0000) !== genHi) {
          ns[ni] = genHi | next2;
          const ordShift = sequence++ << 14;
          ns[ni | 1] = ordShift | current;
          const px = (nx + 0.5) * 0.5,
            py = (ny + 0.5) * 0.5;
          const dx = Math.max(targetX - px, 0, px - targetX - goalSize);
          const dy = Math.max(targetY - py, 0, py - targetY - goalSize);
          const score = next2 * 0.5 + Math.sqrt(dx * dx + dy * dy);
          const meta = ordShift | n;
          let at = size++;
          while (at > 0) {
            const parent = (at - 1) >> 2;
            const aboveP = hPri[parent];
            if (score > aboveP || (score === aboveP && meta >= hMeta[parent])) break;
            hPri[at] = aboveP;
            hMeta[at] = hMeta[parent];
            at = parent;
          }
          hPri[at] = score;
          hMeta[at] = meta;
        } else {
          const w1 = ns[ni | 1];
          if (w1 >= 0 && next2 < (w0 & 0xffff)) {
            ns[ni] = genHi | next2;
            const ordShift = w1 & 0x0fffc000;
            ns[ni | 1] = ordShift | current;
            const px = (nx + 0.5) * 0.5,
              py = (ny + 0.5) * 0.5;
            const dx = Math.max(targetX - px, 0, px - targetX - goalSize);
            const dy = Math.max(targetY - py, 0, py - targetY - goalSize);
            const score = next2 * 0.5 + Math.sqrt(dx * dx + dy * dy);
            const meta = ordShift | n;
            let at = size++;
            while (at > 0) {
              const parent = (at - 1) >> 2;
              const aboveP = hPri[parent];
              if (score > aboveP || (score === aboveP && meta >= hMeta[parent])) break;
              hPri[at] = aboveP;
              hMeta[at] = hMeta[parent];
              at = parent;
            }
            hPri[at] = score;
            hMeta[at] = meta;
          }
        }
      }
    }
  }
  if (goal < 0) return [];
  // `LogicPathFinderNew.FindPath`: a clear sight line replaces the searched route with a single
  // straight walk to its end point, so open ground is crossed directly rather than in steps.
  const gx = columns[goal],
    gy = rows[goal];
  const goalPoint = { x: (gx + 0.5) * 0.5, y: (gy + 0.5) * 0.5 };
  if (goal !== pFirst && lineOfSight(sx, sy, gx, gy, SIZE)) return [approach ?? goalPoint];
  const path = [];
  while (goal !== pFirst) {
    path.push({ x: (columns[goal] + 0.5) * 0.5, y: (rows[goal] + 0.5) * 0.5 });
    goal = ns[(goal << 1) | 1] & 0x3fff;
  }
  path.reverse();
  if (approach) path.push(approach);
  return path;
}

/**
 * Ground collision cells for movement effects (vortex carry, pushback). Version-44 native
 * campaign battles use sub-tile building collision; every other battle keeps whole-tile
 * footprints. `cell` identifies the collision cell so a unit already inside one may leave it.
 */
export function groundCollision(
  battle: { nativeSubtiles?: true; boardSize?: BattleMapSize },
  buildings: readonly Building[],
): GroundCollision {
  const mapSize = battleMapSize(battle);
  const SIZE = mapSize * SUBTILES;
  if (battle.nativeSubtiles) {
    const solid = subtileSolid(buildings, mapSize);
    return {
      mapSize,
      cell: (x: number, y: number) => Math.floor(y * SUBTILES) * SIZE + Math.floor(x * SUBTILES),
      solid,
    };
  }
  const tiles = new Set<number>();
  for (const b of buildings)
    if (b.hp > 0 && !isTrap(b.kind)) {
      const size = BUILDINGS[b.kind].size;
      for (let x = b.x; x < b.x + size; x++)
        for (let y = b.y; y < b.y + size; y++) tiles.add(y * mapSize + x);
    }
  const cell = (x: number, y: number) => Math.floor(y) * mapSize + Math.floor(x);
  return { mapSize, cell, solid: (x: number, y: number) => tiles.has(cell(x, y)) };
}
export interface GroundCollision {
  mapSize?: BattleMapSize;
  cell: (x: number, y: number) => number;
  solid: (x: number, y: number) => boolean;
}
