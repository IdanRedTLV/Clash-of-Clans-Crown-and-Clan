import { describe, expect, it } from 'vitest';
import { GameModel, makeBuilding } from '../src/game/model';
import { ARMY_RECIPES } from '../src/game/army-recipes';
import { emptyArmy, emptySpells } from '../src/game/army';
import { cookbookRecipeView, cookbookMatches } from '../src/ui/cookbook';

describe('Cookbook presentation', () => {
  it.each(ARMY_RECIPES)(
    'keeps source preparation, hero notes and saved-slot identity for $id',
    (recipe) => {
      const m = new GameModel();
      m.state.buildings = [makeBuilding(1, 'townhall', 20, 20, recipe.townHall[0])];
      m.state.army = emptyArmy();
      m.state.spells = emptySpells();
      m.state.armyPresets = [null, null, null];
      const view = cookbookRecipeView(m, recipe);
      expect(view.issue).toBe(m.armyPreparationIssue(recipe.army, recipe.spells));
      expect(view.changes).toEqual(m.presetHeroPlan(recipe).changes);
      expect(view.state).toBe(view.issue ? 'blocked' : view.changes.length ? 'review' : 'ready');
      expect(view.savedSlots).toEqual([]);
      expect(m.saveArmyRecipe(recipe.id)).toBe(true);
      expect(cookbookRecipeView(m, recipe).savedSlots).toEqual([0]);
      m.state.armyPresets[0]!.army.swordsman++;
      expect(cookbookRecipeView(m, recipe).savedSlots).toEqual([]);
      expect(cookbookMatches('guide', view.state, !!recipe.guide)).toBe(!!recipe.guide);
      expect(cookbookMatches('all', view.state, false)).toBe(true);
    },
  );
  it('does not confuse a lineup review with a blocked army', () => {
    expect(cookbookMatches('ready', 'review', true)).toBe(false);
    expect(cookbookMatches('review', 'review', false)).toBe(true);
    expect(cookbookMatches('blocked', 'ready', true)).toBe(false);
  });
});
