import { flameFlingerBurstStats } from './native-flame-flinger';
import { superDragonBurstStats } from './native-super-dragon';
import { BUILDINGS, TROOPS } from './data';
import { chainRef, resolveChainTarget, type ChainRef, type ChainTarget } from './chain-targets';
import {
  hasAlertedDefenderInReach,
  hasDefenderCandidates,
  nearestAlertedDefender,
  preferredHeroTarget,
  preferredOrCommitted,
  type DefenderFightTraits,
} from './defenders';
import { distance2D } from './distance';
import { splitTiming } from './garrison-kinds';
import { targetableBuilding } from './hidden-tesla';
import { nativeUnitRow, type NativeUnitStats } from './native-units';
import { unitAttackIntervalScale } from './native-status';
import type { Battle, Building, Unit } from './model';
import type { NativeTroopContext } from './native-troops';

interface NativePreAttackCharge {
  key: string;
  age: number;
  lastAt: number;
  waiting?: true;
}
export interface NativeAttackWindupState {
  remaining: number;
  recovery: number;
  recoveryAtStart: number;
  actionDt: number;
  lastAt: number;
  engaged?: true;
  target?: ChainRef;
  /** Seconds relative to the original ActionFrame: windup before it, follow-through after. */
  animationOffset?: number;
  /** Versions 159/200/202: Bowler family and Super Wizard audio uses wall time independently of attack-speed scaling. */
  audio?: {
    dt: number;
    sequence: number;
    charge?: NativePreAttackCharge;
    history?: { key: string; at: number }[];
  };
}
const state = (unit: Unit): NativeAttackWindupState =>
  ((unit.native ??= {})[unit.kind === 'bowler' ? 'bowler' : 'attackWindup'] ??= {
    remaining: 0,
    recovery: 0,
    recoveryAtStart: 0,
    actionDt: 0,
    lastAt: 0,
  });

/** Families with a recorded active-wall-time source pre-attack sample. */
export function nativePreAttackAudioEnabled(battle: Battle | undefined, unit: Pick<Unit, 'kind'>) {
  return !!(
    (battle?.nativeBowlerPreAttack && unit.kind === 'bowler') ||
    (battle?.nativeSuperWizardPreAttack && unit.kind === 'superwizard') ||
    (battle?.nativeSuperBowlerPreAttack && unit.kind === 'superbowler')
  );
}

/** Forced selection discards a pending target and cue, retaining clock and recovery metadata. */
export function cancelNativeAttackWindup(unit: Unit) {
  const st = unit.kind === 'bowler' ? unit.native?.bowler : unit.native?.attackWindup;
  if (!st) return;
  delete st.engaged;
  delete st.target;
  delete st.animationOffset;
  if (st.audio) delete st.audio.charge;
  unit.attacking = false;
}

function resolveBuilding(ctx: NativeTroopContext, id: number): Building | undefined {
  const building = ctx.buildingsById.get(id);
  if (!building || building.hp <= 0) return undefined;
  const ok = ctx.isTargetable ? ctx.isTargetable(building) : targetableBuilding(ctx.battle, building);
  return ok ? building : undefined;
}
function buildingGap(unit: Unit, b: Building) {
  const size = BUILDINGS[b.kind].size;
  return distance2D(
    Math.max(b.x - unit.x, 0, unit.x - b.x - size),
    Math.max(b.y - unit.y, 0, unit.y - b.y - size),
  );
}
const statsTimingCache = new WeakMap<NativeUnitStats, ReturnType<typeof splitTiming>>();
function timingFor(unit: Unit, stats: NativeUnitStats) {
  if (unit.kind === 'superdragon' && unit.native?.superDragonBurst)
    return superDragonBurstStats(stats.level).timing;
  if (unit.kind === 'flameflinger' && unit.native?.flameFlingerBurst)
    return flameFlingerBurstStats(stats.level).timing;
  let timing = statsTimingCache.get(stats);
  if (!timing) {
    timing = splitTiming(nativeUnitRow(unit.kind, stats.level));
    statsTimingCache.set(stats, timing);
  }
  return timing;
}
/** Reusable scratch traits for `advanceNativeAttackWindup` (never re-entrant). */
const windupTraits: DefenderFightTraits = {
  prefersDefenses: undefined,
  prefersResources: undefined,
  healer: undefined,
  wallBreaker: undefined,
  flying: undefined,
  splash: undefined,
  airTargets: false,
  preferHeroes: undefined,
};
function pose(unit: Unit, st: NativeAttackWindupState, stats: NativeUnitStats) {
  const timing = timingFor(unit, stats);
  st.animationOffset = st.engaged
    ? st.recovery > 1e-9
      ? timing.recovery - st.recovery
      : -st.remaining
    : undefined;
}

/** Active samples pause with Freeze; completed takes keep their natural one-shot tails. */
function advanceAudio(unit: Unit, st: NativeAttackWindupState, at: number, initialAge?: number) {
  const audio = st.audio;
  if (!audio) return;
  if (!st.engaged || !st.target) {
    delete audio.charge;
    return;
  }
  const start = (age: number): NativePreAttackCharge => ({
    key: `troop:${unit.id}:preAttack:${++audio.sequence}`,
    age,
    lastAt: at,
  });
  if (initialAge !== undefined) audio.charge = { ...start(initialAge), waiting: true };
  if (st.recovery > 1e-9) {
    if (!audio.charge?.waiting) delete audio.charge;
    return;
  }
  const active =
    audio.dt * (st.actionDt > 0 ? Math.max(0, 1 - st.recoveryAtStart / st.actionDt) : 0);
  if (active <= 1e-9) return;
  const charge = (audio.charge ??= start(0));
  charge.age += active;
  charge.lastAt = at;
  delete charge.waiting;
}
function releaseAudio(st: NativeAttackWindupState, at: number) {
  const audio = st.audio,
    charge = audio?.charge;
  if (!audio || !charge || charge.waiting) return;
  const history = (audio.history ??= []);
  history.push({ key: charge.key, at: at - charge.age });
  if (history.length > 16) history.splice(0, history.length - 16);
  delete audio.charge;
}

function windupAirTargets(battle: Battle, kind: string): boolean {
  switch (kind) {
    case 'witch':
    case 'superwitch':
      return !!battle.nativeWitchWindup;
    case 'electrotitan':
      return !!battle.nativeElectroTitanWindup;
    case 'apprenticewarden':
      return !!battle.nativeApprenticeWindup;
    case 'headhunter':
      return !!battle.nativeHeadhunterWindup;
    case 'thrower':
      return !!battle.nativeThrowerWindup;
    case 'dragonrider':
      return !!battle.nativeDragonRiderWindup;
    case 'babydragon':
      return !!battle.nativeBabyDragonWindup;
    case 'superminion':
      return !!battle.nativeSuperMinionLongShots;
    case 'minion':
      return !!battle.nativeMinionWindup;
    case 'dragon':
      return !!battle.nativeDragonWindup;
    case 'superdragon':
      return !!battle.nativeSuperDragonBurst;
    case 'booger':
      return !!battle.nativeBoogerWindup;
    case 'spellbat':
      return !!battle.nativeSpellBatWindup;
    case 'lavapup':
    case 'icehoundpup':
      return !!battle.nativeHoundPupWindup;
    case 'archer':
      return !!battle.nativeArcherWindup;
    case 'superarcher':
      return !!battle.nativeSuperArcherWindup;
    case 'superwizard':
      return !!battle.nativeSuperWizardWindup;
    case 'wizard':
      return !!battle.nativeWizardWindup;
    default:
      return false;
  }
}

/**
 * Advances active attack time once without allocating a release callback.
 * Returns `false` when the normal router should run, `true` when still winding up,
 * or the `ChainTarget` to release now (caller then invokes `completeNativeAttackWindup`).
 */
export function advanceNativeAttackWindup(
  ctx: NativeTroopContext,
  unit: Unit,
  stats: NativeUnitStats,
  dt: number,
  actionDt: number,
): boolean | ChainTarget {
  const st = state(unit),
    battle = ctx.battle,
    at = battle.elapsed,
    effects = unit.native?.effects,
    hold = effects ? Math.max(effects.frozenUntil ?? 0, effects.stunUntil ?? 0) : 0,
    active = hold > 0 && dt > 0 ? Math.min(1, Math.max(0, at - hold) / dt) : 1;
  if (nativePreAttackAudioEnabled(battle, unit))
    (st.audio ??= { dt: 0, sequence: 0 }).dt = dt * active;
  st.actionDt = (actionDt * active) / unitAttackIntervalScale(unit, at);
  st.recoveryAtStart = st.recovery;
  st.recovery = Math.max(0, st.recovery - st.actionDt);
  if (st.engaged) st.remaining -= st.actionDt;
  st.lastAt = at;
  unit.cooldown = Math.max(0, st.engaged ? st.remaining : st.recovery);
  const ref = st.target;
  const airTargets = !!ref && stats.airTargets && windupAirTargets(battle, unit.kind);
  let targetBuilding: Building | undefined;
  let defenderTarget: Extract<ChainTarget, { defender: unknown }> | undefined;
  if (ref) {
    if (ref.building) {
      targetBuilding = resolveBuilding(ctx, ref.id);
    } else {
      const resolved = resolveChainTarget(ctx, ref, at);
      if (resolved && 'defender' in resolved && (resolved.defender.mode === 'ground' || airTargets))
        defenderTarget = resolved;
    }
  }
  // Walking units have no committed cast. Their clocks above still advance, but they need
  // neither defender traits nor interruption searches until a target has been acquired.
  if (!targetBuilding && !defenderTarget) {
    if (st.engaged !== undefined) delete st.engaged;
    if (st.target !== undefined) delete st.target;
    if ('animationOffset' in st) delete st.animationOffset;
    unit.cooldown = st.recovery;
    if (st.audio) advanceAudio(unit, st, at);
    return false;
  }
  if (hasDefenderCandidates(battle)) {
    const preferHeroes =
      battle.nativeHeadhunterWindup && unit.kind === 'headhunter' ? stats.preferHeroes : undefined;
    if (
      preferHeroes ||
      defenderTarget ||
      hasAlertedDefenderInReach(battle, unit, airTargets)
    ) {
      const troop = TROOPS[unit.kind];
      const notBowler = unit.kind !== 'bowler';
      const traits = windupTraits;
      traits.prefersDefenses = notBowler
        ? stats.preferredClass === 'Defense' || !!stats.preferredBuilding || undefined
        : troop.prefersDefenses;
      traits.prefersResources = notBowler
        ? stats.preferredClass === 'Resource' || undefined
        : troop.prefersResources;
      traits.healer = troop.healer;
      traits.wallBreaker =
        troop.wallBreaker ||
        (battle.nativeSuperWallBreakerWindup && unit.kind === 'superwallbreaker') ||
        (battle.nativeWallWreckerWindup && unit.kind === 'wallwrecker') ||
        undefined;
      traits.flying = troop.flying;
      traits.splash = troop.splash;
      traits.airTargets = airTargets;
      traits.preferHeroes = preferHeroes;
      const preferredHero = preferHeroes ? preferredHeroTarget(battle, unit, traits) : undefined;
      let interrupted =
        !!preferredHero && (!defenderTarget || defenderTarget.defender.id !== preferredHero.id);
      if (!interrupted) {
        const checksBuilding =
          notBowler && (!!traits.prefersDefenses || !!traits.prefersResources);
        if (defenderTarget) {
          if (
            checksBuilding &&
            preferredOrCommitted(
              battle,
              unit,
              traits,
              ctx.buildings,
              ctx.isTargetable ?? ((building) => targetableBuilding(battle, building)),
            )
          )
            interrupted = true;
        } else {
          // Check cheap alerted defenders before scanning buildings for preference retention.
          const candidate = nearestAlertedDefender(battle, unit, traits);
          if (candidate) {
            const committedWall =
              targetBuilding!.kind === 'wall' && (notBowler || !!battle.nativeBowlerWallWindup);
            if (
              !committedWall ||
              distance2D(candidate.x - unit.x, candidate.y - unit.y) <= stats.range + 1e-6
            ) {
              if (
                !(
                  checksBuilding &&
                  preferredOrCommitted(
                    battle,
                    unit,
                    traits,
                    ctx.buildings,
                    ctx.isTargetable ?? ((building) => targetableBuilding(battle, building)),
                  )
                )
              )
                interrupted = true;
            }
          }
        }
      }
      if (interrupted) {
        delete st.engaged;
        delete st.target;
        delete st.animationOffset;
        unit.cooldown = st.recovery;
        if (st.audio) advanceAudio(unit, st, at);
        return false;
      }
    }
  }
  const distance = defenderTarget
    ? distance2D(defenderTarget.defender.x - unit.x, defenderTarget.defender.y - unit.y)
    : buildingGap(unit, targetBuilding!);
  if (
    ((battle.nativeMinerWindup && unit.kind === 'miner') ||
      (battle.nativeSuperMinerWindup && unit.kind === 'superminer') ||
      (battle.nativeBattleDrillWindup && unit.kind === 'battledrill')) &&
    distance > stats.range + 1e-6
  ) {
    // Reburrowing ends the exposed swing; emergence must begin a fresh charge.
    delete st.engaged;
    delete st.animationOffset;
    unit.cooldown = st.recovery;
    return false;
  }
  if (st.recovery > 1e-9) {
    // An active burst has already committed its remaining projectiles. Finish that take
    // against a living target before moving to start another burst.
    const bursting =
      (unit.kind === 'superdragon' && unit.native?.superDragonBurst?.shotsLeft) ||
      (unit.kind === 'flameflinger' && unit.native?.flameFlingerBurst?.shotsLeft);
    if (distance > stats.range + 1e-6 && !bursting) {
      delete st.engaged;
      delete st.animationOffset;
    }
    pose(unit, st, stats);
    advanceAudio(unit, st, at);
    return false;
  }
  pose(unit, st, stats);
  advanceAudio(unit, st, at);
  if (!st.engaged) return false;
  if (st.remaining > 1e-9) {
    if (distance > stats.range + 1e-6) return false;
    unit.attacking = true;
    return true;
  }
  unit.attacking = true;
  releaseAudio(st, at);
  return defenderTarget ?? { building: targetBuilding! };
}

export function completeNativeAttackWindup(
  ctx: NativeTroopContext,
  unit: Unit,
  stats: NativeUnitStats,
) {
  const st = state(unit),
    overshoot = Math.min(0, st.remaining),
    timing = timingFor(unit, stats);
  st.remaining = timing.period + overshoot;
  st.recovery = Math.max(0, timing.recovery + overshoot);
  unit.cooldown = st.remaining;
  pose(unit, st, stats);
  // A zero-recovery Booger still draws its source contact frame on physical release.
  if (ctx.battle.nativeBoogerWindup && unit.kind === 'booger' && timing.recovery === 0)
    st.animationOffset = 0;
}

/** Advances active attack time once; the normal ground router handles unfinished chases. */
export function stepNativeAttackWindup(
  ctx: NativeTroopContext,
  unit: Unit,
  stats: NativeUnitStats,
  dt: number,
  actionDt: number,
  release: (target: ChainTarget) => void,
) {
  const result = advanceNativeAttackWindup(ctx, unit, stats, dt, actionDt);
  if (typeof result === 'boolean') return result;
  release(result);
  completeNativeAttackWindup(ctx, unit, stats);
  return true;
}

/** A fresh in-range target starts with the source initial charge, after recovery left. */
export function beginNativeAttackWindup(
  unit: Unit,
  stats: NativeUnitStats,
  target: ChainTarget,
  battle?: Battle,
) {
  const st = state(unit),
    ref = chainRef(target);
  if (!st.engaged || st.target?.id !== ref.id || st.target.building !== ref.building) {
    const timing = timingFor(unit, stats);
    st.target = ref;
    st.engaged = true;
    st.remaining = st.recoveryAtStart + timing.firstHit - st.actionDt;
    unit.cooldown = Math.max(0, st.remaining);
    pose(unit, st, stats);
    if (battle && nativePreAttackAudioEnabled(battle, unit))
      advanceAudio(unit, st, battle.elapsed, timing.charge);
  }
}
