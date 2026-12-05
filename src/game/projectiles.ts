import { nativeMiteJump } from './native-mite-jumps';
import { recordNativeProjectileAim, type NativeProjectileAim } from './native-projectile-aim';
import { archerTowerProjectileRow } from './archer-tower-stats';
import { cannonProjectileRow } from './cannon-stats';
import { recordCannonFlight, recordCannonHit } from './cannon-attack';
import { distance2D } from './distance';
import { recordBombTowerHit } from './bomb-tower-attack';
import { recordWizardTowerHit } from './wizard-tower-attack';
import { BUILDINGS, TROOPS, isTrap, type UnitKind } from './data';
import type { Battle, Building, FX, Unit } from './model';
import { healerContribution, HEALER_HERO_SCALE } from './healing';
import { damageDefenders, hurtDefender, type Defender } from './defenders';
import { XBOW_PROJECTILES } from './xbow-stats';
import { WIZARD_TOWER_PROJECTILES } from './wizard-tower-stats';
import { flag, nativeRow, num } from './native-data';
import { hurtUnit } from './native-status';
import { findUnitById, troopHealingEligible } from './friendly-unit';
import { nativeProjectileBouncePause } from './native-projectile-step';

export type Weapon =
  | 'arrow'
  | 'cannonball'
  | 'rocket'
  | 'fireball'
  | 'bomb'
  | 'towerbomb'
  | 'arcane'
  | 'healing'
  | 'xbowbolt'
  | 'native';
export interface CombatProjectile {
  id: string;
  weapon: Weapon;
  sourceId: number;
  targetId: number;
  targetBuilding: boolean;
  targetDefender?: boolean;
  fromX: number;
  fromY: number;
  x: number;
  y: number;
  fromAir?: boolean;
  toAir?: boolean;
  launched: number;
  /** Version239: a ricochet remains at contact until its native stop counter expires. */
  motionAt?: number;
  impact: number;
  damage: number;
  splash?: number;
  /** Version 98: the casting Healer's source Hero healing ratio, captured before flight. */
  healingHeroScale?: number;
  /** Native Cannon/Archer Tower/X-Bow level or Wizard Tower projectile tier; X-Bow ammunition sequence. */
  variant?: number;
  sequence?: number;
  /** Actual position of a tracking Cannon shot, tower arrow or X-Bow bolt at the last simulation sample. */
  flight?: { x: number; y: number; at: number };
  /** Version 137: equipment defender-target observations, captured independently of rendering. */
  nativeAim?: NativeProjectileAim[];
  /** Version 45+ native roster projectile: client projectile row, shooter kind/level and bounce index. */
  native?: {
    name: string;
    kind: string;
    level: number;
    bounce?: number;
    /** Version 157: Bowler's second landing extends the original launch aim. */
    bowlerAim?: { x: number; y: number };
    /** Version 130: captured equipment level; Fireball resolves a fixed-position area blast. */
    fireball?: { level: number };
    /** Version 133: one distinct Frost Flake target, with full freeze captured at launch. */
    frostFlake?: { castId: string; index: number; seconds: number };
    /** Version 134: source equipment damage and distinct visited targets survive every bounce. */
    spikyBall?: {
      castId: string;
      index: number;
      left: number;
      reach: number;
      visited: string[];
      continues?: true;
    };
    /** Version 136: four distinct Seeking Shield contacts, including a captured wasted throw. */
    seekingShield?: {
      castId: string;
      index: number;
      left: number;
      reach: number;
      visited: string[];
      continues?: true;
      wasted?: true;
    };
    /** Version 108: kind-changing throws keep the original actor’s sound identity. */
    captureSource?: true;
    /** Version 176: a thrown Super Rider materializes from its linked pending spawn on landing. */
    superHogSplit?: true;
    /** Version 71: frost captured at launch, retained after the shooter leaves. */
    frost?: { seconds: number; percent: number };
    /** Version 95: a Phoenix Egg revives its own Hero at this packet's fixed-time impact. */
    phoenixRevive?: { heroId: number; birdId: number; spellLevel: number };
    /** Version 100: friendly recovery and per-chain visited recipients, captured at launch. */
    healing?: { remaining: number; hit: number[] };
    /** Version 223: a friendly barrel heals at its captured point and releases its troops. */
    troopLauncher?: true;
  };
  /** Version 45+ defense shot rules resolved on impact (bounces, hit spells, %-hitpoint bonus). */
  defense?: NativeDefenseShot;
}
export interface NativeDefenseShot {
  /** Units already struck by this shot and its ricochets. */
  hit: number[];
  air: boolean;
  ground: boolean;
  bounces: number;
  bounceDistance: number;
  /** Fraction kept by each ricochet (0.7 = -30%). */
  bounceFactor: number;
  /** Bonus damage as permil of the target's maximum hitpoints (not boosted by Rage). */
  hpPermil?: number;
  /** Eagle Artillery shockwave outside the main shell radius. */
  shock?: { damage: number; inner: number; outer: number; pushback: number; housing: number };
  /** Ground splash radius (geared-up Mortar). */
  splash?: number;
  /** Splash on the struck unit's layer only (Longshot). */
  layerSplash?: number;
  /** Scattershot fragment cone behind the impact, limited to the struck layer. */
  scatter?: { level: number; angle: number };
  /** Spell released where the shot lands (Spell Tower, Inferno Artillery pools). */
  spell?: { name: string; level: number };
  /** Hero Hunter: poison left on the struck unit. */
  poison?: { level: number; seconds: number };
  /** Cake-A-Pult: a bomb left where the cake lands, hitting both layers after a delay. */
  bomb?: { damage: number; radius: number; delay: number };
}

// Tiles/second. Historical fireballs keep the five-tile/s default; native shots read
// their own source row below. Other weapons retain local tuning. Flight uses battle time.
const SPEED: Record<Weapon, number> = {
  arrow: 18,
  cannonball: 16,
  rocket: 22,
  fireball: 5,
  bomb: 10,
  towerbomb: 8,
  arcane: WIZARD_TOWER_PROJECTILES[0].speed,
  healing: 12,
  xbowbolt: XBOW_PROJECTILES[0].speed,
  native: 10,
};
const nativeSpeed = (p: Pick<CombatProjectile, 'native'>) =>
  Math.max(0.5, num(nativeRow('projectiles', p.native!.name), 'Speed', 1000) / 100);
/** Client FixedTravelTime (ms) replaces distance-based flight; DamageDelay follows the landing. */
const nativeFixedFlight = (p: Pick<CombatProjectile, 'native'>) => {
  const row = nativeRow('projectiles', p.native!.name);
  const fixed = num(row, 'FixedTravelTime');
  return fixed > 0 ? (fixed + num(row, 'DamageDelay')) / 1000 : 0;
};
const nativeCannon = (p: Pick<CombatProjectile, 'weapon' | 'variant'>) =>
  p.weapon === 'cannonball' && p.variant !== undefined;
const nativeArcherTower = (p: Pick<CombatProjectile, 'weapon' | 'variant'>) =>
  p.weapon === 'arrow' && p.variant !== undefined;
const archerTowerSpeed = (p: Pick<CombatProjectile, 'variant'>) =>
  Number(archerTowerProjectileRow(p.variant!).Speed) / 100;
const cannonSpeed = (p: Pick<CombatProjectile, 'variant'>) =>
  Number(cannonProjectileRow(p.variant!).Speed) / 100;
function xbowSpeed(p: Pick<CombatProjectile, 'variant'>) {
  const source = XBOW_PROJECTILES[(p.variant ?? 1) - 1];
  if (!source) throw Error('Unsupported native X-Bow projectile');
  return source.speed;
}
function wizardTowerSpeed(p: Pick<CombatProjectile, 'variant'>) {
  const source = WIZARD_TOWER_PROJECTILES[(p.variant ?? 1) - 1];
  if (!source) throw Error('Unsupported native Wizard Tower projectile');
  return source.speed;
}
function buildingAim(p: Pick<CombatProjectile, 'weapon' | 'fromX' | 'fromY'>, b: Building) {
  const size = BUILDINGS[b.kind].size;
  // Bombs drop onto the approached edge of the footprint. Forcing the far
  // center could send a falling bomb upward across a tall building's artwork.
  return p.weapon === 'bomb'
    ? {
        x: Math.max(b.x, Math.min(p.fromX, b.x + size)),
        y: Math.max(b.y, Math.min(p.fromY, b.y + size)),
      }
    : { x: b.x + size / 2, y: b.y + size / 2 };
}
export function launchProjectile(
  battle: Battle,
  shot: Omit<CombatProjectile, 'id' | 'launched' | 'impact'>,
  emit: (fx: FX) => void,
  at = battle.elapsed,
) {
  const hold =
    battle.nativeProjectileBouncePause &&
    shot.native?.bounce &&
    (shot.native.spikyBall || shot.native.seekingShield)
      ? nativeProjectileBouncePause(shot.native.name, shot.fromX, shot.fromY, shot.x, shot.y)
      : 0;
  const duration =
    shot.weapon === 'bomb'
      ? 0.33
      : shot.weapon === 'native' && nativeFixedFlight(shot)
        ? nativeFixedFlight(shot)
        : Math.max(
            nativeCannon(shot) ||
              nativeArcherTower(shot) ||
              shot.weapon === 'healing' ||
              !!shot.native?.healing ||
              (battle.nativeFrostFlake && !!shot.native?.frostFlake) ||
              (battle.nativeSpikyBall && !!shot.native?.spikyBall) ||
              (battle.nativeSeekingShield && !!shot.native?.seekingShield) ||
              (battle.nativeSingleUseMiteJumps &&
                !!shot.native &&
                nativeMiteJump(battle, shot.native.kind)) ||
              (battle.nativeMeteorThrows && shot.native?.kind === 'meteorgolem') ||
              shot.weapon === 'towerbomb' ||
              shot.weapon === 'fireball' ||
              shot.weapon === 'arcane' ||
              shot.weapon === 'xbowbolt'
              ? 0.01
              : 0.12,
            distance2D(shot.x - shot.fromX, shot.y - shot.fromY) /
              (shot.weapon === 'native'
                ? nativeSpeed(shot)
                : nativeCannon(shot)
                  ? cannonSpeed(shot)
                  : nativeArcherTower(shot)
                    ? archerTowerSpeed(shot)
                    : shot.weapon === 'xbowbolt'
                      ? xbowSpeed(shot)
                      : shot.weapon === 'arcane'
                        ? wizardTowerSpeed(shot)
                        : SPEED[shot.weapon]),
          );
  const projectile: CombatProjectile = {
    ...shot,
    id: `${shot.sourceId}:${at}${shot.native?.bounce ? `:${shot.native.bounce}` : ''}${shot.native?.frostFlake ? `:frost${shot.native.frostFlake.index}` : ''}${shot.native?.spikyBall ? `:spiky${shot.native.spikyBall.index}` : ''}${shot.native?.seekingShield ? `:shield${shot.native.seekingShield.index}` : ''}${
      battle.nativeRevengeDeck && shot.native?.name === 'ddreversalcardprojectile'
        ? `:reflect${shot.targetId}`
        : ''
    }${
      // Multi-target defenses release several shots in one instant.
      shot.defense ? `:d${(battle.nativeShotSequence = (battle.nativeShotSequence ?? 0) + 1)}` : ''
    }`,
    launched: at,
    impact: at + duration + hold,
    ...(hold ? { motionAt: at + hold } : {}),
    ...(shot.weapon === 'xbowbolt' || nativeCannon(shot) || nativeArcherTower(shot)
      ? { flight: { x: shot.fromX, y: shot.fromY, at } }
      : {}),
  };
  // Only bombs aim at the footprint, so every other shot skips the O(buildings) lookup.
  const target =
    shot.weapon === 'bomb' && shot.targetBuilding
      ? battle.buildings.find((b) => b.id === shot.targetId)
      : undefined;
  if (target) Object.assign(projectile, buildingAim(shot, target));
  if (
    battle.nativeEquipmentFlightHistory &&
    projectile.targetDefender &&
    (projectile.native?.frostFlake ||
      projectile.native?.spikyBall ||
      projectile.native?.seekingShield)
  )
    projectile.nativeAim = [{ at, x: projectile.x, y: projectile.y }];
  (battle.projectiles ??= []).push(projectile);
  if (projectile.native?.captureSource && projectile.native.kind === 'meteorgolem')
    (battle.nativeMeteorFlights ??= []).push({ ...projectile, native: { ...projectile.native } });
  if (battle.nativeBowlerImpactArt && projectile.native?.kind === 'bowler')
    (battle.nativeBowlerFlights ??= []).push({ ...projectile, native: { ...projectile.native } });
  if (
    battle.nativeWitchFlightArt &&
    (projectile.native?.kind === 'witch' || projectile.native?.kind === 'superwitch')
  )
    (battle.nativeWitchFlights ??= []).push({ ...projectile, native: { ...projectile.native } });
  if (
    battle.nativeWitchSounds &&
    (projectile.native?.kind === 'witch' || projectile.native?.kind === 'superwitch')
  )
    (battle.nativeWitchShots ??= []).push({
      id: projectile.id,
      sourceId: projectile.sourceId,
      kind: projectile.native.kind,
      level: projectile.native.level,
      launched: projectile.launched,
    });
  emit(projectileEffect(projectile, 'projectile'));
  return projectile;
}

export function projectileEffect(p: CombatProjectile, type: 'projectile' | 'impact'): FX {
  return {
    type,
    projectileId: p.id,
    weapon: p.weapon,
    x: p.fromX,
    y: p.fromY,
    toX: p.x,
    toY: p.y,
    sourceId: p.sourceId,
    targetId: p.targetId,
    targetBuilding: p.targetBuilding,
    targetDefender: p.targetDefender,
    ...(p.native?.healing ? { targetFriendly: true as const } : {}),
    ...(p.native && (p.native.healing || p.native.captureSource)
      ? {
          sourceKind: p.native.kind as UnitKind,
          sourceLevel: p.native.level,
          projectileBounce: p.native.bounce ?? 0,
        }
      : {}),
    ...(p.native?.captureSource ? { at: type === 'projectile' ? p.launched : p.impact } : {}),
    fromAir: p.fromAir,
    toAir: p.toAir,
    radius: p.splash,
  };
}

/** Static table property: whether a native projectile tracks its target during flight. */
const trackableByNative = new Map<string, boolean>();
/** Persistent building ID map per buildings array: buildings are never added/removed in battle. */
const buildingMaps = new WeakMap<readonly Building[], Map<number, Building>>();
function findBuildingById(buildings: readonly Building[], id: number): Building | undefined {
  let map = buildingMaps.get(buildings);
  if (!map || map.size !== buildings.length) {
    map = new Map();
    for (let i = 0; i < buildings.length; i++) map.set(buildings[i].id, buildings[i]);
    buildingMaps.set(buildings, map);
  }
  return map.get(id);
}
function findDefenderById(
  defenders: readonly Defender[] | undefined,
  count: number,
  id: number,
): Defender | undefined {
  if (!defenders) return undefined;
  for (let i = 0; i < count; i++) {
    const d = defenders[i];
    if (d.id === id) return d;
  }
  return undefined;
}

/** Resolve once even if the shooter died. Direct shots never switch targets. */
export function stepProjectiles(
  battle: Battle,
  damage: (target: Building, power: number, at: number) => void,
  emit: (fx: FX) => void,
  nativeImpact?: (projectile: CombatProjectile) => void,
) {
  const cutoff10 = battle.elapsed - 10 - 1e-9;
  if (battle.nativeWitchShots?.length) {
    let expired = false;
    for (let i = 0; i < battle.nativeWitchShots.length; i++) {
      const shot = battle.nativeWitchShots[i];
      if ((shot.hitAt ?? shot.launched) < cutoff10) {
        expired = true;
        break;
      }
    }
    if (expired)
      battle.nativeWitchShots = battle.nativeWitchShots.filter(
        (shot) => (shot.hitAt ?? shot.launched) + 10 >= battle.elapsed - 1e-9,
      );
  }
  // The renderer keeps landed native flights for at most three seconds. Witch aim is fixed.
  if (battle.nativeWitchFlights?.length && battle.nativeWitchFlights[0].impact + 3 < battle.elapsed - 1e-9)
    battle.nativeWitchFlights = battle.nativeWitchFlights.filter(
      (shot) => shot.impact + 3 >= battle.elapsed - 1e-9,
    );
  if (battle.nativeBowlerImpacts?.length && battle.nativeBowlerImpacts[0].at < cutoff10)
    battle.nativeBowlerImpacts = battle.nativeBowlerImpacts.filter(
      (impact) => impact.at + 10 >= battle.elapsed - 1e-9,
    );
  if (battle.nativeSuperBowlerImpacts?.length && battle.nativeSuperBowlerImpacts[0].at < cutoff10)
    battle.nativeSuperBowlerImpacts = battle.nativeSuperBowlerImpacts.filter(
      (impact) => impact.at + 10 >= battle.elapsed - 1e-9,
    );
  if (battle.nativeBowlerFlights?.length) {
    let expired = false;
    for (let i = 0; i < battle.nativeBowlerFlights.length; i++)
      if (battle.nativeBowlerFlights[i].impact < cutoff10) {
        expired = true;
        break;
      }
    if (expired)
      battle.nativeBowlerFlights = battle.nativeBowlerFlights.filter(
        (shot) => shot.impact + 10 >= battle.elapsed - 1e-9,
      );
  }
  // Ricochets launched while resolving impacts join the list after this sample.
  const shots = battle.projectiles;
  const initial = shots?.length ?? 0;
  if (!initial) {
    battle.projectiles = [];
    return;
  }
  let bowlerFlights: Map<string, CombatProjectile> | undefined;
  const hasBowlerFlights = !!battle.nativeBowlerFlights?.length;
  const pending: CombatProjectile[] = [];
  const defenderCount = battle.defenders?.length ?? 0;
  // Tracking bolts travel a bounded distance each sample. Moving a target does
  // not teleport the bolt or preserve an arrival deadline at its old position.
  for (let i = 0; i < initial; i++) {
    const p = shots![i];
    if ((p.weapon !== 'xbowbolt' && !nativeCannon(p) && !nativeArcherTower(p)) || !p.flight)
      continue;
    const target = findUnitById(battle, p.targetId);
    if (target && target.hp > 0) {
      p.x = target.x;
      p.y = target.y;
    }
    const distance = distance2D(p.x - p.flight.x, p.y - p.flight.y);
    const speed = nativeCannon(p)
      ? cannonSpeed(p)
      : nativeArcherTower(p)
        ? archerTowerSpeed(p)
        : xbowSpeed(p);
    p.impact = Math.max(p.launched + 0.01, p.flight.at + distance / speed);
    const fraction = distance
      ? Math.min(1, (Math.max(0, battle.elapsed - p.flight.at) * speed) / distance)
      : 1;
    p.flight.x += (p.x - p.flight.x) * fraction;
    p.flight.y += (p.y - p.flight.y) * fraction;
    p.flight.at = Math.min(battle.elapsed, p.impact);
  }
  // Historical ricochets join after the sample. Source equipment legs enter the ordered queue.
  let sorted = true;
  for (let i = 1; i < initial; i++) {
    if (shots![i].impact < shots![i - 1].impact) {
      sorted = false;
      break;
    }
  }
  const ordered = sorted ? shots!.slice() : [...shots!].sort((a, b) => a.impact - b.impact);
  const transferred =
    battle.nativeSpikyBall || battle.nativeSeekingShield ? new Set<CombatProjectile>() : undefined;
  let appendedAt = initial;
  for (let index = 0; index < ordered.length; index++) {
    const p = ordered[index];
    const target = p.targetDefender
      ? findDefenderById(battle.defenders, defenderCount, p.targetId)
      : p.targetBuilding
        ? findBuildingById(battle.buildings, p.targetId)
        : findUnitById(battle, p.targetId);
    let trackable = true;
    if (
      (p.defense ||
        (battle.nativeWardenFireball && p.native?.fireball) ||
        (battle.nativeWitchWindup &&
          (p.native?.kind === 'witch' || p.native?.kind === 'superwitch')) ||
        (battle.nativeWizardWindup && p.native?.kind === 'wizard') ||
        (battle.nativeSuperDragonBurst && p.native?.kind === 'superdragon') ||
        (battle.nativeFlameFlingerBursts && p.native?.kind === 'flameflinger') ||
        (battle.nativeTroopLauncherFriendly && p.native?.troopLauncher)) &&
      p.native
    ) {
      let cached = trackableByNative.get(p.native.name);
      if (cached === undefined) {
        cached = !flag(nativeRow('projectiles', p.native.name), 'DontTrackTarget');
        trackableByNative.set(p.native.name, cached);
      }
      trackable = cached;
    }
    if (battle.nativeBowlerBoulders && p.native?.kind === 'bowler' && (p.native.bounce ?? 0) > 0)
      trackable = false;
    if (
      target &&
      target.hp > 0 &&
      p.weapon !== 'healing' &&
      p.weapon !== 'towerbomb' &&
      p.weapon !== 'arcane' &&
      p.weapon !== 'fireball' &&
      trackable
    ) {
      const aim = p.targetBuilding ? buildingAim(p, target as Building) : target;
      p.x = aim.x;
      p.y = aim.y;
    }
    if (hasBowlerFlights && p.native?.kind === 'bowler') {
      if (!bowlerFlights) {
        bowlerFlights = new Map();
        const flights = battle.nativeBowlerFlights!;
        for (let fi = 0; fi < flights.length; fi++) bowlerFlights.set(flights[fi].id, flights[fi]);
      }
      const bowlerFlight = bowlerFlights.get(p.id);
      if (bowlerFlight) {
        bowlerFlight.x = p.x;
        bowlerFlight.y = p.y;
        bowlerFlight.impact = p.impact;
      }
    }
    if (battle.nativeEquipmentFlightHistory) recordNativeProjectileAim(p, battle.elapsed);
    if (battle.nativeFrostFlake && p.native?.frostFlake) {
      const own = p.native.frostFlake;
      const record = battle.nativeFrostFlakeCasts?.find((cast) => cast.id === own.castId)?.shots[
        own.index
      ];
      if (record?.id === p.id)
        Object.assign(record, {
          x: p.x,
          y: p.y,
          impact: p.impact,
          ...(p.nativeAim ? { nativeAim: p.nativeAim } : {}),
        });
    }
    if (battle.nativeSpikyBall && p.native?.spikyBall) {
      const own = p.native.spikyBall;
      const record = battle.nativeSpikyBallCasts?.find((cast) => cast.id === own.castId)?.shots[
        own.index
      ];
      if (record?.id === p.id)
        Object.assign(record, {
          x: p.x,
          y: p.y,
          impact: p.impact,
          ...(p.nativeAim ? { nativeAim: p.nativeAim } : {}),
        });
    }
    if (battle.nativeSeekingShield && p.native?.seekingShield) {
      const own = p.native.seekingShield;
      const record = battle.nativeSeekingShieldCasts?.find((cast) => cast.id === own.castId)?.shots[
        own.index
      ];
      if (record?.id === p.id)
        Object.assign(record, {
          x: p.x,
          y: p.y,
          impact: p.impact,
          ...(p.nativeAim ? { nativeAim: p.nativeAim } : {}),
        });
    }
    if (p.weapon === 'cannonball') recordCannonFlight(battle, p);
    if (p.impact > battle.elapsed + 1e-9) {
      pending.push(p);
      continue;
    }
    const hitLivingTarget = !!target && target.hp > 0;
    if (p.weapon === 'native') {
      nativeImpact?.(p);
    } else if (p.weapon === 'healing') {
      const splash = p.splash ?? 0;
      const px = p.x,
        py = p.y;
      const units = battle.units;
      for (let i = 0; i < units.length; i++) {
        const unit = units[i];
        if (
          unit.hp <= 0 ||
          (unit.spawnedAt ?? 0) > p.impact + 1e-9 ||
          TROOPS[unit.kind].flying ||
          !troopHealingEligible(battle, unit, p.impact) ||
          (unit.native?.effects?.phoenixRevive?.until ?? 0) > p.impact + 1e-9
        )
          continue;
        const dx = unit.x - px;
        if (dx > splash || dx < -splash) continue;
        const dy = unit.y - py;
        if (dy > splash || dy < -splash) continue;
        if (distance2D(dx, dy) <= splash)
          unit.hp = Math.min(
            unit.maxHp,
            unit.hp +
              p.damage *
                healerContribution(battle, unit, p.sourceId) *
                (unit.hero ? (p.healingHeroScale ?? HEALER_HERO_SCALE) : 1),
          );
      }
    } else if (p.targetDefender) {
      if (p.splash) {
        damageDefenders(battle, p, p.damage, p.splash, p.toAir ? 'air' : 'ground');
        if (!p.toAir) {
          const splash = p.splash,
            px = p.x,
            py = p.y,
            buildings = battle.buildings;
          for (let i = 0; i < buildings.length; i++) {
            const b = buildings[i];
            if (b.hp <= 0 || isTrap(b.kind)) continue;
            const size = BUILDINGS[b.kind].size;
            const dx = Math.max(b.x - px, 0, px - b.x - size);
            if (dx > splash) continue;
            const dy = Math.max(b.y - py, 0, py - b.y - size);
            if (dy > splash) continue;
            if (distance2D(dx, dy) <= splash) damage(b, p.damage, p.impact);
          }
        }
      } else if (target && target.hp > 0) hurtDefender(battle, target as Defender, p.damage);
    } else if (p.targetBuilding) {
      if (target && target.hp > 0) damage(target as Building, p.damage, p.impact);
      if (p.splash) {
        damageDefenders(battle, p, p.damage, p.splash, 'ground');
        const splash = p.splash,
          px = p.x,
          py = p.y,
          buildings = battle.buildings;
        for (let i = 0; i < buildings.length; i++) {
          const b = buildings[i];
          if (b.id === p.targetId || b.hp <= 0 || isTrap(b.kind)) continue;
          const size = BUILDINGS[b.kind].size;
          const dx = Math.max(b.x - px, 0, px - b.x - size);
          if (dx > splash) continue;
          const dy = Math.max(b.y - py, 0, py - b.y - size);
          if (dy > splash) continue;
          if (distance2D(dx, dy) <= splash) damage(b, p.damage, p.impact);
        }
      }
    } else if (p.splash) {
      const splash = p.splash,
        px = p.x,
        py = p.y,
        toAir = !!p.toAir,
        units = battle.units;
      for (let i = 0; i < units.length; i++) {
        const u = units[i];
        if (
          u.hp <= 0 ||
          (u.spawnedAt ?? 0) > p.impact + 1e-9 ||
          !!TROOPS[u.kind].flying !== toAir ||
          u.native?.burrowed
        )
          continue;
        const dx = u.x - px;
        if (dx > splash || dx < -splash) continue;
        const dy = u.y - py;
        if (dy > splash || dy < -splash) continue;
        if (distance2D(dx, dy) <= splash)
          hurtUnit(battle, u, p.damage, p.impact, p.sourceId, false, u.id !== p.targetId);
      }
    } else if (
      target &&
      target.hp > 0 &&
      (!('spawnedAt' in target) || (target.spawnedAt ?? 0) <= p.impact + 1e-9)
    )
      hurtUnit(battle, target as Unit, p.damage, p.impact, p.sourceId);
    if (p.weapon === 'xbowbolt') {
      const state = battle.xbows?.[p.sourceId];
      if (state && hitLivingTarget) {
        state.hits.push({ at: p.impact, index: p.sequence! });
        if (state.hits.length > 32) state.hits.shift();
      }
    }
    if (p.weapon === 'cannonball') recordCannonHit(battle, p);
    if (p.weapon === 'towerbomb') recordBombTowerHit(battle, p);
    if (p.weapon === 'arcane') recordWizardTowerHit(battle, p);
    if (battle.nativeArcherTowers && nativeArcherTower(p)) {
      battle.archerTowerHits = (battle.archerTowerHits ?? []).filter(
        (hit) => battle.elapsed - hit.at < 2,
      );
      battle.archerTowerHits.push({
        id: p.id,
        sourceId: p.sourceId,
        level: p.variant!,
        at: p.impact,
        x: p.x,
        y: p.y,
        air: !!p.toAir,
      });
    }
    if (battle.nativeBowlerImpactSounds && p.weapon === 'native' && p.native?.kind === 'bowler')
      (battle.nativeBowlerImpacts ??= []).push({
        id: p.id,
        sourceId: p.sourceId,
        level: p.native.level,
        bounce: p.native.bounce ?? 0,
        at: p.impact,
      });
    if (
      battle.nativeSuperBowlerImpactSounds &&
      p.weapon === 'native' &&
      p.native?.kind === 'superbowler'
    )
      (battle.nativeSuperBowlerImpacts ??= []).push({
        id: p.id,
        sourceId: p.sourceId,
        level: p.native.level,
        bounce: p.native.bounce ?? 0,
        at: p.impact,
      });
    emit(projectileEffect(p, 'impact'));
    if (transferred) {
      const appended = battle.projectiles ?? [];
      for (; appendedAt < appended.length; appendedAt++) {
        const next = appended[appendedAt];
        if (!next.native?.spikyBall && !next.native?.seekingShield) continue;
        transferred.add(next);
        let position = index + 1;
        while (position < ordered.length && ordered[position].impact <= next.impact) position++;
        ordered.splice(position, 0, next);
      }
    }
  }
  battle.projectiles = [
    ...pending,
    ...(battle.projectiles ?? []).slice(initial).filter((p) => !transferred?.has(p)),
  ];
}
