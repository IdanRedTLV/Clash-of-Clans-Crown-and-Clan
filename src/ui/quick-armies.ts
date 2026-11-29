import { armySpace, spellSpace, type ArmyPreset } from '../game/army';
import type { Army, SpellBook, GameModel } from '../game/model';
import { TROOP_KEYS, SPELL_KEYS } from '../game/data';
import { isSiege } from '../game/special-troops';
import { capacityPresentation } from './hud-state';

/** A saved composition uses the current village's capacities, not the village it came from. */
export function quickArmyCapacity(model: GameModel, army: Army, spells: SpellBook) {
  const siege = TROOP_KEYS.filter(isSiege).reduce((count, kind) => count + (army[kind] ?? 0), 0);
  return [
    {
      kind: 'troops',
      label: 'Troop spaces',
      ...capacityPresentation(armySpace(army), model.capacity),
    },
    {
      kind: 'spells',
      label: 'Spell spaces',
      ...capacityPresentation(spellSpace(spells), model.spellCapacity),
    },
    { kind: 'siege', label: 'Siege reserve', ...capacityPresentation(siege, model.siegeCapacity) },
  ] as const;
}

export function quickArmySlot(model: GameModel, slot: number) {
  const preset = model.state.armyPresets?.[slot] ?? null;
  const issue = preset ? model.armyPreparationIssue(preset.army, preset.spells) : null;
  const matches =
    !!preset &&
    TROOP_KEYS.every((kind) => (preset.army[kind] ?? 0) === (model.state.army[kind] ?? 0)) &&
    SPELL_KEYS.every((kind) => (preset.spells[kind] ?? 0) === (model.state.spells[kind] ?? 0));
  const state = !preset ? 'empty' : issue ? 'blocked' : matches ? 'matching' : 'ready';
  const label =
    state === 'empty'
      ? 'Empty slot'
      : state === 'blocked'
        ? 'Cannot use army'
        : state === 'matching'
          ? 'Matches prepared troops and spells'
          : 'Ready to use';
  return {
    preset,
    issue,
    matches,
    state,
    label,
    share: !!model.armyShareCode(slot),
    undo: model.canUndoSlot('preset', slot),
  };
}

export function quickArmyNameNote(slot: number, preset: ArmyPreset | null, value: string) {
  const saved = preset?.name ?? `Army ${slot + 1}`;
  if (value !== saved) return 'Name draft · Save the current army to apply.';
  return preset
    ? 'Save current army replaces this slot. Undo save can restore the previous army.'
    : 'Name this slot, then save your prepared army.';
}
