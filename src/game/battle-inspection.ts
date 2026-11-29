import { BUILDINGS, isDefense, isTrap } from './data';
import { buildingRange } from './building-range';
import { goblinWeaponFor } from './late-goblin-buildings-stats';
import { NPC_BUILDINGS } from './npc-buildings';
import { lateBuildingHidden } from './late-campaign';
import { buildingHidden } from './native-status';
import { nativeDefense } from './native-defenses';
import type { Building, GameModel } from './model';

/** The same visible target, range and label for a battlefield tap, keyboard inspection and HUD. */
export function battleDefenseInspection(model: GameModel, building?: Building) {
  const battle = model.battle;
  if (
    !battle ||
    !building ||
    building.hp <= 0 ||
    isTrap(building.kind) ||
    !model.visibleBuilding(building) ||
    lateBuildingHidden(battle, building) ||
    buildingHidden(battle, building)
  )
    return null;
  const range = buildingRange(building);
  if (
    range === undefined ||
    !(isDefense(building.kind) || building.kind === 'builder' || goblinWeaponFor(building))
  )
    return null;
  const definition = BUILDINGS[building.kind];
  const name = building.npc ? NPC_BUILDINGS[building.npc].name : definition.name;
  const geared = building.geared && nativeDefense(battle, building);
  const mode = geared
    ? building.kind === 'archertower'
      ? 'Fast Attack'
      : 'Burst mode'
    : building.kind === 'xbow'
      ? building.xbowMode === 'both'
        ? 'Ground & air'
        : 'Ground only'
      : building.kind === 'inferno'
        ? building.infernoMode === 'multi'
          ? 'Multi-target'
          : 'Single-target'
        : '';
  const minimum = definition.minRange ?? 0;
  const rangeLabel = `${minimum ? `${minimum}–` : ''}${range} tiles`;
  const detail = `${name} · Level ${building.level}${mode ? ` · ${mode}` : ''} · Range ${rangeLabel}`;
  const message = `${detail}${minimum ? ' · Orange ring = blind spot' : ''}${building.kind === 'xbow' ? ` · ${(battle.xbows?.[building.id]?.ammunition ?? 1500).toLocaleString()} bolts` : ''}`;
  return { id: building.id, name, level: building.level, range, minimum, mode, detail, message };
}
