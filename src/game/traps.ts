import { hurtUnit, unitTriggersTraps } from './native-status';
import { distance2D } from './distance';
import { BUILDINGS, TROOPS, springCapacity, trapStats } from './data';
import type { Battle, Building, FX, Unit } from './model';
import { PUMPKIN_BOMB } from './pumpkin-bomb';
import { NPC_BUILDINGS } from './npc-buildings';
import { SPRING_AIRTIME } from './trap-stats';
import { SKELETON_TRAP, skeletonCount } from './skeleton-stats';
import { spawnSkeleton } from './defenders';
import { SANTA_TRAP, makeSantaState, stepSanta, type SantaState } from './santa-trap';
import { recordSeekingMineTrail, type SeekingMineFlight } from './seeking-mine-flight';
import { SHRINK_TRAP, makeShrinkState, stepShrink, type ShrinkState } from './shrink-trap';
import { NATIVE_TRAP_SOURCE, fling, nativeTrapValues, stepNativeTrap } from './native-traps';
import { isPetUnitKind } from './native-units';
import { nativeSpringTrapOutcome } from './native-spring-trap';
import { isLateBuilding } from './late-campaign';

/** Battle-only state. A home trap is always armed when a fresh attack starts. */
export interface TrapState {
  activatedAt: number;
  resolved: boolean;
  targetId: number;
  impact?: { x: number; y: number };
  x: number;
  y: number;
  spawned?: number;
  santa?: SantaState;
  mine?: SeekingMineFlight;
  shrink?: ShrinkState;
}

export function springOutcome(housing: number, hp: number, capacity: number, damage: number) {
  const ejected = housing <= capacity || hp <= damage;
  return { ejected, hp: ejected ? 0 : hp - damage };
}

/** Resolve campaign identity before archetype, keeping seasonal traps out of the home catalog. */
export function battleTrapStats(trap: Pick<Building, 'kind' | 'level' | 'npc'>, battle?: Battle) {
  const base = trapStats(trap.kind, trap.level);
  if (base && trap.npc === 'pumpkin-bomb') return { ...base, ...PUMPKIN_BOMB };
  if (base && trap.npc === 'santa-trap') return { ...base, ...SANTA_TRAP };
  if (base && trap.npc === 'shrink-trap') return { ...base, ...SHRINK_TRAP };
  if (
    base &&
    !trap.npc &&
    ((trap.kind === 'bomb' && battle?.nativeCampaignBombPushback) ||
      (trap.kind === 'giantbomb' && battle?.nativeCampaignGiantBombPushback))
  ) {
    const { pushback, pushbackHousing } = nativeTrapValues(trap.kind, trap.level);
    return { ...base, pushback, pushbackHousing };
  }
  if (
    base &&
    battle?.nativeRoster &&
    !trap.npc &&
    battle.catalog !== 'goblin-v1' &&
    NATIVE_TRAP_SOURCE[trap.kind]
  ) {
    // Version 45: every level's values come from the client rows (Town Hall 9-18 levels included).
    const values = nativeTrapValues(trap.kind, trap.level);
    return {
      ...base,
      damage: values.damage,
      radius: values.radius || base.radius,
      trigger: values.trigger || base.trigger,
      ...(base.springCapacity ? { springCapacity: values.ejectHousing } : {}),
      ...(values.pushback
        ? { pushback: values.pushback, pushbackHousing: values.pushbackHousing }
        : {}),
    };
  }
  return base;
}

/** Native-engine home traps (version 51+): stepped by `stepNativeTrap`, not below. */
const nativeOwnedTrap = (battle: Battle, trap: Building) =>
  !!battle.nativeRoster &&
  !trap.npc &&
  battle.catalog !== 'goblin-v1' &&
  (trap.kind === 'tornadotrap' || trap.kind === 'gigabomb');
/**
 * The buildings stepTraps can act on, in list order, with their battle stats. Everything
 * else (walls, defenses, late family traps) is skipped by the loop without side effects.
 * Stats depend only on the trap row and the battle's catalog flags, so one row per battle
 * replaces a freshly spread object per trap per tick.
 */
interface TrapIndex {
  buildings: Building[];
  length: number;
  traps: {
    trap: Building;
    stats: ReturnType<typeof battleTrapStats> | null;
    cx: number;
    cy: number;
  }[];
  nearby: (Unit | undefined)[];
  /** Incremental unit-by-id lookup cached across ticks on the same battle.units array. */
  unitMap: Map<number, Unit>;
  unitMapUnits: Unit[] | null;
  unitMapLen: number;
  unitMapDup: boolean;
}
const TRAP_GRID_CELL = 4;
const TRAP_GRID_OFFSET = 2; // covers gx/gy in [-2, 13] -> tiles [-8, 56)
const TRAP_GRID_DIM = 16;
const trapGridHead = new Int32Array(TRAP_GRID_DIM * TRAP_GRID_DIM).fill(-1);
let trapGridNext = new Int32Array(1024);
const trapGridTouched = new Int32Array(TRAP_GRID_DIM * TRAP_GRID_DIM);
let trapGridTouchedCount = 0;
const trapGridOverflow: Unit[] = [];

const trapIndexes = new WeakMap<Battle, TrapIndex>();
function trapIndex(battle: Battle): TrapIndex {
  const known = trapIndexes.get(battle);
  if (known && known.buildings === battle.buildings && known.length === battle.buildings.length)
    return known;
  const traps: TrapIndex['traps'] = [];
  for (const trap of battle.buildings) {
    const half = BUILDINGS[trap.kind].size / 2;
    if (nativeOwnedTrap(battle, trap))
      traps.push({ trap, stats: null, cx: trap.x + half, cy: trap.y + half });
    else if (!isLateBuilding(trap)) {
      const stats = battleTrapStats(trap, battle);
      if (stats) traps.push({ trap, stats, cx: trap.x + half, cy: trap.y + half });
    }
  }
  const index: TrapIndex = {
    buildings: battle.buildings,
    length: battle.buildings.length,
    traps,
    nearby: [],
    unitMap: new Map(),
    unitMapUnits: null,
    unitMapLen: 0,
    unitMapDup: false,
  };
  trapIndexes.set(battle, index);
  return index;
}
export function stepTraps(battle: Battle, dt: number, effect: (fx: FX) => void) {
  if (battle.finished) return false;
  let changed = false;
  const index = trapIndex(battle);
  // Incremental id lookup over the units present when the phase began (reuses the map across
  // ticks instead of rebuilding over all units every tick).
  const unitsAtStart = battle.units,
    unitCount = unitsAtStart.length;
  let unitsSynced = false;
  const unitById = (id: number) => {
    if (!unitsSynced) {
      unitsSynced = true;
      if (index.unitMapUnits !== unitsAtStart || index.unitMapLen > unitCount) {
        index.unitMap.clear();
        index.unitMapUnits = unitsAtStart;
        index.unitMapLen = 0;
        index.unitMapDup = false;
      }
      if (!index.unitMapDup && index.unitMapLen < unitCount) {
        const map = index.unitMap;
        for (let i = index.unitMapLen; i < unitCount; i++) {
          const u = unitsAtStart[i];
          if (map.has(u.id)) {
            index.unitMapDup = true;
            break;
          }
          map.set(u.id, u);
        }
        index.unitMapLen = unitCount;
      }
      if (index.unitMapDup) {
        index.unitMap.clear();
        for (let i = 0; i < unitCount; i++) index.unitMap.set(unitsAtStart[i].id, unitsAtStart[i]);
      }
    }
    return index.unitMap.get(id);
  };
  // Flat typed-array spatial hash for trigger searches: every unresolved trap scans for
  // living, trap-triggering units in its trigger circle each tick. In-phase movers (bomb fling,
  // native tornado pulls) invalidate it so later traps rebuild from live positions.
  let gridBuilt = false;
  let gridSkippedDead = false;
  let gridUnits: Unit[] = battle.units;
  let gridHasAir = false;
  let gridHasGround = false;
  const ensureGrid = () => {
    if (gridBuilt) return;
    gridBuilt = true;
    gridSkippedDead = false;
    gridHasAir = false;
    gridHasGround = false;
    for (let k = 0; k < trapGridTouchedCount; k++) trapGridHead[trapGridTouched[k]] = -1;
    trapGridTouchedCount = 0;
    trapGridOverflow.length = 0;
    const list = battle.units;
    gridUnits = list;
    const len = list.length;
    if (len > trapGridNext.length) {
      let cap = trapGridNext.length;
      while (cap < len) cap *= 2;
      trapGridNext = new Int32Array(cap);
    }
    for (let i = 0; i < len; i++) {
      const u = list[i];
      if (u.hp <= 0) {
        gridSkippedDead = true;
        continue;
      }
      if (!unitTriggersTraps(u)) continue;
      if (TROOPS[u.kind].flying) gridHasAir = true;
      else gridHasGround = true;
      const gx = Math.floor(u.x / TRAP_GRID_CELL) + TRAP_GRID_OFFSET;
      const gy = Math.floor(u.y / TRAP_GRID_CELL) + TRAP_GRID_OFFSET;
      if (gx >= 0 && gx < TRAP_GRID_DIM && gy >= 0 && gy < TRAP_GRID_DIM) {
        const cell = gx * TRAP_GRID_DIM + gy;
        const head = trapGridHead[cell];
        if (head === -1) trapGridTouched[trapGridTouchedCount++] = cell;
        trapGridNext[i] = head;
        trapGridHead[cell] = i;
      } else {
        trapGridOverflow.push(u);
      }
    }
  };
  const elapsed = battle.elapsed;
  for (let ti = 0; ti < index.traps.length; ti++) {
    const entry = index.traps[ti];
    const { trap, stats } = entry;
    // From version 51 the native engine owns the Town Hall 11+ traps at home. A campaign
    // layout's own traps stay with the late family that has always stepped them.
    if (stats === null) {
      if (!trap.constructing && !trap.upgradeEnd) {
        if (stepNativeTrap(battle, trap, effect)) {
          changed = true;
          // A tornado pull moves units mid-loop; later traps rebuild from live positions.
          gridBuilt = false;
        }
      }
      continue;
    }
    // Late campaign traps trigger in their own family phase (never indexed).
    let state = battle.traps[trap.id];
    if (trap.constructing || trap.upgradeEnd || state?.resolved) continue;
    const d = stats!;
    const mode = trap.kind === 'skeletontrap' ? (trap.skeletonMode ?? 'ground') : d.targets;
    const cx = entry.cx,
      cy = entry.cy;
    const isShrink = trap.npc === 'shrink-trap';
    const minHousing = d.minHousing ?? 0;
    const springCap = d.springCapacity;
    const modeBoth = mode === 'both';
    const modeAir = mode === 'air';
    const mineTargetsSieges =
      trap.kind === 'seekingairmine' && battle.nativeSeekingMineAirSieges;
    if (!state) {
      ensureGrid();
      if (!modeBoth && (modeAir ? !gridHasAir : !gridHasGround)) continue;
      // Min-scan directly over flat grid cells without allocating per-trap filter closures.
      let pick: Unit | undefined;
      let pickSpace = -Infinity;
      let pickDist = Infinity;
      const trigger = d.trigger;
      let minGx = Math.floor((cx - trigger) / TRAP_GRID_CELL) + TRAP_GRID_OFFSET;
      let maxGx = Math.floor((cx + trigger) / TRAP_GRID_CELL) + TRAP_GRID_OFFSET;
      let minGy = Math.floor((cy - trigger) / TRAP_GRID_CELL) + TRAP_GRID_OFFSET;
      let maxGy = Math.floor((cy + trigger) / TRAP_GRID_CELL) + TRAP_GRID_OFFSET;
      if (minGx < 0) minGx = 0;
      if (maxGx >= TRAP_GRID_DIM) maxGx = TRAP_GRID_DIM - 1;
      if (minGy < 0) minGy = 0;
      if (maxGy >= TRAP_GRID_DIM) maxGy = TRAP_GRID_DIM - 1;
      for (let gx = minGx; gx <= maxGx; gx++) {
        const rowOff = gx * TRAP_GRID_DIM;
        for (let gy = minGy; gy <= maxGy; gy++) {
          for (let ui = trapGridHead[rowOff + gy]; ui !== -1; ui = trapGridNext[ui]) {
            const u = gridUnits[ui];
            if (u.hp <= 0) continue;
            const dx = u.x - cx;
            if (dx > trigger || dx < -trigger) continue;
            const dy = u.y - cy;
            if (dy > trigger || dy < -trigger) continue;
            if (isShrink && (u.ejected || (u.spawnedAt ?? 0) > elapsed)) continue;
            if (!modeBoth && !!TROOPS[u.kind].flying !== modeAir) continue;
            if (springCap && (u.springUntil ?? 0) > elapsed) continue;
            const space = u.hero ? 25 : TROOPS[u.kind].space;
            if (
              space < minHousing &&
              !(mineTargetsSieges && (u.kind === 'battleblimp' || u.kind === 'stoneslammer'))
            )
              continue;
            if (!unitTriggersTraps(u)) continue;
            const dist = distance2D(dx, dy);
            if (dist > trigger) continue;
            const lead = springCap ? space - pickSpace : 0;
            if (
              pick === undefined ||
              lead > 0 ||
              (lead === 0 && (dist < pickDist || (dist === pickDist && u.id < pick.id)))
            ) {
              pick = u;
              pickSpace = space;
              pickDist = dist;
            }
          }
        }
      }
      for (let oi = 0; oi < trapGridOverflow.length; oi++) {
        const u = trapGridOverflow[oi];
        if (u.hp <= 0) continue;
        const dx = u.x - cx;
        if (dx > trigger || dx < -trigger) continue;
        const dy = u.y - cy;
        if (dy > trigger || dy < -trigger) continue;
        if (isShrink && (u.ejected || (u.spawnedAt ?? 0) > elapsed)) continue;
        if (!modeBoth && !!TROOPS[u.kind].flying !== modeAir) continue;
        if (springCap && (u.springUntil ?? 0) > elapsed) continue;
        const space = u.hero ? 25 : TROOPS[u.kind].space;
        if (
          space < minHousing &&
          !(mineTargetsSieges && (u.kind === 'battleblimp' || u.kind === 'stoneslammer'))
        )
          continue;
        if (!unitTriggersTraps(u)) continue;
        const dist = distance2D(dx, dy);
        if (dist > trigger) continue;
        const lead = springCap ? space - pickSpace : 0;
        if (
          pick === undefined ||
          lead > 0 ||
          (lead === 0 && (dist < pickDist || (dist === pickDist && u.id < pick.id)))
        ) {
          pick = u;
          pickSpace = space;
          pickDist = dist;
        }
      }
      const target = pick;
      if (!target) continue;
      state = battle.traps[trap.id] = {
        activatedAt: elapsed,
        resolved: false,
        targetId: target.id,
        x: cx,
        y: cy,
      };
      if (trap.npc === 'santa-trap') state.santa = makeSantaState(state, trap.id, battle.seed);
      if (isShrink) state.shrink = makeShrinkState(state);
      // The pinned AirTrapBalloon projectile has DontTrackTarget enabled.
      if (battle.nativeAirBombFixedAim && trap.kind === 'airbomb' && !trap.npc)
        state.impact = { x: target.x, y: target.y };
      if (d.homingSpeed) state.mine = { trail: [], nextTrail: 0 };
      // Springs resolve immediately and provide their own label and sound below.
      if (!springCap && trap.npc !== 'santa-trap' && !isShrink) {
        effect({
          type: 'trap',
          sourceId: trap.id,
          x: cx,
          y: cy,
          text: trap.npc ? NPC_BUILDINGS[trap.npc].name : BUILDINGS[trap.kind].name,
          color: modeAir ? 0xff746c : 0xffd175,
        });
        // A synchronous effect callback may change unit hitpoints mid-phase; invalidate if dead units were omitted.
        if (gridSkippedDead) gridBuilt = false;
      }
      changed = true;
    }
    const canHit = (u: Unit) =>
      u.hp > 0 &&
      (!isShrink || (!u.ejected && (u.spawnedAt ?? 0) <= elapsed)) &&
      ((u.hero ? 25 : TROOPS[u.kind].space) >= minHousing ||
        (mineTargetsSieges && (u.kind === 'battleblimp' || u.kind === 'stoneslammer'))) &&
      (!springCap || (u.springUntil ?? 0) <= elapsed) &&
      (modeBoth || !!TROOPS[u.kind].flying === modeAir);
    const eligible = (u: Unit) => canHit(u) && unitTriggersTraps(u);
    if (state.santa) {
      changed = stepSanta(battle, state) || changed;
      continue;
    }
    if (state.shrink) {
      changed = stepShrink(battle, state) || changed;
      continue;
    }
    if (trap.kind === 'skeletontrap') {
      const count =
        battle.nativeRoster && !trap.npc && battle.catalog !== 'goblin-v1'
          ? nativeTrapValues('skeletontrap', trap.level).spawns
          : skeletonCount(trap.level);
      while ((state.spawned ?? 0) < count) {
        const index = state.spawned ?? 0,
          at = state.activatedAt + SKELETON_TRAP.firstSpawn + index * SKELETON_TRAP.spawnInterval;
        if (at > battle.elapsed + 1e-9) break;
        spawnSkeleton(battle, trap, at, index);
        state.spawned = index + 1;
        changed = true;
      }
      if (state.spawned === count) state.resolved = true;
      continue;
    }
    if (d.homingSpeed) {
      const flight = (state.mine ??= { trail: [], nextTrail: 0 });
      // A mine follows one live air target; loss of that target consumes the shot.
      const homing = unitById(state.targetId);
      const target = homing && eligible(homing) ? homing : undefined;
      if (!target) {
        state.resolved = true;
        flight.resolvedAt = battle.elapsed;
        flight.hit = false;
        changed = true;
        continue;
      }
      const flightDt = Math.min(dt, Math.max(0, battle.elapsed - state.activatedAt - d.delay));
      if (flightDt <= 0) continue;
      const x = target.x - state.x,
        y = target.y - state.y;
      const distance = distance2D(x, y),
        travel = d.homingSpeed * flightDt;
      const from = { x: state.x, y: state.y },
        start = battle.elapsed - flightDt;
      if (distance > travel + 1e-9) {
        state.x += (x / distance) * travel;
        state.y += (y / distance) * travel;
        recordSeekingMineTrail(
          flight,
          state.activatedAt + d.delay,
          start,
          battle.elapsed,
          battle.elapsed,
          from,
          state,
          false,
        );
        continue;
      }
      state.x = target.x;
      state.y = target.y;
      flight.resolvedAt = start + distance / d.homingSpeed;
      flight.hit = true;
      recordSeekingMineTrail(
        flight,
        state.activatedAt + d.delay,
        start,
        flight.resolvedAt,
        battle.elapsed,
        from,
        state,
        true,
      );
      hurtUnit(battle, target, d.damage, battle.elapsed, undefined, true);
      state.resolved = true;
      changed = true;
      effect({
        type: 'blast',
        sourceId: trap.id,
        x: state.x,
        y: state.y,
        radius: 0.6,
        toAir: true,
        color: 0xff3c46,
      });
      continue;
    }
    if (d.targets === 'air') {
      if (battle.elapsed + 1e-9 < state.activatedAt + d.delay) continue;
      const target = state.impact ?? unitById(state.targetId);
      if (target) {
        const remaining = Math.max(dt, state.activatedAt + d.delay - battle.elapsed + dt);
        const fraction = Math.min(1, dt / remaining);
        state.x += (target.x - state.x) * fraction;
        state.y += (target.y - state.y) * fraction;
      }
    }
    if (battle.elapsed + 1e-9 < state.activatedAt + d.delay) continue;
    state.resolved = true;
    changed = true;
    const power = d.damage;
    if (d.springCapacity) {
      const springing = unitById(state.targetId);
      const target = springing && eligible(springing) ? springing : undefined;
      if (!target) continue;
      const nativeSpring =
        battle.nativeSpringEjection &&
        battle.nativeRoster &&
        !trap.npc &&
        battle.catalog !== 'goblin-v1';
      let damage = power;
      if (
        !nativeSpring &&
        battle.nativeSpringPetDamage &&
        battle.nativeRoster &&
        !trap.npc &&
        battle.catalog !== 'goblin-v1' &&
        isPetUnitKind(target.kind)
      ) {
        // Native 18.400.22 d3d694 multiplies the clamped integer percent before dividing.
        const reduction = nativeTrapValues(trap.kind, trap.level).petDamageReductionPercent;
        damage = Math.trunc((power * Math.max(0, Math.min(100, 100 - reduction))) / 100);
      }
      const outcome = nativeSpring
        ? nativeSpringTrapOutcome(target, trap.level, power)
        : target.hero
          ? { ejected: false, hp: Math.max(0, target.hp - power * 0.5), bounce: true }
          : {
              ...springOutcome(
                TROOPS[target.kind].space,
                target.hp,
                springCapacity(trap.level),
                damage,
              ),
              bounce: true,
            };
      target.hp = outcome.hp;
      target.ejected = outcome.ejected;
      if (outcome.ejected)
        target.spent = true; // No death bomb from a troop flung out of the village.
      else if (outcome.bounce) {
        target.springUntil = battle.elapsed + SPRING_AIRTIME;
        target.attacking = false;
        target.path = [];
        target.pathAt = 0;
      }
      effect({ type: 'spring', x: target.x, y: target.y });
    } else {
      // Trigger eligibility is separate from splash eligibility for these Home traps.
      const splashWithoutTrigger =
        !trap.npc &&
        ((trap.kind === 'airbomb' && battle.nativeAirBombSplashEligibility) ||
          (trap.kind === 'bomb' && battle.nativeBombSplashEligibility) ||
          (trap.kind === 'giantbomb' && battle.nativeGiantBombSplashEligibility));
      const splashEligible = splashWithoutTrigger
        ? (u: Unit) => canHit(u) && !u.native?.burrowed
        : eligible;
      for (const u of battle.units)
        if (splashEligible(u) && distance2D(u.x - state.x, u.y - state.y) <= d.radius) {
          hurtUnit(battle, u, power, battle.elapsed, undefined, true);
          // Version 45: bombs push small troops (Pushback / PushbackHousingLimit).
          if (
            'pushback' in d &&
            d.pushback &&
            u.hp > 0 &&
            (u.hero ? 25 : TROOPS[u.kind].space) <=
              ((d as { pushbackHousing?: number }).pushbackHousing ?? 0)
          ) {
            fling(battle, u, state.x, state.y, d.pushback as number);
            gridBuilt = false; // Positions moved: later trigger searches rebuild.
          }
        }
      effect({
        type: 'blast',
        x: state.x,
        y: state.y,
        radius: d.radius,
        toAir: d.targets === 'air',
        color: d.targets === 'air' ? 0xff7065 : 0xff9a3c,
      });
    }
  }
  return changed;
}
