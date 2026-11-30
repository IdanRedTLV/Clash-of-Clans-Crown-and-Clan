import { BUILDING_LIST_KEY, MAP_CURSOR_KEY } from '../game/data';
import { BATTLE_SECONDS, PREP_SECONDS, type GameModel } from '../game/model';
import { PRACTICE_TOWN_HALL } from '../game/practice-mode';

export const GUIDE_TOPICS = [
  { key:'village', label:'Village' },
  { key:'battle', label:'Battle modes' },
  { key:'controls', label:'Controls' },
  { key:'progress', label:'Save & review' },
] as const;
export const GUIDE_VILLAGE = [
  { title:'Build and upgrade', detail:'Open Shop, choose an available building, then confirm its placement on a clear tile. Select buildings for upgrades, information and collection. Builders and resources limit development.' },
  { title:'Collect and grow', detail:'Use Collect for resources waiting in your collectors. Each collector keeps producing until its own capacity is full. Upgrade your Town Hall, then check Town Hall progression for new buildings, troop unlocks and level caps.' },
  { title:'Arrange your base', detail:'Open Edit village to move buildings or wall rows. Undo and Redo work on layout changes. Save one of three arrangements or copy a shared layout link into a slot.' },
  { title:'Prepare your army', detail:'Open Army to add unlocked troops and spells instantly, without a training cost, within housing capacity. Save or equip Quick armies. Use the Laboratory for permanent research.' },
] as const;

export function guideBattleModes(model: GameModel) {
  const timed = `${PREP_SECONDS}s scouting · ${BATTLE_SECONDS / 60} min battle`;
  const ready = model.armyReady ? 'Prepared army ready' : 'Prepare an army first';
  return [
    { key:'campaign', title:'Campaign', badge:'No time limit', detail:'Raid villages with your own army. Stars unlock later villages. Loot is finite and does not refill; excess over your storage capacity is lost. Trophies do not change.', state:ready },
    { key:'guided', title:'Guided Practice', badge:'No time limit', detail:`Lessons begin at Town Hall ${PRACTICE_TOWN_HALL}; each has its own Town Hall requirement and supplied army. Follow deployment steps or skip the guide. Loot and stars follow Campaign rules; your home army stays intact.`, state:model.townhallLevel < PRACTICE_TOWN_HALL ? `Opens at Town Hall ${PRACTICE_TOWN_HALL}` : 'Lessons available by Town Hall' },
    { key:'home', title:'Practice your defense', badge:timed, detail:'Attack your own village to test defenses, traps and your army. No loot or trophies are awarded, and your army and village are unchanged.', state:ready },
    { key:'ladder', title:'Ladder match', badge:timed, detail:'A local opponent chosen for your Town Hall and trophies. Win or lose trophies; no loot is awarded. This is not online multiplayer.', state:ready },
  ] as const;
}
export const GUIDE_TOUCH = [
  ['Drag the map','Pan the camera when not deploying troops or moving a building.'],
  ['Pinch / mouse wheel','Zoom the camera.'],
  ['Tap a building','Open its actions, information or placement controls.'],
  ['Select troop + tap','Deploy on grass outside the red boundary.'],
  ['Hold / hold and drag','Stream the selected troop or spread the deployment.'],
  ['Double-tap the same spot','Deploy up to five of the selected troop, if available.'],
  ['Select spell / hero','Tap the battlefield to cast or deploy. Use a deployed Hero’s ability control when ready.'],
] as const;
export const GUIDE_KEYS = [
  ['Esc','Close a window or cancel a preview.'],
  [MAP_CURSOR_KEY.toUpperCase(),'Toggle the map cursor; move with arrows or WASD, act with Enter or Space.'],
  [BUILDING_LIST_KEY.toUpperCase(),'Open Buildings list in the village.'],
  ['+ / −','Zoom in or out.'],
  ['R','Rotate a wall row preview or a selected defense when available.'],
  ['Ctrl / Cmd + Z','Undo; add Shift to redo in Edit.'],
  ['Troop / spell keys','Choose a card using the key shown on the battle tray. H selects an available Hero.'],
] as const;
