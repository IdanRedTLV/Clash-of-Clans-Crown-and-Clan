import { buildingHidden } from './native-status';
import { distance2D } from './distance';
import { BUILDINGS, TROOPS, isTrap } from './data';
import type { Battle, Building, FX, Unit } from './model';
import { TESLA } from './tesla-stats';
import { lateBuildingHidden } from './late-campaign';
import { buildingsOfKind } from './building-lists';

/** Public client data: 600 hundredths of a tile; destruction threshold 50. */
export const TESLA_TRIGGER = TESLA.trigger;
export const TESLA_REVEAL_PERCENT = 50;

export function concealedTesla(battle: Battle, building: Building) {
  return (
    building.kind === 'tesla' &&
    !building.constructing &&
    !building.upgradeEnd &&
    battle.revealedTeslas?.[building.id] === undefined
  );
}

export function targetableBuilding(battle: Battle, building: Building) {
  return (
    building.hp > 0 &&
    !isTrap(building.kind) &&
    !concealedTesla(battle, building) &&
    !lateBuildingHidden(battle, building) &&
    // Overgrowth roots a building and Spell Tower Invisibility covers one (version 51+).
    !buildingHidden(battle, building)
  );
}
/** Late campaign Invisibility only blocks targeting: a concealed defense still fires and area
 * effects still reach it; a buried Tesla does neither. Identical to `targetableBuilding`
 * whenever no late campaign state exists. */
export function presentBuilding(battle: Battle, building: Building) {
  return building.hp > 0 && !isTrap(building.kind) && !concealedTesla(battle, building);
}

export function revealTesla(battle: Battle, tower: Building, at: number, effect: (fx: FX) => void) {
  (battle.revealedTeslas ??= {})[tower.id] = at;
  const half = BUILDINGS.tesla.size / 2;
  effect({ type: 'tesla-reveal', sourceId: tower.id, x: tower.x + half, y: tower.y + half });
}

/** A Tesla stays up for the rest of this attack. Reveal invalidates offensive routes. */
export function revealTeslas(
  battle: Battle,
  effect: (fx: FX) => void,
  /**
   * Units that would divert onto a revealed tower (defense-preferring troops).
   * Only those, units standing on / routed through a revealed footprint, and
   * units targeting one repath: everyone else keeps target and path, so one
   * reveal no longer piles every ground unit onto the per-tick A* budget at
   * once. Absent keeps the historical reset-everything behavior.
   */
  diverts?: (u: Unit) => boolean,
) {
  const teslas = buildingsOfKind(battle, 'tesla');
  if (!teslas.length) return false;
  let changed = false;
  let revealed: Building[] | undefined;
  const half = BUILDINGS.tesla.size / 2;
  const forceReveal = battle.destruction > TESLA_REVEAL_PERCENT;
  const units = battle.units;
  for (let ti = 0; ti < teslas.length; ti++) {
    const tower = teslas[ti];
    if (tower.hp <= 0 || !concealedTesla(battle, tower)) continue;
    if (!forceReveal) {
      const x = tower.x + half,
        y = tower.y + half;
      let triggered = false;
      for (let i = 0; i < units.length; i++) {
        const u = units[i];
        if (u.hp <= 0) continue;
        const dx = u.x - x;
        if (dx > TESLA_TRIGGER || dx < -TESLA_TRIGGER) continue;
        const dy = u.y - y;
        if (dy > TESLA_TRIGGER || dy < -TESLA_TRIGGER) continue;
        if (distance2D(dx, dy) <= TESLA_TRIGGER) {
          triggered = true;
          break;
        }
      }
      if (!triggered) continue;
    }
    revealTesla(battle, tower, battle.elapsed, effect);
    (revealed ??= []).push(tower);
    changed = true;
  }
  if (changed && revealed)
    for (const unit of battle.units) {
      if (unit.hp <= 0 || TROOPS[unit.kind].healer) continue;
      const targeted =
        typeof unit.target === 'number' && revealed.some((t) => t.id === unit.target);
      const touches =
        !targeted &&
        revealed.some((t) => {
          const size = BUILDINGS[t.kind].size;
          const near = (x: number, y: number) =>
            x > t.x - 1 && x < t.x + size + 1 && y > t.y - 1 && y < t.y + size + 1;
          return near(unit.x, unit.y) || unit.path.some((p) => near(p.x, p.y));
        });
      const lockedTarget =
        (unit.native?.effects?.hasteTargetLockUntil ?? 0) > battle.elapsed + 1e-9
          ? battle.buildings.find(({ id }) => id === unit.target)
          : undefined;
      const keepTarget = lockedTarget && targetableBuilding(battle, lockedTarget);
      if (!targeted && !touches && (keepTarget || !(diverts?.(unit) ?? true))) continue;
      if (!keepTarget) unit.target = null;
      unit.path = [];
      unit.pathAt = 0;
      unit.attacking = false;
    }
  return changed;
}
