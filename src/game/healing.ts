import { distance2D, distanceSquared2D } from './distance';
import { TROOPS } from './data';
import type { Battle, Unit } from './model';
import { launchProjectile } from './projectiles';
import type { FX } from './model';
import { findUnitById, friendlyCombatant, healingEligible, troopHealingEligible } from './friendly-unit';
import { nativeUnitStats } from './native-units';
import {
  advanceHealerWindup,
  beginHealerWindup,
  cancelHealerWindup,
  releaseHealerWindup,
} from './healer-windup';

/** Supercell's HEAL_STACK_PERCENT and Healer records; see docs/LATE-TROOPS.md. */
export const HEALER_STACK = [1, 1, 0.9, 0.9, 0.7, 0.4, 0.1, 0] as const;
export const HEALER_HERO_SCALE = 0.55;
export const HEALER_RADIUS = 1.5;
const HEALER_RADIUS_SQ = HEALER_RADIUS * HEALER_RADIUS;
const groundAlly = (battle: Battle, u: Unit) =>
  u.hp > 0 && !TROOPS[u.kind].flying && troopHealingEligible(battle, u);
const distance = (a: Unit, b: Unit) => distance2D(a.x - b.x, a.y - b.y);
const distanceSq = (a: Unit, b: Unit) => distanceSquared2D(a.x - b.x, a.y - b.y);

const healersScratch: Unit[] = [];
const alliesScratch: Unit[] = [];
const HEALER_GRID_DIM = 40; // 40 * 1.5 = 60 tiles (covers [-4.5, 55.5))
const HEALER_GRID_OFFSET = 3;
const HEALER_GRID_CELLS = HEALER_GRID_DIM * HEALER_GRID_DIM;
const healerGridHead = new Int32Array(HEALER_GRID_CELLS).fill(-1);
let healerGridNext = new Int32Array(512);
const healerGridTouched = new Int32Array(HEALER_GRID_CELLS);
let healerGridTouchedCount = 0;
const healerGridOverflow: number[] = [];
let healerClusterSpace = new Int32Array(512);

/** Choose before movement so healers in the same update see the same group. */
export function prepareHealerTargets(battle: Battle) {
  const units = battle.units;
  const len = units.length;
  const excludeLauncher = !!battle.nativeTroopLauncherFriendly;
  healersScratch.length = 0;
  let needsTarget = false;
  for (let i = 0; i < len; i++) {
    const u = units[i];
    if (u.hp <= 0 || !TROOPS[u.kind].healer || (excludeLauncher && u.kind === 'trooplauncher'))
      continue;
    healersScratch.push(u);
    if (!needsTarget) {
      const existing = u.healTarget !== undefined ? findUnitById(battle, u.healTarget) : undefined;
      if (!existing || !groundAlly(battle, existing)) needsTarget = true;
    }
  }
  // Fast exit: no living healers, or every living healer already tracks a live ground ally.
  if (healersScratch.length === 0 || !needsTarget) {
    healersScratch.length = 0;
    return;
  }
  alliesScratch.length = 0;
  for (let i = 0; i < len; i++) {
    const u = units[i];
    if (groundAlly(battle, u)) alliesScratch.push(u);
  }
  const allyCount = alliesScratch.length;
  if (!allyCount) {
    if (battle.nativeFriendlyEligibility)
      for (let i = 0; i < healersScratch.length; i++) delete healersScratch[i].healTarget;
    healersScratch.length = 0;
    return;
  }
  // Cluster housing is only read when a healer picks a new target, and only for allies that
  // would win the pick: compute it lazily per ally from a flat typed-array spatial hash.
  // Housing space is always an integer, so differently-ordered sums match exactly.
  const CELL = HEALER_RADIUS;
  let gridBuilt = false;
  if (allyCount > healerClusterSpace.length) {
    let cap = healerClusterSpace.length;
    while (cap < allyCount) cap *= 2;
    healerClusterSpace = new Int32Array(cap);
  }
  healerClusterSpace.fill(-1, 0, allyCount);
  const clusterOf = (allyIndex: number, target: Unit) => {
    const known = healerClusterSpace[allyIndex];
    if (known >= 0) return known;
    if (!gridBuilt) {
      gridBuilt = true;
      for (let k = 0; k < healerGridTouchedCount; k++) healerGridHead[healerGridTouched[k]] = -1;
      healerGridTouchedCount = 0;
      healerGridOverflow.length = 0;
      if (allyCount > healerGridNext.length) {
        let cap = healerGridNext.length;
        while (cap < allyCount) cap *= 2;
        healerGridNext = new Int32Array(cap);
      }
      for (let i = 0; i < allyCount; i++) {
        const u = alliesScratch[i];
        const gx = Math.floor(u.x / CELL) + HEALER_GRID_OFFSET;
        const gy = Math.floor(u.y / CELL) + HEALER_GRID_OFFSET;
        if (gx >= 0 && gx < HEALER_GRID_DIM && gy >= 0 && gy < HEALER_GRID_DIM) {
          const cell = gx * HEALER_GRID_DIM + gy;
          const head = healerGridHead[cell];
          if (head === -1) healerGridTouched[healerGridTouchedCount++] = cell;
          healerGridNext[i] = head;
          healerGridHead[cell] = i;
        } else {
          healerGridOverflow.push(i);
        }
      }
    }
    const tx = target.x,
      ty = target.y;
    const cx = Math.floor(tx / CELL) + HEALER_GRID_OFFSET,
      cy = Math.floor(ty / CELL) + HEALER_GRID_OFFSET;
    const minGx = cx > 0 ? cx - 1 : 0,
      maxGx = cx + 1 < HEALER_GRID_DIM ? cx + 1 : HEALER_GRID_DIM - 1;
    const minGy = cy > 0 ? cy - 1 : 0,
      maxGy = cy + 1 < HEALER_GRID_DIM ? cy + 1 : HEALER_GRID_DIM - 1;
    let space = 0;
    for (let gx = minGx; gx <= maxGx; gx++) {
      const row = gx * HEALER_GRID_DIM;
      for (let gy = minGy; gy <= maxGy; gy++) {
        for (let i = healerGridHead[row + gy]; i !== -1; i = healerGridNext[i]) {
          const u = alliesScratch[i];
          const dx = u.x - tx,
            dy = u.y - ty;
          if (dx * dx + dy * dy <= HEALER_RADIUS_SQ) space += TROOPS[u.kind].space;
        }
      }
    }
    for (let oi = 0; oi < healerGridOverflow.length; oi++) {
      const u = alliesScratch[healerGridOverflow[oi]];
      const dx = u.x - tx,
        dy = u.y - ty;
      if (dx * dx + dy * dy <= HEALER_RADIUS_SQ) space += TROOPS[u.kind].space;
    }
    healerClusterSpace[allyIndex] = space;
    return space;
  };
  for (let hi = 0; hi < healersScratch.length; hi++) {
    const healer = healersScratch[hi];
    const existing =
      healer.healTarget !== undefined ? findUnitById(battle, healer.healTarget) : undefined;
    if (existing && groundAlly(battle, existing)) continue;
    // The Healer chooses by distance, then ID. Older playback and other healers
    // keep the previous injury preference.
    const preferWounded = !battle.nativeHealerNearestTarget || healer.kind !== 'healer';
    let pick: Unit | undefined;
    let pickScore = Infinity;
    const hx = healer.x,
      hy = healer.y;
    for (let ai = 0; ai < allyCount; ai++) {
      const target = alliesScratch[ai];
      const penalty = preferWounded && target.hp >= target.maxHp ? 0.75 : 0;
      const dx = target.x - hx;
      const dy = target.y - hy;
      const maxD = pickScore - penalty;
      if (dx > maxD || dx < -maxD || dy > maxD || dy < -maxD) continue;
      const score = distance2D(dx, dy) + penalty;
      if (
        !(
          pick === undefined ||
          score < pickScore ||
          (score === pickScore && target.id < pick.id)
        )
      )
        continue;
      if (!target.hero && clusterOf(ai, target) <= 2) continue;
      pick = target;
      pickScore = score;
    }
    healer.healTarget = pick?.id;
    healer.target = null;
    healer.path = [];
  }
  healersScratch.length = 0;
  alliesScratch.length = 0;
}

export function stepHealer(
  battle: Battle,
  healer: Unit,
  stats: { speed: number; range: number; rate: number; heal?: number },
  dt: number,
  emit: (fx: FX) => void,
  actionDt = dt,
) {
  const phased = !!(battle.nativeHealerWindup && healer.kind === 'healer');
  const windup = phased ? advanceHealerWindup(battle, healer, dt, actionDt) : undefined;
  const candidate =
    healer.healTarget !== undefined ? findUnitById(battle, healer.healTarget) : undefined;
  const target = candidate && groundAlly(battle, candidate) ? candidate : undefined;
  if (!target) {
    if (phased) cancelHealerWindup(healer);
    return;
  }
  if (windup?.engaged && windup.targetId !== target.id) cancelHealerWindup(healer);
  const range = distance(healer, target);
  if (windup?.engaged && windup.recovery > 1e-9 && range > stats.range + 1e-9)
    cancelHealerWindup(healer);
  const ready = windup?.engaged && windup.remaining <= 1e-9;
  if (range > stats.range + 1e-9 && !ready) {
    const move = Math.min(stats.speed * dt, range - stats.range);
    healer.x += ((target.x - healer.x) / range) * move;
    healer.y += ((target.y - healer.y) / range) * move;
    return;
  }
  healer.attacking = true;
  if (windup) {
    beginHealerWindup(battle, healer, target.id);
    if (windup.remaining > 1e-9) return;
    releaseHealerWindup(battle, healer);
  } else {
    if (healer.cooldown > 0) return;
    healer.cooldown = stats.rate;
  }
  launchProjectile(
    battle,
    {
      weapon: 'healing',
      sourceId: healer.id,
      targetId: target.id,
      targetBuilding: false,
      fromX: healer.x,
      fromY: healer.y,
      x: target.x,
      y: target.y,
      fromAir: true,
      damage: stats.heal ?? 0,
      splash: HEALER_RADIUS,
      ...(battle.nativeHealerHeroScaling
        ? {
            healingHeroScale: nativeUnitStats(
              'healer',
              healer.level ?? battle.troopLevels?.healer ?? 1,
            ).heroMultiplier,
          }
        : {}),
    },
    emit,
  );
}

/** Healer list cached per battle tick: contributions run once per healed unit per pulse. */
const contributionCache = new WeakMap<Battle, { count: number; healers: Unit[] }>();
const smallerSources = new Set<number>();
const HEALER_RANGE_SQ = (TROOPS.healer.range + 1e-9) ** 2;
const UNICORN_RANGE_SQ = (TROOPS.unicorn.range + 1e-9) ** 2;
/** Stable source order applies the native marginal stacking curve to each recipient. */
export function healerContribution(battle: Battle, recipient: Unit, sourceId: number) {
  let cached = contributionCache.get(battle);
  const units = battle.units;
  if (!cached || cached.count !== units.length) {
    const healers = cached ? cached.healers : [];
    const start = cached ? cached.count : 0;
    const excludeLauncher = !!battle.nativeTroopLauncherFriendly;
    if (start > units.length) healers.length = 0;
    for (let i = start > units.length ? 0 : start; i < units.length; i++) {
      const u = units[i];
      if (TROOPS[u.kind].healer && !(excludeLauncher && u.kind === 'trooplauncher'))
        healers.push(u);
    }
    cached = { count: units.length, healers };
    contributionCache.set(battle, cached);
  }
  const healers = cached.healers;
  // Rank equals the number of distinct active contributor IDs strictly smaller than sourceId.
  smallerSources.clear();
  const unicornController = !!battle.nativeUnicornController;
  for (let i = 0; i < healers.length; i++) {
    const healer = healers[i];
    if (healer.id >= sourceId || healer.hp <= 0) continue;
    if (unicornController && !friendlyCombatant(healer, battle.elapsed)) continue;
    const target =
      healer.healTarget !== undefined ? findUnitById(battle, healer.healTarget) : undefined;
    if (unicornController && healer.kind === 'unicorn') {
      if (
        target &&
        healingEligible(battle, target) &&
        target.id === recipient.id &&
        distanceSq(healer, target) <= UNICORN_RANGE_SQ
      )
        smallerSources.add(healer.id);
      continue;
    }
    if (!target || !groundAlly(battle, target)) continue;
    if (
      distanceSq(healer, target) <= HEALER_RANGE_SQ &&
      distanceSq(target, recipient) <= HEALER_RADIUS_SQ
    )
      smallerSources.add(healer.id);
  }
  // A launched pulse remains a contributor if its source dies before landing.
  const projectiles = battle.projectiles;
  if (projectiles) {
    const rx = recipient.x,
      ry = recipient.y;
    for (let i = 0; i < projectiles.length; i++) {
      const shot = projectiles[i];
      if (shot.sourceId >= sourceId) continue;
      if (shot.weapon === 'healing') {
        const dx = shot.x - rx;
        if (dx > HEALER_RADIUS || dx < -HEALER_RADIUS) continue;
        const dy = shot.y - ry;
        if (dy > HEALER_RADIUS || dy < -HEALER_RADIUS) continue;
        if (distance2D(dx, dy) <= HEALER_RADIUS) smallerSources.add(shot.sourceId);
      } else if (shot.native?.healing && shot.targetId === recipient.id) {
        smallerSources.add(shot.sourceId);
      }
    }
  }
  const rank = smallerSources.size;
  return HEALER_STACK[Math.min(rank, HEALER_STACK.length - 1)];
}
