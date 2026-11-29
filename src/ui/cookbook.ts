import type { ArmyRecipe } from '../game/army-recipes';
import type { GameModel } from '../game/model';
import { TROOP_KEYS, SPELL_KEYS } from '../game/data';

export type CookbookFilter = 'all' | 'ready' | 'review' | 'blocked' | 'guide';
export const COOKBOOK_FILTERS: readonly [CookbookFilter, string][] = [
  ['all', 'All recipes'],
  ['ready', 'Ready to use'],
  ['review', 'Needs lineup review'],
  ['blocked', 'Cannot prepare'],
  ['guide', 'With video guide'],
];

/** Capacity/facility issues are different from the model's hero substitutions. */
export function cookbookRecipeView(model: GameModel, recipe: ArmyRecipe) {
  const issue = model.armyPreparationIssue(recipe.army, recipe.spells);
  const changes = model.presetHeroPlan(recipe).changes;
  const state = issue ? 'blocked' : changes.length ? 'review' : 'ready';
  const savedSlots = (model.state.armyPresets ?? []).flatMap((preset, slot) => {
    if (!preset || preset.name !== recipe.name.slice(0, 32)) return [];
    const countsMatch =
      TROOP_KEYS.every((k) => (preset.army[k] ?? 0) === (recipe.army[k] ?? 0)) &&
      SPELL_KEYS.every((k) => (preset.spells[k] ?? 0) === (recipe.spells[k] ?? 0));
    const heroes = preset.heroes ?? [];
    const lineupMatches =
      heroes.length === recipe.heroes.length &&
      heroes.every((hero, i) => {
        const source = recipe.heroes[i];
        return (
          hero.kind === source.kind &&
          hero.pet === source.pet &&
          hero.wardenMode === source.wardenMode &&
          hero.items.length === source.items.length &&
          hero.items.every((item, j) => item === source.items[j])
        );
      });
    return countsMatch && lineupMatches ? [slot] : [];
  });
  return { issue, changes, state, savedSlots };
}

export function cookbookMatches(
  filter: CookbookFilter,
  state: ReturnType<typeof cookbookRecipeView>['state'],
  guide: boolean,
) {
  return filter === 'all' || (filter === 'guide' ? guide : filter === state);
}
