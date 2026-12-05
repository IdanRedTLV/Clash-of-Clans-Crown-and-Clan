import { buildingDamageScale, hurtUnit, unitHidden } from './native-status';
import { superchargeBonus } from './native-supercharge';
import { TROOPS } from './data';
import { distance2D } from './distance';
import type { Battle, Building, Unit } from './model';
import { infernoStats } from './inferno-weapon';
import {
  infernoTargetKilled,
  tickInfernoScheduler,
  type InfernoScheduler,
  type InfernoPulse,
} from './inferno-scheduler';

export interface InfernoHit extends InfernoPulse {
  at: number;
  fromX: number;
  fromY: number;
  targetX: number;
  targetY: number;
  toAir: boolean;
  damage: number;
  killed: boolean;
}

/**
 * Resolve one scheduler tick against battle units. `at` is simulation seconds;
 * the battle driver must dispatch at 64-ms boundaries. Coordinates are tile units.
 * This adapter uses the game's floating HP arithmetic, not native HP quantization.
 */
const lockedIdsScratch: number[] = [];
const lockedUnitsScratch: Unit[] = [];

export function tickInfernoCombat(
  state: InfernoScheduler,
  tower: { x: number; y: number },
  units: readonly Unit[],
  at: number,
  enabled = true,
  /** Version 51+: shields and immunities apply, and a Rage Spell Tower boosts the beam. */
  native?: Battle,
  /** Late campaign defensive Rage multiplier at this tick; exactly one elsewhere. */
  damageScale = 1,
  /** Campaign beams keep their own tower scaling but share attacker protection. */
  protection = native,
  /** Optional O(1) unit lookup by id from the battle index. */
  lookupUnit?: (id: number) => Unit | undefined,
): InfernoHit[] {
  if (!Number.isFinite(at) || at < 0) throw new Error('Invalid Inferno combat time');
  if (!enabled) {
    tickInfernoScheduler(state, [], false);
    return [];
  }
  const stats = infernoStats(state.level);
  const fromX = tower.x + stats.size[0] / 2;
  const fromY = tower.y + stats.size[1] / 2;
  const range =
    (state.mode === 'multi' ? stats.weapon.alternateRangeSource : stats.weapon.rangeSource) / 100;
  const airTargets = stats.weapon.airTargets;
  const groundTargets = stats.weapon.groundTargets;
  // Fast path: if every slot is already locked on a living, eligible, in-range target (or
  // waiting out its replacement delay), tickInfernoScheduler cannot pick any new candidate.
  let canReuseLocked = true;
  const slots = state.slots;
  for (let i = 0; i < slots.length; i++) {
    if (slots[i].targetId === null && slots[i].replacementMs === 0) {
      canReuseLocked = false;
      break;
    }
  }
  let ids: number[] | undefined;
  let byId: Map<number, Unit> | undefined;
  let lockedCount = 0;
  if (canReuseLocked) {
    lockedIdsScratch.length = 0;
    lockedUnitsScratch.length = 0;
    for (let i = 0; i < slots.length; i++) {
      const tid = slots[i].targetId;
      if (tid === null) continue;
      let found: Unit | undefined;
      if (lookupUnit) {
        found = lookupUnit(tid);
      } else {
        for (let u = 0; u < units.length; u++) {
          if (units[u].id === tid) {
            found = units[u];
            break;
          }
        }
      }
      if (
        !found ||
        found.hp <= 0 ||
        found.ejected ||
        unitHidden(found, at) ||
        (found.spawnedAt ?? 0) > at ||
        !(TROOPS[found.kind].flying ? airTargets : groundTargets)
      ) {
        canReuseLocked = false;
        break;
      }
      const dx = found.x - fromX,
        dy = found.y - fromY;
      if (dx > range || dx < -range || dy > range || dy < -range || distance2D(dx, dy) > range) {
        canReuseLocked = false;
        break;
      }
      let dup = false;
      for (let k = 0; k < lockedCount; k++) {
        if (lockedIdsScratch[k] === tid) {
          dup = true;
          break;
        }
      }
      if (!dup) {
        lockedIdsScratch[lockedCount] = tid;
        lockedUnitsScratch[lockedCount] = found;
        lockedCount++;
      }
    }
    if (canReuseLocked) {
      lockedIdsScratch.length = lockedCount;
      ids = lockedIdsScratch;
    }
  }
  if (!ids) {
    const scored: { unit: Unit; dist: number }[] = [];
    for (let i = 0; i < units.length; i++) {
      const unit = units[i];
      if (
        unit.hp <= 0 ||
        unit.ejected ||
        unitHidden(unit, at) ||
        (unit.spawnedAt ?? 0) > at ||
        !(TROOPS[unit.kind].flying ? airTargets : groundTargets)
      )
        continue;
      const dx = unit.x - fromX;
      if (dx > range || dx < -range) continue;
      const dy = unit.y - fromY;
      if (dy > range || dy < -range) continue;
      const dist = distance2D(dx, dy);
      if (dist <= range) scored.push({ unit, dist });
    }
    // The scheduler reads candidates as a set (surviving beams) plus first-unused picks in
    // order. At most one id per slot is ever used, so ordering only the nearest two per slot
    // (distance, then id, like the old full sort) yields the same picks; the rest stay in.
    const ordered = Math.min(scored.length, state.slots.length * 2);
    for (let i = 0; i < ordered; i++) {
      let best = i;
      for (let j = i + 1; j < scored.length; j++) {
        const a = scored[j],
          b = scored[best];
        if (a.dist < b.dist || (a.dist === b.dist && a.unit.id < b.unit.id)) best = j;
      }
      if (best !== i) {
        const swap = scored[i];
        scored[i] = scored[best];
        scored[best] = swap;
      }
    }
    ids = new Array<number>(scored.length);
    byId = new Map<number, Unit>();
    for (let i = 0; i < scored.length; i++) {
      const unit = scored[i].unit;
      ids[i] = unit.id;
      byId.set(unit.id, unit);
    }
  }
  const pulses = tickInfernoScheduler(state, ids, true);
  if (!pulses.length) return [];
  const hits: InfernoHit[] = [];
  for (let i = 0; i < pulses.length; i++) {
    const pulse = pulses[i];
    let target: Unit;
    if (byId) {
      target = byId.get(pulse.targetId)!;
    } else {
      target = lockedUnitsScratch[0];
      for (let k = 0; k < lockedCount; k++)
        if (lockedIdsScratch[k] === pulse.targetId) {
          target = lockedUnitsScratch[k];
          break;
        }
    }
    const unscaled = (pulse.dps * pulse.intervalMs) / 1000;
    let damage = damageScale === 1 ? unscaled : unscaled * damageScale;
    let killed: boolean;
    if (native) {
      // Supercharged ramp DPS per stage (client mini levels DPS / DPSLv2 / DPSLv3).
      const charged = superchargeBonus('inferno', (tower as Building).supercharge);
      damage +=
        ([charged.dps, charged.dpsLv2, charged.dpsLv3][pulse.stage] * pulse.intervalMs) / 1000;
      damage *= buildingDamageScale(native, tower as Building, at);
    }
    if (protection) {
      hurtUnit(
        protection,
        target,
        damage,
        at,
        protection.nativeRevengeDeck ? (tower as Building).id : undefined,
      );
      killed = target.hp <= 0;
      if (killed) target.hp = 0;
    } else {
      killed = target.hp <= damage;
      target.hp = Math.max(0, target.hp - damage);
    }
    if (killed) {
      target.defeatedAt ??= at;
      infernoTargetKilled(state, pulse.slot);
    }
    hits.push({
      ...pulse,
      at,
      fromX,
      fromY,
      targetX: target.x,
      targetY: target.y,
      toAir: !!TROOPS[target.kind].flying,
      damage,
      killed,
    });
  }
  return hits;
}
