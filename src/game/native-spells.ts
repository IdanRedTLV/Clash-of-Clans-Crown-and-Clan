import { flameFlingerPoisonDamage } from './native-flame-flinger-poison';
import { fieldSpellHistoryUntil } from './field-spell-effects';
import { cancelNativeAttackWindup } from './native-attack-windup';
import { cancelElectroDragonCharge } from './native-electro-dragon';
import { reviveHeroAuras } from './native-hero-aura-revival';
import { resetHeroRegeneration } from './native-hero-regeneration';
import {
  recordOvergrowthRoot,
  retireOvergrowthRoots,
  retireOvergrowthCasts,
} from './native-overgrowth';
import { distance2D } from './distance';
import { BUILDINGS, TROOPS, isTrap, type BuildingKind, type UnitKind } from './data';
import { damageDefenders, hurtDefender, isGarrisonDefender, type Defender } from './defenders';
import { mergeBoost, mergeBoostValues } from './native-boost';
import { rageModifiers } from './native-rage';
import { findUnitById } from './friendly-unit';
import { garrisonStats } from './garrison-kinds';
import {
  flag,
  nativeGlobal,
  nativeRow,
  num,
  seconds,
  text,
  tiles,
  type NativeRow,
} from './native-data';
import { buildingEffects, healUnit, hurtUnit, unitEffects } from './native-status';
import { concealedTesla, revealTesla } from './hidden-tesla';
import { freezeDefendingBuilders } from './defending-builder-freeze';
import { recordPoisonArea } from './poison-avoidance';
import { poisonDefendingBuilders } from './defending-builder-poison';
import { defendingBuilderLightning } from './defending-builder-lightning';
import { unitKindForName, isHeroUnitKind, isPetUnitKind, nativeUnitStats } from './native-units';
import { tornadoPulse } from './native-traps';
import { SPELL_SPEED_SCALE } from './spell-progression';
import { retireRecallEvents } from './native-recall';
import { isSplitHog } from './recalled-split-troops';
import { revivableHero } from './revive-targets';
import type { Battle, Building, FX, Unit } from './model';

/** Buildings immune to storage/Town Hall flags, following the client's building classes. */
const TOWN_HALL_OR_CASTLE = new Set<BuildingKind>(['townhall', 'clancastle']);
const STORAGES = new Set<BuildingKind>(['goldstorage', 'elixirstorage', 'darkstorage']);

export type SpellSide = 'attack' | 'defense';
export interface NativeSpellCast {
  id: number;
  name: string;
  level: number;
  side: SpellSide;
  x: number;
  y: number;
  /** Aura center follows this living attacker. */
  follow?: number;
  /** Unit or building excluded by DoesNotAffectOwner. */
  owner?: number;
  castAt: number;
  firstHit: number;
  hits: number;
  total: number;
  interval: number;
  /** Deterministic sequence for random strike and spawn offsets. */
  seed: number;
  /** Remaining clone/recall housing budget. */
  budget?: number;
  /** Units already affected by once-per-cast effects (anger). */
  touched?: number[];
  /** Summons released so far by skeleton/bat style spells. */
  released?: number;
  summonGroups?: number[];
  ended?: boolean;
  /** Version 123: a direct Hero control retains the selected body through the cast delay. */
  reviveTargetId?: number;
  /** Source success effects stay at the body and time that actually received Revive. */
  revivePresentation?: { targetId: number; x: number; y: number; at: number };
  /** Version 142: the attached Meteor Staff aura retains its final owner point after Recall. */
  activationOrigin?: { x: number; y: number; air: boolean };
}
export interface NativeSpellContext {
  battle: Battle;
  /** `spell` marks spell damage, which cannot trigger defenses that watch attacker hits. */
  damageBuilding(target: Building, amount: number, at: number, spell?: boolean): void;
  effect(fx: FX): void;
  /** Creates a housing-free unit; supplied by the troop context. */
  spawn?(kind: UnitKind, level: number, x: number, y: number, at: number, owner?: number): Unit;
  /** Returns a unit to the deployment bar; supplied by the model. */
  recall?(unit: Unit, at?: number): void;
}

export const spellRow = (name: string, level: number): NativeRow =>
  nativeRow('spells', name, level);

/** The client scales hero movement boosts (including signed Poison slows) with integer truncation. */
function poisonMoveBoost(battle: Battle, row: NativeRow, hero: boolean) {
  const speed = num(row, 'SpeedBoost');
  return (
    (hero && battle.nativeHeroPoisonSpeed
      ? Math.trunc((speed * nativeGlobal('HERO_RAGE_SPEED_MULTIPLIER', 50)) / 100)
      : speed) / 100
  );
}

/** Client timeline: deploy, charge and hit delays precede the first pulse. */
export function castNativeSpell(
  battle: Battle,
  name: string,
  level: number,
  side: SpellSide,
  x: number,
  y: number,
  options: {
    at?: number;
    follow?: number;
    owner?: number;
    immediate?: boolean;
    reviveTargetId?: number;
  } = {},
) {
  const row = spellRow(name, level);
  const at = options.at ?? battle.elapsed;
  const delay = options.immediate
    ? seconds(row, 'HitTimeMS')
    : seconds(row, 'DeployTimeMS') + seconds(row, 'ChargingTimeMS') + seconds(row, 'HitTimeMS');
  battle.nativeSpellSequence = (battle.nativeSpellSequence ?? 0) + 1;
  const cast: NativeSpellCast = {
    id: battle.nativeSpellSequence,
    name,
    level,
    side,
    x,
    y,
    ...(options.follow !== undefined ? { follow: options.follow } : {}),
    ...(options.owner !== undefined ? { owner: options.owner } : {}),
    castAt: at,
    firstHit: at + delay,
    hits: 0,
    total: Math.max(1, num(row, 'NumberOfHits', 1)),
    interval: seconds(row, 'TimeBetweenHitsMS'),
    seed: (Math.imul(battle.seed, 7919) + Math.imul(battle.nativeSpellSequence, 104729)) >>> 0,
    ...(options.reviveTargetId !== undefined ? { reviveTargetId: options.reviveTargetId } : {}),
    ...(num(row, 'DuplicateHousing') ? { budget: num(row, 'DuplicateHousing') } : {}),
    ...(num(row, 'RecallHousing') ? { budget: num(row, 'RecallHousing') } : {}),
  };
  (battle.nativeSpells ??= []).push(cast);
  if (battle.nativeOvergrowthCastPresentation && name === 'Overgrowth')
    (battle.nativeOvergrowthCasts ??= []).push(cast);
  if (battle.nativeFreezeCastPresentation && name === 'Freeze')
    (battle.nativeFreezeCasts ??= []).push(cast);
  if (battle.nativeSpellArt?.includes(name)) (battle.nativeSpellCastHistory ??= []).push(cast);
  return cast;
}

/** Stateless integer hash; the same cast resolves the same offsets during every replay. */
export function spellRandom(seed: number, index: number) {
  let v = (seed ^ Math.imul(index + 1, 0x9e3779b1)) >>> 0;
  v = Math.imul(v ^ (v >>> 16), 0x85ebca6b) >>> 0;
  v = Math.imul(v ^ (v >>> 13), 0xc2b2ae35) >>> 0;
  return ((v ^ (v >>> 16)) >>> 0) / 0x100000000;
}
export const randomPoint = (cast: NativeSpellCast, index: number, radius: number) => {
  const angle = spellRandom(cast.seed, index * 2) * Math.PI * 2;
  const reach = Math.sqrt(spellRandom(cast.seed, index * 2 + 1)) * radius;
  return { x: cast.x + Math.cos(angle) * reach, y: cast.y + Math.sin(angle) * reach };
};

export function buildingSpellImmune(row: NativeRow, b: Building) {
  return (
    isTrap(b.kind) ||
    (b.kind === 'wall' && flag(row, 'ImmunityWalls')) ||
    (TOWN_HALL_OR_CASTLE.has(b.kind) && flag(row, 'ImmunityTH_CC')) ||
    (STORAGES.has(b.kind) && flag(row, 'ImmunityStorages')) ||
    (b.kind !== 'wall' &&
      !TOWN_HALL_OR_CASTLE.has(b.kind) &&
      !STORAGES.has(b.kind) &&
      flag(row, 'ImmunityOtherBuildings'))
  );
}
/** Native spells distinguish Heroes, Guardians and ordinary defending characters. */
function defenderSpellImmune(row: NativeRow, defender: Defender) {
  return flag(
    row,
    defender.kind === 'hero'
      ? 'ImmunityHeroes'
      : defender.kind === 'guardian'
        ? 'ImmunityGuardians'
        : 'ImmunityOtherCharacters',
  );
}
export const footprintDistance = (x: number, y: number, b: Building) => {
  const size = BUILDINGS[b.kind].size;
  return distance2D(Math.max(b.x - x, 0, x - b.x - size), Math.max(b.y - y, 0, y - b.y - size));
};
// Retained Angry Spell exceptions. Lava and Ice Hounds still switch off Air Defenses.
const angryImmuneKinds = new Set<Unit['kind']>([
  'balloon', 'giant', 'golem', 'hogrider', 'rootrider', 'dragonrider',
  'icegolem', 'bear', 'royalchampion', 'healer', 'druid', 'ruinwitch',
]);
const isTotem = (u: Unit) => u.kind === 'totem';
const liveAttacker = (u: Unit, at: number) =>
  u.hp > 0 &&
  !u.ejected &&
  !u.native?.recalled &&
  !u.native?.phoenixWaiting &&
  (u.spawnedAt ?? 0) <= at + 1e-9;
/** Normal deployment-card eligibility; versioned split reserves are handled separately. */
const deployable = (u: Unit) => !!u.hero || u.level === undefined;
const housing = (u: Unit) => (u.hero ? 25 : TROOPS[u.kind].space);

const fixedFlamePool = (cast: NativeSpellCast) =>
  cast.name === 'FireSpiritExplosion' && cast.side === 'attack' && cast.follow === undefined;

/** Shared burn budgets receive physical pulse order, including overdue and staggered areas. */
function stepFlamePools(ctx: NativeSpellContext) {
  for (;;) {
    let next: NativeSpellCast | undefined,
      nextAt = Infinity;
    for (const cast of ctx.battle.nativeSpells ?? []) {
      if (cast.ended || !fixedFlamePool(cast) || cast.hits >= cast.total) continue;
      const at = cast.firstHit + cast.hits * cast.interval;
      if (at > ctx.battle.elapsed + 1e-9) continue;
      if (at < nextAt || (at === nextAt && cast.id < next!.id)) {
        next = cast;
        nextAt = at;
      }
    }
    if (!next) return;
    resolvePulse(ctx, next, nextAt);
    next.hits++;
  }
}

/** Parsed spell pulse constants cached per frozen source row. */
interface ParsedSpellPulse {
  randomRadius: number;
  radius: number;
  damage: number;
  freeze: number;
  freezePercent: number;
  stun: number;
  quakeBuilding: number;
  quakeTroop: number;
  poison: number;
  poisonAffectAir: boolean;
  destroyWalls: boolean;
  preferredTarget: string;
  preferredTargetDamageMod: number;
  overgrowth: boolean;
  invisible: number;
  boostTime: number;
  speedBoost: number;
  attackSpeedBoost: number;
  damageBoostPercent: number;
  poisonIncreaseSlowly: boolean;
  heroDamageScale: number;
  jump: number;
  shieldTime: number;
  shieldProtectionPercent: number;
  extraPermil: number;
  extraHealthCap: number;
  immortal: number;
  given: string;
  givenLevel: number;
  groundOnly: boolean;
  immuneSieges: boolean;
  excludesOwner: boolean;
  immuneTotems: boolean;
  duplicateHousing: number;
  recallHousing: number;
  resurrectPermil: number;
  chainSpell: string;
  chainSpellLevel: number;
  tornadoForce1: number;
}
const parsedSpellCache = new WeakMap<NativeRow, ParsedSpellPulse>();
function parsedSpell(row: NativeRow): ParsedSpellPulse {
  let parsed = parsedSpellCache.get(row);
  if (parsed) return parsed;
  const targetInfo = text(row, 'TargetInfoString');
  parsed = {
    randomRadius: flag(row, 'RandomRadiusAffectsOnlyGfx') ? 0 : tiles(row, 'RandomRadius'),
    radius: tiles(row, 'Radius'),
    damage: num(row, 'Damage'),
    freeze: seconds(row, 'FreezeTimeMS'),
    freezePercent: num(row, 'FreezePercent') / 100,
    stun: seconds(row, 'StunTimeMS'),
    quakeBuilding: num(row, 'BuildingDamagePermil') / 1000,
    quakeTroop: num(row, 'TroopDamagePermil') / 1000,
    poison: num(row, 'PoisonDPS'),
    poisonAffectAir: flag(row, 'PoisonAffectAir'),
    destroyWalls: flag(row, 'DestroyWalls'),
    preferredTarget: text(row, 'PreferredTarget'),
    preferredTargetDamageMod: num(row, 'PreferredTargetDamageMod', 1),
    overgrowth: flag(row, 'Overgrowth'),
    invisible: seconds(row, 'InvisibilityTime'),
    boostTime: seconds(row, 'BoostTimeMS'),
    speedBoost: num(row, 'SpeedBoost') / 100,
    attackSpeedBoost: num(row, 'AttackSpeedBoost') / 100,
    damageBoostPercent: num(row, 'DamageBoostPercent') / 100,
    poisonIncreaseSlowly: flag(row, 'PoisonIncreaseSlowly'),
    heroDamageScale: num(row, 'HeroDamageMultiplier', 100) / 100,
    jump: seconds(row, 'JumpBoostMS'),
    shieldTime: seconds(row, 'ShieldTime'),
    shieldProtectionPercent: num(row, 'ShieldProtectionPercent') / 100,
    extraPermil: num(row, 'ExtraHealthPermil'),
    extraHealthCap: num(row, 'ExtraHealthMax'),
    immortal: seconds(row, 'ImmortalTime'),
    given: text(row, 'GiveSpecialAbility'),
    givenLevel: num(row, 'GivenSpecialAbilityLevel', 1) || 1,
    groundOnly: targetInfo.includes('TYPE_GROUND') && !targetInfo.includes('AIR'),
    immuneSieges: flag(row, 'ImmunitySiegeMachines'),
    excludesOwner: flag(row, 'DoesNotAffectOwner'),
    immuneTotems: flag(row, 'ImmunityTotems'),
    duplicateHousing: num(row, 'DuplicateHousing'),
    recallHousing: num(row, 'RecallHousing'),
    resurrectPermil: num(row, 'ResurrectHitpointPercentage'),
    chainSpell: text(row, 'ChainSpell'),
    chainSpellLevel: num(row, 'ChainSpellLevel', 1) || 1,
    tornadoForce1: num(row, 'TornadoForce1'),
  };
  parsedSpellCache.set(row, parsed);
  return parsed;
}

const SPELL_GRID_CELL = 4;
const SPELL_GRID_OFFSET = 2; // covers tiles [-8, 56)
const SPELL_GRID_DIM = 16;
const SPELL_GRID_CELLS = SPELL_GRID_DIM * SPELL_GRID_DIM;

// Per-battle static spatial grid of buildings for harmDefense (buildings never move in battle).
interface SpellBuildingGrid {
  buildings: readonly Building[];
  length: number;
  cellStart: Int32Array;
  cellCount: Int32Array;
  entries: Int32Array;
  overflow: number[];
}
const spellBuildingGrids = new WeakMap<Battle, SpellBuildingGrid>();
let spellBldgSeen = new Int32Array(1024);
let spellBldgEpoch = 0;
let spellBldgHits = new Int32Array(256);

function getSpellBuildingGrid(battle: Battle): SpellBuildingGrid {
  const buildings = battle.buildings;
  const len = buildings.length;
  const cached = spellBuildingGrids.get(battle);
  if (cached && cached.buildings === buildings && cached.length === len) return cached;
  const cellCount = new Int32Array(SPELL_GRID_CELLS);
  const overflow: number[] = [];
  let totalEntries = 0;
  for (let i = 0; i < len; i++) {
    const b = buildings[i];
    const size = BUILDINGS[b.kind].size;
    const minGx = Math.floor(b.x / SPELL_GRID_CELL) + SPELL_GRID_OFFSET;
    const maxGx = Math.floor((b.x + size) / SPELL_GRID_CELL) + SPELL_GRID_OFFSET;
    const minGy = Math.floor(b.y / SPELL_GRID_CELL) + SPELL_GRID_OFFSET;
    const maxGy = Math.floor((b.y + size) / SPELL_GRID_CELL) + SPELL_GRID_OFFSET;
    if (minGx < 0 || maxGx >= SPELL_GRID_DIM || minGy < 0 || maxGy >= SPELL_GRID_DIM) {
      overflow.push(i);
      continue;
    }
    for (let gx = minGx; gx <= maxGx; gx++) {
      const row = gx * SPELL_GRID_DIM;
      for (let gy = minGy; gy <= maxGy; gy++) {
        cellCount[row + gy]++;
        totalEntries++;
      }
    }
  }
  const cellStart = new Int32Array(SPELL_GRID_CELLS);
  const cursor = new Int32Array(SPELL_GRID_CELLS);
  let off = 0;
  for (let c = 0; c < SPELL_GRID_CELLS; c++) {
    cellStart[c] = cursor[c] = off;
    off += cellCount[c];
  }
  const entries = new Int32Array(totalEntries);
  for (let i = 0; i < len; i++) {
    const b = buildings[i];
    const size = BUILDINGS[b.kind].size;
    const minGx = Math.floor(b.x / SPELL_GRID_CELL) + SPELL_GRID_OFFSET;
    const maxGx = Math.floor((b.x + size) / SPELL_GRID_CELL) + SPELL_GRID_OFFSET;
    const minGy = Math.floor(b.y / SPELL_GRID_CELL) + SPELL_GRID_OFFSET;
    const maxGy = Math.floor((b.y + size) / SPELL_GRID_CELL) + SPELL_GRID_OFFSET;
    if (minGx < 0 || maxGx >= SPELL_GRID_DIM || minGy < 0 || maxGy >= SPELL_GRID_DIM) continue;
    for (let gx = minGx; gx <= maxGx; gx++) {
      const row = gx * SPELL_GRID_DIM;
      for (let gy = minGy; gy <= maxGy; gy++) {
        entries[cursor[row + gy]++] = i;
      }
    }
  }
  const grid: SpellBuildingGrid = { buildings, length: len, cellStart, cellCount, entries, overflow };
  spellBuildingGrids.set(battle, grid);
  return grid;
}

// Per-step lazy spatial grid of living units for supportAttackers (reused across all pulses in a tick).
const spellUnitHead = new Int32Array(SPELL_GRID_CELLS).fill(-1);
let spellUnitNext = new Int32Array(1024);
const spellUnitTouched = new Int32Array(SPELL_GRID_CELLS);
let spellUnitTouchedCount = 0;
const spellUnitOverflow: number[] = [];
let spellUnitHits = new Int32Array(256);
let spellUnitGridValid = false;
let spellUnitGridBattle: Battle | null = null;
let spellUnitGridLen = 0;

function invalidateSpellUnitGrid() {
  spellUnitGridValid = false;
  spellUnitGridBattle = null;
}
function ensureSpellUnitGrid(battle: Battle) {
  const units = battle.units;
  const len = units.length;
  if (spellUnitGridValid && spellUnitGridBattle === battle && spellUnitGridLen === len) return;
  for (let k = 0; k < spellUnitTouchedCount; k++) spellUnitHead[spellUnitTouched[k]] = -1;
  spellUnitTouchedCount = 0;
  spellUnitOverflow.length = 0;
  if (len > spellUnitNext.length) {
    let cap = spellUnitNext.length;
    while (cap < len) cap *= 2;
    spellUnitNext = new Int32Array(cap);
  }
  for (let i = 0; i < len; i++) {
    const u = units[i];
    if (u.hp <= 0 || u.ejected) continue;
    const un = u.native;
    if (un && (un.recalled || un.phoenixWaiting)) continue;
    const gx = Math.floor(u.x / SPELL_GRID_CELL) + SPELL_GRID_OFFSET;
    const gy = Math.floor(u.y / SPELL_GRID_CELL) + SPELL_GRID_OFFSET;
    if (gx >= 0 && gx < SPELL_GRID_DIM && gy >= 0 && gy < SPELL_GRID_DIM) {
      const cell = gx * SPELL_GRID_DIM + gy;
      const head = spellUnitHead[cell];
      if (head === -1) spellUnitTouched[spellUnitTouchedCount++] = cell;
      spellUnitNext[i] = head;
      spellUnitHead[cell] = i;
    } else {
      spellUnitOverflow.push(i);
    }
  }
  spellUnitGridValid = true;
  spellUnitGridBattle = battle;
  spellUnitGridLen = len;
}
function sortInt32(arr: Int32Array, count: number) {
  for (let i = 1; i < count; i++) {
    const v = arr[i];
    let j = i - 1;
    while (j >= 0 && arr[j] > v) {
      arr[j + 1] = arr[j];
      j--;
    }
    arr[j + 1] = v;
  }
}

/** Cast order, with new Flame Flinger groups resolving their shared pulses chronologically. */
export function stepNativeSpells(ctx: NativeSpellContext) {
  const battle = ctx.battle;
  invalidateSpellUnitGrid();
  retireOvergrowthRoots(battle);
  retireOvergrowthCasts(battle);
  retireRecallEvents(battle);
  if (battle.nativeFreezeCastPresentation && battle.nativeFreezeCasts?.length) {
    let anyExpired = false;
    for (let i = 0; i < battle.nativeFreezeCasts.length; i++) {
      const cast = battle.nativeFreezeCasts[i];
      if (cast.firstHit + parsedSpell(spellRow('Freeze', cast.level)).freeze + 10 < battle.elapsed - 1e-9) {
        anyExpired = true;
        break;
      }
    }
    if (anyExpired)
      battle.nativeFreezeCasts = battle.nativeFreezeCasts.filter(
        (cast) =>
          cast.firstHit + parsedSpell(spellRow('Freeze', cast.level)).freeze + 10 >=
          battle.elapsed - 1e-9,
      );
  }
  if (battle.nativeSpellCastHistory?.length) {
    let anyExpired = false;
    for (let i = 0; i < battle.nativeSpellCastHistory.length; i++) {
      const cast = battle.nativeSpellCastHistory[i];
      if (Math.max(spellEndTime(cast) + 10, fieldSpellHistoryUntil(cast)) < battle.elapsed - 1e-9) {
        anyExpired = true;
        break;
      }
    }
    if (anyExpired)
      battle.nativeSpellCastHistory = battle.nativeSpellCastHistory.filter(
        (cast) =>
          Math.max(spellEndTime(cast) + 10, fieldSpellHistoryUntil(cast)) >= battle.elapsed - 1e-9,
      );
  }
  const spells = battle.nativeSpells;
  if (!spells?.length) return;
  let flamePulsesResolved = false;
  let anyEnded = false;
  for (let i = 0; i < spells.length; i++) {
    const cast = spells[i];
    if (cast.ended) {
      anyEnded = true;
      continue;
    }
    if (battle.nativeFlameFlingerBurnOverlap && !flamePulsesResolved && fixedFlamePool(cast)) {
      stepFlamePools(ctx);
      flamePulsesResolved = true;
    }
    while (cast.hits < cast.total) {
      const at = cast.firstHit + cast.hits * cast.interval;
      if (at > battle.elapsed + 1e-9) break;
      if (cast.follow !== undefined) {
        const owner = findUnitById(battle, cast.follow);
        if (
          !owner ||
          owner.hp <= 0 ||
          (battle.nativeHeroPassives && (owner.ejected || owner.native?.recalled))
        ) {
          cast.ended = true;
          anyEnded = true;
          break;
        }
        cast.x = owner.x;
        cast.y = owner.y;
      }
      resolvePulse(ctx, cast, at);
      cast.hits++;
    }
    const row = spellRow(cast.name, cast.level);
    stepSpellSummons(ctx, cast, row);
    if (cast.hits >= cast.total && !pendingSummons(cast, row)) {
      cast.ended = true;
      anyEnded = true;
    }
  }
  if (anyEnded) battle.nativeSpells = spells.filter((cast) => !cast.ended);
}

function resolvePulse(ctx: NativeSpellContext, cast: NativeSpellCast, at: number) {
  const battle = ctx.battle;
  const row = spellRow(cast.name, cast.level);
  const info = parsedSpell(row);
  const randomRadius = info.randomRadius;
  let x = cast.x,
    y = cast.y;
  // Area buffs, healing and statuses use the aimed/following center. Positive-damage strikes
  // (Electro Dragon death lightning) retain their actual scatter; repeat feedback keeps its cadence.
  if (randomRadius > 0 && !(battle.nativeSpellAreaCenters && info.damage <= 0)) {
    const p = randomPoint(cast, cast.hits, randomRadius);
    x = p.x;
    y = p.y;
  }
  const radius = info.radius;
  if (cast.side === 'attack') {
    if (
      info.damage > 0 ||
      info.freeze > 0 ||
      info.stun > 0 ||
      info.quakeBuilding > 0 ||
      info.quakeTroop > 0 ||
      info.poison > 0 ||
      info.invisible > 0 ||
      info.destroyWalls ||
      cast.name === 'Lightning'
    )
      harmDefense(ctx, cast, row, info, at, x, y, radius);
    supportAttackers(ctx, cast, row, info, at, x, y, radius);
    if (info.overgrowth) overgrow(ctx, row, at, x, y, radius, cast.id);
    if (info.duplicateHousing) {
      cloneUnits(ctx, cast, row, at, radius);
      invalidateSpellUnitGrid();
    }
    if (info.recallHousing) {
      recallUnits(ctx, cast, at, radius);
      invalidateSpellUnitGrid();
    }
    if (info.resurrectPermil) {
      reviveHero(ctx, row, x, y, cast, at);
      invalidateSpellUnitGrid();
    }
    if (info.chainSpell && cast.hits === 0)
      castNativeSpell(battle, info.chainSpell, info.chainSpellLevel, cast.side, x, y, { at });
  } else {
    const inRange = (distance: number) => distance <= radius + 1e-9;
    if (info.tornadoForce1 > 0) {
      tornadoPulse(battle, cast, row, at, radius);
      invalidateSpellUnitGrid();
    } else harmAttackers(ctx, cast, row, at, x, y, inRange);
    supportDefense(battle, cast, row, at, x, y, radius);
  }
  if (cast.hits === 0 || randomRadius > 0)
    ctx.effect({ type: 'spell-native', x, y, radius, text: cast.name, sourceId: cast.id });
  // Quake spells (Earthquake, Earthquake Boots) drive the battle-clock fracture graphic.
  if (cast.hits === 0 && info.quakeBuilding > 0)
    ctx.effect({ type: 'quake', x, y, radius });
}

/** Harmful effects of an attacker's spell on buildings and defending units. */
function harmDefense(
  ctx: NativeSpellContext,
  cast: NativeSpellCast,
  row: NativeRow,
  info: ParsedSpellPulse,
  at: number,
  x: number,
  y: number,
  radius: number,
) {
  const battle = ctx.battle;
  const damage = info.damage;
  const freeze = info.freeze;
  const freezePercent = info.freezePercent;
  const stun = info.stun;
  const quakeBuilding = info.quakeBuilding;
  const quakeTroop = info.quakeTroop;
  const poison = info.poison;
  const groundPoison =
    battle.nativeFlameFlingerGroundPoison && fixedFlamePool(cast) && !info.poisonAffectAir;
  const drillWalls =
    battle.nativeDrillSurfaceWalls && cast.name === 'DrillerSurfacing' && info.destroyWalls;
  const flameWallPulse =
    battle.nativeFlameFlingerWallPulse &&
    cast.name === 'FireSpiritExplosion' &&
    info.preferredTarget === 'Wall';
  const overgrowth = info.overgrowth;
  const freezeBuildings =
    freeze > 0 &&
    !overgrowth &&
    !(battle.nativeIceBlockBuildingImmunity && cast.name === 'Ice Block');
  const invisible = battle.nativeInvisibilityTargets && !overgrowth ? info.invisible : 0;
  if (poison > 0)
    poisonDefendingBuilders(
      battle,
      x,
      y,
      radius,
      at,
      Math.max(info.boostTime, cast.interval || 0.4),
      info.speedBoost,
      info.attackSpeedBoost,
    );
  if (battle.nativeBuilderLightning && cast.name === 'Lightning')
    defendingBuilderLightning(battle, x, y, radius, at);
  if (freeze > 0 && freezePercent === 0 && !overgrowth)
    freezeDefendingBuilders(battle, x, y, radius, at, freeze);
  const limit = radius + 1e-9;
  if (
    damage > 0 ||
    freezeBuildings ||
    stun > 0 ||
    quakeBuilding > 0 ||
    poison > 0 ||
    invisible > 0 ||
    drillWalls
  ) {
    const buildings = battle.buildings;
    const bLen = buildings.length;
    // Spatial query when building count is large and pulse covers a local area.
    if (bLen >= 48 && limit <= 16) {
      const grid = getSpellBuildingGrid(battle);
      if (bLen > spellBldgSeen.length) {
        let cap = spellBldgSeen.length;
        while (cap < bLen) cap *= 2;
        spellBldgSeen = new Int32Array(cap);
        spellBldgEpoch = 0;
      }
      if (++spellBldgEpoch === 0x7fffffff) {
        spellBldgSeen.fill(0);
        spellBldgEpoch = 1;
      }
      const epoch = spellBldgEpoch;
      let minGx = Math.floor((x - limit) / SPELL_GRID_CELL) + SPELL_GRID_OFFSET;
      let maxGx = Math.floor((x + limit) / SPELL_GRID_CELL) + SPELL_GRID_OFFSET;
      let minGy = Math.floor((y - limit) / SPELL_GRID_CELL) + SPELL_GRID_OFFSET;
      let maxGy = Math.floor((y + limit) / SPELL_GRID_CELL) + SPELL_GRID_OFFSET;
      if (minGx < 0) minGx = 0;
      if (maxGx >= SPELL_GRID_DIM) maxGx = SPELL_GRID_DIM - 1;
      if (minGy < 0) minGy = 0;
      if (maxGy >= SPELL_GRID_DIM) maxGy = SPELL_GRID_DIM - 1;
      const cellStart = grid.cellStart,
        cellCount = grid.cellCount,
        entries = grid.entries;
      let hitCount = 0;
      for (let gx = minGx; gx <= maxGx; gx++) {
        const rowOff = gx * SPELL_GRID_DIM;
        for (let gy = minGy; gy <= maxGy; gy++) {
          const c = rowOff + gy;
          const cnt = cellCount[c];
          if (cnt === 0) continue;
          const start = cellStart[c];
          const end = start + cnt;
          for (let e = start; e < end; e++) {
            const bi = entries[e];
            if (spellBldgSeen[bi] === epoch) continue;
            spellBldgSeen[bi] = epoch;
            if (buildings[bi].hp <= 0) continue;
            if (hitCount >= spellBldgHits.length) {
              const next = new Int32Array(spellBldgHits.length * 2);
              next.set(spellBldgHits);
              spellBldgHits = next;
            }
            spellBldgHits[hitCount++] = bi;
          }
        }
      }
      const ov = grid.overflow;
      for (let oi = 0; oi < ov.length; oi++) {
        const bi = ov[oi];
        if (spellBldgSeen[bi] === epoch) continue;
        spellBldgSeen[bi] = epoch;
        if (buildings[bi].hp <= 0) continue;
        if (hitCount >= spellBldgHits.length) {
          const next = new Int32Array(spellBldgHits.length * 2);
          next.set(spellBldgHits);
          spellBldgHits = next;
        }
        spellBldgHits[hitCount++] = bi;
      }
      if (hitCount > 1) sortInt32(spellBldgHits, hitCount);
      for (let hi = 0; hi < hitCount; hi++) {
        const b = buildings[spellBldgHits[hi]];
        if (b.hp <= 0) continue;
        const size = BUILDINGS[b.kind].size;
        const dx = x < b.x ? b.x - x : x > b.x + size ? x - b.x - size : 0;
        if (dx > limit) continue;
        const dy = y < b.y ? b.y - y : y > b.y + size ? y - b.y - size : 0;
        if (dy > limit) continue;
        if (b.kind === 'tesla' && concealedTesla(battle, b)) continue;
        if (distance2D(dx, dy) > limit) continue;
        if (drillWalls && b.kind === 'wall') {
          ctx.damageBuilding(b, b.maxHp, at, true);
          continue;
        }
        if (buildingSpellImmune(row, b)) continue;
        if (damage > 0)
          ctx.damageBuilding(
            b,
            damage * (flameWallPulse && b.kind === 'wall' ? info.preferredTargetDamageMod : 1),
            at,
            true,
          );
        if (poison > 0) {
          const tick = cast.interval || 0.4;
          if (battle.nativeFlameFlingerBurnOverlap && fixedFlamePool(cast))
            ctx.damageBuilding(b, flameFlingerPoisonDamage(battle, b, row, at, tick), at, true);
          else {
            const e = buildingEffects(battle, b),
              key = `${cast.id}`,
              exposure = (e.burn ??= {});
            exposure[key] ??= at;
            const ramp = info.poisonIncreaseSlowly
              ? Math.min(1, (at - exposure[key] + tick) / 5)
              : 1;
            ctx.damageBuilding(b, poison * tick * ramp, at, true);
          }
        }
        if (quakeBuilding > 0) quake(ctx, cast, row, b, quakeBuilding, at);
        if (freezeBuildings) {
          const e = buildingEffects(battle, b);
          if (freezePercent > 0)
            e.chill = { until: Math.max(e.chill?.until ?? 0, at + freeze), percent: freezePercent };
          else {
            e.frozenUntil = Math.max(e.frozenUntil ?? 0, at + freeze);
            battle.defenseStuns[b.id] = Math.max(battle.defenseStuns[b.id] ?? 0, e.frozenUntil);
            delete battle.defenseTargets[b.id];
          }
        }
        if (stun > 0) {
          const e = buildingEffects(battle, b);
          e.stunUntil = Math.max(e.stunUntil ?? 0, at + stun);
          battle.defenseStuns[b.id] = Math.max(battle.defenseStuns[b.id] ?? 0, e.stunUntil);
          delete battle.defenseTargets[b.id];
        }
        if (invisible > 0) {
          const e = buildingEffects(battle, b);
          e.invisibleUntil = Math.max(e.invisibleUntil ?? 0, at + invisible);
        }
      }
    } else for (let i = 0; i < bLen; i++) {
      const b = buildings[i];
      if (b.hp <= 0) continue;
      const size = BUILDINGS[b.kind].size;
      const dx = x < b.x ? b.x - x : x > b.x + size ? x - b.x - size : 0;
      if (dx > limit) continue;
      const dy = y < b.y ? b.y - y : y > b.y + size ? y - b.y - size : 0;
      if (dy > limit) continue;
      if (b.kind === 'tesla' && concealedTesla(battle, b)) continue;
      if (distance2D(dx, dy) > limit) continue;
      // ImmunityWalls excludes the stun; the intrinsic surfacing destruction is separate.
      if (drillWalls && b.kind === 'wall') {
        ctx.damageBuilding(b, b.maxHp, at, true);
        continue;
      }
      if (buildingSpellImmune(row, b)) continue;
      if (damage > 0)
        ctx.damageBuilding(
          b,
          damage * (flameWallPulse && b.kind === 'wall' ? info.preferredTargetDamageMod : 1),
          at,
          true,
        );
      // Burning areas carry poison damage without building immunities.
      if (poison > 0) {
        const tick = cast.interval || 0.4;
        if (battle.nativeFlameFlingerBurnOverlap && fixedFlamePool(cast))
          ctx.damageBuilding(b, flameFlingerPoisonDamage(battle, b, row, at, tick), at, true);
        else {
          const e = buildingEffects(battle, b),
            key = `${cast.id}`,
            exposure = (e.burn ??= {});
          exposure[key] ??= at;
          const ramp = info.poisonIncreaseSlowly
            ? Math.min(1, (at - exposure[key] + tick) / 5)
            : 1;
          ctx.damageBuilding(b, poison * tick * ramp, at, true);
        }
      }
      if (quakeBuilding > 0) quake(ctx, cast, row, b, quakeBuilding, at);
      if (freezeBuildings) {
        const e = buildingEffects(battle, b);
        if (freezePercent > 0)
          e.chill = { until: Math.max(e.chill?.until ?? 0, at + freeze), percent: freezePercent };
        else {
          e.frozenUntil = Math.max(e.frozenUntil ?? 0, at + freeze);
          battle.defenseStuns[b.id] = Math.max(battle.defenseStuns[b.id] ?? 0, e.frozenUntil);
          delete battle.defenseTargets[b.id];
        }
      }
      if (stun > 0) {
        const e = buildingEffects(battle, b);
        e.stunUntil = Math.max(e.stunUntil ?? 0, at + stun);
        battle.defenseStuns[b.id] = Math.max(battle.defenseStuns[b.id] ?? 0, e.stunUntil);
        delete battle.defenseTargets[b.id];
      }
      if (invisible > 0) {
        const e = buildingEffects(battle, b);
        e.invisibleUntil = Math.max(e.invisibleUntil ?? 0, at + invisible);
      }
    }
  }
  if (damage > 0 && !battle.nativeDefenderSpellRules)
    damageDefenders(battle, { x, y }, damage, radius, 'both');
  const defenders = battle.defenders;
  if (
    defenders?.length &&
    (damage > 0 || freeze > 0 || stun > 0 || invisible > 0 || quakeTroop > 0 || poison > 0)
  ) {
    for (let i = 0; i < defenders.length; i++) {
      const d = defenders[i];
      if (
        battle.nativeGuardianActivationFreeze &&
        cast.name === 'Freeze' &&
        d.kind === 'guardian' &&
        d.phase === 'waiting' &&
        d.hp > 0 &&
        !defenderSpellImmune(row, d) &&
        distance2D(d.x - x, d.y - y) <= limit
      ) {
        d.frozenUntil = Math.max(d.frozenUntil ?? 0, at + freeze);
        continue;
      }
      // Defenders still inside their coffin or hut take nothing.
      if (d.hp <= 0 || d.spawnedAt > at + 1e-9) continue;
      const dx = d.x - x;
      if (dx > limit || dx < -limit) continue;
      const dy = d.y - y;
      if (dy > limit || dy < -limit) continue;
      if (distance2D(dx, dy) > limit) continue;
      if (battle.nativeDefenderSpellRules) {
        if (defenderSpellImmune(row, d)) continue;
        if (damage > 0) {
          const scale = d.kind === 'hero' ? info.heroDamageScale : 1;
          hurtDefender(battle, d, damage * scale);
          if (d.hp <= 0) continue;
        }
      }
      if ((freeze > 0 && !overgrowth) || stun > 0)
        d.stunnedUntil = Math.max(d.stunnedUntil ?? 0, at + Math.max(freeze, stun));
      if (invisible > 0) d.invisibleUntil = Math.max(d.invisibleUntil ?? 0, at + invisible);
      if (
        battle.nativeDefenderFreezeCue &&
        freeze > 0 &&
        freezePercent === 0 &&
        stun === 0 &&
        !overgrowth
      )
        d.frozenUntil = Math.max(d.frozenUntil ?? 0, at + freeze);
      if (quakeTroop > 0 && d.mode === 'ground' && d.kind !== 'repairer') {
        let qDamage = d.maxHp * quakeTroop;
        if (battle.nativeDefenderQuakeFalloff) {
          const seen = (d.quakeCasts ??= []);
          let index = seen.indexOf(cast.id);
          if (index === -1) index = seen.push(cast.id) - 1;
          qDamage /= 2 * index + 1;
        }
        hurtDefender(battle, d, qDamage);
      }
      if (poison > 0 && (!groundPoison || d.mode === 'ground')) {
        poisonDefender(battle, d, row, at, cast.interval);
        if (
          (battle.nativePoisonAvoidance && isGarrisonDefender(d)) ||
          (battle.nativeIdlePoisonAvoidance && (d.kind === 'hero' || d.kind === 'skeleton'))
        )
          recordPoisonArea(
            d,
            {
              id: cast.id,
              x,
              y,
              radius,
              until:
                (battle.nativeIdlePoisonAvoidance &&
                (d.kind === 'hero' || d.kind === 'skeleton') &&
                cast.follow === undefined
                  ? cast.firstHit + Math.max(0, cast.total - 1) * cast.interval
                  : at) + Math.max(info.boostTime, cast.interval || 0.4),
            },
            at,
          );
      }
    }
  }
}

/** Earthquakes weaken with each earlier quake on the same building; walls use their own curve. */
function quake(
  ctx: NativeSpellContext,
  cast: NativeSpellCast,
  row: NativeRow,
  b: Building,
  permil: number,
  at: number,
) {
  const e = buildingEffects(ctx.battle, b);
  const key = `${cast.id}`;
  const seen = (e.quakeCasts ??= []);
  if (!seen.includes(key)) {
    seen.push(key);
    e.quakes = (e.quakes ?? 0) + 1;
  }
  const n = seen.indexOf(key) + 1;
  const hits = Math.max(1, num(row, 'NumberOfHits', 1));
  if (b.kind === 'wall') {
    // Earthquake Boots destroy every wall they reach outright (DestroyWalls, official wiki).
    if (flag(row, 'DestroyWalls')) return ctx.damageBuilding(b, b.maxHp, at, true);
    const extra = (num(row, 'PreferredTargetDamageMod', 5) * (n - 1) ** 2) / 100 / hits;
    ctx.damageBuilding(b, b.maxHp * (permil / n + extra), at, true);
  } else ctx.damageBuilding(b, (b.maxHp * permil) / (2 * n - 1), at, true);
}

/** Ramping poison: exposure raises damage toward the level's maximum; slows follow the cloud. */
function poisonDefender(battle: Battle, d: Defender, row: NativeRow, at: number, interval: number) {
  const tick = interval || 0.4;
  const state = (d.poison ??= { since: at, until: at, speed: 0, attack: 0 });
  const active = state.until > at;
  if (state.until + 6 < at) state.since = at;
  const until = at + Math.max(seconds(row, 'BoostTimeMS'), tick);
  state.until = battle.nativeDefenderPoisonOverlap ? Math.max(state.until, until) : until;
  const speed = poisonMoveBoost(battle, row, d.kind === 'hero');
  state.speed = battle.nativeDefenderPoisonOverlap
    ? Math.min(active ? state.speed : 0, speed)
    : speed;
  state.attack = battle.nativeDefenderPoisonOverlap
    ? Math.min(active ? state.attack : 0, num(row, 'AttackSpeedBoost') / 100)
    : num(row, 'AttackSpeedBoost') / 100;
  const ramp = flag(row, 'PoisonIncreaseSlowly') ? Math.min(1, (at - state.since + tick) / 5) : 1;
  // Defending heroes use the spell's hero multiplier; older recordings keep their full damage.
  // Guardians retain their released 30% poison path (GUARDIAN_POISON_* globals).
  const scale =
    d.kind === 'hero' && battle.nativeDefendingHeroPoison
      ? num(row, 'HeroDamageMultiplier', 100) / 100
      : d.kind === 'guardian'
        ? nativeGlobal('GUARDIAN_POISON_SPEED_MULTIPLIER', 100) / 100
        : 1;
  const dps = num(row, 'PoisonDPS') * scale;
  let damage = dps * tick * ramp;
  if (battle.nativeDefenderPoisonOverlap) {
    // Clouds may accelerate the ramp, but share the strongest spell's maximum damage rate.
    // A one-pulse allowance preserves the source's discrete hits, including staggered casts.
    const old = active ? state.damage : undefined;
    const maximum = Math.max(dps, old?.dps ?? 0);
    const cap = maximum * tick;
    const budget = Math.min(
      cap,
      old ? old.budget + Math.max(0, at - old.at) * maximum + Math.max(0, cap - old.cap) : cap,
    );
    damage = Math.min(damage, budget);
    state.damage = {
      // Casts resolve their overdue pulses in cast order; an older pulse cannot rewind refills.
      at: battle.nativePoisonClock ? Math.max(at, old?.at ?? at) : at,
      budget: budget - damage,
      cap,
      dps: maximum,
    };
  }
  hurtDefender(battle, d, damage);
}

/** Friendly effects of an attacker's spell on attacking units. */
function supportAttackers(
  ctx: NativeSpellContext,
  cast: NativeSpellCast,
  row: NativeRow,
  info: ParsedSpellPulse,
  at: number,
  x: number,
  y: number,
  radius: number,
) {
  const battle = ctx.battle;
  const damage = info.damage;
  const heroScale = info.heroDamageScale;
  const boostTime = info.boostTime;
  const jump = info.jump;
  const invisible = info.invisible;
  const shieldTime = info.shieldTime;
  const extraPermil = info.extraPermil;
  const immortal = info.immortal;
  const given = info.given;
  const overgrowth = info.overgrowth;
  const groundOnly = info.groundOnly;
  const poison = info.poison > 0;
  const boostsAttackers = boostTime > 0 && !poison && given !== 'AngrySpellAnger';
  const freezeFriendly = given === 'IceBlockSpell' ? info.freeze : 0;
  if (!(
    damage < 0 ||
    boostsAttackers ||
    jump ||
    (invisible && !overgrowth) ||
    (shieldTime && !overgrowth) ||
    extraPermil ||
    immortal ||
    given
  ))
    return;
  const immuneSieges = info.immuneSieges;
  const excludesOwner = info.excludesOwner;
  const extraHealthCap = info.extraHealthCap;
  const affectsTotems =
    (battle.nativeHealingTotem && cast.name === 'Healing') ||
    (battle.nativeInvisibilityTotem && cast.name === 'Invisibility' && !info.immuneTotems);
  const limit = radius + 1e-9;
  const units = battle.units;
  const ownerId = cast.owner;
  const fullHaste = battle.nativeHasteTroopSpeed && cast.name === 'Haste';
  const boostKey = boostsAttackers ? `spell:${cast.id}` : '';
  const shieldPercent = info.shieldProtectionPercent;
  const nativeRageRules = !!battle.nativeRageRules;
  const rageHero = boostsAttackers && nativeRageRules ? rageModifiers(row, true, false) : undefined;
  const rageBase = boostsAttackers && nativeRageRules ? rageModifiers(row, false, false) : undefined;
  const ragePref =
    boostsAttackers && nativeRageRules && !fullHaste
      ? rageModifiers(row, false, true)
      : rageBase;
  const legacySpeed = boostsAttackers && !nativeRageRules ? (info.speedBoost * 100) / SPELL_SPEED_SCALE : 0;
  const legacyDamage = info.damageBoostPercent;
  const legacyAttackSpeed = info.attackSpeedBoost;
  const boostUntil = at + boostTime;
  const spawnCutoff = at + 1e-9;
  const extraCutoff = at - 1e-9;
  const extraUntil = extraPermil > 0 ? at + (cast.interval || 0.3) + 1e-6 : 0;
  const extraCapLimit = extraHealthCap > 0 ? extraHealthCap : Infinity;
  const castKey = extraPermil > 0 ? String(cast.id) : '';
  const heroPassives = !!battle.nativeHeroPassives;
  const needFlying = (damage < 0 && groundOnly) || jump > 0;
  // Spatial query over living units when large crowds receive repeated aura pulses.
  let candCount = -1;
  if (units.length >= 32 && limit <= 16) {
    ensureSpellUnitGrid(battle);
    let minGx = Math.floor((x - limit) / SPELL_GRID_CELL) + SPELL_GRID_OFFSET;
    let maxGx = Math.floor((x + limit) / SPELL_GRID_CELL) + SPELL_GRID_OFFSET;
    let minGy = Math.floor((y - limit) / SPELL_GRID_CELL) + SPELL_GRID_OFFSET;
    let maxGy = Math.floor((y + limit) / SPELL_GRID_CELL) + SPELL_GRID_OFFSET;
    if (minGx < 0) minGx = 0;
    if (maxGx >= SPELL_GRID_DIM) maxGx = SPELL_GRID_DIM - 1;
    if (minGy < 0) minGy = 0;
    if (maxGy >= SPELL_GRID_DIM) maxGy = SPELL_GRID_DIM - 1;
    let count = 0;
    for (let gx = minGx; gx <= maxGx; gx++) {
      const rowOff = gx * SPELL_GRID_DIM;
      for (let gy = minGy; gy <= maxGy; gy++) {
        for (let ui = spellUnitHead[rowOff + gy]; ui !== -1; ui = spellUnitNext[ui]) {
          if (count >= spellUnitHits.length) {
            const next = new Int32Array(spellUnitHits.length * 2);
            next.set(spellUnitHits);
            spellUnitHits = next;
          }
          spellUnitHits[count++] = ui;
        }
      }
    }
    for (let oi = 0; oi < spellUnitOverflow.length; oi++) {
      if (count >= spellUnitHits.length) {
        const next = new Int32Array(spellUnitHits.length * 2);
        next.set(spellUnitHits);
        spellUnitHits = next;
      }
      spellUnitHits[count++] = spellUnitOverflow[oi];
    }
    if (count > 1) sortInt32(spellUnitHits, count);
    candCount = count;
  }
  const loopLimit = candCount >= 0 ? candCount : units.length;
  for (let idx = 0; idx < loopLimit; idx++) {
    const u = units[candCount >= 0 ? spellUnitHits[idx] : idx];
    if (u.hp <= 0) continue;
    const dx = u.x - x;
    if (dx > limit || dx < -limit) continue;
    const dy = u.y - y;
    if (dy > limit || dy < -limit) continue;
    if (u.ejected || (u.spawnedAt ?? 0) > spawnCutoff) continue;
    const un = u.native;
    if (un && (un.recalled || un.phoenixWaiting)) continue;
    if (u.kind === 'totem' && !affectsTotems) continue;
    if (un?.siege && immuneSieges) continue;
    if (excludesOwner && u.id === ownerId) continue;
    if (distance2D(dx, dy) > limit) continue;
    const flying = needFlying ? !!TROOPS[u.kind].flying : false;
    if (damage < 0 && !(groundOnly && flying) && !un?.noHealing)
      healUnit(battle, u, -damage * (u.hero ? heroScale : 1));
    if (boostsAttackers) {
      const e = unitEffects(u);
      const old = e.boost;
      if (nativeRageRules) {
        const hero = !!u.hero || isHeroUnitKind(u.kind);
        let mod = rageHero!;
        if (!hero) {
          if (fullHaste) {
            mod = rageBase!;
          } else {
            const stats = nativeUnitStats(u.kind, u.level ?? 1);
            mod = stats.preferredClass || stats.preferredBuilding ? ragePref! : rageBase!;
          }
        }
        e.boost = mergeBoostValues(
          old,
          boostKey,
          boostUntil,
          mod.damage,
          mod.speed,
          mod.attackSpeed,
          at,
        );
      } else {
        const scale = u.hero ? 0.5 : 1;
        const speed = legacySpeed * scale;
        const boostDamage = legacyDamage * scale;
        e.boost =
          old && old.until > spawnCutoff
            ? {
                until: Math.max(old.until, boostUntil),
                speed: Math.max(old.speed ?? 0, speed),
                damage: Math.max(old.damage, boostDamage),
                attackSpeed: Math.max(old.attackSpeed ?? 0, legacyAttackSpeed),
              }
            : {
                until: boostUntil,
                speed,
                damage: boostDamage,
                attackSpeed: legacyAttackSpeed,
              };
      }
    }
    if (jump && !flying) {
      const e = unitEffects(u);
      e.jumpUntil = Math.max(e.jumpUntil ?? 0, at + jump);
    }
    if (invisible && !overgrowth) {
      const e = unitEffects(u);
      e.invisibleUntil = Math.max(e.invisibleUntil ?? 0, at + invisible);
    }
    if (shieldTime && !overgrowth) {
      const e = unitEffects(u);
      e.shield =
        e.shield && e.shield.until > spawnCutoff && e.shield.percent > shieldPercent
          ? e.shield
          : { until: at + shieldTime, percent: shieldPercent };
    }
    if (extraPermil > 0) {
      const e = unitEffects(u);
      const rawAmount = (u.maxHp * extraPermil) / 1000;
      const amount = rawAmount < extraCapLimit ? rawAmount : extraCapLimit;
      const previous = e.extraHp && e.extraHp.until >= extraCutoff ? e.extraHp : undefined;
      if (heroPassives) {
        // Overlapping life auras use the strongest live source. Refreshing the
        // radius must neither replenish consumed health nor stack two auras.
        const prevSources = previous?.sources;
        if (prevSources) {
          let capacity = amount;
          let expires = extraUntil;
          let existing: { until: number; capacity: number } | undefined;
          for (const key in prevSources) {
            const source = prevSources[key];
            if (source.until < extraCutoff) {
              delete prevSources[key];
              continue;
            }
            if (key === castKey) {
              existing = source;
              continue;
            }
            if (source.capacity > capacity) capacity = source.capacity;
            if (source.until > expires) expires = source.until;
          }
          if (existing) {
            existing.until = extraUntil;
            existing.capacity = amount;
          } else {
            prevSources[cast.id] = { until: extraUntil, capacity: amount };
          }
          const prevCap = previous.capacity;
          previous.capacity = capacity;
          previous.until = expires;
          const nextAmount = previous.amount + capacity - (prevCap ?? capacity);
          previous.amount = nextAmount > 0 ? nextAmount : 0;
        } else {
          const sources: Record<number, { until: number; capacity: number }> = {};
          sources[cast.id] = { until: extraUntil, capacity: amount };
          e.extraHp = {
            sources,
            capacity: amount,
            until: extraUntil,
            amount: previous
              ? Math.max(0, previous.amount + amount - (previous.capacity ?? amount))
              : amount,
          };
        }
      } else
        e.extraHp = {
          until: extraUntil,
          amount: previous ? Math.max(previous.amount, amount) : amount,
        };
    }
    if (immortal) {
      const e = unitEffects(u);
      e.immortalUntil = Math.max(e.immortalUntil ?? 0, at + immortal);
    }
    if (given === 'IceBlockSpell' && !u.native?.burrowed) {
      const ability = nativeRow('abilities', given, info.givenLevel);
      const e = unitEffects(u);
      e.frozenUntil = Math.max(e.frozenUntil ?? 0, at + freezeFriendly);
      const percent = num(ability, 'ShieldProtectionPercent') / 100;
      const shieldKey = battle.independentIceBlockShield ? 'iceBlockShield' : 'shield';
      const prior = e[shieldKey];
      e[shieldKey] = {
        until: Math.max(prior?.until ?? 0, at + freezeFriendly),
        percent: Math.max(percent, prior && prior.until > at ? prior.percent : 0),
      };
    }
    if (given === 'AngrySpellAnger') {
      if (battle.angrySpellEligibility && angryImmuneKinds.has(u.kind)) continue;
      if (cast.touched?.includes(u.id)) continue;
      (cast.touched ??= []).push(u.id);
      const ability = nativeRow('abilities', given, info.givenLevel);
      const state = (u.native ??= {});
      state.angryUntil = at + seconds(ability, 'DeactivateAfterTime');
      if (
        battle.nativeAngryChargeReset ||
        (battle.nativeBarbarianWindup && u.kind === 'swordsman' && !u.hero) ||
        (battle.nativeGoblinWindup && u.kind === 'goblin') ||
        (battle.nativeWizardWindup && u.kind === 'wizard') ||
        (battle.nativeSuperBarbarianWindup && u.kind === 'superbarbarian') ||
        (battle.nativeSneakyGoblinWindup && u.kind === 'sneakygoblin')
      ) {
        cancelNativeAttackWindup(u);
        if (battle.nativeAngryChargeReset) cancelElectroDragonCharge(u);
      }
      u.target = null;
      u.path = [];
      u.pathAt = 0;
    }
  }
}

/** Overgrowth roots every non-wall building in range: disabled, untargetable and immune. */
function overgrow(
  { battle, effect }: NativeSpellContext,
  row: NativeRow,
  at: number,
  x: number,
  y: number,
  radius: number,
  castId: number,
) {
  const duration = seconds(row, 'ShieldTime') || seconds(row, 'FreezeTimeMS');
  for (const b of battle.buildings) {
    if (
      b.hp <= 0 ||
      b.kind === 'wall' ||
      isTrap(b.kind) ||
      footprintDistance(x, y, b) > radius + 1e-9
    )
      continue;
    const e = buildingEffects(battle, b);
    e.overgrownUntil = Math.max(e.overgrownUntil ?? 0, at + duration);
    recordOvergrowthRoot(battle, b, at, e.overgrownUntil, castId);
    if (battle.overgrowthRevealsTesla && concealedTesla(battle, b))
      revealTesla(battle, b, at, effect);
    battle.defenseStuns[b.id] = Math.max(battle.defenseStuns[b.id] ?? 0, e.overgrownUntil);
    delete battle.defenseTargets[b.id];
  }
  for (const u of battle.units)
    if (u.target !== null && battle.buildingEffects?.[u.target]?.overgrownUntil) {
      u.target = null;
      u.path = [];
      u.pathAt = 0;
    }
}

/** One copy per eligible unit each pulse, earliest deployment first, within the housing budget. */
function cloneUnits(
  ctx: NativeSpellContext,
  cast: NativeSpellCast,
  row: NativeRow,
  at: number,
  radius: number,
) {
  if (!ctx.spawn || (cast.budget ?? 0) <= 0) return;
  const lifetime = seconds(row, 'DuplicateLifetime');
  const inside = ctx.battle.units
    .filter(
      (u) =>
        liveAttacker(u, at) &&
        !u.hero &&
        !(ctx.battle.nativePetCloneImmunity && isPetUnitKind(u.kind)) &&
        !isTotem(u) &&
        !u.native?.siege &&
        distance2D(u.x - cast.x, u.y - cast.y) <= radius + 1e-9,
    )
    .sort((a, b) => (a.spawnedAt ?? 0) - (b.spawnedAt ?? 0) || a.id - b.id);
  for (const source of inside) {
    const space = housing(source);
    if (space > (cast.budget ?? 0)) continue;
    cast.budget! -= space;
    const p = randomPoint(cast, 1000 + cast.hits * 17 + source.id, radius);
    const copy = ctx.spawn(
      source.kind,
      source.level ??
        ctx.battle.troopLevels?.[source.kind as keyof NonNullable<Battle['troopLevels']>] ??
        1,
      p.x,
      p.y,
      at,
      source.native?.owner,
    );
    copy.summoned = true;
    copy.native = { ...copy.native, cloneUntil: at + lifetime };
    if (source.level === undefined) delete copy.level;
  }
}

/** Recall prefers heroes, then the largest housing, then the earliest deployment. */
function recallUnits(ctx: NativeSpellContext, cast: NativeSpellCast, at: number, radius: number) {
  if (!ctx.recall) return;
  const { battle } = ctx;
  const candidates = battle.units
    .filter(
      (u) =>
        liveAttacker(u, at) &&
        (deployable(u) || (battle.nativeSplitRecall && isSplitHog(u.kind))) &&
        !isTotem(u) &&
        !u.native?.siege &&
        !u.native?.cloneUntil &&
        distance2D(u.x - cast.x, u.y - cast.y) <= radius + 1e-9,
    )
    .sort(
      (a, b) =>
        Number(!!b.hero) - Number(!!a.hero) ||
        housing(b) - housing(a) ||
        (a.spawnedAt ?? 0) - (b.spawnedAt ?? 0) ||
        a.id - b.id,
    );
  for (const u of candidates) {
    const hero =
      battle.nativeRecallPetCapacity && u.hero
        ? battle.nativeHeroes?.find(({ unitId }) => unitId === u.id)
        : undefined;
    const pet = hero?.petId == null ? undefined : battle.units.find(({ id }) => id === hero.petId);
    // The attached Jelly returns for free, and an independent Raven stays on the field.
    const carriesPet =
      pet &&
      liveAttacker(pet, at) &&
      !(battle.nativeIndependentRavenRecall && pet.kind === 'greedyraven') &&
      pet.native?.jellyAttachedRange === undefined;
    const space = housing(u) + (carriesPet ? 20 : 0);
    if (space > (cast.budget ?? 0)) continue;
    cast.budget! -= space;
    ctx.recall(u, at);
  }
}

function reviveHero(
  ctx: NativeSpellContext,
  row: NativeRow,
  x: number,
  y: number,
  cast: NativeSpellCast,
  at: number,
) {
  const targetId = cast.reviveTargetId;
  const reach = tiles(row, 'TargetingRadius');
  const fallen = ctx.battle.units
    .filter(
      (u) =>
        revivableHero(ctx.battle, u) &&
        (targetId === undefined || u.id === targetId) &&
        distance2D(u.x - x, u.y - y) <= reach + 1e-9,
    )
    .sort((a, b) => distance2D(a.x - x, a.y - y) - distance2D(b.x - x, b.y - y) || a.id - b.id)[0];
  if (!fallen) return;
  fallen.hp = (fallen.maxHp * num(row, 'ResurrectHitpointPercentage')) / 100;
  fallen.spent = false;
  delete fallen.defeatedAt;
  fallen.target = null;
  fallen.path = [];
  fallen.pathAt = 0;
  if (ctx.battle.nativeRevengeDeck && fallen.native) delete fallen.native.revengeHits;
  const activationId = reviveHeroAuras(ctx.battle, fallen, at);
  resetHeroRegeneration(ctx.battle, fallen, at);
  if (ctx.battle.nativeSpellArt?.includes('Revive'))
    cast.revivePresentation = { targetId: fallen.id, x: fallen.x, y: fallen.y, at };
  ctx.effect({
    type: 'spawn',
    x: fallen.x,
    y: fallen.y,
    ...(activationId ? { abilityCastId: activationId } : {}),
  });
}

/** Skeleton/Bat spells: a first group at the first hit, the remainder evenly over the spawn time. */
function stepSpellSummons(ctx: NativeSpellContext, cast: NativeSpellCast, row: NativeRow) {
  const names = text(row, 'SummonTroop').split(';');
  if (names.length > 1) {
    cast.summonGroups ??= names.map(() => 0);
    names.forEach((name, i) => {
      const groupRow: Record<string, string> = { ...row, SummonTroop: name };
      for (const key of [
        'UnitsToSpawn',
        'SpawnUpgradeLevel',
        'SpawnDuration',
        'SpawnFirstGroupSize',
      ])
        groupRow[key] = text(row, key).split(';')[i] ?? text(row, key).split(';')[0];
      const group = { ...cast, released: cast.summonGroups![i] };
      stepSpellSummons(ctx, group, groupRow);
      cast.summonGroups![i] = group.released ?? 0;
    });
    cast.released = cast.summonGroups.reduce((sum, n) => sum + n, 0);
    return;
  }
  const troop = text(row, 'SummonTroop');
  const count = num(row, 'UnitsToSpawn');
  if (!troop || !count || !ctx.spawn || cast.hits === 0) return;
  const kind = unitKindForName(troop) as UnitKind | undefined;
  if (!kind) return;
  const first = Math.min(count, num(row, 'SpawnFirstGroupSize') || count);
  const duration = seconds(row, 'SpawnDuration');
  const radius = tiles(row, 'Radius') + tiles(row, 'RandomRadius');
  while ((cast.released ?? 0) < count) {
    const index = cast.released ?? 0;
    const due =
      index < first || count === first || duration <= 0
        ? cast.firstHit
        : cast.firstHit + ((index - first + 1) * duration) / (count - first);
    if (due > ctx.battle.elapsed + 1e-9) break;
    const p = randomPoint(cast, 5000 + index, radius);
    ctx.spawn(kind, num(row, 'SpawnUpgradeLevel', 1) || 1, p.x, p.y, due);
    cast.released = index + 1;
  }
}
const pendingSummons = (cast: NativeSpellCast, row: NativeRow) =>
  !!text(row, 'SummonTroop') &&
  (cast.released ?? 0) <
    text(row, 'UnitsToSpawn')
      .split(';')
      .reduce((sum, n) => sum + Number(n || 0), 0);

/** Harmful effects of a defensive spell (Spell Tower, Town Hall weapons) on attackers. */
function harmAttackers(
  ctx: NativeSpellContext,
  cast: NativeSpellCast,
  row: NativeRow,
  at: number,
  x: number,
  y: number,
  inRange: (distance: number) => boolean,
) {
  const battle = ctx.battle;
  const damage = num(row, 'Damage');
  const heroScale = num(row, 'HeroDamageMultiplier', 100) / 100;
  const freeze = seconds(row, 'FreezeTimeMS');
  const freezePercent = num(row, 'FreezePercent') / 100;
  const poison = num(row, 'PoisonDPS');
  const quake = num(row, 'TroopDamagePermil') / 1000;
  const interval = seconds(row, 'TimeBetweenHitsMS') || 0.4;
  const townHallPoison =
    battle.nativeTownHallHeroPoison && (cast.name === 'TH14 Poison' || cast.name === 'TH15 Poison');
  const groundOnly =
    text(row, 'TargetInfoString').includes('TYPE_GROUND') &&
    !text(row, 'TargetInfoString').includes('AIR');
  for (const u of battle.units) {
    if (!liveAttacker(u, at) || u.native?.burrowed) continue;
    if (u.native?.siege && flag(row, 'ImmunitySiegeMachines')) continue;
    const flying = !!TROOPS[u.kind].flying;
    if (poison > 0 && flying && !flag(row, 'PoisonAffectAir')) continue;
    if (groundOnly && flying) continue;
    if (!inRange(distance2D(u.x - x, u.y - y))) continue;
    const scale = u.hero ? heroScale : 1;
    if (damage > 0) hurtUnit(battle, u, damage * scale, at);
    if (quake > 0) {
      // Repeated Spell Tower quakes on one unit deal 1/(2n-1) of the damage (official wiki).
      const e = unitEffects(u);
      const seen = (e.quakeCasts ??= []);
      if (!seen.includes(cast.id)) seen.push(cast.id);
      const n = seen.indexOf(cast.id) + 1;
      hurtUnit(battle, u, (u.maxHp * quake) / (2 * n - 1), at);
    }
    if (poison > 0) {
      const e = unitEffects(u);
      const since = e.poison && e.poison.until + 6 >= at ? e.poison.since : at;
      // Overlapping clouds never stack: the unit takes poison for the time since its last tick.
      const last = e.poison?.tickAt;
      const exposure = last !== undefined && last > at - interval ? at - last : interval;
      e.poison = {
        until: battle.nativeAttackerPoisonClock
          ? Math.max(e.poison?.until ?? 0, at + Math.max(seconds(row, 'BoostTimeMS'), interval))
          : at + Math.max(seconds(row, 'BoostTimeMS'), interval),
        speed: Math.min(
          e.poison && e.poison.until > at ? e.poison.speed : 0,
          u.hero && townHallPoison
            ? num(row, 'SpeedBoost2') / 100
            : poisonMoveBoost(battle, row, !!u.hero),
        ),
        attackSpeed: Math.min(
          e.poison && e.poison.until > at ? e.poison.attackSpeed : 0,
          num(row, 'AttackSpeedBoost') / 100,
        ),
        dps: Math.max(poison, e.poison && e.poison.until > at ? e.poison.dps : 0),
        since,
        // Cast-order catch-up can visit an older pulse after a later cloud's pulse.
        // Keep the paid-through time monotonic so that time cannot be charged twice.
        tickAt: battle.nativeAttackerPoisonClock ? Math.max(at, last ?? at) : at,
      };
      const ramp = flag(row, 'PoisonIncreaseSlowly') ? Math.min(1, (at - since + interval) / 5) : 1;
      if (exposure > 0) hurtUnit(battle, u, poison * exposure * ramp * scale, at);
    }
    if (freeze > 0) {
      const e = unitEffects(u);
      if (freezePercent > 0)
        e.chill = { until: Math.max(e.chill?.until ?? 0, at + freeze), percent: freezePercent };
      else e.frozenUntil = Math.max(e.frozenUntil ?? 0, at + freeze);
    }
  }
}

/** Friendly effects of a defensive spell on buildings (Spell Tower Rage, Invisibility). */
function supportDefense(
  battle: Battle,
  cast: NativeSpellCast,
  row: NativeRow,
  at: number,
  x: number,
  y: number,
  radius: number,
) {
  const boost = num(row, 'BuildingDamageBoostPercent') / 100;
  const invisible = seconds(row, 'InvisibilityTime');
  // Guardians take full strength; version 93 also covers present combat defenders.
  const unitBoost = num(row, 'DamageBoostPercent') / 100;
  if (unitBoost > 0)
    for (const d of battle.defenders ?? [])
      if (d.hp > 0 && distance2D(d.x - x, d.y - y) <= radius + 1e-9) {
        if (battle.nativeRageRules) {
          if (d.kind === 'repairer' || d.spawnedAt > at + 1e-9 || defenderSpellImmune(row, d))
            continue;
          const modifiers = rageModifiers(
            row,
            d.kind === 'hero',
            isGarrisonDefender(d) && garrisonStats(d.kind, d.level).preferredTarget,
          );
          d.boost = mergeBoost(
            d.boost,
            `spell:${cast.id}`,
            { until: at + seconds(row, 'BoostTimeMS'), ...modifiers },
            at,
          );
        } else if (d.kind === 'guardian')
          d.boost = {
            until: Math.max(d.boost?.until ?? 0, at + seconds(row, 'BoostTimeMS')),
            damage: unitBoost,
            speed: num(row, 'SpeedBoost') / SPELL_SPEED_SCALE,
          };
      }
  if (!boost && !invisible) return;
  if (battle.nativeInvisibilityTargets && invisible > 0 && !flag(row, 'Overgrowth'))
    for (const d of battle.defenders ?? [])
      if (
        d.hp > 0 &&
        d.spawnedAt <= at + 1e-9 &&
        !defenderSpellImmune(row, d) &&
        distance2D(d.x - x, d.y - y) <= radius + 1e-9
      )
        d.invisibleUntil = Math.max(d.invisibleUntil ?? 0, at + invisible);
  for (const b of battle.buildings) {
    if (
      b.hp <= 0 ||
      b.kind === 'wall' ||
      isTrap(b.kind) ||
      footprintDistance(x, y, b) > radius + 1e-9
    )
      continue;
    const e = buildingEffects(battle, b);
    if (boost)
      e.boost = battle.nativeRageRules
        ? mergeBoost(
            e.boost,
            `spell:${cast.id}`,
            { until: at + seconds(row, 'BoostTimeMS'), damage: boost },
            at,
          )
        : {
            until: Math.max(e.boost?.until ?? 0, at + seconds(row, 'BoostTimeMS')),
            damage: boost,
          };
    if (invisible) e.invisibleUntil = Math.max(e.invisibleUntil ?? 0, at + invisible);
  }
}

export const spellEndTime = (cast: NativeSpellCast) =>
  cast.firstHit + Math.max(0, cast.total - 1) * cast.interval;
/** Walls inside an active Jump Spell are passable for every ground attacker. */
export function jumpWalls(battle: Battle) {
  const walls = new Set<number>();
  for (const cast of battle.nativeSpells ?? []) {
    const row = spellRow(cast.name, cast.level);
    const linger = seconds(row, 'JumpBoostMS');
    if (!linger || cast.side !== 'attack' || cast.firstHit > battle.elapsed + 1e-9) continue;
    if (spellEndTime(cast) + linger < battle.elapsed - 1e-9) continue;
    const radius = tiles(row, 'Radius');
    for (const b of battle.buildings)
      if (
        b.kind === 'wall' &&
        b.hp > 0 &&
        distance2D(b.x + 0.5 - cast.x, b.y + 0.5 - cast.y) <= radius + 1e-9
      )
        walls.add(b.id);
  }
  return walls;
}

/** A cast that will still damage buildings or release attackers. */
export function nativeSpellCanStillFight(cast: NativeSpellCast) {
  if (cast.ended || cast.side !== 'attack' || cast.follow !== undefined) return false;
  const row = spellRow(cast.name, cast.level);
  return (
    (cast.hits < cast.total &&
      (num(row, 'Damage') > 0 ||
        num(row, 'BuildingDamagePermil') > 0 ||
        num(row, 'PoisonDPS') > 0)) ||
    pendingSummons(cast, row) ||
    (!!text(row, 'ChainSpell') && cast.hits === 0)
  );
}
