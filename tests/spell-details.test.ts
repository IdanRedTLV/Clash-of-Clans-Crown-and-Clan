import { describe, expect, it } from 'vitest';
import { GameModel, makeBuilding } from '../src/game/model';
import { SPELL_KEYS, SPELLS } from '../src/game/data';
import { emptySpells } from '../src/game/army';
import { maxSpellLevelFor, SPELL_SOURCE } from '../src/game/spell-progression';
import { nativeRow } from '../src/game/native-data';
import { rageModifiers } from '../src/game/native-rage';
import { spellCombatGuide } from '../src/ui/spell-combat-guide';
import { spellDetailAvailability, spellDetailDescription } from '../src/ui/spell-details';

describe('spell details', () => {
  it.each(SPELL_KEYS)('reports the real preparation gate and room for %s', (kind) => {
    const model = new GameModel();
    model.state.spells = emptySpells();
    model.state.buildings = [makeBuilding(1, 'townhall', 20, 20, 18)];
    const locked = spellDetailAvailability(model, kind);
    expect(locked.state).toBe('locked');
    expect(locked.detail).toBe(model.spellTrainingIssue(kind)?.message);
    for (const [i, factory] of (['spellfactory', 'darkspellfactory'] as const).entries())
      model.state.buildings.push(makeBuilding(i + 2, factory, 12, 12, model.maxLevel(factory)));
    const ready = spellDetailAvailability(model, kind);
    expect(ready).toMatchObject({ state: 'ready', room: model.spellRoom(kind), prepared: 0 });
    model.state.spells.lightning = model.spellCapacity;
    expect(spellDetailAvailability(model, kind).state).toBe('full');
    expect(spellDetailDescription(kind, SPELLS[kind].description).length).toBeGreaterThan(20);
  });

  it('uses the full Haste speed for favorite-target units in current rules, but preserves older replay text', () => {
    for (let level = 1; level <= maxSpellLevelFor('haste'); level++) {
      const row = nativeRow('spells', SPELL_SOURCE.haste, level);
      const value = (full: boolean) =>
        new Map(spellCombatGuide('haste', level, { fullHaste: full })!.facts).get(
          'Movement increase with favorite target',
        );
      const ordinary = rageModifiers(row, false, false).speed;
      const legacy = rageModifiers(row, false, true).speed;
      expect(value(true)).toBe(
        `+${ordinary.toLocaleString('en-US', { maximumFractionDigits: 2 })} tiles/s`,
      );
      expect(value(false)).toBe(
        `+${legacy.toLocaleString('en-US', { maximumFractionDigits: 2 })} tiles/s`,
      );
      expect(spellCombatGuide('haste', level)?.tactic).toContain('full movement boost');
    }
  });

  it('does not describe Ice Block as freezing buildings for current rules', () => {
    const current = spellCombatGuide('iceblock', 1)!;
    const old = spellCombatGuide('iceblock', 1, { iceBlockBuildingImmunity: false })!;
    expect(new Map(current.facts).get('Enemy buildings')).toBe('Unaffected');
    expect(current.tactic).toContain('Enemy buildings stay active');
    expect(new Map(old.facts).has('Enemy buildings')).toBe(false);
    expect(old.tactic).toContain('Nearby enemy buildings also freeze');
  });
});
