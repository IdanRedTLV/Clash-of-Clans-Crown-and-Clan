import { describe, expect, it } from 'vitest';
import { GameModel, makeBuilding } from '../src/game/model';
import { ARMY_RECIPES, type ArmyRecipe } from '../src/game/army-recipes';
import { emptyArmy, emptySpells } from '../src/game/army';
import { TROOP_KEYS, maxTroopLevel, type BuildingKind } from '../src/game/data';
import { superOriginal } from '../src/game/special-troops';
import { recipeReviewView } from '../src/ui/recipe-review';

function village(recipe: ArmyRecipe, profile: 'missing' | 'mixed' | 'equipped') {
  const model = new GameModel();
  model.state.buildings = [makeBuilding(1, 'townhall', 20, 20, recipe.townHall[0])];
  let id = 10;
  for (const kind of [
    'camp',
    'barracks',
    'darkbarracks',
    'spellfactory',
    'darkspellfactory',
    'workshop',
    'laboratory',
    'herohall',
    'blacksmith',
    'pethouse',
  ] as BuildingKind[]) {
    const level = model.maxLevel(kind);
    if (level)
      for (let i = 0; i < (kind === 'camp' ? model.maxCount(kind) : 1); i++)
        model.state.buildings.push(makeBuilding(id++, kind, 10, 10, level));
  }
  model.state.army = { ...emptyArmy(), swordsman: 12, archer: 5 };
  model.state.spells = { ...emptySpells(), lightning: 1 };
  model.state.queue = [{ kind: 'giant', end: model.clock + 10000 }];
  model.state.spellQueue = [{ kind: 'heal', end: model.clock + 10000 }];
  model.state.troopLevels = Object.fromEntries(
    TROOP_KEYS.map((k) => [k, maxTroopLevel(k)]),
  ) as NonNullable<typeof model.state.troopLevels>;
  model.state.superBoosts = {};
  for (const kind of TROOP_KEYS)
    if (recipe.army[kind] && superOriginal(kind))
      model.state.superBoosts[kind] = model.clock + 86400000;
  model.state.king = undefined;
  model.state.heroes = {};
  model.state.heroLineup = [];
  model.state.pets = { levels: {}, assigned: {} };
  if (profile !== 'missing') {
    model.state.king = { level: 1 };
    model.state.gear = structuredClone(model.gear);
    for (const hero of recipe.heroes) {
      if (hero.kind !== 'king') model.state.heroes[hero.kind] = { level: 1 };
      if (profile === 'equipped') {
        for (const item of hero.items) model.state.gear.levels[item] = 1;
        if (hero.pet) model.state.pets.levels[hero.pet] = 1;
      }
    }
    if (profile === 'mixed') model.state.king.upgradeEnd = model.clock + 10000;
    // An already assigned pet must remain unless the recipe moves it.
    if (model.petHouse) {
      model.state.pets.levels.lassi = 1;
      model.state.pets.assigned.king = 'lassi';
    }
  }
  return model;
}
describe('recipe review projection', () => {
  it.each(ARMY_RECIPES)(
    'shows the actual before/after lineup and replacement for $id',
    (recipe) => {
      for (const profile of ['missing', 'mixed', 'equipped'] as const) {
        const model = village(recipe, profile);
        const before = model.currentArmyComposition('Current army');
        const review = recipeReviewView(model, recipe);
        expect(model.currentArmyComposition('Current army')).toEqual(before);
        expect(review.notes).toEqual(model.presetHeroPlan(recipe).changes);
        expect(review.currentHeroes).toEqual(before.heroes ?? []);
        expect(review.queuedTroops).toBe(model.queuedSize);
        expect(review.queuedSpells).toBe(model.queuedSpellHousing);
        expect(review.units.every((unit) => unit.before !== 0 || unit.after !== 0)).toBe(true);
        const result = model.useArmyRecipe(recipe.id);
        expect(result).toBe(!review.issue);
        if (result) {
          expect(model.state.army).toEqual(recipe.army);
          expect(model.state.spells).toEqual(recipe.spells);
          expect(model.currentArmyComposition('Current army').heroes ?? []).toEqual(
            review.afterHeroes,
          );
          expect(model.state.queue).toEqual([]);
          expect(model.state.spellQueue).toEqual([]);
        } else expect(model.currentArmyComposition('Current army')).toEqual(before);
      }
    },
  );
});
