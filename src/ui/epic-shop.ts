import {
  HERO_KINDS,
  heroItems,
  itemRarity,
  itemStats,
  type HeroKind,
} from '../game/native-hero-data';
import { EPIC_ITEM_GEMS, type GameModel } from '../game/model';
import { blacksmithView } from './blacksmith-view';
import { equipmentAttributes, EQUIPMENT_DESCRIPTIONS } from './equipment-attributes';

export const epicItemsFor = (hero: HeroKind) =>
  heroItems(hero).filter((slug) => itemRarity(slug) === 'EPIC');

/** Only the recruited roster is offered; ownership and prices are independent of weekly deals. */
export function epicShopRoster(m: GameModel) {
  const gear = m.gear;
  return HERO_KINDS.filter((hero) => !!m.heroProgress(hero)).map((hero) => {
    const catalog = epicItemsFor(hero);
    return {
      hero,
      catalog,
      owned: catalog.filter((slug) => gear.levels[slug] !== undefined).length,
    };
  });
}

/** The same permanent Epic eligibility and ownership used in the Blacksmith detail. */
export function epicShopItemView(m: GameModel, slug: string) {
  const smith = blacksmithView(m, slug);
  const state = smith.owned
    ? 'owned'
    : !smith.unlocked
      ? smith.building?.constructing
        ? 'constructing'
        : 'forge'
      : m.battle
        ? 'battle'
        : smith.canBuyEpic
          ? 'ready'
          : 'gems';
  return {
    ...smith,
    state,
    price: EPIC_ITEM_GEMS,
    missingGems: Math.max(0, EPIC_ITEM_GEMS - smith.wallet),
    afterGems: smith.wallet - EPIC_ITEM_GEMS,
    inspectLevel: smith.level ?? 1,
    surplusCap: smith.owned && smith.unlocked && smith.level! > smith.cap,
  };
}

/** A compact preview, using the authored details and the actual linked ability row. */
export function epicShopPreview(slug: string, level: number) {
  const stats = itemStats(slug, level),
    attributes = equipmentAttributes(slug, level);
  const effect = attributes
    .slice(4)
    .filter(([, value]) => value !== '—')
    .slice(0, 2);
  const bonus = attributes.slice(0, 4).find(([, value]) => value !== '—');
  return {
    passive: stats.passive,
    description: EQUIPMENT_DESCRIPTIONS[slug] ?? 'See the linked equipment attributes in Details.',
    attributes: [...effect, ...(bonus ? [bonus] : [])],
  };
}
