import type { ArmyRecipe } from '../game/army-recipes';
import type { PresetHero } from '../game/army';
import type { GameModel } from '../game/model';
import { HERO_KINDS } from '../game/native-hero-data';
import { isSiege } from '../game/special-troops';
import { TROOP_ORDER, SPELL_ORDER } from './army-roster';
import { quickArmyCapacity } from './quick-armies';

/** The lineup that the existing recipe application would leave in this village. */
export function recipeHeroOutcome(
  model: GameModel,
  recipe: ArmyRecipe,
  plan = model.presetHeroPlan(recipe),
): PresetHero[] {
  const gear = model.gear;
  const loadouts = { ...gear.loadouts };
  const assigned = { ...model.petProgress.assigned };
  const chosen = plan.lineup.length ? plan.lineup.map((hero) => hero.kind) : [...model.heroLineup];
  // The live lineup fills any remaining Hero Hall slots with owned heroes in roster order.
  for (const kind of HERO_KINDS)
    if (model.heroProgress(kind) && !chosen.includes(kind)) chosen.push(kind);

  for (const hero of plan.lineup) {
    // Recipe application retains existing equipment when there is no applicable replacement.
    if (model.blacksmith && hero.items.length) loadouts[hero.kind] = [...hero.items];
    // Recipes do not clear unassigned pets. A chosen pet is moved from another hero if necessary.
    if (model.petHouse && hero.pet) {
      for (const kind of HERO_KINDS) if (assigned[kind] === hero.pet) delete assigned[kind];
      assigned[hero.kind] = hero.pet;
    }
  }
  const mode = plan.lineup.find((hero) => hero.kind === 'warden')?.wardenMode ?? model.wardenMode;
  return chosen.slice(0, model.heroSlotCount).map((kind) => ({
    kind,
    items: (loadouts[kind] ?? []).filter((item) => gear.levels[item] !== undefined),
    ...(assigned[kind] ? { pet: assigned[kind] } : {}),
    ...(kind === 'warden' ? { wardenMode: mode } : {}),
  }));
}

/** Non-mutating display of what the existing Use command will replace. */
export function recipeReviewView(model: GameModel, recipe: ArmyRecipe) {
  const current = model.currentArmyComposition('Current army');
  const plan = model.presetHeroPlan(recipe);
  const before = quickArmyCapacity(model, current.army, current.spells);
  const after = quickArmyCapacity(model, recipe.army, recipe.spells);
  const troops = TROOP_ORDER.filter((kind) => current.army[kind] || recipe.army[kind]).map(
    (kind) => ({
      kind,
      family: isSiege(kind) ? ('siege' as const) : ('troops' as const),
      before: current.army[kind] ?? 0,
      after: recipe.army[kind] ?? 0,
    }),
  );
  const spells = SPELL_ORDER.filter((kind) => current.spells[kind] || recipe.spells[kind]).map(
    (kind) => ({
      kind,
      family: 'spells' as const,
      before: current.spells[kind] ?? 0,
      after: recipe.spells[kind] ?? 0,
    }),
  );
  return {
    issue: model.armyPreparationIssue(recipe.army, recipe.spells),
    notes: plan.changes,
    capacities: after.map((value, i) => ({ ...value, before: before[i].amount })),
    units: [...troops, ...spells],
    currentHeroes: current.heroes ?? [],
    afterHeroes: recipeHeroOutcome(model, recipe, plan),
    queuedTroops: model.queuedSize,
    queuedSpells: model.queuedSpellHousing,
  };
}
