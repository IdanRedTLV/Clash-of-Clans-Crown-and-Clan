import type { Battle, Unit } from './model';

/** Actors that have entered the fight; invisibility and burrowing do not remove an ally. */
export function friendlyCombatant(unit: Unit, at: number) {
  if (unit.hp <= 0 || unit.ejected) return false;
  const n = unit.native;
  if (n && (n.recalled || n.phoenixWaiting || n.untargetable)) return false;
  const spawnedAt = unit.spawnedAt;
  return spawnedAt === undefined || spawnedAt <= at + 1e-9;
}

const unitIndexCache = new WeakMap<Battle, Map<number, number>>();
/** Fast O(1) unit lookup by id using cached array slots, falling back to scan on miss. */
export function findUnitById(battle: Battle, id: number | null | undefined): Unit | undefined {
  if (id == null) return undefined;
  const units = battle.units;
  let cache = unitIndexCache.get(battle);
  if (cache) {
    const idx = cache.get(id);
    if (idx !== undefined && idx < units.length && units[idx].id === id) return units[idx];
  } else {
    cache = new Map();
    unitIndexCache.set(battle, cache);
  }
  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    if (u.id === id) {
      cache.set(id, i);
      return u;
    }
  }
  return undefined;
}

/** Version 96 shares the native immunity/participation rules across healing paths. */
export const healingEligible = (battle: Battle, unit: Unit, at = battle.elapsed) =>
  !battle.nativeFriendlyEligibility || (friendlyCombatant(unit, at) && !unit.native?.noHealing);

/** Totems accept Healing Spell pulses, while Healers and Druids skip them. */
export const troopHealingEligible = (battle: Battle, unit: Unit, at = battle.elapsed) =>
  !(battle.nativeTotemTroopHealingImmunity && unit.kind === 'totem') &&
  healingEligible(battle, unit, at);
