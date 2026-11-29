import { describe, expect, it } from 'vitest';
import { GameModel, makeBuilding } from '../src/game/model';
import { emptyArmy, emptySpells } from '../src/game/army';
import { quickArmyCapacity, quickArmySlot, quickArmyNameNote } from '../src/ui/quick-armies';

function village() {
  const model = new GameModel();
  model.state.buildings = [makeBuilding(1, 'townhall', 20, 20, 18)];
  for (const [i, kind] of (
    ['camp', 'barracks', 'darkbarracks', 'spellfactory', 'darkspellfactory', 'workshop'] as const
  ).entries())
    model.state.buildings.push(makeBuilding(i + 2, kind, 10, 10, model.maxLevel(kind)));
  model.state.army = emptyArmy();
  model.state.spells = emptySpells();
  model.state.armyPresets = [null, null, null];
  return model;
}

describe('quick army presentation', () => {
  it('uses the distinct weighted troop, spell and siege capacities', () => {
    const m = village();
    const army = { ...emptyArmy(), swordsman: 2, giant: 1, wallwrecker: 2 };
    const spells = { ...emptySpells(), heal: 1, lightning: 1 };
    const values = quickArmyCapacity(m, army, spells);
    expect(values.map((v) => [v.kind, v.amount, v.limit])).toEqual([
      ['troops', 7, m.capacity],
      ['spells', 3, m.spellCapacity],
      ['siege', 2, m.siegeCapacity],
    ]);
    expect(quickArmyCapacity(m, { ...army, swordsman: 1000 }, spells)[0].state).toBe(
      'over-capacity',
    );
  });
  it('distinguishes all slot states without mutating a preset', () => {
    const m = village();
    for (const slot of [0, 1, 2])
      expect(quickArmySlot(m, slot)).toMatchObject({ state: 'empty', share: false, undo: false });
    m.state.army.swordsman = 4;
    m.saveArmyPreset(0, 'First');
    expect(quickArmySlot(m, 0)).toMatchObject({ state: 'matching', share: true, undo: false });
    m.state.army.swordsman = 5;
    expect(quickArmySlot(m, 0)).toMatchObject({ state: 'ready', share: true });
    m.saveArmyPreset(0, 'Replacement');
    expect(quickArmySlot(m, 0)).toMatchObject({ state: 'matching', undo: true });
    expect(m.undoSlot('preset', 0)).toBe(true);
    expect(m.state.armyPresets![0]!.name).toBe('First');
    m.state.armyPresets![0]!.army.swordsman = 1000;
    const blocked = quickArmySlot(m, 0);
    expect(blocked.state).toBe('blocked');
    expect(blocked.issue).toBe(
      m.armyPreparationIssue(blocked.preset!.army, blocked.preset!.spells),
    );
    expect(blocked.share).toBe(true);
    // An otherwise stored legacy composition may not be representable by the bounded share format.
    blocked.preset!.army.wallwrecker = 4;
    expect(quickArmySlot(m, 0).share).toBe(false);
  });
  it('labels unsaved name drafts and replacement rather than implying a rename action', () => {
    expect(quickArmyNameNote(0, null, 'Army 1')).toContain('Name this slot');
    expect(quickArmyNameNote(0, null, 'Draft')).toContain('Name draft');
    const preset = { name: 'Saved', army: emptyArmy(), spells: emptySpells() };
    expect(quickArmyNameNote(0, preset, 'Saved')).toContain('replaces this slot');
    expect(quickArmyNameNote(0, preset, 'Renamed')).toContain('Save the current army');
  });
});
