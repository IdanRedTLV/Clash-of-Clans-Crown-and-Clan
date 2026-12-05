import { resolveFlameFlingerImpact } from './native-flame-flinger-impact';
import {
  beginFlameFlingerBurst,
  prepareFlameFlingerBurst,
  stepFlameFlingerBurst,
  flameFlingerBurstStats,
  releaseFlameFlingerShot,
  type FlameFlingerBurstState,
} from './native-flame-flinger';
import { launchRollingLog } from './native-log-launcher';
import { stepTroopLauncher, resolveTroopLauncherImpact } from './native-troop-launcher';
import { attackStoneSlammer } from './native-stone-slammer';
import {
  beginSuperDragonBurst,
  prepareSuperDragonBurst,
  stepSuperDragonBurst,
  superDragonBurstStats,
  type SuperDragonBurstState,
} from './native-super-dragon';
import { chainPoint, type ChainTarget } from './chain-targets';
import { houndUnitDirection } from './native-hound-geometry';
import { releaseHoundAtDefender } from './native-hound-attack';
import { resolveWitchImpact } from './native-witch-attack';
import { resolveRangedAreaImpact } from './native-ranged-area-impact';
import { releaseRangedAtDefender } from './native-ranged-release';
import { superMinionAttackStats, finishSuperMinionOpening } from './native-super-minion';
import { sweepValkyrie } from './native-valkyrie-sweep';
import { launchArcherPiercing, stepArcherPiercing } from './native-super-archer';
import { resolveWardenFireball } from './native-fireball';
import { stepHeroPiercing } from './native-hero-piercing';
import { resolveFrostFlake } from './native-frost-flake';
import { resolveSpikyBall } from './native-spiky-ball';
import { resolveSeekingShield } from './native-seeking-shield';
import { attackSuperWizard, stepSuperWizardBranches } from './native-super-wizard';
import {
  stepElectroDragonCharge,
  beginElectroDragonCharge,
  stepElectroDragonArcs,
  type ElectroDragonState,
} from './native-electro-dragon';
import { attackElectromite, stepElectromiteArcs } from './native-electromite';
import { preferredDefense } from './native-defense-preference';
import { lateActivatedDefense } from './late-campaign';
import { monolithArrow, stepEquipmentDash } from './native-equipment-effects';
import { isSiege } from './special-troops';
import { nativeMiteJump } from './native-mite-jumps';
import { superHogLanding, superHogSplitStats } from './native-super-hog';
import { hogAttackKind } from './native-hog-attacks';
import { SIEGE_BARRACKS_KINDS } from './native-siege-barracks';
import { jellyHeroStats, updateJellyAttachment } from './native-angry-jelly';
import { sneezyCombatStats, sneezySpawner, sneezySummon } from './native-sneezy';
import { distance2D } from './distance';
import { furnaceReleasePoint } from './native-furnace-geometry';
import {
  advanceNativeAttackWindup,
  beginNativeAttackWindup,
  completeNativeAttackWindup,
  type NativeAttackWindupState,
} from './native-attack-windup';
import { nonWallBuildings } from './building-lists';
import {
  BUILDINGS,
  TROOPS,
  isResourceBuilding,
  isTrap,
  type BuildingKind,
  type TroopKind,
  type UnitKind,
} from './data';
import { EXTRA_TROOP_KINDS } from './extra-troops';
import {
  type Defender,
  attackerDefenderTarget,
  damageDefenders,
  hurtDefender,
  hasAlertedDefenderInReach,
  hasDefenderCandidates,
  isGarrisonDefender,
  preferredResource,
  stepAttackerVsDefenders,
  type DefenderFightTraits,
  type DefenderRoute,
} from './defenders';
import { applyDefenderFrost } from './defender-frost';
import { activeAsDefense } from './native-defenses';
import { mergeBoost } from './native-boost';
import {
  rampedDamage,
  finishRampingHit,
  nextRampingCooldown,
  type NativeDamageRamp,
} from './native-damage-ramp';
import { recordInfernoDragonTransition } from './inferno-dragon-transitions';
import { findUnitById, friendlyCombatant, healingEligible, troopHealingEligible } from './friendly-unit';
import { healerContribution } from './healing';
import {
  advanceHealerWindup,
  beginHealerWindup,
  cancelHealerWindup,
  releaseHealerWindup,
  type HealerWindupState,
} from './healer-windup';
import { launchNativeHealing, resolveNativeHealing } from './native-healing';
import {
  applyDefenderHitPoison,
  nativeHitPoison,
  tickDefenderHitPoison,
} from './defender-hit-poison';
import { battleMapSize, type BattleMapSize } from './grid';
import { presentBuilding, targetableBuilding } from './hidden-tesla';
import { flag, nativeRow, num, seconds as nativeSeconds, text, tiles } from './native-data';
import { castNativeSpell, stepNativeSpells, type NativeSpellContext } from './native-spells';
import {
  buildingEffects,
  buildingHidden,
  healUnit,
  unitAttackIntervalScale,
  unitEffects,
  unitFrozen,
  type UnitEffects,
} from './native-status';
import { heroOf, heroStatsFor, petAnchor, petOwner } from './native-heroes';
import { resolvePhoenixRevive } from './native-phoenix';
import {
  heroAttackInterval,
  heroCombatOverrides,
  heroExtraDamage,
  heroLifeSteal,
  spendHeroCharge,
} from './native-hero-abilities';
import {
  isHeroUnitKind,
  isPetUnitKind,
  isSpawnKind,
  nativeUnitLevels,
  nativeUnitRow,
  nativeUnitStats,
  unitKindForName,
  type NativeUnitStats,
} from './native-units';
import { launchProjectile, type CombatProjectile } from './projectiles';
import {
  breachTarget,
  distanceTo,
  findPath,
  pathReachability,
  type Battle,
  type Building,
  type Unit,
} from './model';

/** Version 45+ native roster behavior state, created lazily on the unit. */
export interface NativeUnitState {
  /** Version 139: canonical Hero resurrection time for the next self-regeneration interval. */
  regenerationAt?: number;
  /** Version 109: action-clock charge and recovery, independent of the retained chain packets. */
  electroDragon?: ElectroDragonState;
  bowler?: NativeAttackWindupState;
  attackWindup?: NativeAttackWindupState;
  /** Version 221: a charged first flame and the remaining source burst. */
  superDragonBurst?: SuperDragonBurstState;
  /** Version 228: charged first shot and remaining Flame Flinger projectiles. */
  flameFlingerBurst?: FlameFlingerBurstState;
  /** Version 210: committed friendly-unit cast, separate from enemy target namespaces. */
  healerWindup?: HealerWindupState;
  /** Version 95: the source waiting bird and its separately drawn Egg. */
  phoenixWaiting?: true;
  phoenixEgg?: true;
  untargetable?: true;
  /** Defense-only attack range while riding the Brainwashed hero. */
  jellyAttachedRange?: number;
  effects?: UnitEffects;
  /** Hitpoints actually lost, for damage-triggered spawns. */
  damageTaken?: number;
  giantGiantRaged?: true;
  deploymentAbility?: boolean;
  lastDamageSource?: number;
  /** Version 143: direct incoming hits awaiting Revenge Deck's passive upkeep. */
  revengeHits?: import('./native-revenge-deck').RevengeHit[];
  firingSince?: number;
  /** Version 94: heat belongs to one building or defender, never to a previous target. */
  damageRamp?: NativeDamageRamp;
  dash?: {
    dx: number;
    dy: number;
    remaining: number;
    speed: number;
    damage: number;
    radius: number;
    hit: number[];
  };
  /** Resolved attacks, for units with a declared attack count. */
  attacks?: number;
  /** Battle time the current building target was acquired. */
  targetAt?: number;
  /** Version 91: Wall currently blocking a Hero's building or defender attack. */
  wallTarget?: number;
  /** Next scheduled periodic summon and lifetime summon count. */
  summonAt?: number;
  /** Version 102: original Sneezy attack2 wind-up, separate from ordinary attack cooldown. */
  sneezySummon?: { at: number; until: number };
  summoned?: number;
  /** Bunker spawns released so far. */
  released?: number;
  /** Damage-triggered spawns released so far. */
  damageSpawns?: number;
  /** Version 148: a recalled Witch caster keeps the original owner of its living summons. */
  summonerId?: number;
  /** Next hitpoint decay tick. */
  decayAt?: number;
  /** Aura cast bound to this unit. */
  aura?: number;
  /** Unit or building that created this unit. */
  owner?: number;
  /** Underground movers become targetable while attacking. */
  surfaced?: boolean;
  /** True while an underground unit travels below the village. */
  burrowed?: boolean;
  /** Client row declares TriggersTraps=FALSE. */
  noTraps?: boolean;
  /** Presentation cue for rage-when-alone style abilities. */
  alone?: boolean;
  /** Removed from the field by a Recall Spell and waiting in the deployment bar. */
  recalled?: boolean;
  /** Angry Spell: favors defenses until this time. */
  angryUntil?: number;
  /** Clone Spell copies vanish at this time without death effects. */
  cloneUntil?: number;
  /** Magic Mirror has its own lifetime and retains its existing spell eligibility. */
  mirrorExpiresAt?: number;
  /** Version 176: a Super Hog Rider body releases its two death abilities once. */
  superHogSplit?: true;
  /** Siege machines are immune to troop spells. */
  siege?: boolean;
  /** Units the client marks immune to healing. */
  noHealing?: boolean;
  /** Halves consumed by a merge resolve no death effects. */
  merged?: boolean;
  /** Last attack time; merging units only merge while not fighting. */
  lastAttackAt?: number;
  /** Version 83: personal equipment jump mode, used to discard routes at expiry. */
  equipmentJumping?: true;
  /** Battle time of the last lifetime drain sample (Furnace). */
  drainAt?: number;
  /** Ruin Witch rubble cycle: seek, vacuum, wind up and rest. */
  ruin?: { phase: 'seek' | 'vacuum' | 'windup' | 'rest'; until: number; rubble?: number };
}
/** A unit scheduled to appear later even if its creator is gone (Ruin Knight, thrown Meteormite). */
export interface NativePendingSpawn {
  at: number;
  kind: string;
  level: number;
  x: number;
  y: number;
  hp?: number;
  owner?: number;
  /** Version 108: a thrown cloned half retains the original body’s deadline. */
  cloneUntil?: number;
  throwAnger?: { until: number; castIds: number[] };
  /** A thrown body materializes after its own packet damage, rather than before the unit step. */
  projectileId?: string;
}
export interface NativeDeathBlast {
  sourceId: number;
  x: number;
  y: number;
  at: number;
  damage: number;
  radius: number;
  air: boolean;
  /** Captured Wall preference: Super Wall Breaker from 204, ordinary Wall Breaker from 206. */
  wallMultiplier?: number;
  resolved?: boolean;
}
export interface NativeChainHop {
  sourceId: number;
  at: number;
  x: number;
  y: number;
  damage: number;
  remaining: number;
  distance: number;
  reduction: number;
  delay: number;
  hit: number[];
}
export interface NativeTroopContext extends NativeSpellContext {
  /** Known targets: concealed Teslas and traps are already excluded. */
  buildings: Building[];
  /** Same list by id: replaces the per-unit linear find on retarget. */
  buildingsById: Map<number, Building>;
  /** Walls inside active Jump Spells: every ground route passes over them. */
  passableWalls: Set<number>;
  /**
   * Walls by tile for per-waypoint lookups; hp verified live at each hit.
   * Rebuilt with the context; cleared when the building list is reassigned.
   */
  wallTile?: Map<number, Building>;
  /**
   * Shared per-tick A* budget for large battles (same gate as the legacy loop).
   * Absent in small battles so historical hashes are untouched.
   */
  pathBudget?: { count: number; limit: number };
  /**
   * Per-tick building targetability (trap/concealment/hiding precomputed by the
   * model; hp checked live). Absent in hand-built contexts, which fall back to
   * the slow check.
   */
  isTargetable?: (b: Building) => boolean;
  /** Jump Spell rings for findPath; absent outside the stepped tick. */
  breaches?: readonly { x: number; y: number }[];
  /**
   * Buildings with Jump-opened walls removed, refreshed per tick like
   * `buildings`. Falls back to `buildings` when no ring is open.
   */
  routableBuildings?: Building[];
  nextId(): number;
  troopLevel(kind: TroopKind): number;
  /** Optional non-wall, non-trap building subset for fast target selection (same order). */
  targetBuildings?: readonly Building[];
  /** Route lists shared by every search this tick (see routeBuildings). */
  routeCache?: { open: number; walker?: Building[]; jumper?: Building[] };
}

const NATIVE_TROOPS = new Set<string>(EXTRA_TROOP_KINDS);
/** Extra roster and spawned units use native rules; versioned classic families opt in. */
export const nativeBehavior = (battle: Battle, kind: UnitKind) =>
  !!battle.nativeRoster &&
  ((battle.nativeWallBreakerWindup && kind === 'wallbreaker') ||
    (battle.nativeBalloonWindup && kind === 'balloon') ||
    (battle.nativeArcherWindup && kind === 'archer') ||
    NATIVE_TROOPS.has(kind) ||
    isSpawnKind(kind) ||
    ((isHeroUnitKind(kind) || isPetUnitKind(kind)) && !!battle.nativeHeroRoster));
export const unitLevel = (battle: Battle, u: Pick<Unit, 'kind' | 'level'>) =>
  u.level ?? battle.troopLevels?.[u.kind as TroopKind] ?? 1;
export function statsFor(battle: Battle, u: Pick<Unit, 'kind' | 'level' | 'id'>) {
  const heroes = battle.nativeHeroes;
  if (heroes && u.id !== undefined && isHeroUnitKind(u.kind)) {
    const uid = u.id;
    for (let i = 0; i < heroes.length; i++) {
      const hero = heroes[i];
      if (hero.unitId === uid) {
        const base = heroStatsFor(
          hero,
          battle.townhall ?? 18,
          !!battle.nativeHeroPassiveSpeedDamage,
        );
        return jellyHeroStats(battle, hero, base);
      }
    }
  }
  const base = nativeUnitStats(u.kind, unitLevel(battle, u));
  return u.kind === 'sneezy' ? sneezyCombatStats(battle, u, base) : base;
}

function completeHeroAttack(battle: Battle, unit: Unit) {
  if (
    !(
      battle.nativeHeroLifeSteal ||
      battle.nativeChampionRocketSpears ||
      battle.nativePrinceNobleIron
    ) ||
    !isHeroUnitKind(unit.kind)
  )
    return;
  const hero = heroOf(battle, unit);
  if (!hero) return;
  if (battle.nativeHeroLifeSteal) heroLifeSteal(battle, hero, unit);
  if (
    (battle.nativeChampionRocketSpears && hero.kind === 'champion') ||
    (battle.nativePrinceNobleIron && hero.kind === 'prince')
  )
    spendHeroCharge(unit, battle.elapsed);
}

/** Shared surfacing transition; intrinsic abilities run once per emergence. */
function surfaceUndergroundUnit(
  ctx: NativeTroopContext,
  unit: Unit,
  at: number,
  target?: Building,
  defender?: Defender,
) {
  const state = unit.native!;
  if (!state.surfaced && ctx.battle.nativeDiggySurfaceStun && unit.kind === 'diggy') {
    const defenseTarget = target && activeAsDefense(ctx.battle, target);
    const defenderTarget =
      ctx.battle.nativeDiggyDefenderStun &&
      defender?.mode === 'ground' &&
      (defender.kind === 'hero' || isGarrisonDefender(defender));
    if (defenseTarget || defenderTarget) {
      const s = statsFor(ctx.battle, unit);
      const row = nativeRow('abilities', s.ability, s.abilityLevel);
      const until = at + nativeSeconds(row, 'StunTargetOnActivateTime');
      if (defenseTarget) {
        const e = buildingEffects(ctx.battle, target);
        e.stunUntil = Math.max(e.stunUntil ?? 0, until);
        ctx.battle.defenseStuns[target.id] = Math.max(
          ctx.battle.defenseStuns[target.id] ?? 0,
          until,
        );
        delete ctx.battle.defenseTargets[target.id];
      }
      if (defenderTarget) defender.stunnedUntil = Math.max(defender.stunnedUntil ?? 0, until);
    }
  }
  if (!state.surfaced && unit.kind === 'battledrill') {
    const row = nativeRow('abilities', 'BattleDrillStunOnSurface');
    castNativeSpell(
      ctx.battle,
      text(row, 'SelfSpell'),
      num(row, 'SelfSpellLevel', 1),
      'attack',
      unit.x,
      unit.y,
      { at, owner: unit.id },
    );
  }
  state.surfaced = true;
  state.burrowed = false;
}

/** Client building names used by preferred-target columns. */
const BUILDING_NAME: Partial<Record<BuildingKind, string>> = {
  airdefense: 'Air Defense',
  townhall: 'Town Hall',
  wall: 'Wall',
};
const buildingName = (kind: BuildingKind) => BUILDING_NAME[kind] ?? BUILDINGS[kind].name;
const matchesDefensePreference = (battle: Battle, b: Building, at = battle.elapsed) =>
  b.npc !== 'tutorial-cannon' &&
  (preferredDefense(battle, b, at) ||
    (!!battle.nativeLateDefensePreference && lateActivatedDefense(battle, b, at)));
const matchesPreferred = (battle: Battle, s: NativeUnitStats, b: Building, at = battle.elapsed) =>
  s.preferredBuilding
    ? buildingName(b.kind) === s.preferredBuilding
    : s.preferredClass === 'Defense'
      ? matchesDefensePreference(battle, b, at)
      : s.preferredClass === 'Resource'
        ? preferredResource(battle, b)
        : s.preferredClass === 'Wall'
          ? b.kind === 'wall'
          : false;

/** Flags that other combat systems read directly from the unit. */
export function initialNativeState(kind: UnitKind, level: number, owner?: number): NativeUnitState {
  const s = nativeUnitStats(kind, level);
  return {
    ...(owner !== undefined ? { owner } : {}),
    ...(isSiege(kind) ? { siege: true } : {}),
    ...(s.immuneToHealing ? { noHealing: true } : {}),
    ...(s.underground ? { burrowed: true } : {}),
    ...(!s.triggersTraps ? { noTraps: true } : {}),
  };
}
/** Deterministic unit creation shared by death splits, summons and damage spawns. */
export function spawnNativeUnit(
  ctx: NativeTroopContext,
  kind: UnitKind,
  level: number,
  x: number,
  y: number,
  at: number,
  owner?: number,
) {
  const battle = ctx.battle;
  const count = nativeUnitLevels(kind);
  const s = nativeUnitStats(kind, Math.max(1, Math.min(count, level)));
  const spot = s.flying
    ? clampToMap(x, y, battleMapSize(battle))
    : openGround(ctx.buildings, x, y, battleMapSize(battle));
  const unit: Unit = {
    id: ctx.nextId(),
    kind,
    level: s.level,
    x: spot.x,
    y: spot.y,
    hp: s.hp,
    maxHp: s.hp,
    cooldown: 0,
    target: null,
    path: [],
    pathAt: 0,
    attacking: false,
    spawnedAt: at,
    native: initialNativeState(kind, s.level, owner),
  };
  // Units spawned by a Clone Spell copy inherit its expiry.
  const source = owner === undefined ? undefined : findUnitById(battle, owner);
  if (source?.native?.cloneUntil !== undefined) unit.native!.cloneUntil = source.native.cloneUntil;
  battle.units.push(unit);
  ctx.effect({ type: 'spawn', x: unit.x, y: unit.y });
  return unit;
}
function clampToMap(x: number, y: number, mapSize: BattleMapSize) {
  return {
    x: Math.max(0.5, Math.min(mapSize - 0.5, x)),
    y: Math.max(0.5, Math.min(mapSize - 0.5, y)),
  };
}
const openGroundMinX = new Float64Array(64);
const openGroundMinY = new Float64Array(64);
const openGroundMaxX = new Float64Array(64);
const openGroundMaxY = new Float64Array(64);
/** Ground units never appear inside a standing footprint; search outward one ring at a time. */
function openGround(buildings: Building[], x: number, y: number, mapSize: BattleMapSize) {
  const start = clampToMap(x, y, mapSize);
  const sx = start.x,
    sy = start.y;
  let startBlocked = false;
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    if (b.hp <= 0 || sx < b.x || sy < b.y) continue;
    if (b.kind === 'wall' || isTrap(b.kind)) continue;
    const size = BUILDINGS[b.kind].size;
    if (sx < b.x + size && sy < b.y + size) {
      startBlocked = true;
      break;
    }
  }
  if (!startBlocked) return start;
  // Collect only standing non-wall, non-trap footprints overlapping the max ring radius (3.5 tiles).
  const loX = sx - 4,
    hiX = sx + 4,
    loY = sy - 4,
    hiY = sy + 4;
  let nearCount = 0;
  let overflow: Building[] | undefined;
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    if (b.hp <= 0 || b.x > hiX || b.y > hiY) continue;
    if (b.kind === 'wall' || isTrap(b.kind)) continue;
    const size = BUILDINGS[b.kind].size;
    const bx2 = b.x + size,
      by2 = b.y + size;
    if (bx2 <= loX || by2 <= loY) continue;
    if (nearCount < 64) {
      openGroundMinX[nearCount] = b.x;
      openGroundMinY[nearCount] = b.y;
      openGroundMaxX[nearCount] = bx2;
      openGroundMaxY[nearCount] = by2;
      nearCount++;
    } else {
      (overflow ??= []).push(b);
    }
  }
  const hi = mapSize - 0.5;
  for (let ring = 1; ring < 8; ring++) {
    const steps = ring * 8;
    const radius = ring * 0.5;
    for (let i = 0; i < steps; i++) {
      const angle = (i / steps) * Math.PI * 2;
      let px = sx + Math.cos(angle) * radius;
      let py = sy + Math.sin(angle) * radius;
      if (px < 0.5) px = 0.5;
      else if (px > hi) px = hi;
      if (py < 0.5) py = 0.5;
      else if (py > hi) py = hi;
      let blocked = false;
      for (let k = 0; k < nearCount; k++) {
        if (
          px >= openGroundMinX[k] &&
          py >= openGroundMinY[k] &&
          px < openGroundMaxX[k] &&
          py < openGroundMaxY[k]
        ) {
          blocked = true;
          break;
        }
      }
      if (!blocked && overflow) {
        for (let k = 0; k < overflow.length; k++) {
          const b = overflow[k];
          const size = BUILDINGS[b.kind].size;
          if (px >= b.x && py >= b.y && px < b.x + size && py < b.y + size) {
            blocked = true;
            break;
          }
        }
      }
      if (!blocked) return { x: px, y: py };
    }
  }
  return start;
}
/** Positions evenly around a point; randomized rows use the battle seed and source id. */
function ringPoint(
  battle: Battle,
  source: Unit,
  index: number,
  count: number,
  distance: number,
  random: boolean,
  stableHound = false,
) {
  const turn = random ? hash(battle.seed + source.id * 31, index) : index / Math.max(1, count);
  const reach = random
    ? distance * Math.sqrt(hash(battle.seed + source.id * 17, index + 101))
    : distance;
  if (stableHound) {
    const direction = houndUnitDirection(turn);
    return { x: source.x + direction.x * reach, y: source.y + direction.y * reach };
  }
  const angle = turn * Math.PI * 2;
  return { x: source.x + Math.cos(angle) * reach, y: source.y + Math.sin(angle) * reach };
}
function hash(seed: number, index: number) {
  let v = (Math.imul(seed | 0, 0x27d4eb2d) ^ Math.imul(index + 1, 0x165667b1)) >>> 0;
  v = Math.imul(v ^ (v >>> 15), 0x85ebca6b) >>> 0;
  v = Math.imul(v ^ (v >>> 13), 0xc2b2ae35) >>> 0;
  return ((v ^ (v >>> 16)) >>> 0) / 0x100000000;
}

/** Source master-target pets borrow only their own living Hero's eligible target. */
function followPetMaster(ctx: NativeTroopContext, unit: Unit, s: NativeUnitStats) {
  if (!(
    ((ctx.battle.nativeDiggyMasterTarget && unit.kind === 'diggy') ||
      (ctx.battle.nativePhoenixResurrection && unit.kind === 'phoenix')) &&
    s.preferMasterTarget
  ))
    return false;
  const hero = petAnchor(ctx.battle, unit)?.hero;
  if (!hero || hero.ejected || hero.native?.recalled) return false;
  const at = ctx.battle.elapsed;
  const reset = () => {
    unit.path = [];
    unit.pathAt = 0;
    unit.native!.targetAt = at;
    if (s.underground) {
      unit.native!.surfaced = false;
      unit.native!.burrowed = true;
    }
  };
  const wall = ctx.buildingsById.get(hero.native?.wallTarget ?? -1);
  const blocker =
    wall?.kind === 'wall' && wall.hp > 0 && !ctx.passableWalls.has(wall.id) ? wall : undefined;
  if (!blocker && hero.defenderTarget !== undefined) {
    const target = attackerDefenderTarget(ctx.battle, unit, hero.defenderTarget, {
      airTargets: s.airTargets,
    });
    if (target && target.spawnedAt <= at) {
      if (unit.defenderTarget !== target.id) reset();
      unit.defenderTarget = target.id;
    }
    return false;
  }
  const target = blocker ?? ctx.buildingsById.get(hero.target ?? -1);
  const targetable = ctx.isTargetable ?? ((b: Building) => targetableBuilding(ctx.battle, b));
  if (!target || !targetable(target)) return false;
  if (unit.target !== target.id || unit.defenderTarget !== undefined) reset();
  unit.target = target.id;
  delete unit.defenderTarget;
  // A committed Hero building target takes priority over Diggy's independent alert scan.
  return true;
}

/** Choose the nearest eligible building, honoring the unit's native favorite target. */
function chooseTarget(ctx: NativeTroopContext, u: Unit, base: NativeUnitStats) {
  const battle = ctx.battle;
  const angry = (u.native?.angryUntil ?? 0) > battle.elapsed + 1e-9 && base.heal <= 0;
  const s = angry ? { ...base, preferredClass: 'Defense', preferredBuilding: '' } : base;
  const siegeRow = isSiege(u.kind) ? nativeRow('characters', s.name, s.level) : undefined;
  if (siegeRow && text(siegeRow, 'PreferredMovementTarget') === 'Town Hall') {
    const hall = ctx.buildings.find((b) => b.kind === 'townhall' && b.hp > 0);
    if (hall) return hall;
  }
  const wallDamageOnly =
    battle.nativeSiegeWallDamageOnly && siegeRow && flag(siegeRow, 'PreferredTargetNoTargeting');
  if (s.preferredClass === 'Wall' && !wallDamageOnly) {
    const ignoresJumpWalls =
      battle.nativeJumpWallBreakerTargets &&
      (u.kind === 'wallbreaker' || u.kind === 'superwallbreaker');
    const breach = breachTarget(
      u,
      ignoresJumpWalls ? (ctx.routableBuildings ?? ctx.buildings) : ctx.buildings,
      !!battle.nativeSubtiles,
      battleMapSize(ctx.battle),
    );
    if (breach) return breach;
  }
  const targetable = ctx.isTargetable ?? ((v: Building) => targetableBuilding(battle, v));
  // One pass over the known buildings keeps the nearest of three pools (same order and
  // tie-break as filtering each pool): the preferred match, then (for a named favorite such as
  // Air Defense) any defense, then any building.
  const wantPreferred = !!(s.preferredClass || s.preferredBuilding);
  const wantDefense = !!s.preferredBuilding;
  let best: Building | undefined,
    bestDistance = Infinity,
    favorite: Building | undefined,
    favoriteDistance = Infinity,
    defense: Building | undefined,
    defenseDistance = Infinity;
  const ux = u.x,
    uy = u.y;
  const scanBuildings = ctx.targetBuildings ?? ctx.buildings;
  for (let i = 0; i < scanBuildings.length; i++) {
    const b = scanBuildings[i];
    if (b.kind === 'wall' || !targetable(b)) continue;
    const size = BUILDINGS[b.kind].size;
    const dx = Math.max(b.x - ux, 0, ux - b.x - size);
    const dy = Math.max(b.y - uy, 0, uy - b.y - size);
    const cap = wantDefense
      ? Math.max(bestDistance, favoriteDistance, defenseDistance)
      : wantPreferred
        ? Math.max(bestDistance, favoriteDistance)
        : bestDistance;
    if (dx > cap + 1e-9 || dy > cap + 1e-9) continue;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (nearer(d, bestDistance, b, best)) {
      best = b;
      bestDistance = d;
    }
    if (
      wantPreferred &&
      matchesPreferred(battle, s, b) &&
      nearer(d, favoriteDistance, b, favorite)
    ) {
      favorite = b;
      favoriteDistance = d;
    }
    if (
      wantDefense &&
      matchesDefensePreference(battle, b) &&
      nearer(d, defenseDistance, b, defense)
    ) {
      defense = b;
      defenseDistance = d;
    }
  }
  return favorite ?? (wantDefense ? defense : undefined) ?? best;
}
const nearer = (d: number, distance: number, b: Building, best: Building | undefined) =>
  d < distance - 1e-9 || (Math.abs(d - distance) <= 1e-9 && !!best && b.id < best.id);

/**
 * Group-following support units trail the nearest cluster of friendly housing.
 * 32×32 sub-cell CSR grid (`subCell = radius / 2`) with a 32-bit occupancy mask per row:
 * - Center sub-cell `(0, 0)` has max distance `sqrt(2)/2 * R < R` (always interior).
 * - Each of the 5 rows in the `5×5` neighborhood extracts a 5-bit mask of non-empty cells
 *   via bit shifts, skipping empty sub-cells completely.
 * - Per-cell `cellUpper` (sum of `5×5` neighborhood) seeds `anchorBound[a]`, enabling exact
 *   hot-anchor branch-and-bound pruning in `groupAnchor` without changing tie-break order.
 */
const GROUP_SUB_SHIFT = 4;
const GROUP_SUB_SIDE = 32;
const GROUP_SUB_CELLS = GROUP_SUB_SIDE * GROUP_SUB_SIDE;
const GROUP_SUB_MIN = -GROUP_SUB_SHIFT;
const GROUP_SUB_MAX = GROUP_SUB_SIDE - GROUP_SUB_SHIFT;
const GROUP_SUB_SAFE_MIN = GROUP_SUB_MIN + 2;
const GROUP_SUB_SAFE_MAX = GROUP_SUB_MAX - 2;

interface GroupWeights {
  tick: number;
  radius: number;
  living: number;
  subCell: number;
  hasOverflow: boolean;
  hotAnchor: number;
  /** Living units' positions and housing as they stood when the first follower asked. */
  x: Float64Array;
  y: Float64Array;
  space: Float64Array;
  unitCell: Int32Array;
  /** Flat 32×32 CSR sub-cell storage with 32-bit row masks (zero heap allocations per tick). */
  rowMask: Uint32Array;
  cellCount: Int32Array;
  cellSpace: Float64Array;
  cellUpper: Int32Array;
  cellStart: Int32Array;
  cellWrite: Int32Array;
  cellMinX: Float64Array;
  cellMaxX: Float64Array;
  cellMinY: Float64Array;
  cellMaxY: Float64Array;
  touched: Int32Array;
  touchedLen: number;
  sortedX: Float64Array;
  sortedY: Float64Array;
  sortedSpace: Float64Array;
  anchors: Unit[];
  /** Snapshot index, memoized exact weight (-1 = uncomputed), and upper bound parallel to `anchors`. */
  anchorIndices: Int32Array;
  anchorWeights: Int32Array;
  anchorBound: Int32Array;
}
const kindFollowsGroupCache: Record<string, boolean> = Object.create(null);
function kindFollowsGroup(kind: UnitKind): boolean {
  const cached = kindFollowsGroupCache[kind];
  if (cached !== undefined) return cached;
  const result = !!nativeUnitStats(kind, 1).groups;
  kindFollowsGroupCache[kind] = result;
  return result;
}
const groupWeightCache = new WeakMap<Battle, GroupWeights>();
let anchorCandPos = new Int32Array(256);

function anchorWeight(snapshot: GroupWeights, anchorPos: number, minNeeded = 0) {
  const known = snapshot.anchorWeights[anchorPos];
  if (known >= 0) return known;
  const at = snapshot.anchorIndices[anchorPos];
  const radius = snapshot.radius;
  const rLow = Math.max(0, radius - 1e-12);
  const rHigh = radius + 1e-12;
  const rSqLow = rLow * rLow;
  const rSqHigh = rHigh * rHigh;
  const sx = snapshot.x,
    sy = snapshot.y,
    sp = snapshot.space;
  const ax = sx[at],
    ay = sy[at];
  let space = 0;
  const subCell = snapshot.subCell;
  if (subCell > 0 && !snapshot.hasOverflow) {
    const cx = Math.floor(ax / subCell);
    const cy = Math.floor(ay / subCell);
    if (
      cx >= GROUP_SUB_SAFE_MIN &&
      cx < GROUP_SUB_SAFE_MAX &&
      cy >= GROUP_SUB_SAFE_MIN &&
      cy < GROUP_SUB_SAFE_MAX
    ) {
      const row = cy + GROUP_SUB_SHIFT;
      const col = cx + GROUP_SUB_SHIFT;
      const shift = col - 2;
      const rowMask = snapshot.rowMask;
      const cellCount = snapshot.cellCount;
      const cellSpace = snapshot.cellSpace;
      const cellStart = snapshot.cellStart;
      const cellMinX = snapshot.cellMinX;
      const cellMaxX = snapshot.cellMaxX;
      const cellMinY = snapshot.cellMinY;
      const cellMaxY = snapshot.cellMaxY;
      const sortedX = snapshot.sortedX;
      const sortedY = snapshot.sortedY;
      const sortedSpace = snapshot.sortedSpace;
      const centerIdx = (row << 5) + col;
      // Center cell (0, 0) has diagonal sqrt(2)/2 * R < R: always 100% interior.
      space = cellSpace[centerIdx];
      // Upper bound on final weight: every rejected unit/cell lowers it monotonically, allowing
      // exact early abort as soon as this anchor can no longer reach `minNeeded`.
      let upper = snapshot.cellUpper[centerIdx];
      for (let ry = row - 2; ry <= row + 2; ry++) {
        let m = (rowMask[ry] >>> shift) & 0x1f;
        if (ry === row) m &= 0x1b;
        if (m === 0) continue;
        const rowOff = (ry << 5) + shift;
        while (m !== 0) {
          const bit = m & -m;
          m ^= bit;
          const cIdx = rowOff + (31 - Math.clz32(bit));
          const cnt = cellCount[cIdx];
          if (cnt === 1) {
            const pos = cellStart[cIdx];
            const ox = sortedX[pos] - ax;
            const oy = sortedY[pos] - ay;
            const d2 = ox * ox + oy * oy;
            if (d2 <= rSqLow || (d2 <= rSqHigh && Math.sqrt(d2) <= radius)) {
              space += sortedSpace[pos];
            } else {
              upper -= sortedSpace[pos];
              if (upper < minNeeded) {
                if (upper < snapshot.anchorBound[anchorPos]) snapshot.anchorBound[anchorPos] = upper;
                return -1;
              }
            }
            continue;
          }
          const minX = cellMinX[cIdx],
            maxX = cellMaxX[cIdx];
          const nearX = minX > ax ? minX - ax : ax > maxX ? ax - maxX : 0;
          const minY = cellMinY[cIdx],
            maxY = cellMaxY[cIdx];
          const nearY = minY > ay ? minY - ay : ay > maxY ? ay - maxY : 0;
          const nearSq = nearX * nearX + nearY * nearY;
          if (nearSq > rSqHigh || (nearSq > rSqLow && Math.sqrt(nearSq) > radius)) {
            upper -= cellSpace[cIdx];
            if (upper < minNeeded) {
              if (upper < snapshot.anchorBound[anchorPos]) snapshot.anchorBound[anchorPos] = upper;
              return -1;
            }
            continue;
          }
          const farX = ax - minX > maxX - ax ? ax - minX : maxX - ax;
          const farY = ay - minY > maxY - ay ? ay - minY : maxY - ay;
          const farSq = farX * farX + farY * farY;
          if (farSq <= rSqLow || (farSq <= rSqHigh && Math.sqrt(farSq) <= radius)) {
            space += cellSpace[cIdx];
            continue;
          }
          const start = cellStart[cIdx];
          const end = start + cnt;
          for (let p = start; p < end; p++) {
            const ox = sortedX[p] - ax;
            const oy = sortedY[p] - ay;
            const d2 = ox * ox + oy * oy;
            if (d2 <= rSqLow || (d2 <= rSqHigh && Math.sqrt(d2) <= radius)) {
              space += sortedSpace[p];
            } else {
              upper -= sortedSpace[p];
              if (upper < minNeeded) {
                if (upper < snapshot.anchorBound[anchorPos]) snapshot.anchorBound[anchorPos] = upper;
                return -1;
              }
            }
          }
        }
      }
      snapshot.anchorWeights[anchorPos] = space;
      snapshot.anchorBound[anchorPos] = space;
      return space;
    }
  }
  // Exact fallback for sub-unit radius or off-board coordinates.
  const living = snapshot.living;
  for (let i = 0; i < living; i++) {
    const ox = sx[i] - ax;
    if (ox > radius || ox < -radius) continue;
    const oy = sy[i] - ay;
    if (oy > radius || oy < -radius) continue;
    const d2 = ox * ox + oy * oy;
    if (d2 <= rSqLow || (d2 <= rSqHigh && Math.sqrt(d2) <= radius)) space += sp[i];
  }
  snapshot.anchorWeights[anchorPos] = space;
  snapshot.anchorBound[anchorPos] = space;
  return space;
}

function groupAnchor(battle: Battle, u: Unit, s: NativeUnitStats, following: boolean) {
  // Snapshot the living units once per tick; weigh an anchor only when a follower in range
  // asks for it. Weights read the snapshot, so they equal what a full pass at that moment
  // would have measured no matter how many units have moved since.
  let cached = groupWeightCache.get(battle);
  // Keyed by radius too: every group follower shares one radius today, but a unit with its
  // own must not read weights measured with another's.
  if (!cached || cached.tick !== battle.elapsed || cached.radius !== s.groupRadius) {
    const units = battle.units;
    const friendlyCheck = !!battle.nativeFriendlyEligibility;
    const elapsed = battle.elapsed;
    const uLen = units.length;
    if (!cached) {
      const capacity = Math.max(16, uLen);
      cached = {
        tick: elapsed,
        radius: s.groupRadius,
        living: 0,
        subCell: 0,
        hasOverflow: false,
        hotAnchor: -1,
        x: new Float64Array(capacity),
        y: new Float64Array(capacity),
        space: new Float64Array(capacity),
        unitCell: new Int32Array(capacity),
        rowMask: new Uint32Array(GROUP_SUB_SIDE),
        cellCount: new Int32Array(GROUP_SUB_CELLS),
        cellSpace: new Float64Array(GROUP_SUB_CELLS),
        cellUpper: new Int32Array(GROUP_SUB_CELLS),
        cellStart: new Int32Array(GROUP_SUB_CELLS),
        cellWrite: new Int32Array(GROUP_SUB_CELLS),
        cellMinX: new Float64Array(GROUP_SUB_CELLS),
        cellMaxX: new Float64Array(GROUP_SUB_CELLS),
        cellMinY: new Float64Array(GROUP_SUB_CELLS),
        cellMaxY: new Float64Array(GROUP_SUB_CELLS),
        touched: new Int32Array(GROUP_SUB_CELLS),
        touchedLen: 0,
        sortedX: new Float64Array(capacity),
        sortedY: new Float64Array(capacity),
        sortedSpace: new Float64Array(capacity),
        anchors: [],
        anchorIndices: new Int32Array(capacity),
        anchorWeights: new Int32Array(capacity),
        anchorBound: new Int32Array(capacity),
      };
      groupWeightCache.set(battle, cached);
    } else {
      cached.tick = elapsed;
      cached.radius = s.groupRadius;
      cached.hotAnchor = -1;
      if (cached.x.length < uLen) {
        const capacity = uLen * 2;
        cached.x = new Float64Array(capacity);
        cached.y = new Float64Array(capacity);
        cached.space = new Float64Array(capacity);
        cached.unitCell = new Int32Array(capacity);
        cached.sortedX = new Float64Array(capacity);
        cached.sortedY = new Float64Array(capacity);
        cached.sortedSpace = new Float64Array(capacity);
        cached.anchorIndices = new Int32Array(capacity);
        cached.anchorWeights = new Int32Array(capacity);
        cached.anchorBound = new Int32Array(capacity);
      }
      const cellCount = cached.cellCount;
      const cellSpace = cached.cellSpace;
      const touched = cached.touched;
      const tLen = cached.touchedLen;
      for (let t = 0; t < tLen; t++) {
        const idx = touched[t];
        cellCount[idx] = 0;
        cellSpace[idx] = 0;
      }
      cached.rowMask.fill(0);
      cached.touchedLen = 0;
      cached.anchors.length = 0;
    }
    const subCell = s.groupRadius >= 1 ? s.groupRadius * 0.5 : 0;
    cached.subCell = subCell;
    const sx = cached.x,
      sy = cached.y,
      sp = cached.space,
      unitCell = cached.unitCell,
      rowMask = cached.rowMask,
      cellCount = cached.cellCount,
      cellSpace = cached.cellSpace,
      cellMinX = cached.cellMinX,
      cellMaxX = cached.cellMaxX,
      cellMinY = cached.cellMinY,
      cellMaxY = cached.cellMaxY,
      touched = cached.touched,
      anchors = cached.anchors,
      anchorIndices = cached.anchorIndices,
      anchorWeights = cached.anchorWeights,
      anchorBound = cached.anchorBound;
    let i = 0,
      anchorCount = 0,
      touchedLen = 0,
      totalSpace = 0,
      hasOverflow = false;
    for (let k = 0; k < uLen; k++) {
      const other = units[k];
      if (other.hp <= 0 || (friendlyCheck && !friendlyCombatant(other, elapsed))) continue;
      const ox = other.x,
        oy = other.y,
        housing = TROOPS[other.kind].space;
      sx[i] = ox;
      sy[i] = oy;
      sp[i] = housing;
      totalSpace += housing;
      if (subCell > 0 && !hasOverflow) {
        const gx = Math.floor(ox / subCell),
          gy = Math.floor(oy / subCell);
        if (
          gx >= GROUP_SUB_MIN &&
          gx < GROUP_SUB_MAX &&
          gy >= GROUP_SUB_MIN &&
          gy < GROUP_SUB_MAX
        ) {
          const row = gy + GROUP_SUB_SHIFT;
          const col = gx + GROUP_SUB_SHIFT;
          const flatIdx = (row << 5) + col;
          unitCell[i] = flatIdx;
          const prev = cellCount[flatIdx];
          if (prev === 0) {
            touched[touchedLen++] = flatIdx;
            rowMask[row] |= 1 << col;
            cellMinX[flatIdx] = cellMaxX[flatIdx] = ox;
            cellMinY[flatIdx] = cellMaxY[flatIdx] = oy;
          } else {
            if (ox < cellMinX[flatIdx]) cellMinX[flatIdx] = ox;
            if (ox > cellMaxX[flatIdx]) cellMaxX[flatIdx] = ox;
            if (oy < cellMinY[flatIdx]) cellMinY[flatIdx] = oy;
            if (oy > cellMaxY[flatIdx]) cellMaxY[flatIdx] = oy;
          }
          cellCount[flatIdx] = prev + 1;
          cellSpace[flatIdx] += housing;
        } else {
          hasOverflow = true;
        }
      }
      // Anchor candidates in unit order: units that do not follow a group themselves. Units
      // missing from the snapshot (spawned later this tick) could never win a weight of 0.
      if (!kindFollowsGroup(other.kind)) {
        anchors.push(other);
        anchorIndices[anchorCount] = i;
        anchorWeights[anchorCount] = -1;
        anchorCount++;
      }
      i++;
    }
    cached.living = i;
    cached.touchedLen = touchedLen;
    cached.hasOverflow = hasOverflow;
    if (subCell > 0 && !hasOverflow && i > 0) {
      const cellStart = cached.cellStart,
        cellWrite = cached.cellWrite,
        cellUpper = cached.cellUpper;
      let cursor = 0;
      for (let t = 0; t < touchedLen; t++) {
        const cIdx = touched[t];
        cellStart[cIdx] = cursor;
        cellWrite[cIdx] = cursor;
        cursor += cellCount[cIdx];
        const row = cIdx >> 5;
        const col = cIdx & 31;
        if (row >= 2 && row < GROUP_SUB_SIDE - 2 && col >= 2 && col < GROUP_SUB_SIDE - 2) {
          const shift = col - 2;
          let upper = 0;
          for (let ry = row - 2; ry <= row + 2; ry++) {
            let m = (rowMask[ry] >>> shift) & 0x1f;
            if (m === 0) continue;
            const rowOff = (ry << 5) + shift;
            while (m !== 0) {
              const bit = m & -m;
              m ^= bit;
              upper += cellSpace[rowOff + (31 - Math.clz32(bit))];
            }
          }
          cellUpper[cIdx] = upper;
        } else {
          cellUpper[cIdx] = totalSpace;
        }
      }
      const sortedX = cached.sortedX,
        sortedY = cached.sortedY,
        sortedSpace = cached.sortedSpace;
      for (let j = 0; j < i; j++) {
        const cIdx = unitCell[j];
        const pos = cellWrite[cIdx]++;
        sortedX[pos] = sx[j];
        sortedY[pos] = sy[j];
        sortedSpace[pos] = sp[j];
      }
      let bestSeedUpper = -1;
      let seedAnchor = -1;
      for (let a = 0; a < anchorCount; a++) {
        const uBound = cellUpper[unitCell[anchorIndices[a]]];
        anchorBound[a] = uBound;
        if (uBound > bestSeedUpper) {
          bestSeedUpper = uBound;
          seedAnchor = a;
        }
      }
      cached.hotAnchor = seedAnchor;
    } else {
      for (let a = 0; a < anchorCount; a++) anchorBound[a] = totalSpace;
    }
  }
  // Capture at the same first follower as before, even if it can already attack. Later
  // followers must read those positions; only the unused anchor selection can be skipped.
  if (!following) return undefined;
  const snapshot = cached;
  const anchors = snapshot.anchors;
  const anchorLen = anchors.length;
  const bound = snapshot.anchorBound;
  const range = s.groupRange;
  const rLow = Math.max(0, range - 1e-12);
  const rHigh = range + 1e-12;
  const rSqLow = rLow * rLow;
  const rSqHigh = rHigh * rHigh;
  const ux = u.x,
    uy = u.y,
    uid = u.id;
  let best: Unit | undefined;
  let bestPos = -1;
  let weight = 0;
  const hot = snapshot.hotAnchor;
  if (hot >= 0 && hot < anchorLen) {
    const ally = anchors[hot];
    if (ally.id !== uid && ally.hp > 0) {
      const dx = ally.x - ux;
      if (dx <= range && dx >= -range) {
        const dy = ally.y - uy;
        if (dy <= range && dy >= -range) {
          const d2 = dx * dx + dy * dy;
          if (d2 <= rSqLow || (d2 <= rSqHigh && Math.sqrt(d2) <= range)) {
            const space = anchorWeight(snapshot, hot);
            if (space > 0) {
              weight = space;
              best = ally;
              bestPos = hot;
            }
          }
        }
      }
    }
  }
  // Collect only surviving in-range candidates (bound >= weight before bestPos, > weight after),
  // then evaluate the highest-bound in-range seed first so `weight` jumps immediately and prunes
  // nearly all remaining `anchorWeight` evaluations while preserving exact earliest-index ties.
  if (anchorCandPos.length < anchorLen) anchorCandPos = new Int32Array(anchorLen * 2);
  const candPos = anchorCandPos;
  let candCount = 0;
  let seedA = -1;
  let seedBound = weight;
  for (let a = 0; a < anchorLen; a++) {
    if (a === bestPos) continue;
    const bnd = bound[a];
    if (bestPos >= 0 && a < bestPos ? bnd < weight : bnd <= weight) continue;
    const ally = anchors[a];
    if (ally.id === uid || ally.hp <= 0) continue;
    const dx = ally.x - ux;
    if (dx > range || dx < -range) continue;
    const dy = ally.y - uy;
    if (dy > range || dy < -range) continue;
    const d2 = dx * dx + dy * dy;
    if (d2 > rSqHigh || (d2 > rSqLow && Math.sqrt(d2) > range)) continue;
    candPos[candCount++] = a;
    if (bnd > seedBound) {
      seedBound = bnd;
      seedA = a;
    }
  }
  if (seedA >= 0) {
    const minNeeded = bestPos >= 0 && seedA < bestPos ? weight : weight + 1;
    const space = anchorWeight(snapshot, seedA, minNeeded);
    if (
      space > 0 &&
      (space > weight || (space === weight && (bestPos < 0 || seedA < bestPos)))
    ) {
      weight = space;
      best = anchors[seedA];
      bestPos = seedA;
    }
  }
  for (let k = 0; k < candCount; k++) {
    const a = candPos[k];
    if (a === bestPos) continue;
    const bnd = bound[a];
    if (bestPos >= 0 && a < bestPos) {
      if (bnd < weight) continue;
      const space = anchorWeight(snapshot, a, weight);
      if (space >= weight && space > 0) {
        weight = space;
        best = anchors[a];
        bestPos = a;
      }
    } else {
      if (bnd <= weight) continue;
      const space = anchorWeight(snapshot, a, weight + 1);
      if (space > weight) {
        weight = space;
        best = anchors[a];
        bestPos = a;
      }
    }
  }
  if (bestPos >= 0) snapshot.hotAnchor = bestPos;
  return best;
}
/** The Warden's follower threshold uses source group weights, not army housing. */
function wardenHasGroup(battle: Battle, warden: Unit, stats: NativeUnitStats) {
  let weight = 0;
  const units = battle.units;
  const elapsed = battle.elapsed;
  const wid = warden.id;
  const wx = warden.x,
    wy = warden.y;
  const range = stats.groupRange;
  const minWeight = stats.groupMinWeight;
  for (let i = 0; i < units.length; i++) {
    const ally = units[i];
    if (ally.hp <= 0 || ally.id === wid) continue;
    const dx = ally.x - wx;
    if (dx > range || dx < -range) continue;
    const dy = ally.y - wy;
    if (dy > range || dy < -range) continue;
    if (!friendlyCombatant(ally, elapsed) || distance2D(dx, dy) > range) continue;
    weight += nativeUnitStats(ally.kind, unitLevel(battle, ally)).friendlyGroupWeight;
    if (weight >= minWeight) return true;
  }
  return false;
}
/**
 * The route list a unit searches on: the known buildings minus the walls it may cross (all of
 * them for a jumper, Jump-opened ones for walkers). Shared per context (one tick), so every
 * search this tick reads one list and the collision grid recognizes it without a rescan.
 */
function routeBuildings(ctx: NativeTroopContext, jumping: boolean) {
  const cache = (ctx.routeCache ??= { open: -1 });
  if (cache.open !== ctx.passableWalls.size) {
    cache.open = ctx.passableWalls.size;
    cache.walker = cache.jumper = undefined;
  }
  if (jumping)
    return (cache.jumper ??=
      ctx.buildings === ctx.battle.buildings
        ? nonWallBuildings(ctx.battle)
        : ctx.buildings.filter((b) => b.kind !== 'wall'));
  if (!ctx.passableWalls.size) return ctx.buildings;
  return (cache.walker ??= ctx.buildings.filter(
    (b) => b.kind !== 'wall' || !ctx.passableWalls.has(b.id),
  ));
}

function isSplitAttackKind(battle: Battle, kind: UnitKind): boolean {
  switch (kind) {
    case 'bowler':
      return !!battle.nativeBowlerWindup;
    case 'golem':
    case 'golemite':
      return !!battle.nativeGolemWindup;
    case 'bear':
      return !!battle.nativeBearWindup;
    case 'ruinknight':
      return !!battle.nativeRuinKnightWindup;
    case 'booger':
      return !!battle.nativeBoogerWindup;
    case 'spellbat':
      return !!battle.nativeSpellBatWindup;
    case 'spellskeletonshielded':
    case 'spellskeleton':
      return !!battle.nativeSpellSkeletonWindup;
    case 'supergiant':
      return !!battle.nativeGiantWindup;
    case 'icegolem':
      return !!battle.nativeIceGolemWindup;
    case 'rootrider':
      return !!battle.nativeRootRiderWindup;
    case 'electrotitan':
      return !!battle.nativeElectroTitanWindup;
    case 'yeti':
    case 'superyeti':
      return !!battle.nativeYetiWindup;
    case 'miner':
      return !!battle.nativeMinerWindup;
    case 'superminer':
      return !!battle.nativeSuperMinerWindup;
    case 'apprenticewarden':
      return !!battle.nativeApprenticeWindup;
    case 'headhunter':
      return !!battle.nativeHeadhunterWindup;
    case 'thrower':
      return !!battle.nativeThrowerWindup;
    case 'dragonrider':
      return !!battle.nativeDragonRiderWindup;
    case 'rocketballoon':
      return !!battle.nativeRocketBalloonWindup;
    case 'balloon':
      return !!battle.nativeBalloonWindup;
    case 'stoneslammer':
      return !!battle.nativeStoneSlammerAttacks;
    case 'wallwrecker':
      return !!battle.nativeWallWreckerWindup;
    case 'battledrill':
      return !!battle.nativeBattleDrillWindup;
    case 'babydragon':
      return !!battle.nativeBabyDragonWindup;
    case 'superdragon':
      return !!battle.nativeSuperDragonBurst;
    case 'flameflinger':
      return !!battle.nativeFlameFlingerBursts;
    case 'superminion':
      return !!battle.nativeSuperMinionLongShots;
    case 'minion':
      return !!battle.nativeMinionWindup;
    case 'archer':
      return !!battle.nativeArcherWindup;
    case 'superbarbarian':
      return !!battle.nativeSuperBarbarianWindup;
    case 'sneakygoblin':
      return !!battle.nativeSneakyGoblinWindup;
    case 'superarcher':
      return !!battle.nativeSuperArcherWindup;
    case 'superwizard':
      return !!battle.nativeSuperWizardWindup;
    case 'superbowler':
      return !!battle.nativeSuperBowlerWindup;
    case 'superwallbreaker':
      return !!battle.nativeSuperWallBreakerWindup;
    case 'wallbreaker':
      return !!battle.nativeWallBreakerWindup;
    case 'valkyrie':
    case 'supervalkyrie':
      return !!battle.nativeValkyrieWindup;
    case 'witch':
    case 'superwitch':
      return !!battle.nativeWitchWindup;
    case 'skeleton':
    case 'bigboy':
      return !!battle.nativeWitchSummonWindup;
    case 'lavahound':
    case 'icehound':
      return !!battle.nativeHoundWindup;
    case 'lavapup':
    case 'icehoundpup':
      return !!battle.nativeHoundPupWindup;
    default:
      return !!(battle.nativeHogWindup && hogAttackKind(kind));
  }
}

function releaseSplitAttack(
  ctx: NativeTroopContext,
  u: Unit,
  s: NativeUnitStats,
  damage: number,
  burstRate: number,
  damageRamp: NativeUnitStats['damageRamp'],
  target: ChainTarget,
) {
  const battle = ctx.battle,
    state = u.native!,
    at = battle.elapsed,
    kind = u.kind;
  const superMiner = kind === 'superminer' && !!battle.nativeSuperMinerWindup;
  const power =
    superMiner && damageRamp
      ? rampedDamage(
          u,
          damageRamp,
          damage,
          'building' in target ? target.building.id : target.defender.id,
          'defender' in target,
          at,
        )
      : damage;
  if (kind === 'superdragon' && battle.nativeSuperDragonBurst) {
    const launched = beginSuperDragonBurst(u, target, at, burstRate),
      flame = superDragonBurstStats(s.level).damage * (damage / s.damage);
    releaseSuperDragonFlame(ctx, u, s, flame, target, launched);
  } else if (kind === 'flameflinger' && battle.nativeFlameFlingerBursts) {
    const launched = beginFlameFlingerBurst(u, s.level, target, at, burstRate),
      shot = flameFlingerBurstStats(s.level).damage * (damage / s.damage);
    releaseFlameFlingerShot(ctx, u, s, shot, target, launched);
  } else if (kind === 'stoneslammer' && battle.nativeStoneSlammerAttacks)
    attackStoneSlammer(ctx, u, s, damage, target);
  else if (kind === 'superarcher' && battle.nativeSuperArcherWindup)
    launchArcherPiercing(ctx, u, damage, target);
  else if (kind === 'superwizard' && battle.nativeSuperWizardWindup)
    attackSuperWizard(ctx, u, damage, target);
  else if ((kind === 'valkyrie' || kind === 'supervalkyrie') && battle.nativeValkyrieWindup)
    sweepValkyrie(ctx, u, s, damage);
  else if ('building' in target) strike(ctx, u, s, target.building, power);
  else if (
    (kind === 'rocketballoon' && battle.nativeRocketBalloonWindup) ||
    (kind === 'balloon' && battle.nativeBalloonWindup)
  ) {
    selfAreaHit(ctx, u, s, damage);
    state.lastAttackAt = at;
    state.attacks = (state.attacks ?? 0) + 1;
  } else if (
    kind === 'witch' ||
    kind === 'superwitch' ||
    kind === 'apprenticewarden' ||
    kind === 'headhunter' ||
    kind === 'thrower' ||
    kind === 'dragonrider' ||
    kind === 'babydragon' ||
    kind === 'superminion' ||
    kind === 'minion' ||
    kind === 'archer' ||
    kind === 'superbowler' ||
    kind === 'lavapup' ||
    kind === 'icehoundpup'
  ) {
    releaseRangedAtDefender(
      ctx,
      u,
      s,
      target.defender,
      damage * (kind === 'headhunter' && target.defender.kind === 'hero' ? s.heroMultiplier : 1),
    );
  } else if (kind === 'lavahound' || kind === 'icehound')
    releaseHoundAtDefender(ctx, u, s, target.defender, damage);
  else if (kind === 'bowler') {
    // Retain the existing defender-targeted release path at this timing boundary.
    launchProjectile(
      battle,
      {
        weapon: battle.nativeBowlerBoulders ? 'native' : 'arrow',
        ...(battle.nativeBowlerBoulders
          ? {
              native: {
                name: s.projectile,
                kind: u.kind,
                level: s.level,
                bowlerAim: { x: target.defender.x, y: target.defender.y },
              },
            }
          : {}),
        sourceId: u.id,
        targetId: target.defender.id,
        targetBuilding: false,
        targetDefender: true,
        fromX: u.x,
        fromY: u.y,
        x: target.defender.x,
        y: target.defender.y,
        fromAir: false,
        toAir: false,
        damage,
        splash: s.splash,
      },
      ctx.effect,
    );
    state.lastAttackAt = at;
    state.attacks = (state.attacks ?? 0) + 1;
  } else {
    hurtDefender(battle, target.defender, power, at);
    if (kind === 'icegolem')
      applyDefenderFrost(target.defender, { seconds: s.frostTime, percent: s.frostPercent }, at);
    ctx.effect({
      type: 'hit',
      sourceId: u.id,
      targetId: target.defender.id,
      targetDefender: true,
      ...(kind === 'booger' || kind === 'spellbat'
        ? { fromAir: true, toAir: target.defender.mode === 'air' }
        : kind === 'electrotitan'
          ? { toAir: target.defender.mode === 'air' }
          : {}),
      x: u.x,
      y: u.y,
      toX: target.defender.x,
      toY: target.defender.y,
    });
    state.lastAttackAt = at;
    state.attacks = (state.attacks ?? 0) + 1;
  }
  if (superMiner && damageRamp)
    finishRampingHit(u, 'building' in target ? target.building : target.defender, damageRamp);
  if (kind === 'superminion' && battle.nativeSuperMinionLongShots) finishSuperMinionOpening(u, s);
}

export interface NativeStepStats {
  damage: number;
  speed: number;
  heal?: number;
}
/**
 * One simulation sample for a native-roster attacker. `boosted` carries the legacy Rage aura
 * multiplier already applied by the caller.
 */
export function stepNativeUnit(
  ctx: NativeTroopContext,
  u: Unit,
  boosted: NativeStepStats,
  dt: number,
  actionDt = dt,
) {
  const battle = ctx.battle;
  let s = statsFor(battle, u);
  const state = (u.native ??= {});
  const at = battle.elapsed;
  const superMinion = !!(u.kind === 'superminion' && battle.nativeSuperMinionLongShots);
  if (superMinion) s = superMinionAttackStats(s, state.attacks ?? 0);
  const damageRamp = battle.nativeTroopDamageRamp ? s.damageRamp : undefined;
  const infernoCadence = !!(u.kind === 'infernodragon' && battle.nativeInfernoDragonCadence);
  if (damageRamp && state.damageRamp) {
    const previous = state.damageRamp.defender
      ? battle.defenders?.find((d) => d.id === state.damageRamp!.targetId)
      : ctx.buildingsById.get(state.damageRamp.targetId);
    if (previous && previous.hp <= 0) finishRampingHit(u, previous, damageRamp);
  }
  const nativeStickHorse = !!(
    battle.nativeKingStickHorse &&
    u.kind === 'barbarianking' &&
    heroOf(battle, u)
  );
  if ((u.kind === 'royalchampion' && battle.nativeChampionHaste) || nativeStickHorse)
    s = { ...s, rate: heroAttackInterval(u, at, s.rate) };
  if (nativeStickHorse) {
    const jumping = (state.effects?.jumpUntil ?? 0) > at + 1e-9;
    if (jumping !== !!state.equipmentJumping) {
      u.path = [];
      u.pathAt = 0;
      if (jumping) {
        state.equipmentJumping = true;
        if (ctx.buildingsById.get(u.target ?? -1)?.kind === 'wall') u.target = null;
      } else delete state.equipmentJumping;
    }
    if (jumping) s = { ...s, jumper: true };
  }
  const nativeChampion = !!(
    battle.nativeChampionRocketSpears &&
    u.kind === 'royalchampion' &&
    heroOf(battle, u)
  );
  const nativePrince = !!(
    battle.nativePrinceNobleIron &&
    u.kind === 'minionprince' &&
    heroOf(battle, u)
  );
  const attackDisabled =
    battle.nativeSeekingShield &&
    u.kind === 'royalchampion' &&
    (state.effects?.attackDisabledUntil ?? 0) > at + 1e-9;
  const chargedHero = nativeChampion || nativePrince;
  const gauntlet = state.effects?.splash;
  const gauntletSplash =
    battle.nativeKingGauntletSplash &&
    u.kind === 'barbarianking' &&
    heroOf(battle, u) &&
    gauntlet &&
    gauntlet.until > at + 1e-9
      ? gauntlet.radius
      : 0;
  if (gauntletSplash > 0) s = { ...s, splash: gauntletSplash };
  if (chargedHero) {
    const override = heroCombatOverrides(u, at);
    if (
      override.range !== undefined ||
      override.projectile !== undefined ||
      override.splash !== undefined
    )
      s = {
        ...s,
        range: override.range ?? s.range,
        projectile: override.projectile ?? s.projectile,
        splash: override.splash ?? s.splash,
      };
  }
  const evolvingDruid = !!(u.kind === 'druid' && battle.nativeDruidWindup);
  stepLifecycle(ctx, u, s, at);
  if (evolvingDruid && u.kind !== 'druid') {
    delete state.healerWindup;
    delete u.healTarget;
    return;
  }
  if (u.hp <= 0) return;
  if (state.phoenixWaiting || state.phoenixEgg) {
    u.attacking = false;
    return;
  }
  if (state.jellyAttachedRange !== undefined) {
    const owner = petOwner(battle, u);
    const hero = owner ? findUnitById(battle, owner.unitId) : undefined;
    if (owner && hero) updateJellyAttachment(battle, owner, hero);
    if (state.jellyAttachedRange !== undefined) {
      stepAttachedJelly(ctx, u, s, boosted.damage, state.jellyAttachedRange);
      return;
    }
  }
  if (state.effects && unitFrozen(u, at)) {
    u.attacking = false;
    return;
  }
  if (u.kind === 'sneezy' && sneezySummon(battle, u)) {
    u.attacking = true;
    return;
  }
  if (battle.nativeDiggyMasterTarget && isHeroUnitKind(u.kind)) delete state.wallTarget;
  if (state.dash && stepEquipmentDash(ctx, u, dt)) return;
  if (s.ability === 'DisableAttacking') {
    u.attacking = false;
    return;
  }
  // The model already folded boosts, poison and chill into these values.
  const speed = boosted.speed;
  const damage =
    boosted.damage * aloneScale(battle, u, s, state) +
    ((u.kind === 'archerqueen' && battle.nativeQueenVialDamage && heroOf(battle, u)) || chargedHero
      ? heroExtraDamage(u, at)
      : 0);
  if (s.speed <= 0 && !s.summon && !s.bunker && s.range < 0.05) return;
  if (battle.nativeTroopLauncherFriendly && u.kind === 'trooplauncher') {
    stepTroopLauncher(ctx, u, s, dt, actionDt);
    return;
  }
  if (s.heal > 0 && s.dps <= 0 && !isSiege(u.kind)) {
    stepNativeHealer(ctx, u, s, boosted.heal ?? s.heal, speed, dt, actionDt);
    return;
  }
  // Stationary spawners (Furnace) never attack; their timers already ran above.
  if (s.bunker) {
    u.attacking = false;
    return;
  }
  if (s.consumeDebris) {
    stepRuinWitch(ctx, u, s, speed, dt);
    return;
  }
  if (s.mergeTo && stepMerge(ctx, u, s, speed, dt)) return;
  if (u.kind === 'sneezy' && sneezySpawner(battle, u)) {
    // The ability's zero-DPS void attack carries no visible projectile or damage event.
    delete u.defenderTarget;
    let target = ctx.buildingsById.get(u.target ?? -1);
    const targetable = ctx.isTargetable ?? ((b: Building) => targetableBuilding(battle, b));
    if (!target || !targetable(target)) target = chooseTarget(ctx, u, s);
    u.target = target?.id ?? null;
    u.attacking = false;
    if (target) {
      const distance = distanceTo(u, target);
      if (distance > s.range + 1e-9) {
        const edge = {
          x: Math.max(target.x, Math.min(u.x, target.x + BUILDINGS[target.kind].size)),
          y: Math.max(target.y, Math.min(u.y, target.y + BUILDINGS[target.kind].size)),
        };
        moveToward(u, edge, Math.min(speed * dt, distance - s.range));
      }
    }
    return;
  }
  const electroDragon = !!(u.kind === 'electrodragon' && battle.nativeElectroDragon);
  if (electroDragon && stepElectroDragonCharge(ctx, u, s, damage, speed, dt, actionDt)) return;
  const superDragon = !!(u.kind === 'superdragon' && battle.nativeSuperDragonBurst);
  if (superDragon) prepareSuperDragonBurst(u, at);
  const flameFlinger = !!(u.kind === 'flameflinger' && battle.nativeFlameFlingerBursts);
  if (flameFlinger) prepareFlameFlingerBurst(u, at);
  const splitAttack = isSplitAttackKind(battle, u.kind);
  const phaseDt =
    u.kind === 'babydragon' && battle.nativeBabyDragonWindup && state.alone
      ? actionDt *
        (1 +
          num(nativeRow('abilities', s.ability, s.abilityLevel), 'BoostAttackSpeedPercentage') /
            100)
      : actionDt;
  const burstRate =
    (superDragon || flameFlinger) && dt > 0 ? phaseDt / dt / unitAttackIntervalScale(u, at) : 0;
  let windupHandled = false;
  if (splitAttack) {
    const stepResult = advanceNativeAttackWindup(ctx, u, s, dt, phaseDt);
    if (typeof stepResult === 'boolean') windupHandled = stepResult;
    else {
      releaseSplitAttack(ctx, u, s, damage, burstRate, damageRamp, stepResult);
      completeNativeAttackWindup(ctx, u, s);
      windupHandled = true;
    }
  }
  if (
    superDragon &&
    stepSuperDragonBurst(ctx, u, burstRate, (target, launched) => {
      const flame = superDragonBurstStats(s.level).damage * (damage / s.damage);
      releaseSuperDragonFlame(ctx, u, s, flame, target, launched);
    })
  )
    return;
  if (
    flameFlinger &&
    stepFlameFlingerBurst(ctx, u, burstRate, (target, launched) => {
      const shot = flameFlingerBurstStats(s.level).damage * (damage / s.damage);
      releaseFlameFlingerShot(ctx, u, s, shot, target, launched);
    })
  )
    return;
  if (windupHandled) return;
  const masterBuilding = followPetMaster(ctx, u, s);
  // A stale defender target still takes the shared cleanup path, even when all defenders
  // have died. Otherwise skip allocating traits, route, and closures unless this unit can
  // actually engage a defender this tick.
  if (
    !masterBuilding &&
    (u.defenderTarget !== undefined ||
      (hasDefenderCandidates(battle) &&
        s.preferredClass !== 'Wall' &&
        !(s.heal > 0 && s.dps <= 0) &&
        ((u.kind === 'headhunter' && battle.nativeHeadhunterHeroRules) ||
          (u.kind === 'poisonlizard' && battle.nativeAttackerHitPoison) ||
          hasAlertedDefenderInReach(battle, u, s.airTargets))))
  ) {
    const rollingLog = !!(u.kind === 'loglauncher' && battle.nativeLogLauncherPiercing);
    const bowler = !!(u.kind === 'bowler' && battle.nativeBowlerWindup);
    const miteJump = nativeMiteJump(battle, u.kind);
    const electromite = u.kind === 'electromite' && battle.nativeElectromites;
    const meteorThrow = u.kind === 'meteorgolem' && battle.nativeMeteorThrows;
    const heroHunter = u.kind === 'headhunter' && battle.nativeHeadhunterHeroRules;
    const poisonLizard = u.kind === 'poisonlizard' && battle.nativeAttackerHitPoison;
    const jumpingChase =
      s.jumper &&
      (battle.nativeSourceJumperChase ||
        heroHunter ||
        poisonLizard ||
        nativeChampion ||
        nativeStickHorse);
    const rangedFrost = battle.nativeDefenderFrost && s.frostTime > 0 && s.range > 2;
    const nativeHeroAttack = battle.nativeHeroDefenderAttacks && isHeroUnitKind(u.kind);
    const frostArrow = rangedFrost || nativeHeroAttack ? monolithArrow(ctx, u) : undefined;
    const defenderProjectile =
      rangedFrost || miteJump
        ? {
            name: (frostArrow && text(frostArrow, 'Projectile')) || s.frostProjectile || s.projectile,
            kind: u.kind,
            level: s.level,
            ...(s.frostTime > 0 ? { frost: { seconds: s.frostTime, percent: s.frostPercent } } : {}),
          }
        : ((u.kind === 'headhunter' && battle.nativeHeadhunterCards) ||
              poisonLizard ||
              chargedHero ||
              (u.kind === 'phoenix' && battle.nativePhoenixResurrection) ||
              (u.kind === 'sneezy' && battle.nativeSneezyController) ||
              nativeHeroAttack) &&
            s.projectile
          ? {
              name: (frostArrow && text(frostArrow, 'Projectile')) || s.projectile,
              kind: u.kind,
              level: s.level,
            }
          : undefined;
    const readyToAttack = u.cooldown <= 0;
    const undergroundChase = battle.nativeUndergroundDefenderChase && s.underground;
    // Build only the applicable callbacks, without temporary spread objects for every unit
    // on every tick. Assignment order retains the original callback override precedence.
    const traits: DefenderFightTraits = {
      prefersDefenses: s.preferredClass === 'Defense' || !!s.preferredBuilding || undefined,
      prefersResources: s.preferredClass === 'Resource' || undefined,
      wallBreaker: s.preferredClass === 'Wall' || undefined,
      healer: s.heal > 0 && s.dps <= 0,
      flying: s.flying || undefined,
      splash: s.splash || undefined,
      airTargets: s.airTargets,
    };
    if (rollingLog) {
      traits.nativeAttack = (target, power) =>
        launchRollingLog(ctx, u, s, power, { defender: target });
      traits.nativeBuildingAttack = (target, power) => strike(ctx, u, s, target, power);
    }
    if (electromite) {
      traits.prefersBuildings = true;
      traits.nativeAttack = (target, power) =>
        attackElectromite(ctx, u, power, { defender: target });
    }
    if (u.kind === 'superarcher' && battle.nativeArcherPiercing) {
      traits.nativeAttack = (target, power) =>
        launchArcherPiercing(ctx, u, power, { defender: target });
      traits.nativeBuildingAttack = (target, power) => strike(ctx, u, s, target, power);
    }
    if (u.kind === 'superwizard' && battle.nativeSuperWizard) {
      traits.nativeAttack = (target, power) =>
        attackSuperWizard(ctx, u, power, { defender: target });
      traits.nativeBuildingAttack = (target, power) => strike(ctx, u, s, target, power);
    }
    if (meteorThrow) {
      traits.nativeAttack = (target, power) => throwMeteorAtDefender(ctx, u, s, power, target);
      traits.nativeBuildingAttack = (target, power) => strike(ctx, u, s, target, power);
    }
    if (splitAttack && (!bowler || battle.nativeBowlerWallWindup))
      traits.nativeBuildingAttack = (target) =>
        beginNativeAttackWindup(u, s, { building: target }, battle);
    if (heroHunter) {
      traits.preferHeroes = s.preferHeroes;
      traits.heroDamageScale = s.heroMultiplier;
    }
    if (poisonLizard) traits.seekUnalerted = true;
    if (defenderProjectile) traits.nativeProjectile = defenderProjectile;
    if (gauntletSplash > 0) traits.nativeMeleeSplash = gauntletSplash;
    if (undergroundChase) traits.underground = true;
    if (nativeHeroAttack && !s.projectile) traits.nativeDirectHit = true;
    if (damageRamp) {
      traits.nativeDamageRamp = damageRamp;
      traits.nativeDirectHit = !s.projectile;
    }
    if (infernoCadence) traits.nativeRampingCadence = true;
    if (battle.nativeMonolithDefenderDamage && frostArrow)
      traits.nativeTargetHpBonus = num(frostArrow, 'DamagePermilHp') / 1000;

    const route: DefenderRoute = {
      buildings: jumpingChase
        ? routeBuildings(ctx, true)
        : (ctx.routableBuildings ?? ctx.buildings),
      wallTile: ctx.wallTile,
      passableWalls: ctx.passableWalls,
      budget: ctx.pathBudget,
      breaches: ctx.breaches,
    };
    if (jumpingChase) route.jumpWalls = true;
    if (undergroundChase)
      route.enterRange = (target) => surfaceUndergroundUnit(ctx, u, at, undefined, target);
    if (miteJump || electromite) {
      route.targetAcquired = () => {
        state.targetAt = at;
      };
      route.attackReady = () => {
        state.targetAt ??= at;
        return at + 1e-9 >= state.targetAt + s.newTargetDelay;
      };
    }
    if (battle.nativeDiggyMasterTarget && isHeroUnitKind(u.kind))
      route.enterWallRange = (wall) => {
        state.wallTarget = wall.id;
      };
    if (electroDragon)
      route.attackReady = () => {
        const target = battle.defenders?.find((d) => d.id === u.defenderTarget);
        if (target) beginElectroDragonCharge(ctx, u, s, { defender: target });
        return false;
      };
    if (splitAttack) {
      route.enterRange = () => {
        const target = battle.defenders?.find((d) => d.id === u.defenderTarget);
        if (target) {
          if (undergroundChase) surfaceUndergroundUnit(ctx, u, at);
          beginNativeAttackWindup(u, s, { defender: target }, battle);
        }
      };
      route.attackReady = () => false;
    }
    if (attackDisabled) route.attackReady = () => false;
    if (
      stepAttackerVsDefenders(
        battle,
        u,
        { damage, speed, range: s.range, rate: s.rate * unitAttackIntervalScale(u, at) },
        dt,
        ctx.buildings,
        (target, power) => ctx.damageBuilding(target, power, battle.elapsed),
        ctx.effect,
        traits,
        ctx.isTargetable,
        route,
      )
    ) {
      if (attackDisabled) u.attacking = false;
      if (damageRamp && !u.attacking) delete state.damageRamp;
      if (undergroundChase && !u.attacking) {
        state.surfaced = false;
        state.burrowed = true;
      }
      if (readyToAttack && u.cooldown > 0) {
        completeHeroAttack(battle, u);
        if (miteJump) {
          state.attacks = (state.attacks ?? 0) + 1;
          u.hp = 0;
          u.spent = true;
          u.defeatedAt = at;
        }
      }
      return;
    }
  }
  let target = ctx.buildingsById.get(u.target ?? -1);
  const targetable = ctx.isTargetable ?? ((b: Building) => targetableBuilding(battle, b));
  if (!target || !targetable(target)) target = undefined;
  if (!target) {
    target = chooseTarget(ctx, u, s);
    if (!target) {
      u.attacking = false;
      if (damageRamp) delete state.damageRamp;
      return;
    }
    u.target = target.id;
    u.path = [];
    u.pathAt = 0;
    state.targetAt = at;
    if (s.underground) {
      state.surfaced = false;
      state.burrowed = true;
    }
  }
  const distance = distanceTo(u, target);
  if (s.groups) {
    const following =
      distance > s.range + 1e-9 &&
      (!battle.nativeWardenGroupThreshold || u.hero !== 'warden' || wardenHasGroup(battle, u, s));
    const anchor = groupAnchor(battle, u, s, following);
    if (anchor) {
      moveToward(
        u,
        anchor,
        Math.min(speed * dt, Math.max(0, distance2D(anchor.x - u.x, anchor.y - u.y) - 1)),
      );
      return;
    }
  }
  const blimpObjective =
    battle.nativeBlimpObjectiveRelease && u.kind === 'battleblimp' && target.kind === 'townhall';
  const wreckerObjective =
    battle.nativeWreckerObjectiveRelease && u.kind === 'wallwrecker' && target.kind === 'townhall';
  // The path endpoint stays in the last open subtile on either side of a footprint edge.
  const wreckerReach = 1e-5;
  if ((blimpObjective && distance <= 1e-9) || (wreckerObjective && distance <= wreckerReach)) {
    u.hp = 0;
    u.defeatedAt = at;
    return;
  }
  if (
    ((distance > s.range && (u.kind === 'battleblimp' || u.kind === 'loglauncher')) ||
      (blimpObjective && !attackDisabled)) &&
    u.cooldown <= 0
  ) {
    let passing: Building | undefined = target;
    if (u.kind === 'battleblimp' && distance > s.range) {
      // Nearest standing structure in range, lowest id on a tie: the first of the old sort.
      passing = undefined;
      let best = Infinity;
      for (const b of ctx.buildings) {
        if (b.hp <= 0 || isTrap(b.kind)) continue;
        const d = distanceTo(u, b);
        if (d > s.range) continue;
        if (d < best || (d === best && b.id < passing!.id)) {
          best = d;
          passing = b;
        }
      }
    }
    if (passing) {
      u.cooldown = s.rate;
      strike(ctx, u, s, passing, damage);
    }
  }
  if (!blimpObjective && !wreckerObjective && distance <= s.range + 1e-6) {
    if (attackDisabled) {
      u.attacking = false;
      return;
    }
    u.attacking = true;
    if (damageRamp) recordInfernoDragonTransition(battle, u, damageRamp, target.id, false);
    if (s.underground) surfaceUndergroundUnit(ctx, u, at, target);
    if (!splitAttack && at + 1e-9 < (state.targetAt ?? 0) + s.newTargetDelay) return;
    if (splitAttack) {
      beginNativeAttackWindup(u, s, { building: target }, battle);
      return;
    }
    if (u.cooldown > (infernoCadence ? 1e-9 : 0)) return;
    if (electroDragon) {
      beginElectroDragonCharge(ctx, u, s, { building: target });
      return;
    }
    const interval = s.rate * unitAttackIntervalScale(u, at);
    u.cooldown = infernoCadence ? nextRampingCooldown(u, interval, target.id, false) : interval;
    if (damageRamp) {
      strike(ctx, u, s, target, rampedDamage(u, damageRamp, damage, target.id, false, at));
      finishRampingHit(u, target, damageRamp);
    } else if (!s.increasingDamage) {
      state.firingSince ??= at;
      strike(ctx, u, s, target, damage);
    } else {
      const row = nativeUnitRow(u.kind, s.level);
      state.firingSince ??= at;
      const firing = at - state.firingSince;
      const stage =
        firing >= nativeSeconds(row, 'Lv3SwitchTime')
          ? 'DPSLv3'
          : firing >= nativeSeconds(row, 'Lv2SwitchTime')
            ? 'DPSLv2'
            : 'DPS';
      strike(ctx, u, s, target, s.dps > 0 ? (damage * num(row, stage, s.dps)) / s.dps : damage);
    }
    return;
  }
  u.attacking = false;
  if (state.firingSince !== undefined) delete state.firingSince;
  if (damageRamp && state.damageRamp !== undefined) delete state.damageRamp;
  if (s.speed <= 0) return;
  if (s.flying || s.underground) {
    if (u.kind === 'diggy' && battle.nativeDiggySurfaceStun) {
      state.surfaced = false;
      state.burrowed = true;
    }
    const targetSize = BUILDINGS[target.kind].size;
    const edgeX = Math.max(target.x, Math.min(u.x, target.x + targetSize));
    const edgeY = Math.max(target.y, Math.min(u.y, target.y + targetSize));
    const travel = distance2D(edgeX - u.x, edgeY - u.y);
    if (blimpObjective && speed * dt >= travel) {
      u.x = edgeX;
      u.y = edgeY;
      u.hp = 0;
      u.defeatedAt = at;
    } else moveTowardXY(u, edgeX, edgeY, Math.min(speed * dt, travel));
    return;
  }
  const jumping = s.jumper;
  if (!u.path.length || u.pathAt <= 0) {
    // Large-battle A* budget shared with the legacy loop; defer overflow a tick.
    if (ctx.pathBudget && ctx.pathBudget.count >= ctx.pathBudget.limit) {
      u.pathAt = Math.min(Math.max(u.pathAt, 0.05), 0.15);
    } else {
      if (ctx.pathBudget) ctx.pathBudget.count++;
      u.path = findPath(
        u,
        target,
        routeBuildings(ctx, jumping),
        wreckerObjective ? wreckerReach : s.range,
        !!ctx.battle.nativeSubtiles,
        [],
        false,
        battleMapSize(ctx.battle),
      );
      u.pathAt = 1.5;
    }
  }
  const next = u.path[0];
  if (!next) return;
  if (!jumping) {
    // Index-only: a miss means no wall on that tile, which is nearly every waypoint.
    // The linear scan survives only for contexts built without the index (tests).
    const hit =
      ctx.wallTile?.get(Math.floor(next.y) * battleMapSize(ctx.battle) + Math.floor(next.x)) ??
      (ctx.wallTile
        ? undefined
        : battle.buildings.find(
            (v) =>
              v.kind === 'wall' &&
              v.hp > 0 &&
              !ctx.passableWalls.has(v.id) &&
              Math.floor(next.x) === v.x &&
              Math.floor(next.y) === v.y,
          ));
    const wall = hit && hit.hp > 0 && !ctx.passableWalls.has(hit.id) ? hit : undefined;
    if (wall && distanceTo(u, wall) <= s.range + 1e-6) {
      if (attackDisabled) {
        u.attacking = false;
        return;
      }
      u.attacking = true;
      if (battle.nativeDiggyMasterTarget && isHeroUnitKind(u.kind)) state.wallTarget = wall.id;
      if (splitAttack) {
        beginNativeAttackWindup(u, s, { building: wall }, battle);
        return;
      }
      if (u.cooldown <= 0) {
        u.cooldown = s.rate * unitAttackIntervalScale(u, at);
        strike(ctx, u, s, wall, damage);
      }
      return;
    }
  }
  let travel = speed * dt;
  while (u.path.length && travel > 0) {
    const p = u.path[0],
      len = distance2D(p.x - u.x, p.y - u.y);
    if (len <= travel) {
      u.x = p.x;
      u.y = p.y;
      u.path.shift();
      travel -= len;
    } else {
      moveToward(u, p, travel);
      travel = 0;
    }
  }
  if (wreckerObjective && distanceTo(u, target) <= wreckerReach) {
    u.hp = 0;
    u.defeatedAt = at;
  }
}
function moveTowardXY(u: Unit, tx: number, ty: number, travel: number) {
  const dx = tx - u.x,
    dy = ty - u.y,
    len = distance2D(dx, dy);
  if (len <= 1e-9 || travel <= 0) return;
  const step = Math.min(travel, len);
  u.x += (dx / len) * step;
  u.y += (dy / len) * step;
}
function moveToward(u: Unit, point: { x: number; y: number }, travel: number) {
  moveTowardXY(u, point.x, point.y, travel);
}

/** Abilities active while no other friendly unit is nearby (Baby Dragon). */
function aloneScale(battle: Battle, u: Unit, s: NativeUnitStats, state: NativeUnitState) {
  // Version 53 hero passives feed the shared damage and attack-interval scales.
  // Keep the original path for Baby Dragons and historical recordings.
  const radius = s.aloneRadius;
  if (radius <= 0 || (battle.nativeHeroPassives && u.hero)) return 1;
  const elapsed = battle.elapsed,
    friendlyCheck = !!battle.nativeFriendlyEligibility,
    ux = u.x,
    uy = u.y,
    uid = u.id,
    flying = s.flying,
    units = battle.units;
  let alone = true;
  const spawnCutoff = elapsed + 1e-9;
  for (let i = 0; i < units.length; i++) {
    const other = units[i];
    if (other.hp <= 0 || other.id === uid) continue;
    const dx = other.x - ux;
    if (dx > radius || dx < -radius) continue;
    const dy = other.y - uy;
    if (dy > radius || dy < -radius) continue;
    if (
      other.ejected ||
      (other.spawnedAt ?? 0) > spawnCutoff ||
      !!TROOPS[other.kind].flying !== flying ||
      (friendlyCheck && !friendlyCombatant(other, elapsed))
    )
      continue;
    if (distance2D(dx, dy) <= radius) {
      alone = false;
      break;
    }
  }
  state.alone = alone;
  if (!alone) return 1;
  const row = nativeRow('abilities', s.ability, s.abilityLevel);
  const attackBoost = num(row, 'BoostAttackSpeedPercentage') / 100;
  // Attack speed shortens the interval; damage per hit rises separately.
  if (
    !(battle.nativeBabyDragonWindup && u.kind === 'babydragon') &&
    attackBoost &&
    u.cooldown > s.rate / (1 + attackBoost)
  )
    u.cooldown = s.rate / (1 + attackBoost);
  return 1 + num(row, 'BoostDamagePercentage') / 100;
}

function damageMultiplier(battle: Battle, s: NativeUnitStats, b: Building, at = battle.elapsed) {
  let scale = matchesPreferred(battle, s, b, at) ? s.preferredMultiplier : 1;
  if (s.damageMultiplierTarget && buildingName(b.kind) === s.damageMultiplierTarget)
    scale *= s.damageMultiplier;
  if (s.storageReduction && isResourceBuilding(b.kind)) scale *= 1 - s.storageReduction;
  return scale;
}

/** Source self-centered area attacks include ground defenders and eligible footprints. */
function selfAreaHit(ctx: NativeTroopContext, u: Unit, s: NativeUnitStats, damage: number) {
  const battle = ctx.battle,
    radius = Math.max(s.splash, s.range);
  for (const b of battle.buildings)
    if (
      b.hp > 0 &&
      !isTrap(b.kind) &&
      targetableBuilding(battle, b) &&
      distanceTo(u, b) <= radius + 1e-9
    )
      ctx.damageBuilding(b, damage * damageMultiplier(battle, s, b), battle.elapsed);
  damageDefenders(battle, u, damage, radius, 'ground');
  ctx.effect({ type: 'blast', x: u.x, y: u.y, radius, sourceId: u.id });
}

/** A flame keeps its own source timestamp and original ground/air projectile. */
function releaseSuperDragonFlame(
  ctx: NativeTroopContext,
  unit: Unit,
  stats: NativeUnitStats,
  damage: number,
  target: ChainTarget,
  at: number,
) {
  const point = chainPoint(target),
    building = 'building' in target;
  launchProjectile(
    ctx.battle,
    {
      weapon: 'native',
      native: { name: stats.projectile, kind: unit.kind, level: stats.level },
      sourceId: unit.id,
      targetId: building ? target.building.id : target.defender.id,
      targetBuilding: building,
      ...(!building ? { targetDefender: true } : {}),
      fromX: unit.x,
      fromY: unit.y,
      x: point.x,
      y: point.y,
      fromAir: true,
      toAir: !building && target.defender.mode === 'air',
      damage: building ? damage * damageMultiplier(ctx.battle, stats, target.building, at) : damage,
      splash: stats.splash,
    },
    ctx.effect,
    at,
  );
  const state = unit.native!;
  state.lastAttackAt = at;
  state.attacks = (state.attacks ?? 0) + 1;
}

function stepAttachedJelly(
  ctx: NativeTroopContext,
  unit: Unit,
  stats: NativeUnitStats,
  damage: number,
  range: number,
) {
  unit.attacking = false;
  if (unitFrozen(unit, ctx.battle.elapsed)) return;
  const eligible = (building: Building) =>
    matchesPreferred(ctx.battle, stats, building) &&
    (ctx.isTargetable?.(building) ?? targetableBuilding(ctx.battle, building)) &&
    distanceTo(unit, building) <= range + 1e-9;
  let target = ctx.buildingsById.get(unit.target ?? -1);
  if (!target || !eligible(target)) {
    let best = Infinity;
    target = undefined;
    for (const building of ctx.buildings) {
      if (!eligible(building)) continue;
      const distance = distanceTo(unit, building);
      if (distance < best || (distance === best && target && building.id < target.id)) {
        target = building;
        best = distance;
      }
    }
  }
  unit.target = target?.id ?? null;
  if (!target) return;
  unit.attacking = true;
  if (unit.cooldown > 0) return;
  unit.cooldown = stats.rate;
  strike(ctx, unit, stats, target, damage);
}

/** Resolve one attack against a building according to the unit's native attack shape. */
function strike(
  ctx: NativeTroopContext,
  u: Unit,
  s: NativeUnitStats,
  target: Building,
  damage: number,
) {
  const battle = ctx.battle;
  const state = (u.native ??= {});
  if (battle.nativeLogLauncherPiercing && u.kind === 'loglauncher') {
    launchRollingLog(ctx, u, s, damage, { building: target });
    return;
  }
  if (battle.nativeArcherPiercing && u.kind === 'superarcher') {
    launchArcherPiercing(ctx, u, damage, { building: target });
    return;
  }
  if (battle.nativeSuperWizard && u.kind === 'superwizard') {
    attackSuperWizard(ctx, u, damage, { building: target });
    return;
  }
  if (battle.nativeElectromites && u.kind === 'electromite') {
    attackElectromite(ctx, u, damage, { building: target });
    return;
  }
  if (battle.nativeProjectileFrost && s.frostProjectile)
    s = { ...s, projectile: s.frostProjectile };
  const arrow = monolithArrow(ctx, u);
  if (arrow) {
    s = { ...s, projectile: text(arrow, 'Projectile') };
    damage += (target.maxHp * num(arrow, 'DamagePermilHp')) / 1000;
  }
  const center = {
    x: target.x + BUILDINGS[target.kind].size / 2,
    y: target.y + BUILDINGS[target.kind].size / 2,
  };
  let shot: CombatProjectile | undefined;
  if (s.selfAreaCenter || s.multipleBuildings) {
    selfAreaHit(ctx, u, s, damage);
    if (battle.nativeLavaloonBombPups && u.kind === 'gwlavaloon') {
      const projectile = nativeRow('projectiles', s.projectile);
      const hitSpell = text(projectile, 'HitSpell');
      if (hitSpell)
        castNativeSpell(battle, hitSpell, num(projectile, 'HitSpellLevel', 1), 'attack', u.x, u.y, {
          at: battle.elapsed,
          immediate: true,
          owner: u.id,
        });
    }
  } else if (
    s.projectile &&
    (s.range >= 1 || (battle.nativeHoundWindup && u.kind === 'lavahound'))
  ) {
    shot = launchProjectile(
      battle,
      {
        weapon: 'native',
        native: {
          name: s.projectile,
          kind: u.kind,
          level: s.level,
          ...(battle.nativeBowlerBoulders && u.kind === 'bowler'
            ? { bowlerAim: { x: center.x, y: center.y } }
            : {}),
          ...(battle.nativeMeteorThrows && u.kind === 'meteorgolem'
            ? { captureSource: true as const }
            : {}),
          ...(battle.nativeProjectileFrost && s.frostTime > 0
            ? { frost: { seconds: s.frostTime, percent: s.frostPercent } }
            : {}),
        },
        sourceId: u.id,
        targetId: target.id,
        targetBuilding: true,
        fromX: u.x,
        fromY: u.y,
        x: center.x,
        y: center.y,
        fromAir: s.flying,
        damage,
        splash: s.splash || undefined,
      },
      ctx.effect,
    );
  } else if (s.chainDepth > 0) {
    zapChain(ctx, u, s, target, damage);
  } else {
    const gauntlet =
      battle.nativeKingGauntletSplash &&
      u.kind === 'barbarianking' &&
      s.splash > 0 &&
      heroOf(battle, u);
    ctx.damageBuilding(target, damage * damageMultiplier(battle, s, target), battle.elapsed);
    if (s.splash)
      for (const b of battle.buildings)
        if (
          b.id !== target.id &&
          b.hp > 0 &&
          !isTrap(b.kind) &&
          (!gauntlet || presentBuilding(battle, b)) &&
          distanceTo(center, b) <= s.splash
        )
          ctx.damageBuilding(b, damage * damageMultiplier(battle, s, b), battle.elapsed);
    if (
      battle.nativeWallBreakerSplash &&
      (u.kind === 'wallbreaker' || u.kind === 'superwallbreaker')
    )
      damageDefenders(battle, center, damage, s.splash, 'ground', undefined, battle.elapsed);
    if (gauntlet) {
      damageDefenders(battle, center, damage, s.splash, 'ground', undefined, battle.elapsed);
      ctx.effect({ type: 'blast', x: center.x, y: center.y, radius: s.splash, sourceId: u.id });
    }
    applyFrost(battle, s, target);
    ctx.effect({
      type: 'hit',
      x: u.x,
      y: u.y,
      toX: center.x,
      toY: center.y,
      sourceId: u.id,
      targetId: target.id,
      targetBuilding: true,
    });
  }
  state.lastAttackAt = battle.elapsed;
  state.attacks = (state.attacks ?? 0) + 1;
  completeHeroAttack(battle, u);
  // A throwing golem's single attack ends in a split rather than its own defeat.
  if (s.secondaryOnAttack && s.secondary) {
    splitOnThrow(
      ctx,
      u,
      s,
      center,
      battle.nativeMeteorThrows ? shot?.impact : undefined,
      battle.nativeMeteorThrows ? shot?.id : undefined,
    );
    return;
  }
  if (s.attackCount > 0 && state.attacks >= s.attackCount) {
    u.hp = 0;
    // The shared casualty pass resolves the source death effect exactly once.
    if (!(
      (battle.nativeSuperWallBreakerDeath && u.kind === 'superwallbreaker') ||
      (battle.nativeWallBreakerWindup && u.kind === 'wallbreaker')
    ))
      u.spent = true;
    u.defeatedAt = battle.elapsed;
  }
}
/** A native throw keeps its original source identity while the staying body becomes a Meteormite. */
function throwMeteorAtDefender(
  ctx: NativeTroopContext,
  unit: Unit,
  stats: NativeUnitStats,
  damage: number,
  target: Defender,
) {
  const shot = launchProjectile(
    ctx.battle,
    {
      weapon: 'native',
      native: { name: stats.projectile, kind: unit.kind, level: stats.level, captureSource: true },
      sourceId: unit.id,
      targetId: target.id,
      targetDefender: true,
      targetBuilding: false,
      fromX: unit.x,
      fromY: unit.y,
      x: target.x,
      y: target.y,
      fromAir: stats.flying,
      toAir: target.mode === 'air',
      damage,
      splash: stats.splash,
    },
    ctx.effect,
  );
  const state = (unit.native ??= {});
  state.lastAttackAt = ctx.battle.elapsed;
  state.attacks = (state.attacks ?? 0) + 1;
  splitOnThrow(ctx, unit, stats, target, shot.impact, shot.id);
}
/**
 * Meteor Golem: one Meteormite is hurled at the target and the other stays. Each starts with half of
 * the golem's health, rounded down to a 1% step of Meteormite health; below that only the thrown one
 * (1 HP) appears where it lands.
 */
function splitOnThrow(
  ctx: NativeTroopContext,
  u: Unit,
  s: NativeUnitStats,
  landing: { x: number; y: number },
  arrivalAt?: number,
  projectileId?: string,
) {
  const battle = ctx.battle;
  const kind = unitKindForName(s.secondary) as UnitKind | undefined;
  const cloneUntil = u.native?.cloneUntil;
  const angryUntil = u.native?.angryUntil ?? 0;
  if (!kind || (cloneUntil !== undefined && !battle.nativeMeteorThrows)) return;
  const mite = nativeUnitStats(kind, s.level);
  const step = mite.hp / 100;
  const half = Math.floor(u.hp / 2 / step) * step;
  const travel = distance2D(landing.x - u.x, landing.y - u.y);
  const flight =
    travel / Math.max(0.5, num(nativeRow('projectiles', s.projectile), 'Speed', 800) / 100);
  (battle.nativePendingSpawns ??= []).push({
    at: arrivalAt ?? battle.elapsed + flight,
    kind,
    level: mite.level,
    x: landing.x,
    y: landing.y,
    hp: half >= step ? half : 1,
    ...(cloneUntil !== undefined ? { cloneUntil } : {}),
    ...(battle.nativeMeteorThrowAnger && angryUntil > battle.elapsed
      ? {
          throwAnger: {
            until: angryUntil,
            castIds: (battle.nativeSpells ?? [])
              .filter((cast) => cast.name === 'AngrySpell' && cast.touched?.includes(u.id))
              .map((cast) => cast.id),
          },
        }
      : {}),
    ...(projectileId ? { projectileId } : {}),
  });
  if (half < step) {
    u.hp = 0;
    u.spent = true;
    u.defeatedAt = battle.elapsed;
    return;
  }
  u.kind = kind;
  u.level = mite.level;
  u.maxHp = mite.hp;
  u.hp = half;
  u.target = null;
  u.path = [];
  u.pathAt = 0;
  u.cooldown = mite.rate;
  if (battle.nativeMeteorThrows) {
    u.attacking = false;
    delete u.defenderTarget;
  }
  const state = (u.native ??= {});
  state.lastAttackAt = battle.elapsed;
  state.attacks = 0;
}
let mergeCacheBattle: Battle | null = null;
let mergeCacheTick = NaN;
let mergeCacheLen = -1;
const mergeCacheByKind = new Map<string, Unit[]>();

function mergeCandidates(battle: Battle, kind: string): Unit[] {
  const units = battle.units;
  if (
    mergeCacheBattle !== battle ||
    mergeCacheTick !== battle.elapsed ||
    mergeCacheLen !== units.length
  ) {
    mergeCacheBattle = battle;
    mergeCacheTick = battle.elapsed;
    mergeCacheLen = units.length;
    mergeCacheByKind.clear();
  }
  let list = mergeCacheByKind.get(kind);
  if (!list) {
    list = [];
    for (let i = 0; i < units.length; i++) {
      const other = units[i];
      if (other.kind === kind && other.hp > 0) list.push(other);
    }
    mergeCacheByKind.set(kind, list);
  }
  return list;
}

/** Two idle Meteormites within reach walk together and merge into a briefly invulnerable golem. */
function stepMerge(
  ctx: NativeTroopContext,
  u: Unit,
  s: NativeUnitStats,
  speed: number,
  dt: number,
) {
  if (!s.mergeTo) return false;
  const state = u.native!;
  if (state.cloneUntil !== undefined) return false;
  const battle = ctx.battle;
  const elapsed = battle.elapsed;
  if (elapsed - (state.lastAttackAt ?? -Infinity) <= 2) return false;
  let partner: Unit | undefined,
    best = Infinity;
  const limit = s.mergeRadius + 1e-9;
  const spawnCutoff = elapsed + 1e-9;
  const ux = u.x,
    uy = u.y,
    uid = u.id,
    ukind = u.kind;
  const candidates = mergeCandidates(battle, ukind);
  for (let i = 0; i < candidates.length; i++) {
    const other = candidates[i];
    if (other.id === uid || other.hp <= 0 || (other.spawnedAt ?? 0) > spawnCutoff) continue;
    const on = other.native;
    if (on && (on.recalled || on.cloneUntil !== undefined)) continue;
    if (elapsed - (on?.lastAttackAt ?? -Infinity) <= 2) continue;
    const dx = other.x - ux;
    if (dx > limit || dx < -limit) continue;
    const dy = other.y - uy;
    if (dy > limit || dy < -limit) continue;
    const d = distance2D(dx, dy);
    if (
      d <= limit &&
      (d < best - 1e-9 || (Math.abs(d - best) <= 1e-9 && partner && other.id < partner.id))
    ) {
      best = d;
      partner = other;
    }
  }
  if (!partner) return false;
  if (best > 0.5) {
    u.attacking = false;
    moveToward(u, partner, Math.min(speed * dt, best / 2));
    return true;
  }
  // The lower identifier completes the merge once, so both halves never resolve it twice.
  if (u.id > partner.id) return true;
  const golemKind = unitKindForName(s.mergeTo) as UnitKind | undefined;
  if (!golemKind) return false;
  const golem = nativeUnitStats(golemKind, s.level);
  const step = golem.hp / 200;
  const hp = Math.max(1, Math.floor((u.hp + partner.hp) / step) * step);
  for (const half of [u, partner]) {
    half.hp = 0;
    half.spent = true;
    half.defeatedAt = battle.elapsed;
    (half.native ??= {}).merged = true;
  }
  const merged = spawnNativeUnit(
    ctx,
    golemKind,
    s.level,
    (u.x + partner.x) / 2,
    (u.y + partner.y) / 2,
    battle.elapsed,
  );
  merged.hp = Math.min(merged.maxHp, hp);
  const angryUntil = state.angryUntil ?? 0;
  if (
    battle.nativeMeteorMergeAnger &&
    angryUntil > battle.elapsed &&
    angryUntil === partner.native?.angryUntil
  ) {
    (merged.native ??= {}).angryUntil = angryUntil;
    for (const cast of battle.nativeSpells ?? [])
      if (
        cast.name === 'AngrySpell' &&
        (cast.touched?.includes(u.id) || cast.touched?.includes(partner.id))
      )
        cast.touched?.push(merged.id);
  }
  unitEffects(merged).immortalUntil = battle.elapsed + MERGE_INVULNERABLE_SECONDS;
  return true;
}
/** The wiki describes the merged golem as briefly invulnerable; the client row names no duration. */
const MERGE_INVULNERABLE_SECONDS = 1;

function applyFrost(
  battle: Battle,
  s: Pick<NativeUnitStats, 'frostTime' | 'frostPercent'>,
  target: Building,
  at = battle.elapsed,
) {
  if (!s.frostTime) return;
  const e = buildingEffects(battle, target);
  e.frost = { until: at + s.frostTime, percent: s.frostPercent };
}

/** Chain lightning: primary hit now, each hop after the native delay with reduced damage. */
function zapChain(
  ctx: NativeTroopContext,
  u: Unit,
  s: NativeUnitStats,
  target: Building,
  damage: number,
) {
  const battle = ctx.battle;
  ctx.damageBuilding(target, damage, battle.elapsed);
  const center = {
    x: target.x + BUILDINGS[target.kind].size / 2,
    y: target.y + BUILDINGS[target.kind].size / 2,
  };
  ctx.effect({
    type: 'tesla-zap',
    sourceId: u.id,
    targetId: target.id,
    x: u.x,
    y: u.y,
    toX: center.x,
    toY: center.y,
    fromAir: s.flying,
  });
  if (s.chainDepth > 1)
    (battle.nativeChains ??= []).push({
      sourceId: u.id,
      at: battle.elapsed + s.chainDelay,
      x: center.x,
      y: center.y,
      damage: damage * (1 - s.chainReduction),
      remaining: s.chainDepth - 1,
      distance: s.chainDistance,
      reduction: s.chainReduction,
      delay: s.chainDelay,
      hit: [target.id],
    });
}
export function stepNativeChains(ctx: NativeTroopContext) {
  const battle = ctx.battle;
  const pending: NativeChainHop[] = [];
  for (const hop of battle.nativeChains ?? []) {
    if (hop.at > battle.elapsed + 1e-9) {
      pending.push(hop);
      continue;
    }
    let next: Building | undefined,
      best = Infinity;
    for (const b of battle.buildings) {
      if (
        b.hp <= 0 ||
        isTrap(b.kind) ||
        b.kind === 'wall' ||
        hop.hit.includes(b.id) ||
        !targetableBuilding(battle, b)
      )
        continue;
      const d = distanceTo(hop, b);
      if (
        d <= hop.distance + 1e-9 &&
        (d < best - 1e-9 || (Math.abs(d - best) <= 1e-9 && next && b.id < next.id))
      ) {
        best = d;
        next = b;
      }
    }
    if (!next) continue;
    ctx.damageBuilding(next, hop.damage, hop.at);
    const center = {
      x: next.x + BUILDINGS[next.kind].size / 2,
      y: next.y + BUILDINGS[next.kind].size / 2,
    };
    ctx.effect({
      type: 'tesla-zap',
      sourceId: hop.sourceId,
      targetId: next.id,
      x: hop.x,
      y: hop.y,
      toX: center.x,
      toY: center.y,
    });
    if (hop.remaining > 1)
      pending.push({
        ...hop,
        at: hop.at + hop.delay,
        x: center.x,
        y: center.y,
        damage: hop.damage * (1 - hop.reduction),
        remaining: hop.remaining - 1,
        hit: [...hop.hit, next.id],
      });
  }
  battle.nativeChains = pending;
}

/** Native projectile arrival: damage, splash, bounces and on-hit spells. */
export function resolveNativeImpact(ctx: NativeTroopContext, p: CombatProjectile) {
  if (resolveTroopLauncherImpact(ctx, p)) return;
  if (ctx.battle.nativeSuperHogSplit && p.native?.superHogSplit) {
    releaseProjectileLanding(ctx, p.id);
    return;
  }
  if (resolveWitchImpact(ctx, p)) return;
  if (resolveFlameFlingerImpact(ctx, p)) return;
  if (
    (ctx.battle.nativeWizardWindup && p.native?.kind === 'wizard') ||
    (ctx.battle.nativeSuperDragonBurst && p.native?.kind === 'superdragon')
  ) {
    resolveRangedAreaImpact(ctx, p);
    return;
  }
  if (resolveSeekingShield(ctx, p)) return;
  if (resolveSpikyBall(ctx, p)) return;
  if (resolveFrostFlake(ctx, p)) return;
  if (resolveWardenFireball(ctx, p)) return;
  if (resolvePhoenixRevive(ctx, p)) return;
  if (resolveNativeHealing(ctx, p)) return;
  const battle = ctx.battle;
  const source = p.native!;
  const s = nativeUnitStats(source.kind, source.level);
  const rocketSplash = !!(
    battle.nativeChampionRocketSpears && source.name === 'RocketSpearProjectile'
  );
  const phoenixSplash = !!(battle.nativePhoenixResurrection && source.kind === 'phoenix');
  const frostmiteSplash = !!(battle.nativeFrostmites && source.kind === 'frostmite');
  const miteSplash = nativeMiteJump(battle, source.kind);
  const meteorSplash = !!(battle.nativeMeteorThrows && source.kind === 'meteorgolem');
  const bowlerSplash = !!(
    (battle.nativeBowlerBoulders && source.kind === 'bowler') ||
    (battle.nativeSuperBowlerWindup && source.kind === 'superbowler')
  );
  const babySplash = !!(battle.nativeBabyDragonWindup && source.kind === 'babydragon');
  const bothLayers = miteSplash || meteorSplash;
  // Native defender-targeted shots retain their captured direct hit on either defender layer.
  if (p.targetDefender) {
    const defender = battle.defenders?.find((d) => d.id === p.targetId);
    if (defender && defender.hp > 0 && defender.spawnedAt <= p.impact + 1e-9) {
      if (battle.nativeAttackerHitPoison) tickDefenderHitPoison(defender, p.impact);
      hurtDefender(
        battle,
        defender,
        p.damage,
        rocketSplash ||
          phoenixSplash ||
          bothLayers ||
          bowlerSplash ||
          babySplash ||
          (battle.nativeHeroDefenderAttacks && isHeroUnitKind(source.kind))
          ? p.impact
          : undefined,
      );
      if (battle.nativeDefenderFrost && source.frost)
        applyDefenderFrost(defender, source.frost, p.impact);
      if (battle.nativeAttackerHitPoison && defender.hp > 0) {
        const poison = nativeHitPoison(s);
        if (poison) applyDefenderHitPoison(defender, poison, p.impact);
      }
    }
  }
  const target = p.targetBuilding ? battle.buildings.find((b) => b.id === p.targetId) : undefined;
  if (target && target.hp > 0) {
    ctx.damageBuilding(target, p.damage * damageMultiplier(battle, s, target, p.impact), p.impact);
    if (battle.nativeProjectileFrost && source.frost)
      applyFrost(
        battle,
        { frostTime: source.frost.seconds, frostPercent: source.frost.percent },
        target,
        p.impact,
      );
    else applyFrost(battle, s, target);
  }
  if (p.splash && !((phoenixSplash || babySplash) && p.toAir))
    for (const b of battle.buildings)
      if (b.id !== p.targetId && b.hp > 0 && !isTrap(b.kind) && distanceTo(p, b) <= p.splash) {
        ctx.damageBuilding(b, p.damage * damageMultiplier(battle, s, b, p.impact), p.impact);
        if (frostmiteSplash) applyFrost(battle, s, b, p.impact);
      }
  if (p.splash)
    damageDefenders(
      battle,
      p,
      p.damage,
      p.splash,
      bothLayers
        ? 'both'
        : (rocketSplash || phoenixSplash || babySplash) && p.toAir
          ? 'air'
          : 'ground',
      (rocketSplash || phoenixSplash || bothLayers || bowlerSplash || babySplash) &&
        p.targetDefender
        ? p.targetId
        : undefined,
      rocketSplash || phoenixSplash || bothLayers || bowlerSplash || babySplash
        ? p.impact
        : undefined,
    );
  if (frostmiteSplash && p.splash)
    for (const defender of battle.defenders ?? [])
      if (distance2D(defender.x - p.x, defender.y - p.y) <= p.splash)
        applyDefenderFrost(defender, { seconds: s.frostTime, percent: s.frostPercent }, p.impact);
  if (meteorSplash) releaseProjectileLanding(ctx, p.id);
  const projectile = nativeRow('projectiles', source.name);
  const hitSpell = text(projectile, 'HitSpell');
  if (hitSpell)
    castNativeSpell(
      battle,
      hitSpell,
      num(projectile, 'HitSpellLevel', 1) || 1,
      'attack',
      p.x,
      p.y,
      { at: p.impact, immediate: true },
    );
  const row = nativeRow(
    isHeroUnitKind(source.kind) ? 'heroes' : isPetUnitKind(source.kind) ? 'pets' : 'characters',
    s.name,
    s.level,
  );
  if (battle.nativeContentExpansion && flag(row, 'PenetratingProjectile')) {
    const dx = p.x - p.fromX,
      dy = p.y - p.fromY,
      length = Math.hypot(dx, dy) || 1;
    const reach = length + tiles(row, 'PenetratingExtraRange'),
      radius = tiles(row, 'PenetratingRadius');
    for (const b of battle.buildings) {
      if (b.id === p.targetId || b.hp <= 0 || isTrap(b.kind)) continue;
      const bx = b.x + BUILDINGS[b.kind].size / 2 - p.fromX,
        by = b.y + BUILDINGS[b.kind].size / 2 - p.fromY;
      const along = (bx * dx + by * dy) / length;
      const across = Math.abs(bx * dy - by * dx) / length;
      if (along >= 0 && along <= reach && across <= radius + BUILDINGS[b.kind].size / 2)
        ctx.damageBuilding(b, p.damage * damageMultiplier(battle, s, b, p.impact), p.impact);
    }
  }
  const bounced = source.bounce ?? 0;
  if (s.bounces > 1 && bounced + 1 < s.bounces && s.bounceDistance > 0) {
    const fixedBowler = battle.nativeBowlerBoulders && source.kind === 'bowler';
    const aim = fixedBowler ? (source.bowlerAim ?? p) : p;
    const dx = aim.x - p.fromX,
      dy = aim.y - p.fromY,
      len = distance2D(dx, dy) || 1;
    const x = aim.x + (dx / len) * s.bounceDistance,
      y = aim.y + (dy / len) * s.bounceDistance;
    let next: Building | undefined,
      best = Infinity;
    if (!fixedBowler) {
      for (const b of battle.buildings) {
        if (b.hp <= 0 || isTrap(b.kind) || b.id === p.targetId || !targetableBuilding(battle, b))
          continue;
        const d = distanceTo({ x, y }, b);
        if (d <= Math.max(0.5, s.splash) + 1e-9 && d < best) {
          best = d;
          next = b;
        }
      }
    }
    launchProjectile(
      battle,
      {
        weapon: 'native',
        native: { ...source, bounce: bounced + 1 },
        sourceId: p.sourceId,
        targetId: next?.id ?? p.targetId,
        targetBuilding: !!next,
        fromX: p.x,
        fromY: p.y,
        x,
        y,
        damage: p.damage,
        splash: fixedBowler ? s.splash : Math.max(0.5, s.splash),
      },
      ctx.effect,
      p.impact,
    );
  }
}

/** Apply a unit's timed deployment abilities once, using its lifecycle origin. */
export function applyDeploymentAbilities(battle: Battle, u: Unit, s: NativeUnitStats, at: number) {
  const state = (u.native ??= {});
  if (!state.deploymentAbility && s.superLicence && !isSiege(u.kind)) {
    state.deploymentAbility = true;
    for (const ability of s.abilities) {
      const row = nativeRow('abilities', ability.name, ability.level);
      const duration = nativeSeconds(row, 'DeactivateAfterTime');
      if (duration <= 0 || num(row, 'ActiveWhileAloneRadius') > 0) continue;
      const effects = unitEffects(u),
        until = (u.spawnedAt ?? at) + duration;
      if (flag(row, 'IsInvisible')) effects.invisibleUntil = until;
      if (num(row, 'SpeedBoost') || num(row, 'BoostDamagePercentage'))
        effects.boost = battle.nativeRageRules
          ? mergeBoost(
              effects.boost,
              `deployment:${ability.name}`,
              {
                until,
                speed: num(row, 'SpeedBoost') / 100,
                damage: num(row, 'BoostDamagePercentage') / 100,
                attackSpeed: 0,
              },
              at,
            )
          : {
              until,
              speed: num(row, 'SpeedBoost') / 100,
              damage: num(row, 'BoostDamagePercentage') / 100,
              attackSpeed: 0,
            };
    }
  }
}

/** Timers that run even while the unit is frozen. */
function stepLifecycle(ctx: NativeTroopContext, u: Unit, s: NativeUnitStats, at: number) {
  const battle = ctx.battle;
  const state = (u.native ??= {});
  if (!state.deploymentAbility && s.superLicence) applyDeploymentAbilities(battle, u, s, at);
  if (!s.hasLifecycle) return;
  if (s.aura && state.aura === undefined) {
    const cast = castNativeSpell(battle, s.aura, s.auraLevel, 'attack', u.x, u.y, {
      at,
      follow: u.id,
      owner: u.id,
      immediate: true,
    });
    state.aura = cast.id;
  }
  if (s.loseHp > 0 && s.loseHpInterval > 0) {
    state.decayAt ??= (u.spawnedAt ?? at) + s.loseHpInterval;
    while (state.decayAt <= at + 1e-9 && u.hp > 0) {
      u.hp -= s.loseHp;
      state.decayAt += s.loseHpInterval;
    }
  }
  if (s.summon && s.summonCooldown > 0 && !s.consumeDebris) stepSummons(ctx, u, s, at);
  if (s.bunker && s.bunkerCount > 0) stepBunker(ctx, u, s, at);
  if (s.evolveTo && s.evolveTime > 0 && at + 1e-9 >= (u.spawnedAt ?? 0) + s.evolveTime && u.hp > 0)
    evolve(ctx, u, s);
  if (
    s.ability &&
    (s.spawnWhenDamaged > 0 || (battle.nativeElectromites && u.kind === 'superyeti'))
  )
    stepDamageSpawns(ctx, u, s, at, false);
}

function stepSummons(ctx: NativeTroopContext, u: Unit, s: NativeUnitStats, at: number) {
  const battle = ctx.battle;
  const state = u.native!;
  state.summonAt ??= (u.spawnedAt ?? at) + s.summonDelay;
  const due = state.summonAt <= at + 1e-9 && u.hp > 0;
  if (!due && !(battle.nativePetSummonRecall && isPetUnitKind(u.kind))) return;
  const kind = unitKindForName(s.summon) as UnitKind | undefined;
  if (
    !kind ||
    (kind === 'booger' && !battle.nativeSneezyController) ||
    (kind === 'frostmite' && !battle.nativeFrostmites)
  )
    return;
  const owner =
    battle.nativePetSummonRecall && isPetUnitKind(u.kind)
      ? battle.nativeHeroes?.find((hero) => hero.petId === u.id)
      : undefined;
  const summonOwner = owner
    ? (owner.petSummonerId ??= u.id)
    : battle.nativeWitchRecall && (u.kind === 'witch' || u.kind === 'superwitch')
      ? (state.summonerId ?? u.id)
      : u.id;
  if (!due) return;
  const interval =
    battle.nativeWitchSummonCadence && u.kind === 'witch'
      ? s.summonCooldown
      : s.summonCooldown + s.summonTime;
  while (state.summonAt <= at + 1e-9 && u.hp > 0) {
    let alive = 0;
    for (const member of battle.units)
      if (member.hp > 0 && member.native?.owner === summonOwner) alive++;
    if (battle.nativeSneezyController && u.kind === 'sneezy')
      for (const spawn of battle.nativePendingSpawns ?? [])
        if (spawn.owner === summonOwner) alive++;
    const lifetime = state.summoned ?? 0;
    if (s.summonLifetimeLimit > 0 && lifetime >= s.summonLifetimeLimit) {
      if (s.diesWhenSpawnLimitReached) {
        u.hp = 0;
        u.defeatedAt = at;
      }
      return;
    }
    const room = Math.max(0, (s.summonLimit || Infinity) - alive);
    const count = Math.min(s.summonCount || 1, room);
    if (battle.nativeSneezyController && u.kind === 'sneezy') {
      // A full roster keeps the cooldown ready; a later vacancy starts a fresh wind-up now.
      if (count <= 0) break;
      if (state.summonAt < at - 1e-9) state.summonAt = at;
    }
    if (battle.nativeSneezyController && u.kind === 'sneezy' && count > 0)
      state.sneezySummon = { at: state.summonAt, until: state.summonAt + s.summonTime };
    for (let i = 0; i < count; i++) {
      const p = ringPoint(battle, u, lifetime + i, count, s.secondaryDistance || 1, false);
      if (battle.nativeSneezyController && u.kind === 'sneezy')
        (battle.nativePendingSpawns ??= []).push({
          kind,
          level: s.summonLevel,
          x: p.x,
          y: p.y,
          at: state.summonAt + s.summonTime,
          owner: summonOwner,
        });
      else
        spawnNativeUnit(
          ctx,
          kind,
          s.summonLevel,
          p.x,
          p.y,
          state.summonAt + s.summonTime,
          summonOwner,
        );
    }
    state.summoned = lifetime + count;
    state.summonAt += interval;
  }
}

/**
 * Furnace: hitpoints drain at a fixed rate over its 60 s lifetime and Firemites leave on a fixed
 * schedule. The wiki says an untouched Furnace releases every Firemite with a little under 10% of
 * its health left; releasing at (index + 1) / (count + 2) of the lifetime reproduces that.
 */
function stepBunker(ctx: NativeTroopContext, u: Unit, s: NativeUnitStats, at: number) {
  const state = u.native!;
  const kind = unitKindForName(s.bunker) as UnitKind | undefined;
  if (!kind || s.bunkerDecay <= 0) return;
  const start = u.spawnedAt ?? 0;
  if (u.kind === 'siegebarracks') {
    const row = nativeRow('characters', s.name, s.level);
    const first = num(row, 'BunkerTroopCount1'),
      second = num(row, 'BunkerTroopCount2');
    const total = first + second;
    const kinds = ctx.battle.nativeSiegeBarracksTroops
      ? SIEGE_BARRACKS_KINDS
      : ([kind, 'wizard'] as const);
    while ((state.released ?? 0) < total && u.hp > 0) {
      const index = state.released ?? 0;
      const due =
        start +
        nativeSeconds(row, 'SpawnIdle') +
        (index < first
          ? 0
          : ((index - first + 1) * Math.max(0, s.bunkerDecay - nativeSeconds(row, 'SpawnIdle'))) /
            (second + 1));
      if (due > at + 1e-9) break;
      const spawnedKind = kinds[index < first ? 0 : 1];
      spawnNativeUnit(
        ctx,
        spawnedKind,
        ctx.troopLevel(spawnedKind as TroopKind),
        u.x + 0.5,
        u.y + 0.5,
        due,
        u.id,
      );
      state.released = index + 1;
    }
    const from = Math.max(start, state.drainAt ?? start);
    if (at > from) u.hp -= (u.maxHp * (at - from)) / s.bunkerDecay;
    state.drainAt = at;
    return;
  }
  const interval = s.bunkerDecay / (s.bunkerCount + 2);
  while ((state.released ?? 0) < s.bunkerCount && u.hp > 0) {
    const index = state.released ?? 0;
    const due = start + (index + 1) * interval;
    if (due > at + 1e-9) break;
    const p =
      ctx.battle.nativeFurnaceSpawnGeometry && u.kind === 'furnace'
        ? furnaceReleasePoint(u, index, s.bunkerDistance || 1)
        : ringPoint(ctx.battle, u, index, 6, s.bunkerDistance || 1, false);
    spawnNativeUnit(ctx, kind, s.level, p.x, p.y, due, u.id);
    state.released = index + 1;
  }
  const from = Math.max(start, state.drainAt ?? start);
  if (at > from) {
    let decay = (u.maxHp * (at - from)) / s.bunkerDecay;
    const extra = state.effects?.extraHp;
    if (
      ctx.battle.nativeFurnaceAuraDecay &&
      u.kind === 'furnace' &&
      extra &&
      extra.until > at + 1e-9 &&
      extra.amount > 0
    ) {
      // Degeneration spends bonus health at the fixed base rate; it is not an enemy hit.
      const absorbed = Math.min(decay, extra.amount);
      extra.amount -= absorbed;
      decay -= absorbed;
    }
    u.hp -= decay;
    state.drainAt = at;
  }
  if (u.hp <= 0) u.defeatedAt ??= at;
}

/** Ruin Witch: waits for rubble, vacuums it, winds up and summons one Ruin Knight per pile. */
function stepRuinWitch(
  ctx: NativeTroopContext,
  u: Unit,
  s: NativeUnitStats,
  speed: number,
  dt: number,
) {
  const battle = ctx.battle;
  const state = u.native!;
  const at = battle.elapsed;
  const ruin = (state.ruin ??= { phase: 'seek', until: 0 });
  u.attacking = false;
  if (ruin.phase !== 'seek' && at + 1e-9 < ruin.until) {
    u.attacking = ruin.phase !== 'rest';
    return;
  }
  if (ruin.phase === 'vacuum') {
    ruin.phase = 'windup';
    ruin.until = at + s.summonDelay;
    const kind = unitKindForName(s.summon);
    const pile = battle.buildings.find((b) => b.id === ruin.rubble);
    if (kind && pile) {
      const cx = pile.x + BUILDINGS[pile.kind].size / 2,
        cy = pile.y + BUILDINGS[pile.kind].size / 2;
      const len = distance2D(cx - u.x, cy - u.y) || 1;
      // Once the debris is cleared the knight appears even if the witch falls during the wind-up.
      (battle.nativePendingSpawns ??= []).push({
        at: ruin.until,
        kind,
        level: s.summonLevel,
        x: u.x + ((cx - u.x) / len) * Math.min(0.8, len),
        y: u.y + ((cy - u.y) / len) * Math.min(0.8, len),
        owner: u.id,
      });
      state.summoned = (state.summoned ?? 0) + 1;
    }
    u.attacking = true;
    return;
  }
  if (ruin.phase === 'windup') {
    const limit = s.summonLifetimeLimit || s.summonLimit;
    if (limit > 0 && (state.summoned ?? 0) >= limit && s.diesWhenSpawnLimitReached) {
      u.hp = 0;
      u.defeatedAt = at;
      return;
    }
    ruin.phase = 'rest';
    ruin.until = at + s.summonCooldown;
    return;
  }
  ruin.phase = 'seek';
  const consumed = (battle.consumedRubble ??= []),
    routes = battle.nativeRuinWitchRubbleRoutes ? routeBuildings(ctx, false) : undefined;
  let reaches: ((target: Pick<Building, 'kind' | 'x' | 'y'>) => boolean) | undefined;
  const getReaches = () =>
    (reaches ??= routes
      ? pathReachability(u, routes, !!battle.nativeSubtiles, battleMapSize(battle))
      : undefined);
  let pile: Building | undefined;
  if (ruin.rubble !== undefined && !consumed.includes(ruin.rubble)) {
    pile =
      ctx.buildingsById.get(ruin.rubble) ?? battle.buildings.find((b) => b.id === ruin.rubble);
  }
  if (routes && pile && (buildingHidden(battle, pile) || !getReaches()!(pile))) pile = undefined;
  if (!pile) {
    const eaten = consumed.length ? new Set(consumed) : undefined;
    let best = Infinity;
    const allBuildings = ctx.targetBuildings ?? battle.buildings;
    for (let i = 0; i < allBuildings.length; i++) {
      const b = allBuildings[i];
      if (b.hp > 0 || b.kind === 'wall' || isTrap(b.kind) || eaten?.has(b.id)) continue;
      if (routes && (buildingHidden(battle, b) || !getReaches()!(b))) continue;
      const d = distanceTo(u, b);
      if (d < best - 1e-9 || (Math.abs(d - best) <= 1e-9 && pile && b.id < pile.id)) {
        best = d;
        pile = b;
      }
    }
    ruin.rubble = pile?.id;
    u.path = [];
    u.pathAt = 0;
  }
  if (!pile) return;
  if (distanceTo(u, pile) <= 1 + 1e-6) {
    consumed.push(pile.id);
    ruin.phase = 'vacuum';
    ruin.until =
      at + nativeSeconds(nativeRow('characters', s.name, s.level), 'DebrisSummonCompletionTime');
    u.attacking = true;
    return;
  }
  if (!u.path.length || u.pathAt <= 0) {
    u.path = routes
      ? findPath(u, pile, routes, 1, !!battle.nativeSubtiles, [], true, battleMapSize(battle))
      : findPath(
          u,
          { x: pile.x, y: pile.y, level: pile.level, kind: pile.kind } as Building,
          ctx.buildings,
          1,
          !!ctx.battle.nativeSubtiles,
          [],
          false,
          battleMapSize(ctx.battle),
        );
    u.pathAt = 1.5;
  }
  let travel = speed * dt;
  while (u.path.length && travel > 0) {
    const p = u.path[0],
      len = distance2D(p.x - u.x, p.y - u.y);
    if (len <= travel) {
      u.x = p.x;
      u.y = p.y;
      u.path.shift();
      travel -= len;
    } else {
      moveToward(u, p, travel);
      travel = 0;
    }
  }
}

/** Scheduled arrivals that no longer depend on their creator being alive. */
function materializePending(ctx: NativeTroopContext, spawn: NativePendingSpawn) {
  if (spawn.cloneUntil !== undefined && spawn.cloneUntil <= ctx.battle.elapsed + 1e-9) return;
  const unit = spawnNativeUnit(
    ctx,
    spawn.kind as UnitKind,
    spawn.level,
    spawn.x,
    spawn.y,
    spawn.at,
    spawn.owner,
  );
  if (spawn.hp !== undefined) unit.hp = Math.min(unit.maxHp, spawn.hp);
  if (spawn.throwAnger && spawn.throwAnger.until > spawn.at) {
    (unit.native ??= {}).angryUntil = spawn.throwAnger.until;
    // Landing inside an already applied field must not restart its seven-second effect.
    for (const cast of ctx.battle.nativeSpells ?? []) {
      if (spawn.throwAnger.castIds.includes(cast.id)) cast.touched?.push(unit.id);
    }
  }
  if (spawn.cloneUntil !== undefined) {
    (unit.native ??= {}).cloneUntil = spawn.cloneUntil;
    unit.summoned = true;
  }
}
/** A thrown half cannot act before the packet's direct hit and splash resolve. */
function releaseProjectileLanding(ctx: NativeTroopContext, projectileId: string) {
  const due =
    ctx.battle.nativePendingSpawns?.filter((spawn) => spawn.projectileId === projectileId) ?? [];
  if (!due.length) return;
  ctx.battle.nativePendingSpawns = ctx.battle.nativePendingSpawns!.filter(
    (spawn) => spawn.projectileId !== projectileId,
  );
  for (const spawn of due) materializePending(ctx, spawn);
}
function stepPendingSpawns(ctx: NativeTroopContext) {
  const battle = ctx.battle;
  if (!battle.nativePendingSpawns?.length) return;
  const due = battle.nativePendingSpawns.filter(
    (spawn) => !spawn.projectileId && spawn.at <= battle.elapsed + 1e-9,
  );
  if (!due.length) return;
  battle.nativePendingSpawns = battle.nativePendingSpawns.filter(
    (spawn) => !!spawn.projectileId || spawn.at > battle.elapsed + 1e-9,
  );
  for (const spawn of due) materializePending(ctx, spawn);
}

function evolve(ctx: NativeTroopContext, u: Unit, s: NativeUnitStats) {
  const kind = unitKindForName(s.evolveTo) as UnitKind | undefined;
  if (!kind) return;
  const fraction = u.maxHp > 0 ? u.hp / u.maxHp : 1;
  const next = nativeUnitStats(kind, s.level);
  u.kind = kind;
  u.level = next.level;
  u.maxHp = next.hp;
  u.hp = Math.max(1, next.hp * fraction);
  u.cooldown = 0;
  u.target = null;
  u.path = [];
  u.pathAt = 0;
  delete u.native!.aura;
  ctx.effect({ type: 'spawn', x: u.x, y: u.y });
}

function stepDamageSpawns(
  ctx: NativeTroopContext,
  u: Unit,
  s: NativeUnitStats,
  at: number,
  death: boolean,
) {
  const row = nativeRow('abilities', s.ability, s.abilityLevel);
  const kind = unitKindForName(text(row, 'SpawnedTroop')) as UnitKind | undefined;
  const total = num(row, 'TroopCount');
  if (!kind || total <= 0) return;
  const state = u.native!;
  const perDamage = num(row, 'SpawnnedTroopsPerDamage') || s.spawnWhenDamaged;
  const due = death
    ? flag(row, 'SpawnRemainingTroopsOnDeath')
      ? total
      : (state.damageSpawns ?? 0)
    : Math.min(total, Math.floor((state.damageTaken ?? 0) / Math.max(1, perDamage)));
  const level = num(row, 'TroopLevel', 1) || 1;
  while ((state.damageSpawns ?? 0) < due) {
    const index = state.damageSpawns ?? 0;
    const p = ringPoint(ctx.battle, u, index, total, s.secondaryDistance || 1, true);
    spawnNativeUnit(ctx, kind, level, p.x, p.y, at, u.id);
    state.damageSpawns = index + 1;
  }
}

function spawnSecondaries(ctx: NativeTroopContext, u: Unit, s: NativeUnitStats, at: number) {
  const kind = unitKindForName(s.secondary) as UnitKind | undefined;
  if (!kind) return;
  for (let i = 0; i < s.secondaryCount; i++) {
    const stable = !!(
      ctx.battle.nativeHoundSpawnGeometry &&
      (u.kind === 'lavahound' || u.kind === 'icehound')
    );
    const p = ringPoint(
      ctx.battle,
      u,
      i,
      s.secondaryCount,
      s.secondaryDistance,
      s.secondaryRandom,
      stable,
    );
    spawnNativeUnit(ctx, kind, s.level, p.x, p.y, at, u.id);
  }
}

/** Native death rules: delayed blasts, secondary units, death spells and remaining spawns. */
export function resolveNativeDeath(ctx: NativeTroopContext, u: Unit) {
  const battle = ctx.battle;
  if (u.native?.merged) return;
  const s = statsFor(battle, u);
  const at = u.defeatedAt ?? battle.elapsed;
  if (battle.nativeSuperHogSplit && u.kind === 'superhogrider' && !u.ejected) {
    if (u.native?.superHogSplit) return;
    const cloneUntil = u.native?.cloneUntil;
    if (cloneUntil !== undefined && cloneUntil <= at + 1e-9) return;
    const split = superHogSplitStats(s.level),
      landing = superHogLanding(battle, u, ctx.buildingsById, split.range);
    (u.native ??= {}).superHogSplit = true;
    const shot = launchProjectile(
      battle,
      {
        weapon: 'native',
        native: {
          name: split.projectile,
          kind: u.kind,
          level: s.level,
          captureSource: true,
          superHogSplit: true,
        },
        sourceId: u.id,
        targetId: u.id,
        targetBuilding: false,
        fromX: u.x,
        fromY: u.y,
        x: landing.x,
        y: landing.y,
        damage: 0,
      },
      ctx.effect,
      at,
    );
    (battle.nativeSuperHogFlights ??= []).push({ ...shot, native: { ...shot.native! } });
    (battle.nativePendingSpawns ??= []).push({
      ...landing,
      at: shot.impact,
      ...split.rider,
      owner: u.id,
      projectileId: shot.id,
      ...(cloneUntil !== undefined ? { cloneUntil } : {}),
    });
    const hog = spawnNativeUnit(ctx, split.hog.kind, split.hog.level, u.x, u.y, at, u.id);
    if (cloneUntil !== undefined) hog.summoned = true;
    return;
  }
  if (s.deathDamage > 0 && !u.ejected)
    (battle.nativeDeaths ??= []).push({
      sourceId: u.id,
      x: u.x,
      y: u.y,
      at: at + s.deathDelay,
      damage: s.deathDamage,
      radius: s.deathRadius,
      air: s.deathHitsAir,
      ...((battle.nativeSuperWallBreakerDeath && u.kind === 'superwallbreaker') ||
      (battle.nativeWallBreakerWindup && u.kind === 'wallbreaker')
        ? { wallMultiplier: s.preferredMultiplier }
        : {}),
    });
  if (s.secondary && !s.secondaryOnAttack && !(u.ejected && s.noSecondaryWhenEjected) && !u.ejected)
    spawnSecondaries(ctx, u, s, at);
  if (s.ability && !u.ejected) {
    const row = nativeRow('abilities', s.ability, s.abilityLevel);
    if (flag(row, 'ActiveOnDeath') && text(row, 'SelfSpell'))
      castNativeSpell(
        battle,
        text(row, 'SelfSpell'),
        num(row, 'SelfSpellLevel', 1) || 1,
        'attack',
        u.x,
        u.y,
        { at },
      );
    if (text(row, 'SpawnedTroop') && flag(row, 'SpawnRemainingTroopsOnDeath'))
      stepDamageSpawns(ctx, u, s, at, true);
  }
}
export function stepNativeDeaths(ctx: NativeTroopContext) {
  const battle = ctx.battle;
  for (const blast of battle.nativeDeaths ?? []) {
    if (blast.resolved || blast.at > battle.elapsed + 1e-9) continue;
    blast.resolved = true;
    for (const b of battle.buildings)
      if (b.hp > 0 && !isTrap(b.kind) && distanceTo(blast, b) <= blast.radius + 1e-9)
        ctx.damageBuilding(
          b,
          blast.damage * (b.kind === 'wall' ? (blast.wallMultiplier ?? 1) : 1),
          blast.at,
        );
    damageDefenders(battle, blast, blast.damage, blast.radius, blast.air ? 'both' : 'ground');
    ctx.effect({
      type: 'blast',
      x: blast.x,
      y: blast.y,
      radius: blast.radius,
      sourceId: blast.sourceId,
    });
  }
  battle.nativeDeaths = battle.nativeDeaths?.filter((blast) => !blast.resolved);
}

/** Healing units with negative DPS: follow and heal the most injured nearby ally. */
function stepNativeHealer(
  ctx: NativeTroopContext,
  u: Unit,
  s: NativeUnitStats,
  heal: number,
  speed: number,
  dt: number,
  actionDt = dt,
) {
  const battle = ctx.battle;
  const phased = !!(battle.nativeDruidWindup && u.kind === 'druid');
  const windup = phased ? advanceHealerWindup(battle, u, dt, actionDt) : undefined;
  const units = battle.units;
  const previousTarget = u.healTarget;
  const eligible = u.kind === 'druid' ? troopHealingEligible : healingEligible;
  const ally = (a: Unit) =>
    a.id !== u.id &&
    a.hp > 0 &&
    !a.ejected &&
    (a.spawnedAt ?? 0) <= battle.elapsed + 1e-9 &&
    eligible(battle, a);
  const boundMaster =
    battle.nativeUnicornController && u.kind === 'unicorn' ? petAnchor(battle, u)?.hero : undefined;
  let target = boundMaster && ally(boundMaster) ? boundMaster : undefined;
  const bound = !!target;
  if (bound) u.healTarget = target!.id;
  if (!bound && u.healTarget !== undefined) {
    const existing = findUnitById(battle, u.healTarget);
    if (existing && ally(existing)) target = existing;
  }
  if (!bound && (!target || target.hp >= target.maxHp)) {
    // The first of the old sort by (already full, distance, id): a single pass over the
    // roster keeps the same winner without the filtered copy and the O(n log n) sort.
    target = undefined;
    let bestFull = 1,
      bestDistance = Infinity;
    const ux = u.x,
      uy = u.y;
    const airTargets = s.airTargets,
      groundTargets = s.groundTargets;
    for (let i = 0; i < units.length; i++) {
      const a = units[i];
      if (a.hp <= 0 || a.id === u.id || a.ejected) continue;
      const full = a.hp >= a.maxHp ? 1 : 0;
      if (full > bestFull) continue;
      if ((a.spawnedAt ?? 0) > battle.elapsed + 1e-9) continue;
      const aFlying = !!TROOPS[a.kind].flying;
      if (!((airTargets || !aFlying) && (groundTargets || aFlying))) continue;
      const dx = a.x - ux;
      const dy = a.y - uy;
      if (full === bestFull && (dx > bestDistance || dx < -bestDistance || dy > bestDistance || dy < -bestDistance))
        continue;
      if (!eligible(battle, a)) continue;
      const d = distance2D(dx, dy);
      if (full < bestFull || d < bestDistance || (d === bestDistance && a.id < target!.id)) {
        bestFull = full;
        bestDistance = d;
        target = a;
      }
    }
    u.healTarget = target?.id;
  }
  if (battle.nativeHealerRoutes && previousTarget !== target?.id) {
    u.path = [];
    u.pathAt = 0;
  }
  if (!target) {
    if (phased) cancelHealerWindup(u);
    u.attacking = false;
    return;
  }
  if (windup?.engaged && windup.targetId !== target.id) cancelHealerWindup(u);
  const distance = distance2D(target.x - u.x, target.y - u.y);
  if (windup?.engaged && windup.recovery > 1e-9 && distance > s.range + 1e-9) cancelHealerWindup(u);
  const ready = windup?.engaged && windup.remaining <= 1e-9;
  if (distance > s.range + 1e-9 && !ready) {
    u.attacking = false;
    if (battle.nativeHealerRoutes && !s.flying) {
      if (!u.path.length || u.pathAt <= 0) {
        if (ctx.pathBudget && ctx.pathBudget.count >= ctx.pathBudget.limit) {
          u.pathAt = Math.min(Math.max(u.pathAt, 0.05), 0.15);
        } else {
          if (ctx.pathBudget) ctx.pathBudget.count++;
          // A friendly unit is a point, even if its kind also names a building.
          u.path = findPath(
            u,
            { x: target.x, y: target.y },
            routeBuildings(ctx, s.jumper),
            s.range,
            !!battle.nativeSubtiles,
            [],
            false,
            battleMapSize(battle),
          );
          u.pathAt = 0.3;
        }
      }
      let travel = Math.min(speed * dt, distance - s.range);
      while (u.path.length && travel > 0) {
        const point = u.path[0],
          length = distance2D(point.x - u.x, point.y - u.y);
        if (length <= travel) {
          u.x = point.x;
          u.y = point.y;
          u.path.shift();
          travel -= length;
        } else {
          moveToward(u, point, travel);
          travel = 0;
        }
      }
    } else moveToward(u, target, Math.min(speed * dt, distance - s.range));
    return;
  }
  if (battle.nativeHealerRoutes) u.path = [];
  u.attacking = true;
  if (windup) {
    beginHealerWindup(battle, u, target.id);
    if (windup.remaining > 1e-9) return;
    releaseHealerWindup(battle, u);
  } else {
    if (u.cooldown > 0) return;
    u.cooldown = s.rate * unitAttackIntervalScale(u, battle.elapsed);
  }
  if (battle.nativeHealingProjectiles && s.projectile) {
    launchNativeHealing(ctx, u, s, target, heal);
    return;
  }
  const hits = [target];
  const bounceReach =
    tiles(nativeRow('projectiles', s.projectile || 'BattleDruidProjectile'), 'MaxBounceDistance') ||
    4.5;
  for (let i = 1; i < Math.max(1, s.bounces + 1) && hits.length <= s.bounces; i++) {
    const last = hits[hits.length - 1];
    // Nearest hurt ally within reach not yet hit, lowest id on a tie (the old sort's first).
    let next: Unit | undefined;
    let best = Infinity;
    for (const a of units) {
      if (!ally(a) || hits.includes(a) || a.hp >= a.maxHp) continue;
      const d = distance2D(a.x - last.x, a.y - last.y);
      if (d > bounceReach) continue;
      if (d < best || (d === best && a.id < next!.id)) {
        best = d;
        next = a;
      }
    }
    if (!next) break;
    hits.push(next);
  }
  for (const ally of hits) {
    const scale = ally.hero ? s.heroMultiplier : 1;
    const contribution =
      battle.nativeUnicornController && u.kind === 'unicorn'
        ? healerContribution(battle, ally, u.id)
        : 1;
    if (!nativeUnitStats(ally.kind, unitLevel(battle, ally)).immuneToHealing)
      healUnit(battle, ally, heal * scale * contribution);
  }
  ctx.effect({
    type: 'hit',
    x: u.x,
    y: u.y,
    toX: target.x,
    toY: target.y,
    sourceId: u.id,
    targetId: target.id,
    color: 0x8dff8a,
    weapon: 'healing',
  });
}

/** Units that can be seen by defenses this sample: underground movers stay hidden until they attack. */
export function targetableUnit(battle: Battle, u: Unit) {
  if (u.hp <= 0) return false;
  if (!battle.nativeRoster || !u.native) return true;
  if (u.native.untargetable) return false;
  if ((u.native.effects?.invisibleUntil ?? 0) > battle.elapsed + 1e-9) return false;
  if (!u.native.surfaced && nativeBehavior(battle, u.kind) && statsFor(battle, u).underground)
    return false;
  return true;
}

export function stepNativeBattle(ctx: NativeTroopContext) {
  const battle = ctx.battle;
  if (battle.nativeMeteorFlights)
    battle.nativeMeteorFlights = battle.nativeMeteorFlights.filter(
      (shot) => shot.impact + 10 >= battle.elapsed - 1e-9,
    );
  if (battle.nativeAttackerHitPoison)
    for (const defender of battle.defenders ?? []) tickDefenderHitPoison(defender, battle.elapsed);
  // Temporary copies expire without running casualty abilities.
  for (const u of battle.units) {
    const expiresAt = u.native?.mirrorExpiresAt ?? u.native?.cloneUntil;
    if (u.hp > 0 && expiresAt !== undefined && expiresAt <= battle.elapsed + 1e-9) {
      u.hp = 0;
      u.spent = true;
      u.defeatedAt = expiresAt;
    }
  }
  stepNativeSpells({
    ...ctx,
    spawn: (kind, level, x, y, at, owner) => spawnNativeUnit(ctx, kind, level, x, y, at, owner),
  });
  stepNativeDeaths(ctx);
  stepNativeChains(ctx);
  stepElectromiteArcs(ctx);
  stepElectroDragonArcs(ctx);
  stepSuperWizardBranches(ctx);
  if (
    ctx.battle.nativeGiantArrow ||
    ctx.battle.nativeDarkOrb ||
    ctx.battle.nativeLogLauncherPiercing
  )
    stepHeroPiercing(ctx);
  else stepArcherPiercing(ctx);
  stepPendingSpawns(ctx);
}
