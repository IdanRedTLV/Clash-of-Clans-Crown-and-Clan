import source from '../../reference/full-client/progression.json' with { type: 'json' };
import combat from '../../reference/full-client/combat.json' with { type: 'json' };
import type { BuildingDef } from './data';
/**
 * Families this game gained with the native roster. The Eagle Artillery, Scattershot, Spell
 * Tower, Monolith and Tornado Trap are not here: they already shipped as campaign families,
 * and their released definitions in data.ts carry the same source numbers.
 */
export const EXTRA_BUILDING_KINDS = [
  'darkbarracks',
  'darkspellfactory',
  'workshop',
  'pethouse',
  'multiarchertower',
  'ricochetcannon',
  'multigeartower',
  'firespitter',
  'revengetower',
  'superwizardtower',
  'gigabomb',
] as const;
export type ExtraBuildingKind = (typeof EXTRA_BUILDING_KINDS)[number];
/** Town Hall 11+ traps; their battle rules live in native-traps.ts (version 51+). */
export const EXTRA_TRAP_KINDS = ['gigabomb'] as const;
const TRAP_TEXT: Record<(typeof EXTRA_TRAP_KINDS)[number], string> = {
  gigabomb: 'A visible bomb that explodes once enough troops gather around it, flinging them away.',
};
const BUILDING_TEXT: Record<Exclude<ExtraBuildingKind, 'gigabomb'>, string> = {
  darkbarracks: 'Unlock Dark Elixir troops and add them to your army with no training wait.',
  darkspellfactory: 'Unlock dark spells and expand the spell housing available for battle.',
  workshop: 'Unlock siege machines and expand the reserve you can prepare before attacking.',
  pethouse: 'Unlock pets that accompany heroes into battle. Higher levels open more pet upgrades.',
  multiarchertower: 'Launches several arrows at once, spreading fire across nearby attackers.',
  ricochetcannon: 'Fires at ground units and ricochets rounds toward another nearby enemy.',
  multigeartower: 'Choose a long-range shot or rapid bursts at shorter range.',
  firespitter:
    'Fires bursts through a directional arc. Shots can strike more than one unit in their path.',
  revengetower:
    'Activates as buildings fall, becoming more dangerous as the attacker destroys the village.',
  superwizardtower: 'Strikes an attacker and chains magical damage through nearby enemies.',
};
export const EXTRA_BUILDINGS = Object.fromEntries(
  EXTRA_BUILDING_KINDS.map((kind) => {
    const family = source.buildings[kind],
      row = family.levels[0];
    if (kind === 'gigabomb') {
      const trap = combat.traps[family.name as 'Giga Bomb'][0] as Record<string, string>;
      return [
        kind,
        {
          name: family.name,
          description: TRAP_TEXT[kind],
          size: row.size,
          width: row.size * 54,
          hp: 1,
          cost: row.cost,
          resource: row.resource as BuildingDef['resource'],
          build: row.seconds,
          maxLevel: family.levels.length,
          category: 'Traps',
          singleArtwork: true,
          trap: {
            trigger: +trap.TriggerRadius / 100,
            radius: +trap.DamageRadius / 100,
            delay: +trap.ActionFrame / 24,
            damage: +(trap.Damage ?? 0),
            targets: 'both',
            minHousing: +trap.MinTriggerHousingLimit,
          },
        } satisfies BuildingDef,
      ];
    }
    const defense = [
      'multiarchertower',
      'ricochetcannon',
      'multigeartower',
      'firespitter',
      'revengetower',
      'superwizardtower',
    ].includes(kind);
    return [
      kind,
      {
        name: family.name,
        description: BUILDING_TEXT[kind],
        size: row.size,
        width: row.size * 60,
        hp: row.hp,
        cost: row.cost,
        resource: row.resource,
        build: row.seconds,
        maxLevel: family.levels.length,
        category: defense ? 'Defenses' : 'Army',
        singleArtwork: true,
        ...(defense
          ? {
              damage: row.damage || row.dps * (row.rate || 1),
              rate: row.rate || 1,
              range: row.range,
              minRange: row.minRange,
              splash: row.splash || undefined,
              targets: row.targets,
            }
          : {}),
      },
    ];
  }),
) as unknown as Record<ExtraBuildingKind, BuildingDef>;
