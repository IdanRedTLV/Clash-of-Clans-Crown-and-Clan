import {
  BUILDINGS,
  MAX_TOWNHALL,
  maxCountFor,
  maxLevelFor,
  upgradeCost,
  upgradeSeconds,
  type BuildingKind,
  type TroopKind,
  type SpellKind,
} from '../game/data';
import { TROOP_UNLOCK, SPELL_UNLOCK, troopFacility, spellFactory } from '../game/army-unlocks';
import { TROOP_ORDER, SPELL_ORDER } from './army-roster';
import { superOriginal, superMinimum } from '../game/special-troops';
import {
  consumedByMerges,
  MERGED_KINDS,
  isMergedKind,
  mergeInputs,
  townHallMergeInputs,
} from '../game/native-merges';
import {
  HERO_KINDS,
  heroUnlockHall,
  heroUnlockTownHall,
  heroLevelCap,
  heroSlots,
  PET_KINDS,
  petUnlockHouse,
  petLevelCap,
  type HeroKind,
  type PetKind,
} from '../game/native-hero-data';
import { townHallActivation, townHallWeaponLevels } from '../game/native-defense-stats';
import { nativeRow, text } from '../game/native-data';
import type { GameModel } from '../game/model';
import { buildingJobDetail } from '../game/builder-menu';
import { heroLevelCap as kingLevelCap } from '../game/heroes';

export interface TierAllowance {
  count: number;
  level: number;
  baseCount: number;
}
export interface TierBuildingChange {
  kind: BuildingKind;
  before: TierAllowance;
  after: TierAllowance;
  merged: boolean;
  consumed: boolean;
}
export interface TierTroopUnlock {
  kind: TroopKind;
  facility: BuildingKind;
  level: number;
  original?: TroopKind;
  minimum?: number;
}
export interface TierSpellUnlock {
  kind: SpellKind;
  facility: BuildingKind;
  level: number;
}
export interface TierHeroChange {
  kind: HeroKind;
  before: number;
  after: number;
  hall: number;
}
export interface TierPetChange {
  kind: PetKind;
  before: number;
  after: number;
  house: number;
}
export interface TownHallTier {
  level: number;
  cost: number;
  seconds: number;
  buildings: TierBuildingChange[];
  troops: TierTroopUnlock[];
  spells: TierSpellUnlock[];
  heroes: TierHeroChange[];
  pets: TierPetChange[];
  slotsBefore: number;
  slotsAfter: number;
  weaponLevels: number;
  weaponChanged: boolean;
  guardians: boolean;
  requiredHero?: HeroKind;
  requiredMerges: { kind: (typeof MERGED_KINDS)[number]; count: number }[];
  consumed: ReturnType<typeof townHallMergeInputs>;
}
const buildingKinds = Object.keys(BUILDINGS) as BuildingKind[];
const mergeSensitive = [
  ...new Set([
    ...MERGED_KINDS.flatMap((kind) => mergeInputs(kind).map((input) => input.kind)),
    ...Array.from({ length: MAX_TOWNHALL }, (_, i) => townHallMergeInputs(i + 1))
      .flat()
      .map((input) => input.kind),
  ]),
];
/** Entry limits assume previous tiers' required merges have been completed. At the current tier,
 * additional mergers may reduce the village's live count further. Keep the original base count
 * separate, so count-only changes are not hidden by those reductions. */
const allowances = Array.from({ length: MAX_TOWNHALL + 1 }, (_, tier) => {
  const required =
    tier > 1
      ? MERGED_KINDS.flatMap((kind) =>
          Array.from({ length: maxCountFor(kind, tier - 1) }, () => ({ kind })),
        )
      : [];
  return Object.fromEntries(
    buildingKinds.map((kind) => {
      const baseCount = tier ? maxCountFor(kind, tier) : 0;
      const count = tier ? Math.max(0, baseCount - consumedByMerges(kind, required, tier)) : 0;
      return [kind, { baseCount, count, level: count ? maxLevelFor(kind, tier) : 0 }];
    }),
  ) as Record<BuildingKind, TierAllowance>;
});
export function entryAllowance(kind: BuildingKind, tier: number): TierAllowance {
  return allowances[Math.max(0, Math.min(MAX_TOWNHALL, tier))][kind];
}
const firstFacilityTier = (kind: BuildingKind, level: number) =>
  Array.from({ length: MAX_TOWNHALL }, (_, i) => i + 1).find(
    (t) => entryAllowance(kind, t).level >= level && level > 0,
  );
const heroCap = (kind: HeroKind, tier: number) =>
  tier
    ? kind === 'king'
      ? kingLevelCap(tier, entryAllowance('herohall', tier).level)
      : heroLevelCap(kind, tier, entryAllowance('herohall', tier).level)
    : 0;
const petCap = (kind: PetKind, tier: number) =>
  tier ? petLevelCap(kind, entryAllowance('pethouse', tier).level) : 0;
const heroSlotCount = (tier: number) => heroSlots(entryAllowance('herohall', tier).level);
const weaponName = (tier: number) =>
  tier ? text(nativeRow('buildings', 'Town Hall', tier), 'Weapon') : '';
/** Tier presentation reads the same gates used by construction, research and the army roster. */
export function townHallLadder(m: Pick<GameModel, 'superMinimumTownHall'>): TownHallTier[] {
  return Array.from({ length: MAX_TOWNHALL }, (_, i) => {
    const level = i + 1;
    const buildings = buildingKinds
      .filter((k) => k !== 'townhall')
      .map((kind) => ({
        kind,
        before: entryAllowance(kind, i),
        after: entryAllowance(kind, level),
        merged: isMergedKind(kind),
        consumed: townHallMergeInputs(level).some((v) => v.kind === kind),
      }))
      .filter(
        ({ before, after }) =>
          before.count !== after.count ||
          before.baseCount !== after.baseCount ||
          before.level !== after.level,
      );
    const troops = TROOP_ORDER.flatMap<TierTroopUnlock>((kind) => {
      const original = superOriginal(kind);
      const facility = troopFacility(original ?? kind),
        unlock = TROOP_UNLOCK[original ?? kind];
      const tier = original ? m.superMinimumTownHall(kind) : firstFacilityTier(facility, unlock);
      return tier === level
        ? [
            {
              kind,
              facility,
              level: unlock,
              ...(original ? { original, minimum: superMinimum(kind) } : {}),
            },
          ]
        : [];
    });
    const spells = SPELL_ORDER.flatMap<TierSpellUnlock>((kind) => {
      const facility = spellFactory(kind),
        unlock = SPELL_UNLOCK[kind];
      return firstFacilityTier(facility, unlock) === level
        ? [{ kind, facility, level: unlock }]
        : [];
    });
    const heroes = HERO_KINDS.map((kind) => ({
      kind,
      before: heroCap(kind, i),
      after: heroCap(kind, level),
      hall: heroUnlockHall(kind),
    })).filter((h) => h.after > h.before);
    const pets = PET_KINDS.map((kind) => ({
      kind,
      before: petCap(kind, i),
      after: petCap(kind, level),
      house: petUnlockHouse(kind),
    })).filter((p) => p.after > p.before);
    const requiredMerges = MERGED_KINDS.map((kind) => ({
      kind,
      count: i ? maxCountFor(kind, i) : 0,
    })).filter((v) => v.count > 0);
    return {
      level,
      cost: i ? upgradeCost('townhall', i) : 0,
      seconds: i ? upgradeSeconds('townhall', i) : 0,
      buildings,
      troops,
      spells,
      heroes,
      pets,
      slotsBefore: heroSlotCount(i),
      slotsAfter: heroSlotCount(level),
      weaponLevels: townHallWeaponLevels(level),
      weaponChanged: weaponName(i) !== weaponName(level),
      guardians:
        townHallActivation(level).guardians && (i === 0 || !townHallActivation(i).guardians),
      requiredHero: HERO_KINDS.find((kind) => heroUnlockTownHall(kind) === i),
      requiredMerges,
      consumed: townHallMergeInputs(level),
    };
  });
}
/** Actual village (not a hypothetical future tier) quote. The signature excludes the running
 * timer's elapsed value so passive clock updates do not replace the view's controls. */
export function townHallOverview(m: GameModel) {
  const hall = m.townhall,
    level = m.townhallLevel,
    next = level < MAX_TOWNHALL ? level + 1 : null;
  const cost = hall && next ? m.upgradeCost(hall) : 0,
    seconds = hall && next ? m.upgradeSeconds(hall) : 0;
  const free = Math.max(0, m.builders - m.busy),
    active = hall?.upgradeEnd ? buildingJobDetail(hall) : null;
  const issue = hall && next && !active ? m.upgradeIssue(hall) : null;
  const storage = !!next && !active && m.state.gold < cost && cost > m.resourceCap('gold');
  const blocker =
    storage && issue?.kind === 'resources'
      ? 'Gold storage cannot hold the required amount.'
      : (issue?.reason ?? null);
  const funding =
    next && !active && m.state.gold < cost && issue?.kind !== 'resources'
      ? storage
        ? 'Gold storage cannot hold the required amount.'
        : `Need ${Math.ceil(cost - m.state.gold).toLocaleString('en-US')} more Gold.`
      : null;
  const merge = hall && next && !active ? m.townHallMergeIssue(level) : null;
  const extra = mergeSensitive
    .map((kind) => ({ kind, count: m.maxCount(kind) }))
    .filter(({ kind, count }) => count !== entryAllowance(kind, level).count);
  return {
    level,
    next,
    cost,
    seconds,
    free,
    active,
    jobId: hall?.id,
    jobEnd: hall?.upgradeEnd,
    improving: hall?.improving,
    blocker,
    funding,
    merge: merge === blocker ? null : merge,
    extra,
  };
}
