import { TROOPS, type TroopKind } from '../game/data';
import type { GameModel } from '../game/model';
import { isSiege, superOriginal } from '../game/special-troops';

/** Short authored descriptions of the roles and abilities supported by the simulation. */
const DESCRIPTIONS: Partial<Record<TroopKind, string>> = {
  babydragon:
    'An airborne splash attacker that grows stronger when separated from other flying allies.',
  miner: 'Burrows past walls to reach buildings, then emerges to attack on the ground.',
  electrodragon: 'A flying attacker whose lightning jumps between nearby targets.',
  yeti: 'A sturdy ground fighter that releases small Yetimites as it takes damage.',
  dragonrider: 'An airborne defense hunter with a delayed blast when destroyed.',
  electrotitan: 'A tough frontline fighter surrounded by a damaging electrical aura.',
  rootrider: 'A defense-seeking ground attacker that crosses walls and opens routes for allies.',
  thrower:
    'A long-range fighter who can strike both ground and air targets from behind a frontline.',
  meteorgolem:
    'A heavy ground fighter whose throws split it into smaller wall-jumping attackers that can merge again.',
  minion: 'A light airborne ranged fighter suited to clearing exposed buildings.',
  hogrider: 'A fast ground fighter that leaps walls and seeks defensive buildings.',
  valkyrie: 'A sweeping melee fighter who damages nearby buildings and ground defenders together.',
  golem: 'A durable defense-seeking tank that splits into smaller Golemites on defeat.',
  witch: 'A ranged fighter who continually summons Skeletons to support the army.',
  lavahound: 'A flying tank that seeks Air Defenses and bursts into Lava Pups when defeated.',
  bowler: 'Throws boulders that rebound into another group of ground targets.',
  icegolem: 'A slow frontline tank that slows targets and freezes nearby enemies on defeat.',
  headhunter: 'A wall-crossing specialist who hunts defending heroes and slows targets.',
  apprenticewarden: 'A ground support fighter who adds a temporary health buffer to nearby allies.',
  druid:
    'Supports allies with bouncing healing pulses before transforming into a defense-seeking Bear.',
  furnace: 'A stationary summoner that releases a limited stock of Firemites as its health drains.',
  ruinwitch:
    'Turns rubble from destroyed buildings into Ruin Knights, then disappears after using its summon stock.',
  wallwrecker:
    'A siege machine that pushes toward the Town Hall, clearing walls and delivering its cargo.',
  battleblimp:
    'A flying siege carrier that heads toward the Town Hall and releases its cargo when destroyed.',
  stoneslammer: 'A flying siege attacker that seeks defenses and damages nearby structures.',
  siegebarracks:
    'A stationary siege machine that deploys support troops before releasing its final cargo.',
  loglauncher:
    'A siege machine that sends rolling logs through lines of structures toward the Town Hall.',
  flameflinger:
    'A long-range siege machine that launches fiery projectiles and leaves persistent burn areas.',
  battledrill:
    'A burrowing siege machine that emerges near defenses, damaging walls and stunning enemies.',
  trooplauncher:
    'A stationary siege machine that sends reinforcement barrels to groups of friendly troops.',
  superbarbarian: 'A frontline fighter with a brief opening Rage.',
  superarcher: 'A ranged fighter whose arrows pierce multiple targets in a line.',
  supergiant: 'A defense-seeking tank with extra damage against walls.',
  sneakygoblin: 'A resource raider with temporary invisibility after deployment.',
  superwallbreaker: 'A wall-opening specialist whose bomb detonates on attack or defeat.',
  rocketballoon: 'A flying defense hunter with a burst of opening speed.',
  superwizard: 'A ranged attacker whose lightning branches through clustered targets.',
  superdragon: 'A flying attacker that releases a burst of flames against its target.',
  infernodragon: 'A flying beam attacker whose damage rises while it stays on the same target.',
  superminer: 'A burrowing fighter whose damage builds against a sustained target.',
  superyeti: 'A sturdy fighter that releases chain-lightning Electromites.',
  superminion: 'A flying ranged attacker that begins with a limited stock of extra-long shots.',
  superhogrider: 'A defense-seeking wall jumper that splits into a Hog and Rider when defeated.',
  supervalkyrie: 'A sweeping melee attacker who leaves a short-lived Rage field on defeat.',
  superwitch: 'A summoner supported by a large skeleton companion.',
  icehound: 'A flying tank that slows targets and leaves a freezing blast when defeated.',
  superbowler: 'A ranged ground fighter whose boulder reaches three groups of targets.',
};

export function troopDetailDescription(kind: TroopKind, fallback: string) {
  const original = superOriginal(kind);
  const description = DESCRIPTIONS[kind] ?? fallback;
  return original
    ? `${description} Requires an active Super Troop boost; levels follow ${TROOPS[original].name} research.`
    : description;
}

/** Status and capacity refer to the live village, never a temporary battle preview. */
export function troopDetailAvailability(model: GameModel, kind: TroopKind) {
  const issue = model.troopTrainingIssue(kind);
  const room = model.troopRoom(kind);
  const siege = isSiege(kind);
  const prepared = model.state.army[kind] ?? 0;
  const noCamp = !siege && model.capacity <= 0;
  const state = issue ? 'locked' : room ? 'ready' : 'full';
  const label = issue
    ? 'Training locked'
    : room
      ? 'Ready to train'
      : siege
        ? 'Siege reserve full'
        : noCamp
          ? 'No completed Army Camp'
          : 'Not enough housing';
  const detail =
    issue?.message ??
    (room
      ? `Room for ${room} more`
      : siege
        ? 'Remove a Siege Machine or upgrade the Workshop to make room.'
        : noCamp
          ? 'Build or finish an Army Camp to prepare troops.'
          : 'Remove troops or upgrade an Army Camp to make room.');
  const boostEnd = superOriginal(kind) ? (model.state.superBoosts?.[kind] ?? 0) : 0;
  return { state, label, detail, room, prepared, boostEnd: boostEnd > model.clock ? boostEnd : 0 };
}
