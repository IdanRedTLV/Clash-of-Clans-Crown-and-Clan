import { distance2D, distanceSquared2D } from './distance';
import { TROOPS } from './data';
import type { Battle, Unit } from './model';
import { launchProjectile } from './projectiles';
import type { FX } from './model';
import { friendlyCombatant, healingEligible, troopHealingEligible } from './friendly-unit';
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

/** Choose before movement so healers in the same update see the same group. */
export function prepareHealerTargets(battle: Battle) {
  const sharedHealer = (unit: Unit) =>
    !!TROOPS[unit.kind].healer &&
    !(battle.nativeTroopLauncherFriendly && unit.kind === 'trooplauncher');
  // Early-return when no healers are on the field: avoids O(units²) clustering.
  if (!battle.units.some((u) => sharedHealer(u) && u.hp > 0)) return;
  const allies = battle.units.filter((u) => groundAlly(battle, u));
  if (!allies.length) {
    if (battle.nativeFriendlyEligibility)
      for (const healer of battle.units)
        if (sharedHealer(healer) && healer.hp > 0) delete healer.healTarget;
    return;
  }
  const allyIds = new Set(allies.map((u) => u.id));
  // Cluster housing is only read when a healer picks a new target, and only for allies that
  // would win the pick: compute it lazily per ally from a spatial hash built on first use.
  // Housing space is always an integer, so differently-ordered sums match exactly.
  const CELL = HEALER_RADIUS;
  let cells: Map<number, Unit[]> | undefined;
  const clusterSpace = new Map<number, number>();
  const clusterOf = (target: Unit) => {
    const known = clusterSpace.get(target.id);
    if (known !== undefined) return known;
    if (!cells) {
      cells = new Map();
      for (const u of allies) {
        const key = Math.floor(u.x / CELL) * 4096 + Math.floor(u.y / CELL);
        const bucket = cells.get(key);
        if (bucket) bucket.push(u);
        else cells.set(key, [u]);
      }
    }
    const cx = Math.floor(target.x / CELL),
      cy = Math.floor(target.y / CELL);
    let space = 0;
    for (let gx = cx - 1; gx <= cx + 1; gx++)
      for (let gy = cy - 1; gy <= cy + 1; gy++) {
        const bucket = cells.get(gx * 4096 + gy);
        if (!bucket) continue;
        for (const u of bucket)
          if (distanceSquared2D(u.x - target.x, u.y - target.y) <= HEALER_RADIUS_SQ)
            space += TROOPS[u.kind].space;
      }
    clusterSpace.set(target.id, space);
    return space;
  };
  for (const healer of battle.units) {
    if (!sharedHealer(healer) || healer.hp <= 0) continue;
    if (allyIds.has(healer.healTarget ?? -1)) continue;
    // The Healer chooses by distance, then ID. Older playback and other healers
    // keep the previous injury preference.
    const preferWounded = !battle.nativeHealerNearestTarget || healer.kind !== 'healer';
    let pick: Unit | undefined;
    let pickScore = Infinity;
    for (const target of allies) {
      const score = distance(healer, target) + (preferWounded && target.hp >= target.maxHp ? 0.75 : 0);
      if (!(
        pick === undefined ||
        score < pickScore ||
        (score === pickScore && target.id < pick.id)
      ))
        continue;
      if (!target.hero && clusterOf(target) <= 2) continue;
      pick = target;
      pickScore = score;
    }
    healer.healTarget = pick?.id;
    healer.target = null;
    healer.path = [];
  }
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
  const target = battle.units.find((u) => u.id === healer.healTarget && groundAlly(battle, u));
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

/** Unit & healer lookup cached per battle tick: contributions run once per healed unit per pulse. */
const contributionCache = new WeakMap<
  Battle,
  { tick: number; count: number; byId: Map<number, Unit>; healers: Unit[] }
>();
const smallerSources = new Set<number>();
const HEALER_RANGE_SQ = (TROOPS.healer.range + 1e-9) ** 2;
const UNICORN_RANGE_SQ = (TROOPS.unicorn.range + 1e-9) ** 2;
/** Stable source order applies the native marginal stacking curve to each recipient. */
export function healerContribution(battle: Battle, recipient: Unit, sourceId: number) {
  let cached = contributionCache.get(battle);
  if (!cached || cached.tick !== battle.elapsed || cached.count !== battle.units.length) {
    const byId = new Map<number, Unit>();
    const healers: Unit[] = [];
    const units = battle.units;
    const excludeLauncher = !!battle.nativeTroopLauncherFriendly;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      byId.set(u.id, u);
      if (TROOPS[u.kind].healer && !(excludeLauncher && u.kind === 'trooplauncher'))
        healers.push(u);
    }
    cached = { tick: battle.elapsed, count: units.length, byId, healers };
    contributionCache.set(battle, cached);
  }
  const byId = cached.byId;
  const healers = cached.healers;
  // Rank equals the number of distinct active contributor IDs strictly smaller than sourceId.
  smallerSources.clear();
  const unicornController = !!battle.nativeUnicornController;
  for (let i = 0; i < healers.length; i++) {
    const healer = healers[i];
    if (healer.id >= sourceId || healer.hp <= 0) continue;
    if (unicornController && !friendlyCombatant(healer, battle.elapsed)) continue;
    const target = byId.get(healer.healTarget ?? -1);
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
