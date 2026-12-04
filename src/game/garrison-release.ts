import { buildingsOfKind, buildingsOfNpc } from './building-lists';
import { BUILDINGS, TROOPS } from './data';
import { nativeMiteJump } from './native-mite-jumps';
import { nativeUnitStats } from './native-units';
import type { Battle, Building } from './model';
import { spawnGarrisonDefender } from './garrison-combat';
import {
  createGarrisonReserve,
  releaseGarrisonTroop,
  type GarrisonReserve,
  type GarrisonTroop,
  type GarrisonTarget,
} from './garrison-reserve';

export interface GarrisonSetup {
  castleId: number;
  mode: 'guard' | 'sleep';
  troops: GarrisonTroop[];
}
export interface GarrisonState extends GarrisonReserve {
  nextSearch: number;
}
/** `seed` orders different troops of equal housing; replays derive it from the village. */
export const initializeGarrison = (setup: GarrisonSetup, seed = 0): GarrisonState => ({
  ...createGarrisonReserve(setup.castleId, setup.troops, setup.mode, seed),
  nextSearch: 0,
});
/**
 * Source bunkers (`Bunker=TRUE`): home Clan Castles, the campaign Goblin Castle (Clan Castle
 * archetype) and the 4×4 Foreboding Cave (Army Camp archetype, version 44 identity).
 */
export const isGarrisonBunker = (b: Pick<Building, 'kind' | 'npc'>) =>
  (b.kind === 'clancastle' && (b.npc === undefined || b.npc === 'goblin-castle')) ||
  (b.kind === 'camp' && b.npc === 'foreboding-cave');
const searchTime = (index: number) => (index * 384) / 1000;
const exits = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;
/**
 * The pinned older engine places each exit at the building middle plus
 * `(widthInTiles << 8) - 128` internal units: half the footprint less a quarter tile
 * (1.25 tiles for a 3×3 Castle, 1.75 for the 4×4 Foreboding Cave).
 */
export const garrisonExitOffset = (size: number) => size / 2 - 0.25;

export function stepGarrisonReleases(battle: Battle) {
  const garrisons = battle.garrisons;
  if (!garrisons || !garrisons.length) return;
  const elapsed = battle.elapsed;
  const cutoff = elapsed + 1e-9;
  // Nothing to do until some reserve's next search is due.
  let due = false;
  for (let i = 0; i < garrisons.length; i++) {
    if (searchTime(garrisons[i].nextSearch) <= cutoff) {
      due = true;
      break;
    }
  }
  if (!due) return;
  const bunkers = new Map<number, Building>();
  const castles = buildingsOfKind(battle, 'clancastle');
  for (let i = 0; i < castles.length; i++) {
    const b = castles[i];
    if (b.npc === undefined || b.npc === 'goblin-castle') bunkers.set(b.id, b);
  }
  const caves = buildingsOfNpc(battle, 'foreboding-cave');
  for (let i = 0; i < caves.length; i++) {
    const b = caves[i];
    if (b.kind === 'camp') bunkers.set(b.id, b);
  }
  // Check whether any due reserve can actually release before scanning battle.units.
  let canRelease = false;
  for (let i = 0; i < garrisons.length; i++) {
    const reserve = garrisons[i];
    if (searchTime(reserve.nextSearch) > cutoff) continue;
    const castle = bunkers.get(reserve.castleId);
    if (!castle || reserve.mode !== 'guard' || castle.hp <= 0) continue;
    for (let j = 0; j < reserve.troops.length; j++) {
      if (reserve.troops[j].count > 0) {
        canRelease = true;
        break;
      }
    }
    if (canRelease) break;
  }
  if (!canRelease) {
    // Still advance nextSearch on every due reserve with an existing bunker so battle state stays identical.
    for (let i = 0; i < garrisons.length; i++) {
      const reserve = garrisons[i];
      if (!bunkers.has(reserve.castleId)) continue;
      while (searchTime(reserve.nextSearch) <= cutoff) reserve.nextSearch++;
    }
    return;
  }
  // One snapshot per tick: defender spawns below never touch battle.units.
  // Boogers and source DoesNotOpenCC mite jumps fight defenders without pulling the reserve.
  const targets: GarrisonTarget[] = [];
  const checkNativeRelease = !!battle.nativeGarrisonReleaseEligibility;
  const totemImmune = !!battle.nativeTotemGarrisonImmunity;
  const spellSummonImmune = !!battle.nativeSpellSummonGarrisonImmunity;
  const electroMites = !!battle.nativeElectromites;
  const units = battle.units;
  for (let i = 0; i < units.length; i++) {
    const unit = units[i];
    if (unit.hp <= 0 || unit.ejected) continue;
    const kind = unit.kind;
    if (kind === 'booger' || kind === 'frostmite') continue;
    if (totemImmune && kind === 'totem') continue;
    if (
      spellSummonImmune &&
      (kind === 'spellbat' || kind === 'spellskeletonshielded' || kind === 'spellskeleton')
    )
      continue;
    if (electroMites && kind === 'electromite') continue;
    if (nativeMiteJump(battle, kind)) continue;
    if (checkNativeRelease && nativeUnitStats(kind, unit.level).doesNotOpenCC) continue;
    targets.push({
      id: unit.id,
      x: unit.x,
      y: unit.y,
      hp: unit.hp,
      flying: !!TROOPS[kind].flying,
      spawnedAt: unit.spawnedAt,
      ejected: unit.ejected,
    });
  }
  for (let i = 0; i < garrisons.length; i++) {
    const reserve = garrisons[i];
    const castle = bunkers.get(reserve.castleId);
    if (!castle) continue;
    const size = BUILDINGS[castle.kind].size;
    const centerX = castle.x + size / 2,
      centerY = castle.y + size / 2,
      offset = garrisonExitOffset(size);
    while (searchTime(reserve.nextSearch) <= cutoff) {
      const at = searchTime(reserve.nextSearch++);
      const troop = releaseGarrisonTroop(
        reserve,
        { id: castle.id, hp: castle.hp, centerX, centerY },
        targets,
        at,
      );
      if (!troop) continue;
      const [dx, dy] = exits[troop.ordinal % exits.length];
      spawnGarrisonDefender(
        battle,
        troop.kind,
        troop.level,
        castle.id,
        centerX + dx * offset,
        centerY + dy * offset,
        at,
      );
    }
  }
}
