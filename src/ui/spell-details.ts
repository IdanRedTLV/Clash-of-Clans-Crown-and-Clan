import { SPELLS, type SpellKind } from '../game/data';
import type { GameModel } from '../game/model';

/** Authored descriptions of the implemented effects, not copied client text. */
const DESCRIPTIONS: Partial<Record<SpellKind, string>> = {
  lightning: 'Strikes eligible buildings and defending troops for damage and a brief stun.',
  freeze: 'Temporarily stops defenses and defending troops without dealing damage.',
  invisibility:
    'Hides eligible troops and buildings from targeting; splash damage and traps can still affect them.',
  clone: 'Creates temporary copies of eligible troops, limited by the spell’s copy housing.',
  recall:
    'Returns eligible deployed troops and heroes to the deployment bar for another placement.',
  earthquake:
    'Damages buildings based on their maximum health. Repeated casts weaken against buildings but grow stronger against walls.',
  haste: 'Boosts eligible troops’ movement speed without increasing damage or attack speed.',
  iceblock:
    'Freezes friendly troops in protective ice, greatly reducing damage while they cannot move or attack.',
};

export function spellDetailDescription(kind: SpellKind, fallback: string, currentRules = true) {
  return currentRules ? (DESCRIPTIONS[kind] ?? fallback) : fallback;
}

/** Availability uses the very same completed-factory and capacity checks as Brew. */
export function spellDetailAvailability(model: GameModel, kind: SpellKind) {
  const issue = model.spellTrainingIssue(kind);
  const room = model.spellRoom(kind);
  const prepared = model.state.spells[kind] ?? 0;
  const missing = Math.max(
    0,
    SPELLS[kind].space - (model.spellCapacity - model.spellHousing - model.queuedSpellHousing),
  );
  const state = issue ? 'locked' : room ? 'ready' : 'full';
  const label = issue ? 'Preparation locked' : room ? 'Ready to brew' : 'Not enough spell housing';
  const detail =
    issue?.message ??
    (room
      ? `Room for ${room} more`
      : `Need ${missing} more spell space${missing === 1 ? '' : 's'}. Remove spells or upgrade a Spell Factory.`);
  return { state, label, detail, room, prepared };
}
