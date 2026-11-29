import type { GameModel } from '../game/model';
import { ORES } from '../game/equipment';
import {
  HERO_KINDS,
  HERO_SOURCE,
  heroDefaultItems,
  itemMaxLevel,
  itemName,
  type HeroKind,
} from '../game/native-hero-data';
import { MAGIC_ITEMS } from '../game/magic-items';
import {
  JOURNEY_TIERS,
  JOURNEY_ALL_OWNED_STARRY,
  JOURNEY_QUEST_MS,
  JOURNEY_TOWN_HALL,
  journeyMagicItem,
  nextJourneyEpic,
  questTarget,
  type JourneyReward,
} from '../game/heroes-journey';
const n = (v: number) => Math.floor(v).toLocaleString('en-US');
export function journeySnapshot(model: GameModel) {
  return {
    gear: model.gear,
    ores: model.ores,
    oreCapacity: model.oreCapacity,
    resources: {
      elixir: { held: model.state.elixir, cap: model.resourceCap('elixir') },
      dark: { held: model.state.dark, cap: model.resourceCap('dark') },
    },
    lineup: model.heroLineup,
  };
}
export function journeyQuestReadiness(
  model: GameModel,
  target: { hero: HeroKind; item?: string },
  snapshot = journeySnapshot(model),
) {
  const hero = model.heroProgress(target.hero),
    fallback = !!target.item && snapshot.gear.levels[target.item] === undefined;
  const effectiveItem = fallback ? heroDefaultItems(target.hero)[0] : target.item;
  const equipped =
    !effectiveItem ||
    (snapshot.gear.levels[effectiveItem] !== undefined &&
      (snapshot.gear.loadouts[target.hero] ?? []).includes(effectiveItem));
  const issue = !hero
    ? 'hero-missing'
    : hero.upgradeEnd
      ? 'hero-upgrading'
      : !snapshot.lineup.includes(target.hero)
        ? 'hero-benched'
        : !equipped
          ? 'equipment'
          : 'ready';
  const label =
    issue === 'hero-missing'
      ? `${HERO_SOURCE[target.hero]} has not joined your village.`
      : issue === 'hero-upgrading'
        ? `${HERO_SOURCE[target.hero]} is upgrading.`
        : issue === 'hero-benched'
          ? `${HERO_SOURCE[target.hero]} is not in your battle lineup.`
          : issue === 'equipment'
            ? `Equip ${itemName(effectiveItem!)} on ${HERO_SOURCE[target.hero]} first.`
            : `${HERO_SOURCE[target.hero]} is ready for deployment.`;
  return {
    hero: target.hero,
    item: target.item,
    effectiveItem,
    fallback,
    equipped,
    issue,
    label,
    ready: issue === 'ready',
  };
}
export function journeyRewardTitle(reward: JourneyReward, index: number) {
  if (reward.type === 'elixir' || reward.type === 'dark')
    return `${n(reward.amount)} ${reward.type === 'dark' ? 'Dark Elixir' : 'Elixir'}`;
  if (reward.type === 'ore') return `${n(reward.amount)} ${ORES[reward.ore].name}`;
  if (reward.type === 'item') return `${n(reward.count)}× ${reward.item}`;
  if (reward.type === 'equipment')
    return `${HERO_SOURCE[reward.hero]} Epic item · level ${reward.level}`;
  if (reward.type === 'skin') return `Majestic ${HERO_SOURCE[reward.hero]} skin`;
  const target = questTarget(index);
  return `Hero Quest · ${target?.item ? itemName(target.item) : target ? HERO_SOURCE[target.hero] : ''}`;
}
function fitNote(amount: number, held: number, capacity: number, name: string) {
  const kept = Math.min(amount, Math.max(0, Math.floor(capacity - held))),
    lost = amount - kept;
  return {
    kept,
    lost,
    note: lost
      ? `Storage: ${n(held)} / ${n(capacity)}. Receive ${n(kept)} ${name}; ${n(lost)} will not fit and will be lost.`
      : `Storage can hold all ${n(amount)} ${name}.`,
  };
}
/** Describe the exact immediate outcome if the reward is claimed in the current village. */
export function journeyRewardPreview(
  model: GameModel,
  index: number,
  snapshot = journeySnapshot(model),
) {
  const reward = JOURNEY_TIERS[index].reward;
  switch (reward.type) {
    case 'elixir':
    case 'dark': {
      const { held, cap } = snapshot.resources[reward.type];
      const result = fitNote(
        reward.amount,
        held,
        cap,
        reward.type === 'dark' ? 'Dark Elixir' : 'Elixir',
      );
      return { ...result, resource: reward.type };
    }
    case 'ore': {
      const result = fitNote(
        reward.amount,
        snapshot.ores[reward.ore],
        snapshot.oreCapacity[reward.ore],
        ORES[reward.ore].name,
      );
      return { ...result, ore: reward.ore };
    }
    case 'item': {
      const kind = journeyMagicItem(reward.item);
      if (!kind) return { note: 'This reward is not available.' };
      const held = model.magicItemCount(kind),
        def = MAGIC_ITEMS[kind],
        kept = Math.max(0, Math.min(reward.count, def.max - held)),
        sold = reward.count - kept,
        gems = sold * def.gemValue;
      return {
        kind,
        kept,
        sold,
        gems,
        note: sold
          ? `Inventory ${n(held)} / ${n(def.max)}. Keep ${n(kept)}; ${n(sold)} sold for ${n(gems)} gems.`
          : `Inventory ${n(held)} / ${n(def.max)}. Keep all ${n(kept)}.`,
      };
    }
    case 'equipment': {
      const slug = nextJourneyEpic(reward.hero, (s) => snapshot.gear.levels[s] !== undefined);
      if (slug) {
        const level = Math.min(reward.level, itemMaxLevel(slug));
        return {
          slug,
          level,
          note: `Next Epic if claimed now: ${itemName(slug)} · level ${level}.`,
        };
      }
      const result = fitNote(
        JOURNEY_ALL_OWNED_STARRY,
        snapshot.ores.starry,
        snapshot.oreCapacity.starry,
        'Starry Ore',
      );
      return {
        ...result,
        ore: 'starry',
        note: `All ${HERO_SOURCE[reward.hero]} Epics owned. ${n(JOURNEY_ALL_OWNED_STARRY)} Starry Ore instead. ${result.note}`,
      };
    }
    case 'skin':
      return { note: 'Cosmetic skin is recorded; this village does not render skins.' };
    case 'quest': {
      const target = questTarget(index);
      if (!target) return { note: 'Quest unavailable.' };
      const ready = journeyQuestReadiness(model, target, snapshot);
      return {
        quest: ready,
        note: `Starts a ${JOURNEY_QUEST_MS / 86_400_000}-day quest. ${ready.fallback && ready.effectiveItem ? `Until ${itemName(target.item!)} is owned, ${itemName(ready.effectiveItem)} counts instead. ` : ''}${ready.label}`,
      };
    }
  }
}
export function journeyView(model: GameModel) {
  const j = model.journey,
    points = model.journeyPoints,
    snapshot = journeySnapshot(model),
    claimable = new Set(model.journeyClaimable),
    claimed = new Set(j.claimed),
    completed = new Set(j.completed ?? []),
    last = JOURNEY_TIERS.at(-1)!.level,
    next = JOURNEY_TIERS.findIndex((t) => t.level > points);
  const rows = JOURNEY_TIERS.map((tier, index) => {
    const taken = claimed.has(index),
      reached = tier.level <= points,
      quest = tier.reward.type === 'quest';
    const state = taken
      ? quest
        ? completed.has(index)
          ? 'quest-completed'
          : j.quest?.tier === index
            ? 'quest-active'
            : 'quest-ended'
        : 'claimed'
      : !reached
        ? 'locked'
        : claimable.has(index)
          ? 'claimable'
          : 'quest-blocked';
    return {
      index,
      tier,
      state,
      reached,
      taken,
      title: journeyRewardTitle(tier.reward, index),
      preview: state === 'claimable' ? journeyRewardPreview(model, index, snapshot) : null,
    };
  });
  const active = j.quest
    ? {
        ...j.quest,
        ...journeyQuestReadiness(model, j.quest, snapshot),
        remaining: Math.max(0, j.quest.ends - model.clock),
        canPlay:
          model.armyReady &&
          !model.battle &&
          j.quest.ends > model.clock &&
          journeyQuestReadiness(model, j.quest, snapshot).ready,
      }
    : null;
  const hall = model.heroHall,
    building = model.state.buildings.find((b) => b.kind === 'herohall');
  return {
    open: model.journeyOpen,
    gate:
      model.townhallLevel < JOURNEY_TOWN_HALL
        ? 'townhall'
        : building?.constructing
          ? 'building'
          : 'hall',
    hall,
    building,
    points,
    last,
    next,
    rows,
    active,
    claimable: [...claimable],
    claimed: claimed.size,
    reached: rows.filter((r) => r.reached).length,
    heroes: HERO_KINDS.map((kind) => ({ kind, level: model.heroProgress(kind)?.level ?? 0 })),
  };
}
