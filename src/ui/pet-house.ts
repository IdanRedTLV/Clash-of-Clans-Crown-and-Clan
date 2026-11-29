import type { Building, GameModel } from '../game/model';
import {
  HERO_KINDS,
  PET_DISPLAY,
  petLevelCap,
  petMaxLevel,
  petRow,
  petUnlockHouse,
  petUpgradeQuote,
  type HeroKind,
  type PetKind,
} from '../game/native-hero-data';
import { petStatsFor } from '../game/native-heroes';
import { nativeRow, num, seconds, text } from '../game/native-data';
import { resourceGems } from '../game/gem-costs';

export const PET_DESCRIPTIONS: Record<PetKind, string> = {
  lassi: 'A ground companion that follows its hero closely and can leap across walls.',
  owl: 'A flying companion whose electric attack chains to another nearby target.',
  yak: 'A sturdy ground companion that deals extra damage to walls and enrages when its hero falls.',
  unicorn: 'A healer that follows its hero, restoring health rather than attacking enemies.',
  frosty: 'Chills targets on hit and periodically summons Frostmites to trouble defenses.',
  diggy: 'Burrows past walls and stuns a target when it emerges to attack.',
  lizard: 'Prefers opposing heroes and troops, poisoning them with ranged hits.',
  phoenix:
    'Starts as an egg, revives its hero once when they fall, then fights as a flying companion.',
  fox: 'Periodically conceals itself and its hero for a short time.',
  jelly: 'Temporarily directs its hero toward defenses while attached and untargetable.',
  sneezy:
    'Summons Boogers to assist its hero, then becomes a more aggressive attacker when the hero falls.',
  crow: 'A flying companion that prioritizes resource buildings and deals extra damage to them.',
};
const f = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 2 });
const sec = (v: number) => `${f(v)}s`;
const tile = (v: number) => `${f(v)} ${v === 1 ? 'tile' : 'tiles'}`;
const percent = (v: number) => `${f(v)}%`;
export type PetAttribute = [string, string];
export function petAttributes(kind: PetKind, level: number): PetAttribute[] {
  const stats = petStatsFor({ kind, level }),
    row = petRow(kind, level);
  const linked = (name: string) => {
    const a = stats.abilities.find((a) => a.name === name);
    return a ? nativeRow('abilities', a.name, a.level) : undefined;
  };
  const base: PetAttribute[] = [
    ['Hitpoints', f(stats.hp)],
    ...(stats.heal > 0
      ? ([
          ['Healing per second', f(stats.heal / Math.max(0.001, stats.rate))],
          ['Healing per pulse', f(stats.heal)],
        ] as PetAttribute[])
      : ([
          ['Damage per second', f(stats.dps)],
          ['Damage per hit', f(stats.damage)],
        ] as PetAttribute[])),
    ['Attack interval', sec(stats.rate)],
    ['Range', tile(stats.range)],
    ['Movement', `${f(stats.speed)} tiles/s`],
    ['Movement type', stats.flying ? 'Flying' : stats.underground ? 'Burrowing' : 'Ground'],
    [
      'Targets',
      stats.heal > 0
        ? 'Own hero'
        : stats.groundTargets && stats.airTargets
          ? 'Ground and air'
          : stats.groundTargets
            ? 'Ground only'
            : stats.airTargets
              ? 'Air only'
              : 'Support',
    ],
  ];
  switch (kind) {
    case 'lassi':
      base.push(['Wall crossing', stats.jumper ? 'Jumps over walls' : 'Ground movement']);
      break;
    case 'owl':
      base.push(
        ['Chain targets', f(stats.chainDepth)],
        ['Damage reduction per jump', percent(stats.chainReduction * 100)],
        ['Chain reach', tile(stats.chainDistance)],
      );
      break;
    case 'yak': {
      const rage = nativeRow(
        'spells',
        text(row, 'HeroDeathAbilitySpell'),
        num(row, 'HeroDeathAbilityLevel', 1),
      );
      base.push(
        ['Damage against walls', `${f(stats.damageMultiplier)}×`],
        ['Hero-loss rage duration', sec(seconds(rage, 'BoostTimeMS'))],
      );
      break;
    }
    case 'unicorn':
      base.push(['Wall crossing', stats.jumper ? 'Jumps over walls' : 'Ground movement']);
      break;
    case 'frosty':
      base.push(
        ['Hit slowdown', percent(stats.frostPercent * 100)],
        ['Slow duration', sec(stats.frostTime)],
        ['Frostmite summon interval', sec(stats.summonCooldown)],
        ['Frostmite limit', f(stats.summonLimit)],
      );
      break;
    case 'diggy':
      base.push([
        'Stun duration',
        sec(seconds(linked('DiggyStunOnSurface'), 'StunTargetOnActivateTime')),
      ]);
      break;
    case 'lizard': {
      const a = linked('LizardPetPoison'),
        spell = nativeRow(
          'spells',
          text(a, 'PoisonOnHitSpell'),
          num(a, 'PoisonOnHitSpellLevel', 1),
        );
      base.push(
        ['Poison duration', sec(seconds(a, 'PoisonOnHitDuration'))],
        ['Poison damage per second', f(num(spell, 'PoisonDPS'))],
        ['Attack speed reduction', percent(-num(spell, 'AttackSpeedBoost'))],
      );
      break;
    }
    case 'phoenix': {
      const egg = nativeRow('pets', 'Phoenix Egg', level),
        spell = nativeRow(
          'spells',
          text(egg, 'HeroDeathAbilitySpell'),
          num(egg, 'HeroDeathAbilityLevel', 1),
        );
      base.push(
        ['Hero revival protection', sec(seconds(spell, 'ImmortalTime'))],
        ['Hatches per attack', '1'],
      );
      break;
    }
    case 'fox': {
      const a = linked('PhaseFennecInvis');
      base.push(
        ['Invisibility duration', sec(seconds(a, 'DeactivateAfterTime'))],
        ['Invisibility cycle', sec(seconds(a, 'ActivationCooldown'))],
      );
      break;
    }
    case 'jelly':
      base.push([
        'Defense-targeting duration',
        sec(seconds(linked('AngryJellyAbility'), 'DeactivateAfterTime')),
      ]);
      break;
    case 'sneezy':
      base.push(
        ['Booger summon interval', sec(stats.summonCooldown)],
        ['Booger limit', f(stats.summonLimit)],
      );
      break;
    case 'crow':
      base.push(['Damage to resource buildings', `${f(stats.preferredMultiplier)}×`]);
      break;
  }
  return base;
}
export function petHouseState(model: GameModel) {
  const house = model.petHouse,
    building = model.state.buildings.find((b) => b.kind === 'pethouse');
  return {
    house,
    building,
    state: house
      ? 'ready'
      : building?.constructing
        ? 'building'
        : model.maxLevel('pethouse') === 0
          ? 'locked'
          : 'missing',
  };
}
export function petHouseView(model: GameModel, kind: PetKind) {
  const house = model.petHouse,
    pets = model.petProgress,
    level = pets.levels[kind],
    owned = level !== undefined,
    unlock = petUnlockHouse(kind),
    max = petMaxLevel(kind),
    cap = petLevelCap(kind, house?.level ?? 0),
    research = pets.research;
  const assigned = HERO_KINDS.find((h) => pets.assigned[h] === kind),
    hero = assigned ? model.heroProgress(assigned) : undefined,
    upgrading = research?.kind === kind;
  const deployment = upgrading
    ? 'researching'
    : !assigned
      ? 'unassigned'
      : !hero
        ? 'missing-hero'
        : hero.upgradeEnd
          ? 'hero-upgrading'
          : !model.heroLineup.includes(assigned)
            ? 'benched'
            : 'ready';
  const quote = owned ? petUpgradeQuote(kind, level) : null,
    nextGate = owned && quote ? num(petRow(kind, level + 1), 'LaboratoryLevel', 1) : 0;
  const balance = quote ? model.state[quote.resource] : 0,
    capacity = quote ? model.resourceCap(quote.resource) : 0,
    missing = quote ? Math.max(0, quote.cost - balance) : 0;
  const state = !owned
    ? house && house.level >= unlock
      ? 'joining'
      : 'locked'
    : upgrading
      ? 'working'
      : !quote || level >= max
        ? 'maximum'
        : level >= cap
          ? 'capped'
          : research
            ? 'busy'
            : missing
              ? quote.cost > capacity
                ? 'storage'
                : 'short'
              : 'ready';
  const finishCost = upgrading ? model.finishCost({ upgradeEnd: research.end } as Building) : 0;
  const canResearch = !!house && !model.battle && state === 'ready',
    canReview = !!house && !model.battle && state === 'short',
    canHammer =
      !!house &&
      !model.battle &&
      owned &&
      !upgrading &&
      level < cap &&
      !!model.magicItemCount('hammer-of-heroes');
  return {
    kind,
    level,
    owned,
    unlock,
    cap,
    max,
    quote,
    nextGate,
    balance,
    capacity,
    missing,
    state,
    assigned,
    deployment,
    upgrading,
    research,
    battleLevel: owned ? model.battlePetLevel(kind) : 0,
    canResearch,
    canReview,
    reviewGems: quote ? resourceGems(quote.resource, missing) : 0,
    canHammer,
    finishCost,
    canFinish: upgrading && !model.battle && model.state.gems >= finishCost,
    books: upgrading ? model.booksFor({ pet: true }) : [],
  };
}
/** The model moves a pet off one hero and replaces any prior pet of the recipient. */
export function petAssignmentView(model: GameModel, kind: PetKind, hero: HeroKind) {
  const pets = model.petProgress,
    current = pets.assigned[hero],
    previous = HERO_KINDS.find((h) => pets.assigned[h] === kind);
  return {
    hero,
    current,
    previous,
    selected: current === kind,
    canAssign:
      !!model.petHouse &&
      !model.battle &&
      !!model.heroProgress(hero) &&
      pets.levels[kind] !== undefined &&
      current !== kind,
    replaced: current && current !== kind ? PET_DISPLAY[current] : undefined,
  };
}
