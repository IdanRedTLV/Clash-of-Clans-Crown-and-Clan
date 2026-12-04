import { unitHidden } from './native-status';
import { distance2D } from './distance';
import { BUILDINGS, TROOPS } from './data';
import { MAP_SIZE, type BattleMapSize } from './grid';
import { SWEEPER, sweeperStats } from './air-control-stats';
import type { Battle, Building, FX, Unit } from './model';
import { buildingsOfKind } from './building-lists';

export interface AirPush {
  x: number;
  y: number;
  remaining: number;
}
export interface AirGust {
  sourceId: number;
  x: number;
  y: number;
  directionX: number;
  directionY: number;
  radius: number;
  push: number;
  hit: number[];
  launched: number;
}
export interface SweeperState {
  targetId: number;
  prepare: number;
  directionX: number;
  directionY: number;
  firedAt?: number;
}
export interface SweeperShot {
  index: number;
  at: number;
  x: number;
  y: number;
  directionX: number;
  directionY: number;
}
export interface SweeperHistory {
  fired: number;
  shots: SweeperShot[];
  destroyedAt?: number;
}
const historyFor = (battle: Battle, id: number) =>
  ((battle.airSweepers ??= {})[id] ??= { fired: 0, shots: [] });

export function recordSweeperDestroyed(battle: Battle, tower: Building, at: number) {
  historyFor(battle, tower.id).destroyedAt ??= at;
}

// Exact cardinal axes and one shared diagonal value avoid platform-specific trig
// rounding in replay state. Angles are derived only when drawing the nozzle/gust.
const DIRECTIONS = [
  [1, 0],
  [Math.SQRT1_2, Math.SQRT1_2],
  [0, 1],
  [-Math.SQRT1_2, Math.SQRT1_2],
  [-1, 0],
  [-Math.SQRT1_2, -Math.SQRT1_2],
  [0, -1],
  [Math.SQRT1_2, -Math.SQRT1_2],
] as const;
// cos(105 degrees / 2 + 1e-9), retaining the original cone's angular tolerance.
const CONE_COS = 0.6087614282153673;
const WAVE_COS = Math.sqrt(3) / 2; // cos(60 degrees / 2)

export function inSweeperRange(tower: Building, u: Pick<Unit, 'x' | 'y'>) {
  const x = u.x - tower.x - 1,
    y = u.y - tower.y - 1;
  const distance = distance2D(x, y);
  const [directionX, directionY] = DIRECTIONS[tower.direction ?? 0];
  return (
    distance >= SWEEPER.minRange &&
    distance <= SWEEPER.range &&
    x * directionX + y * directionY >= distance * CONE_COS
  );
}

const livingFlyersScratch: Unit[] = [];
const visibleFlyersScratch: Unit[] = [];

/** One traveling front can affect a flyer only once, including after replay seeking. */
export function stepSweepers(b: Battle, dt: number, effect: (fx: FX) => void) {
  const gusts = (b.gusts ??= []);
  const sweepers = buildingsOfKind(b, 'airsweeper');
  if (!gusts.length && !sweepers.length) return;
  let flyersCollected = false;
  let visibleCollected = false;
  const collectLivingFlyers = () => {
    if (!flyersCollected) {
      livingFlyersScratch.length = 0;
      const units = b.units;
      for (let i = 0; i < units.length; i++) {
        const u = units[i];
        if (u.hp > 0 && TROOPS[u.kind].flying) livingFlyersScratch.push(u);
      }
      flyersCollected = true;
    }
    return livingFlyersScratch;
  };
  if (gusts.length) {
    const flyers = collectLivingFlyers();
    let anyExpired = false;
    for (let gi = 0; gi < gusts.length; gi++) {
      const gust = gusts[gi];
      const previous = gust.radius;
      gust.radius = Math.min(SWEEPER.range, previous + SWEEPER.speed * dt);
      if (gust.radius >= SWEEPER.range) anyExpired = true;
      const minR = Math.max(SWEEPER.minRange, previous - 0.3);
      const maxR = gust.radius + 0.3;
      const gx = gust.x,
        gy = gust.y,
        dirX = gust.directionX,
        dirY = gust.directionY;
      for (let i = 0; i < flyers.length; i++) {
        const u = flyers[i];
        const x = u.x - gx;
        if (x > maxR || x < -maxR) continue;
        const y = u.y - gy;
        if (y > maxR || y < -maxR) continue;
        if (gust.hit.includes(u.id)) continue;
        const distance = distance2D(x, y);
        if (
          distance < minR ||
          distance > maxR ||
          x * dirX + y * dirY < distance * WAVE_COS ||
          Math.abs(x * dirY - y * dirX) > SWEEPER.halfWidth
        )
          continue;
        gust.hit.push(u.id);
        const old = u.airPush;
        const remainingX = old ? old.x * old.remaining : 0;
        const remainingY = old ? old.y * old.remaining : 0;
        u.airPush = {
          x: (remainingX + (x / distance) * gust.push) / SWEEPER.pushSeconds,
          y: (remainingY + (y / distance) * gust.push) / SWEEPER.pushSeconds,
          remaining: SWEEPER.pushSeconds,
        };
        u.attacking = false;
        u.path = [];
        u.pathAt = 0;
      }
    }
    if (anyExpired) b.gusts = gusts.filter((g) => g.radius < SWEEPER.range);
  }
  if (!sweepers.length) {
    livingFlyersScratch.length = 0;
    return;
  }
  const elapsed = b.elapsed;
  const getFlyers = () => {
    if (!visibleCollected) {
      const all = collectLivingFlyers();
      visibleFlyersScratch.length = 0;
      for (let i = 0; i < all.length; i++) {
        const u = all[i];
        if (!unitHidden(u, elapsed)) visibleFlyersScratch.push(u);
      }
      visibleCollected = true;
    }
    return visibleFlyersScratch;
  };
  for (let si = 0; si < sweepers.length; si++) {
    const tower = sweepers[si];
    const states = (b.sweepers ??= {});
    if (tower.hp <= 0 || tower.constructing || tower.upgradeEnd) {
      delete states[tower.id];
      continue;
    }
    const activeDt = Math.min(dt, Math.max(0, elapsed - (b.defenseStuns[tower.id] ?? 0)));
    if (activeDt < dt) {
      delete states[tower.id];
      delete b.defenseTargets[tower.id];
    }
    if (activeDt <= 0) continue;
    const preparationDt = Math.max(0, activeDt - tower.cooldown);
    tower.cooldown = Math.max(0, tower.cooldown - activeDt);
    let state: SweeperState | undefined = states[tower.id];
    if (!state && tower.cooldown > 0) continue;
    const airUnits = getFlyers();
    const tx = tower.x + 1,
      ty = tower.y + 1;
    const [dirX, dirY] = DIRECTIONS[tower.direction ?? 0];
    let target: Unit | undefined;
    if (state) {
      const targetId = state.targetId;
      for (let i = 0; i < airUnits.length; i++) {
        const u = airUnits[i];
        if (u.id === targetId) {
          const dx = u.x - tx,
            dy = u.y - ty;
          const dist = distance2D(dx, dy);
          if (
            dist >= SWEEPER.minRange &&
            dist <= SWEEPER.range &&
            dx * dirX + dy * dirY >= dist * CONE_COS
          )
            target = u;
          break;
        }
      }
      if (!target) {
        delete states[tower.id];
        delete b.defenseTargets[tower.id];
        state = undefined;
      }
    }
    if (tower.cooldown > 0) continue;
    if (!state) {
      let bestDist = Infinity;
      for (let i = 0; i < airUnits.length; i++) {
        const u = airUnits[i];
        const dx = u.x - tx;
        if (dx > SWEEPER.range || dx < -SWEEPER.range) continue;
        const dy = u.y - ty;
        if (dy > SWEEPER.range || dy < -SWEEPER.range) continue;
        const dist = distance2D(dx, dy);
        if (
          dist < SWEEPER.minRange ||
          dist > SWEEPER.range ||
          dx * dirX + dy * dirY < dist * CONE_COS
        )
          continue;
        if (
          target === undefined ||
          dist < bestDist ||
          (dist === bestDist && u.id < target.id)
        ) {
          target = u;
          bestDist = dist;
        }
      }
      if (!target) continue;
      state = states[tower.id] = {
        targetId: target.id,
        prepare: SWEEPER.prepare,
        directionX: dirX,
        directionY: dirY,
      };
      b.defenseTargets[tower.id] = target.id;
      continue;
    }
    const dx = target!.x - tower.x - 1,
      dy = target!.y - tower.y - 1,
      distance = distance2D(dx, dy);
    state.directionX = dx / distance;
    state.directionY = dy / distance;
    state.prepare -= preparationDt;
    if (state.prepare > 1e-9) continue;
    const x = tower.x + BUILDINGS[tower.kind].size / 2,
      y = tower.y + BUILDINGS[tower.kind].size / 2;
    (b.gusts ??= []).push({
      sourceId: tower.id,
      x,
      y,
      directionX: state.directionX,
      directionY: state.directionY,
      radius: SWEEPER.minRange,
      push: sweeperStats(tower.level).push,
      hit: [],
      launched: b.elapsed,
    });
    state.firedAt = b.elapsed;
    // Presentation history survives loss of the target, stun and destruction.
    // It records actual launches without affecting targeting, clocks or RNG.
    const history = historyFor(b, tower.id);
    history.shots.push({
      index: ++history.fired,
      at: b.elapsed,
      x,
      y,
      directionX: state.directionX,
      directionY: state.directionY,
    });
    if (history.shots.length > 16) history.shots.shift();
    const overshoot = Math.min(0, state.prepare);
    state.prepare = SWEEPER.prepare;
    // Preparation is part of the five-second cycle.
    tower.cooldown = SWEEPER.rate - SWEEPER.prepare + overshoot;
    effect({
      type: 'gust',
      sourceId: tower.id,
      x,
      y,
      toX: x + state.directionX,
      toY: y + state.directionY,
    });
  }
  livingFlyersScratch.length = 0;
  visibleFlyersScratch.length = 0;
}

/** Displacement is independent of Rage and cancels attacks until the push ends. */
export function stepAirPush(u: Unit, dt: number, mapSize: BattleMapSize = MAP_SIZE) {
  const push = u.airPush;
  if (!push) return false;
  const travel = Math.min(dt, push.remaining);
  u.x = Math.max(0, Math.min(mapSize, u.x + push.x * travel));
  u.y = Math.max(0, Math.min(mapSize, u.y + push.y * travel));
  u.attacking = false;
  u.cooldown = Math.max(0, u.cooldown - travel);
  push.remaining -= travel;
  if (push.remaining <= 1e-9) delete u.airPush;
  return true;
}
