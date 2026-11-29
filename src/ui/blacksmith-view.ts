import { ORE_KEYS, ORES } from '../game/equipment';
import {
  itemLevelCap,
  itemMaxLevel,
  itemRow,
  itemRarity,
  itemUpgradeCost,
  itemUnlockBlacksmith,
  itemHero,
} from '../game/native-hero-data';
import { num } from '../game/native-data';
import { EPIC_ITEM_GEMS, type GameModel } from '../game/model';

export interface OreReview {
  slug: string;
  level: number;
  gems: number;
}
export function blacksmithView(model: GameModel, slug: string, purchase: OreReview | null = null) {
  const gear = model.gear,
    level = gear.levels[slug],
    owned = level !== undefined,
    rarity = itemRarity(slug),
    cap = itemLevelCap(slug, model.blacksmithLevel),
    max = itemMaxLevel(slug),
    hero = itemHero(slug);
  const unlocked = !!model.blacksmith,
    building = model.state.buildings.find((b) => b.kind === 'blacksmith');
  const cost = owned ? itemUpgradeCost(slug, level) : null;
  const nextGate = owned && cost ? num(itemRow(slug, level + 1), 'RequiredBlacksmithLevel', 1) : 0;
  const unlockLevel = !owned && rarity === 'COMMON' ? itemUnlockBlacksmith(slug) : 0;
  const slots = gear.loadouts[hero] ?? [],
    equippedSlot = slots.indexOf(slug);
  const ores = model.ores;
  const oreRows = (quote: ReturnType<typeof itemUpgradeCost>) =>
    ORE_KEYS.filter((k) => quote?.[k]).map((k) => {
      const required = quote![k],
        held = ores[k],
        used = Math.min(held, required),
        missing = Math.max(0, required - held);
      return { kind: k, required, held, used, missing, gems: missing * ORES[k].gems };
    });
  const rows = oreRows(cost);
  const gems = rows.reduce((a, r) => a + r.gems, 0),
    wallet = model.state.gems;
  const upgradeIssue = !owned
    ? 'Item is not owned.'
    : !cost
      ? 'Maximum item level.'
      : !unlocked
        ? 'Complete the Blacksmith to upgrade items.'
        : level >= cap
          ? `Requires Blacksmith level ${nextGate} to upgrade to level ${level + 1} (current cap ${cap}).`
          : model.battle
            ? 'Return to your village to upgrade equipment.'
            : null;
  const review = purchase?.slug === slug ? purchase : null;
  const reviewRows = review ? oreRows(itemUpgradeCost(slug, review.level)) : [];
  const reviewGems = reviewRows.reduce((sum, row) => sum + row.gems, 0);
  const reviewIssue = review
    ? review.level !== level
      ? 'The reviewed item level has changed. Cancel and review again.'
      : (upgradeIssue ??
        (reviewGems > review.gems
          ? 'The missing ore price increased. Cancel and review again.'
          : reviewGems > wallet
            ? 'Not enough gems. Earn more by clearing obstacles and completing achievements.'
            : null))
    : null;
  const epicIssue = !unlocked
    ? 'Complete the Blacksmith to acquire Epic equipment.'
    : model.battle
      ? 'Return to your village to acquire equipment.'
      : wallet < EPIC_ITEM_GEMS
        ? `Need ${EPIC_ITEM_GEMS - wallet} more gems.`
        : null;
  const state = !owned
    ? rarity === 'EPIC'
      ? 'epic'
      : 'locked'
    : !cost
      ? 'maximum'
      : !unlocked
        ? 'preview'
        : level >= cap
          ? 'capped'
          : gems
            ? 'short'
            : 'ready';
  return {
    slug,
    hero,
    level,
    owned,
    rarity,
    cap,
    max,
    unlockLevel,
    nextGate,
    slots,
    equippedSlot,
    unlocked,
    building,
    cost,
    rows,
    gems,
    wallet,
    state,
    upgradeIssue,
    canUpgrade: !upgradeIssue,
    canEquip: owned && unlocked && !model.battle,
    canBuyEpic: !owned && rarity === 'EPIC' && !epicIssue,
    epicIssue,
    review,
    reviewRows,
    reviewGems,
    reviewIssue,
    canConfirm: !!review && !reviewIssue,
  };
}
