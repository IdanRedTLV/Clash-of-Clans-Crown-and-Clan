import { itemStats } from '../game/native-hero-data';
import { flag, nativeRow, num, seconds, text, tiles } from '../game/native-data';

/** Authored descriptions of the effects represented by the retained item/ability rows. */
export const EQUIPMENT_DESCRIPTIONS: Readonly<Record<string, string>> = {
  'barbarian-puppet':
    'Calls a group of temporarily strengthened Barbarians to fight beside the King.',
  'rage-vial': 'Temporarily increases the King’s attack damage and movement speed.',
  'earthquake-boots':
    'Creates several earthquake pulses around the King, damaging nearby targets and destroying walls.',
  vampstache: 'Restores some health each time the King lands an attack.',
  'giant-gauntlet':
    'Temporarily enlarges the King, gives his strikes splash damage and reduces damage taken.',
  'spiky-ball': 'Launches a bouncing ball that damages a series of buildings.',
  'snake-bracelet': 'Summons snakes as the King takes damage, up to the activation limit.',
  'stick-horse':
    'For a limited time after deployment, the King can cross walls and move and attack faster.',
  'archer-puppet': 'Summons Archers with brief concealment to support the Queen.',
  'invisibility-vial': 'Temporarily conceals the Queen and increases damage per shot.',
  'piercing-arrow':
    'Fires a piercing arrow along a path through buildings and defending units, with extra damage against Air Defenses.',
  'healer-puppet': 'Calls Healers to support the Queen and provides gradual health recovery.',
  'frozen-arrow': 'Slows targets struck by the Queen for a short time.',
  'magic-mirror': 'Creates temporary copies of the Queen and briefly conceals her.',
  'action-figure': 'Calls a Giant Giant and briefly conceals the Queen.',
  'monolith-arrow':
    'Adds damage based on the target’s maximum health; the bonus changes as more army housing is deployed.',
  'henchmen-puppet': 'Summons two flying Henchmen and briefly conceals the Prince.',
  'dark-orb': 'Launches a slow-moving projectile that damages and slows targets along its path.',
  'metal-pants': 'Temporarily protects the Prince by reducing damage he takes.',
  'noble-iron': 'The Prince’s first attacks have extra range and damage.',
  'dark-crown': 'Increases the Prince’s strength in stages as friendly army housing is lost.',
  'meteor-staff':
    'Periodically calls a meteor down on a defense, even at long range, dealing area damage.',
  'eternal-tome': 'Temporarily protects the Warden and nearby allies from damage.',
  'life-gem': 'Grants additional health to nearby eligible allies up to a fixed bonus per unit.',
  'rage-gem': 'Raises the damage of nearby eligible allies while deployed.',
  'healing-tome': 'Creates a traveling healing aura around the Warden for a limited time.',
  fireball: 'Launches a large area-damage projectile at a defense.',
  'lavaloon-puppet':
    'Summons flying Lavaloons that attack and release smaller units when destroyed.',
  'heroic-torch': 'Temporarily helps nearby allies move faster, cross walls, and take less damage.',
  'seeking-shield': 'Throws a shield that bounces between targets, prioritizing defenses.',
  'royal-gem': 'Restores health to the Champion when her ability activates.',
  'hog-rider-puppet': 'Summons Hog Riders and briefly conceals the Champion.',
  'haste-vial': 'Temporarily speeds up the Champion’s movement and attack interval.',
  'rocket-spear':
    'Empowers a limited number of the Champion’s next throws with extra damage and range.',
  'electro-boots':
    'Creates a persistent nearby electric damage aura and adds gradual health recovery.',
  'frost-charm': 'Sends separate freezing projectiles toward nearby defenses.',
  'fire-heart': 'Provides gradual health recovery and a burst of area damage when the Duke falls.',
  'flame-blower': 'Releases a cone of fire ahead of the Duke.',
  'stun-blaster': 'Releases a nearby blast that damages and temporarily stuns eligible targets.',
  electroattack: 'Adds lightning that chains from the Duke’s attacks to nearby targets.',
  'rocket-backpack':
    'Carries the Duke through a straight dash across the village, damaging targets in his path.',
  'draconic-counter':
    'Responds to incoming damage with a counterattack and health recovery, limited by a cooldown per attacker.',
};
const f = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 2 });
const percent = (v: number) => `${f(v)}%`;
const sec = (v: number) => `${f(v)}s`;
const tile = (v: number) => `${f(v)} ${v === 1 ? 'tile' : 'tiles'}`;
const bonus = (v: number) => `+${f(v)}`;
type Attribute = [string, string];
/** Player-facing attributes read directly from each item's linked ability and spell level. */
export function equipmentAttributes(slug: string, level: number): Attribute[] {
  const stats = itemStats(slug, level),
    rows = stats.abilities.map((a) => nativeRow('abilities', a.name, a.level));
  const a = rows[0],
    extra = rows[1];
  const value = (key: string) => num(a, key),
    duration = seconds(a, 'DeactivateAfterTime');
  const spellKey = ['AuraSpell', 'SelfSpell', 'CastSpell'].find((k) => text(a, k));
  const spell = spellKey
    ? nativeRow('spells', text(a, spellKey), num(a, `${spellKey}Level`, 1))
    : undefined;
  const sp = (key: string) => num(spell, key),
    radius = tile(tiles(spell, 'Radius'));
  const base: Attribute[] = [
    ['Hitpoint increase', stats.hp ? bonus(stats.hp) : '—'],
    ['Damage per second', stats.dps ? bonus(stats.dps) : '—'],
    ['Hitpoint recovery', stats.heal ? f(stats.heal) : '—'],
    ['Attack speed', stats.attackSpeed ? `+${percent(stats.attackSpeed * 100)}` : '—'],
  ];
  const summon = (name: string): Attribute[] => [
    [`${name} summoned`, f(value('TroopCount'))],
    [
      `Summoned ${name === 'Barbarians' ? 'Barbarian' : name === 'Archers' ? 'Archer' : name === 'Healers' ? 'Healer' : name === 'Hog Riders' ? 'Hog Rider' : name === 'Henchmen' ? 'Henchman' : name === 'Lavaloons' ? 'Lavaloon' : name} level`,
      flag(a, 'CopySpawnnedTroopLevelFromAvatar')
        ? `Matches your ${name === 'Barbarians' ? 'Barbarian' : 'Archer'} level`
        : f(num(a, 'TroopLevel', 1)),
    ],
  ];
  let effect: Attribute[] = [];
  switch (slug) {
    case 'barbarian-puppet':
      effect = summon('Barbarians');
      break;
    case 'archer-puppet':
      effect = summon('Archers');
      break;
    case 'rage-vial':
      effect = [
        ['Damage boost', `+${percent(value('BoostDamagePercentage'))}`],
        ['Movement speed boost', `+${f(tiles(a, 'SpeedBoost'))} tiles/s`],
        ['Duration', sec(duration)],
      ];
      break;
    case 'earthquake-boots':
      effect = [
        ['Building damage per pulse', percent(sp('BuildingDamagePermil') / 10)],
        ['Ground troop damage per pulse', percent(sp('TroopDamagePermil') / 10)],
        ['Radius', radius],
        ['Pulses', f(sp('NumberOfHits'))],
        ['Pulse interval', sec(seconds(spell, 'TimeBetweenHitsMS'))],
      ];
      break;
    case 'vampstache':
      effect = [['Healing per hit', f(-value('SelfDamagePerHit'))]];
      break;
    case 'giant-gauntlet':
      effect = [
        ['Damage reduction', percent(value('ShieldProtectionPercent'))],
        ['Splash radius', tile(tiles(a, 'DamageRadius'))],
        ['Duration', sec(duration)],
        ['Regeneration per pulse', f(num(extra, 'Regeneration'))],
      ];
      break;
    case 'spiky-ball':
      effect = [
        ['Damage per target', f(value('Damage'))],
        ['Targets', f(value('ProjectileBounces') + 1)],
      ];
      break;
    case 'snake-bracelet':
      effect = [
        ['Damage taken per activation', f(value('ActiveAfterTakingDamage'))],
        ['Maximum activations', f(value('MaxActivations'))],
        ['Snake level', f(sp('SpawnUpgradeLevel'))],
      ];
      break;
    case 'stick-horse':
      effect = [
        ['Duration', sec(duration)],
        ['Movement speed boost', `+${f(tiles(a, 'SpeedBoost'))} tiles/s`],
        ['Attack interval while active', sec(seconds(a, 'AttackSpeed'))],
      ];
      break;
    case 'invisibility-vial':
      effect = [
        ['Invisibility duration', sec(duration)],
        ['Extra damage per shot', bonus(value('ExtraDamageFlat'))],
      ];
      break;
    case 'piercing-arrow':
      effect = [
        ['Arrow damage', f(value('Damage'))],
        [
          'Damage to Air Defenses',
          f(value('Damage') * (1 + value('ExtraDamagePercentageAgainstTarget') / 100)),
        ],
        ['Piercing radius', tile(tiles(a, 'PenetratingRadius'))],
      ];
      break;
    case 'healer-puppet':
      effect = [...summon('Healers'), ['Regeneration per pulse', f(num(extra, 'Regeneration'))]];
      break;
    case 'frozen-arrow':
      effect = [
        ['Target slowdown', percent(value('FrostOnHitPercent'))],
        ['Slow duration', sec(seconds(a, 'FrostOnHitTime'))],
      ];
      break;
    case 'magic-mirror':
      effect = [
        ['Queen copies', f(value('TroopCount'))],
        ['Invisibility duration', sec(duration)],
      ];
      break;
    case 'action-figure':
      effect = [
        ['Giant Giants summoned', f(value('TroopCount'))],
        ['Summoned Giant Giant level', f(value('TroopLevel'))],
        ['Invisibility duration', sec(duration)],
        ['Regeneration per pulse', f(num(extra, 'Regeneration'))],
      ];
      break;
    case 'monolith-arrow':
      effect = [
        ['Target health damage · initial', percent(value('DamagePermilHp') / 10)],
        ['Target health damage · middle', percent(num(rows[1], 'DamagePermilHp') / 10)],
        ['Target health damage · final', percent(num(rows[2], 'DamagePermilHp') / 10)],
        ['First threshold (housing deployed)', f(value('DeactivateAfterHousingSpaceDeployed') - 1)],
        [
          'Second threshold (housing deployed)',
          f(num(rows[1], 'DeactivateAfterHousingSpaceDeployed') - 1),
        ],
        ['Damage reduction', percent(value('ShieldProtectionPercent'))],
      ];
      break;
    case 'henchmen-puppet':
      effect = [...summon('Henchmen'), ['Invisibility duration', sec(duration)]];
      break;
    case 'dark-orb':
      effect = [
        ['Damage', f(value('Damage'))],
        ['Slowdown', percent(value('FrostOnHitPercent'))],
        ['Slow duration', sec(seconds(a, 'FrostOnHitTime'))],
        ['Path radius', tile(tiles(a, 'PenetratingRadius'))],
      ];
      break;
    case 'metal-pants':
      effect = [
        ['Damage reduction', percent(value('ShieldProtectionPercent'))],
        ['Duration', sec(duration)],
      ];
      break;
    case 'noble-iron':
      effect = [
        ['Empowered shots', f(value('DeactivateAfterNumberOfHits'))],
        ['Extra damage per shot', bonus(value('ExtraDamageFlat'))],
        ['Attack range', tile(tiles(a, 'AttackRange'))],
      ];
      break;
    case 'dark-crown':
      effect = rows
        .filter((r) => num(r, 'ActiveAfterFriendlyHousingSpaceDied'))
        .sort(
          (x, y) =>
            num(x, 'ActiveAfterFriendlyHousingSpaceDied') -
            num(y, 'ActiveAfterFriendlyHousingSpaceDied'),
        )
        .map((r) => [
          `${f(num(r, 'ActiveAfterFriendlyHousingSpaceDied'))} housing lost`,
          `+${percent(num(r, 'PercentHealthIncrease'))} HP · +${percent(num(r, 'BoostDamagePercentage'))} damage`,
        ]);
      break;
    case 'meteor-staff':
      effect = [
        ['Meteor damage', f(sp('Damage'))],
        ['Radius', radius],
        ['Interval', sec(seconds(a, 'ActivationCooldown'))],
      ];
      break;
    case 'eternal-tome':
      effect = [
        ['Protection time', sec(duration + seconds(spell, 'ShieldTime'))],
        ['Damage reduction', percent(sp('ShieldProtectionPercent'))],
        ['Aura radius', radius],
      ];
      break;
    case 'life-gem':
      effect = [
        ['Health bonus', percent(sp('ExtraHealthPermil') / 10)],
        ['Maximum bonus HP', f(sp('ExtraHealthMax'))],
        ['Aura radius', radius],
      ];
      break;
    case 'rage-gem':
      effect = [
        ['Allied damage boost', percent(sp('DamageBoostPercent'))],
        ['Aura radius', radius],
      ];
      break;
    case 'healing-tome':
      effect = [
        [
          'Healing per second',
          f(Math.abs(sp('Damage')) / Math.max(0.001, seconds(spell, 'TimeBetweenHitsMS'))),
        ],
        ['Aura radius', radius],
        ['Duration', sec(duration)],
      ];
      break;
    case 'fireball':
      effect = [
        ['Fireball damage', f(value('Damage'))],
        ['Splash radius', tile(tiles(a, 'DamageRadius'))],
      ];
      break;
    case 'lavaloon-puppet':
      effect = summon('Lavaloons');
      break;
    case 'heroic-torch':
      effect = [
        ['Activation time', sec(duration)],
        ['Movement bonus', percent(value('InfoScreenAttribute1'))],
        ['Damage reduction', percent(sp('ShieldProtectionPercent'))],
        ['Aura radius', radius],
      ];
      break;
    case 'seeking-shield':
      effect = [
        ['Damage per target', f(value('Damage'))],
        ['Targets', f(value('ProjectileBounces') + 1)],
      ];
      break;
    case 'royal-gem':
      effect = [['Ability healing', f(value('HealOnActivation'))]];
      break;
    case 'hog-rider-puppet':
      effect = [...summon('Hog Riders'), ['Invisibility duration', sec(duration)]];
      break;
    case 'haste-vial':
      effect = [
        ['Duration', sec(duration)],
        ['Movement speed boost', `+${f(tiles(a, 'SpeedBoost'))} tiles/s`],
        ['Attack interval while active', sec(seconds(a, 'AttackSpeed'))],
      ];
      break;
    case 'rocket-spear':
      effect = [
        ['Empowered throws', f(value('DeactivateAfterNumberOfHits'))],
        ['Extra damage per throw', bonus(value('ExtraDamageFlat'))],
        ['Attack range', tile(tiles(a, 'AttackRange'))],
        ['Splash radius', tile(tiles(a, 'DamageRadius'))],
      ];
      break;
    case 'electro-boots':
      effect = [
        ['Damage per pulse', f(sp('Damage'))],
        ['Pulse interval', sec(seconds(spell, 'TimeBetweenHitsMS'))],
        ['Aura radius', radius],
        ['Regeneration per pulse', f(num(extra, 'Regeneration'))],
      ];
      break;
    case 'frost-charm':
      effect = [
        ['Projectiles', f(value('ProjectileOnActivationCount'))],
        ['Damage per projectile', f(value('Damage'))],
        ['Freeze duration', sec(seconds(a, 'FrostOnHitTime'))],
      ];
      break;
    case 'fire-heart':
      effect = [
        ['Death explosion damage', f(sp('Damage'))],
        ['Radius', radius],
        ['Regeneration per pulse', f(num(extra, 'Regeneration'))],
      ];
      break;
    case 'flame-blower':
      effect = [
        ['Flame damage', f(sp('Damage'))],
        ['Range', radius],
        ['Cone angle', `${f(sp('ConeAngle'))}°`],
      ];
      break;
    case 'stun-blaster':
      effect = [
        ['Blast damage', f(sp('Damage'))],
        ['Radius', radius],
        ['Stun duration', sec(seconds(spell, 'StunTimeMS'))],
      ];
      break;
    case 'electroattack':
      effect = [
        ['Lightning damage', f(value('Damage'))],
        ['Additional chain targets', f(value('ChainAttackDepth') - 1)],
        ['Chain reach', tile(tiles(a, 'ChainAttackDistance'))],
        ['Damage reduction per jump', percent(value('ChainAttackDamageReductionPercent'))],
      ];
      break;
    case 'rocket-backpack':
      effect = [
        ['Damage along path', f(value('ActAsPenetratingDamage'))],
        ['Path radius', tile(tiles(a, 'ActAsPenetratingRadius'))],
        ['Dash speed', `${f(tiles(a, 'Speed'))} tiles/s`],
      ];
      break;
    case 'draconic-counter':
      effect = [
        ['Counterattack damage', f(value('ReflectedDamage'))],
        ['Healing per counter', f(value('HealOnReflect'))],
        ['Cooldown per attacker', sec(seconds(a, 'ReflectCooldownMS'))],
      ];
      break;
  }
  return [...base, ...effect];
}
