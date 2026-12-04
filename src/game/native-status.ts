import type { Battle, Building, Unit } from './model';
import {
  activeBoostAttackSpeed,
  activeBoostDamage,
  activeBoostSpeed,
  mergeBoost,
  type NativeBoost,
} from './native-boost';
import { healingEligible } from './friendly-unit';
import { nativeRow, num, seconds, tiles } from './native-data';
import { nativeUnitStats } from './native-units';

/**
 * Version 45+ timed effects. Every field is a battle-clock deadline so replays, seeking and
 * long frames resolve identically. Older recordings never create these records.
 */
export interface UnitEffects {
  frozenUntil?: number;
  stunUntil?: number;
  /** Partial freeze, such as the TH13 frost field, as a fraction of normal action speed lost. */
  chill?: { until: number; percent: number };
  /** Strongest active friendly boost; rage-like spells do not stack with each other. */
  boost?: NativeBoost;
  /** Dragon Duke's innate boost, separate from temporary spells and equipment. */
  rampage?: { damage: number; attackSpeed: number; trapProtection: number };
  /** Enemy poison slows and damages over time. */
  poison?: {
    until: number;
    speed: number;
    attackSpeed: number;
    dps: number;
    since: number;
    /** Last poison damage sample; overlapping clouds share one damage clock. */
    tickAt?: number;
  };
  jumpUntil?: number;
  invisibleUntil?: number;
  shield?: { until: number; percent: number };
  iceBlockShield?: { until: number; percent: number };
  /** Temporary health granted by life auras; damage consumes it before hitpoints. */
  extraHp?: {
    until: number;
    amount: number;
    capacity?: number;
    sources?: Record<number, { until: number; capacity: number }>;
  };
  immortalUntil?: number;
  /** Version 95: temporary Phoenix life cannot be healed and ends at this deadline. */
  phoenixRevive?: { until: number; duration: number };
  /** Defensive earthquake casts already felt, for 1/(2n-1) repeated damage. */
  quakeCasts?: number[];
  /** Hero ability attack-interval override (Haste Vial, Stick Horse). */
  attackInterval?: { until: number; seconds: number };
  /** Source ability attack lock; its fixed clock is independent of animation slowdowns. */
  attackDisabledUntil?: number;
  hasteTargetLockUntil?: number;
  /** Flat damage an equipment ability adds, optionally for a number of hits. */
  extraDamage?: {
    until: number;
    amount: number;
    hits?: number;
    range?: number;
    projectile?: string;
    /** Version 81: charged projectile splash captured from the ability row. */
    splash?: number;
  };
  /** Splash and wall jumping while an ability is active (Giant Gauntlet). */
  splash?: { until: number; radius: number; jumper?: boolean };
}
export interface BuildingEffects {
  frozenUntil?: number;
  stunUntil?: number;
  chill?: { until: number; percent: number };
  /** Attack slow applied by frost-on-hit troops. */
  frost?: { until: number; percent: number };
  boost?: NativeBoost;
  invisibleUntil?: number;
  /** Earthquake strike count and the casts already counted, for diminishing repeated quakes. */
  quakes?: number;
  quakeCasts?: string[];
  /** Overgrowth roots: disabled, untargetable and immune to damage. */
  overgrownUntil?: number;
  /** First exposure per burning cast, for ramping pool damage. */
  burn?: Record<string, number>;
  /** Version 227: one sustained poison cap across overlapping Flame Flinger areas. */
  flameBurn?: {
    since: number;
    until: number;
    damage?: { at: number; budget: number; cap: number; dps: number };
  };
}
/** Buildings that attackers cannot choose this sample (Overgrowth, Invisibility). */
export const buildingHidden = (
  battle: Battle,
  building: Pick<Building, 'id'>,
  at = battle.elapsed,
) => {
  const e = battle.buildingEffects?.[building.id];
  return !!e && ((e.overgrownUntil ?? 0) > at + 1e-9 || (e.invisibleUntil ?? 0) > at + 1e-9);
};
export const buildingImmune = (
  battle: Battle,
  building: Pick<Building, 'id'>,
  at = battle.elapsed,
) => (battle.buildingEffects?.[building.id]?.overgrownUntil ?? 0) > at + 1e-9;

export const unitEffects = (unit: Unit): UnitEffects => ((unit.native ??= {}).effects ??= {});
/** Local life bar for temporary Phoenix revival; ordinary hitpoints do not measure this time. */
export function phoenixLifeFraction(unit: Unit, at: number) {
  const life = unit.native?.effects?.phoenixRevive;
  return life && life.until > at + 1e-9
    ? Math.max(0, Math.min(1, (life.until - at) / Math.max(1e-9, life.duration)))
    : undefined;
}
export const buildingEffects = (battle: Battle, building: Pick<Building, 'id'>): BuildingEffects =>
  ((battle.buildingEffects ??= {})[building.id] ??= {});

/** Burrowed or invisible attackers cannot be chosen as targets; older battles never carry either state. */
export const unitHidden = (unit: Unit, at: number) =>
  !!unit.native &&
  (!!unit.native.burrowed ||
    !!unit.native.untargetable ||
    !!unit.native.recalled ||
    (unit.native.effects?.invisibleUntil ?? 0) > at + 1e-9);
/** Burrowed movers and units whose client row disables trap triggers pass over armed traps. */
export const unitTriggersTraps = (unit: Unit) =>
  !unit.native?.burrowed && !unit.native?.noTraps && unit.native?.jellyAttachedRange === undefined;
export const unitFrozen = (unit: Unit, at: number) => {
  const e = unit.native?.effects;
  return !!e && ((e.frozenUntil ?? 0) > at + 1e-9 || (e.stunUntil ?? 0) > at + 1e-9);
};
export const unitInvisible = (unit: Unit, at: number) =>
  (unit.native?.effects?.invisibleUntil ?? 0) > at + 1e-9;
export const buildingDisabled = (
  battle: Battle,
  building: Pick<Building, 'id'>,
  at = battle.elapsed,
) => {
  const e = battle.buildingEffects?.[building.id];
  return !!e && ((e.frozenUntil ?? 0) > at + 1e-9 || (e.stunUntil ?? 0) > at + 1e-9);
};

/** Fraction of normal movement retained after chill, poison and boosts. */
export function unitSpeedScale(unit: Unit, at: number) {
  const e = unit.native?.effects;
  if (!e) return 1;
  if ((e.frozenUntil ?? 0) > at + 1e-9 || (e.stunUntil ?? 0) > at + 1e-9) return 0;
  let scale = 1;
  if (e.chill && e.chill.until > at + 1e-9) scale *= 1 - e.chill.percent;
  if (e.poison && e.poison.until > at + 1e-9) scale *= Math.max(0, 1 + e.poison.speed);
  return scale;
}
/** Extra tiles/second from rage and haste style boosts. */
export const unitSpeedBonus = (unit: Unit, at: number) =>
  activeBoostSpeed(unit.native?.effects?.boost, at);
export const unitDamageScale = (unit: Unit, at: number) => {
  const e = unit.native?.effects;
  if (!e) return 1;
  const boostDamage = activeBoostDamage(e.boost, at);
  const rampageDamage = e.rampage?.damage ?? 0;
  return 1 + (boostDamage > rampageDamage ? boostDamage : rampageDamage);
};
/** Multiplier on the time between attacks. */
export function unitAttackIntervalScale(unit: Unit, at: number) {
  const e = unit.native?.effects;
  if (!e) return 1;
  const boostAttack = activeBoostAttackSpeed(e.boost, at);
  const rampageAttack = e.rampage?.attackSpeed ?? 0;
  let speed = 1 + (boostAttack > rampageAttack ? boostAttack : rampageAttack);
  if (e.poison && e.poison.until > at + 1e-9) speed *= Math.max(0.05, 1 + e.poison.attackSpeed);
  if (e.chill && e.chill.until > at + 1e-9) speed *= Math.max(0.05, 1 - e.chill.percent);
  return 1 / speed;
}
export function buildingAttackIntervalScale(
  battle: Battle,
  building: Pick<Building, 'id'>,
  at: number,
) {
  const e = battle.buildingEffects?.[building.id];
  if (!e) return 1;
  let speed = 1;
  if (e.frost && e.frost.until > at + 1e-9) speed *= Math.max(0.05, 1 - e.frost.percent);
  if (e.chill && e.chill.until > at + 1e-9) speed *= Math.max(0.05, 1 - e.chill.percent);
  return 1 / speed;
}
export const buildingDamageScale = (battle: Battle, building: Pick<Building, 'id'>, at: number) =>
  1 + activeBoostDamage(battle.buildingEffects?.[building.id]?.boost, at);

/**
 * Central attacker damage. Without version 45 effects this is exactly `unit.hp -= amount`.
 * Returns the hitpoints actually removed.
 */
export function hurtUnit(
  battle: Battle,
  unit: Unit,
  amount: number,
  at = battle.elapsed,
  sourceId?: number,
  trap = false,
  secondary = false,
) {
  if (!(amount > 0) || unit.hp <= 0) return 0;
  const state = battle.nativeRoster ? unit.native : undefined;
  // Burrowed and recalled units cannot be damaged at all.
  if (state?.burrowed || state?.recalled || state?.untargetable) return 0;
  const e = state?.effects;
  if (e) {
    if (trap && e.rampage) amount *= Math.max(0, 1 - e.rampage.trapProtection);
    if ((e.immortalUntil ?? 0) > at + 1e-9) return 0;
    const shield = e.shield && e.shield.until > at + 1e-9 ? e.shield.percent : 0;
    const iceBlock =
      e.iceBlockShield && e.iceBlockShield.until > at + 1e-9 ? e.iceBlockShield.percent : 0;
    amount *= Math.max(0, 1 - Math.max(shield, iceBlock));
    if (e.extraHp && e.extraHp.until > at + 1e-9 && e.extraHp.amount > 0) {
      const absorbed = Math.min(amount, e.extraHp.amount);
      e.extraHp.amount -= absorbed;
      amount -= absorbed;
    }
  }
  if (amount <= 0) return 0;
  if (battle.nativeContentExpansion && state && sourceId !== undefined)
    state.lastDamageSource = sourceId;
  if (state) state.damageTaken = (state.damageTaken ?? 0) + Math.min(amount, unit.hp);
  if (
    battle.nativeRevengeDeck &&
    unit.hero === 'duke' &&
    state &&
    sourceId !== undefined &&
    !trap &&
    !secondary
  )
    (state.revengeHits ??= []).push({ sourceId, at, x: unit.x, y: unit.y });
  unit.hp -= amount;
  if (
    battle.nativeGiantGiantRage &&
    unit.kind === 'giantgiant' &&
    unit.hp > 0 &&
    state &&
    !state.giantGiantRaged
  ) {
    const stats = nativeUnitStats(unit.kind, unit.level ?? 1);
    const rage = nativeRow('abilities', stats.ability, stats.abilityLevel);
    const threshold = num(rage, 'ActiveAfterTakingDamage');
    if (threshold > 0 && (state.damageTaken ?? 0) >= threshold) {
      state.giantGiantRaged = true;
      const effects = unitEffects(unit);
      effects.boost = mergeBoost(
        effects.boost,
        stats.ability,
        {
          until: at + seconds(rage, 'DeactivateAfterTime'),
          speed: tiles(rage, 'SpeedBoost'),
          damage: num(rage, 'BoostDamagePercentage') / 100,
        },
        at,
      );
    }
  }
  return amount;
}
export function healUnit(battle: Battle, unit: Unit, amount: number, at = battle.elapsed) {
  if (!(amount > 0) || unit.hp <= 0) return 0;
  if (!healingEligible(battle, unit, at)) return 0;
  if ((unit.native?.effects?.phoenixRevive?.until ?? 0) > at + 1e-9) return 0;
  const before = unit.hp;
  unit.hp = Math.min(unit.maxHp, unit.hp + amount);
  return unit.hp - before;
}
