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
  constructor(buildings: readonly Building[]) {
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
  }
  /** The last two array objects fully verified against this snapshot. */
  private verifiedA: readonly Building[] | null = null;
  private verifiedB: readonly Building[] | null = null;
  matches(buildings: readonly Building[]) {
    const n = buildings.length;
    if (n !== this.refs.length) return false;
    const { refs, kinds, npcs, coords, alive } = this;
    if (buildings === this.verifiedA || buildings === this.verifiedB) {
      // Same array, same length: the simulation never reassigns list slots or moves a
      // footprint, so only standing/fallen can have changed since it was verified.
      for (let i = 0; i < n; i++) if (alive[i] !== (buildings[i].hp > 0 ? 1 : 0)) return false;
      return true;
    }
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
    return true;
  }
}

/** Result memo bound: a grid rarely lives long, but a quiet battle must not grow without end. */
export const PATH_MEMO_LIMIT = 8192;

/** One collision grid built for an exact building list, with the routes searched on it. */
interface SubtileGrid {
  size: number;
  key: BuildingListSnapshot;
  blocked: Uint8Array;
  wall: Uint8Array;
  /** Bit 0 = wall, bit 1 = blocked: single-byte collision read for A* and line-of-sight. */
  cell: Uint8Array;
  /** Exact search results by (start cell, goal, range): A* is a pure function of these. */
  paths: Map<string, readonly number[]>;
  /** Lazy wall-blocked connected components for non-attacking rubble seekers. */
  regions?: Int32Array;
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
  [MAP_SIZE, new GoalDistanceAxes(MAP_SIZE * SUBTILES, SUBTILES)],
  [FULL_MAP_SIZE, new GoalDistanceAxes(FULL_MAP_SIZE * SUBTILES, SUBTILES)],
]);
/** Drop every cached grid and route (new battle or replay runner). Never needed for results. */
export function resetSubtileGrids() {
  grids.length = 0;
  for (const axes of goalAxes.values()) axes.clear();
}
/** Collision for the living, non-trap buildings the caller knows about. */
function gridFor(buildings: readonly Building[], mapSize: BattleMapSize): SubtileGrid {
  const SIZE = mapSize * SUBTILES;
  const first = grids[0];
  if (first && first.size === SIZE && first.key.matches(buildings)) return first;
  for (let i = 1; i < grids.length; i++) {
    const grid = grids[i];
    if (grid.size !== SIZE || !grid.key.matches(buildings)) continue;
    grids.splice(i, 1);
    grids.unshift(grid);
    return grid;
  }
  const total = SIZE * SIZE;
  const blocked = new Uint8Array(total),
    wall = new Uint8Array(total),
    cell = new Uint8Array(total);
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
      for (let x = x0; x < x1; x++) {
        const idx = row + x;
        target[idx] = 1;
        cell[idx] |= bit;
      }
    }
  }
  const grid: SubtileGrid = {
    size: SIZE,
    key: new BuildingListSnapshot(buildings),
    blocked,
    wall,
    cell,
    paths: new Map(),
  };
  grids.unshift(grid);
  if (grids.length > GRID_SLOTS) grids.pop();
  return grid;
}
/** The grid the current search reads (set at the start of every search). */
let blocked: Uint8Array = new Uint8Array(CELLS),
  cellState: Uint8Array = new Uint8Array(CELLS);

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

/** The whole-tile and sub-tile grids share a lazy wall-blocked region map. */
export function gridReachability(
  grid: { blocked: Uint8Array; wall: Uint8Array; cell?: Uint8Array; regions?: Int32Array; size?: number },
  start: { x: number; y: number },
  resolution: 1 | 2,
) {
  const size = grid.size ?? MAP_SIZE * resolution,
    cells = size * size;
  if (!grid.regions) {
    const regions = new Int32Array(cells);
    const queue = cells <= reachQueue.length ? reachQueue : new Int32Array(cells);
    const gridCell = grid.cell;
    const gridBlocked = grid.blocked;
    const gridWall = grid.wall;
    const sizeMinus1 = size - 1;
    let region = 0;
    for (let first = 0; first < cells; first++) {
      if (regions[first] || (gridCell ? gridCell[first] : gridBlocked[first] || gridWall[first]))
        continue;
      regions[first] = ++region;
      let head = 0,
        tail = 1;
      queue[0] = first;
      while (head < tail) {
        const n = queue[head++];
        const y = (n / size) | 0;
        const x = n - y * size;
        if (x < sizeMinus1) {
          const next = n + 1;
          if (!regions[next] && !(gridCell ? gridCell[next] : gridBlocked[next] || gridWall[next])) {
            regions[next] = region;
            queue[tail++] = next;
          }
        }
        if (x > 0) {
          const next = n - 1;
          if (!regions[next] && !(gridCell ? gridCell[next] : gridBlocked[next] || gridWall[next])) {
            regions[next] = region;
            queue[tail++] = next;
          }
        }
        if (y < sizeMinus1) {
          const next = n + size;
          if (!regions[next] && !(gridCell ? gridCell[next] : gridBlocked[next] || gridWall[next])) {
            regions[next] = region;
            queue[tail++] = next;
          }
        }
        if (y > 0) {
          const next = n - size;
          if (!regions[next] && !(gridCell ? gridCell[next] : gridBlocked[next] || gridWall[next])) {
            regions[next] = region;
            queue[tail++] = next;
          }
        }
      }
    }
    grid.regions = regions;
  }
  const regions = grid.regions,
    sx = Math.max(0, Math.min(size - 1, Math.floor(start.x * resolution))),
    sy = Math.max(0, Math.min(size - 1, Math.floor(start.y * resolution)));
  let region = regions[sy * size + sx];
  // Jump coverage can end with a body on a wall. Let it leave for the closest
  // adjacent open region, without treating a chain of wall cells as walkable.
  if (!region) {
    let best = Infinity;
    for (let d = 0; d < 4; d++) {
      const x = sx + (d === 0 ? 1 : d === 1 ? -1 : 0),
        y = sy + (d === 2 ? 1 : d === 3 ? -1 : 0);
      if (x < 0 || y < 0 || x >= size || y >= size || !regions[y * size + x]) continue;
      const dx = (x + 0.5) / resolution - start.x,
        dy = (y + 0.5) / resolution - start.y,
        distance = dx * dx + dy * dy;
      if (distance < best) {
        best = distance;
        region = regions[y * size + x];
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
// Search state uses a generation stamp instead of clearing every array for each search.
// Path costs are exact half-tile multiples (step = 0.5, wall = 3.5), so storing 2*cost
// in Uint16Array is IEEE 754 bit-identical while quartering the cache footprint.
const cost2 = new Uint16Array(CELLS),
  prev = new Int16Array(CELLS),
  heuristic = new Float64Array(CELLS),
  // Heap slot when queued; -2 after the node is closed.
  position = new Int16Array(CELLS),
  stamp = new Uint16Array(CELLS);
let epoch = 0;

/** 4-ary heap stored in parallel arrays so sift comparisons hit contiguous L1 cache lines. */
const heapNode = new Int16Array(CELLS);
const heapPri = new Float64Array(CELLS);
const heapOrd = new Uint32Array(CELLS);

/** Board coordinates depend only on the stride, never on the current collision grid. */
function searchGeometry(size: number) {
  // The largest board has 104 sub-tiles per side and 10,816 total cells.
  const x = new Uint8Array(size * size);
  const y = new Uint8Array(size * size);
  for (let row = 0; row < size; row++)
    for (let col = 0; col < size; col++) {
      const cell = row * size + col;
      x[cell] = col;
      y[cell] = row;
    }
  return { x, y };
}
const homeSearchGeometry = searchGeometry(MAP_SIZE * SUBTILES);
const fullSearchGeometry = searchGeometry(FULL_MAP_SIZE * SUBTILES);

const distanceTo = (u: { x: number; y: number }, b: Building | { x: number; y: number }) => {
  const s = 'kind' in b && b.kind in BUILDINGS ? BUILDINGS[(b as Building).kind].size : 0;
  return distance2D(Math.max(b.x - u.x, 0, u.x - b.x - s), Math.max(b.y - u.y, 0, u.y - b.y - s));
};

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
  blocked = grid.blocked;
  cellState = grid.cell;
  const sx = Math.max(0, Math.min(SIZE - 1, Math.floor(start.x * SUBTILES))),
    sy = Math.max(0, Math.min(SIZE - 1, Math.floor(start.y * SUBTILES))),
    first = sy * SIZE + sx;
  const goalSize = 'kind' in target && target.kind in BUILDINGS ? BUILDINGS[target.kind].size : 0;
  // The start point matters only through its cell and whether it is already in range.
  const far = distanceTo(start, target) > range;
  const key = `${first},${target.x},${target.y},${goalSize},${range},${far ? 1 : 0}${blockWalls ? ',solid' : ''}`;
  const known = grid.paths.get(key);
  if (known) return unpackPath(known);
  const path = searchSubtilePath(first, sx, sy, target, goalSize, range, far, blockWalls, mapSize);
  if (grid.paths.size >= PATH_MEMO_LIMIT) grid.paths.clear();
  grid.paths.set(key, packPath(path));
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
  first: number,
  sx: number,
  sy: number,
  target: Building | { x: number; y: number },
  goalSize: number,
  range: number,
  far: boolean,
  blockWalls: boolean,
  mapSize: BattleMapSize,
): { x: number; y: number }[] {
  const SIZE = mapSize * SUBTILES;
  const step = 1 / SUBTILES;
  const targetX = target.x,
    targetY = target.y;
  const startHx = (sx + 0.5) / SUBTILES,
    startHy = (sy + 0.5) / SUBTILES;
  const startH = distance2D(
    Math.max(targetX - startHx, 0, startHx - targetX - goalSize),
    Math.max(targetY - startHy, 0, startHy - targetY - goalSize),
  );
  if (startH <= range) return far ? [{ x: startHx, y: startHy }] : [];

  const { x: columns, y: rows } = mapSize === MAP_SIZE ? homeSearchGeometry : fullSearchGeometry;
  if (epoch === 0xffff) {
    stamp.fill(0);
    epoch = 0;
  }
  const generation = ++epoch;
  const hNode = heapNode,
    hPri = heapPri,
    hOrd = heapOrd;
  let size = 0;
  let sequence = 0;
  // Moving point targets retain the direct calculation; static building goals reuse axes.
  const axes = goalSize ? goalAxes.get(mapSize)!.get(targetX, targetY, goalSize) : undefined;
  const axesX = axes?.x;
  const axesY = axes?.y;
  const blockMask = blockWalls ? 3 : 2;
  const cells = cellState;
  const sizeMinus1 = SIZE - 1;
  // An approach point inside this cell is less than one step from its center and at
  // most max(0, range) from the goal. Farther centers cannot contain that endpoint.
  // Use a whole step rather than the half-diagonal to leave room at cell boundaries.
  const approachLimit = Math.max(0, range) + step;
  stamp[first] = generation;
  prev[first] = -1;
  cost2[first] = 0;
  heuristic[first] = startH;
  hNode[0] = first;
  hPri[0] = startH;
  hOrd[0] = sequence++;
  size = 1;
  position[first] = 0;
  let goal = -1;
  let approach: { x: number; y: number } | undefined;
  while (size) {
    // take(): pop the root from the 4-ary heap, sift the last entry down.
    const current = hNode[0];
    size--;
    position[current] = -2;
    if (size) {
      const lastNode = hNode[size],
        lastPri = hPri[size],
        lastOrd = hOrd[size];
      let at = 0;
      for (;;) {
        const c0 = (at << 2) + 1;
        if (c0 >= size) break;
        let best = c0;
        let bestPri = hPri[c0];
        let bestOrd = hOrd[c0];
        const end = c0 + 4 < size ? c0 + 4 : size;
        for (let c = c0 + 1; c < end; c++) {
          const cp = hPri[c];
          if (cp < bestPri || (cp === bestPri && hOrd[c] < bestOrd)) {
            best = c;
            bestPri = cp;
            bestOrd = hOrd[c];
          }
        }
        if (bestPri > lastPri || (bestPri === lastPri && bestOrd >= lastOrd)) break;
        const moved = hNode[best];
        hNode[at] = moved;
        hPri[at] = bestPri;
        hOrd[at] = bestOrd;
        position[moved] = at;
        at = best;
      }
      hNode[at] = lastNode;
      hPri[at] = lastPri;
      hOrd[at] = lastOrd;
      position[lastNode] = at;
    }
    const curH = heuristic[current];
    // heuristic[current] is distGoal(hx, hy), computed when the node was queued.
    if (curH <= range) {
      goal = current;
      break;
    }
    const cx = columns[current],
      cy = rows[current];
    if (range < 0.5 && curH <= approachLimit && !blocked[current]) {
      const hx = (cx + 0.5) / SUBTILES,
        hy = (cy + 0.5) / SUBTILES;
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
    const base2 = cost2[current];
    const axCur = axesX ? axesX[cx] : 0;
    const ayCur = axesY ? axesY[cy] : 0;
    // Neighbours in the original DIRS order: +x, -x, +y, -y.
    for (let d = 0; d < 4; d++) {
      let n: number, nx: number, ny: number;
      if (d === 0) {
        if (cx === sizeMinus1) continue;
        n = current + 1;
        nx = cx + 1;
        ny = cy;
      } else if (d === 1) {
        if (cx === 0) continue;
        n = current - 1;
        nx = cx - 1;
        ny = cy;
      } else if (d === 2) {
        if (cy === sizeMinus1) continue;
        n = current + SIZE;
        nx = cx;
        ny = cy + 1;
      } else {
        if (cy === 0) continue;
        n = current - SIZE;
        nx = cx;
        ny = cy - 1;
      }
      const state = cells[n];
      if (state & blockMask) continue;
      const next2 = base2 + (state & 1 ? 7 : 1);
      if (stamp[n] !== generation) {
        stamp[n] = generation;
        cost2[n] = next2;
        prev[n] = current;
        let h: number;
        if (axesX) h = Math.sqrt(d < 2 ? axesX[nx] + ayCur : axCur + axesY![ny]);
        else {
          const px = (nx + 0.5) / SUBTILES,
            py = (ny + 0.5) / SUBTILES;
          const dx = Math.max(targetX - px, 0, px - targetX - goalSize);
          const dy = Math.max(targetY - py, 0, py - targetY - goalSize);
          h = Math.sqrt(dx * dx + dy * dy);
        }
        heuristic[n] = h;
        const score = next2 * 0.5 + h;
        const nodeOrder = sequence++;
        let at = size++;
        while (at > 0) {
          const parent = (at - 1) >> 2;
          const aboveP = hPri[parent];
          const aboveO = hOrd[parent];
          if (score > aboveP || (score === aboveP && nodeOrder >= aboveO)) break;
          const aboveN = hNode[parent];
          hNode[at] = aboveN;
          hPri[at] = aboveP;
          hOrd[at] = aboveO;
          position[aboveN] = at;
          at = parent;
        }
        hNode[at] = n;
        hPri[at] = score;
        hOrd[at] = nodeOrder;
        position[n] = at;
      } else {
        let at = position[n];
        if (at >= 0 && next2 < cost2[n]) {
          cost2[n] = next2;
          prev[n] = current;
          const score = next2 * 0.5 + heuristic[n];
          const nodeOrder = hOrd[at];
          while (at > 0) {
            const parent = (at - 1) >> 2;
            const aboveP = hPri[parent];
            const aboveO = hOrd[parent];
            if (score > aboveP || (score === aboveP && nodeOrder >= aboveO)) break;
            const aboveN = hNode[parent];
            hNode[at] = aboveN;
            hPri[at] = aboveP;
            hOrd[at] = aboveO;
            position[aboveN] = at;
            at = parent;
          }
          hNode[at] = n;
          hPri[at] = score;
          hOrd[at] = nodeOrder;
          position[n] = at;
        }
      }
    }
  }
  if (goal < 0) return [];
  // `LogicPathFinderNew.FindPath`: a clear sight line replaces the searched route with a single
  // straight walk to its end point, so open ground is crossed directly rather than in steps.
  const gx = columns[goal],
    gy = rows[goal];
  const goalPoint = { x: (gx + 0.5) / SUBTILES, y: (gy + 0.5) / SUBTILES };
  if (goal !== first && lineOfSight(sx, sy, gx, gy, SIZE)) return [approach ?? goalPoint];
  const path = [];
  while (goal !== first && goal >= 0) {
    path.push({ x: (columns[goal] + 0.5) / SUBTILES, y: (rows[goal] + 0.5) / SUBTILES });
    goal = prev[goal];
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
