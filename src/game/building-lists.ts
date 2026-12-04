import type { Battle, Building } from './model';
import type { BuildingKind } from './data';
import type { NpcBuildingKind } from './npc-buildings';
import { isLateGoblinIdentity } from './late-goblin-buildings-stats';

/**
 * Building sub-lists that depend only on the layout (kinds never change during a battle), cached
 * by the battle's list identity and length so every caller in a tick shares one array. Sharing
 * matters beyond the allocation: the collision grids recognize a list they have already
 * verified by identity, so a fresh `filter` per search forced a full rescan of the snapshot.
 */
interface Entry {
  buildings: Building[];
  length: number;
  nonWall: Building[];
  byKind: Map<BuildingKind, Building[]>;
  byNpc: Map<NpcBuildingKind, Building[]>;
  lateGoblin: Building[];
  armedBuilderHuts: Building[];
}
const EMPTY: readonly Building[] = Object.freeze([]);
const entries = new WeakMap<Battle, Entry>();

function entryFor(battle: Battle): Entry {
  const buildings = battle.buildings;
  const known = entries.get(battle);
  if (known && known.buildings === buildings && known.length === buildings.length) return known;
  const nonWall: Building[] = [];
  const byKind = new Map<BuildingKind, Building[]>();
  const byNpc = new Map<NpcBuildingKind, Building[]>();
  const lateGoblin: Building[] = [];
  const armedBuilderHuts: Building[] = [];
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    if (b.kind !== 'wall') nonWall.push(b);
    let kindList = byKind.get(b.kind);
    if (!kindList) byKind.set(b.kind, (kindList = []));
    kindList.push(b);
    if (b.npc !== undefined) {
      let npcList = byNpc.get(b.npc);
      if (!npcList) byNpc.set(b.npc, (npcList = []));
      npcList.push(b);
      if (isLateGoblinIdentity(b.npc)) lateGoblin.push(b);
    } else if (b.kind === 'builder' && b.level > 1) {
      armedBuilderHuts.push(b);
    }
  }
  const entry: Entry = {
    buildings,
    length: buildings.length,
    nonWall,
    byKind,
    byNpc,
    lateGoblin,
    armedBuilderHuts,
  };
  entries.set(battle, entry);
  return entry;
}

/** Every building except walls, in layout order (standing or not). */
export function nonWallBuildings(battle: Battle): Building[] {
  return entryFor(battle).nonWall;
}

/** Layout-order family list, including fallen towers whose state still needs to be retired. */
export function buildingsOfKind(battle: Battle, kind: BuildingKind): readonly Building[] {
  return entryFor(battle).byKind.get(kind) ?? EMPTY;
}

/** Layout-order NPC building list by identity (e.g. `freeze-trap`, `ghost-trap`). */
export function buildingsOfNpc(battle: Battle, npc: NpcBuildingKind): readonly Building[] {
  return entryFor(battle).byNpc.get(npc) ?? EMPTY;
}

/** Layout-order late goblin campaign buildings (Communications Mast, Goblin Hall, etc.). */
export function lateGoblinBuildingsList(battle: Battle): readonly Building[] {
  return entryFor(battle).lateGoblin;
}

/** Layout-order campaign/home armed Builder's Huts (level > 1, non-NPC). */
export function armedBuilderHutsList(battle: Battle): readonly Building[] {
  return entryFor(battle).armedBuilderHuts;
}
