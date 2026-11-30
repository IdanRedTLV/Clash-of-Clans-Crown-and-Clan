import type { Save } from '../game/model';

function villageSummary(state: Save) {
  const raids = state.raidLog ?? [];
  return {
    townhall: state.buildings.find(b => b.kind === 'townhall')?.level ?? 1,
    buildings: state.buildings.length,
    gold: state.gold,
    elixir: state.elixir,
    dark: state.dark ?? 0,
    gems: state.gems,
    trophies: state.trophies,
    xp: state.xp,
    layouts: state.layouts?.filter(l => l.slots.length).length ?? 0,
    presets: state.armyPresets?.filter(Boolean).length ?? 0,
    raids: raids.length,
    recordings: raids.filter(r => !!r.replay).length,
  };
}
const rows = [
  ['townhall','Town Hall'], ['buildings','Buildings & traps'], ['gold','Gold'], ['elixir','Elixir'], ['dark','Dark Elixir'], ['gems','Gems'], ['trophies','Trophies'], ['xp','Experience'], ['layouts','Saved layouts'], ['presets','Quick armies'], ['raids','Raid summaries'], ['recordings','Stored recordings'],
] as const;

export function backupReviewView(current: Save, backup: Save) {
  const from = villageSummary(current), to = villageSummary(backup);
  return {
    from, to,
    rows: rows.map(([key,label])=>({key,label,current:from[key],backup:to[key],changed:from[key]!==to[key]})),
    earlier: backup.lastTick < current.lastTick,
    lastPlayed: backup.lastTick,
    moved: backup.mapUpgrade?.moved ?? 0,
  };
}
