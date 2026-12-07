import {
  BUILDING_LIST_CATEGORIES,
  buildingListSearchText,
  buildingListTile,
  buildingStatusReader,
  matchesBuildingSearch,
  sortedVillageBuildings,
  type BuildingListCategory,
} from './building-list';
import {
  capacityPresentation,
  collectionPresentation,
  deploymentCardState,
  shopOrder,
  shopPurchasePresentation,
} from './hud-state';
import { buildingPortrait } from './building-portrait-art';
import {
  clashStarsMarkup,
  xpStarSvg,
} from './clash-emblems';
import { CloudTransition } from './cloud-transition';
import { heroRosterIcon, petRosterIcon, rosterIcon } from './roster-art';
import { eternalTomeRemaining } from './eternal-tome-feedback';
import { rageVialRemaining } from './rage-vial-feedback';
import type { SiegeCargoEntry } from '../game/siege-cargo';
import { canOpenPracticeCargo, practiceCargoView, changePracticeCargo } from './practice-cargo-view';
import { armyFromLink, armyLink, decodeSharedArmy } from '../game/army-share';
import { flameFlingerBurstStats } from '../game/native-flame-flinger';
import { troopLauncherStats } from '../game/native-troop-launcher';
import { superDragonBurstStats } from '../game/native-super-dragon';
import { spellCombatGuide } from './spell-combat-guide';
import { troopDetailAvailability, troopDetailDescription } from './troop-details';
import { spellDetailAvailability, spellDetailDescription } from './spell-details';
import { quickArmyCapacity, quickArmySlot, quickArmyNameNote } from './quick-armies';
import { COOKBOOK_FILTERS, cookbookMatches, cookbookRecipeView, type CookbookFilter } from './cookbook';
import { recipeReviewView } from './recipe-review';
import { mergeDetailsView, mergeFundingView } from './merge-details';
import { createMergeReview, mergeReviewView, type PendingMergeReview } from './merge-review';
import type { PresetHero } from '../game/army';
import { rageModifiers } from '../game/native-rage';
import { isSiege, superOriginal, superMinimum, superLicence } from '../game/special-troops';
import { phoenixLifeFraction } from '../game/native-status';
import { nativeUnitStats } from '../game/native-units';
import { SPLIT_HOG_KINDS, isSplitHog, type DeployTroopKind } from '../game/recalled-split-troops';
import { archerTowerPortrait } from './archer-tower-portrait';
import { positionHudToast } from './hud-toast';
import { floatingPlacementPosition, type PlacementBox } from './floating-placement';
import { visibleInterval } from './visible-interval';
import { infernoStats } from '../game/inferno-weapon';
import { cannonIconAsset } from '../game/cannon-art';
import { darkStorageCapacity } from '../game/dark-storage-stats';
import { collectorProduction, isCollector } from '../game/collector-production';
import { campaignStage } from '../game/campaign-catalog';
import { campaignAmount, campaignResourceKeys, type CampaignResource } from '../game/campaign-loot';
import {
  NATIVE_CAMPAIGN,
  NATIVE_COMBAT,
  goblinMap,
  nativeCampaignPending as campaignPending,
} from '../game/native-campaign';
import { CAMPAIGN_RANGES, CAMPAIGN_FILTERS, campaignView, type CampaignFilter, type CampaignStageView } from './campaign-view';
import { scoutView } from './scout-view';
import { battleScoutView } from './battle-scout-view';
import {
  battleLiveView,
  battleTroopView,
  battleSpellView,
  battleHeroView,
  battleHeroHotkey,
  battleLegacyHeroView,
  heroRevivalPending,
} from './battle-live-view';
import { surrenderView } from './surrender-view';
import { battleResultView, nextResultScout } from './battle-result-view';
import { battleLogView, battleLogRow, recordedCargoDraft } from './battle-log-view';
import { replayTransportView, type ReplayArtState } from './replay-transport-view';
import { sweeperStats } from '../game/air-control-stats';
import {
  nativeRow,
  num as sourceNumber,
  tiles as sourceTiles,
  text as sourceText,
} from '../game/native-data';
import { XBOW, xbowRange } from '../game/xbow-stats';
import {
  oreCapacity,
  ORES,
  ORE_KEYS,
  validEquipmentKind,
  type EquipmentKind,
  type OreKind,
} from '../game/equipment';
import { campCapacity } from '../game/camp-stats';
import { FACILITY_LEVELS, spellFactoryCapacity } from '../game/facility-progression';
import { buildingDetailDestination, compareBuildingStats } from './building-details';
import { treasuryCapacity } from '../game/leagues';
import { nativeTrapValues } from '../game/native-traps';
import {
  defendingBuilderStats,
  hutBuilderLevel,
  DEFENDING_BUILDER_REPAIR_RADIUS,
} from '../game/defending-builder';
import { weaponFor } from '../game/native-defenses';
import { BOMB_TOWER, bombTowerDeathDamage } from '../game/bomb-tower';
import { WIZARD_TOWER_PROJECTILES, wizardTowerProjectileTier } from '../game/wizard-tower-stats';
import {
  SKELETON_TRAP,
  skeletonCount,
  skeletonSpawnLevel,
  skeletonStats,
} from '../game/skeleton-stats';
import {
  maxSpellLevelFor,
  SPELL_LEVELS,
  HEAL_PULSES,
  freezeSeconds,
  jumpSeconds,
  cloneHousing,
  CLONE_LIFETIME,
  recallHousing,
  reviveFraction,
  HEAL_HERO_MULTIPLIER,
  SPELL_PULSE_INTERVAL,
  RAGE_LINGER,
  SPELL_SOURCE,
} from '../game/spell-progression';
import { OBSTACLES, type Obstacle } from '../game/obstacles';
import { DECORATIONS, DECORATION_KINDS, DECORATION_TEXTS } from '../game/decorations';
import { TRADER_GEM_TOWN_HALL, TRADER_TOWN_HALL, traderWeek } from '../game/trader';
import { traderDealView, weeklyCountdown, weeklyDealsView, weeklyResetDate } from './weekly-deals';
import { GEM_TEXTS, TREASURE_PACKS, type GemResource } from '../game/gem-costs';
import { reviewTreasure, treasureReviewView, type TreasureReview } from './treasure-review';
import { reviewShortfall, shortfallReviewView, shortfallNumber } from './shortfall-review';
import {
  BUILDER_MENU_TEXTS,
  builderMenu,
  buildingJobDetail,
  type BuilderOption,
  type BuilderJob,
} from '../game/builder-menu';
import Phaser from 'phaser';
import { TROOP_ORDER, SPELL_ORDER, spellUnlockLabel } from './army-roster';
import {
  troopAttackTargets,
  troopCombatGuide,
  troopSummonsOnly,
  troopFavoriteTarget,
  troopMovement,
} from './troop-combat-guide';
import {
  TROOP_UNLOCK,
  SPELL_UNLOCK,
  facilityUnlocks,
  spellFactory,
  troopFacility,
} from '../game/army-unlocks';
import {
  parseReplayFile,
  replayFileText,
  MAX_REPLAY_FILE_BYTES,
  REPLAY_FILE_NAME,
} from '../game/replay-file';
import { deliverFile } from './share-file';
import { Fullscreen, safariTab } from './fullscreen';
import { trapDialogTab, typingTarget } from './keyboard';
import { heroHallState, heroHallUpgradeView } from './hero-hall';
import { journeyView, journeyRewardPreview, journeySnapshot } from './journey-view';
import { petHouseState, petHouseView, petAssignmentView, petAttributes, PET_DESCRIPTIONS } from './pet-house';
import { blacksmithView, type OreReview } from './blacksmith-view';
import { equipmentAttributes, EQUIPMENT_DESCRIPTIONS } from './equipment-attributes';
import { epicShopItemView, epicShopPreview, epicShopRoster } from './epic-shop';
import {
  HERO_KINDS,
  HERO_SOURCE,
  PET_DISPLAY,
  PET_KINDS,
  heroItems,
  heroLevelCap as nativeHeroLevelCap,
  heroPortraitImage,
  heroSlots as nativeHeroSlots,
  heroTownHallScale,
  heroUnlockHall,
  heroUnlockTownHall,
  itemLevelCap,
  itemMaxLevel,
  itemName as nativeItemName,
  itemRarity,
  itemStats as nativeItemStats,
  itemUnlockBlacksmith,
  petLevelCap,
  petUnlockHouse,
  validPet,
  validItem,
  itemHero,
  type HeroKind,
  type PetKind,
} from '../game/native-hero-data';
import {
  JOURNEY_QUEST_STARS,
  JOURNEY_TIERS,
  JOURNEY_TOWN_HALL,
  type JourneyReward,
} from '../game/heroes-journey';
import { MAGIC_ITEMS, MAGIC_ITEM_KINDS, validMagicItem } from '../game/magic-items';
import { magicBookTargets, magicInventorySummary, magicInventoryView } from './magic-inventory';
import {
  conversionQuote,
  conversionResourceName,
  helperSessionPreview,
  helperTargetDetail,
} from './helper-hut';
import {
  HELPER_COOLDOWN_SECONDS,
  CONVERT_RESOURCES,
  HELPER_KINDS,
  alchemistCap,
  helperInfo,
  helperLevel,
  helperMaxLevel,
  helperName,
  helperReady,
  helperWorkEnd,
  helperWorking,
  type ConvertResource,
  type HelperKind,
  type HelperTarget,
} from '../game/helpers';
import {
  craftingDefenseSummary,
  craftingLevels,
  craftingModuleView,
  craftingRunningJob,
} from './crafting-station';
import {
  CRAFTING_STATION,
  CRAFTED_KINDS,
  MODULE_MAX_LEVEL,
  craftedArt,
  craftedArtTier,
  craftedLevel,
  craftedModules,
  craftedName,
  validCraftedKind,
  type CraftedKind,
} from '../game/crafted-defenses';
import { LEGACY_ITEM } from '../game/native-hero-village';
import { heroAbilityHeal, heroStatsFor } from '../game/native-heroes';
import { requiredTownHall } from '../game/progression';
import {
  townHallLadder,
  townHallOverview,
  type TierBuildingChange,
  type TownHallTier,
} from './townhall-progression';
import {
  armySpace,
  emptyArmy,
  emptySpells,
  spellSpace,
  unitsThatFit,
  type ArmyPreset,
} from '../game/army';
import { ARMY_RECIPE_TEXTS, FIRST_RECIPE_TOWN_HALL, type ArmyRecipe } from '../game/army-recipes';
import { PRACTICE_TEXTS, practiceLevelAt, type PracticeLevel } from '../game/practice-mode';
import {
  BUILDINGS,
  buildPrice,
  needsBuilder,
  townHallCapacity,
  TROOPS,
  TROOP_KEYS,
  SPELLS,
  TROOP_HOTKEYS,
  SPELL_HOTKEYS,
  maxTroopLevel,
  researchLevelForLab,
  asset,
  defenseDamage,
  defenseDps,
  trapDamage,
  trapStats,
  isSpellKind,
  springCapacity,
  unlockTownHall,
  MAX_TOWNHALL,
  storageCapacity,
  producedResource,
  MAP_CURSOR_KEY,
  BUILDING_LIST_KEY,
  type BuildingKind,
  type TroopKind,
  type SpellKind,
  type ResearchKind,
} from '../game/data';
import {
  GameModel,
  makeBuilding,
  formatTime,
  BATTLE_SECONDS,
  PREP_SECONDS,
  DEPLOYMENT_BOUNDARY_WARNING,
  SPELL_BOUNDARY_WARNING,
  timedBattle,
  EPIC_ITEM_GEMS,
  type Army,
  type SpellBook,
  type Battle,
  type Building,
  type Save,
} from '../game/model';
import {
  spellTowerModes,
  revengeTiers,
  townHallWeaponUpgrade,
  type SpellTowerMode,
} from '../game/native-defense-stats';
import {
  MERGED_KINDS,
  gearUpQuote,
  isGearable,
  isMergedKind,
  mergeInputs,
  mergeQuote,
  townHallMergeInputs,
  type MergedKind,
} from '../game/native-merges';
import { buildingMaxHp, superchargeBonus, superchargeQuote } from '../game/native-supercharge';
import {
  GUARDIAN_KINDS,
  GUARDIAN_NAMES,
  guardianStats,
  guardianUpgrade,
} from '../game/native-guardians';

const SPELL_TOWER_LABEL: Record<SpellTowerMode, string> = {
  rage: 'Rage',
  poison: 'Poison',
  invisibility: 'Invisibility',
  earthquake: 'Earthquake',
};
import { BATTLE_READY_RETRY, VillageScene } from '../game/scene';
import { AudioManager } from '../game/audio';
import {
  saveFileName,
  saveFileText,
  forgetReplacedVillage,
  keepReplacedVillage,
  replacedVillage,
  parseSaveFile,
  saveGame,
  MAX_SAVE_FILE_BYTES,
} from '../game/save';
import { STAR_BONUS_STARS, TOWN_HALL_BOOST_MULTIPLIER, TREASURY_RESOURCES, type Treasury } from '../game/leagues';
import { TREASURY_DARK_TOWN_HALL, TREASURY_NAMES, treasuryView } from './treasury-view';
import { icon, resource, coin, gem } from './icons';
import { applyMotionPreference } from './motion';
import { offlineStatus, retryOfflineWarm, watchOfflineStatus } from '../offline';
import { achievementView, starBonusView } from './achievements-view';
import type { StarBonusReview } from '../game/leagues';
import { musicScene, MUSIC_VOLUME } from '../game/music';
import { layoutLink } from '../game/layout-share';
import { layoutSlotView, sharedLayoutView } from './layout-slot-view';
import { settingsRows, settingsSaveStatus, offlineSettingsView, type SettingRow } from './settings-view';
import { backupReviewView } from './backup-review-view';
import { GUIDE_TOPICS, GUIDE_VILLAGE, GUIDE_TOUCH, GUIDE_KEYS, guideBattleModes } from './guide-view';
import {
  STARTER_END_TEXT,
  STARTER_MAX_POINTS,
  STARTER_TIERS,
  STARTER_TITLE,
  type StarterGrant,
} from '../game/starter-challenges';
import { starterPassView, starterRewardName, starterChallengeScope } from './starter-pass-view';
import { GameAnalytics, type HudContext } from '../analytics/game-analytics';
type Panel =
  | 'magic-items'
  | 'trader'
  | 'trader-equipment'
  | 'shortfall'
  | 'treasure'
  | 'builders'
  | 'treasury'
  | 'starter'
  | 'blacksmith'
  | 'heroes'
  | 'journey'
  | 'crafting'
  | 'helpers'
  | 'pets'
  | 'progression'
  | 'research'
  | 'campaign'
  | 'campaign-scout'
  | 'practice-cargo'
  | 'settings'
  | 'import-confirm'
  | 'buildings'
  | 'achievements'
  | 'help'
  | 'info'
  | 'layouts'
  | 'surrender'
  | 'troop-info'
  | 'spell-info'
  | 'army-presets'
  | 'cookbook'
  | 'recipe-confirm'
  | 'merge-details'
  | 'merge-confirm'
  | 'battle-log'
  | null;
/** Shop and army live in a bottom sheet so the village stays visible and clickable. */
type Drawer = 'shop' | 'army' | null;
// One location label for each game window, rather than repeating the game's logo
// on every modal. Keep this exhaustive as new gameplay destinations are added.
const PANEL_SECTION: Record<NonNullable<Panel>, string> = {
  'magic-items': 'Village · Inventory',
  trader: 'Village · Market',
  'trader-equipment': 'Village · Market',
  shortfall: 'Village · Resources',
  treasure: 'Village · Resources',
  builders: 'Village · Builders',
  treasury: 'Village · Resources',
  starter: 'Progress · Rewards',
  blacksmith: 'Army · Equipment',
  heroes: 'Army · Heroes',
  journey: 'Progress · Heroes',
  crafting: 'Village · Defenses',
  helpers: 'Village · Builders',
  pets: 'Army · Companions',
  progression: 'Progress · Town Hall',
  research: 'Army · Research',
  campaign: 'Attack · Campaign',
  'campaign-scout': 'Attack · Scout',
  'practice-cargo': 'Attack · Practice',
  settings: 'Options',
  'import-confirm': 'Options · Village backup',
  buildings: 'Village · Buildings',
  achievements: 'Progress · Achievements',
  help: 'Village · Guide',
  info: 'Village · Buildings',
  layouts: 'Village · Layout editor',
  surrender: 'Attack · Confirm',
  'troop-info': 'Army · Troops',
  'spell-info': 'Army · Spells',
  'army-presets': 'Army · Quick armies',
  cookbook: 'Army · Quick armies',
  'recipe-confirm': 'Army · Confirm',
  'merge-details': 'Village · Defenses',
  'merge-confirm': 'Village · Confirm',
  'battle-log': 'Attack · Battle log',
};
// Regular detail links have a local Back action. Tabs and confirmation flows
// already own their return behavior and are not treated as new destinations.
const PANEL_DETAIL_LINKS: Partial<Record<NonNullable<Panel>, readonly NonNullable<Panel>[]>> = {
  'spell-info': ['research'],
  'troop-info': ['research'],
  research: ['progression'],
  builders: ['heroes', 'buildings'],
  heroes: ['blacksmith', 'pets'],
  journey: ['heroes', 'blacksmith', 'magic-items', 'progression'],
  treasury: ['achievements', 'buildings', 'progression'],
  achievements: ['starter', 'treasury'],
  'magic-items': ['trader', 'buildings', 'research', 'heroes', 'pets'],
  trader: ['trader-equipment', 'magic-items', 'blacksmith', 'progression'],
  'trader-equipment': ['trader', 'blacksmith', 'heroes', 'progression'],
  'merge-details': ['progression'],
  crafting: ['progression'],
};
// Unanswered or failed resource offers can return to the originating review.
// A completed merge bypasses this return so the newly built defense stays selected.
const SHORTFALL_RETURN_PANELS = new Set<NonNullable<Panel>>([
  'info',
  'research',
  'heroes',
  'pets',
  'crafting',
  'merge-confirm',
]);
function n(v: number) {
  const f = Math.floor(v);
  if (!Number.isFinite(f) || f <= -1e15 || f >= 1e15 || Object.is(f, -0))
    return f.toLocaleString('en-US');
  if (f >= 0 && f < 1000) return String(f);
  const neg = f < 0;
  const s = String(neg ? -f : f);
  const len = s.length;
  if (len <= 3) return neg ? `-${s}` : s;
  const head = len % 3 || 3;
  let out = neg ? '-' + s.slice(0, head) : s.slice(0, head);
  for (let i = head; i < len; i += 3) out += ',' + s.slice(i, i + 3);
  return out;
}
/** A guide step's words: the client's <cRRGGBB>…</c> colours as spans, everything else text. */
const guideMarkup = (text: string) =>
  html(text)
    .replace(/&lt;c([0-9a-f]{6})&gt;/gi, '<b class="guide-word" style="color:#$1">')
    .replace(/&lt;\/c&gt;/g, '</b>');
/** A Practice level's army in a few words: "26 troops, 2 spells and a hero". */
const practiceArmyLine = (drill: PracticeLevel) => {
  const troops = Object.values(drill.army).reduce((a, b) => a + b, 0),
    spells = Object.values(drill.spells).reduce((a, b) => a + b, 0),
    heroes = drill.heroes.length;
  const parts = [
    `${troops} troops`,
    ...(spells ? [`${spells} spell${spells === 1 ? '' : 's'}`] : []),
    ...(heroes ? [heroes === 1 ? 'a hero' : `${heroes} heroes`] : []),
  ];
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0];
};
/** Siege machines in a stored army: they use the siege reserve, not troop housing. */
const presetSiege = (army: Record<string, number>) =>
  Object.entries(army).reduce((sum, [k, count]) => sum + (isSiege(k as TroopKind) ? count : 0), 0);
const DAMAGE_NUMBER_FORMAT = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const damageNumber = (v: number) => DAMAGE_NUMBER_FORMAT.format(v);
/** One glyph per achievement action. */
const ACHIEVEMENT_ICONS: Record<string, string> = {
  upgrade: 'Hammer',
  unit_unlock: 'UsersRound',
  loot: 'Coins',
  clear_obstacles: 'Axe',
  victory_points: 'Trophy',
  win_pvp_attack: 'Swords',
  destroy: 'Castle',
  npc_stars: 'Star',
  slay: 'Crown',
  supercharge: 'Zap',
  seasonal_defense: 'Anvil',
  activate_super_licence: 'Sparkles',
};
const EQUIPMENT_NATIVE_SLUG: Partial<Record<EquipmentKind, string>> = {
  puppet: 'barbarian-puppet',
  vial: 'rage-vial',
  boots: 'earthquake-boots',
};
const gearImage = (kind: EquipmentKind | OreKind, cls = '') => {
  const nativeSlug = EQUIPMENT_NATIVE_SLUG[kind as EquipmentKind];
  return nativeSlug
    ? `<img class="${cls}" src="/assets/catalog-native/roster/equipment-${nativeSlug}.png" alt="">`
    : `<img class="${cls}" src="/assets/equipment/${kind}-v1.webp" alt="">`;
};
/** Native hero roster portraits in HUD panels; King retains the pinned v1 portrait contract. */
const HERO_PORTRAIT: Record<HeroKind, string> = {
  king: heroPortraitImage('king'),
  queen: heroRosterIcon('queen'),
  prince: heroRosterIcon('prince'),
  warden: heroRosterIcon('warden'),
  champion: heroRosterIcon('champion'),
  duke: heroRosterIcon('duke'),
};
const heroPortrait = (kind: HeroKind) => HERO_PORTRAIT[kind];
/** Pet House portraits; filenames follow the client record names, not the short keys. */
const PET_PORTRAIT: Record<PetKind, string> = {
  lassi: '/assets/catalog-native/roster/pet-lassi.png',
  yak: '/assets/catalog-native/roster/pet-mighty-yak.png',
  owl: '/assets/catalog-native/roster/pet-electro-owl.png',
  unicorn: '/assets/catalog-native/roster/pet-unicorn.png',
  frosty: '/assets/catalog-native/roster/pet-frosty.png',
  diggy: '/assets/catalog-native/roster/pet-diggy.png',
  lizard: '/assets/catalog-native/roster/pet-poison-lizard.png',
  phoenix: '/assets/catalog-native/roster/pet-phoenix.png',
  fox: '/assets/catalog-native/roster/pet-spirit-fox.png',
  jelly: '/assets/catalog-native/roster/pet-angry-jelly.png',
  sneezy: '/assets/catalog-native/roster/pet-sneezy.png',
  crow: '/assets/catalog-native/roster/pet-crow.png',
};
const nativeItemImage = (slug: string, cls = '') =>
  `<img class="${cls}" src="/assets/catalog-native/roster/equipment-${slug}.png" alt="">`;
const time = (seconds: number) => formatTime(seconds);
const clock = (seconds: number) => {
  // Keep fractional combat and scouting ticks on the timeline without rounding up elapsed time.
  const s = Math.max(0, Math.floor(seconds + 1e-9));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const starCountLabel = (stars: number) => `${stars} of 3 stars`;
const battleClockLabel = (battle: Battle) =>
  battle.finished
    ? 'TIME ELAPSED'
    : !timedBattle(battle)
      ? 'NO TIME LIMIT'
      : battle.started
        ? 'BATTLE ENDS IN'
        : 'SCOUTING — BATTLE BEGINS IN';
const battleClockValue = (battle: Battle) =>
  battle.finished
    ? clock(battle.elapsed)
    : timedBattle(battle)
      ? clock(Math.ceil((battle.started ? BATTLE_SECONDS - battle.elapsed : battle.prep) - 1e-9))
      : '∞';
/** 1.5M, 10K: an amount short enough for a stat box. */
/** A helper job's id in actions: `b.<building>`, `h.<hero>` or `r.<research>`. */
const helperJobId = (t: HelperTarget) =>
  'building' in t ? `b.${t.building}` : 'hero' in t ? `h.${t.hero}` : `r.${t.research}`;
const button = (action: string, label: string, cls = 'game-btn green', extra = '') =>
  `<button class="${cls}" data-action="${action}" ${extra}>${label}</button>`;
/**
 * Compact labels remain visible on tall phones; the shortest views keep icon-only
 * controls to protect the catalog. The full name stays available to assistive tech.
 */
const ARMY_ACTION_SHORT_LABEL: Record<string, string> = {
  heroes: 'Heroes',
  progression: 'Levels',
  'army-presets': 'Presets',
  retrain: 'Last',
  research: 'Lab',
  practice: 'Practice',
  'clear-army': 'Clear',
};
const armyAction = (action: string, glyph: string, label: string, tone: string, disabled = false) =>
  button(
    action,
    `${icon(glyph, 17)}<span class="army-action-label">${label}</span><span class="army-action-compact" aria-hidden="true">${ARMY_ACTION_SHORT_LABEL[action] ?? label}</span>`,
    `game-btn ${tone}`,
    `title="${label}" aria-label="${label}"${disabled ? ' disabled' : ''}`,
  );
const html = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
const pct = (v: number) => `${Math.max(0, Math.min(100, Number.isNaN(v) ? 0 : v))}%`;
/** The one place that says what a building level actually buys you. */
export function statRows(
  building: Building,
  level = building.level,
  townHall = 18,
): [string, string, string][] {
  const { kind, xbowMode = 'ground', infernoMode = 'single', supercharge = 0 } = building;
  const d = BUILDINGS[kind];
  const bonus = superchargeBonus(kind, supercharge);
  const rows: [string, string, string][] = [
    ['Heart', 'Hitpoints', n(buildingMaxHp({ ...building, level }))],
  ];
  const trap = trapStats(kind, level);
  if (kind === 'tornadotrap' || kind === 'gigabomb') {
    const values = nativeTrapValues(kind, level);
    rows.length = 0;
    rows.push(
      ['Radar', 'Trigger radius', `${values.trigger} tiles`],
      ['Radar', 'Targets', 'Ground & air'],
    );
    if (kind === 'tornadotrap') {
      const spell = nativeRow('spells', values.spell, level);
      rows.push(
        ['Wind', 'Vortex radius', `${sourceTiles(spell, 'Radius')} tiles`],
        ['Clock3', 'Duration', `${values.duration}s`],
        ['Swords', 'Damage per pulse', n(sourceNumber(spell, 'Damage'))],
        ['Layers', 'Pulses', n(sourceNumber(spell, 'NumberOfHits'))],
      );
    } else {
      rows.push(
        ['Swords', 'Damage', n(values.damage)],
        ['Target', 'Blast radius', `${values.radius} tiles`],
        ['Users', 'Trigger housing', `${values.minHousing} spaces`],
        ['Wind', 'Throw distance', `${values.throwDistance} tiles`],
      );
      if (trap) rows.push(['Clock3', 'Fuse / flight', `${damageNumber(trap.delay)}s`]);
    }
  } else if (trap && kind !== 'skeletontrap') {
    rows.length = 0;
    rows.push(['Swords', 'Damage', n(trapDamage(kind, level))]);
    rows.push(['Radar', 'Trigger radius', `${trap.trigger} tile${trap.trigger === 1 ? '' : 's'}`]);
    if (trap.springCapacity)
      rows.push(['Users', 'Spring capacity', `${springCapacity(level)} spaces`]);
    else if (!trap.homingSpeed) rows.push(['Target', 'Blast radius', `${trap.radius} tiles`]);
    if (trap.homingSpeed)
      rows.push(
        ['Target', 'Damage type', 'Single target'],
        ['Gauge', 'Flight speed', `${trap.homingSpeed} tiles/s`],
        ['Users', 'Minimum housing', `${trap.minHousing} spaces`],
      );
    if (!trap.homingSpeed)
      rows.push(['Clock3', 'Fuse / flight', trap.delay ? `${trap.delay}s` : 'Instant']);
    rows.push(['Radar', 'Targets', trap.targets === 'air' ? 'Air only' : 'Ground only']);
  }
  if (kind === 'skeletontrap') {
    const skeleton = skeletonStats(building.skeletonMode ?? 'ground', skeletonSpawnLevel(level));
    rows.length = 0;
    rows.push(
      ['Users', 'Skeletons', String(skeletonCount(level))],
      ['Heart', 'Skeleton hitpoints', String(skeleton.hp)],
      ['Swords', 'Damage per second', String(skeleton.dps)],
      ['Swords', 'Damage per hit', String(skeleton.damage)],
      ['Gauge', 'Attack speed', `${skeleton.rate}s`],
      ['Radar', 'Trigger radius', `${SKELETON_TRAP.trigger} tiles`],
      ['Clock3', 'First spawn', `${SKELETON_TRAP.firstSpawn}s`],
      ['Clock3', 'Between spawns', `${SKELETON_TRAP.spawnInterval}s`],
      ['Radar', 'Targets', 'Ground or air'],
    );
  }
  if (kind === 'airsweeper')
    rows.push(
      ['Wind', 'Push strength', `${sweeperStats(level).push.toFixed(1)} tiles`],
      ['Target', 'Range', '1–15 tiles'],
      ['Gauge', 'Attack speed', '5s'],
      ['Radar', 'Targets', 'Air only'],
      ['RotateCw', 'Rotation', '8 directions'],
    );
  if (kind === 'inferno') {
    const { weapon } = infernoStats(level);
    rows.push(['Target', 'Mode', infernoMode === 'multi' ? 'Multi-target' : 'Single-target']);
    rows.push([
      'Swords',
      infernoMode === 'multi' ? 'Damage per second per target' : 'Damage per second',
      infernoMode === 'multi'
        ? n(weapon.dps[0] + bonus.dps)
        : weapon.dps.map((v, i) => n(v + [bonus.dps, bonus.dpsLv2, bonus.dpsLv3][i])).join(' → '),
    ]);
    if (infernoMode === 'single')
      rows.push(['Clock3', 'Heat increases after', '1.5s / 5.25s on the same target']);
    rows.push(
      [
        'Users',
        'Simultaneous targets',
        String(infernoMode === 'multi' ? weapon.alternateTargets : 1),
      ],
      ['Target', 'Range', `${infernoMode === 'multi' ? 10 : 9} tiles`],
      ['Radar', 'Targets', 'Ground & air'],
    );
  }
  const weapon = weaponFor({ ...building, level });
  if (weapon && kind === 'spelltower') {
    rows.push(
      ['Sparkles', 'Active spell', SPELL_TOWER_LABEL[building.spellMode ?? 'rage']],
      ['Radar', 'Activation range', `${weapon.range} tiles`],
      ['Clock3', 'Activation delay', `${damageNumber(weapon.windup)}s`],
      [
        'Radar',
        'Activation',
        building.spellMode === 'invisibility'
          ? 'Damage to a nearby building'
          : 'Attacker stays in range',
      ],
      ['Clock3', 'Reload', `${weapon.interval}s`],
      [
        'Layers',
        'Available spells',
        spellTowerModes(level)
          .map((mode) => SPELL_TOWER_LABEL[mode])
          .join(', '),
      ],
    );
  } else if (weapon) {
    const { air, ground, range, minRange, damage, interval, burst, burstDelay, splash } = weapon;
    if (kind === 'eagleartillery') {
      const projectile = nativeRow('projectiles', weapon.projectile);
      const hit = nativeRow(
        'spells',
        sourceText(projectile, 'HitSpell'),
        sourceNumber(projectile, 'HitSpellLevel', 1),
      );
      const direct = sourceNumber(hit, 'Damage');
      rows.push(
        ['Swords', 'Damage per second', damageNumber((direct * burst) / interval)],
        ['Swords', 'Damage per hit', n(direct)],
        ['Target', 'Direct blast radius', `${sourceTiles(hit, 'Radius')} tiles`],
        ['Swords', 'Shockwave damage', n(damage)],
      );
    } else if (damage && interval && kind !== 'revengetower')
      rows.push(
        [
          'Swords',
          weapon.targets > 1 ? 'Damage per second per target' : 'Damage per second',
          damageNumber((damage * burst) / interval),
        ],
        ['Swords', 'Damage per hit', damageNumber(damage)],
      );
    rows.push(
      ['Target', 'Range', `${minRange ? `${minRange}–` : ''}${range} tiles`],
      ['Radar', 'Targets', air && ground ? 'Ground & air' : air ? 'Air only' : 'Ground only'],
    );
    if (kind === 'revengetower') {
      const stages = revengeTiers(level, supercharge).filter((stage) => !stage.disabled);
      rows.push(['Radar', 'Awakens after buildings destroyed', String(stages[0]?.after ?? 0)]);
      for (const stage of stages)
        rows.push(
          [
            'Swords',
            `Damage per hit after ${stage.after} buildings fall`,
            damageNumber(stage.damage),
          ],
          [
            'Gauge',
            `Attack interval after ${stage.after} buildings fall`,
            `${damageNumber(stage.interval)}s`,
          ],
          ['Target', `Bounces after ${stage.after} buildings fall`, String(stage.bounces)],
        );
    } else
      rows.push([
        'Gauge',
        'Attack speed',
        burst > 1 ? `${burstDelay}s between shots` : `${interval}s`,
      ]);
    if (burst > 1)
      rows.push(
        ['Layers', 'Shots per burst', String(burst)],
        ['Clock3', 'Burst interval', `${damageNumber(interval)}s`],
      );
    if (splash) rows.push(['Sparkles', 'Splash radius', `${splash} tiles`]);
    if (weapon.targets > 1) rows.push(['Users', 'Simultaneous targets', String(weapon.targets)]);
    if (weapon.hpPermil)
      rows.push(['Heart', 'Extra damage from target max HP', `${weapon.hpPermil / 10}%`]);
    if (weapon.bounces && kind !== 'revengetower')
      rows.push(['Target', 'Bounces', String(weapon.bounces)]);
    if (weapon.cone) rows.push(['Compass', 'Attack arc', `${weapon.cone}°`]);
    if (weapon.pierce) rows.push(['Target', 'Hits per projectile', String(weapon.pierce.hits)]);
    if (weapon.chain) rows.push(['Target', 'Chain targets', String(weapon.chain.targets)]);
    if (weapon.wakeSpace)
      rows.push(['Radar', 'Awakens after deployment', `${weapon.wakeSpace} housing`]);
    if (weapon.ammo)
      rows.push([
        'Layers',
        'Ammunition',
        `${n(weapon.ammo)} ${kind === 'eagleartillery' ? 'volleys' : 'shots'}`,
      ]);
    if (weapon.death?.damage)
      rows.push(
        ['Swords', 'Death damage', n(weapon.death.damage)],
        ['Target', 'Death blast radius', `${weapon.death.radius} tiles`],
      );
  } else if (d.damage && kind !== 'inferno') {
    rows.push(['Swords', 'Damage per second', damageNumber(defenseDps(kind, level) + bonus.dps)]);
    rows.push([
      'Swords',
      'Damage per hit',
      damageNumber(defenseDamage(kind, level) + bonus.dps * (d.rate ?? 0)),
    ]);
    rows.push([
      'Target',
      'Range',
      `${d.minRange ? `${d.minRange}–` : ''}${kind === 'xbow' ? xbowRange(xbowMode) : d.range} tiles`,
    ]);
    rows.push(['Gauge', 'Attack speed', `${d.rate}s`]);
    if (d.splash)
      rows.push(['Sparkles', 'Splash radius', `${d.splash} tile${d.splash === 1 ? '' : 's'}`]);
    rows.push([
      'Radar',
      'Targets',
      kind === 'xbow'
        ? xbowMode === 'both'
          ? 'Ground & air'
          : 'Ground only'
        : d.targets === 'air'
          ? 'Air only'
          : d.targets === 'ground'
            ? 'Ground only'
            : 'Ground & air',
    ]);
  }
  if (kind === 'xbow') rows.push(['Layers', 'Ammunition', `${n(XBOW.ammunition)} bolts`]);
  if (kind === 'wizardtower')
    rows.push([
      'Gauge',
      'Flight speed',
      `${WIZARD_TOWER_PROJECTILES[wizardTowerProjectileTier(level) - 1].speed} tiles/s`,
    ]);
  if (kind === 'bombtower')
    rows.push(
      ['Swords', 'Death damage', n(bombTowerDeathDamage(level))],
      ['Target', 'Death blast radius', `${BOMB_TOWER.deathRadius} tiles`],
      ['Clock3', 'Death fuse', `${BOMB_TOWER.deathDelay}s`],
    );
  if (kind === 'tesla')
    rows.push(
      ['Radar', 'Reveal radius', '6 tiles'],
      ['Eye', 'Automatic reveal', '51% destruction'],
      ['Target', 'Damage type', 'Single target'],
    );
  if (isCollector(kind)) {
    // The simulation's own rates, supercharges included.
    const production = collectorProduction(kind, level, supercharge);
    rows.push(
      ['Timer', 'Production', `${n(production.perHour)} / hour`],
      ['Layers', 'Holds', n(production.capacity)],
    );
  }
  if (kind === 'goldstorage' || kind === 'elixirstorage')
    rows.push(['Layers', 'Adds capacity', `+${n(storageCapacity(level))}`]);
  if (kind === 'darkstorage')
    rows.push(['Layers', 'Dark elixir capacity', n(darkStorageCapacity(level))]);
  if (kind === 'herohall') {
    rows.push(['UsersRound', 'Hero slots', String(nativeHeroSlots(level))]);
    for (const hero of HERO_KINDS) {
      const cap = nativeHeroLevelCap(hero, townHall, level);
      rows.push(['ShieldCheck', `${HERO_SOURCE[hero]} level cap`, cap ? String(cap) : 'Locked']);
    }
  }
  if (kind === 'blacksmith') {
    // Each forge level opens its own band of equipment levels and stores more ore.
    const items = HERO_KINDS.flatMap(heroItems);
    const capacity = oreCapacity(level);
    const rarities = { COMMON: 'Common', EPIC: 'Epic' } as const;
    for (const [rarity, label] of Object.entries(rarities)) {
      const reach = Math.max(
        0,
        ...items
          .filter((slug) => itemRarity(slug) === rarity)
          .map((slug) => itemLevelCap(slug, level)),
      );
      rows.push(['Anvil', `${label} equipment level cap`, String(reach)]);
    }
    for (const k of ORE_KEYS) rows.push(['Gem', `${ORES[k].name} capacity`, n(capacity[k])]);
  }
  if (kind === 'clancastle') {
    const capacity = treasuryCapacity(townHall);
    for (const k of TREASURY_RESOURCES)
      rows.push(['Layers', `Treasury ${GEM_TEXTS[k]} capacity`, n(capacity[k])]);
  }
  if (kind === 'camp') rows.push(['UsersRound', 'Troop capacity', `${campCapacity(level)}`]);
  if (kind === 'spellfactory')
    rows.push(['Sparkles', 'Spell housing', String(spellFactoryCapacity(level))]);
  if (kind === 'darkspellfactory')
    rows.push([
      'Sparkles',
      'Spell housing',
      String(FACILITY_LEVELS.darkspellfactory[level - 1]?.capacity ?? 0),
    ]);
  if (kind === 'workshop')
    rows.push([
      'UsersRound',
      'Siege capacity',
      String(sourceNumber(nativeRow('buildings', 'Siege Workshop', level), 'HousingSpaceSiege')),
    ]);
  if (kind === 'pethouse') {
    const available = PET_KINDS.filter((pet) => petUnlockHouse(pet) <= level);
    rows.push(['UsersRound', 'Pets unlocked', String(available.length)]);
    for (const pet of available)
      rows.push(['Heart', `${PET_DISPLAY[pet]} level cap`, String(petLevelCap(pet, level))]);
  }
  if (kind === 'laboratory') {
    rows.push([
      'FlaskConical',
      'Researches up to',
      `Up to level ${Math.max(...TROOP_KEYS.map((k) => researchLevelForLab(k, level)))} · varies by troop`,
    ]);
    rows.push([
      'Sparkles',
      'Spell research',
      `Up to level ${Math.max(...SPELL_ORDER.map((k) => SPELL_LEVELS[k].filter((s) => s.laboratory <= level).length))} · varies by spell`,
    ]);
  }
  if (kind === 'builder') {
    rows.push(['Hammer', 'Builders', '+1 construction slot']);
    const worker = hutBuilderLevel(level);
    if (worker !== undefined)
      rows.push(
        ['Heart', 'Repair per second', damageNumber(defendingBuilderStats(worker).repairPerSecond)],
        ['Target', 'Repair range', `${DEFENDING_BUILDER_REPAIR_RADIUS} tiles`],
      );
  }
  if (kind === 'craftingstation' && building.crafted) {
    const levels = building.craftedModules?.[building.crafted] ?? [1, 1, 1];
    rows.push(
      ['ShieldCheck', 'Crafted defense', craftedName(building.crafted)],
      ['Layers', 'Crafted defense level', String(craftedLevel(levels))],
    );
    for (const [i, module] of craftedModules(building.crafted).entries())
      rows.push(['Hammer', `${module.name} level`, String(levels[i])]);
  }
  if (kind === 'barracks' || kind === 'darkbarracks' || kind === 'workshop')
    rows.push(['Swords', 'Preparation', 'Free and instant']);
  if (kind === 'townhall') {
    rows.push(
      ['Layers', 'Gold capacity', n(townHallCapacity(level, 'gold'))],
      ['Layers', 'Elixir capacity', n(townHallCapacity(level, 'elixir'))],
      ['Layers', 'Dark elixir capacity', n(townHallCapacity(level, 'dark'))],
    );
    if (level === 18 && building.guardian) {
      const guardian = guardianStats(building.guardian, building.guardianLevel ?? 1);
      rows.push(
        ['ShieldCheck', 'Guardian', GUARDIAN_NAMES[building.guardian]],
        ['Layers', 'Guardian level', String(guardian.level)],
        ['Heart', 'Guardian hitpoints', n(guardian.hp)],
        ['Swords', 'Guardian damage per hit', damageNumber(guardian.damage)],
        ['Radar', 'Guardian alert range', `${guardian.alert} tiles`],
      );
    }
  }
  return rows;
}
/**
 * First-run coaching is derived from saved progress, so reload resumes the first
 * unfinished step.
 */
const TUTORIAL: {
  title: string;
  body: string;
  target: string;
  done: (m: GameModel) => boolean;
}[] = [
  {
    title: 'Goblins are raiding!',
    body: 'Watch a practice raid. Your village and army are safe.',
    target: '.coach-watch',
    done: (m) => !!m.state.goblinRaidSeen || m.state.stats.raids > 0,
  },
  {
    title: 'Collect resources',
    body: 'Tap Collect, or a resource bubble above a collector.',
    target: '.collect-btn',
    done: (m) => m.state.stats.collected > 0,
  },
  {
    title: 'Place a building',
    body: 'Open Shop, choose a building, then place it on clear ground.',
    target: '.shop-btn',
    done: (m) => (m.state.stats.built ?? 0) > 0,
  },
  {
    title: 'Prepare troops',
    body: 'Tap Manage in Army, then Add a troop. Preparation is free and instant.',
    target: '.army-label [data-action="army"]',
    done: (m) => (m.state.stats.trained ?? 0) > 0,
  },
  {
    title: 'Attack a village',
    body: 'Tap Attack! and earn a star in Payback, the first Goblin village.',
    target: '.attack-btn',
    done: (m) => m.goblinStars > 0 || m.state.stars.some((stars) => stars > 0),
  },
];
/**
 * A focused control, identified in a way that survives an innerHTML rebuild:
 * by id, or by its data-action plus its position among controls sharing it
 * (the Army drawer and quest list repeat the same action several times).
 */
type FocusMark = {
  id?: string;
  action?: string;
  index: number;
  selection?: [number, number, 'forward' | 'backward' | 'none'];
};
/** View state, separate from the simulation/save and from a dialog's outer launcher. */
type PanelReturn = {
  panel: NonNullable<Panel>;
  scroll: [number, number];
  focus: FocusMark | null;
  selected: number | null;
  smithHero?: HeroKind;
};
function focusMark(el: Element | null): FocusMark | null {
  if (!(el instanceof HTMLElement) || el === document.body) return null;
  let selection: FocusMark['selection'];
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    try {
      if (el.selectionStart !== null && el.selectionEnd !== null)
        selection = [el.selectionStart, el.selectionEnd, el.selectionDirection ?? 'none'];
    } catch {
      /* Range and other inputs have no caret. */
    }
  }
  if (el.id) return { id: el.id, index: 0, selection };
  const action = el.dataset.action;
  if (!action) return null;
  const same = Array.from(document.querySelectorAll<HTMLElement>('[data-action]')).filter(
    (other) => other.dataset.action === action,
  );
  return { action, index: Math.max(0, same.indexOf(el)), selection };
}
function restoreFocusMark(mark: FocusMark | null) {
  if (!mark) return;
  let el: HTMLElement | undefined;
  if (mark.id) el = document.getElementById(mark.id) ?? undefined;
  else if (mark.action) {
    const same = Array.from(document.querySelectorAll<HTMLElement>('[data-action]')).filter(
      (other) => other.dataset.action === mark.action,
    );
    el = same[mark.index] ?? same[0];
  }
  if (!el || el === document.activeElement) return;
  el.focus({ preventScroll: true });
  if (mark.selection && (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement))
    try {
      el.setSelectionRange(...mark.selection);
    } catch {
      /* Not a text control. */
    }
}
/** Drawer markup split at its stable structure, so an update can replace single tiles. */
type ArmyFill = { room: number; description: string };
type DrawerParts = {
  open: string;
  head: string;
  body: string;
  items: string[];
  foot: string;
  fills?: Map<string, ArmyFill>;
};
/** Elements updateLive() patches, looked up once per rebuild instead of every 250 ms. */
type ArmyShow = 'all' | 'unlocked' | 'ready';
type ArmyFamily = 'all' | 'elixir' | 'dark' | 'super' | 'siege' | 'spells';
/** A troop's catalog family: where it is trained, or a boost for super troops. */
const troopFamily = (kind: TroopKind): Exclude<ArmyFamily, 'all' | 'spells'> =>
  superOriginal(kind)
    ? 'super'
    : troopFacility(kind) === 'workshop'
      ? 'siege'
      : troopFacility(kind) === 'darkbarracks'
        ? 'dark'
        : 'elixir';
type TrayButtonRef = {
  el: HTMLButtonElement;
  levelEl: HTMLElement | null;
  countEl: HTMLElement | null;
  nameEl: HTMLElement | null;
  healthBar: HTMLElement | null;
  healthFill: HTMLElement | null;
  lastCount?: number;
  lastLevel?: number;
  lastSiegeBlocked?: boolean;
  lastSelected?: boolean;
  lastCanSelect?: boolean;
};
type HeroCardRef = {
  el: HTMLElement;
  kind?: HeroKind;
  badge: HTMLElement | null;
  nameEl: HTMLElement | null;
  levelEl: HTMLElement | null;
  healthEl: HTMLElement | null;
  fillEl: HTMLElement | null;
  lastState?: string;
  lastIntent?: string;
  lastSelected?: boolean;
  lastTome?: boolean;
  lastVial?: boolean;
  lastEnabled?: boolean;
  lastHotkey?: boolean;
  lastLabel?: string;
  lastLevel?: number;
  lastHealth?: number;
  lastWidth?: string;
  lastPhoenix?: boolean;
  lastReason?: string;
  lastAccessible?: string;
};
type LiveLootRowRef = {
  el: HTMLElement;
  remaining: HTMLElement | null;
  keep: HTMLElement | null;
  lastRemaining?: number;
  lastKeep?: number;
  lastTaken?: number;
  lastLost?: number;
};
type LiveBattleRefs = {
  clockNote: HTMLElement | null;
  ladder: HTMLElement | null;
  overflow: HTMLElement | null;
  lootRows: Map<string, LiveLootRowRef>;
  lastClockNote?: string;
  lastLadderDelta?: number;
  lastOverflowHide?: boolean;
  lastOverflowLost?: boolean;
};
type LiveRefs = {
  buildingListRows: { button: HTMLButtonElement; status: HTMLElement }[];
  heroTimers: HTMLElement[];
  helperTimers: HTMLElement[];
  helperJobTimes: HTMLElement[];
  heroGems: HTMLElement[];
  petTimers: HTMLElement[];
  petGems: HTMLElement[];
  nativeHeroCards: HeroCardRef[];
  legacyHeroCard: HeroCardRef | null;
  trayButtons: TrayButtonRef[];
  deployLabel: HTMLElement | null;
  liveBattle: LiveBattleRefs | null;
  resources: HTMLElement[];
  collectButton: HTMLElement | null;
  storageMeters: { kind: GemResource; bar: HTMLElement; fill: HTMLElement; topline: HTMLElement }[];
  obstacleTimes: HTMLElement[];
  upgrades: HTMLElement[];
  finishes: HTMLElement[];
  research: HTMLElement | null;
  researchCost: HTMLElement | null;
  boostTimers: HTMLElement[];
  armyCounts: HTMLElement[];
  armyCapacityButtons: HTMLElement[];
  siegeReserve: HTMLElement | null;
  contextJob: HTMLProgressElement | null;
  contextCollect: HTMLButtonElement | null;
  queue: HTMLElement | null;
  battleTimer: HTMLElement | null;
  battlePhase: HTMLElement | null;
  battlePrepFill: HTMLElement | null;
  destructionValue: HTMLElement | null;
  destructionFill: HTMLElement | null;
  battleStars: HTMLElement | null;
  loot: Map<string, HTMLElement>;
  lootBars: Map<string, HTMLElement>;
};
/** Sets text only when it differs, so unchanged values cost no DOM mutation. */
function setText(el: Element | null | undefined, text: string) {
  if (el && el.textContent !== text) el.textContent = text;
}
/** Horizontal fill as a compositor-only transform instead of a layout-triggering width. */
const fillScale = (percent: number) =>
  `scaleX(${(Math.max(0, Math.min(100, Number.isNaN(percent) ? 0 : percent)) / 100).toFixed(4)})`;
let campaignMapCache: string[] | null = null;
/** The minimap SVG, rendered once per stage into an image URL instead of inline DOM. */
export function campaignMapSource(index: number) {
  campaignMapCache ??= [];
  let url = campaignMapCache[index];
  if (url) return url;
  const v = NATIVE_CAMPAIGN[index];
  // Frame the village itself: early bases fill a few tiles of the 48-tile board. The square
  // view keeps at least 14 tiles so a one-building village still reads as a village.
  const shown = v.buildings.filter(([id]) => id !== 1000019);
  const size = (id: number) => NATIVE_COMBAT[id].size;
  const minX = Math.min(...shown.map(([, x]) => x + 2)),
    minY = Math.min(...shown.map(([, , y]) => y + 2)),
    maxX = Math.max(...shown.map(([id, x]) => x + 2 + size(id))),
    maxY = Math.max(...shown.map(([id, , y]) => y + 2 + size(id)));
  const side = shown.length ? Math.max(14, maxX - minX + 3, maxY - minY + 3) : 48;
  const left = shown.length ? (minX + maxX - side) / 2 : 0,
    top = shown.length ? (minY + maxY - side) / 2 : 0;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${left} ${top} ${side} ${side}"><rect x="${left}" y="${top}" width="${side}" height="${side}" fill="#637d43"/>${shown
    .map(
      ([id, x, y]) =>
        `<rect x="${x + 2}" y="${y + 2}" width="${NATIVE_COMBAT[id].size - 0.18}" height="${NATIVE_COMBAT[id].size - 0.18}" rx=".25" fill="${id === 1000010 ? '#b9ada0' : id === 1000001 || id === 1000017 || id === 1000069 ? '#f3c346' : '#e0cf97'}"/>`,
    )
    .join('')}</svg>`;
  url =
    typeof URL.createObjectURL === 'function' && typeof Blob === 'function'
      ? URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
      : `data:image/svg+xml,${encodeURIComponent(svg)}`;
  campaignMapCache[index] = url;
  return url;
}
const RECALL_CARD_ART = {
  superhog: 'assets/recall-cards/superhog.png',
  superrider: 'assets/recall-cards/superrider.png',
} as const;
type RepeatAttack = Pick<Battle, 'index' | 'catalog'> & { ladder: boolean };

type BattleLogReturn = { scroll: number; focus: FocusMark | null; launcher: FocusMark | null; recordId?: number; viewport: [number, number] };

export class HUD {
  private recallCardImages = new Map<string, HTMLImageElement>();
  private root: HTMLElement;
  private panel: Panel = null;
  private surrenderBattle?: Battle;
  private buildingListFilter = { query: '', category: 'All' as BuildingListCategory };
  private researchFilter = { open: false, query: '', family: 'all' as ArmyFamily };
  private researchWalletKey = '';
  onSharedPreviewShown: (kind: 'layout' | 'army') => void = () => {};
  private drawerPanel: Drawer = null;
  private armyReturn?:
    | {
        panel: 'campaign' | 'campaign-scout';
        focus: FocusMark | null;
        launcher: FocusMark | null;
        scoutScroll: number;
        scoutPrimary: boolean;
      }
    | ({ panel: 'battle-log' } & BattleLogReturn)
    | {
        panel: 'magic-items';
        previous: PanelReturn;
        trail: PanelReturn[];
        focus: FocusMark | null;
      };
  private repeatAttack?: RepeatAttack;
  private replayLogReturn?: BattleLogReturn;
  private tab = 'All';
  private shopTabScroll = new Map<string, number>();
  private renderedShopTab: string | null = null;
  /** The decoration whose Stash the context card is asking to confirm. */
  private stashConfirm: number | null = null;
  private heroCancelConfirm: HeroKind | null = null;
  private heroHallJump: HeroKind = 'king';
  private petHouseJump: PetKind = 'lassi';
  private journeyJump = -1;
  private superCancelConfirm: { kind: TroopKind; end: number } | null = null;
  private inspectedTroop: TroopKind = 'swordsman';
  private inspectedSpell: SpellKind = 'lightning';
  private inspectedSmithHero: HeroKind = 'king';
  private inspectedNativeItem = '';
  private nativeOrePurchase: OreReview | null = null;
  private presetNames = new Map<number, { name: string; preset: ArmyPreset | null }>();
  /** A shared layout link or code waiting to be copied into a slot (pasted or opened). */
  private layoutCode = '';
  private layoutReviewState?: Save;
  private layoutReviewSlots: string[] = [];
  private layoutShareTicket = 0;
  private sharedArmyCode = '';
  private sharedArmyCopy = false;
  private quickArmyOpenCurrent = false;
  private cookbookFilter: CookbookFilter = 'all';
  private cookbookCastleOpen = new Set<string>();
  private cookbookStripScroll = new Map<string, number>();
  private toastTimer?: ReturnType<typeof setTimeout>;
  private toastScope?: { battle: Battle | null; editing: boolean };
  private deferredResultToast?: string;
  private toastFrame = 0;
  private resultShown = false;
  private resultBattle?: Battle;
  private raf = false;
  private pressedActions = new Set<number>();
  /** Hold-to-repeat on Add and Remove: a short delay, then steady repeats until release. */
  private repeatTimer?: ReturnType<typeof setTimeout>;
  private repeatPointer: number | null = null;
  private repeatControl: HTMLElement | null = null;
  /** Releases from interrupted presses can still generate a browser click. */
  private cancelledActionPointers = new Set<number>();
  private repeatedClick = false;
  private startRepeat(control: HTMLElement, pointerId: number) {
    this.stopRepeat();
    this.repeatPointer = pointerId;
    this.repeatControl = control;
    const action = (control.dataset.action ?? control.dataset.add)!;
    const tick = () => {
      if (!control.isConnected || control.matches(':disabled')) return this.stopRepeat();
      this.repeatedClick = true;
      const [command, kind] = action.split(':');
      const m = this.model;
      if (
        (command === 'train' && !m.troopRoom(kind as TroopKind)) ||
        (command === 'brew' && !m.spellRoom(kind as SpellKind)) ||
        (command === 'remove-troop' && !m.state.army[kind as TroopKind]) ||
        (command === 'remove-spell' && !m.state.spells[kind as SpellKind])
      ) {
        this.repeatTimer = undefined;
        this.updateLive();
        return;
      }
      this.action(action);
      this.updateLive();
      this.repeatTimer = setTimeout(tick, 110);
    };
    this.repeatTimer = setTimeout(tick, 450);
  }
  private stopRepeat() {
    clearTimeout(this.repeatTimer);
    this.repeatTimer = undefined;
    this.repeatPointer = null;
    this.repeatControl = null;
    // The click that follows this release (if any) runs first; later clicks count again.
    if (this.repeatedClick) setTimeout(() => (this.repeatedClick = false), 0);
  }
  private renderPending = false;
  private modalMarkup = '';
  private hudMarkup = '';
  private hudBattle: Battle | null = null;
  private hudReplay: GameModel['replay'] = null;
  private contextMarkup = '';
  private lastPanel: Panel = null;
  private lastDrawer: Drawer = null;
  private focusBefore: FocusMark | null = null;
  /** The control that opened the current drawer, focused again when it closes. */
  private drawerLauncher: FocusMark | null = null;
  private drawerContextReturn: number | null = null;
  private drawerBefore: { panel: Drawer; left: number; top: number } | null = null;
  private panelTrail: PanelReturn[] = [];
  private shortfallReturn?: PanelReturn;
  private shortfallReview: ReturnType<typeof reviewShortfall> = null;
  private shortfallCandidate: ReturnType<typeof reviewShortfall> = null;
  private actionSource: HTMLElement | null = null;
  private dragging = false;
  private cancelDrawerDrag: (() => void) | null = null;
  private stopLiveTimer: (() => void) | undefined;
  private lastAnchorLeft = -1;
  private lastAnchorTop = -1;
  /** The card the last anchor position was written to; a rebuilt card must be placed again. */
  private anchorCard: HTMLElement | null = null;
  private observedAnchor: HTMLElement | null = null;
  private anchorResize?: ResizeObserver;
  private anchorWidth = 470;
  private anchorHeight = 120;
  private anchorFloor = 150;
  private anchorBottom = 0;
  private replayScrubPointer: number | null = null;
  private replayScrubSession: GameModel['replay'] = null;
  private replayRangeCancelled = false;
  /** When the replay slider last reported an input; the live clock leaves it alone briefly. */
  private replayInputAt = -Infinity;
  private rafId = 0;
  /** Which drawer the current #drawer markup shows, so an update does not replay its slide-in. */
  private renderedDrawer: Drawer = null;
  /** The pieces of the drawer markup now in the DOM. */
  private renderedDrawerParts: DrawerParts | null = null;
  private armyCardCache = new Map<string, { sig: string; html: string }>();
  private armyFillButtons: { el: HTMLButtonElement; action: string }[] | null = null;
  private lastLiveBattleRefs: LiveBattleRefs | null = null;
  private lastLiveBattleRef: Battle | null = null;
  private lastLiveBattleSig = '';
  /** Every document/window listener is registered against this and removed by destroy(). */
  private readonly listeners = new AbortController();
  /** Element references used by updateLive(); dropped whenever a region is rebuilt. */
  private liveRefs: LiveRefs | null = null;
  private infoActionMarkup = '';
  private builderMenuKey = '';
  private progressionJump = 0;
  private progressionOverviewKey = '';
  private progressionLadder: TownHallTier[] | null = null;
  private safeInsets: { top: number; right: number; bottom: number; left: number } | null = null;
  private readonly fullscreen = new Fullscreen();
  private fullscreenPending = false;
  private settingsRenderedState?: Save;
  private settingsRollbackAt?: number;
  /** The tracking plan (Eleanor product "Crown & Clan"); see src/analytics/game-analytics.ts. */
  private readonly analytics: GameAnalytics;
  private actionDepth = 0;
  private readonly hudEl: HTMLElement;
  private readonly contextEl: HTMLElement;
  private readonly drawerEl: HTMLElement;
  private readonly modalEl: HTMLElement;
  private readonly clouds: CloudTransition;
  private readonly starCalloutEl: HTMLElement;
  private readonly canvasPlaceEl: HTMLElement;
  private canvasPlacementBoxes: PlacementBox[] | null = null;
  private starCalloutTimer: number | null = null;
  private lastCountdownSec = -1;
  private hasRendered = false;
  constructor(
    private model: GameModel,
    private scene: VillageScene,
    private audio: AudioManager,
  ) {
    this.root = document.querySelector('#ui')!;
    this.analytics = new GameAnalytics(model);
    this.analytics.instrumentDeployments();
    this.root.innerHTML =
      `<div id="hud"></div><div id="star-callout" class="star-callout" aria-hidden="true" hidden></div><div id="canvas-place-actions" class="canvas-place-actions" hidden><button class="canvas-place-btn confirm" data-action="confirm-place" aria-label="Place here">${icon('Check', 20)}</button><button class="canvas-place-btn cancel" data-action="cancel" aria-label="Discard placement">${icon('X', 20)}</button></div><div id="coach-ring" aria-hidden="true" hidden></div><div id="coach-announcer" class="visually-hidden" aria-live="polite" aria-atomic="true"></div><div id="context"></div><div id="drawer"></div><div id="modal-root"></div><div id="toast" role="status" aria-live="polite"></div><div id="save-state" role="status" aria-live="polite" aria-atomic="true"></div><div id="map-announcer" class="visually-hidden" aria-live="polite"></div><button class="skip-link" data-action="buildings" aria-label="Open Buildings list (B)" aria-description="Press M separately to enter map cursor mode">Building list (B) · Map cursor: M</button><div id="safe-probe" aria-hidden="true"></div><input id="import-file" type="file" accept="application/json,.json" hidden><input id="import-replay-file" type="file" accept="application/json,.json" hidden>`;
    this.hudEl = this.root.querySelector<HTMLElement>('#hud')!;
    this.contextEl = this.root.querySelector<HTMLElement>('#context')!;
    this.drawerEl = this.root.querySelector<HTMLElement>('#drawer')!;
    this.modalEl = this.root.querySelector<HTMLElement>('#modal-root')!;
    this.starCalloutEl = this.root.querySelector<HTMLElement>('#star-callout')!;
    this.canvasPlaceEl = this.root.querySelector<HTMLElement>('#canvas-place-actions')!;
    this.scene.onGhostScreen = (point) => this.positionCanvasPlaceActions(point);
    this.clouds = new CloudTransition(this.root);
    const signal = this.listeners.signal;
    // A drawer/roster can scroll without a structural render. Keep the coach
    // ring on the visible target rather than leaving it on a clipped card.
    this.root.addEventListener('scroll', () => {
      if (!this.model.state.tutorial && !this.model.battle) this.markCoachTarget();
    }, { capture: true, passive: true, signal });
    this.root.addEventListener(
      'click',
      (e) => {
        if (e instanceof PointerEvent && this.cancelledActionPointers.delete(e.pointerId)) {
          e.preventDefault();
          return;
        }
        // An army portrait (data-add) adds as its tile's Add button does.
        const target = (e.target as HTMLElement).closest<HTMLElement>('[data-action], [data-add]');
        // A hold that already repeated its action has done the work of this click.
        if (this.repeatedClick) {
          this.repeatedClick = false;
          if (target?.hasAttribute('data-repeat')) return;
        }
        if (target && !(target as HTMLButtonElement).disabled) {
          this.audio.play('click');
          this.actionSource = target;
          try {
            this.action((target.dataset.action ?? target.dataset.add)!);
          } finally {
            this.actionSource = null;
          }
        }
      },
      { signal },
    );
    this.root.addEventListener(
      'pointerdown',
      (e) => {
        this.cancelledActionPointers.delete(e.pointerId);
        const target = e.target as HTMLElement;
        if (
          target.closest('[data-action], [data-add]') ||
          target.matches('#effects-volume, #music-volume')
        )
          this.pressedActions.add(e.pointerId);
        const repeat = target.closest<HTMLElement>('[data-repeat]');
        if (repeat && !repeat.matches(':disabled') && e.isPrimary)
          this.startRepeat(repeat, e.pointerId);
        if (
          target.id === 'replay-progress' &&
          !target.matches(':disabled') &&
          this.model.replay &&
          this.replayScrubPointer === null
        ) {
          this.replayScrubPointer = e.pointerId;
          this.replayScrubSession = this.model.replay;
          this.replayRangeCancelled = false;
          this.model.pauseReplayForScrub();
        }
        const card = target.closest<HTMLElement>('[data-drag]');
        // The price button is a tap target; everything else on the tile is a drag handle.
        if (card && !target.closest('button') && e.isPrimary)
          this.beginDrawerDrag(card.dataset.drag as BuildingKind, e);
      },
      { signal },
    );
    let scrubChanged = false;
    const finishScrub = (event?: PointerEvent) => {
      if (this.replayScrubPointer === null || (event && event.pointerId !== this.replayScrubPointer))
        return;
      const commit = scrubChanged && event?.type === 'pointerup' &&
        this.replayScrubSession === this.model.replay;
      const progress = this.hudEl.querySelector<HTMLInputElement>('#replay-progress');
      if (!commit && event?.type !== 'pointerup') {
        this.replayRangeCancelled = true;
        if (progress) {
          // Detach while the old pointer identity is still active. Native change
          // events fired during or after detachment cannot commit the cancelled drag.
          const focused = document.activeElement === progress;
          const replacement = progress.cloneNode(true) as HTMLInputElement;
          progress.replaceWith(replacement);
          if (focused) replacement.focus({ preventScroll: true });
          this.liveRefs = null;
        }
      }
      this.replayScrubPointer = null;
      this.replayScrubSession = null;
      scrubChanged = false;
      if (commit && progress) {
        this.model.pauseReplayForScrub();
        this.model.seekReplay(Number(progress.value));
      } else this.replayInputAt = -Infinity;
      this.scheduleRender();
    };
    document.addEventListener('pointerup', finishScrub, { signal });
    document.addEventListener('pointercancel', finishScrub, { signal });
    const releaseAction = (e: PointerEvent) => {
      if (e.pointerId === this.repeatPointer) this.stopRepeat();
      this.pressedActions.delete(e.pointerId);
      if (e.type === 'pointercancel') this.cancelledActionPointers.delete(e.pointerId);
      // The browser dispatches click after pointerup; render on the next frame.
      if (!this.pressedActions.size && this.renderPending) this.scheduleRender();
    };
    document.addEventListener('pointerup', releaseAction, { signal });
    document.addEventListener('pointercancel', releaseAction, { signal });
    const cancelActions = () => {
      finishScrub();
      this.stopRepeat();
      for (const pointer of this.pressedActions) this.cancelledActionPointers.add(pointer);
      this.pressedActions.clear();
      this.cancelDrawerDrag?.();
      if (this.renderPending) this.scheduleRender();
    };
    window.addEventListener('blur', cancelActions, { signal });
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) cancelActions();
      },
      { signal },
    );
    window.addEventListener(
      'resize',
      () => {
        const scrubbing = this.replayScrubPointer !== null;
        // A touch released after reflow can still deliver a click to its original control.
        cancelActions();
        if (scrubbing) {
          this.replayInputAt = -Infinity;
          this.updateLive();
        }
        this.safeInsets = null;
        this.canvasPlacementBoxes = null;
        this.positionCanvasPlaceActions(this.scene.ghostScreenPoint());
        // Narrowing the viewport can leave the selected deployment card offscreen.
        // Move only the tray, keeping both the selection and the battlefield in place.
        const tray = this.hudEl.querySelector<HTMLElement>('.deploy-tray .army-tray');
        const selected = tray?.querySelector('.troop-card.selected:not(:disabled)');
        if (tray && selected) {
          const start = tray.getBoundingClientRect().left + tray.clientLeft;
          const end = start + tray.clientWidth;
          const { left, right } = selected.getBoundingClientRect();
          if (left < start) tray.scrollLeft += left - start;
          else if (right > end) tray.scrollLeft += right - end;
        }
        // The card's size and the HUD floor are measured again on the next frame.
        this.anchorCard = null;
        this.markCoachTarget();
        this.scheduleToastPosition();
      },
      { signal },
    );
    this.root.addEventListener(
      'change',
      (e) => {
        const t = e.target as HTMLInputElement;
        if (this.panel === 'buildings' && t.id === 'building-category')
          this.setBuildingListFilter(t);
        if (this.panel === 'magic-items' && t.id === 'magic-item-jump' && validMagicItem(t.value))
          this.magicItemJump = t.value;
        if (this.panel === 'research' && t.id === 'research-family') {
          this.researchFilter.family = t.value as ArmyFamily;
          this.patchResearchFilter(true);
        }
        if (this.panel === 'cookbook' && t.id === 'cookbook-filter') {
          this.cookbookFilter = t.value as CookbookFilter;
          this.patchCookbookFilter(true);
        }
        if (
          this.panel === 'heroes' &&
          t.id === 'hero-hall-jump' &&
          HERO_KINDS.includes(t.value as HeroKind)
        )
          this.heroHallJump = t.value as HeroKind;
        if (this.panel === 'pets' && t.id === 'pet-house-jump' && validPet(t.value)) this.petHouseJump = t.value;
        if (this.panel === 'journey' && t.id === 'journey-jump') this.journeyJump = Number(t.value);
        if (this.panel === 'progression' && t.id === 'progression-jump')
          this.jumpToProgressionTier(Number(t.value));
        if (this.panel === 'starter' && t.id === 'starter-reward-jump')
          this.focusStarterTier(Number(t.value));
        if (this.panel === 'starter' && t.id === 'starter-group-jump')
          this.focusStarterGroup(Number(t.value));
        if (t.id === 'import-file' && t.files?.[0]) void this.import(t.files[0]);
        if (t.id === 'import-replay-file' && t.files?.[0]) void this.importReplay(t.files[0]);
        if (t.id === 'replay-progress') {
          if (!this.model.replay || this.hudReplay !== this.model.replay ||
              t !== this.hudEl.querySelector('#replay-progress') || this.replayRangeCancelled) {
            this.replayInputAt = -Infinity;
            this.patchReplayUI();
            return;
          }
          // Mobile range controls can emit change while a finger is still down.
          if (this.replayScrubPointer !== null) scrubChanged = true;
          else {
            this.model.pauseReplayForScrub();
            this.model.seekReplay(Number(t.value));
          }
        }
        if ((t.id === 'effects-volume' || t.id === 'music-volume') && this.settingsInputCurrent(t)) {
          this.model.changed();
          this.analytics.volumeChanged(t.id, Number(t.value));
        }
        if (t.id === 'army-search' && this.drawerPanel === 'army')
          this.analytics.armySearched(t.value, this.drawerEl.querySelectorAll('.army-tile').length);
      },
      { signal },
    );
    this.root.addEventListener('toggle', (e) => {
      const target = e.target;
      if (target instanceof HTMLDetailsElement && target.id === 'quick-current-composition')
        this.quickArmyOpenCurrent = target.open;
      if (target instanceof HTMLDetailsElement && target.dataset.cookbookCastle) {
        if (target.open) this.cookbookCastleOpen.add(target.dataset.cookbookCastle);
        else this.cookbookCastleOpen.delete(target.dataset.cookbookCastle);
      }
    }, { capture: true, signal });
    this.root.addEventListener(
      'input',
      (e) => {
        const t = e.target as HTMLInputElement;
        if (
          this.panel === 'buildings' &&
          (t.id === 'building-search' || t.id === 'building-category')
        ) {
          this.setBuildingListFilter(t);
          return;
        }
        if (this.panel === 'research' && t.id === 'research-search') {
          this.researchFilter.query = t.value.slice(0, 64);
          this.patchResearchFilter(true);
          return;
        }
        if (t.id === 'effects-volume' || t.id === 'music-volume') {
          if (!this.settingsInputCurrent(t)) return;
          const key = t.id === 'effects-volume' ? 'effectsVolume' : 'musicVolume';
          const percent = Math.max(0, Math.min(100, Number(t.value)));
          this.model.state.settings[key] = percent / 100;
          this.audio[key] = percent / 100;
          setText(this.root.querySelector(`#${t.id}-value`), `${percent}%`);
          const on =
            key === 'effectsVolume'
              ? this.model.state.settings.sound
              : this.model.state.settings.music;
          t.setAttribute('aria-valuetext', `${percent} percent${on ? '' : ', muted'}`);
          this.model.changed(true);
        }
        if (t.id === 'alchemy-amount') {
          this.alchemyAmount = Number(t.value);
          this.patchAlchemy();
        }
        if (t.id === 'replay-progress' && this.model.replay) {
          if (this.hudReplay !== this.model.replay ||
              t !== this.hudEl.querySelector('#replay-progress') || this.replayRangeCancelled) {
            this.replayInputAt = -Infinity;
            this.patchReplayUI();
            return;
          }
          // Keep the slider mounted while the pointer or keyboard changes its value.
          this.model.pauseReplayForScrub();
          if (this.replayScrubPointer !== null) scrubChanged = true;
          this.replayInputAt = performance.now();
          const time = document.querySelector('#replay-time');
          if (time)
            time.textContent = `${clock(Number(t.value))} / ${clock(this.model.replay.duration)}`;
          t.setAttribute('aria-valuetext', `${clock(Number(t.value))} of ${clock(this.model.replay.duration)}`);
          const status = document.querySelector('.replay-status strong');
          if (status) status.textContent = this.replayView()?.status ?? '';
        }
        if (t.id.startsWith('preset-name-')) {
          const slot = Number(t.id.slice('preset-name-'.length));
          const preset = this.model.state.armyPresets?.[slot] ?? null;
          this.presetNames.set(slot, { name: t.value, preset });
          setText(this.root.querySelector(`#preset-name-note-${slot}`), quickArmyNameNote(slot, preset, t.value));
        }
        if (t.id === 'army-code') {
          this.sharedArmyCode = t.value;
          this.sharedArmyCopy = false;
          this.patchSharedArmyPreview();
        }
        if (t.id === 'layout-code') {
          this.layoutCode = t.value;
          this.layoutShareTicket++;
          this.patchLayoutImport();
        }
        if (t.id === 'campaign-filter' && CAMPAIGN_FILTERS.includes(t.value as CampaignFilter)) {
          this.campaignFilter = t.value as CampaignFilter;
          this.render();
          this.modalEl.querySelector('.campaign-list')?.scrollTo(0, 0);
        }
        if (t.id === 'campaign-section' && t.value) {
          const index = Number(t.value);
          if (Number.isInteger(index) && index >= 0 && index < NATIVE_CAMPAIGN.length) {
            this.revealCampaignStage(index);
            this.analytics.campaignJumped(index);
          }
          const picker = this.modalEl.querySelector<HTMLSelectElement>('#campaign-section');
          if (picker) picker.value = '';
        }
        if (t.id === 'army-search' || t.id === 'army-show' || t.id === 'army-family') {
          if (t.id === 'army-search') this.armyFilter.query = t.value.slice(0, 40);
          else if (t.id === 'army-show') this.armyFilter.show = t.value as ArmyShow;
          else this.armyFilter.family = t.value as ArmyFamily;
          this.render();
          this.resetArmyScroll();
          if (t instanceof HTMLSelectElement)
            this.analytics.armyFiltered(t.id, t.value, t.selectedOptions[0]?.textContent?.trim() ?? '');
        }
      },
      { signal },
    );
    document.addEventListener('keydown', (e) => this.keydown(e), { signal });
    model.onChange = (passive) => {
      // A refused price the client would offer to complete with gems asks first.
      if (model.shortfall && this.panel !== 'shortfall') return this.show('shortfall');
      return passive ? this.updateLive() : this.scheduleRender();
    };
    watchOfflineStatus(() => {
      if (this.panel === 'settings') this.scheduleRender();
    });
    // The browser's own gestures (back, swipe, Escape) leave full screen too.
    this.fullscreen.watch(() => {
      if (this.panel === 'settings') this.scheduleRender();
    }, signal);
    model.onToast = (m) => this.toast(m);
    model.onBattlePlacement = (spell) => {
      const warning = this.root.querySelector('#toast.show')?.textContent;
      if (
        warning === DEPLOYMENT_BOUNDARY_WARNING ||
        warning === SPELL_BOUNDARY_WARNING ||
        warning === BATTLE_READY_RETRY
      )
        this.toast('');
      if (!spell || model.battle?.spells[spell] !== 0) return;
      const action = model.activeSpell
        ? `spell:${model.activeSpell}`
        : !model.activeHero && !model.activeHeroKind &&
          model.troopSelected && model.troopRemaining(model.activeTroop) > 0
          ? `troop:${model.activeTroop}`
          : null;
      if (!action) return;
      const tray = this.hudEl.querySelector('.deploy-tray .army-tray');
      const card = tray?.querySelector<HTMLElement>(`[data-action="${action}"]`);
      if (!tray || !card) return;
      // Revealing an offscreen selection does not move a tray that already shows it.
      const visible = tray.getBoundingClientRect();
      const next = card.getBoundingClientRect();
      if (next.right <= visible.left || next.left >= visible.right)
        card.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    };
    scene.onSelect = () => {
      this.panel = null;
      this.drawerPanel = null;
      this.render();
    };
    scene.onVillageObject = (opens) => {
      if (model.battle) return;
      if (opens === 'trader') return this.show('trader');
      // The Super Troop building lists the boosts: the army's Super troops.
      this.panel = null;
      this.armyFilter = { query: '', show: 'all', family: 'super' };
      if (this.drawerPanel === 'army') {
        this.render();
        this.resetArmyScroll();
      } else this.showDrawer('army');
    };
    this.render();
    this.stopLiveTimer = visibleInterval(() => this.updateLive(), 250);
    this.trackAnchor();
  }
  destroy() {
    this.campaignMapObserver?.disconnect();
    this.anchorResize?.disconnect();
    this.stopRepeat();
    this.cancelDrawerDrag?.();
    this.stopLiveTimer?.();
    if (this.raf) cancelAnimationFrame(this.rafId);
    this.raf = false;
    this.listeners.abort();
    cancelAnimationFrame(this.toastFrame);
    this.clearStarCallout();
    this.clouds.destroy();
    this.scene.events?.off(Phaser.Scenes.Events.POST_UPDATE, this.positionContext, this);
  }
  private showStarCallout(stars: number) {
    this.clearStarCallout();
    if (stars < 1 || stars > 3) return;
    const label = stars === 1 ? 'VICTORY!' : stars === 2 ? '2 STARS!' : '3 STARS!';
    this.starCalloutEl.dataset.stars = String(stars);
    this.starCalloutEl.innerHTML = `<div class="star-callout-stars">${clashStarsMarkup(stars, 3, 44)}</div><b>${label}</b>`;
    this.starCalloutEl.hidden = false;
    void this.starCalloutEl.offsetWidth;
    this.starCalloutEl.classList.add('show');
    this.audio.playStar(stars);
    this.starCalloutTimer = window.setTimeout(
      () => this.clearStarCallout(),
      this.model.reducedMotion ? 900 : 1550,
    );
  }
  private positionCanvasPlaceActions(point: { x: number; y: number; valid: boolean } | null) {
    if (!point || this.model.battle || this.panel || this.drawerPanel || this.dragging) {
      if (!this.canvasPlaceEl.hidden) this.canvasPlaceEl.hidden = true;
      return;
    }
    this.patchPlacementStatus();
    const safe = this.insets();
    // Measure fixed chrome on structural/size changes, not on every ghost frame.
    this.canvasPlacementBoxes ??= Array.from(this.root.querySelectorAll<HTMLElement>(
      '#hud button,.player-hud,.village-status,.resources,.left-tools,.right-tools,.bottom-left,.bottom-right,.bottom-center,.editor-heading,.editor-camera,.edit-toolbar,.placement-banner,.coach-banner',
    )).flatMap((element) => {
      const rect = element.getBoundingClientRect();
      return rect.width && rect.height && getComputedStyle(element).visibility === 'visible'
        ? [{ left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom }]
        : [];
    });
    const next = floatingPlacementPosition({
      left: safe.left + 8, top: safe.top + 8,
      right: innerWidth - safe.right - 8, bottom: innerHeight - safe.bottom - 8,
    }, this.canvasPlacementBoxes, point);
    if (!next) {
      // Tap/drop, keyboard placement and the main Cancel action remain usable.
      this.canvasPlaceEl.hidden = true;
      return;
    }
    this.canvasPlaceEl.style.left = `${Math.round(next.x)}px`;
    this.canvasPlaceEl.style.top = `${Math.round(next.y)}px`;
    const confirmBtn = this.canvasPlaceEl.querySelector<HTMLButtonElement>('.confirm');
    if (confirmBtn) confirmBtn.disabled = !point.valid || !!this.placementBlocker();
    if (this.canvasPlaceEl.hidden) this.canvasPlaceEl.hidden = false;
  }
  private clearStarCallout() {
    if (this.starCalloutTimer !== null) {
      window.clearTimeout(this.starCalloutTimer);
      this.starCalloutTimer = null;
    }
    this.starCalloutEl.classList.remove('show');
    delete this.starCalloutEl.dataset.stars;
    this.starCalloutEl.hidden = true;
  }
  private scheduleRender() {
    if (this.raf) return;
    this.raf = true;
    this.rafId = requestAnimationFrame(() => {
      this.raf = false;
      this.render();
    });
  }
  /** Keeps the building card pinned to its building while the camera moves. */
  private trackAnchor() {
    // Reposition on Phaser's post-update, in the same frame after the camera
    // moved. A standalone rAF loop races Phaser's own frame and trails by one.
    // The HUD is built before Phaser boots the scene, so `events` may not exist yet.
    this.scene.whenBooted(() => {
      this.positionContext();
      this.scene.events.on(Phaser.Scenes.Events.POST_UPDATE, this.positionContext, this);
    });
  }
  /** env(safe-area-inset-*) in pixels, read from a probe element and refreshed on resize. */
  private insets() {
    if (!this.safeInsets) {
      const probe = this.root.querySelector<HTMLElement>('#safe-probe');
      const style = probe ? getComputedStyle(probe) : null;
      const px = (v?: string) => parseFloat(v ?? '') || 0;
      this.safeInsets = {
        top: px(style?.paddingTop),
        right: px(style?.paddingRight),
        bottom: px(style?.paddingBottom),
        left: px(style?.paddingLeft),
      };
    }
    return this.safeInsets;
  }
  positionContext() {
    const card = this.contextEl.querySelector<HTMLElement>('.building-context[data-anchor]');
    if (card !== this.observedAnchor) {
      this.anchorResize?.disconnect();
      this.observedAnchor = card;
      if (card && typeof ResizeObserver !== 'undefined') {
        this.anchorResize ??= new ResizeObserver(() => {
          this.anchorCard = null;
          this.positionContext();
        });
        this.anchorResize.observe(card);
      }
    }
    if (!card) {
      this.anchorCard = null;
      this.lastAnchorLeft = -1;
      this.lastAnchorTop = -1;
      return;
    }
    // #context is rebuilt with innerHTML: a new card has no inline position yet. Its size and
    // the HUD floor are measured once per card (and per resize): reading them every frame
    // right after the previous frame's position write forced a layout per frame while panning.
    const boundedByEditor = this.model.editing || card.dataset.wallRow === 'true';
    if (card !== this.anchorCard) {
      this.anchorCard = card;
      this.lastAnchorLeft = -1;
      this.lastAnchorTop = -1;
      if (boundedByEditor) {
        const header = this.hudEl.querySelector('.editor-header')?.getBoundingClientRect();
        const toolbar = this.hudEl.querySelector('.edit-toolbar')?.getBoundingClientRect();
        this.anchorFloor = (header?.bottom ?? Math.max(12, this.insets().top)) + 8;
        this.anchorBottom = (toolbar?.top ?? innerHeight - Math.max(12, this.insets().bottom)) - 8;
        card.style.maxHeight = `${Math.max(44, this.anchorBottom - this.anchorFloor)}px`;
      } else {
        card.style.removeProperty('max-height');
        this.anchorFloor =
          card.classList.contains('wall-context') ||
          card.classList.contains('selected-building') ||
          card.classList.contains('world-object-context')
            ? Math.max(
                window.innerHeight > 550 ? 125 : 64,
                (document.querySelector('.resources')?.getBoundingClientRect().bottom ?? 0) + 8,
                (document.querySelector('.player-hud')?.getBoundingClientRect().bottom ?? 0) + 8,
              )
            : 150;
      }
      this.anchorWidth = card.offsetWidth || 470;
      this.anchorHeight = card.offsetHeight || 120;
    }
    const b = this.model.state.buildings.find((v) => v.id === Number(card.dataset.anchor));
    const o = this.model.selectedObstacle;
    const decoration = this.model.selectedDecoration;
    if (!b && !o && !decoration) return;
    const target = b ?? o ?? decoration!;
    const size = b
      ? BUILDINGS[b.kind].size
      : o
        ? OBSTACLES[o.kind].size
        : DECORATIONS[decoration!.kind].size;
    const p = this.scene.screenFor(target.x + size / 2, target.y + size / 2);
    const width = this.anchorWidth,
      height = this.anchorHeight;
    const inset = this.insets();
    const edgeLeft = Math.max(12, inset.left),
      edgeRight = Math.max(12, inset.right),
      edgeBottom = Math.max(12, inset.bottom);
    const left = Math.min(
      Math.max(width / 2 + edgeLeft, p.x),
      window.innerWidth - width / 2 - edgeRight,
    );
    const hudFloor = this.anchorFloor;
    const minTop = boundedByEditor
      ? hudFloor
      : Math.min(
          hudFloor,
          Math.max(Math.max(8, inset.top), window.innerHeight - height - edgeBottom),
        );
    const maxTop = Math.max(
      minTop,
      boundedByEditor
        ? this.anchorBottom - height
        : window.innerHeight -
            height -
            (window.innerHeight >= 650 ? 150 + inset.bottom : edgeBottom),
    );
    const top = Math.min(Math.max(minTop, p.y - height - 62), maxTop);
    const leftPx = Math.round(left);
    const topPx = Math.round(top);
    // offsetWidth/offsetHeight force layout: skip style writes when pinned position is unchanged.
    if (leftPx === this.lastAnchorLeft && topPx === this.lastAnchorTop) return;
    this.lastAnchorLeft = leftPx;
    this.lastAnchorTop = topPx;
    card.style.left = `${leftPx}px`;
    card.style.top = `${topPx}px`;
  }
  toast(message: string) {
    if (message && this.model.battle?.finished && !this.model.replay) {
      this.deferredResultToast = message;
      return;
    }
    const el = document.querySelector<HTMLElement>('#toast')!;
    this.toastScope = message ? { battle: this.model.battle, editing: this.model.editing } : undefined;
    el.textContent = message;
    el.classList.toggle('show', !!message);
    clearTimeout(this.toastTimer);
    if (message) this.toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
    this.scheduleToastPosition();
  }
  private scheduleToastPosition() {
    cancelAnimationFrame(this.toastFrame);
    this.toastFrame = requestAnimationFrame(() => positionHudToast(this.root, this.insets()));
  }
  private saveOk: boolean | undefined;
  setSaveState(ok: boolean) {
    if (ok === this.saveOk) return;
    this.saveOk = ok;
    document.querySelector('#save-state')!.textContent = ok
      ? ''
      : 'Saving is unavailable. Export in Settings.';
    const current = this.modalEl.querySelector<HTMLElement>('[data-settings-save-state]');
    if (current) {
      const view = settingsSaveStatus(ok);
      current.dataset.settingsSaveState = view.state;
      setText(current.querySelector('strong'), view.title);
      setText(current.querySelector('p'), view.detail);
    }
  }
  /** Keeps the campaign list's position for the next time it opens. */
  private rememberCampaign() {
    if (this.panel !== 'campaign') return;
    const list = this.modalEl.querySelector<HTMLElement>('.campaign-list');
    if (list) this.campaignScroll = list.scrollTop;
  }
  /** The next village worth attacking: the first open one without a star, else short of three. */
  private nextCampaignStage() {
    const stars = this.model.state.nativeCampaign?.stars ?? [];
    const open = NATIVE_CAMPAIGN.map((_, i) => i).filter(
      (i) => this.model.campaignOpen(i) && !campaignPending(i),
    );
    return open.find((i) => !stars[i]) ?? open.find((i) => (stars[i] ?? 0) < 3) ?? null;
  }
  private revealCampaignStage(index: number) {
    if (!this.modalEl.querySelector(`#campaign-stage-${index}`)) {
      this.campaignFilter = 'all';
      this.render();
    }
    this.scrollToStage(index, true);
  }
  /** Opens the list where the player left it, or at the next village on a first visit. */
  private positionCampaign() {
    const list = this.modalEl.querySelector<HTMLElement>('.campaign-list');
    if (!list) return;
    if (this.campaignScroll !== null) list.scrollTop = this.campaignScroll;
    else this.scrollToStage(this.nextCampaignStage(), false);
  }
  private scrollToStage(index: number | null, focus: boolean) {
    if (index === null) return;
    const card = this.modalEl.querySelector<HTMLElement>(`#campaign-stage-${index}`);
    const list = this.modalEl.querySelector<HTMLElement>('.campaign-list');
    if (!card || !list) return;
    list.scrollTop += card.getBoundingClientRect().top - list.getBoundingClientRect().top - 8;
    if (!focus) return;
    const attack =
      card.querySelector<HTMLButtonElement>('[data-action^="attack:"]:enabled') ??
      card.querySelector<HTMLButtonElement>('[data-action^="campaign-scout:"]');
    if (!attack) return;
    // Even a locked destination can be inspected; reveal the exact enabled control.
    const viewport = list.getBoundingClientRect(),
      bounds = attack.getBoundingClientRect();
    if (bounds.bottom > viewport.bottom) list.scrollTop += bounds.bottom - viewport.bottom;
    else if (bounds.top < viewport.top) list.scrollTop += bounds.top - viewport.top;
    attack.focus({ preventScroll: true });
  }
  private modalScrollBody() {
    return (
      this.modalEl.querySelector('.troop-info-scroll') ?? this.modalEl.querySelector('.result-summary') ?? this.modalEl.querySelector('.modal-body')
    );
  }
  private capturePanel(panel: NonNullable<Panel>): PanelReturn {
    const body = this.modalScrollBody();
    return {
      panel,
      scroll: [body?.scrollLeft ?? 0, body?.scrollTop ?? 0],
      focus: focusMark(this.actionSource ?? document.activeElement),
      selected: this.model.selected,
      smithHero: panel === 'trader-equipment' ? this.inspectedSmithHero : undefined,
    };
  }
  private restorePanel(previous: PanelReturn) {
    if (previous.smithHero) this.inspectedSmithHero = previous.smithHero;
    this.model.selected =
      previous.selected !== null &&
      this.model.state.buildings.some((building) => building.id === previous.selected)
        ? previous.selected
        : null;
    this.show(previous.panel, true);
    this.modalScrollBody()?.scrollTo(...previous.scroll);
    restoreFocusMark(previous.focus);
    if (
      previous.panel === 'achievements' &&
      previous.focus?.action === 'starter' &&
      !this.modalEl.querySelector('[data-action="starter"]')
    )
      this.modalEl
        .querySelector<HTMLElement>('[data-action="achievement-jump:awards"]')
        ?.focus({ preventScroll: true });
    if (
      previous.panel === 'trader' &&
      previous.focus?.action?.startsWith('trader-manage:') &&
      !this.modalEl.querySelector(`[data-action="${previous.focus.action}"]`)
    )
      this.focusTraderDeal(previous.focus.action.slice('trader-manage:'.length));
  }
  private panelBack() {
    const previous = this.panelTrail.pop();
    if (previous && !this.model.battle) this.restorePanel(previous);
  }
  private show(panel: Panel, returning = false) {
    if (this.applyingVillage && panel !== 'import-confirm') return;
    if (this.panel !== panel) this.backupImportTicket++;
    if (this.panel === 'layouts' || panel === 'layouts') this.layoutShareTicket++;
    if (panel === 'surrender') {
      const battle = this.model.battle;
      if (!battle?.started || battle.finished || this.model.replay) return;
      this.surrenderBattle = battle;
    } else if (this.panel === 'surrender') this.surrenderBattle = undefined;
    if (panel === 'starter' && this.panel !== panel && !returning) {
      this.starterReceipt = undefined;
      this.starterRewardJump = 0;
      this.starterGroupJump = this.model.townhallLevel;
      this.starterDisplayedGrants.clear();
    }
    if (panel === 'achievements' && this.panel !== panel && !returning) {
      this.achievementReceipt = undefined;
      this.bonusReceipt = undefined;
    }
    if (panel === 'treasury' && this.panel !== panel && !returning)
      this.treasuryReceipt = undefined;
    if (panel === 'progression' && this.panel !== panel && !returning) this.progressionJump = 0;
    if (panel === 'research' && this.panel !== panel && !returning)
      this.researchFilter = { open: false, query: '', family: 'all' };
    if (panel === 'buildings' && this.panel !== panel)
      this.buildingListFilter = { query: '', category: 'All' };
    if (!returning && panel !== this.panel) {
      const parent = this.panel;
      if (
        panel &&
        parent &&
        this.actionSource &&
        this.modalEl.contains(this.actionSource) &&
        PANEL_DETAIL_LINKS[parent]?.includes(panel)
      ) {
        // A reciprocal link returns to the earlier view instead of building
        // an unbounded history when moving between related market pages.
        const ancestor = this.panelTrail.findIndex((entry) => entry.panel === panel);
        if (ancestor >= 0) {
          const previous = this.panelTrail[ancestor];
          this.panelTrail.length = ancestor;
          this.restorePanel(previous);
          return;
        }
        this.panelTrail.push(this.capturePanel(parent));
      } else if (panel !== 'shortfall') {
        this.panelTrail = [];
      }
    }
    this.superCancelConfirm = null;
    if (panel !== 'heroes') this.heroCancelConfirm = null;
    if (panel !== 'blacksmith') this.nativeOrePurchase = null;
    this.rememberCampaign();
    this.shortfallReturn =
      panel === 'shortfall' &&
      this.panel &&
      SHORTFALL_RETURN_PANELS.has(this.panel) &&
      !this.model.battle
        ? this.capturePanel(this.panel)
        : undefined;
    // Capture the displayed terms before the dialog can receive another model tick.
    this.shortfallReview = panel === 'shortfall' ? reviewShortfall(this.model) : null;
    this.shortfallCandidate = null;
    // Another panel replaces an unanswered gem offer.
    if (panel !== 'shortfall') this.model.shortfall = null;
    // A direct contextual route (including a resource offer) must return to
    // the same selected building or wall group. No placement is in progress
    // when this card supplies the launcher, so cancellation is unnecessary.
    const fromBuildingContext = !!(
      this.actionSource?.closest(
        '.selected-building, .wall-context, .obstacle-context:not(.decoration-context)',
      ) &&
      this.contextEl.contains(this.actionSource) &&
      this.model.selected !== null &&
      !this.model.placement &&
      !this.model.wallMove
    );
    const preserveSelection =
      returning ||
      panel === 'info' ||
      (panel === 'heroes' && this.actionSource?.id === 'hero-hall-heroes');
    const selected = this.model.selected;
    // Mouse/touch activation does not necessarily focus a button (notably in
    // WebKit). Remember the actual launcher before cancellation can redraw it.
    if (panel && !this.panel) {
      this.focusBefore = focusMark(this.actionSource ?? document.activeElement);
      const body = document.querySelector('.drawer-body');
      this.drawerBefore = this.drawerPanel
        ? { panel: this.drawerPanel, left: body?.scrollLeft ?? 0, top: body?.scrollTop ?? 0 }
        : null;
    }
    this.panel = panel;
    if (panel) {
      this.drawerPanel = null;
      const keepMapSelection =
        panel === 'buildings' &&
        !this.model.battle &&
        !this.model.placement &&
        !this.model.decorationPlacement &&
        this.model.movingObstacle === null &&
        !this.model.wallMove &&
        !this.model.holdingBuildingForEdit;
      if (panel === 'surrender') {
        // Interrupt a held pointer without clearing the player's current deployment selection.
        this.scene.interruptDeploymentInput();
      } else if (!fromBuildingContext && !keepMapSelection) {
        this.model.cancel();
        if (preserveSelection) this.model.selected = selected;
      }
    }
    this.render();
    if (!this.model.battle) {
      if (panel === 'layouts') this.onSharedPreviewShown('layout');
      if (panel === 'army-presets') this.onSharedPreviewShown('army');
    }
  }
  private closePanel() {
    if (this.applyingVillage) return;
    this.backupImportTicket++;
    if (this.panel === 'layouts') this.layoutShareTicket++;
    if (this.panel === 'surrender') this.surrenderBattle = undefined;
    const closingBuildings = this.panel === 'buildings';
    const closingShortfall = this.panel === 'shortfall';
    const treasureReturn = this.panel === 'treasure' ? this.treasureConfirm : null;
    if (this.panel === 'merge-confirm' && this.pendingMerge) {
      this.cancelMergePreview();
      return;
    }
    if (this.panel === 'recipe-confirm') {
      this.returnToRecipe();
      return;
    }
    if (this.panel === 'import-confirm') {
      this.action('import-cancel');
      return;
    }
    if (this.panel === 'blacksmith') this.nativeOrePurchase = null;
    this.superCancelConfirm = null;
    this.heroCancelConfirm = null;
    this.rememberCampaign();
    if (this.panel === 'shortfall') {
      const previous = this.shortfallReturn;
      this.shortfallReturn = undefined;
      this.shortfallReview = null;
      this.shortfallCandidate = null;
      this.model.dismissShortfall();
      if (
        previous &&
        !this.model.battle &&
        !this.model.placement &&
        !this.model.decorationPlacement &&
        (previous.panel !== 'info' ||
          this.model.state.buildings.some((building) => building.id === previous.selected))
      ) {
        this.restorePanel(previous);
        if (
          previous.panel === 'heroes' &&
          previous.focus?.action?.startsWith('hero-upgrade:') &&
          !this.modalEl.querySelector(`[data-action="${previous.focus.action}"]:enabled`)
        ) {
          const kind = previous.focus.action.split(':')[1] as HeroKind;
          this.focusHeroCard(kind, `hero-finish:${kind}`);
        }
        if (
          previous.panel === 'pets' &&
          previous.focus?.action?.startsWith('pet-resource-review:') &&
          !this.modalEl.querySelector(`[data-action="${previous.focus.action}"]:enabled`)
        ) {
          const kind = previous.focus.action.split(':')[1] as PetKind;
          this.focusPetCard(
            kind,
            this.model.petProgress.research?.kind === kind ? 'pet-finish' : `pet-research:${kind}`,
          );
        }
        if (previous.panel === 'crafting' && previous.focus?.action?.startsWith('craft-module:')) {
          const [kind, module] = previous.focus.action.slice('craft-module:'.length).split('-');
          if (validCraftedKind(kind))
            this.focusCraftModule(kind, Number(module), previous.focus.action);
        }
        if (
          previous.panel === 'merge-confirm' &&
          (!this.modalEl.contains(document.activeElement) ||
            !this.modalEl.querySelector('[data-action="merge-confirm"]:enabled'))
        )
          this.modalEl
            .querySelector<HTMLElement>('[data-action="merge-cancel"]')
            ?.focus({ preventScroll: true });
        if (
          previous.panel === 'research' &&
          previous.focus?.action?.startsWith('research-start:') &&
          !this.modalEl.querySelector(`[data-action="${previous.focus.action}"]:enabled`)
        ) {
          (
            this.modalEl.querySelector<HTMLElement>('[data-action="research-finish"]:enabled') ??
            this.modalEl.querySelector<HTMLElement>('.modal-header [data-action="close"]')
          )?.focus();
        }
        if (previous.panel === 'info' && !this.modalEl.contains(document.activeElement)) {
          (
            this.modalEl.querySelector<HTMLElement>('.info-action-content button:enabled') ??
            this.modalEl.querySelector<HTMLElement>('.modal-header [data-action="close"]')
          )?.focus();
        }
        return;
      }
    }
    if (this.panel === 'treasure') this.treasureConfirm = null;
    if (this.panel === 'practice-cargo') {
      this.practiceCargo = [];
      this.cargoLogReturn = undefined;
    }
    if (this.panel === 'campaign-scout') {
      this.scoutLogReturn = undefined;
      this.scoutCampaignFocus = null;
      this.scoutFromResult = false;
    }
    if (this.panel === 'cookbook' || this.panel === 'army-presets') {
      this.cookbookFilter = 'all';
      this.cookbookCastleOpen.clear();
      this.cookbookStripScroll.clear();
    }
    this.panelTrail = [];
    this.panel = null;
    const previous = this.drawerBefore;
    this.drawerBefore = null;
    if (previous && !this.model.battle) this.drawerPanel = previous.panel;
    this.render();
    const body = document.querySelector('.drawer-body');
    if (body && previous) {
      body.scrollLeft = previous.left;
      body.scrollTop = previous.top;
    }
    this.restoreFocus();
    if (treasureReturn && this.drawerPanel === 'shop') this.focusTreasureReturn(treasureReturn);
    if (
      closingShortfall &&
      (!document.activeElement?.isConnected || document.activeElement === document.body)
    )
      (
        this.drawerEl.querySelector<HTMLElement>('.drawer-head h2') ??
        this.contextEl.querySelector<HTMLElement>('[data-action="info"]') ??
        document.getElementById('game')
      )?.focus({ preventScroll: true });
    if (
      closingBuildings &&
      (!document.activeElement?.isConnected || document.activeElement === document.body)
    )
      document.getElementById('game')?.focus({ preventScroll: true });
  }
  private showDrawer(drawer: Drawer, fromCampaign = false, repeatAttack?: RepeatAttack) {
    if (this.drawerPanel === drawer) {
      this.closeDrawer();
      return;
    }
    if (drawer === 'shop') this.shopTabScroll.clear();
    this.drawerContextReturn = drawer === 'army' &&
      this.actionSource?.closest('.selected-building') &&
      this.contextEl.contains(this.actionSource)
      ? this.model.selected : null;
    if (fromCampaign) {
      this.rememberCampaign();
      if (drawer === 'army' && !this.model.armyReady) {
        const trainable = TROOP_ORDER.filter((kind) => this.model.troopRoom(kind) > 0);
        if (trainable.length && !trainable.some((kind) => this.armyShown(kind, false)))
          this.armyFilter = { query: '', show: 'all', family: 'all' };
      }
    }
    this.armyReturn = fromCampaign
      ? {
          panel: this.panel === 'campaign-scout' ? 'campaign-scout' : 'campaign',
          focus: this.focusBefore,
          launcher: focusMark(this.actionSource ?? document.activeElement),
          scoutScroll: this.modalEl.querySelector('.campaign-scout-content')?.scrollTop ?? 0,
          scoutPrimary: !!(this.actionSource ?? document.activeElement)?.hasAttribute(
            'data-scout-primary',
          ),
        }
      : drawer === 'army' && this.panel === 'battle-log'
        ? { panel: 'battle-log', ...this.captureBattleLogReturn() }
        : drawer === 'army' && this.panel === 'magic-items'
          ? {
              panel: 'magic-items',
              previous: this.capturePanel('magic-items'),
              trail: [...this.panelTrail],
              focus: this.focusBefore,
            }
          : undefined;
    this.repeatAttack = repeatAttack;
    // Remember the launcher (the Train or Shop button) so closing the sheet can return to it.
    if (!this.drawerPanel)
      this.drawerLauncher = focusMark(this.actionSource ?? document.activeElement);
    this.drawerPanel = drawer;
    this.panelTrail = [];
    this.panel = null;
    this.drawerBefore = null;
    if (this.drawerPanel) this.model.cancel();
    this.render();
  }
  private closeDrawer() {
    if (this.repeatPointer !== null) {
      // The touch still ends on the detached control. Suppress the compatibility
      // mouse events it would otherwise send to the newly exposed village canvas.
      this.repeatControl?.addEventListener('touchend', (event) => event.preventDefault(), {
        once: true,
        passive: false,
      });
      this.cancelledActionPointers.add(this.repeatPointer);
      this.pressedActions.delete(this.repeatPointer);
      this.stopRepeat();
    }
    const previous = this.drawerPanel === 'army' ? this.armyReturn : undefined;
    const selected = this.drawerPanel === 'army' ? this.drawerContextReturn : null;
    this.drawerContextReturn = null;
    this.armyReturn = undefined;
    this.repeatAttack = undefined;
    this.drawerPanel = null;
    if (
      !previous &&
      selected !== null &&
      !this.model.battle &&
      !this.model.placement &&
      this.model.state.buildings.some((b) => b.id === selected)
    ) {
      this.model.selected = selected;
      this.model.changed();
    }
    if (!previous || this.model.battle) this.render();
    else if (previous.panel === 'battle-log') this.returnToBattleLog(previous);
    else if (previous.panel === 'magic-items') {
      this.panelTrail = previous.trail;
      this.restorePanel(previous.previous);
      this.focusBefore = previous.focus;
    } else {
      this.show(previous.panel);
      this.focusBefore = previous.focus;
      const scout = this.modalEl.querySelector('.campaign-scout-content');
      if (scout) scout.scrollTop = previous.scoutScroll;
      restoreFocusMark(previous.launcher);
      if (
        previous.panel === 'campaign-scout' &&
        previous.launcher?.action &&
        /^(scout-prepare|attack):/.test(previous.launcher.action) &&
        (previous.scoutPrimary ||
          !this.modalEl.contains(document.activeElement) ||
          document.activeElement?.matches('.modal-header [data-action="close"]'))
      ) {
        const primary = this.modalEl.querySelector<HTMLElement>('[data-scout-primary]:enabled');
        (
          primary ??
          this.modalEl.querySelector<HTMLElement>('.campaign-scout-actions button:enabled')
        )?.focus({ preventScroll: true });
      }
    }
  }
  private captureBattleLogReturn(
    source = this.actionSource ?? document.activeElement,
  ): BattleLogReturn {
    return {
      scroll: this.modalEl.querySelector('.battle-log-body')?.scrollTop ?? 0,
      focus: focusMark(source),
      launcher: this.focusBefore,
      recordId: Number(source?.closest<HTMLElement>('[data-raid-id]')?.dataset.raidId) || undefined,
      viewport: [innerWidth, innerHeight],
    };
  }
  private returnToBattleLog(previous: BattleLogReturn) {
    this.show('battle-log');
    this.focusBefore = previous.launcher;
    const log = this.modalEl.querySelector('.battle-log-body');
    if (log) log.scrollTop = previous.scroll;
    restoreFocusMark(previous.focus);
    if (previous.recordId !== undefined && !log?.contains(document.activeElement)) {
      (
        this.modalEl.querySelector<HTMLElement>(`#raid-title-${previous.recordId}`) ??
        this.modalEl.querySelector<HTMLElement>('#battle-log-heading')
      )?.focus({ preventScroll: true });
    }
    const control = document.activeElement;
    if (previous.focus && control instanceof HTMLElement && log?.contains(control)) {
      // Rotation can put the restored control outside the old scroll window.
      const bounds = control.getBoundingClientRect();
      const viewport = log.getBoundingClientRect();
      // A changed viewport can leave the focused action a fractional pixel
      // outside the final clip after the dialog's opening animation.
      const rotated = previous.viewport[0] !== innerWidth || previous.viewport[1] !== innerHeight;
      const edge = rotated ? 8 : 0;
      if (bounds.top < viewport.top + edge) log.scrollTop += bounds.top - viewport.top - Math.max(5, edge);
      else if (bounds.bottom > viewport.bottom - edge) log.scrollTop += bounds.bottom - viewport.bottom + Math.max(5, edge);
    }
  }
  private returnFromScout() {
    const log = this.scoutLogReturn;
    const campaignFocus = this.scoutCampaignFocus;
    const fromResult = this.scoutFromResult;
    this.scoutFromResult = false;
    this.scoutLogReturn = undefined;
    this.scoutCampaignFocus = null;
    if (log) this.returnToBattleLog(log);
    else {
      this.show('campaign');
      if (fromResult) this.revealCampaignStage(this.scoutedStage);
      else {
        restoreFocusMark(campaignFocus);
        const list = this.modalEl.querySelector<HTMLElement>('.campaign-list'),
          focus = document.activeElement;
        if (campaignFocus?.action && list && !list.contains(focus))
          this.revealCampaignStage(this.scoutedStage);
        else if (list && focus instanceof HTMLElement && list.contains(focus)) {
          const r = focus.getBoundingClientRect(),
            v = list.getBoundingClientRect();
          if (r.top < v.top || r.bottom > v.bottom)
            focus.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
      }
    }
  }
  private restoreFocus() {
    restoreFocusMark(this.focusBefore);
  }
  private focusHeroUpgrade(kind: HeroKind) {
    const next = this.modalEl.querySelector<HTMLElement>(
      `[data-action="hero-upgrade:${kind}"]:enabled`,
    );
    (next ?? this.modalEl.querySelector<HTMLElement>('.modal [data-action="close"]'))?.focus();
  }
  /**
   * Picks a building up out of the shop drawer and follows the pointer onto the
   * map, dropping it where the pointer is released. A tap or release over the drawer
   * keeps the building armed for a later map tap instead.
   */
  private beginDrawerDrag(kind: BuildingKind, event: PointerEvent) {
    this.cancelDrawerDrag?.();
    // Pressing a tile to drag (or to scroll the sheet) never opens the gem offer.
    this.model.beginBuild(kind, false);
    if (!this.model.placement) return;
    // The moving sheet must not retarget compatibility mouse events onto the map.
    event.preventDefault();
    const showDrag = () => {
      this.dragging = true;
      this.drawerEl.classList.add('dragging');
    };
    // Keep the touch scroll surface in place until the gesture heads out of the strip.
    if (event.pointerType !== 'touch') showDrag();
    this.scene.trackGhost(event.clientX, event.clientY);
    const { pointerId, clientX: startX, clientY: startY } = event;
    let dragged = false;
    // Match the canvas's allowance for small pointer movements during a tap.
    const movedFromPress = (e: PointerEvent) =>
      Math.hypot(e.clientX - startX, e.clientY - startY) > 7;
    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      dragged ||= movedFromPress(e);
      if (!this.dragging && dragged && Math.abs(e.clientY - startY) > Math.abs(e.clientX - startX))
        showDrag();
      this.scene.trackGhost(e.clientX, e.clientY);
    };
    const finish = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      this.cancelDrawerDrag = null;
      this.dragging = false;
      this.scene.releaseGhost();
    };
    const cancel = (closeDrawer = true) => {
      finish();
      if (closeDrawer) this.drawerPanel = null;
      this.model.cancel();
      this.render();
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      if (e.type === 'pointercancel') {
        // The browser cancels the tentative pickup when it takes over horizontal scrolling.
        cancel(false);
        return;
      }
      dragged ||= movedFromPress(e);
      finish();
      this.analytics.buildingPickedUp(kind, dragged);
      if (dragged && this.scene.isMapScreenPoint(e.clientX, e.clientY)) {
        const g = this.scene.gridAtScreen(e.clientX, e.clientY);
        if (this.scene.placeBuilding(Math.floor(g.x), Math.floor(g.y))) {
          this.render();
          return;
        }
      }
      // Keep the building picked up after a tap or rejected drop.
      this.drawerPanel = null;
      if (e.pointerType === 'touch') {
        // Keep the press target mounted through touchend so Phaser clears the touch.
        this.cancelledActionPointers.add(pointerId);
        this.scheduleRender();
        return;
      }
      this.render();
    };
    this.cancelDrawerDrag = cancel;
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    this.render();
  }
  /** What analytics needs from the HUD's own state, read fresh for each event. */
  private analyticsContext(): HudContext {
    return {
      panel: this.panel,
      drawer: this.drawerPanel,
      shopTab: this.tab,
      scoutedStage: this.scoutedStage,
      resultShown: this.resultShown,
      coachStep: this.coachStep,
      coachTitles: TUTORIAL.map((step) => step.title),
      awardsReady: this.awardsReady,
      source: this.actionSource,
    };
  }
  /** Runs one top-level player action through `action`, with analytics before and after it. */
  private trackedAction(a: string) {
    this.actionDepth++;
    let before;
    try {
      before = this.analytics.beforeAction(a, this.analyticsContext());
    } catch {
      before = undefined;
    }
    try {
      this.action(a);
    } finally {
      this.actionDepth--;
      if (before) this.analytics.afterAction(a, before, this.analyticsContext());
    }
  }
  private action(a: string) {
    // Every player action is tracked once; actions it runs in turn are not tracked again.
    if (this.actionDepth === 0) return this.trackedAction(a);
    const [verb, arg] = a.split(':');
    const m = this.model;
    if (
      this.actionSource?.closest('.result-modal') &&
      (this.resultBattle !== m.battle || !m.battle?.finished || m.replay)
    ) {
      this.render();
      return;
    }
    if (this.actionSource?.closest('.replay-controls') && (!m.replay || this.hudReplay !== m.replay)) {
      this.render();
      return;
    }
    const logCard = this.actionSource?.closest<HTMLElement>('[data-raid-id]');
    if (logCard) {
      const id = Number(logCard.dataset.raidId);
      const position = m.state.raidLog?.findIndex(record => record.id === id) ?? -1;
      const row = position >= 0 ? battleLogRow(m, m.state.raidLog![position], position) : null;
      const valid = this.panel === 'battle-log' && !m.battle && row &&
        (verb === 'replay' || verb === 'replay-export'
          ? row.canReplay && Number(arg) === id
          : row.retry?.enabled && row.retry.action === a);
      if (!valid) {
        this.render();
        return;
      }
    }
    if (verb.startsWith('layout-')) {
      const index = Number(arg);
      if (this.panel !== 'layouts' || m.battle || !Number.isInteger(index) || index < 0 || index > 2) return;
      // A held action belongs to the village and slot it displayed, not a replacement.
      if (this.layoutReviewState !== m.state || this.layoutReviewSlots[index] !== JSON.stringify(m.layouts[index] ?? null)) {
        this.render();
        return;
      }
    }
    const setting = this.actionSource?.closest<HTMLElement>('[data-setting-intent]');
    if (setting) {
      const current = Object.values(this.settingsControlRows()).flat().find(row => row.key === verb);
      if (this.panel !== 'settings' || m.battle || this.settingsRenderedState !== m.state || !current || current.pending || setting.dataset.settingIntent !== String(current.on)) {
        this.render();
        return;
      }
    }
    if (['export', 'export-village', 'import', 'import-undo', 'offline-retry'].includes(verb) &&
      (this.panel !== 'settings' || m.battle || this.settingsRenderedState !== m.state)) return;
    switch (verb) {
      case 'blacksmith':
        this.show('blacksmith');
        break;
      case 'equipment-view':
        // Classic King item links open the King's own gear, the record battles carry.
        if (!validEquipmentKind(arg)) break;
        this.nativeOrePurchase = null;
        this.inspectedSmithHero = 'king';
        this.inspectedNativeItem = LEGACY_ITEM[arg];
        this.show('blacksmith');
        this.focusEquipmentDetail();
        break;
      case 'blacksmith-hero':
        this.nativeOrePurchase = null;
        this.inspectedSmithHero = HERO_KINDS.includes(arg as HeroKind) ? (arg as HeroKind) : 'king';
        this.show('blacksmith');
        this.modalScrollBody()?.scrollTo(0, 0);
        this.modalEl
          .querySelector<HTMLElement>(`[data-action="blacksmith-hero:${this.inspectedSmithHero}"]`)
          ?.focus({ preventScroll: true });
        break;
      case 'trader-equipment-hero':
        if (HERO_KINDS.includes(arg as HeroKind) && m.heroProgress(arg as HeroKind)) {
          this.inspectedSmithHero = arg as HeroKind;
          this.show('trader-equipment');
          this.modalScrollBody()?.scrollTo(0, 0);
          const tab = this.modalEl.querySelector<HTMLElement>(
            `[data-action="trader-equipment-hero:${arg}"]`,
          );
          tab?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          tab?.focus({ preventScroll: true });
        }
        break;
      case 'native-item':
      case 'native-slot': {
        if (!validItem(arg)) break;
        if (
          this.panel === 'trader-equipment' &&
          (itemHero(arg) !== this.inspectedSmithHero || !m.heroProgress(this.inspectedSmithHero))
        ) {
          this.render();
          break;
        }
        this.nativeOrePurchase = null;
        this.inspectedSmithHero = itemHero(arg);
        this.inspectedNativeItem = arg;
        this.show('blacksmith');
        this.focusEquipmentDetail();
        break;
      }
      case 'equipment-catalog-back': {
        if (this.panel !== 'blacksmith') break;
        this.nativeOrePurchase = null;
        this.render();
        const selected = this.modalEl.querySelector<HTMLElement>(
          `[data-action="native-item:${this.inspectedNativeItem}"]`,
        );
        selected?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        selected?.focus({ preventScroll: true });
        break;
      }
      case 'native-equip': {
        const [slug, rawSlot] = arg.split(',');
        if (m.equipItem(this.inspectedSmithHero, slug, Number(rawSlot))) {
          this.render();
          this.focusEquipmentDetail();
        }
        break;
      }
      case 'native-upgrade': {
        const [slug, rawLevel] = arg.split(','),
          level = Number(rawLevel);
        if (!validItem(slug) || this.panel !== 'blacksmith' || this.nativeOrePurchase) break;
        const view = blacksmithView(m, slug);
        if (view.level !== level || !view.canUpgrade) break;
        if (view.gems > 0) {
          this.nativeOrePurchase = { slug, level, gems: view.gems };
          this.render();
          const review = this.modalEl.querySelector<HTMLElement>('#ore-review-heading');
          review?.scrollIntoView({ block: 'start' });
          review?.focus({ preventScroll: true });
        } else if (m.upgradeItem(slug, level)) {
          this.audio.play('build');
          this.render();
          this.focusEquipmentDetail();
        }
        break;
      }
      case 'native-ore-buy': {
        const purchase = this.nativeOrePurchase;
        if (!purchase || !blacksmithView(m, purchase.slug, purchase).canConfirm) {
          this.render();
          break;
        }
        if (m.upgradeItem(purchase.slug, purchase.level, purchase.gems)) {
          this.nativeOrePurchase = null;
          this.audio.play('build');
          this.render();
          this.focusEquipmentDetail();
        } else this.render();
        break;
      }
      case 'native-ore-cancel': {
        const purchase = this.nativeOrePurchase;
        this.nativeOrePurchase = null;
        this.render();
        const btn = purchase
          ? this.modalEl.querySelector<HTMLElement>(
              `[data-action="native-upgrade:${purchase.slug},${purchase.level}"]:enabled`,
            )
          : null;
        if (btn) {
          btn.scrollIntoView({ block: 'nearest' });
          btn.focus({ preventScroll: true });
        } else this.focusEquipmentDetail();
        break;
      }
      case 'epic-buy': {
        if (this.panel === 'trader-equipment') {
          // A detached/old catalogue action must not buy an item for a hero no longer shown.
          if (
            !validItem(arg) ||
            itemRarity(arg) !== 'EPIC' ||
            itemHero(arg) !== this.inspectedSmithHero ||
            !m.heroProgress(this.inspectedSmithHero)
          ) {
            m.notify('This equipment catalogue changed. Review the current hero.');
            this.render();
            break;
          }
          m.buyEpicItem(arg);
          this.render();
          this.focusEpicCard(arg);
        } else if (m.buyEpicItem(arg) && this.panel === 'blacksmith') {
          this.render();
          this.focusEquipmentDetail();
        }
        break;
      }
      case 'close':
        this.closePanel();
        break;
      case 'panel-back':
        this.panelBack();
        break;
      case 'treasure-pack': {
        const [resource, share] = arg.split(',');
        const pack = TREASURE_PACKS.find(
          (p) => p.resource === resource && p.share === Number(share),
        );
        if (!pack || m.battle) break;
        this.treasureConfirm = reviewTreasure(m, pack.resource, pack.share);
        this.show('treasure');
        break;
      }
      case 'treasure-review': {
        const p = this.treasureConfirm;
        if (this.panel !== 'treasure' || !p) break;
        const view = treasureReviewView(m, p);
        if (view.canReview) this.treasureConfirm = reviewTreasure(m, p.resource, p.share);
        this.render();
        this.focusTreasureReview();
        break;
      }
      case 'treasure-buy': {
        const p = this.treasureConfirm;
        if (this.panel !== 'treasure' || !p) break;
        if (m.buyResourcePack(p.resource, p.share, p.reviewed)) {
          this.audio.effect(
            p.resource === 'gold'
              ? 'Collect Gold'
              : p.resource === 'dark'
                ? 'Collect Dark Elixir'
                : 'Collect Elixir',
            'collect',
          );
          this.closePanel();
        } else {
          // A blocked or changed quote stays open; a fresh review is required before purchase.
          this.render();
          this.focusTreasureReview();
        }
        break;
      }
      case 'shortfall-review': {
        const reviewed = this.shortfallReview;
        if (this.panel !== 'shortfall' || !reviewed) break;
        const view = shortfallReviewView(m, reviewed);
        const candidate = this.shortfallCandidate;
        if (
          view?.canReview &&
          candidate &&
          candidate.request === m.shortfall &&
          candidate.missing === view.offer.missing &&
          candidate.gems === view.offer.gems
        )
          this.shortfallReview = candidate;
        this.render();
        this.focusShortfallAction();
        break;
      }
      case 'shortfall-return':
        if (this.panel === 'shortfall') this.closePanel();
        break;
      case 'shortfall-buy': {
        const reviewed = this.shortfallReview;
        if (this.panel !== 'shortfall' || !reviewed) break;
        const mergeReview = this.shortfallReturn?.panel === 'merge-confirm' && this.pendingMerge;
        const view = shortfallReviewView(m, reviewed);
        const bought = m.buyShortfall(reviewed);
        if (bought && mergeReview) {
          this.finishMergeReview();
          break;
        }
        if (!bought && view && !view.issue && m.shortfall) {
          // A stale quote or wallet change must not make an unreviewed payment.
          this.render();
          this.focusShortfallAction();
          break;
        }
        this.closePanel();
        // A funded building or decoration is in hand; leave the map clear to place it.
        if (bought && (m.placement || m.decorationPlacement)) {
          this.drawerPanel = null;
          this.render();
          document.getElementById('game')?.focus({ preventScroll: true });
        }
        if (bought) this.audio.play('build');
        break;
      }
      case 'wall-move':
        if (m.beginWallMove()) {
          this.toast('');
          if (this.scene.keyCursor) this.scene.toggleKeyCursor(true);
          this.render();
          (this.scene.keyCursor
            ? document.getElementById('game')
            : this.contextEl.querySelector<HTMLElement>('.wall-move-toolbar')
          )?.focus({ preventScroll: true });
        }
        break;
      case 'sweeper-rotate':
        m.rotateSweeper();
        this.audio.playModeToggle();
        break;
      case 'skeleton-mode':
        m.toggleSkeletonMode();
        this.audio.playModeToggle();
        break;
      case 'inferno-mode':
        this.model.toggleInfernoMode();
        this.audio.playModeToggle();
        break;
      case 'spell-tower-weapon':
        this.model.cycleSpellTowerWeapon();
        this.audio.playModeToggle();
        break;
      case 'xbow-mode':
        if (arg === 'ground' || arg === 'both') {
          m.toggleXbowMode(arg);
          this.audio.playModeToggle();
        } else if (!arg) {
          m.toggleXbowMode();
          this.audio.playModeToggle();
        }
        break;
      case 'merge-details':
        if (!m.battle && isMergedKind(arg as BuildingKind)) {
          this.inspectedMerge = arg as MergedKind;
          this.show('merge-details');
        }
        break;
      case 'merge': {
        const [kind, id] = arg.split('.');
        if (m.battle || !isMergedKind(kind as BuildingKind)) break;
        const result = kind as MergedKind;
        const anchor = Number(id);
        const review = createMergeReview(m, result, anchor);
        if (!review) break;
        this.pendingMerge = review;
        this.show('merge-confirm');
        break;
      }
      case 'merge-cancel':
        if (this.panel === 'merge-confirm') this.cancelMergePreview();
        break;
      case 'merge-confirm': {
        const pending = this.pendingMerge;
        if (this.panel !== 'merge-confirm' || !pending) break;
        if (mergeReviewView(m, pending).issue) {
          this.render();
          break;
        }
        if (m.merge(pending.result, pending.anchor, pending.inputs)) this.finishMergeReview();
        else if (this.panel === 'merge-confirm') this.render();
        break;
      }
      case 'guardian-next': {
        const current = m.townhall?.guardian ?? 'longshot';
        m.selectGuardian(
          GUARDIAN_KINDS[(GUARDIAN_KINDS.indexOf(current) + 1) % GUARDIAN_KINDS.length],
        );
        break;
      }
      case 'guardian-upgrade':
        if (m.upgradeGuardian()) this.audio.play('build');
        break;
      case 'supercharge':
        if (m.supercharge(Number(arg))) this.audio.play('build');
        break;
      case 'gear-up':
        if (m.gearUp(Number(arg))) this.audio.play('build');
        break;
      case 'th-weapon':
        if (m.upgradeTownHallWeapon(Number(arg))) this.audio.play('build');
        break;
      case 'spelltower-mode':
        this.model.cycleSpellTowerMode();
        this.audio.playModeToggle();
        break;
      case 'gear-mode':
        this.model.toggleGearMode();
        this.audio.playModeToggle();
        break;
      case 'wall-rotate':
        m.rotateWallMove();
        break;
      case 'wall-place':
        if (m.confirmWallMove()) {
          this.audio.play('build');
          this.render();
          (this.scene.keyCursor
            ? document.getElementById('game')
            : this.contextEl.querySelector<HTMLElement>('[data-action="wall-move"]')
          )?.focus({ preventScroll: true });
        }
        break;
      case 'wall-row':
        m.selectWallRow();
        break;
      case 'wall-single':
        m.selectSingleWall();
        break;
      case 'wall-count':
        m.adjustWallSelection(Number(arg));
        break;
      case 'wall-info-upgrade':
      case 'wall-info-elixir':
        m.upgradeWalls([Number(arg)], verb === 'wall-info-elixir' ? 'elixir' : 'gold');
        break;
      case 'wall-upgrade':
        m.upgradeWalls(
          m.selectedWalls.map((b) => b.id),
          arg as 'gold' | 'elixir',
        );
        break;
      case 'obstacle-shovel':
        if (m.shovelObstacle(Number(arg))) {
          this.render();
          this.contextEl
            .querySelector<HTMLElement>(`[data-action="obstacle-move:${Number(arg)}"]`)
            ?.focus({ preventScroll: true });
        }
        break;
      case 'obstacle-move':
        m.moveObstacle(Number(arg));
        break;
      case 'obstacle-remove':
        if (m.removeObstacle(Number(arg))) {
          this.render();
          this.contextEl
            .querySelector<HTMLElement>(`[data-action="obstacle-cancel:${Number(arg)}"]`)
            ?.focus({ preventScroll: true });
        }
        break;
      case 'obstacle-cancel':
        if (m.cancelObstacleRemoval(Number(arg))) {
          this.render();
          this.contextEl
            .querySelector<HTMLElement>(`[data-action="obstacle-remove:${Number(arg)}"]`)
            ?.focus({ preventScroll: true });
        }
        break;
      case 'obstacle-finish':
        m.finishObstacleRemoval(Number(arg));
        break;
      case 'close-drawer':
        this.closeDrawer();
        break;
      case 'heroes':
        this.show('heroes');
        break;
      case 'hero-jump':
        if (this.panel === 'heroes') this.jumpToHero(this.heroHallJump);
        break;
      case 'hero-builder-job': {
        if (m.battle || !(HERO_KINDS as readonly string[]).includes(arg)) break;
        this.show('heroes');
        const finish = this.modalEl.querySelector<HTMLElement>(
          `[data-action="hero-finish:${arg}"]`,
        );
        this.heroHallJump = arg as HeroKind;
        const jump = this.modalEl.querySelector<HTMLSelectElement>('#hero-hall-jump');
        if (jump) jump.value = arg;
        if (finish && !(finish as HTMLButtonElement).disabled) {
          finish.scrollIntoView({ block: 'center' });
          finish.focus({ preventScroll: true });
        } else this.jumpToHero(arg as HeroKind);
        break;
      }
      case 'journey':
        this.show('journey');
        break;
      case 'magic-items':
        this.show('magic-items');
        break;
      case 'treasury':
        this.show('treasury');
        break;
      case 'starter':
        this.show('starter');
        break;
      case 'treasury-collect': {
        const moved = m.collectTreasury();
        if (moved && this.panel === 'treasury')
          this.treasuryReceipt = { moved, remaining: { ...m.treasury } };
        this.render();
        if (this.panel === 'treasury') {
          const heading = this.modalEl.querySelector<HTMLElement>(
            moved ? '#treasury-receipt-heading' : '[data-treasury-summary-heading]',
          );
          heading?.scrollIntoView({ block: 'nearest' });
          heading?.focus({ preventScroll: true });
        }
        break;
      }
      case 'treasury-storage':
        if (this.panel === 'treasury') {
          this.openBuildingList();
          this.buildingListFilter.query = 'Storage';
          this.patchBuildingListFilter(true);
        }
        break;
      case 'treasury-bonus':
        if (this.panel === 'treasury') {
          this.show('achievements');
          const card = this.modalEl.querySelector<HTMLElement>('.star-bonus');
          card?.scrollIntoView({ block: 'start' });
          const target =
            card?.querySelector<HTMLElement>('[data-action="star-bonus"]:enabled') ||
            card?.querySelector<HTMLElement>('.star-bonus-head');
          if (target && !target.matches('button')) target.tabIndex = -1;
          target?.focus({ preventScroll: true });
        }
        break;
      case 'trader':
        this.show('trader');
        break;
      case 'trader-equipment':
        this.show('trader-equipment');
        break;
      case 'trader-buy': {
        const week = this.actionSource?.dataset.dealWeek;
        m.buyDeal(arg, week === undefined ? undefined : Number(week));
        this.render();
        if (this.panel === 'trader') this.focusTraderDeal(arg);
        break;
      }
      case 'trader-manage': {
        if (this.panel !== 'trader') break;
        const deal = m.traderDeals.find((d) => d.id === arg);
        if (
          !deal ||
          (this.actionSource?.dataset.dealWeek &&
            Number(this.actionSource.dataset.dealWeek) !== traderWeek(m.clock))
        ) {
          this.render();
          break;
        }
        if ('item' in deal.good) {
          this.show('magic-items');
          this.focusMagicCard(deal.good.item);
        } else this.show('blacksmith');
        break;
      }
      case 'starter-next-ready': {
        if (this.panel !== 'starter') break;
        const next = starterPassView(m).tiers.find((t) => t.status === 'ready');
        if (next) this.focusStarterTier(next.index);
        break;
      }
      case 'starter-claim': {
        if (this.panel !== 'starter') break;
        const index = Number(arg),
          reviewed = this.starterDisplayedGrants.get(index);
        if (reviewed && m.claimStarterTier(index, reviewed)) this.starterReceipt = reviewed;
        this.render();
        if (m.starterActive) this.focusStarterTier(index);
        break;
      }
      case 'item-sell':
      case 'item-rune':
      case 'item-potion': {
        if (!validMagicItem(arg)) break;
        const used =
          verb === 'item-sell'
            ? m.sellMagicItem(arg)
            : verb === 'item-rune'
              ? m.useRune(arg)
              : m.usePotion(arg);
        this.render();
        if (used && this.panel === 'magic-items') this.focusMagicCard(arg, a);
        break;
      }
      case 'item-jump': {
        const kind = this.modalEl.querySelector<HTMLSelectElement>('#magic-item-jump')?.value;
        if (this.panel === 'magic-items' && validMagicItem(kind)) this.focusMagicCard(kind);
        break;
      }
      case 'item-route': {
        if (this.panel !== 'magic-items') break;
        if (arg === 'wall') {
          this.openBuildingList();
          this.buildingListFilter.query = 'Wall';
          this.patchBuildingListFilter(true);
        } else if (arg === 'spells') {
          this.show('research');
          this.researchFilter = { open: true, query: '', family: 'spells' };
          this.render();
        } else if (arg === 'super') {
          this.armyFilter = { query: '', show: 'all', family: 'super' };
          this.showDrawer('army');
        }
        break;
      }
      case 'item-obstacle': {
        if (this.panel !== 'magic-items' || m.battle) break;
        const obstacle = m.obstacles.find(
          (o) => o.id === Number(arg) && !o.movable && !o.removeEnd,
        );
        if (!obstacle) {
          this.render();
          break;
        }
        this.panel = null;
        this.panelTrail = [];
        this.drawerBefore = null;
        m.cancel();
        m.selected = -obstacle.id;
        this.scene.focusObstacle(obstacle.id, true);
        m.changed();
        this.render();
        this.contextEl
          .querySelector<HTMLElement>(`[data-action="obstacle-shovel:${obstacle.id}"]`)
          ?.focus({ preventScroll: true });
        break;
      }
      case 'book-building':
      case 'book-research':
      case 'book-hero':
      case 'book-pet': {
        const target =
          verb === 'book-building'
            ? { building: Number(arg) }
            : verb === 'book-research'
              ? { research: true as const }
              : verb === 'book-pet'
                ? { pet: true as const }
                : { hero: arg as HeroKind };
        const pet = verb === 'book-pet' ? m.petProgress.research?.kind : undefined;
        const petSource = this.actionSource?.closest<HTMLElement>('[data-pet]')?.dataset.pet;
        if (pet && this.panel === 'pets' && petSource && petSource !== pet) break;
        const inventoryBook =
          this.panel === 'magic-items'
            ? this.actionSource?.closest<HTMLElement>('[data-item]')?.dataset.item
            : undefined;
        if (inventoryBook) {
          const key = this.actionSource?.dataset.itemBookKey;
          const job = magicBookTargets(m).find((j) => j.action === a && j.key === key);
          if (!job || m.booksFor(job.target)[0] !== inventoryBook) {
            m.notify('This upgrade or its available Book has changed. Review the current targets.');
            this.render();
            this.focusMagicCard(inventoryBook);
            break;
          }
        }
        const book = inventoryBook ?? m.booksFor(target)[0];
        const used = book && m.useBook(book, target);
        this.render();
        if (used && verb === 'book-hero' && this.panel === 'heroes')
          this.focusHeroCard(arg as HeroKind, `hero-upgrade:${arg}`);
        if (used && pet && this.panel === 'pets') this.focusPetCard(pet, `pet-research:${pet}`);
        if (used && inventoryBook && this.panel === 'magic-items')
          this.focusMagicCard(inventoryBook);
        break;
      }
      case 'hammer-building':
        m.useHammer('hammer-of-building', { building: Number(arg) });
        break;
      case 'hammer-research':
        m.useHammer(isSpellKind(arg) ? 'hammer-of-spells' : 'hammer-of-fighting', {
          research: arg as ResearchKind,
        });
        this.render();
        break;
      case 'hammer-hero': {
        const used = m.useHammer('hammer-of-heroes', { hero: arg as HeroKind });
        this.render();
        if (used && this.panel === 'heroes')
          this.focusHeroCard(arg as HeroKind, `hero-upgrade:${arg}`);
        break;
      }
      case 'hammer-pet': {
        const used = m.useHammer('hammer-of-heroes', { pet: arg as PetKind });
        this.render();
        if (used && this.panel === 'pets' && validPet(arg))
          this.focusPetCard(arg, `pet-research:${arg}`);
        break;
      }
      case 'wall-ring':
        m.useWallRing(Number(arg));
        break;
      case 'wall-ring-group':
        m.useWallRings(m.selectedWalls.map((wall) => wall.id));
        break;
      case 'super-potion':
        m.useSuperPotion(arg as TroopKind);
        this.render();
        break;
      case 'crafting':
        this.craftingStation = Number(arg);
        this.show('crafting');
        break;
      case 'helpers':
        this.show('helpers');
        break;
      case 'helper-buy': {
        const kind = arg as HelperKind;
        if (HELPER_KINDS.includes(kind) && m.buyHelper(kind)) {
          this.audio.play('build');
          this.render();
          this.focusHelperCard(kind, `helper-buy:${kind}`);
        }
        break;
      }
      case 'helper-repeat':
        if (HELPER_KINDS.includes(arg as HelperKind)) {
          const kind = arg as HelperKind;
          this.helperRepeat[kind] = !this.helperRepeat[kind];
          this.render();
          this.focusHelperCard(kind, `helper-repeat:${kind}`);
        }
        break;
      case 'alchemy-from':
      case 'alchemy-to':
        if (CONVERT_RESOURCES.includes(arg as ConvertResource)) {
          const r = arg as ConvertResource;
          if (verb === 'alchemy-from' && this.alchemyFrom !== r) {
            this.alchemyFrom = r;
            this.alchemyAmount = null;
            if (this.alchemyTo === r) this.alchemyTo = CONVERT_RESOURCES.find((v) => v !== r)!;
          } else if (verb === 'alchemy-to' && r !== this.alchemyFrom) this.alchemyTo = r;
          this.render();
          this.focusHelperCard('alchemist', a);
        }
        break;
      case 'alchemy-convert':
        if (m.convertResources(this.alchemyFrom, this.alchemyTo, this.alchemyTake())) {
          this.alchemyAmount = null;
          this.audio.play('collect');
          this.render();
          this.focusHelperCard('alchemist');
        }
        break;
      case 'helper-stop': {
        const kind = arg as HelperKind;
        if (HELPER_KINDS.includes(kind) && m.stopHelperRepeat(kind)) {
          this.helperRepeat[kind] = false;
          this.render();
          this.focusHelperCard(kind);
        }
        break;
      }
      case 'helper-assign': {
        const [kind, id] = [
          arg.slice(0, arg.indexOf('.')) as HelperKind,
          arg.slice(arg.indexOf('.') + 1),
        ];
        if (!HELPER_KINDS.includes(kind)) break;
        const job = m.helperJobs(kind).find((j) => helperJobId(j.target) === id);
        if (job && m.assignHelper(kind, job.target, this.helperRepeat[kind])) {
          this.audio.play('build');
          this.render();
          this.focusHelperCard(kind);
        }
        break;
      }
      case 'helper-jump':
        if (HELPER_KINDS.includes(arg as HelperKind)) this.focusHelperCard(arg as HelperKind);
        break;
      case 'craft-choose': {
        const station = this.activeCraftingStation();
        if (
          this.panel === 'crafting' &&
          station &&
          !station.constructing &&
          validCraftedKind(arg) &&
          m.chooseCrafted(station.id, arg)
        ) {
          this.render();
          this.focusCraftCard(arg);
        }
        break;
      }
      case 'craft-jump':
        if (this.panel === 'crafting' && validCraftedKind(arg)) this.focusCraftCard(arg);
        break;
      case 'craft-module':
      case 'craft-finish':
      case 'craft-book': {
        const [kind, rawModule] = arg.split('-');
        const module = Number(rawModule);
        const station = this.activeCraftingStation();
        if (
          this.panel !== 'crafting' ||
          !station ||
          !validCraftedKind(kind) ||
          !Number.isInteger(module) ||
          module < 0 ||
          module > 2
        )
          break;
        const view = craftingModuleView(m, station, kind, module);
        const expected = this.actionSource?.dataset.craftLevel;
        if (expected && Number(expected) !== view.level) {
          m.notify('This module has changed. Review its current level.');
          this.render();
          this.focusCraftModule(kind, module);
          break;
        }
        if (verb === 'craft-module') {
          if (view.canRequest && m.upgradeCraftedModule(station.id, kind, module)) {
            this.audio.play('build');
            this.render();
            this.focusCraftModule(kind, module);
          }
        } else if (view.state === 'running') {
          if (verb === 'craft-finish') m.finish(station.id);
          else {
            const book = m.booksFor({ building: station.id })[0];
            if (book) m.useBook(book, { building: station.id });
          }
          this.render();
          this.focusCraftModule(kind, module, `craft-module:${kind}-${module}`);
        }
        break;
      }
      case 'journey-prepare':
        if (this.panel === 'journey' && HERO_KINDS.includes(arg as HeroKind)) {
          this.show('heroes');
          this.jumpToHero(arg as HeroKind);
        }
        break;
      case 'journey-jump':
        if (this.panel === 'journey') this.jumpToJourneyTier(this.journeyJump);
        break;
      case 'journey-ready':
        if (this.panel === 'journey' && m.journeyClaimable.length)
          this.jumpToJourneyTier(m.journeyClaimable[0]);
        break;
      case 'journey-next': {
        const next = JOURNEY_TIERS.findIndex((t) => t.level > m.journeyPoints);
        if (this.panel === 'journey' && next >= 0) this.jumpToJourneyTier(next);
        break;
      }
      case 'journey-claim': {
        const index = Number(arg);
        if (m.claimJourney(index) && this.panel === 'journey') {
          this.render();
          if (m.journey.quest?.tier === index) {
            this.journeyJump = -1;
            const select = this.modalEl.querySelector<HTMLSelectElement>('#journey-jump');
            if (select) select.value = '-1';
            const target = this.modalEl.querySelector<HTMLElement>('#journey-quest-heading');
            target?.scrollIntoView({ block: 'start' });
            target?.focus({ preventScroll: true });
          } else this.jumpToJourneyTier(index);
        }
        break;
      }
      case 'book-of-heroes':
        if (
          HERO_KINDS.includes(arg as HeroKind) &&
          m.useBookOfHeroes(arg as HeroKind) &&
          this.panel === 'journey'
        ) {
          this.render();
          const target = this.modalEl.querySelector<HTMLElement>('#journey-items-heading');
          target?.scrollIntoView({ block: 'start' });
          target?.focus({ preventScroll: true });
        }
        break;
      case 'progression':
        this.show('progression');
        break;
      case 'progression-current':
        this.jumpToProgressionTier(m.townhallLevel);
        break;
      case 'progression-next':
        if (m.townhallLevel < MAX_TOWNHALL) this.jumpToProgressionTier(m.townhallLevel + 1);
        break;
      case 'hero-upgrade': {
        this.heroCancelConfirm = null;
        const kind = (HERO_KINDS as string[]).includes(arg) ? (arg as HeroKind) : 'king';
        if (m.upgradeRosterHero(kind)) {
          this.audio.effect('Start Hero Upgrade', 'build');
          if (this.panel === 'heroes') {
            this.render();
            this.focusHeroCard(kind, `hero-finish:${kind}`);
          }
        }
        break;
      }
      case 'hero-cancel-request':
        if ((HERO_KINDS as string[]).includes(arg) && m.heroUpgradeCancellation(arg as HeroKind)) {
          this.heroCancelConfirm = arg as HeroKind;
          this.render();
          this.modalEl.querySelector<HTMLElement>('[data-action="hero-cancel-keep"]')?.focus();
        }
        break;
      case 'hero-cancel-keep': {
        const kind = this.heroCancelConfirm;
        this.heroCancelConfirm = null;
        this.render();
        this.modalEl
          .querySelector<HTMLElement>(`[data-action="hero-cancel-request:${kind}"]`)
          ?.focus();
        break;
      }
      case 'hero-cancel-confirm': {
        const kind = this.heroCancelConfirm;
        this.heroCancelConfirm = null;
        if (!kind || kind !== arg || !m.cancelRosterHeroUpgrade(kind)) this.render();
        else if (this.panel === 'heroes') {
          this.render();
          this.focusHeroCard(kind, `hero-upgrade:${kind}`);
        }
        break;
      }
      case 'hero-finish': {
        const kind = (HERO_KINDS as string[]).includes(arg) ? (arg as HeroKind) : 'king';
        if (m.finishRosterHero(kind) && this.panel === 'heroes') {
          this.render();
          this.focusHeroCard(kind, `hero-upgrade:${kind}`);
        }
        break;
      }
      case 'warden-mode':
        m.toggleWardenMode();
        break;
      case 'hero-lineup': {
        if (!(HERO_KINDS as string[]).includes(arg)) break;
        const kind = arg as HeroKind;
        if (!m.heroProgress(kind)) break;
        const current = m.heroLineup;
        if (current.includes(kind)) break;
        const replace = this.heroSwapTarget(current, kind);
        const next = replace
          ? current.map((hero) => (hero === replace ? kind : hero))
          : [...current, kind];
        if (!m.setHeroLineup(next)) m.notify('That hero cannot join the lineup right now.');
        else if (this.panel === 'heroes') {
          this.render();
          this.focusHeroCard(kind);
        }
        break;
      }
      case 'pets':
        this.show('pets');
        break;
      case 'pet-jump':
        if (this.panel === 'pets') this.jumpToPet(this.petHouseJump);
        break;
      case 'pet-job-jump':
        if (this.panel === 'pets' && m.petProgress.research)
          this.jumpToPet(m.petProgress.research.kind, 'pet-finish');
        break;
      case 'pet-research':
      case 'pet-resource-review': {
        if (!validPet(arg)) break;
        const view = petHouseView(m, arg);
        if (
          (verb === 'pet-research' && !view.canResearch) ||
          (verb === 'pet-resource-review' && !view.canReview)
        )
          break;
        if (m.researchPet(arg) && this.panel === 'pets') {
          this.render();
          this.focusPetCard(arg, 'pet-finish');
        }
        break;
      }
      case 'pet-finish': {
        const pending = m.petProgress.research?.kind,
          source = this.actionSource?.closest<HTMLElement>('[data-pet]')?.dataset.pet;
        if (
          pending &&
          (!source || source === pending) &&
          m.finishPetResearch() &&
          this.panel === 'pets'
        ) {
          this.render();
          this.focusPetCard(pending, `pet-research:${pending}`);
        }
        break;
      }
      case 'pet-assign': {
        const [pet, hero] = arg.split(',');
        if (!validPet(pet)) break;
        let changed = false;
        if (hero === 'none') {
          const current = HERO_KINDS.find((h) => m.petProgress.assigned[h] === pet);
          if (current) changed = m.assignPet(current, null);
        } else if (HERO_KINDS.includes(hero as HeroKind)) {
          const view = petAssignmentView(m, pet, hero as HeroKind);
          if (view.canAssign) changed = m.assignPet(hero as HeroKind, pet);
        }
        if (changed && this.panel === 'pets') {
          this.render();
          this.focusPetCard(pet);
        }
        break;
      }
      case 'hero-select': {
        if (!m.battle || m.battle.finished || m.replay) break;
        if (m.battle.nativeHeroes?.length) {
          const kind = arg
            ? (HERO_KINDS as string[]).includes(arg)
              ? (arg as HeroKind)
              : null
            : battleHeroHotkey(m);
          const view = kind ? battleHeroView(m, kind) : null;
          if (
            !view?.enabled ||
            (this.actionSource?.dataset.heroIntent !== undefined &&
              this.actionSource.dataset.heroIntent !== view.intent)
          ) {
            this.updateLive();
            break;
          }
          this.scene.interruptDeploymentInput();
          if (view.intent === 'revive') m.castReviveOnHero(view.kind);
          else if (view.intent === 'deploy') m.selectNativeHero(view.kind);
          else if (view.intent === 'ability') m.activateNativeHeroAbility(view.kind);
          this.hudEl
            .querySelector(`[data-action="hero-select:${view.kind}"]`)
            ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          break;
        }
        const view = battleLegacyHeroView(m);
        if (
          !view?.enabled ||
          (this.actionSource?.dataset.heroIntent !== undefined &&
            this.actionSource.dataset.heroIntent !== view.intent)
        ) {
          this.updateLive();
          break;
        }
        this.scene.interruptDeploymentInput();
        if (view.intent === 'deploy') {
          m.activeHero = true;
          m.activeHeroKind = null;
          m.activeSpell = null;
          m.changed();
        } else if (view.intent === 'ability') m.activateHeroAbility();
        break;
      }
      case 'shop':
        this.tab = arg === 'Army' ? 'Army' : 'All';
        this.showDrawer('shop');
        break;
      case 'resource-shop':
        if (m.battle) break;
        this.tab = GEM_TEXTS.treasureTab;
        if (this.drawerPanel === 'shop') this.render();
        else this.showDrawer('shop');
        if (arg === 'gold' || arg === 'elixir' || arg === 'dark')
          this.revealShopTile(`[data-pack="${arg}-10"]`);
        break;
      case 'army': {
        if (this.panel === 'troop-info') {
          this.returnToUnitArmy(this.inspectedTroop);
          break;
        }
        if (this.panel === 'spell-info') {
          this.returnToUnitArmy(this.inspectedSpell);
          break;
        }
        if (this.panel === 'army-presets' && this.drawerBefore?.panel === 'army') {
          this.closePanel();
          break;
        }
        const family = this.actionSource?.dataset.armyFamily as ArmyFamily | undefined;
        if (family && ['all', 'elixir', 'dark', 'siege', 'spells'].includes(family))
          this.armyFilter = { query: '', show: 'all', family };
        this.showDrawer('army');
        break;
      }
      case 'campaign-army':
        this.showDrawer('army', true);
        break;
      case 'builders':
        this.show('builders');
        break;
      case 'builder-option': {
        // Each tap shows the next building of the group, as the original cycles them.
        const [kind, level] = arg.split(',');
        const menu = builderMenu(m);
        const option = [...menu.suggested, ...menu.other].find(
          (o) => o.kind === kind && o.level === Number(level),
        );
        if (m.battle) break;
        if (!option) {
          this.render();
          m.notify('That upgrade is no longer available.');
          break;
        }
        if (!option.ids.length) {
          // A new building: the Shop, on its own tab.
          this.openBuilderShop(option.kind);
          break;
        }
        // The last building can leave the group when its upgrade starts. Keep
        // walking the village order so a shortened group still picks its successor.
        const previous = this.builderLastSelection.get(arg);
        const after = m.state.buildings.findIndex((b) => b.id === previous);
        const next =
          m.state.buildings.find((b, i) => i > after && option.ids.includes(b.id))?.id ??
          option.ids[0];
        this.builderLastSelection.set(arg, next);
        this.action(`select-building:${next}`);
        break;
      }
      case 'builder-hut':
        if (!m.battle) this.openBuilderShop('builder');
        break;
      case 'select-building': {
        const id = Number(arg);
        if (m.battle) break;
        if (!m.state.buildings.some((v) => v.id === id)) {
          this.render();
          m.notify('That building is no longer in your village.');
          break;
        }
        this.panel = null;
        this.drawerBefore = null;
        this.panelTrail = [];
        m.cancel();
        m.selected = id;
        this.scene.focusBuilding(id, true);
        m.changed();
        this.render();
        this.contextEl
          .querySelector<HTMLElement>(
            this.model.editing
              ? '.editor-building [data-action^="move:"], .wall-context [data-action="info"]'
              : '.building-context [data-action="info"]',
          )
          ?.focus();
        break;
      }
      case 'buildings':
        this.openBuildingList(!!this.actionSource?.classList.contains('skip-link'));
        break;
      case 'building-list-reset':
        this.buildingListFilter = { query: '', category: 'All' };
        this.patchBuildingListFilter(true);
        this.modalEl
          .querySelector<HTMLInputElement>('#building-search')
          ?.focus({ preventScroll: true });
        break;
      case 'campaign-scout': {
        const index = Number(arg);
        if (!Number.isInteger(index) || index < 0 || index >= NATIVE_CAMPAIGN.length) break;
        this.scoutFromResult = false;
        this.scoutLogReturn =
          this.panel === 'battle-log' ? this.captureBattleLogReturn() : undefined;
        this.scoutCampaignFocus =
          this.panel === 'campaign' ? focusMark(this.actionSource ?? document.activeElement) : null;
        this.scoutedStage = index;
        this.show('campaign-scout');
        break;
      }
      case 'scout-prepare': {
        if (this.panel !== 'campaign-scout' || Number(arg) !== this.scoutedStage) break;
        const view = scoutView(m, this.scoutedStage);
        if (view?.canPrepare) this.showDrawer('army', true);
        else this.render();
        break;
      }
      case 'scout-back-log':
        this.returnFromScout();
        break;
      case 'campaign-next': {
        if (this.resultBattle !== m.battle) break;
        const next = this.nextGoblinScout();
        if (next === undefined) break;
        m.returnHome();
        this.resultShown = false;
        this.scoutedStage = next;
        this.scoutLogReturn = undefined;
        this.scoutCampaignFocus = null;
        this.scoutFromResult = true;
        this.show('campaign-scout');
        this.focusBefore = focusMark(this.hudEl.querySelector('.attack-btn'));
        break;
      }
      case 'campaign-continue': {
        const next = this.nextCampaignStage();
        if (next !== null) this.revealCampaignStage(next);
        break;
      }
      case 'army-filter-clear':
        this.armyFilter = { query: '', show: 'all', family: 'all' };
        this.render();
        this.resetArmyScroll();
        break;
      case 'army-jump': {
        if (arg !== 'troops' && arg !== 'spells') break;
        let body = document.querySelector<HTMLElement>('.army-strip');
        let tile = body?.querySelector<HTMLElement>(`[data-army-category="${arg}"]`);
        if (body && !tile) {
          // A header shortcut must still lead somewhere when a prior search or
          // Ready/family filter excludes the entire requested category.
          this.armyFilter = { query: '', show: 'all', family: arg === 'spells' ? 'spells' : 'all' };
          this.render();
          body = document.querySelector<HTMLElement>('.army-strip');
          tile = body?.querySelector<HTMLElement>(`[data-army-category="${arg}"]`);
        }
        if (body && tile) {
          const left =
            body.scrollLeft +
            tile.getBoundingClientRect().left -
            body.getBoundingClientRect().left -
            parseFloat(getComputedStyle(body).paddingLeft);
          body.scrollTo({
            // Troops returns to the catalog entrance, including the Army tools.
            left: arg === 'troops' ? 0 : left,
            top: 0,
            behavior: m.reducedMotion ? 'instant' : 'smooth',
          });
        }
        break;
      }
      case 'troop-info':
        this.inspectedTroop = arg as TroopKind;
        this.show('troop-info');
        break;
      case 'spell-info':
        this.inspectedSpell = arg as SpellKind;
        this.show('spell-info');
        break;
      case 'research-view': {
        this.show('research');
        const card = this.modalEl.querySelector<HTMLElement>(`[data-research-kind="${arg}"]`);
        if (card?.hidden) {
          this.researchFilter.query = '';
          this.researchFilter.family = 'all';
          this.patchResearchFilter();
        }
        card?.scrollIntoView({ block: 'nearest' });
        card?.querySelector('h3')?.focus({ preventScroll: true });
        break;
      }
      case 'research-filter':
        this.researchFilter.open = !this.researchFilter.open;
        if (!this.researchFilter.open) {
          this.researchFilter.query = '';
          this.researchFilter.family = 'all';
        }
        this.render();
        if (this.researchFilter.open)
          this.modalEl
            .querySelector<HTMLInputElement>('#research-search')
            ?.focus({ preventScroll: true });
        break;
      case 'research-filter-reset':
        this.researchFilter.query = '';
        this.researchFilter.family = 'all';
        this.patchResearchFilter(true);
        this.modalEl
          .querySelector<HTMLInputElement>('#research-search')
          ?.focus({ preventScroll: true });
        break;
      case 'research':
        this.show('research');
        break;
      case 'research-start': {
        const idle = !m.state.research;
        m.research(arg as ResearchKind);
        if (idle && m.state.research) this.audio.effect('Troop Upgrade Start', 'build');
        break;
      }
      case 'research-finish':
        m.finishResearch();
        break;
      case 'train-five':
        m.train(arg as TroopKind, 5);
        break;
      case 'brew':
        // The model announces the change; its scheduled render covers the drawer.
        m.brew(arg as SpellKind);
        break;
      case 'brew-five':
        m.brew(arg as SpellKind, 5);
        break;
      case 'army-presets':
      case 'cookbook': {
        const fromTab = this.actionSource?.matches('.preset-tabs [role="tab"]');
        this.show(verb);
        if (fromTab) this.focusPresetTab();
        break;
      }
      case 'cookbook-filter-reset':
        this.cookbookFilter = 'all';
        this.patchCookbookFilter(true);
        this.modalEl.querySelector<HTMLSelectElement>('#cookbook-filter')?.focus();
        break;
      case 'recipe-use': {
        if (this.panel !== 'cookbook' || m.battle) break;
        const recipe = m.armyRecipes.find(({ id }) => id === arg);
        if (!recipe || m.armyPreparationIssue(recipe.army, recipe.spells)) break;
        if (!m.presetHeroPlan(recipe).changes.length) {
          m.useArmyRecipe(arg);
          break;
        }
        this.recipeConfirmation = {
          id: recipe.id,
          scroll: this.modalEl.querySelector('.modal-body')?.scrollTop ?? 0,
        };
        this.show('recipe-confirm');
        break;
      }
      case 'recipe-confirm-cancel':
        if (this.panel === 'recipe-confirm') this.returnToRecipe();
        break;
      case 'recipe-confirm-use':
        if (this.panel !== 'recipe-confirm' || !this.recipeConfirmation) break;
        if (m.useArmyRecipe(this.recipeConfirmation.id)) this.returnToRecipe();
        else this.render();
        break;
      case 'guide-skip':
        m.skipPracticeGuide();
        break;
      case 'attack-guided':
        if (
          this.panel !== 'campaign-scout' ||
          Number(arg) !== this.scoutedStage ||
          !scoutView(m, this.scoutedStage)?.canGuide
        ) {
          this.render();
          break;
        }
        m.startCampaign(Number(arg), true);
        if (m.battle) {
          this.panel = null;
          this.drawerPanel = null;
          this.resultShown = false;
          this.audio.feedback('deploy');
        }
        this.render();
        break;
      case 'recipe-save': {
        const [id, slot] = arg.split(',');
        const target = slot === undefined
          ? (m.state.armyPresets ?? [null, null, null]).findIndex(p => !p)
          : Number(slot);
        if (m.saveArmyRecipe(id, slot === undefined ? undefined : target)) {
          this.render();
          // The third Save becomes three numbered overwrite targets. Keep focus on the saved slot.
          const action = m.state.armyPresets?.every(Boolean) ? `recipe-save:${id},${target}` : `recipe-save:${id}`;
          this.modalEl.querySelector<HTMLElement>(`[data-action="${action}"]`)?.focus({ preventScroll: true });
        }
        break;
      }
      case 'battle-log':
        this.show('battle-log');
        break;
      case 'log-prepare': {
        if (this.panel !== 'battle-log' || m.battle) break;
        const position = m.state.raidLog?.findIndex(record => record.id === Number(arg)) ?? -1;
        if (arg && (position < 0 || battleLogRow(m,m.state.raidLog![position],position).retry?.action !== a)) break;
        if (!arg && m.armyReady) break;
        this.showDrawer('army');
        break;
      }
      case 'log-cargo': {
        if (this.panel !== 'battle-log' || m.battle) break;
        const position = m.state.raidLog?.findIndex(record => record.id === Number(arg)) ?? -1;
        if (position < 0) break;
        const record = m.state.raidLog![position];
        const row = battleLogRow(m,record,position);
        if (!row.cargo || row.retry?.action !== a) break;
        this.cargoLogReturn = this.captureBattleLogReturn();
        this.practiceCargo = recordedCargoDraft(m, record);
        this.show('practice-cargo');
        break;
      }
      case 'army-share':
        void this.shareArmy(arg === 'current' ? undefined : Number(arg));
        break;
      case 'preset-jump': {
        if (this.panel !== 'army-presets') break;
        const target = this.modalEl.querySelector<HTMLElement>(arg === 'current' ? '#quick-current' : arg === 'shared' ? '#quick-shared' : `[data-preset-slot="${arg}"]`);
        target?.scrollIntoView({ block: 'start' });
        target?.querySelector<HTMLElement>('[data-quick-heading]')?.focus({ preventScroll: true });
        break;
      }
      case 'army-code-clear':
        this.sharedArmyCode = '';
        this.sharedArmyCopy = false;
        this.patchSharedArmyPreview();
        this.modalEl.querySelector<HTMLInputElement>('#army-code')?.focus({ preventScroll: true });
        break;
      case 'army-import': {
        const code = armyFromLink(this.sharedArmyCode) ?? this.sharedArmyCode.trim();
        if (m.useSharedArmy(code)) {
          this.sharedArmyCode = '';
          this.sharedArmyCopy = false;
        }
        this.render();
        break;
      }
      case 'preset-save': {
        const slot = Number(arg);
        m.saveArmyPreset(
          slot,
          document.querySelector<HTMLInputElement>(`#preset-name-${arg}`)?.value,
        );
        break;
      }
      case 'preset-load':
        m.loadArmyPreset(Number(arg));
        break;
      case 'remove-troop':
        m.removeTroop(arg as TroopKind);
        break;
      case 'remove-spell':
        m.removeSpell(arg as SpellKind);
        break;
      case 'remove-all-troop':
        m.removeTroop(arg as TroopKind, Infinity);
        break;
      case 'remove-all-spell':
        m.removeSpell(arg as SpellKind, Infinity);
        break;
      case 'train-fill':
        m.fillTroop(arg as TroopKind);
        break;
      case 'brew-fill':
        m.fillSpell(arg as SpellKind);
        break;
      case 'clear-army':
        m.clearArmy();
        break;
      case 'replay':
        if (m.battle?.finished && !m.replay &&
            (this.resultBattle !== m.battle || battleResultView(m)?.replay.id !== Number(arg))) break;
        if (m.startReplay(Number(arg))) {
          this.replayLogReturn =
            this.panel === 'battle-log' ? this.captureBattleLogReturn() : undefined;
          clearTimeout(this.toastTimer);
          document.querySelector('#toast')?.classList.remove('show');
          this.panel = null;
          this.drawerPanel = null;
          this.resultShown = false;
          this.render();
          const position = this.hudEl.querySelector<HTMLElement>('#replay-progress:enabled');
          (position ?? this.hudEl.querySelector<HTMLElement>('[data-action="replay-exit"]'))?.focus(
            { preventScroll: true },
          );
        }
        break;
      case 'replay-pause': {
        const view = this.replayView();
        const intent = this.actionSource?.dataset.replayIntent;
        if (view?.canPlay && (!intent || intent === view.playbackAction)) m.toggleReplay();
        else this.scheduleRender();
        break;
      }
      case 'scout-inspect':
        if (!m.clearScoutingSelection()) break;
        this.scene.interruptDeploymentInput();
        this.updateLive();
        break;
      case 'battle-speed':
        if (m.battle && !m.battle.finished && !m.replay) m.cycleBattleSpeed();
        break;
      case 'replay-speed':
        m.setReplaySpeed(Number(arg));
        break;
      case 'replay-restart':
        if (this.replayView()?.canRestart) m.restartReplay();
        break;
      case 'replay-jump': {
        const view = this.replayView();
        if (view && ((arg === '-10' && view.canBack) || (arg === '10' && view.canForward)))
          m.seekReplay(view.time + Number(arg));
        break;
      }
      case 'replay-skip':
        if (this.replayView()?.canFirst) m.skipReplayScouting();
        break;
      case 'replay-export': {
        try {
          const data = m.replayRecording(arg ? Number(arg) : undefined);
          if (data) void deliverFile(replayFileText(data), REPLAY_FILE_NAME, 'Crown & Clan replay');
          else this.toast('This recording is no longer available.');
        } catch (error) {
          this.toast(error instanceof Error ? error.message : 'Could not export this replay.');
        }
        break;
      }
      case 'replay-import':
        if (this.panel === 'battle-log' && !m.battle)
          document.querySelector<HTMLInputElement>('#import-replay-file')!.click();
        break;
      case 'replay-exit': {
        if (!m.replay) break;
        const raid = m.goblinRaid;
        const recordId = m.replay?.recordId;
        const previous = this.replayLogReturn;
        this.replayLogReturn = undefined;
        m.returnHome();
        this.resultShown = false;
        // The opening raid hands back to the coach; other replays return to the log.
        if (raid) {
          this.panel = null;
          this.render();
          this.root.querySelector<HTMLElement>('.coach-target')?.focus({ preventScroll: true });
        } else if (previous) this.returnToBattleLog(previous);
        else {
          this.show('battle-log');
          if (recordId != null) {
            const watch = this.modalEl.querySelector<HTMLElement>(
              `[data-action="replay:${recordId}"]`,
            );
            const target = watch ?? this.modalEl.querySelector<HTMLElement>(`#raid-title-${recordId}`) ??
              this.modalEl.querySelector<HTMLElement>('#battle-log-heading');
            if (target) {
              this.focusBefore = focusMark(this.hudEl.querySelector('[data-action="battle-log"]'));
              // Returning from a result has no prior scroll to preserve: center the record action.
              target.scrollIntoView({ block: 'center', inline: 'nearest' });
              target.focus({ preventScroll: true });
            }
          }
        }
        break;
      }
      case 'goblin-raid':
        m.watchGoblinRaid();
        this.panel = null;
        this.drawerPanel = null;
        this.render();
        this.hudEl.querySelector<HTMLElement>('.goblin-raid-controls [data-action="replay-exit"]')?.focus({ preventScroll: true });
        break;
      case 'ladder':
        if (!m.armyReady && this.panel === 'battle-log') {
          this.showDrawer('army');
          break;
        }
        m.startLadder(this.panel === 'campaign' ? this.campaignLadderReview : undefined);
        if (m.battle) {
          this.panel = null;
          this.drawerPanel = null;
          this.resultShown = false;
          this.audio.feedback('deploy');
        }
        this.render();
        break;
      case 'practice-cargo':
        if (this.panel !== 'campaign' || !canOpenPracticeCargo(m)) break;
        this.cargoLogReturn = undefined;
        this.practiceCargo = [];
        this.show('practice-cargo');
        break;
      case 'practice-cargo-back':
        if (this.panel === 'practice-cargo') this.returnFromPracticeCargo();
        break;
      case 'practice-cargo-clear':
        if (this.panel !== 'practice-cargo' || !practiceCargoView(m, this.practiceCargo).canClear)
          break;
        this.practiceCargo = [];
        this.render();
        break;
      case 'practice-cargo-add':
      case 'practice-cargo-remove': {
        if (this.panel !== 'practice-cargo' || m.battle) break;
        const next = changePracticeCargo(
          m,
          this.practiceCargo,
          arg as TroopKind,
          verb === 'practice-cargo-add',
        );
        if (next) this.practiceCargo = next;
        this.render();
        break;
      }
      case 'practice-cargo-start': {
        if (this.panel !== 'practice-cargo') break;
        const view = practiceCargoView(m, this.practiceCargo);
        if (!view.setup) {
          this.render();
          break;
        }
        // Revalidate the current selection, then let the practice entry snapshot the cargo.
        m.startBattle(0, true, 'valley-v1', undefined, view.setup.troops);
        if (!m.battle) {
          m.notify('Check your Clan Castle, troop housing and prepared siege.');
          this.render();
          break;
        }
        this.practiceCargo = [];
        this.cargoLogReturn = undefined;
        this.panel = null;
        this.drawerPanel = null;
        this.resultShown = false;
        this.render();
        break;
      }
      case 'practice':
        m.startBattle(0, true);
        if (m.battle) {
          this.panel = null;
          this.drawerPanel = null;
          this.resultShown = false;
        }
        this.render();
        break;
      case 'raid-again-guided':
      case 'raid-again': {
        const battle = m.battle;
        if (!battle?.finished || m.replay || this.resultBattle !== battle || (verb === 'raid-again-guided' && !battle.fixedArmy)) break;
        m.returnHome();
        // Practice levels supply their army again; the player's Last army stays at home.
        if (!battle.practice && !battle.fixedArmy && (!m.retrain() || !m.armyReady)) {
          this.resultShown = false;
          this.showDrawer('army', false, {
            index: battle.index,
            catalog: battle.catalog,
            ladder: !!battle.ladder,
          });
          break;
        }
        // Another ladder match meets a new opponent, not the one just fought.
        if (battle.ladder) m.startLadder();
        else if (battle.fixedArmy) m.startCampaign(battle.index, verb === 'raid-again-guided');
        else
          m.startBattle(
            battle.index,
            battle.practice,
            battle.catalog,
            undefined,
            battle.siegeCargo?.troops,
          );
        this.resultShown = false;
        this.panel = null;
        this.render();
        break;
      }
      case 'repeat-adjusted-attack': {
        const repeat = this.repeatAttack;
        if (!repeat || this.drawerPanel !== 'army' || !m.armyReady || m.battle) break;
        if (repeat.ladder) m.startLadder();
        else m.startBattle(repeat.index, false, repeat.catalog);
        if (m.battle) {
          this.repeatAttack = undefined;
          this.drawerPanel = null;
          this.panel = null;
          this.resultShown = false;
        }
        this.render();
        break;
      }
      case 'retrain':
        m.retrain();
        break;
      case 'campaign':
        if (this.panel === 'campaign-scout') this.returnFromScout();
        else this.show('campaign');
        break;
      case 'settings':
        this.show('settings');
        break;
      case 'star-bonus': {
        if (this.panel !== 'achievements' || !this.bonusReview) break;
        const review = this.bonusReview;
        const taken = m.collectStarBonus(review);
        if (taken) this.bonusReceipt = review;
        this.render();
        const target = this.modalEl.querySelector<HTMLElement>(
          taken ? '#star-bonus-receipt' : '.star-bonus-head',
        );
        target?.scrollIntoView({ block: 'nearest' });
        target?.focus({ preventScroll: true });
        break;
      }
      case 'bonus-treasury':
        if (this.panel === 'achievements' && m.clanCastle) this.show('treasury');
        break;
      case 'achievement-jump': {
        if (this.panel !== 'achievements') break;
        const target = this.modalEl.querySelector<HTMLElement>(
          arg === 'bonus' ? '.star-bonus-head' : '.achievement-heading',
        );
        target?.scrollIntoView({ block: 'start' });
        target?.focus({ preventScroll: true });
        break;
      }
      case 'achievements':
        this.show('achievements');
        break;
      case 'help':
        this.show('help');
        break;
      case 'info':
        this.show('info');
        break;
      case 'layouts':
        this.show('layouts');
        break;
      case 'layout-save':
        m.saveLayout(Number(arg));
        break;
      case 'layout-load':
        m.loadLayout(Number(arg));
        break;
      case 'layout-share':
        void this.shareLayout(Number(arg));
        break;
      case 'layout-import': {
        const review = sharedLayoutView(m, this.layoutCode);
        if (review.canCopy && m.importLayout(review.code, Number(arg)) !== false) {
          this.layoutCode = '';
          this.layoutShareTicket++;
          this.render();
          const next = this.modalEl.querySelector<HTMLElement>(`[data-action="layout-load:${arg}"]`);
          next?.scrollIntoView({ block: 'nearest' });
          next?.focus({ preventScroll: true });
        }
        break;
      }
      case 'edit':
        m.beginEdit();
        this.drawerPanel = null;
        this.panel = null;
        this.render();
        this.hudEl.querySelector<HTMLElement>('#editor-heading')?.focus({ preventScroll: true });
        break;
      case 'edit-done':
        this.scene.cancelEditorGesture();
        m.cancel();
        m.endEdit();
        if (this.scene.keyCursor) this.scene.toggleKeyCursor(false);
        this.panel = null;
        this.render();
        this.hudEl
          .querySelector<HTMLElement>('[data-action="edit"]')
          ?.focus({ preventScroll: true });
        break;
      case 'edit-scout':
        m.toggleEditScoutView();
        this.audio.play('click');
        this.render();
        break;
      case 'edit-photo':
        m.toggleEditPhotoMode();
        this.audio.play('click');
        this.render();
        break;
      case 'next-ladder':
        if (m.nextLadderMatch()) {
          this.clouds.play(m.reducedMotion);
          this.audio.playCloudSweep();
          this.resultShown = false;
          this.lastCountdownSec = -1;
          this.render();
        }
        break;
      case 'undo':
      case 'redo': {
        if (m.wallMove || m.placement || m.decorationPlacement || m.movingObstacle !== null) {
          m.notify('Finish or cancel the preview before using layout history.');
          break;
        }
        if (m.holdingBuildingForEdit) {
          this.scene.cancelEditorGesture();
          m.notify('Move canceled. The original position is kept.');
          break;
        }
        const fromButton =
          document.activeElement?.matches(`[data-action="${verb}"]`) ||
          this.actionSource?.matches(`[data-action="${verb}"]`);
        if (verb === 'undo') m.undo();
        else m.redo();
        this.render();
        if (fromButton && !this.hudEl.querySelector(`[data-action="${verb}"]:enabled`))
          (
            this.hudEl.querySelector<HTMLElement>(
              `[data-action="${verb === 'undo' ? 'redo' : 'undo'}"]:enabled`,
            ) ?? this.hudEl.querySelector<HTMLElement>('#editor-heading')
          )?.focus({ preventScroll: true });
        break;
      }
      case 'tab':
        this.tab = arg;
        this.render();
        break;
      case 'collect-building':
        m.collect(Number(arg));
        break;
      case 'collect':
        // Each collect effect plays its resource's own sound.
        m.collect(
          undefined,
          arg === 'gold' || arg === 'elixir' || arg === 'dark' ? arg : undefined,
        );
        break;
      case 'build':
        m.beginBuild(arg as BuildingKind);
        if (m.placement) this.drawerPanel = null;
        this.render();
        break;
      case 'confirm-place': {
        // The floating button confirms the recorded ghost tile, not the tile
        // underneath the button. Recheck live eligibility before spending.
        if (
          m.battle ||
          this.panel ||
          this.drawerPanel ||
          this.dragging ||
          this.canvasPlaceEl.hidden ||
          !this.scene.ghostScreenPoint()?.valid ||
          this.placementBlocker()
        ) break;
        if (this.scene.confirmGhostPlacement()) {
          this.positionCanvasPlaceActions(null);
          this.render();
          document.getElementById('game')?.focus({ preventScroll: true });
        }
        break;
      }
      case 'decoration':
        m.beginDecoration(arg);
        if (m.decorationPlacement) this.drawerPanel = null;
        this.render();
        break;
      case 'decoration-move':
        this.stashConfirm = null;
        m.moveDecoration(Number(arg));
        break;
      case 'decoration-stash':
        if (m.selectedDecoration?.id !== Number(arg)) break;
        this.stashConfirm = Number(arg);
        this.render();
        this.contextEl
          .querySelector<HTMLElement>('[data-action="decoration-stash-cancel"]')
          ?.focus({ preventScroll: true });
        break;
      case 'decoration-stash-cancel': {
        const id = this.stashConfirm;
        this.stashConfirm = null;
        this.render();
        if (id !== null)
          this.contextEl
            .querySelector<HTMLElement>(`[data-action="decoration-stash:${id}"]`)
            ?.focus({ preventScroll: true });
        break;
      }
      case 'decoration-stash-confirm':
        if (this.stashConfirm !== Number(arg) || m.selectedDecoration?.id !== Number(arg)) break;
        this.stashConfirm = null;
        if (m.stashDecoration(Number(arg))) {
          this.render();
          this.hudEl.querySelector<HTMLElement>('.shop-btn')?.focus({ preventScroll: true });
        }
        break;
      case 'cancel': {
        this.stashConfirm = null;
        if (m.wallMove) {
          this.scene.cancelEditorGesture();
          if (this.scene.keyCursor) this.scene.toggleKeyCursor(false);
          m.cancel();
          m.notify('');
          this.render();
          document.getElementById('game')?.focus({ preventScroll: true });
          break;
        }
        const closingEditorSelection =
          (m.editing || !!m.wallAxis) && (m.selected !== null || !!m.selectedDecoration);
        const placing = !!(m.placement || m.decorationPlacement || m.movingObstacle !== null);
        const moving =
          m.moving !== null || m.movingDecoration !== null || m.movingObstacle !== null;
        if (this.cancelDrawerDrag) this.cancelDrawerDrag();
        else m.cancel();
        if (placing) {
          this.render();
          const next =
            moving || m.editing
              ? document.getElementById('game')
              : this.hudEl.querySelector<HTMLElement>('.shop-btn');
          next?.focus({ preventScroll: true });
        } else if (closingEditorSelection) {
          this.render();
          document.getElementById('game')?.focus({ preventScroll: true });
        }
        break;
      }
      case 'upgrade':
        m.upgrade(Number(arg));
        this.audio.play('build');
        break;
      case 'finish':
        m.finish(Number(arg));
        break;
      case 'move':
        m.move(Number(arg));
        if (m.editing) {
          this.render();
          document.getElementById('game')?.focus({ preventScroll: true });
        }
        break;
      case 'boost-super':
        m.boostSuperTroop(arg as TroopKind);
        break;
      case 'super-cancel-request': {
        const kind = arg as TroopKind;
        const end = m.state.superBoosts?.[kind] ?? 0;
        if (superOriginal(kind) && end > m.clock) {
          this.superCancelConfirm = { kind, end };
          this.render();
        }
        break;
      }
      case 'super-cancel-keep':
        this.superCancelConfirm = null;
        this.render();
        break;
      case 'super-cancel-confirm': {
        const confirmation = this.superCancelConfirm;
        this.superCancelConfirm = null;
        if (
          !confirmation ||
          confirmation.kind !== arg ||
          !m.cancelSuperBoost(confirmation.kind, confirmation.end)
        )
          this.render();
        break;
      }
      case 'train':
        m.train(arg as TroopKind);
        break;
      case 'attack': {
        const index = Number(arg);
        if (this.panel === 'campaign-scout') {
          if (index !== this.scoutedStage) break;
          const view = scoutView(m, index);
          if (!view || !view.row.gate.open || m.battle) {
            this.render();
            break;
          }
        }
        if (
          (this.panel === 'campaign' || this.panel === 'campaign-scout') &&
          !m.armyReady &&
          m.campaignOpen(index) &&
          !campaignPending(index) &&
          !practiceLevelAt(index)
        ) {
          if (this.panel === 'campaign') this.action(`campaign-scout:${index}`);
          else this.showDrawer('army', true);
          break;
        }
        m.startCampaign(index);
        if (m.battle) {
          this.panel = null;
          this.drawerPanel = null;
          this.resultShown = false;
          this.audio.feedback('deploy');
        }
        this.render();
        break;
      }
      case 'siege-end':
        if (
          m.deployedSiege &&
          (!this.actionSource?.dataset.siegeId ||
            Number(this.actionSource.dataset.siegeId) === m.deployedSiege.id)
        )
          m.endSiege();
        break;
      case 'troop':
        if (
          !m.battle ||
          !Object.hasOwn(TROOPS, arg) ||
          !battleTroopView(m, arg as DeployTroopKind).canSelect
        )
          break;
        this.scene.interruptDeploymentInput();
        m.activeHero = false;
        m.activeHeroKind = null;
        m.activeTroop = arg as DeployTroopKind;
        m.activeSpell = null;
        this.audio.playCardSelect('troop');
        // Selection only moves the highlight and hint, which updateLive patches in place.
        this.updateLive();
        document
          .querySelector(`[data-action="troop:${arg}"]`)
          ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        break;
      case 'spell':
        if (
          !m.battle ||
          !Object.hasOwn(SPELLS, arg) ||
          !battleSpellView(m, arg as SpellKind).canSelect
        )
          break;
        this.scene.interruptDeploymentInput();
        m.activeHero = false;
        m.activeHeroKind = null;
        m.activeSpell = m.activeSpell === arg ? null : (arg as SpellKind);
        this.audio.playCardSelect('spell');
        this.updateLive();
        document
          .querySelector(`[data-action="spell:${arg}"]`)
          ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        break;
      case 'surrender':
        if (m.battle?.started && !m.battle.finished && !m.replay) this.show('surrender');
        break;
      case 'end':
        // A release from an old review must never end a different battle.
        if (
          this.panel === 'surrender' &&
          this.surrenderBattle === m.battle &&
          m.battle?.started &&
          !m.battle.finished &&
          !m.replay
        ) {
          this.panel = null;
          this.surrenderBattle = undefined;
          m.finishBattle();
        }
        this.render();
        break;
      case 'home':
        // A held Return home button can outlive the scouting phase that rendered it.
        if (m.battle?.started && !m.battle.finished && !m.replay) {
          this.show('surrender');
          break;
        }
        m.returnHome();
        this.panel = null;
        this.resultShown = false;
        this.render();
        break;
      case 'zoom-in':
        this.scene.zoomBy(1.15);
        break;
      case 'zoom-out':
        this.scene.zoomBy(1 / 1.15);
        break;
      case 'recenter':
        this.scene.resetCamera();
        break;
      case 'sound':
        m.state.settings.sound = !m.state.settings.sound;
        this.audio.enabled = m.state.settings.sound;
        m.changed();
        break;
      case 'music':
        m.state.settings.music = !m.state.settings.music;
        this.audio.music(m.state.settings.music);
        m.changed();
        break;
      case 'hero-ability-auto':
        m.state.settings.manualHeroAbilities = !m.state.settings.manualHeroAbilities;
        m.changed();
        break;
      case 'motion':
        m.toggleReducedMotion();
        applyMotionPreference(m);
        break;
      case 'battery':
        m.toggleBatterySaver();
        break;
      case 'haptics':
        m.toggleHaptics();
        break;
      case 'fullscreen':
        // Requested inside the tap: browsers grant full screen only to a user gesture.
        if (!this.fullscreen.available || this.fullscreenPending) break;
        this.fullscreenPending = true;
        this.render();
        void this.fullscreen.toggle().then((ok) => {
          this.fullscreenPending = false;
          if (!ok && this.panel === 'settings') this.toast('Your browser did not allow full screen.');
          if (this.panel === 'settings') this.render();
        });
        break;
      case 'claim': {
        if (this.panel !== 'achievements') break;
        const [id, tier] = arg.split(',');
        const expected = Number(tier);
        const entry = m.achievements.find((a) => a.def.id === id);
        if (entry?.next && Number.isInteger(expected) && m.claimAchievement(id, expected)) {
          this.achievementReceipt = {
            id,
            tier: expected + 1,
            gems: entry.next.gems,
            xp: entry.next.xp,
          };
          this.audio.effect('Collect Diamonds', 'collect');
        }
        this.render();
        const card = this.modalEl.querySelector<HTMLElement>(`[data-achievement="${id}"]`);
        const heading = card?.querySelector<HTMLElement>('h3');
        // The card may move as it is no longer claimable; stay with that achievement.
        card?.scrollIntoView({ block: 'nearest' });
        heading?.focus({ preventScroll: true });
        break;
      }
      case 'offline-retry':
        if (offlineStatus() === 'partial' && !retryOfflineWarm()) this.toast('Offline storage is not ready. Try again when the connection is available.');
        this.render();
        break;
      case 'import-cancel':
        if (this.applyingVillage) break;
        this.backupImportTicket++;
        this.pendingImport = null;
        this.pendingImportName = '';
        this.show('settings');
        this.modalEl.querySelector('.settings-body')?.scrollTo(0, this.backupSettingsScroll);
        this.modalEl.querySelector<HTMLButtonElement>('[data-action="import"]')?.focus();
        break;
      case 'import-confirm': {
        const data = this.pendingImport;
        if (this.panel !== 'import-confirm' || this.applyingVillage || !data || m.battle || data !== this.importReviewData || this.importReviewVillage !== m.state) {
          this.render();
          break;
        }
        this.pendingImport = null;
        this.startVillageApply('Keeping your previous village and restoring the backup…');
        void keepReplacedVillage(m.state).catch(() => false).then(kept => this.applyVillage(data,
          kept ? 'Village restored successfully. Undo it from Settings.' : 'Village restored successfully. The previous village could not be kept for Undo.',
        ));
        break;
      }
      case 'import-undo': {
        const replaced = replacedVillage();
        if (!replaced || m.battle || this.applyingVillage || replaced.at !== this.settingsRollbackAt) { this.render(); break; }
        this.startVillageApply('Restoring your previous village…');
        void this.applyVillage(replaced.state, 'Your previous village is back.').then(saved => {
          if (saved && replacedVillage()?.at === replaced.at) forgetReplacedVillage();
        });
        break;
      }
      case 'layout-undo':
        m.undoSlot('layout', Number(arg));
        break;
      case 'preset-undo':
        m.undoSlot('preset', Number(arg));
        break;
      case 'export':
      case 'export-village': {
        const recordings = verb === 'export';
        const file = saveFileText(m.state, recordings);
        // A share sheet the player closed exported nothing, so it gets no confirmation.
        void deliverFile(file.text, saveFileName(recordings), 'Crown & Clan village').then(
          (delivery) => {
            if (delivery === 'cancelled') return;
            this.toast(
              !recordings
                ? 'Your village backup has been exported without recordings.'
                : file.droppedRecordings
                  ? `Your village backup has been exported. ${file.droppedRecordings} oldest recording${file.droppedRecordings === 1 ? ' was' : 's were'} left out to fit the file limit.`
                  : 'Your village backup has been exported.',
            );
          },
        ).catch(() => this.toast('The backup could not be exported. Try again.'));
        break;
      }
      case 'import':
        document.querySelector<HTMLInputElement>('#import-file')!.click();
        break;
      case 'help-jump': {
        if (this.panel !== 'help' || !GUIDE_TOPICS.some(topic => topic.key === arg)) break;
        const heading = this.modalEl.querySelector<HTMLElement>(`#help-${arg}`);
        heading?.scrollIntoView({ block: 'start' });
        heading?.focus({ preventScroll: true });
        break;
      }
      case 'tutorial':
        if (this.panel === 'help') this.closePanel();
        break;
      case 'skip-tutorial':
        m.state.tutorial = true;
        m.changed();
        this.render();
        this.hudEl.querySelector<HTMLElement>('[data-action="help"]')?.focus({ preventScroll: true });
        break;
    }
  }
  private async importReplay(file: File) {
    try {
      if (file.size > MAX_REPLAY_FILE_BYTES)
        throw Error('Replay files must be smaller than 512 KB.');
      const replay = parseReplayFile(await file.text());
      // The file picker may take focus away from its launcher.
      const previous =
        this.panel === 'battle-log'
          ? this.captureBattleLogReturn(this.modalEl.querySelector('[data-action="replay-import"]'))
          : undefined;
      if (!this.model.openReplay(replay))
        throw Error('Finish your current attack before opening a replay.');
      this.replayLogReturn = previous;
      this.panel = null;
      this.drawerPanel = null;
      this.resultShown = false;
      this.render();
      this.toast('Shared replay opened. Your village is unchanged.');
    } catch (error) {
      this.toast(error instanceof Error ? error.message : 'Could not open this replay.');
    } finally {
      document.querySelector<HTMLInputElement>('#import-replay-file')!.value = '';
    }
  }
  /** A parsed backup waiting for the player to confirm it replaces this village. */
  private pendingImport: Save | null = null;
  private pendingImportName = '';
  private backupSettingsScroll = 0;
  private backupImportTicket = 0;
  private importReviewData: Save | null = null;
  private importReviewVillage?: Save;
  private applyingVillage = false;
  private applyingVillageMessage = '';
  private async import(file: File) {
    // Read requests are bound to the selected file and village. A later choice or
    // leaving the review must not let an older file reopen or replace the page.
    document.querySelector<HTMLInputElement>('#import-file')!.value = '';
    if (this.applyingVillage) return;
    if (this.model.battle) { this.toast('Return to your village before importing a backup.'); return; }
    const ticket = ++this.backupImportTicket;
    const current = this.model.state;
    const panel = this.panel;
    if (panel === 'import-confirm') {
      this.pendingImport = null;
      this.pendingImportName = '';
      this.render();
    }
    let data: Save | null = null;
    try {
      if (file.size <= MAX_SAVE_FILE_BYTES) data = parseSaveFile(await file.text());
    } catch { data = null; }
    if (ticket !== this.backupImportTicket || current !== this.model.state || panel !== this.panel || this.model.battle) return;
    if (!data) {
      this.toast(file.size > MAX_SAVE_FILE_BYTES ? 'That backup exceeds the 16 MB file limit.' : 'That backup is not a valid Crown & Clan village.');
      return;
    }
    // Review before anything is replaced.
    this.backupSettingsScroll = this.modalEl.querySelector('.settings-body')?.scrollTop ?? this.backupSettingsScroll;
    this.pendingImport = data;
    this.pendingImportName = file.name;
    this.show('import-confirm');
  }
  /** What a backup holds, beside the village it would replace. */
  private importConfirm() {
    const data = this.pendingImport;
    this.importReviewData = data;
    this.importReviewVillage = this.model.state;
    if (this.applyingVillage) return `<div class="modal-body import-review backup-applying" role="status" aria-live="polite" data-backup-state="applying"><h2 tabindex="-1">Restoring village</h2><p>${html(this.applyingVillageMessage)}</p><p>Keep this page open until the save finishes.</p></div>`;
    if (!data) return `<div class="modal-body import-review" data-backup-state="missing"><section class="backup-warning"><h2>No backup selected</h2><p>Choose a valid village backup from Settings. Your current village has not changed.</p></section></div><footer class="modal-footer backup-actions">${button('import-cancel','Back to Settings','game-btn stone')}</footer>`;
    const view = backupReviewView(this.model.state, data);
    const when = new Date(view.lastPlayed).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
    const labels: Record<string,string> = { gold: resource('gold'), elixir: resource('elixir'), dark: resource('dark'), gems: resource('gems') };
    return `<div class="modal-body confirm-body import-review" data-backup-state="review"><section class="backup-file-summary"><h2>Backup to restore</h2>${this.pendingImportName ? `<p class="backup-file-name">${html(this.pendingImportName)}</p>` : ''}<p>Last played ${html(when)}${view.earlier ? ' · Earlier than the current village' : ''}</p><p>Town Hall ${view.to.townhall} · ${n(view.to.buildings)} buildings and traps</p></section><table class="backup-comparison"><caption>Compare village progress</caption><thead><tr><th scope="col">Item</th><th scope="col">Current</th><th scope="col">Backup</th></tr></thead><tbody>${view.rows.map(row => `<tr data-backup-row="${row.key}" data-backup-changed="${row.changed}"><th scope="row">${labels[row.key] ?? ''}${html(row.label)}</th><td>${n(row.current)}</td><td>${n(row.backup)}${row.changed ? '<span class="visually-hidden"> (changed)</span>' : ''}</td></tr>`).join('')}</tbody></table><p class="backup-explanation">The backup replaces the whole village, including settings, army, research, timers and battle history. Stored recordings are not necessarily playable in this version.</p>${view.moved ? `<p class="backup-explanation">${n(view.moved)} building${view.moved === 1 ? ' was' : 's were'} moved to fit the current village grid during import.</p>` : ''}<section class="backup-warning"><h2>${icon('ShieldCheck',20)} Before replacing</h2><p>The game will try to keep your current village for Undo import in Settings. If this browser cannot save it, Undo may not be available. Cancel to export a separate copy first.</p></section></div><footer class="modal-footer backup-actions"><p>Replaces all village progress. Undo is not guaranteed.</p>${button('import-cancel','Cancel','game-btn stone')}${button('import-confirm',`${icon('Upload',18)} Replace village`,'game-btn orange','aria-description="Replace the current village with the selected backup"')}</footer>`;
  }
  private startVillageApply(message: string) {
    this.applyingVillage = true;
    this.applyingVillageMessage = message;
    this.backupImportTicket++;
    if (this.panel !== 'import-confirm') this.show('import-confirm');
    else this.render();
    this.modalEl.querySelector<HTMLElement>('.backup-applying h2')?.focus({ preventScroll: true });
  }
  /** Makes `data` the village: resets transient state, then saves it and says whether it stuck. */
  private async applyVillage(data: Save, done: string | Promise<string>) {
    this.model.state = data;
    this.model.starterFinalGrants = null;
    this.model.clearSlotHistory();
    this.presetNames.clear();
    this.model.returnHome();
    this.model.endEdit();
    this.model.tick(Date.now());
    applyMotionPreference(this.model);
    this.audio.effectsVolume = data.settings.effectsVolume ?? 1;
    this.audio.musicVolume = data.settings.musicVolume ?? MUSIC_VOLUME;
    this.audio.enabled = data.settings.sound;
    this.audio.music(data.settings.music);
    let saved = false;
    try {
      saved = await saveGame(data);
    } catch {
      saved = false;
    }
    this.setSaveState(saved);
    // A structural change keeps the timed save retrying until a write succeeds.
    this.model.changed();
    this.applyingVillage = false;
    this.applyingVillageMessage = '';
    this.pendingImportName = '';
    this.panel = null;
    this.render();
    this.hudEl.querySelector<HTMLElement>('[data-action="settings"]')?.focus({ preventScroll: true });
    if (!saved)
      this.toast(
        'Village restored for this session only: it could not be saved in this browser. Export it from Settings to keep it.',
      );
    else if (!this.showMapUpgrade()) this.toast(await done);
    return saved;
  }
  /**
   * Keyboard map access: M toggles a tile cursor that arrows (or WASD) move and Enter or Space
   * acts on (select, place, deploy), and B opens the building list. True when the key was used.
   */
  private mapKeys(e: KeyboardEvent) {
    const key = e.key.toLowerCase();
    if (key === BUILDING_LIST_KEY && !this.model.battle) {
      e.preventDefault();
      this.openBuildingList(true);
      return true;
    }
    if (key === MAP_CURSOR_KEY) {
      e.preventDefault();
      this.scene.toggleKeyCursor();
      if (this.scene.keyCursor) document.getElementById('game')?.focus({ preventScroll: true });
      this.announce(
        this.scene.keyCursor
          ? `Map cursor on. ${this.scene.describeKeyCursor()}. Arrows move, Enter acts, Escape leaves.`
          : 'Map cursor off',
      );
      return true;
    }
    if (!this.scene.keyCursor) return false;
    // Buttons keep their own Enter and Space.
    if (e.target instanceof HTMLButtonElement) return false;
    const moves: Record<string, [number, number]> = {
      arrowup: [0, -1],
      w: [0, -1],
      arrowdown: [0, 1],
      s: [0, 1],
      arrowleft: [-1, 0],
      a: [-1, 0],
      arrowright: [1, 0],
      d: [1, 0],
    };
    const move = moves[key];
    if (move) {
      e.preventDefault();
      this.scene.moveKeyCursor(move[0], move[1]);
      this.announce(this.scene.describeKeyCursor());
      return true;
    }
    if (key === 'enter' || key === ' ') {
      e.preventDefault();
      if (this.model.wallMove) {
        this.action('wall-place');
        return true;
      }
      this.scene.activateKeyCursor();
      // A selected building's card is keyboard-reachable at once.
      requestAnimationFrame(() =>
        this.contextEl
          .querySelector<HTMLElement>(
            this.model.editing
              ? '.editor-building [data-action^="move:"], .wall-context [data-action="info"]'
              : '.building-context [data-action="info"]',
          )
          ?.focus(),
      );
      return true;
    }
    return false;
  }
  /** Polite screen-reader announcement for keyboard map actions. */
  private announce(text: string) {
    const region = this.root.querySelector<HTMLElement>('#map-announcer');
    if (region) region.textContent = text;
  }
  private openBuildingList(focusSearch = false) {
    if (this.model.battle) return;
    this.show('buildings');
    if (focusSearch)
      this.modalEl
        .querySelector<HTMLInputElement>('#building-search')
        ?.focus({ preventScroll: true });
  }
  private setBuildingListFilter(field: HTMLInputElement | HTMLSelectElement) {
    if (field.id === 'building-search') {
      const query = field.value.slice(0, 64);
      if (query === this.buildingListFilter.query) return;
      this.buildingListFilter.query = query;
    } else {
      const category = field.value as BuildingListCategory;
      if (category !== 'All' && !BUILDING_LIST_CATEGORIES.includes(category)) return;
      if (category === this.buildingListFilter.category) return;
      this.buildingListFilter.category = category;
    }
    this.patchBuildingListFilter(true);
  }
  /** Native text and select controls stay mounted while their values filter the rows. */
  private patchBuildingListFilter(resetScroll = false) {
    const modal = this.modalEl.querySelector<HTMLElement>('[data-panel="buildings"]');
    if (!modal) return;
    const { query, category } = this.buildingListFilter;
    const search = modal.querySelector<HTMLInputElement>('#building-search');
    const select = modal.querySelector<HTMLSelectElement>('#building-category');
    if (search && search.value !== query) search.value = query;
    if (select && select.value !== category) select.value = category;
    let total = 0,
      shown = 0;
    for (const group of Array.from(modal.querySelectorAll<HTMLElement>('[data-building-group]'))) {
      let count = 0;
      const categoryMatches = category === 'All' || group.dataset.buildingGroup === category;
      for (const entry of Array.from(
        group.querySelectorAll<HTMLElement>('[data-building-list-search]'),
      )) {
        total++;
        entry.hidden =
          !categoryMatches || !matchesBuildingSearch(entry.dataset.buildingListSearch!, query);
        if (!entry.hidden) count++;
      }
      group.hidden = count === 0;
      shown += count;
      setText(group.querySelector('[data-building-group-count]'), n(count));
    }
    const reset = modal.querySelector<HTMLButtonElement>('[data-action="building-list-reset"]');
    if (reset) reset.disabled = !query && category === 'All';
    const empty = modal.querySelector<HTMLElement>('.building-list-empty');
    if (empty) empty.hidden = shown > 0;
    setText(
      modal.querySelector('[data-building-list-count]'),
      `Showing ${n(shown)} of ${n(total)} buildings`,
    );
    if (resetScroll) modal.querySelector('.building-list-body')?.scrollTo(0, 0);
  }
  /** Every owned building has its own stable row, even if there are many at the same level. */
  private buildingList() {
    const buildings = sortedVillageBuildings(this.model.state.buildings);
    const groups = BUILDING_LIST_CATEGORIES.map((category) => {
      const entries = buildings.filter((b) => BUILDINGS[b.kind].category === category);
      const rows = entries
        .map((b) => {
          const d = BUILDINGS[b.kind];
          const tile = buildingListTile(b);
          const art = hudAsset(
            b.kind,
            b.level,
            b.skeletonMode,
            b.xbowMode,
            b.infernoMode,
            b.spellMode ?? b.spellTowerWeapon,
            b.gearMode,
          );
          return `<li data-building-list-search="${html(buildingListSearchText(b))}">${button(`select-building:${b.id}`, `<img class="building-list-art" src="${art}" alt="" width="46" height="46" loading="lazy" decoding="async"><span class="building-list-copy"><b>${html(d.name)}</b><small>Level ${b.level} · ${tile}</small><span class="building-list-status" data-building-list-status></span></span>${icon('ChevronRight', 17)}`, 'building-list-item', `data-building-list-id="${b.id}" aria-label="Locate ${html(d.name)}, level ${b.level}, ${tile}"`)}</li>`;
        })
        .join('');
      return {
        category,
        count: entries.length,
        markup: `<section class="building-list-section" data-building-group="${category}" aria-labelledby="building-group-${category.toLowerCase()}"><h2 id="building-group-${category.toLowerCase()}">${category} <small data-building-group-count>${n(entries.length)}</small></h2><ul class="building-list">${rows}</ul></section>`,
      };
    });
    return `<div class="building-list-controls"><label class="building-search-label" for="building-search">Find a building<input id="building-search" type="text" inputmode="search" autocomplete="off" maxlength="64" placeholder="Name, level or tile"></label><label class="building-category-label" for="building-category">Category<select id="building-category"><option value="All">All (${n(buildings.length)})</option>${groups.map((g) => `<option value="${g.category}">${g.category} (${n(g.count)})</option>`).join('')}</select></label>${button('building-list-reset', 'Reset', 'game-btn stone building-list-reset', 'aria-label="Reset building filters" disabled')}<p class="building-list-count" role="status" data-building-list-count>Showing ${n(buildings.length)} of ${n(buildings.length)} buildings</p></div><div class="modal-body building-list-body" aria-label="Owned buildings">${groups.map((g) => g.markup).join('')}<p class="building-list-empty" hidden>No matching buildings. Change the search or category, or reset the filters.</p></div>`;
  }
  showMapUpgrade() {
    const moved = this.model.state.mapUpgrade?.moved;
    if (!moved) return false;
    delete this.model.state.mapUpgrade;
    this.model.changed(true);
    this.toast(
      `Village updated · ${moved} building${moved === 1 ? '' : 's'} moved to clear ground. Your progress is preserved.`,
    );
    return true;
  }
  private keydown(e: KeyboardEvent) {
    if (this.root.inert) return;
    if (e.target instanceof HTMLInputElement && e.target.id === 'replay-progress' &&
        ['Home','End','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','PageUp','PageDown'].includes(e.key))
      this.replayRangeCancelled = false;
    if (
      !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey &&
      e.target instanceof HTMLElement && e.target.matches('[role="tab"]') &&
      ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)
    ) {
      const tabs = Array.from(e.target.closest('[role="tablist"]')?.querySelectorAll<HTMLButtonElement>('[role="tab"]:not(:disabled)') ?? []);
      const index = tabs.indexOf(e.target as HTMLButtonElement);
      if (index >= 0) {
        e.preventDefault();
        const next = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (index + (e.key === 'ArrowLeft' ? -1 : 1) + tabs.length) % tabs.length;
        const action = tabs[next].dataset.action;
        if (next !== index) tabs[next].click();
        // Many tabs rerender their catalog or destination. Focus the replacement,
        // not the old detached node, and scroll the active tab into reach.
        const control = Array.from(this.root.querySelectorAll<HTMLElement>('[role="tab"]')).find((tab) => tab.dataset.action === action && tab.getAttribute('aria-selected') === 'true');
        control?.focus({ preventScroll: true });
        control?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        return;
      }
    }
    // Results are modal even though they do not set this.panel.
    const result = !!this.model.battle?.finished && !this.model.replay;
    if (
      e.key === 'Escape' &&
      !this.panel &&
      !result &&
      this.stashConfirm !== null &&
      this.model.selectedDecoration?.id === this.stashConfirm
    ) {
      e.preventDefault();
      this.action('decoration-stash-cancel');
      return;
    }
    if (e.key === 'Escape' && !this.panel && !result && this.model.wallMove) {
      e.preventDefault();
      this.action('cancel');
      return;
    }
    if (e.key === 'Escape' && !this.panel && !result && this.model.holdingBuildingForEdit) {
      e.preventDefault();
      this.scene.cancelEditorGesture();
      this.model.notify('Move canceled. The original position is kept.');
      document.getElementById('game')?.focus({ preventScroll: true });
      return;
    }
    if (
      e.key === 'Escape' &&
      !this.panel &&
      !result &&
      this.scene.keyCursor &&
      !this.cancelDrawerDrag
    ) {
      this.scene.toggleKeyCursor(false);
      this.announce('Map cursor off');
      return;
    }
    if (e.key === 'Escape' && !result) {
      if (this.cancelDrawerDrag) {
        e.preventDefault();
        this.action('cancel');
        return;
      }
      if (this.panel === 'campaign-scout') {
        this.returnFromScout();
      } else if (this.panel === 'practice-cargo') {
        this.returnFromPracticeCargo();
      } else if (this.panel) {
        this.closePanel();
      } else if (this.drawerPanel) {
        this.closeDrawer();
      } else if (
        this.model.placement ||
        this.model.decorationPlacement ||
        this.model.movingObstacle !== null
      )
        this.action('cancel');
      else if (this.model.editing) this.action('edit-done');
      else this.model.cancel();
    }
    if ((this.panel || result) && e.key === 'Tab') {
      const dialog = this.modalEl.querySelector<HTMLElement>('[role="dialog"]');
      const resultHeading = result && document.activeElement?.id === 'result-title';
      if (dialog) trapDialogTab(e, dialog, resultHeading);
    }
    if (this.panel || result || typingTarget(e.target instanceof Element ? e.target : null)) return;
    if (!e.metaKey && !e.ctrlKey && !e.altKey && this.mapKeys(e)) return;
    if (this.model.editing && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      this.action(e.shiftKey ? 'redo' : 'undo');
      return;
    }
    // Browser chords (Cmd/Ctrl+R reload, Cmd+1..9 tabs, Cmd+plus zoom) are never game keys.
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (this.model.wallMove) {
      if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        this.model.rotateWallMove();
      }
      if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        this.action('wall-place');
      }
      return;
    }
    if (!this.model.battle && e.key.toLowerCase() === 'r' && this.model.rotateSweeper()) {
      e.preventDefault();
      return;
    }
    // Space activates a focused control (Restart, Back, speed); otherwise it pauses the replay.
    if (this.model.replay && e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      this.action('replay-pause');
      return;
    }
    if (this.model.battle && !this.model.replay) {
      if (e.key.toLowerCase() === 'h') {
        if (!e.repeat) this.action('hero-select');
        return;
      }
      const troopIndex = TROOP_HOTKEYS.indexOf(e.key.toLowerCase());
      if (troopIndex >= 0) this.action(`troop:${TROOP_ORDER[troopIndex]}`);
      const spellIndex = SPELL_HOTKEYS.indexOf(e.key.toLowerCase());
      if (spellIndex >= 0 && !e.repeat) this.action(`spell:${SPELL_ORDER[spellIndex]}`);
    }
    if (e.key === '+' || e.key === '=') this.scene.zoomBy(1.15);
    if (e.key === '-') this.scene.zoomBy(1 / 1.15);
  }
  render() {
    // Rendering now satisfies any render already queued for the next frame.
    if (this.raf) {
      cancelAnimationFrame(this.rafId);
      this.raf = false;
    }
    // A structural update must not remove a control between press and release.
    if (this.pressedActions.size) {
      this.renderPending = true;
      this.updateLive();
      return;
    }
    this.renderPending = false;
    const m = this.model,
      b = m.battle;
    if (
      this.panel === 'surrender' &&
      (!b?.started || b.finished || b !== this.surrenderBattle || m.replay)
    ) {
      this.panel = null;
      this.surrenderBattle = undefined;
      this.focusBefore = null;
    }
    // A notice belongs to the mode that issued it. A village/Edit hint should
    // not cover a new battle, and a combat warning should not follow us home.
    if (this.toastScope && (this.toastScope.battle !== b || this.toastScope.editing !== m.editing))
      this.toast('');
    if (this.replayScrubPointer !== null && m.replay) {
      this.updateLive();
      return;
    }
    const drawerBody = this.drawerEl.querySelector('.drawer-body');
    const modalScroll = this.modalScrollBody()?.scrollTop ?? 0;
    const starterTrackScroll =
      this.modalEl.querySelector<HTMLElement>('.starter-track')?.scrollLeft ?? 0;
    const previousStarterState =
      this.modalEl.querySelector<HTMLElement>('.starter-body')?.dataset.starterState;
    for (const strip of Array.from(this.modalEl.querySelectorAll<HTMLElement>('.cookbook-body .quick-composition-strip')))
      if (!strip.closest('[hidden]')) this.cookbookStripScroll.set(strip.id, strip.scrollLeft);
    const armyDrawer = this.drawerPanel === 'army';
    let drawerScroll = armyDrawer ? 0 : (drawerBody?.scrollLeft ?? 0);
    let drawerScrollY = armyDrawer ? 0 : (drawerBody?.scrollTop ?? 0);
    const nextShopTab = this.drawerPanel === 'shop' ? this.tab : null;
    if (nextShopTab !== this.renderedShopTab) {
      if (this.renderedShopTab && drawerBody)
        this.shopTabScroll.set(this.renderedShopTab, drawerBody.scrollLeft);
      if (nextShopTab) {
        drawerScroll = this.shopTabScroll.get(nextShopTab) ?? 0;
        drawerScrollY = 0;
      }
    }
    let drawerRebuilt = false;
    const categoryScroll = this.drawerEl.querySelector('.shop-tabs')?.scrollLeft ?? 0;
    // Preserve the position across HUD rebuilds within a raid. A rematch can
    // replace the battle before the village HUD has had a chance to render.
    const armyScroll =
      b === this.hudBattle ? (this.hudEl.querySelector('.army-tray')?.scrollLeft ?? 0) : 0;
    const active = document.activeElement;
    const focused = focusMark(active);
    const expiredHeroCancel =
      this.heroCancelConfirm && !m.heroUpgradeCancellation(this.heroCancelConfirm)
        ? this.heroCancelConfirm
        : null;
    if (expiredHeroCancel) this.heroCancelConfirm = null;
    let rebuilt = false;
    const hudMarkup = b ? this.battleHUD() : this.homeHUD();
    const replayOrigin = m.replay ? (m.goblinRaid ? 'opening' : m.replay.recordId === null ? 'shared' : 'local') : '';
    const retainReplay = !!m.replay && this.hudReplay === m.replay &&
      this.hudEl.querySelector<HTMLElement>('.battle-replay-top')?.dataset.replayOrigin === replayOrigin &&
      !!this.hudEl.querySelector('.replay-controls');
    if (hudMarkup !== this.hudMarkup || (!!m.replay && !retainReplay)) {
      if (!retainReplay) {
        this.hudEl.innerHTML = hudMarkup;
        // The wallet may grow a new resource row without changing the selected card.
        this.anchorCard = null;
        rebuilt = true;
        this.syncLoops(this.hudEl);
      }
      this.hudMarkup = hudMarkup;
    }
    if (this.hasRendered && b !== this.hudBattle) {
      this.clearStarCallout();
      this.clouds.play(m.reducedMotion);
      this.audio.playCloudSweep();
    }
    this.hasRendered = true;
    this.hudBattle = b;
    if (this.hudReplay !== m.replay) {
      this.replayRangeCancelled = false;
      this.replayInputAt = -Infinity;
    }
    this.hudReplay = m.replay;
    const contextMarkup = this.context();
    if (contextMarkup !== this.contextMarkup) {
      const oldCard = this.contextEl.querySelector<HTMLElement>('.building-context[data-anchor]');
      const oldAnchor = oldCard?.dataset.anchor,
        oldTop = oldCard?.scrollTop ?? 0;
      this.contextEl.innerHTML = contextMarkup;
      const next = this.contextEl.querySelector<HTMLElement>('.building-context[data-anchor]');
      if (next && next.dataset.anchor === oldAnchor && oldTop) next.scrollTop = oldTop;
      this.contextMarkup = contextMarkup;
      rebuilt = true;
    }
    const nextParts = this.buildDrawerParts();
    const drawerChanged = !this.drawerPartsEqual(this.renderedDrawerParts, nextParts);
    if (drawerChanged) {
      // Updating an open sheet (+ Add, Remove, a shop tab) must not slide it in again.
      const updatingOpenDrawer =
        !!this.renderedDrawerParts && !!this.drawerPanel && this.drawerPanel === this.renderedDrawer;
      if (!updatingOpenDrawer || !nextParts || !this.patchDrawer(this.renderedDrawerParts, nextParts)) {
        if (armyDrawer && drawerBody) {
          drawerScroll = drawerBody.scrollLeft;
          drawerScrollY = drawerBody.scrollTop;
        }
        this.drawerEl.innerHTML = nextParts
          ? `${nextParts.open}${nextParts.head}${nextParts.body}${nextParts.items.join('')}</div>${nextParts.foot}</section>`
          : '';
        this.armyFillButtons = null;
        drawerRebuilt = true;
        if (updatingOpenDrawer)
          this.drawerEl
            .querySelector<HTMLElement>('.drawer-sheet')
            ?.style.setProperty('animation', 'none');
      }
      this.renderedDrawerParts = nextParts;
      this.renderedDrawer = nextParts ? this.drawerPanel : null;
      rebuilt = true;
    }
    this.renderedShopTab = nextParts ? nextShopTab : null;
    if (nextParts?.fills) this.updateArmyFill(nextParts.fills);
    this.drawerEl.classList.toggle('dragging', this.dragging);
    // An open sheet owns the bottom of the screen, so the bars beneath it step aside.
    this.root.classList.toggle('drawer-open', !!this.drawerPanel && !b);
    const result = b?.finished && !m.replay;
    if (!result) {
      this.resultBattle = undefined;
      this.resultShown = false;
    }
    // Drawers deliberately leave the map live; only real dialogs block it.
    this.scene.uiBlocked = !!this.panel || !!result;
    this.hudEl.inert = this.scene.uiBlocked;
    const buildingShortcut = this.root.querySelector<HTMLButtonElement>('.skip-link');
    if (buildingShortcut) buildingShortcut.hidden = !!b || this.scene.uiBlocked;
    this.contextEl.inert = this.scene.uiBlocked;
    this.drawerEl.inert = this.scene.uiBlocked;
    this.canvasPlaceEl.inert = this.scene.uiBlocked;
    this.canvasPlacementBoxes = null;
    this.positionCanvasPlaceActions(this.scene.ghostScreenPoint());
    const modalMarkup = result ? this.result() : this.panel ? this.modal() : '';
    if (modalMarkup !== this.modalMarkup) {
      const root = this.modalEl;
      const updatingOpenDialog =
        !!this.modalMarkup &&
        (result ? this.resultShown && this.resultBattle === b : this.panel !== null && this.panel === this.lastPanel);
      const patched =
        updatingOpenDialog &&
        !result &&
        (this.panel === 'campaign'
          ? this.patchCampaign(modalMarkup)
          : this.panel === 'practice-cargo'
            ? this.patchPracticeCargo()
            : this.panel === 'surrender'
              ? this.patchSurrender()
              : false);
      if (!patched) root.innerHTML = modalMarkup;
      this.observeCampaignMaps();
      // Updating research, settings or results must not fade/shrink an already open dialog.
      if (updatingOpenDialog)
        root.querySelectorAll<HTMLElement>('.modal, .modal-backdrop').forEach((el) => {
          el.style.animation = 'none';
        });
      this.modalMarkup = modalMarkup;
      if (this.panel === 'buildings') this.patchBuildingListFilter();
      if (this.panel === 'research') this.patchResearchFilter();
      if (this.panel === 'blacksmith' || this.panel === 'trader-equipment') this.modalEl.querySelector<HTMLElement>('.shop-tabs [aria-selected="true"]')?.scrollIntoView({block:'nearest',inline:'nearest'});
      if (this.panel === 'cookbook') {
        this.patchCookbookFilter();
        for (const strip of Array.from(root.querySelectorAll<HTMLElement>('.cookbook-body .quick-composition-strip')))
          strip.scrollLeft = this.cookbookStripScroll.get(strip.id) ?? 0;
      }
      // A different window starts at its own beginning; a live update must
      // not move the reader. Back/confirmation routes restore their own view.
      this.modalScrollBody()?.scrollTo(0, updatingOpenDialog ? modalScroll : 0);
      if (this.panel === 'starter' && updatingOpenDialog)
        this.modalEl.querySelector<HTMLElement>('.starter-track')?.scrollTo(starterTrackScroll, 0);
      rebuilt = true;
    }
    if (rebuilt) this.liveRefs = null;
    const armyTray = this.hudEl.querySelector('.army-tray');
    if (armyTray && armyTray.scrollLeft !== armyScroll) armyTray.scrollLeft = armyScroll;
    const body = this.drawerEl.querySelector('.drawer-body');
    // A patched Army drawer keeps its scroll container. Reading and writing its offsets
    // forces layout on every troop edit, even while its position stays the same.
    if (body && drawerChanged && (!armyDrawer || drawerRebuilt)) {
      body.scrollLeft = drawerScroll;
      body.scrollTop = drawerScrollY;
    }
    const categories = this.drawerEl.querySelector<HTMLElement>('.shop-tabs');
    const activeCategory = categories?.querySelector<HTMLElement>('.active');
    if (categories && activeCategory && drawerChanged) {
      categories.scrollLeft = categoryScroll;
      const bounds = categories.getBoundingClientRect();
      const tab = activeCategory.getBoundingClientRect();
      if (tab.right > bounds.right) categories.scrollLeft += tab.right - bounds.right;
      if (tab.left < bounds.left) categories.scrollLeft -= bounds.left - tab.left;
    }
    this.positionContext();
    this.markCoachTarget();
    this.scheduleToastPosition();
    // Every step satisfied: retire the coaching for good.
    if (!m.state.tutorial && !b && TUTORIAL.every((step) => step.done(m))) {
      m.state.tutorial = true;
      this.toast('That is the whole loop, Chief. The valley is yours from here.');
    }
    if (!b && this.deferredResultToast) {
      this.toast(this.deferredResultToast);
      this.deferredResultToast = undefined;
    }
    const drawerSwitched = this.drawerPanel !== this.lastDrawer;
    this.lastDrawer = this.drawerPanel;
    if (this.panel === 'campaign' && this.lastPanel !== 'campaign') this.positionCampaign();
    if (this.panel !== this.lastPanel) {
      if (this.panel === 'surrender')
        this.modalEl.querySelector<HTMLElement>('[data-surrender-keep]')?.focus({ preventScroll: true });
      else this.modalEl.querySelector<HTMLElement>('.modal [data-action="close"]')?.focus();
      this.lastPanel = this.panel;
    } else if (drawerSwitched) {
      // Opening moves focus into the sheet; closing returns it to the launcher if it was lost
      // (the launcher itself may have been rebuilt meanwhile).
      if (this.drawerPanel && !b)
        this.drawerEl.querySelector<HTMLElement>('.drawer-head h2')?.focus({ preventScroll: true });
      else if (!document.activeElement?.isConnected || document.activeElement === document.body)
        restoreFocusMark(this.drawerLauncher);
    } else if (
      expiredHeroCancel &&
      active?.matches('[data-action="hero-cancel-keep"], [data-action^="hero-cancel-confirm:"]')
    ) {
      this.focusHeroUpgrade(expiredHeroCancel);
    } else if (focused && active && !active.isConnected && (result || this.panel || !this.scene.uiBlocked)) {
      // The focused control (or text field, with its caret) was rebuilt: focus its replacement.
      restoreFocusMark(focused);
      if (result && !this.modalEl.contains(document.activeElement))
        this.modalEl.querySelector<HTMLElement>('#result-title')?.focus({ preventScroll: true });
      if (this.panel === 'battle-log' && !this.modalEl.contains(document.activeElement)) {
        const record = active.closest<HTMLElement>('[data-raid-id]')?.dataset.raidId;
        (
          (record ? this.modalEl.querySelector<HTMLElement>(`#raid-title-${record}`) : null) ??
          this.modalEl.querySelector<HTMLElement>('#battle-log-heading')
        )?.focus({ preventScroll: true });
      }
      if (
        this.panel === 'merge-confirm' &&
        focused.action === 'merge-confirm' &&
        !this.modalEl.querySelector('[data-action="merge-confirm"]:enabled')
      )
        this.modalEl
          .querySelector<HTMLElement>('[data-action="merge-cancel"]')
          ?.focus({ preventScroll: true });
      if (
        this.panel === 'shortfall' &&
        active.hasAttribute('data-shortfall-primary') &&
        !this.modalEl.contains(document.activeElement)
      )
        this.focusShortfallAction();
      if (
        this.panel === 'campaign' &&
        focused.action &&
        !this.modalEl.contains(document.activeElement)
      ) {
        const index = focused.action.startsWith('attack:')
          ? Number(focused.action.slice(7))
          : focused.action.startsWith('campaign-scout:')
            ? Number(focused.action.slice(15))
            : -1;
        const target =
          index >= 0
            ? this.modalEl.querySelector<HTMLElement>(`[data-action="campaign-scout:${index}"]`)
            : null;
        (target ?? this.modalEl.querySelector<HTMLElement>('#campaign-filter'))?.focus({
          preventScroll: true,
        });
      }
      if (
        this.panel === 'campaign-scout' &&
        active.hasAttribute('data-scout-primary') &&
        !this.modalEl.contains(document.activeElement)
      )
        (
          this.modalEl.querySelector<HTMLElement>('[data-scout-primary]:enabled') ??
          this.modalEl.querySelector<HTMLElement>('.campaign-scout-actions button:enabled')
        )?.focus({ preventScroll: true });
      if (this.panel === 'practice-cargo' && !this.modalEl.contains(document.activeElement))
        this.modalEl
          .querySelector<HTMLElement>('[data-action="practice-cargo-back"]')
          ?.focus({ preventScroll: true });
      if (this.panel === 'buildings' && document.activeElement?.matches('.building-list-item'))
        document.activeElement.scrollIntoView({ block: 'nearest' });
      if (this.panel === 'builders' && active.closest('.builder-menu')) {
        const queue = this.modalEl.querySelector('.builder-menu');
        if (queue?.contains(document.activeElement))
          document.activeElement?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        else this.modalEl.querySelector<HTMLElement>('[data-action="close"]')?.focus({ preventScroll: true });
      }
    }
    if (
      this.panel === 'starter' &&
      previousStarterState === 'active' &&
      this.modalEl.querySelector<HTMLElement>('.starter-body')?.dataset.starterState === 'ended'
    ) {
      const target =
        this.modalEl.querySelector<HTMLElement>('#starter-final-heading') ??
        this.modalEl.querySelector<HTMLElement>('#starter-summary-heading');
      target?.scrollIntoView({ block: 'nearest' });
      target?.focus({ preventScroll: true });
    }
    if (result && (!this.resultShown || this.resultBattle !== b)) {
      this.resultShown = true;
      this.resultBattle = b;
      // Keep home notifications out of the outcome and show the latest one on return.
      this.deferredResultToast ??= this.root.querySelector('#toast.show')?.textContent || undefined;
      this.toast('');
      this.countUp();
      if ((b.result?.stars ?? 0) > 0) this.audio.play('victory');
      // A short viewport must open on the outcome, even when the actions are below the fold.
      this.modalEl.querySelector<HTMLElement>('#result-title')?.focus({ preventScroll: true });
    }
    this.updateLive();
    try {
      this.analytics.observe(this.analyticsContext());
    } catch {
      // Analytics must never break the game.
    }
  }
  /** Keep native campaign pickers mounted while their input events refresh the list. */
  private patchCampaign(markup: string) {
    const template = document.createElement('template');
    template.innerHTML = markup;
    const nav = this.modalEl.querySelector('.campaign-nav'),
      nextNav = template.content.querySelector('.campaign-nav');
    const filter = nav?.querySelector<HTMLSelectElement>('#campaign-filter'),
      nextFilter = nextNav?.querySelector<HTMLSelectElement>('#campaign-filter');
    const list = this.modalEl.querySelector<HTMLElement>('.campaign-list'),
      nextList = template.content.querySelector<HTMLElement>('.campaign-list');
    const parts = ['.modal-header', '.campaign-summary', '.campaign-rules'].map((selector) => [
      this.modalEl.querySelector(selector),
      template.content.querySelector(selector),
    ]);
    if (
      !nav ||
      !nextNav ||
      !filter ||
      !nextFilter ||
      !list ||
      !nextList ||
      parts.some(([old, next]) => !old || !next)
    )
      return false;
    for (const [old, next] of parts)
      if (old && next && old.outerHTML !== next.outerHTML) old.replaceWith(next);
    const currentContinue = nav.querySelector('[data-campaign-next]'),
      nextContinue = nextNav.querySelector('[data-campaign-next]');
    if (currentContinue && nextContinue && currentContinue.outerHTML !== nextContinue.outerHTML)
      currentContinue.replaceWith(nextContinue);
    else if (!currentContinue && nextContinue) nav.prepend(nextContinue);
    else if (currentContinue && !nextContinue) currentContinue.remove();
    // Both native select elements stay mounted through filtering and section changes.
    for (const option of Array.from(filter.options)) {
      const next = Array.from(nextFilter.options).find((o) => o.value === option.value);
      if (next) setText(option, next.textContent ?? '');
    }
    if (filter.value !== nextFilter.value) filter.value = nextFilter.value;
    // A mounted map image gains its src lazily. Comparing the whole list's HTML would
    // rebuild every card each time, so compare the stage's semantic key instead.
    const existing = new Map(Array.from(list.children).map((el) => [el.id, el as HTMLElement]));
    let cursor: ChildNode | null = list.firstChild;
    for (const next of Array.from(nextList.children) as HTMLElement[]) {
      const old = existing.get(next.id);
      existing.delete(next.id);
      let node = next;
      if (old) {
        if (old.dataset.campaignKey === next.dataset.campaignKey) node = old;
        else {
          const before = old.querySelector<HTMLImageElement>('img[data-campaign-map][src]'),
            after = next.querySelector<HTMLImageElement>('img[data-campaign-map]');
          if (before && after && before.dataset.campaignMap === after.dataset.campaignMap)
            after.src = before.src;
          if (old === cursor) cursor = old.nextSibling;
          old.replaceWith(next);
          // The replacement already occupies the old row's position.
          if (cursor === next.nextSibling) {
            cursor = next.nextSibling;
            continue;
          }
        }
      }
      if (node !== cursor) list.insertBefore(node, cursor);
      cursor = node.nextSibling;
    }
    for (const old of existing.values()) old.remove();
    return true;
  }
  /**
   * Replaces only changed drawer tiles, keeping the Army filters mounted while
   * their input events run. Returns false when the sheet or body structure differs
   * and the caller must rebuild the whole sheet.
   */
  private drawerPartsEqual(a: DrawerParts | null, b: DrawerParts | null) {
    if (a === b) return true;
    if (!a || !b) return false;
    if (
      a.open !== b.open ||
      a.head !== b.head ||
      a.body !== b.body ||
      a.foot !== b.foot ||
      a.items.length !== b.items.length
    )
      return false;
    for (let i = 0; i < a.items.length; i++) if (a.items[i] !== b.items[i]) return false;
    return true;
  }
  private patchDrawer(prev: DrawerParts | null, next: DrawerParts) {
    const sheet = this.drawerEl.firstElementChild;
    if (
      !prev ||
      !sheet ||
      prev.open !== next.open ||
      prev.body !== next.body ||
      sheet.children.length !== 3
    )
      return false;
    const head = sheet.children[0],
      body = sheet.children[1],
      foot = sheet.children[2];
    if (body.children.length !== prev.items.length) return false;
    if (prev.head !== next.head) {
      if (this.drawerPanel === 'army') {
        // Replacing a select during its input event can stall WebKit's native picker.
        // Only the counters and filter values change in this header.
        const template = document.createElement('template');
        template.innerHTML = next.head;
        const categories = head.querySelector('.army-categories');
        const nextCategories = template.content.querySelector('.army-categories');
        if (categories && nextCategories && categories.outerHTML !== nextCategories.outerHTML)
          categories.replaceWith(nextCategories);
        const overview = head.querySelector('.army-overview-bar');
        const nextOverview = template.content.querySelector('.army-overview-bar');
        if (overview && nextOverview && overview.outerHTML !== nextOverview.outerHTML)
          overview.replaceWith(nextOverview);
        for (const [id, value] of [
          ['army-search', this.armyFilter.query],
          ['army-show', this.armyFilter.show],
          ['army-family', this.armyFilter.family],
        ]) {
          const field = head.querySelector<HTMLInputElement | HTMLSelectElement>(`#${id}`);
          if (field && field.value !== value) field.value = value;
        }
      } else head.outerHTML = next.head;
    }
    if (prev.items.length !== next.items.length) {
      body.innerHTML = next.items.join('');
      this.armyFillButtons = null;
    } else {
      const children = body.children;
      for (let i = 0; i < next.items.length; i++) {
        const markup = next.items[i];
        if (markup !== prev.items[i]) {
          children[i].outerHTML = markup;
          if (this.armyFillButtons) {
            const freshBtn = children[i].querySelector<HTMLButtonElement>('[data-army-fill]');
            const freshAction = freshBtn?.dataset.action;
            if (freshBtn && freshAction) {
              let updated = false;
              for (let j = 0; j < this.armyFillButtons.length; j++) {
                if (this.armyFillButtons[j].action === freshAction) {
                  this.armyFillButtons[j].el = freshBtn;
                  updated = true;
                  break;
                }
              }
              if (!updated) this.armyFillButtons = null;
            }
          }
        }
      }
    }
    if (prev.foot !== next.foot) foot.outerHTML = next.foot;
    return true;
  }
  /** Fill availability changes on almost every Army edit. Keep the cards and buttons mounted. */
  private updateArmyFill(fills: ReadonlyMap<string, ArmyFill>) {
    let controls = this.armyFillButtons;
    if (!controls) {
      const nodes = this.drawerEl.querySelectorAll<HTMLButtonElement>('[data-army-fill]');
      controls = [];
      for (let i = 0; i < nodes.length; i++) {
        const el = nodes[i];
        const action = el.dataset.action;
        if (action) controls.push({ el, action });
      }
      this.armyFillButtons = controls;
    }
    for (let i = 0; i < controls.length; i++) {
      const { el: control, action } = controls[i];
      const fill = fills.get(action);
      if (!fill) continue;
      const label = fill.room ? `Fill +${fill.room}` : 'Fill';
      if (control.textContent !== label) control.textContent = label;
      if (control.disabled !== !fill.room) control.disabled = !fill.room;
      if (control.getAttribute('aria-label') !== fill.description)
        control.setAttribute('aria-label', fill.description);
    }
  }
  /**
   * Looping decorations (full storage glow) are restarted whenever #hud is rebuilt.
   * Pin them to the document timeline so a rebuild continues the same phase.
   */
  private syncLoops(scope: HTMLElement) {
    if (typeof scope.getAnimations !== 'function') return;
    for (const animation of scope.getAnimations({ subtree: true }))
      if ((animation as CSSAnimation).animationName === 'store-full') animation.startTime = 0;
  }
  /** The first unfinished coaching step, or -1 once there is nothing left to teach. */
  private get coachStep() {
    if (this.model.state.tutorial || this.model.battle || this.model.editing) return -1;
    return TUTORIAL.findIndex((step) => !step.done(this.model));
  }
  private coach() {
    const index = this.coachStep;
    if (index < 0) return '';
    const step = TUTORIAL[index];
    const m = this.model;
    const needsArmy = step.target === '.attack-btn' && !m.armyReady;
    const training = index === 3 || needsArmy;
    const armyFull = m.armySize + m.queuedSize >= m.capacity;
    let target = needsArmy ? TUTORIAL[3].target : step.target;
    let fallback = '';
    let body = needsArmy
      ? 'Tap Manage to restore your last army or add troops, then try Payback again.'
      : step.body;
    if (this.drawerPanel === 'shop' && index === 2) {
      if (['Decorations', GEM_TEXTS.treasureTab].includes(this.tab)) {
        target = '.drawer-sheet [data-action="tab:All"]';
        body = 'Choose All, then pick a building to place.';
      } else {
        target = '.drawer-sheet [data-drag] .shop-buy:not(:disabled)';
        fallback = '.drawer-sheet [data-action="tab:All"]';
        body = 'Tap an available building’s price, then place it on the map.';
      }
    } else if (this.drawerPanel === 'army' && training) {
      fallback = '.drawer-sheet [data-action="army-jump:troops"]';
      if (needsArmy && m.state.lastArmy) {
        target = '.drawer-sheet [data-action="retrain"]:not(:disabled)';
        body = 'Use Last army or add troops, then try Payback again.';
      } else if (armyFull) {
        target = '.drawer-sheet [data-action^="remove-troop:"]:not(:disabled)';
        body = 'Your camps are full. Remove a troop, then add one.';
      } else {
        target = '.drawer-sheet [data-action^="train:"]:not(:disabled)';
        body = 'Choose an unlocked troop and tap Add. Preparation is free and instant.';
      }
    } else if (this.drawerPanel && index > 0) {
      target = '.drawer-sheet [data-action="close-drawer"]';
      body = `Close ${this.drawerPanel === 'shop' ? 'Shop' : 'Army'} to return to your village.`;
    } else if (index === 2 && m.placement) {
      target = '';
      body = 'Tap a clear green tile to place the building. Cancel to choose again.';
    } else if (training && (m.selected || m.placement || m.decorationPlacement || m.selectedDecoration || m.selectedObstacle)) {
      target = '#context [data-action="cancel"]';
      body = 'Close the selection, then tap Manage in the Army tray.';
    } else if (training && armyFull && !needsArmy) {
      body = 'Tap Manage. Your camps are full; remove a troop, then add one.';
    }
    return `<section class="coach-banner" aria-label="Getting started, step ${index + 1} of ${TUTORIAL.length}" data-coach-step="${index + 1}" data-coach="${html(target)}" data-coach-fallback="${html(fallback)}"><span class="coach-step" aria-hidden="true">${index + 1}<i>/${TUTORIAL.length}</i></span><div class="coach-copy"><b>${step.title}</b><small>${body}</small></div>${step.target === '.coach-watch' ? button('goblin-raid', `${icon('Play', 16)} Watch`, 'game-btn orange coach-watch', 'aria-description="Watch the opening practice raid; nothing is spent"') : ''}${button('skip-tutorial', 'Skip', 'coach-skip', 'title="Dismiss getting started" aria-description="Dismiss getting started; your village progress is kept"')}</section>`;
  }
  /** Rings the control the current step is about, without touching its layout. */
  private markCoachTarget() {
    const banner = this.hudEl.querySelector<HTMLElement>('[data-coach]');
    const active = banner && !this.scene.uiBlocked;
    const announcer = this.root.querySelector('#coach-announcer');
    setText(announcer, active ? `Step ${banner.dataset.coachStep} of ${TUTORIAL.length}. ${banner.querySelector('b')?.textContent}. ${banner.querySelector('small')?.textContent}` : '');
    let target: HTMLElement | undefined;
    if (active) {
      for (const selector of [banner.dataset.coach, banner.dataset.coachFallback]) {
        if (!selector) continue;
        target = Array.from(this.root.querySelectorAll<HTMLElement>(selector)).find((el) => {
          if (el.matches(':disabled') || el.closest('[inert]')) return false;
          const rect = el.getBoundingClientRect();
          if (!rect.width || !rect.height || rect.left < -1 || rect.top < -1 || rect.right > innerWidth + 1 || rect.bottom > innerHeight + 1) return false;
          const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
          return !!hit && el.contains(hit);
        });
        if (target) break;
      }
    }
    for (const el of Array.from(this.root.querySelectorAll('.coach-target')))
      if (el !== target) el.classList.remove('coach-target');
    target?.classList.add('coach-target');
    // The pulse lives on its own element outside #hud: it animates only transform and
    // opacity (no per-frame repaint of box-shadow) and survives #hud rebuilds unrestarted.
    const ring = this.root.querySelector<HTMLElement>('#coach-ring');
    if (!ring) return;
    const rect = target ? target.getBoundingClientRect() : null;
    if (!rect || !rect.width || !rect.height) {
      ring.hidden = true;
      return;
    }
    const radius = getComputedStyle(target!).borderRadius;
    const next = `${Math.round(rect.left)}px,${Math.round(rect.top)}px,${Math.round(rect.width)}px,${Math.round(rect.height)}px,${radius}`;
    if (ring.hidden) ring.hidden = false;
    if (ring.dataset.box === next) return;
    ring.dataset.box = next;
    ring.style.left = `${Math.round(rect.left)}px`;
    ring.style.top = `${Math.round(rect.top)}px`;
    ring.style.width = `${Math.round(rect.width)}px`;
    ring.style.height = `${Math.round(rect.height)}px`;
    ring.style.borderRadius = radius;
  }
  /** The chief's level; sculpted Clash XP star with level badge and XP fill indicator. */
  private levelShield() {
    const { level, into, needed } = this.model.chiefProgress;
    const xp = needed ? `${n(into)} of ${n(needed)} XP to level ${level + 1}` : 'Maximum level';
    return `<button class="level-shield clash-xp-shield" data-action="achievements" aria-label="Chief level ${level}, ${xp}" title="${xp}" style="--xp:${needed ? ((into / needed) * 100).toFixed(1) : 100}%">${xpStarSvg(50)}<span class="xp-level-num">${level}</span></button>`;
  }
  private chiefXpLine() {
    const { level, into, needed } = this.model.chiefProgress;
    return `<div class="chief-xp"><div class="journey-bar" role="progressbar" aria-label="Chief experience" aria-valuemin="0" aria-valuemax="${needed || 1}" aria-valuenow="${needed ? into : 1}" aria-valuetext="${needed ? `${n(into)} of ${n(needed)} XP` : 'Maximum chief level'}"><i style="transform:${fillScale(needed ? (into / needed) * 100 : 100)}"></i></div><small>${needed ? `${n(into)} / ${n(needed)} XP to level ${level + 1}` : 'Maximum chief level'}</small></div>`;
  }
  private storageDescription(kind: GemResource, amount: number, capacity: number) {
    const { state } = capacityPresentation(amount, capacity);
    return `${n(amount)} of ${n(capacity)} ${GEM_TEXTS[kind]}${state === 'over-capacity' ? ' (over capacity)' : state === 'unavailable' ? ' (no storage)' : ''}`;
  }
  private collectPresentation() {
    const m = this.model;
    const stored = { gold: 0, elixir: 0, dark: 0 };
    for (const b of m.state.buildings) {
      const kind = producedResource(b.kind);
      if (kind && !b.upgradeEnd && b.stored >= 1) stored[kind] += Math.floor(b.stored);
    }
    const view = collectionPresentation(stored, m.state, {
      gold: stored.gold ? m.resourceCap('gold') : 0,
      elixir: stored.elixir ? m.resourceCap('elixir') : 0,
      dark: stored.dark ? m.resourceCap('dark') : 0,
    });
    const summary = (['gold', 'elixir', 'dark'] as const)
      .filter((kind) => view.amounts[kind] > 0)
      .map((kind) => `${n(view.amounts[kind])} ${GEM_TEXTS[kind]}`)
      .join(', ');
    const description = view.state === 'ready'
      ? `${summary} ready to collect${view.blocked ? '; some resources cannot fit in storage' : ''}`
      : view.state === 'blocked'
        ? 'Resources are waiting, but storage is full or missing'
        : 'No resources ready to collect yet';
    return { state: view.state, description };
  }
  private walletAmountClass(amount: number) {
    const length = n(amount).length;
    return length > 10 ? 'long' : length >= 9 ? 'wide' : 'normal';
  }
  private resourceBar(kind: GemResource | 'gems') {
    const m = this.model,
      amount = m.state[kind];
    if (kind === 'gems')
      return `<div class="resource-bar gems" data-state="balance"><div class="resource-topline">Gems</div><span class="resource-amount" data-resource="gems" data-wallet-size="${this.walletAmountClass(amount)}">${n(amount)}</span>${gem}<button class="resource-plus gems-earn" data-action="achievements" aria-label="Earn gems from achievements" title="Earn gems from achievements">${icon('Trophy', 15)}</button></div>`;
    const capacity = m.resourceCap(kind);
    const view = capacityPresentation(amount, capacity);
    const full = capacity > 0 && amount >= capacity;
    const meter =
      capacity > 0
        ? `role="progressbar" aria-label="${GEM_TEXTS[kind]} storage" aria-valuemin="0" aria-valuemax="${capacity}" aria-valuenow="${view.meterValue}" aria-valuetext="${this.storageDescription(kind, amount, capacity)}"`
        : 'aria-hidden="true"';
    return `<div class="resource-bar ${kind}${full ? ' full' : ''}" data-storage-meter="${kind}" data-state="${view.state}"><div class="resource-fill" style="transform:${fillScale(view.percent)}" ${meter}></div><div class="resource-topline">${GEM_TEXTS[kind]} · ${capacity ? `Max: ${n(capacity)}` : 'No storage'}</div><span class="resource-amount" data-resource="${kind}" data-wallet-size="${this.walletAmountClass(amount)}">${n(amount)}</span>${resource(kind)}<button class="resource-plus" data-action="resource-shop:${kind}" aria-label="Open Treasure for ${GEM_TEXTS[kind]}" title="Open Treasure for ${GEM_TEXTS[kind]}">+</button></div>`;
  }
  private homeHUD() {
    const m = this.model,
      s = m.state;
    if (m.wallMove) return this.editorHeader('preview');
    if (m.editing) return this.editHUD();
    if (m.wallAxis && m.selectedWalls.length > 1) return this.editorHeader('row');
    const free = m.builders - m.busy;
    const collection = this.collectPresentation();
    return `
 <header class="player-hud">${this.levelShield()}<div class="player-info"><div class="eyebrow">TOWN HALL ${m.townhallLevel}</div><div class="player-name">Oakheart</div><button class="trophy-pill" data-action="achievements" aria-label="${html(m.league.name)}, ${n(s.trophies)} trophies; open Achievements" title="${html(m.league.name)} · ${n(s.trophies)} trophies">${icon('Trophy', 17)} <b>${n(s.trophies)}</b> <span>${m.league.name}</span></button></div></header>
 <div class="village-status"><div class="brand">CROWN <span>&</span> CLAN</div><div class="status-chips"><button data-action="builders" data-builder-state="${free === 0 ? 'busy' : free < m.builders ? 'working' : 'free'}" aria-label="Builders: ${free} of ${m.builders} free" title="${free} of ${m.builders} builders free">${icon('Hammer', 20)} <b>${free}/${m.builders}</b> <span>Builders</span></button><button data-action="help" aria-label="How to play" title="How to play">${icon('Info', 20)} <b>Village guide</b></button></div></div>
 <div class="resources">${(
   [
     'gold',
     'elixir',
     ...(m.townhallLevel >= 7 || s.dark > 0 ? ['dark' as const] : []),
     'gems',
   ] as const
 )
   .map((k) => this.resourceBar(k))
   .join('')}</div>
 <nav class="left-tools" aria-label="Village activities"><button class="square-btn" data-action="campaign" aria-label="Campaign map" title="Campaign map">${icon('Map', 29)}<span class="tool-label">Map</span>${NATIVE_CAMPAIGN.some((_, i) => !s.nativeCampaign?.stars[i] && this.model.campaignOpen(i) && !campaignPending(i)) ? '<span class="notification">!</span>' : ''}</button><button class="square-btn" data-action="achievements" aria-label="Achievements${this.awardsReady ? `, ${this.awardsReady} ready to claim` : ''}">${icon('Trophy', 27)}<span class="tool-label">Awards</span>${this.awardsReady ? `<span class="notification">${this.awardsReady}</span>` : ''}</button><button class="square-btn" data-action="edit" aria-label="Edit village layout">${icon('Pencil', 25)}<span class="tool-label">Edit</span></button><button class="square-btn" data-action="battle-log" aria-label="Battle log">${icon('ScrollText', 27)}<span class="tool-label">Log</span></button></nav>
 <div class="right-tools"><button class="square-btn small native-settings-btn" data-action="settings" aria-label="Settings" title="Settings"><img class="native-settings-art" src="/assets/hud-native/settings.png" width="67" height="69" alt="" draggable="false"></button><div class="camera-tools"><button data-action="zoom-in" aria-label="Zoom in">${icon('Plus', 20)}</button><button data-action="recenter" aria-label="Center village">${icon('LocateFixed', 18)}</button><button data-action="zoom-out" aria-label="Zoom out">${icon('Minus', 20)}</button></div></div>
 <div class="village-caption"><span class="caption-line"></span> HOME VILLAGE <span class="caption-line"></span><small>Town Hall Level ${m.townhallLevel}</small></div>
 <div class="bottom-left"><button class="attack-btn" data-action="campaign"><img class="campaign-map-icon" src="/assets/hud-native/campaign.png" width="90" height="74" alt="" draggable="false"><span>Attack!</span><small>BATTLE MODES</small></button></div>
 <div class="bottom-center">${
   !m.selected &&
   !m.placement &&
   !m.decorationPlacement &&
   m.movingObstacle === null &&
   !this.drawerPanel
     ? `<div class="army-label"><span>${icon('UsersRound', 16)} ARMY</span><button data-action="army" aria-label="Manage Army: ${m.armySize + m.queuedSize} of ${m.capacity} housing spaces"><span class="army-manage-label">Manage</span> ${m.armySize + m.queuedSize}/${m.capacity} ${icon('ChevronRight', 14)}</button></div><div class="army-tray">${this.heroCard()}${TROOP_ORDER.filter(
         (k) => s.army[k] > 0,
       )
         .map((k) => this.troopCard(k, s.army[k], 'army'))
         .join('')}${
         SPELL_ORDER.some((k) => s.spells[k])
           ? SPELL_ORDER.filter((k) => s.spells[k])
               .map((k) => this.spellCard(k, s.spells[k], 'army'))
               .join('')
           : ''
       }<button class="train-add" data-action="army" aria-label="Train troops">${icon('Plus', 24)}<small>Train</small></button></div>`
     : ''
 }</div>
 <div class="bottom-right"><button class="collect-btn" data-action="collect" data-collect-state="${collection.state}" aria-label="Collect all resources" aria-description="${html(collection.description)}" title="${html(collection.description)}">${coin}<span class="collect-label">Collect</span></button><button class="shop-btn ${this.drawerPanel === 'shop' ? 'open' : ''}" data-action="shop"><img class="native-shop-icon" src="/assets/hud-native/shop.png" width="104" height="83" alt="" draggable="false"><span>Shop</span></button></div>
 ${this.coach()}
 <div class="control-hint">Drag to explore <span>·</span> Scroll to zoom <span>·</span> Click a building</div>`;
  }
  private editorHeader(mode: 'edit' | 'preview' | 'row' = 'edit') {
    const label =
      mode === 'preview'
        ? 'Wall row preview'
        : mode === 'row'
          ? 'Wall row selected'
          : 'Edit village';
    const status =
      mode === 'preview'
        ? 'Free move · Preview only'
        : mode === 'row'
          ? this.wallWallet()
          : 'Drag buildings or select one to move';
    return `<header class="editor-header"><div class="editor-heading" id="editor-heading" tabindex="-1"><b>${label}</b><small data-editor-status>${html(status)}</small></div><div class="camera-tools editor-camera" role="group" aria-label="Village camera"><button data-action="zoom-in" aria-label="Zoom in">${icon('Plus', 20)}</button><button data-action="recenter" aria-label="Center village">${icon('LocateFixed', 18)}</button><button data-action="zoom-out" aria-label="Zoom out">${icon('Minus', 20)}</button></div></header>`;
  }
  private wallWallet() {
    const s = this.model.state;
    return `Gold ${n(s.gold)} · Elixir ${n(s.elixir)} · Gems ${n(s.gems)}`;
  }
  private editHUD() {
    const m = this.model;
    const history = m.editHistory;
    const pending =
      m.holdingBuildingForEdit ||
      !!m.placement ||
      !!m.decorationPlacement ||
      m.movingObstacle !== null;
    const facts = (verb: 'undo' | 'redo') =>
      `${history[verb]} ${history[verb] === 1 ? 'step' : 'steps'} available`;
    return `${this.editorHeader()}<nav class="edit-toolbar" aria-label="Village editor controls">
      ${button('undo', `${icon('Undo2', 20)}<span>Undo</span>`, 'game-btn stone edit-tool', `${m.canUndo && !pending ? '' : 'disabled'} aria-description="${pending ? 'Finish the current preview first' : facts('undo')}" title="Undo · Ctrl/⌘+Z"`)}
      ${button('redo', `${icon('Redo2', 20)}<span>Redo</span>`, 'game-btn stone edit-tool', `${m.canRedo && !pending ? '' : 'disabled'} aria-description="${pending ? 'Finish the current preview first' : facts('redo')}" title="Redo · Ctrl/⌘+Shift+Z"`)}
      ${button('layouts', `${icon('LayoutGrid', 20)}<span>Layouts</span>`, 'game-btn blue edit-tool', 'aria-label="Saved layouts"')}
      ${button('edit-done', `${icon('Check', 20)}<span>Done</span>`, 'game-btn green edit-tool', 'aria-description="Exit the editor; changes are saved as you go" title="Finish editing · Escape"')}
    </nav>`;
  }
  private siegeUnavailable(kind: DeployTroopKind) {
    return !!this.model.battle?.siegeDeployed && isSiege(kind);
  }
  private troopCardLabel(kind: DeployTroopKind, count: number, siegeBlocked: boolean) {
    if (isSplitHog(kind))
      return `${TROOPS[kind].name}, level ${this.model.troopDisplayLevel(kind)}, ${count} recalled for this attack`;
    return `${TROOPS[kind].name}, ${siegeBlocked && count > 0 ? `${count} in reserve, siege machine already deployed` : `${count} available`}`;
  }
  private troopCard(
    k: DeployTroopKind,
    count: number,
    action: string,
    selected = false,
  ) {
    const siege = action.startsWith('troop:') ? this.model.deployedSiege : undefined;
    if (siege?.kind === k) return this.siegeReleaseCard(siege);
    const flying = TROOPS[k].flying ? '<span class="air-tag">AIR</span>' : '';
    const battleView = action.startsWith('troop:') ? battleTroopView(this.model, k) : null;
    const siegeBlocked = battleView?.restricted ?? false;
    const unavailable = battleView ? !battleView.canSelect : count === 0;
    if (battleView) {
      count = battleView.count;
      selected = battleView.selected;
    }
    const hotkey = isSplitHog(k) ? undefined : TROOP_HOTKEYS[TROOP_ORDER.indexOf(k)];
    const image = isSplitHog(k) ? RECALL_CARD_ART[k] : hudAsset(k);
    const bonus =
      !this.model.battle && !isSplitHog(k) ? this.model.armyLevel(k) - this.model.troopLevel(k) : 0;
    const level = this.model.troopDisplayLevel(k) + bonus;
    const isMax = !isSplitHog(k) && level >= maxTroopLevel(k);
    const levelCls = bonus > 0 ? ' boosted' : isMax ? ' maxed' : '';
    const levelHint = bonus > 0 ? `aria-description="Level ${level} with Power Potion"` : '';
    const state = deploymentCardState(count, siegeBlocked, selected);
    const battleState = battleView
      ? `aria-pressed="${selected}" data-card-state="${state}" aria-description="Level ${level} · ${html(battleView.reason)}"${hotkey ? ` aria-keyshortcuts="${hotkey.toUpperCase()}"` : ''}`
      : '';
    return `<button class="troop-card ${isSplitHog(k) ? 'recalled-card' : ''} ${selected ? 'selected' : ''} ${unavailable ? 'empty' : ''}" data-action="${action}" ${battleState} aria-label="${this.troopCardLabel(k, count, siegeBlocked)}" ${levelHint} ${isSplitHog(k) ? 'title="Recalled unit · this attack"' : ''} ${action.startsWith('troop') && unavailable ? 'disabled' : ''}><span class="troop-count">x${count}</span>${action.startsWith('troop:') && hotkey ? `<kbd class="troop-key">${hotkey.toUpperCase()}</kbd>` : ''}<img src="${image}" alt="" draggable="false">${flying}<span class="troop-level${levelCls}"${bonus > 0 ? ' title="Power Potion"' : ''}>★ ${level}</span><span class="troop-name">${TROOPS[k].name}</span></button>`;
  }
  private spellCard(k: SpellKind, count: number, action: string, selected = false) {
    const battleView = action.startsWith('spell:') ? battleSpellView(this.model, k) : null;
    if (battleView) {
      count = battleView.count;
      selected = battleView.selected;
    }
    const recordedLevel = this.model.spellLevel(k);
    const level = this.model.battle ? recordedLevel : this.model.armySpellLevel(k);
    const boosted = level > recordedLevel;
    const isMax = level >= SPELL_LEVELS[k].length;
    const levelCls = boosted ? ' boosted' : isMax ? ' maxed' : '';
    const levelHint = boosted ? `aria-description="Level ${level} with Power Potion"` : '';
    const state = deploymentCardState(count, false, selected);
    const battleState = battleView
      ? `aria-pressed="${selected}" data-card-state="${state}" aria-description="Level ${level} · ${html(battleView.reason)}"${SPELL_HOTKEYS[SPELL_ORDER.indexOf(k)] ? ` aria-keyshortcuts="${SPELL_HOTKEYS[SPELL_ORDER.indexOf(k)]}"` : ''}`
      : '';
    return `<button class="troop-card spell-card ${selected ? 'selected' : ''} ${count === 0 ? 'empty' : ''}" data-action="${action}" ${battleState} aria-label="${SPELLS[k].name}, ${count} available" ${levelHint} ${battleView && !battleView.canSelect ? 'disabled' : ''}><span class="troop-count">x${count}</span>${action.startsWith('spell:') && SPELL_HOTKEYS[SPELL_ORDER.indexOf(k)] ? `<kbd class="troop-key">${SPELL_HOTKEYS[SPELL_ORDER.indexOf(k)]}</kbd>` : ''}<img src="${hudAsset(k)}" alt="" draggable="false"><span class="troop-level${levelCls}"${boosted ? ' title="Power Potion"' : ''}>★ ${level}</span><span class="troop-name">${SPELLS[k].name.replace(' Spell', '')}</span></button>`;
  }

  private siegeHasCargo(id: number) {
    const cargo = this.model.battle?.siegeCargo;
    return cargo?.carrierId === id && !cargo.released;
  }
  private siegeReleaseCard(unit: NonNullable<GameModel['deployedSiege']>) {
    const name = TROOPS[unit.kind].name,
      level = unit.level ?? this.model.troopLevel(unit.kind as TroopKind);
    const loaded = this.siegeHasCargo(unit.id);
    const label = loaded ? 'Release cargo' : 'End siege';
    const issue = this.model.guideAbilityIssue({ troop: unit.kind as TroopKind });
    const title =
      issue ??
      (loaded
        ? `Destroy ${name} now and deploy its cargo.`
        : `Destroy ${name} now. Already released troops and shots remain active.`);
    const health = Math.max(0, Math.min(100, (unit.hp / unit.maxHp) * 100));
    return `<button class="troop-card siege-release-card" data-action="siege-end" data-siege-kind="${unit.kind}" data-siege-id="${unit.id}" data-card-state="${issue ? 'guide-locked' : loaded ? 'cargo-ready' : 'siege-active'}" aria-label="End ${name}${loaded ? ' and release cargo' : ''}" aria-description="${html(title)}" title="${html(title)}" ${issue ? 'disabled' : ''}><span class="tray-identity">${html(name.split(' ').at(-1)!)}</span><img src="${hudAsset(unit.kind)}" alt="" draggable="false"><span class="troop-level">★ ${level}</span><span class="hero-health" role="progressbar" aria-label="${html(name)} health" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(health)}"><i style="width:${pct(health)}"></i></span><span class="troop-name">${issue ? 'Follow guide' : label}</span></button>`;
  }
  /** Town Hall 18: Guardian choice and upgrades. */
  /** The Crafting Station card opens its panel. */
  private craftingButton(b: Building) {
    if (b.kind !== 'craftingstation') return '';
    return button(
      `crafting:${b.id}`,
      `<span>${icon('Hammer', 19)} ${b.crafted ? craftedName(b.crafted) : 'Choose a defense'}</span><small>Crafting</small>`,
      'game-btn orange',
    );
  }
  /** Crafting Station id the open panel belongs to. */
  private craftingStation: number | null = null;
  private activeCraftingStation() {
    return this.model.state.buildings.find(
      (b) => b.id === this.craftingStation && b.kind === 'craftingstation',
    );
  }
  private focusCraftCard(kind: CraftedKind) {
    const heading = this.modalEl.querySelector<HTMLElement>(`#craft-heading-${kind}`);
    heading?.scrollIntoView({ block: 'start' });
    heading?.focus({ preventScroll: true });
  }
  private focusCraftModule(kind: CraftedKind, module: number, action?: string) {
    const row = this.modalEl.querySelector<HTMLElement>(
      `[data-crafted-module="${kind}-${module}"]`,
    );
    const target =
      (action && row?.querySelector<HTMLElement>(`[data-action="${action}"]:enabled`)) ||
      row?.querySelector<HTMLElement>('h4');
    target?.scrollIntoView({ block: 'nearest' });
    target?.focus({ preventScroll: true });
  }
  private craftingModuleNote(view: ReturnType<typeof craftingModuleView>, b: Building) {
    const m = this.model;
    const q = view.quote;
    if (!q || view.state === 'maximum') return 'Module fully upgraded.';
    switch (view.state) {
      case 'running':
        return 'Paid · one builder is working on this module.';
      case 'gate':
        return `Requires Town Hall ${q.townHall}. Your Town Hall is level ${m.townhallLevel}.`;
      case 'station-busy': {
        const job = craftingRunningJob(b);
        return job
          ? `Finish ${craftedName(job.kind)}: ${craftedModules(job.kind)[job.module].name} first.`
          : 'The station already has a builder job.';
      }
      case 'builders':
        return 'All builders are busy.';
      case 'storage':
        return `Storage holds only ${n(view.capacity)} ${GEM_TEXTS[q.resource]}. Upgrade storage before starting.`;
      case 'short':
        return `Need ${n(view.missing)} more ${GEM_TEXTS[q.resource]}. Estimated ${n(view.gems)} gems; you have ${n(m.state.gems)}. Review before paying.`;
      default:
        return `After starting: ${n(view.balance - q.cost)} ${GEM_TEXTS[q.resource]} remaining.`;
    }
  }
  private craftingModuleActionLabel(view: ReturnType<typeof craftingModuleView>) {
    return view.state === 'short'
      ? 'Review gems'
      : `Upgrade to level ${view.quote?.level ?? view.level}`;
  }
  private craftingModuleAriaLabel(
    view: ReturnType<typeof craftingModuleView>,
    kind: CraftedKind,
    module: number,
  ) {
    const target = `${craftedName(kind)} ${craftedModules(kind)[module].name} to level ${view.quote?.level ?? view.level}`;
    return view.state === 'short' ? `Review gems for ${target}` : `Upgrade ${target}`;
  }
  private craftingFinishNote(b: Building) {
    const short = this.model.finishCost(b) - this.model.state.gems;
    return short > 0
      ? `Need ${n(short)} more gems to finish now.`
      : this.model.booksFor({ building: b.id }).length
        ? 'Finish now with gems or the available Book.'
        : 'Finish now with gems.';
  }
  private patchCrafting() {
    const m = this.model,
      b = this.activeCraftingStation();
    if (!b) return;
    setText(this.modalEl.querySelector('[data-craft-gems]'), n(m.state.gems));
    setText(
      this.modalEl.querySelector('[data-craft-builders]'),
      `${Math.max(0, m.builders - m.busy)} / ${m.builders}`,
    );
    for (const kind of CRAFTED_KINDS)
      for (let module = 0; module < 3; module++) {
        const row = this.modalEl.querySelector<HTMLElement>(
          `[data-crafted-module="${kind}-${module}"]`,
        );
        if (!row) continue;
        const view = craftingModuleView(m, b, kind, module);
        row.dataset.craftState = view.state;
        setText(row.querySelector('[data-craft-balance]'), n(view.balance));
        setText(row.querySelector('[data-craft-capacity]'), n(view.capacity));
        setText(row.querySelector('[data-craft-note]'), this.craftingModuleNote(view, b));
        const upgrade = row.querySelector<HTMLButtonElement>(
          `[data-action="craft-module:${kind}-${module}"]`,
        );
        if (upgrade) {
          upgrade.disabled = !view.canRequest;
          upgrade.classList.toggle('green', view.state === 'ready');
          upgrade.classList.toggle('blue', view.state === 'short');
          upgrade.classList.toggle('stone', !view.canRequest);
          setText(
            upgrade.querySelector('[data-craft-label]'),
            this.craftingModuleActionLabel(view),
          );
          upgrade.setAttribute('aria-description', this.craftingModuleNote(view, b));
          upgrade.setAttribute('aria-label', this.craftingModuleAriaLabel(view, kind, module));
        }
        if (view.state === 'running') {
          setText(
            row.querySelector('[data-crafting-timer]'),
            time(((b.upgradeEnd ?? m.clock) - m.clock) / 1000),
          );
          const progress = row.querySelector<HTMLProgressElement>('[data-craft-progress]');
          if (progress) progress.value = this.contextJobProgress(b);
          const finish = row.querySelector<HTMLButtonElement>(
            `[data-action="craft-finish:${kind}-${module}"]`,
          );
          if (finish) {
            const cost = m.finishCost(b);
            finish.disabled = m.state.gems < cost;
            finish.classList.toggle('green', !finish.disabled);
            finish.classList.toggle('stone', finish.disabled);
            setText(finish.querySelector('[data-craft-finish-cost]'), n(cost));
            finish.setAttribute(
              'aria-label',
              `Finish ${craftedName(kind)} ${craftedModules(kind)[module].name} for ${n(cost)} gems`,
            );
          }
          setText(row.querySelector('[data-craft-finish-note]'), this.craftingFinishNote(b));
        }
      }
  }
  /** Each defense has independent permanent levels; only the placed defense is active. */
  private crafting() {
    const m = this.model;
    const b = this.activeCraftingStation();
    if (!b || b.constructing) {
      const existing = b ?? m.state.buildings.find((v) => v.kind === 'craftingstation');
      return `<div class="modal-body crafting-body"><section class="crafting-empty"><span class="helper-glyph">${icon('Hammer', 30)}</span><h2>${b?.constructing ? 'Crafting Station under construction' : existing ? 'Choose the station in your village' : 'Crafting Station is not built'}</h2><p>${b?.constructing ? `Module work opens once the station is complete.${b.upgradeEnd ? ` Time remaining: <b data-upgrade="${b.id}">${time((b.upgradeEnd - m.clock) / 1000)}</b>.` : ''}` : existing ? 'Open the available Crafting Station to select a defense.' : m.townhallLevel < CRAFTING_STATION.townHall ? `Available at Town Hall ${CRAFTING_STATION.townHall}. Your Town Hall is level ${m.townhallLevel}.` : 'Place the free Crafting Station from the Shop.'}</p>${existing ? (b ? button(`select-building:${b.id}`, 'Locate station', 'game-btn blue') : button(`crafting:${existing.id}`, 'Open Crafting Station', 'game-btn blue')) : m.townhallLevel < CRAFTING_STATION.townHall ? button('progression', 'Town Hall progression', 'game-btn blue') : button('shop', 'Open Shop', 'game-btn blue')}</section></div>`;
    }
    const running = craftingRunningJob(b);
    const cards = CRAFTED_KINDS.map((kind) => {
      const levels = craftingLevels(b, kind),
        on = b.crafted === kind;
      const title = craftedName(kind);
      const summary = craftingDefenseSummary(b, kind);
      const modules = craftedModules(kind)
        .map((mod, i) => {
          const view = craftingModuleView(m, b, kind, i),
            q = view.quote;
          const id = `${kind}-${i}`;
          const running = view.state === 'running';
          const facts = q
            ? `<div class="crafted-values"><div><small>Current</small><b>${html(view.currentValue)}</b></div><span aria-hidden="true">${icon('ArrowRight', 16)}</span><div><small>${running ? 'After work' : `Level ${q.level}`}</small><b>${html(view.nextValue!)}</b></div></div>`
            : `<p class="crafted-max-value">${html(view.currentValue)}</p>`;
          const cost =
            q && !running
              ? `<div class="crafted-quote"><span>${resource(q.resource)} <b>${n(q.cost)} ${GEM_TEXTS[q.resource]}</b></span><span>${icon('Clock3', 15)} ${time(q.seconds)}</span><span>Town Hall ${q.townHall}</span></div><small class="crafted-wallet">Available <b data-craft-balance>${n(view.balance)}</b> · Storage <b data-craft-capacity>${n(view.capacity)}</b></small>`
              : '';
          const finishCost = running ? m.finishCost(b) : 0;
          const book = running ? m.booksFor({ building: b.id })[0] : undefined;
          const action = running
            ? `<div class="crafted-job"><span class="crafted-state">${icon('Clock3', 15)} <b data-crafting-timer>${time(((b.upgradeEnd ?? m.clock) - m.clock) / 1000)}</b> left</span>${b.upgradeStart !== undefined ? `<progress max="100" value="${this.contextJobProgress(b)}" data-craft-progress aria-label="Module upgrade progress"></progress>` : ''}<div class="crafted-job-actions">${button(`craft-finish:${id}`, `Finish ${gem} <span data-craft-finish-cost>${n(finishCost)}</span>`, `game-btn ${m.state.gems >= finishCost ? 'green' : 'stone'}`, `data-craft-level="${view.level}" ${m.state.gems >= finishCost ? '' : 'disabled'} aria-label="Finish ${html(title)} ${html(mod.name)} for ${n(finishCost)} gems" aria-describedby="craft-finish-note-${id}"`)}${book ? button(`craft-book:${id}`, `${icon('BookOpen', 17)} ${html(MAGIC_ITEMS[book].name)} (${m.magicItemCount(book)})`, 'game-btn blue', `data-craft-level="${view.level}" aria-label="Finish ${html(title)} ${html(mod.name)} with ${html(MAGIC_ITEMS[book].name)}"`) : ''}</div><small id="craft-finish-note-${id}" data-craft-finish-note>${html(this.craftingFinishNote(b))}</small></div>`
            : q
              ? button(
                  `craft-module:${id}`,
                  `<span data-craft-label>${html(this.craftingModuleActionLabel(view))}</span>`,
                  `game-btn ${view.state === 'ready' ? 'green' : view.state === 'short' ? 'blue' : 'stone'}`,
                  `data-craft-level="${view.level}" ${view.canRequest ? '' : 'disabled'} aria-label="${html(this.craftingModuleAriaLabel(view, kind, i))}" aria-description="${html(this.craftingModuleNote(view, b))}" aria-describedby="craft-note-${id}"`,
                )
              : '<span class="crafted-state crafted-max">Max level</span>';
          return `<li class="crafted-module" data-crafted-module="${id}" data-craft-state="${view.state}"><div class="crafted-module-info"><h4 tabindex="-1">${html(mod.name)} <span>Level ${view.level} / ${MODULE_MAX_LEVEL}</span></h4>${facts}${q && view.nextTier > view.tier ? `<small class="crafted-tier-note">Next module level unlocks visual tier ${view.nextTier} at total level ${view.nextTotal}.</small>` : ''}</div><div class="crafted-module-payment">${cost}<p id="craft-note-${id}" data-craft-note>${html(this.craftingModuleNote(view, b))}</p>${action}</div></li>`;
        })
        .join('');
      return `<article class="crafted-card ${on ? 'on' : ''}" data-crafted="${kind}"><header><img src="${craftedArt(kind, craftedArtTier(kind, levels))}" alt="" width="72" height="72"><div><h3 id="craft-heading-${kind}" tabindex="-1">${html(title)}</h3><small>Level ${craftedLevel(levels)} / 30 · Visual tier ${craftedArtTier(kind, levels)} / 4</small></div>${on ? `<span class="crafted-state on">${icon('Check', 16)} On the platform</span>` : button(`craft-choose:${kind}`, 'Place', 'game-btn blue', `aria-label="Place ${html(title)} on the platform"`)}</header><div class="crafted-combat"><p>Ground and air · ${summary.range} tile range · ${summary.stats.attackSeconds}s per attack</p><small>${html(summary.detail)}</small></div><ul>${modules}</ul></article>`;
    });
    return `<div class="crafting-toolbar"><div><b>${b.crafted ? html(craftedName(b.crafted)) : 'Empty platform'}</b><span>${icon('Hammer', 15)} <b data-craft-builders>${Math.max(0, m.builders - m.busy)} / ${m.builders}</b> builders free</span><span>${gem} <b data-craft-gems>${n(m.state.gems)}</b></span></div><nav aria-label="Jump to crafted defense">${CRAFTED_KINDS.map((kind) => button(`craft-jump:${kind}`, html(craftedName(kind)), 'game-btn stone')).join('')}</nav></div><div class="modal-body crafting-body"><section class="crafting-overview"><p>${b.crafted ? `${html(craftedName(b.crafted))} is defending your village.` : `The empty platform has ${n(CRAFTING_STATION.hp)} hitpoints and does not attack.`} Switching is instant and free; every defense retains its own module levels.</p><p>${running ? `In progress: <b>${html(craftedName(running.kind))} · ${html(craftedModules(running.kind)[running.module].name)}</b>. You may switch the placed defense while this work continues.` : 'One module can be upgraded at a time. Each upgrade needs a free builder.'}</p></section>${cards.join('')}</div>`;
  }
  /** "Keep assigned until upgrade is complete" for the next assignment of each helper. */
  private helperRepeat: Record<HelperKind, boolean> = {
    builder: false,
    lab: false,
    alchemist: false,
  };
  /** The Alchemist's chosen conversion; a null amount means as much as she can take. */
  private alchemyFrom: ConvertResource = 'gold';
  private alchemyTo: ConvertResource = 'elixir';
  private alchemyAmount: number | null = null;
  private alchemyPreview() {
    return conversionQuote(this.model, this.alchemyFrom, this.alchemyTo, this.alchemyAmount);
  }
  private alchemyTake() {
    return this.alchemyPreview().take;
  }
  private focusHelperCard(kind: HelperKind, preferredAction?: string) {
    const card = this.modalEl.querySelector<HTMLElement>(`[data-helper="${kind}"]`);
    const target =
      (preferredAction &&
        card?.querySelector<HTMLElement>(`[data-action="${preferredAction}"]:enabled`)) ||
      card?.querySelector<HTMLElement>('h3');
    target?.scrollIntoView({ block: preferredAction ? 'nearest' : 'start' });
    target?.focus({ preventScroll: true });
  }
  /** Keep the control and live quote in sync without remounting the slider. */
  private patchAlchemy() {
    const slider = this.modalEl.querySelector<HTMLInputElement>('#alchemy-amount');
    if (!slider) return;
    const q = this.alchemyPreview();
    if (slider.max !== String(q.max)) slider.max = String(q.max);
    if (slider.value !== String(q.take)) slider.value = String(q.take);
    slider.disabled = q.max === 0;
    slider.setAttribute(
      'aria-valuetext',
      `${n(q.take)} ${conversionResourceName(this.alchemyFrom)}`,
    );
    for (const [key, value] of Object.entries({
      in: q.take,
      out: q.out,
      kept: q.kept,
      lost: q.lost,
      balance: q.balance,
      room: q.room,
      max: q.max,
    }))
      setText(this.modalEl.querySelector(`[data-alchemy-${key}]`), n(value));
    this.modalEl.querySelector('[data-alchemy-warn]')?.toggleAttribute('hidden', q.lost === 0);
    this.modalEl.querySelector('[data-alchemy-zero]')?.toggleAttribute('hidden', q.take > 0);
    const convert = this.modalEl.querySelector<HTMLButtonElement>(
      '[data-action="alchemy-convert"]',
    );
    if (convert) convert.disabled = q.take === 0;
  }
  private alchemy() {
    const name = conversionResourceName;
    const choice = (verb: string, r: ConvertResource, on: boolean, disabled = false) =>
      button(
        `${verb}:${r}`,
        `${resource(r)} <span>${name(r)}</span>`,
        `alchemy-choice ${on ? 'on' : ''}`,
        `aria-pressed="${on}" ${disabled ? 'disabled title="Cannot convert to the same resource"' : ''}`,
      );
    const q = this.alchemyPreview();
    return `<section class="alchemy-form" aria-label="Resource conversion"><small class="helper-heading">Choose a resource to convert:</small><div class="alchemy-row" role="group" aria-label="Source resource">${CONVERT_RESOURCES.map((r) => choice('alchemy-from', r, r === this.alchemyFrom)).join('')}</div><small class="helper-heading">Convert ${name(this.alchemyFrom)} to:</small><div class="alchemy-row" role="group" aria-label="Destination resource">${CONVERT_RESOURCES.map((r) => choice('alchemy-to', r, r === this.alchemyTo, r === this.alchemyFrom)).join('')}</div><div class="alchemy-balances"><span>Available: <b data-alchemy-balance>${n(q.balance)}</b> ${name(this.alchemyFrom)}</span><span>Free storage: <b data-alchemy-room>${n(q.room)}</b> ${name(this.alchemyTo)}</span></div><label class="helper-heading" for="alchemy-amount">Amount to exchange</label><input id="alchemy-amount" class="alchemy-amount" type="range" min="0" max="${q.max}" step="1" value="${q.take}" aria-label="Amount of ${name(this.alchemyFrom)} to convert" aria-valuetext="${n(q.take)} ${name(this.alchemyFrom)}" ${q.max ? '' : 'disabled'}><div class="alchemy-range"><span>0</span><span>Maximum: <b data-alchemy-max>${n(q.max)}</b></span></div><div class="alchemy-preview"><div><small>You spend</small><b>${resource(this.alchemyFrom)} <span data-alchemy-in>${n(q.take)}</span></b></div>${icon('ArrowRight', 18)}<div><small>Conversion output</small><b>${resource(this.alchemyTo)} <span data-alchemy-out>${n(q.out)}</span></b></div></div><p class="alchemy-receipt">You receive <b data-alchemy-kept>${n(q.kept)}</b> ${name(this.alchemyTo)} in storage.</p><p class="alchemy-warn" data-alchemy-warn ${q.lost ? '' : 'hidden'}>Your storage is almost full and some of the resources will be lost. <b data-alchemy-lost>${n(q.lost)}</b> ${name(this.alchemyTo)} will not fit.</p><p class="helper-gate" data-alchemy-zero ${q.take ? 'hidden' : ''}>Choose an amount above zero to convert.</p>${button('alchemy-convert', 'Convert', 'game-btn green alchemy-convert', q.take > 0 ? '' : 'disabled')}</section>`;
  }
  private helperPurchaseNote(kind: HelperKind) {
    const m = this.model;
    const next = m.helperNext(kind);
    if (!next) return 'Maximum level';
    const blocker = m.helperBlocker(kind);
    if (blocker === 'Not enough gems.')
      return `Need ${n(Math.max(0, next.cost - m.state.gems))} more gems.`;
    return (
      blocker ??
      (next.cost
        ? `After purchase: ${n(m.state.gems - next.cost)} gems remaining.`
        : 'No gems needed.')
    );
  }
  private patchHelperHut() {
    const m = this.model;
    setText(this.modalEl.querySelector('[data-helper-gems]'), n(m.state.gems));
    for (const kind of HELPER_KINDS) {
      const h = m.helper(kind);
      const card = this.modalEl.querySelector<HTMLElement>(`[data-helper="${kind}"]`);
      if (!card) continue;
      setText(card.querySelector('[data-helper-saved]'), time(h?.saved ?? 0));
      const buy = card.querySelector<HTMLButtonElement>(`[data-action="helper-buy:${kind}"]`);
      if (buy) buy.disabled = !!m.helperBlocker(kind);
      setText(card.querySelector('[data-helper-purchase-note]'), this.helperPurchaseNote(kind));
      const jobs = m.helperJobs(kind);
      const matching =
        h?.job && jobs.find((j) => helperJobId(j.target) === helperJobId(h.job!.target));
      if (matching && h && helperWorking(kind, h)) {
        const preview = helperSessionPreview(
          m,
          kind,
          matching.end,
          (helperWorkEnd(kind, h)! - m.clock) / 1000,
        );
        setText(card.querySelector('[data-helper-timer]'), time(preview.elapsed));
        setText(card.querySelector('[data-helper-current-saving]'), time(preview.saved));
      }
      for (const j of jobs) {
        const id = `${kind}.${helperJobId(j.target)}`;
        const preview = helperSessionPreview(m, kind, j.end);
        setText(card.querySelector(`[data-helper-saving="${id}"]`), time(preview.saved));
      }
    }
    this.patchAlchemy();
  }
  /** Each helper, its current state, assignment controls, and next-level quote. */
  private helpers() {
    const m = this.model;
    if (!m.helperHut) {
      const hut = m.state.buildings.find((b) => b.kind === 'helperhut');
      const canBuild = m.townhallLevel >= 9;
      return `<div class="modal-body helpers-body"><section class="helper-empty"><span class="helper-glyph">${icon('Users', 30)}</span><h2>${hut ? 'Helper Hut under construction' : 'Helper Hut is not built'}</h2><p>${hut ? `Finish building the Helper Hut to hire helpers.${hut.upgradeEnd ? ` Time remaining: <b data-upgrade="${hut.id}">${time((hut.upgradeEnd - m.clock) / 1000)}</b>.` : ''}` : canBuild ? 'Build the Helper Hut to begin hiring and assigning helpers.' : `Available from Town Hall 9. Your Town Hall is level ${m.townhallLevel}.`}</p>${hut ? button(`select-building:${hut.id}`, 'Locate Helper Hut', 'game-btn blue') : canBuild ? button('shop:Army', 'Open Shop', 'game-btn blue') : button('progression', 'Town Hall progression', 'game-btn blue')}</section></div>`;
    }
    const cards = HELPER_KINDS.map((kind) => {
      const h = m.helper(kind);
      const row = helperLevel(kind, h?.level ?? 1)!;
      const next = m.helperNext(kind);
      const working = helperWorking(kind, h);
      const ready = helperReady(h, m.clock);
      const jobs = m.helperJobs(kind);
      const current =
        h?.job && jobs.find((j) => helperJobId(j.target) === helperJobId(h.job!.target));
      const currentPreview =
        working && h && current
          ? helperSessionPreview(m, kind, current.end, (helperWorkEnd(kind, h)! - m.clock) / 1000)
          : undefined;
      const status = !h
        ? `${icon('LockKeyhole', 15)} Locked`
        : working
          ? `${icon('Hammer', 15)} Time left: <b data-helper-timer="${kind}">${time(currentPreview?.elapsed ?? (helperWorkEnd(kind, h)! - m.clock) / 1000)}</b>`
          : ready
            ? `${icon('Check', 15)} Ready to work!`
            : `${icon('Clock3', 15)} Available in: <b data-helper-timer="${kind}">${time((h.readyAt! - m.clock) / 1000)}</b>`;
      const job = h?.job && (working || h.job.repeat)
        ? `<section class="helper-assignment"><p class="helper-job">${working ? 'Working on' : 'Returns to'} <b>${html(current?.name ?? 'an upgrade')}</b>${h.job.repeat ? ' every day until it completes.' : '.'}</p>${current ? `<small>${html(helperTargetDetail(m, current.target))}</small><small>Upgrade time left: <b data-helper-job="${kind}.${helperJobId(current.target)}">${time((current.end - m.clock) / 1000)}</b></small>` : ''}${currentPreview ? `<small>Remaining helper progress this session: <b data-helper-current-saving>${time(currentPreview.saved)}</b></small>` : ''}${h.job.repeat ? button(`helper-stop:${kind}`, 'Stop recurrence', 'game-btn stone', 'aria-description="Today’s work continues if already in progress"') : ''}</section>`
        : h && !ready && kind !== 'alchemist'
          ? '<p class="helper-job">Resting after its last assignment. A new job can be chosen once the timer ends.</p>'
          : '';
      const list =
        h && ready && !h.job
          ? jobs.length
            ? `<small class="helper-heading">${kind === 'lab' ? 'Ongoing research:' : 'Ongoing upgrades:'} <b>${jobs.length}</b></small>${button(`helper-repeat:${kind}`, `${icon(this.helperRepeat[kind] ? 'Check' : 'Circle', 16)} Keep assigned until upgrade is complete`, `helper-repeat ${this.helperRepeat[kind] ? 'on' : ''}`, `aria-pressed="${this.helperRepeat[kind]}"`)}<ul class="helper-jobs">${jobs
                .map((j) => {
                  const id = `${kind}.${helperJobId(j.target)}`;
                  const detail = helperTargetDetail(m, j.target);
                  return `<li><span><b>${html(j.name)}</b><small>${html(detail)}</small><small><span data-helper-job="${id}">${time((j.end - m.clock) / 1000)}</span> left · <b data-helper-saving="${id}">${time(helperSessionPreview(m, kind, j.end).saved)}</b> helper progress</small></span>${button(`helper-assign:${id}`, 'Assign', 'game-btn green', `aria-label="Assign the ${html(helperName(kind))} to ${html(j.name)}, ${html(detail)}"`)}</li>`;
                })
                .join('')}</ul>`
            : `<p class="helper-job">${kind === 'lab' ? 'Start a Laboratory research upgrade to assign the Lab Assistant.' : 'Start a Builder upgrade to assign the Builder’s Apprentice.'}</p>`
          : '';
      const blocker = next ? m.helperBlocker(kind) : undefined;
      const nextStats =
        next && kind === 'alchemist'
          ? `Gold / Elixir ${n(alchemistCap(next.level, 'gold'))} · Dark Elixir ${n(alchemistCap(next.level, 'dark'))} · Bonus +${next.ratePercent! - 100}%`
          : next
            ? `Extra work rate ×${next.multiplier} · Up to ${time(next.multiplier * next.seconds)} of progress per session`
            : '';
      const buy = next
        ? `<div class="helper-next"><div><b>${h ? `Next level ${next.level}` : 'Unlock · Level 1'}</b><small>Town Hall ${next.townHall} required · ${html(nextStats)}</small></div>${button(`helper-buy:${kind}`, `<span>${h ? `Upgrade to level ${next.level}` : 'Unlock'}</span><small>${next.cost ? `${gem} ${n(next.cost)}` : 'Free'}</small>`, 'game-btn green helper-buy', `${blocker ? 'disabled' : ''} aria-describedby="helper-purchase-${kind}"`)}</div><small class="helper-gate" id="helper-purchase-${kind}" data-helper-purchase-note>${html(this.helperPurchaseNote(kind))}</small>`
        : '<small class="helper-gate helper-max">Maximum level</small>';
      const stats =
        kind === 'alchemist'
          ? `<div><dt>Gold / Elixir cap</dt><dd>${n(alchemistCap(row.level, 'gold'))}</dd></div><div><dt>Dark Elixir cap</dt><dd>${n(alchemistCap(row.level, 'dark'))}</dd></div><div><dt>Conversion bonus</dt><dd>+${row.ratePercent! - 100}%</dd></div><div><dt>Cooldown</dt><dd>${time(HELPER_COOLDOWN_SECONDS)}</dd></div>`
          : `<div><dt>Working time</dt><dd>${time(row.seconds)}</dd></div><div><dt>Cooldown</dt><dd>${time(HELPER_COOLDOWN_SECONDS)}</dd></div><div><dt>Extra work rate</dt><dd>×${row.multiplier}</dd></div>${h ? `<div><dt>Total saved time</dt><dd data-helper-saved>${time(h.saved ?? 0)}</dd></div>` : ''}`;
      const body =
        kind === 'alchemist'
          ? h && ready
            ? this.alchemy()
            : h
              ? '<p class="helper-job">Resting. Resource conversion will become available when the timer ends.</p>'
              : ''
          : `${job}${list}`;
      return `<article data-helper="${kind}" class="helper-card ${!h ? 'locked' : working ? 'working' : ready ? 'ready' : 'resting'}"><header><span class="helper-glyph">${icon(kind === 'lab' ? 'FlaskConical' : kind === 'alchemist' ? 'Sparkles' : 'Hammer', 30)}</span><div><h3 tabindex="-1">${html(helperName(kind))}</h3><small>${h ? `Level ${h.level} / ${helperMaxLevel(kind)}` : `Town Hall ${row.townHall}`}</small></div><span class="helper-status">${status}</span></header><p class="helper-info">${html(helperInfo(kind))}</p>${!h ? '<small class="helper-heading">Level 1 preview</small>' : ''}<dl class="helper-stats">${stats}</dl>${body}<footer>${buy}</footer></article>`;
    });
    return `<div class="helper-toolbar"><div><b>${HELPER_KINDS.filter((k) => m.helper(k)).length} / ${HELPER_KINDS.length} hired</b><span>${gem} <b data-helper-gems>${n(m.state.gems)}</b> gems</span></div><nav aria-label="Jump to helper">${HELPER_KINDS.map((kind) => button(`helper-jump:${kind}`, kind === 'builder' ? 'Apprentice' : kind === 'lab' ? 'Lab Assistant' : 'Alchemist', 'game-btn stone', `aria-label="Jump to ${html(helperName(kind))}"`)).join('')}</nav></div><div class="modal-body helpers-body">${cards.join('')}<p class="crafting-note">Helpers have a daily work and rest cycle. Assignments accelerate existing upgrades; conversions happen immediately.</p></div>`;
  }
  private guardianButtons(b: Building) {
    if (b.kind !== 'townhall' || b.level < 18) return '';
    const kind = b.guardian ?? 'longshot';
    const next = b.upgradeEnd ? null : guardianUpgrade(kind, b.guardianLevel ?? 1);
    return `${button(
      'guardian-next',
      `<span>${icon('ShieldCheck', 19)} ${GUARDIAN_NAMES[kind]}</span><small>Level ${b.guardianLevel ?? 1}</small>`,
      'game-btn blue',
      `aria-label="Switch Town Hall Guardian (currently ${GUARDIAN_NAMES[kind]})" ${b.improving === 'guardian' ? 'disabled' : ''}`,
    )}${
      next
        ? this.contextPaidButton(
            'guardian-upgrade',
            `${icon('ArrowBigUp', 19)} Guardian ${next.level}`,
            next,
            'green',
          )
        : ''
    }`;
  }
  private inspectedMerge: MergedKind = 'ricochetcannon';
  private pendingMerge?: PendingMergeReview;
  private mergeFundingText(view: ReturnType<typeof mergeFundingView>) {
    return view.state === 'ready'
      ? 'Required resources are available.'
      : view.state === 'storage'
        ? `Storage holds ${n(view.capacity)} ${view.currency}, less than this merge costs. Upgrade storage first.`
        : `Need ${n(view.missing)} more ${view.currency}. The merge can offer missing resources for gems once its other requirements are met.`;
  }
  private patchMergeFunding() {
    const card = this.modalEl.querySelector<HTMLElement>('[data-merge-funding]');
    if (!card) return;
    const view = mergeFundingView(this.model, this.inspectedMerge);
    card.dataset.mergeFunding = view.state;
    setText(card.querySelector('[data-merge-balance]'), n(view.balance));
    setText(card.querySelector('[data-merge-storage]'), n(view.capacity));
    setText(card.querySelector('[data-merge-funding-note]'), this.mergeFundingText(view));
  }
  /** A Shop merge is a route to its actual requirements, not a disabled purchase. */
  private mergeDetails() {
    const m = this.model,
      kind = this.inspectedMerge,
      view = mergeDetailsView(m, kind);
    const { quote, funding, inputs, issue } = view;
    const requirements = view.requirements
      .map((row, index) => {
        const input = row.requirement,
          b = row.building;
        const name = BUILDINGS[input.kind].name;
        const state =
          row.state === 'ready'
            ? 'Eligible'
            : row.state === 'missing'
              ? 'Missing'
              : row.state === 'level'
                ? 'Level required'
                : row.state === 'gear'
                  ? 'Variant required'
                  : row.state === 'working'
                    ? 'Working'
                    : 'Under construction';
        return `<li data-merge-input="${index}" data-input-state="${row.state}" data-input-id="${b?.id ?? ''}"><div class="merge-input-top"><img src="${hudAsset(input.kind, input.level)}" alt=""><div><span>${html(input.geared ? `Geared-up ${name}` : name)}</span><small>Level ${input.level} · ${input.geared ? 'Geared-up' : 'Standard (not geared-up)'}</small></div></div><strong class="merge-input-state">${state}</strong><small>${html(row.notes.join(' · '))}</small>${b ? `<small class="merge-input-owned">Owned: level ${b.level} · Tile ${b.x}, ${b.y}${b.geared ? ' · Geared-up' : ''}</small>${b.upgradeEnd ? `<small>Time left: <b data-upgrade="${b.id}">${time((b.upgradeEnd - m.clock) / 1000)}</b></small>` : ''}${button(`select-building:${b.id}`, `${icon('LocateFixed', 15)} Locate ${html(name)}`, 'game-btn stone', `aria-label="Locate ${html(name)} at tile ${b.x}, ${b.y}"`)}` : '<small>Build or finish another required defense.</small>'}</li>`;
      })
      .join('');
    const preview = makeBuilding(0, kind, 0, 0, 1);
    const stats = statRows(preview, 1, Math.max(m.townhallLevel, quote.townhall));
    return `<div class="modal-body merge-details-body"><div class="merge-details-heading"><img src="${hudAsset(kind, 1)}" alt=""><div><h2>${html(BUILDINGS[kind].name)}</h2><p>Requires Town Hall ${quote.townhall} · Yours: ${m.townhallLevel}</p><p>${view.completed} completed · ${view.constructing} under construction · ${view.count}/${view.limit} placed</p><p>Combine two completed defenses into one. Both inputs are permanently consumed when the merge starts.</p></div></div><h3>Required defenses</h3><ul class="merge-details-inputs">${requirements}</ul><p class="merge-details-status" role="status" data-merge-readiness="${issue ? 'blocked' : view.freeBuilders ? 'ready' : 'busy'}">${html(issue ?? (view.freeBuilders ? 'Both defenses are ready to merge.' : 'Both defenses are ready. All builders are busy.'))}</p><section class="merge-details-quote"><h3>Merge requirements</h3><div class="merge-quote-grid"><div><small>Cost</small><b>${resource(quote.resource)} ${n(quote.cost)} ${funding.currency}</b></div><div><small>Construction time</small><b>${time(quote.seconds)}</b></div><div><small>Builder needed</small><b>1 · ${view.freeBuilders} of ${m.builders} free</b></div></div><div class="merge-funding" data-merge-funding="${funding.state}"><p>Available ${funding.currency}: <b data-merge-balance>${n(funding.balance)}</b> · Storage: <b data-merge-storage>${n(funding.capacity)}</b></p><small data-merge-funding-note>${html(this.mergeFundingText(funding))}</small></div></section><section class="merge-result-preview"><h3>Result · Level 1</h3><p>Preview of the completed merged defense.</p><dl class="merge-result-stats">${stats.map(([glyph, label, value]) => `<div><dt>${icon(glyph, 15)} ${html(label)}</dt><dd>${html(value)}</dd></div>`).join('')}</dl></section></div><footer class="merge-details-footer"><div class="confirm-actions merge-details-actions">${button('close', 'Back to Shop', 'game-btn stone')}${inputs?.length ? button(`select-building:${inputs[0].id}`, 'Locate defense', 'game-btn blue', 'aria-description="Locate the first eligible merge input in the village"') : button('progression', 'Town Hall progression', 'game-btn blue')}</div></footer>`;
  }
  private focusMergeContext(action?: string) {
    const source = action
      ? this.contextEl.querySelector<HTMLElement>(`[data-action="${action}"]:enabled`)
      : null;
    (
      source ??
      this.contextEl.querySelector<HTMLElement>('[data-action="info"]') ??
      document.getElementById('game')
    )?.focus({ preventScroll: true });
  }
  private cancelMergePreview() {
    const pending = this.pendingMerge;
    this.pendingMerge = undefined;
    this.closePanel();
    if (!pending) return;
    const anchor = this.model.state.buildings.find(({ id }) => id === pending.anchor);
    this.model.selected = anchor?.id ?? null;
    this.render();
    this.focusMergeContext(anchor ? `merge:${pending.result}.${anchor.id}` : undefined);
  }
  private finishMergeReview() {
    this.pendingMerge = undefined;
    this.shortfallReturn = undefined;
    this.closePanel();
    this.focusMergeContext();
    this.audio.play('build');
  }
  private mergeReviewStatus(view: ReturnType<typeof mergeReviewView>) {
    return (
      view.issue ??
      (view.state === 'short'
        ? 'Review the missing resources before starting.'
        : 'Ready to start. Both defenses will be consumed.')
    );
  }
  private mergeReviewFundingText(view: ReturnType<typeof mergeReviewView>) {
    const { funding, gems, gemsAvailable } = view;
    if (funding.state === 'storage')
      return `Storage cannot hold the full cost. Upgrade ${funding.currency} storage first.`;
    if (funding.state === 'ready')
      return `After starting: ${n(funding.balance - view.quote.cost)} ${funding.currency} remaining.`;
    return `Need ${n(funding.missing)} more ${funding.currency}. Estimated ${n(gems)} gems; you have ${n(gemsAvailable)}.${gemsAvailable < gems ? ' Not enough gems for this estimate.' : ''} No resources are charged until you confirm the separate offer.`;
  }
  private patchMergeReview() {
    const pending = this.pendingMerge;
    const card = this.modalEl.querySelector<HTMLElement>('[data-merge-review-funding]');
    if (!pending || !card) return;
    const view = mergeReviewView(this.model, pending);
    card.dataset.mergeFunding = view.funding.state;
    setText(card.querySelector('[data-merge-balance]'), n(view.funding.balance));
    setText(card.querySelector('[data-merge-storage]'), n(view.funding.capacity));
    setText(card.querySelector('[data-merge-funding-note]'), this.mergeReviewFundingText(view));
    setText(
      this.modalEl.querySelector('[data-merge-review-builders]'),
      `1 · ${view.freeBuilders} of ${this.model.builders} free`,
    );
    const status = this.modalEl.querySelector<HTMLElement>('[data-merge-review-state]');
    if (status) {
      status.dataset.mergeReviewState = view.state;
      setText(status, this.mergeReviewStatus(view));
    }
    const action = this.modalEl.querySelector<HTMLButtonElement>('[data-action="merge-confirm"]');
    if (action) {
      const focused = document.activeElement === action;
      setText(action, view.action);
      action.disabled = !!view.issue;
      action.classList.toggle('green', view.state === 'ready');
      action.classList.toggle('blue', view.state === 'short');
      action.classList.toggle('stone', view.state === 'blocked');
      if (action.getAttribute('aria-description') !== this.mergeReviewStatus(view))
        action.setAttribute('aria-description', this.mergeReviewStatus(view));
      if (focused && action.disabled)
        this.modalEl
          .querySelector<HTMLElement>('[data-action="merge-cancel"]')
          ?.focus({ preventScroll: true });
    }
  }
  private mergePreview() {
    const pending = this.pendingMerge;
    if (!pending) return '';
    const m = this.model,
      view = mergeReviewView(m, pending);
    const { quote, funding, site, previousSite } = view;
    const name = BUILDINGS[pending.result].name;
    const components = view.rows
      .map((row) => {
        const b = row.display,
          req = row.requirement;
        const kind = b?.kind ?? req.kind,
          level = b?.level ?? req.level;
        return `<li data-merge-review-input="${row.id ?? ''}" data-input-status="${row.eligible ? 'ready' : 'blocked'}"><div class="merge-review-input-head"><img src="${hudAsset(kind, level)}" alt=""><div><small>${row.selected ? 'Selected defense' : 'Partner defense'}</small><h3>${html(BUILDINGS[kind].name)}</h3><p>Level ${level} · ${(b?.geared ?? req.geared) ? 'Geared-up' : 'Standard (not geared-up)'}</p></div></div><p>${b ? `Tile ${b.x}, ${b.y}` : 'Tile unavailable'}${row.site ? ' · Result site' : ''}</p><strong>${html(row.notes.join(' · '))}</strong></li>`;
      })
      .join('');
    const location = site
      ? `The new defense will be built at tile ${site.x}, ${site.y}.`
      : previousSite
        ? `Previously reviewed site: tile ${previousSite.x}, ${previousSite.y}. This review cannot start yet.`
        : 'This review cannot start yet.';
    return `<div class="modal-body merge-review-body"><div class="merge-review-heading"><img src="${hudAsset(pending.result, 1)}" alt=""><div><h2>${html(name)}</h2><p>Result · Level 1 · ${view.resultCount}/${view.limit} placed</p><p>Requires Town Hall ${quote.townhall} · Yours: ${m.townhallLevel}</p></div></div><div class="merge-review-warning"><strong>${icon('TriangleAlert', 17)} Permanent merge</strong><p>Both reviewed defenses will be permanently consumed when construction starts. This cannot be undone.</p><p data-merge-review-site>${html(location)}</p></div><h3>Defenses to merge</h3><ul class="merge-components">${components}</ul><section class="merge-review-quote"><h3>Construction requirements</h3><div class="merge-quote-grid"><div><small>Cost</small><b>${resource(quote.resource)} ${n(quote.cost)} ${funding.currency}</b></div><div><small>Construction time</small><b>${time(quote.seconds)}</b></div><div><small>Builder needed</small><b data-merge-review-builders>1 · ${view.freeBuilders} of ${m.builders} free</b></div></div><div class="merge-funding" data-merge-review-funding data-merge-funding="${funding.state}"><p>Available ${funding.currency}: <b data-merge-balance>${n(funding.balance)}</b> · Storage: <b data-merge-storage>${n(funding.capacity)}</b></p><small data-merge-funding-note>${html(this.mergeReviewFundingText(view))}</small></div></section></div><footer class="merge-review-footer"><p role="status" data-merge-review-state="${view.state}">${html(this.mergeReviewStatus(view))}</p><div class="confirm-actions merge-review-actions">${button('merge-cancel', 'Cancel', 'game-btn stone')}${button('merge-confirm', html(view.action), `game-btn ${view.state === 'ready' ? 'green' : view.state === 'short' ? 'blue' : 'stone'}`, `${view.issue ? 'disabled' : ''} aria-description="${html(this.mergeReviewStatus(view))}"`)}</div></footer>`;
  }
  /** Merge and gear-up actions for maxed Cannons, Archer Towers, Mortars and Wizard Towers. */
  private mergeButtons(b: Building) {
    const m = this.model;
    if (b.upgradeEnd || b.constructing) return '';
    let html = '';
    for (const result of MERGED_KINDS) {
      if (!mergeInputs(result).some((input) => input.kind === b.kind)) continue;
      if (m.maxCount(result) === 0) continue;
      const candidate = m.mergeCandidates(result, b.id);
      if (!candidate.inputs?.includes(b)) continue;
      const quote = mergeQuote(result);
      html += button(
        `merge:${result}.${b.id}`,
        `<span>${icon('Layers', 19)} ${BUILDINGS[result].name}</span>${this.contextQuoteFacts(quote)}`,
        'game-btn blue',
        `aria-label="Merge into ${BUILDINGS[result].name}"`,
      );
    }
    const charge = superchargeQuote(b.kind, b.supercharge ?? 0);
    if (charge && b.level >= BUILDINGS[b.kind].maxLevel && m.townhallLevel >= charge.townhall)
      html += this.contextPaidButton(
        `supercharge:${b.id}`,
        `${icon('Zap', 19)} Supercharge ${charge.charge}`,
        charge,
      );
    if (isGearable(b.kind) && !b.geared) {
      const quote = gearUpQuote(b.kind);
      const geared = m.state.buildings.filter(
        (v) => v.kind === b.kind && (v.geared || v.improving === 'gearup'),
      ).length;
      if (quote && b.level >= quote.level && geared < quote.limit)
        html += this.contextPaidButton(`gear-up:${b.id}`, `${icon('Gauge', 19)} Gear Up`, quote);
    }
    return html;
  }

  // ------------------------------------------------------- anchored context
  /** A selected decoration: Move, or Stash with its own bounded confirmation. */
  private decorationContext(id: number, kind: string) {
    const m = this.model,
      d = DECORATIONS[kind];
    if (this.stashConfirm !== id) this.stashConfirm = null;
    const confirming = this.stashConfirm === id;
    const inShop = m.stashedDecorations[kind] ?? 0;
    const info = confirming
      ? `<small>DECORATION</small><h2>${DECORATION_TEXTS.stashTitle}</h2><span>${d.name}</span>`
      : `<small>DECORATION</small><h2>${d.name}</h2><span>${d.size}×${d.size} tiles · Purely ornamental</span><small class="object-meta">Owned ${m.decorationCount(kind)}/${d.max}${inShop ? ` · ${inShop} in Shop` : ''}</small>`;
    const copy = confirming
      ? `<p class="object-confirmation-copy" id="stash-description-${id}">${html(DECORATION_TEXTS.stashText.replace('<item>', d.name))}</p>`
      : '';
    const actions = confirming
      ? button(
          'decoration-stash-cancel',
          'Cancel',
          'game-btn stone',
          'aria-label="Cancel stashing"',
        ) +
        button(
          `decoration-stash-confirm:${id}`,
          `${icon('ShoppingBasket', 18)} ${DECORATION_TEXTS.stash}`,
          'game-btn orange',
          `aria-label="Stash ${html(d.name)}" aria-describedby="stash-description-${id}"`,
        )
      : button(
          `decoration-move:${id}`,
          `<span>${icon('Move', 18)} Move</span><small>Free move</small>`,
          'game-btn blue',
          `aria-label="Move ${html(d.name)}"`,
        ) +
        button(
          `decoration-stash:${id}`,
          `<span>${icon('ShoppingBasket', 18)} ${DECORATION_TEXTS.stash}</span><small>Back to Shop</small>`,
          'game-btn stone',
          `aria-label="Stash ${html(d.name)}" aria-description="Return to the Shop for free replacement"`,
        );
    return `<section class="building-context obstacle-context decoration-context world-object-context" data-anchor="decoration-${id}" data-object-kind="${kind}" data-object-state="${confirming ? 'confirm-stash' : 'placed'}" aria-label="${html(d.name)} decoration controls"><img class="context-art" src="/${d.art.path}" alt=""><div class="context-info">${info}</div>${copy}<div class="context-actions">${actions}</div><button class="context-close" data-action="cancel" aria-label="Close decoration">${icon('X', 18)}</button></section>`;
  }
  private obstacleProgress(o: Obstacle) {
    if (!o.removeEnd || o.removeStart === undefined) return 0;
    return Math.round(
      Math.max(
        0,
        Math.min(
          100,
          ((this.model.clock - o.removeStart) / Math.max(1, o.removeEnd - o.removeStart)) * 100,
        ),
      ),
    );
  }
  private obstacleFinishView(o: Obstacle) {
    const m = this.model,
      d = OBSTACLES[o.kind];
    const price = m.finishCost({ upgradeEnd: o.removeEnd } as Building);
    const short = m.state.gems < price;
    const reason = short ? `Need ${n(price - m.state.gems)} more gems` : 'Finish clearing now';
    return { price, short, reason, label: `Finish clearing ${d.name} for ${price} gems` };
  }
  private obstacleContext(o: Obstacle) {
    const m = this.model,
      d = OBSTACLES[o.kind];
    const clearing = !!o.removeEnd;
    const shovels = m.magicItemCount('shovel-of-obstacles');
    const reward =
      d.loot === 'gems'
        ? d.lootCount !== undefined
          ? `${n(d.lootCount)} gems when cleared`
          : 'Possible gem reward'
        : 'No gem reward';
    const state = clearing ? 'clearing' : o.movable ? 'movable' : 'fixed';
    const status = clearing
      ? 'Clearing in progress'
      : o.movable
        ? 'Movable obstacle'
        : shovels
          ? 'Fixed obstacle'
          : 'Shovel needed to move';
    const progress = clearing
      ? `<progress class="context-job-progress" data-obstacle-progress max="100" value="${this.obstacleProgress(o)}" aria-label="Clearing progress"></progress>`
      : '';
    let actions: string;
    if (clearing) {
      const { price, short, reason, label } = this.obstacleFinishView(o);
      actions =
        button(
          `obstacle-finish:${o.id}`,
          `<small data-obstacle-time="${o.id}">${time((o.removeEnd! - m.clock) / 1000)}</small><span>Finish ${gem} <i data-obstacle-finish-price>${price}</i></span><small class="context-quote-note" data-obstacle-finish-note>${short ? 'Need gems' : ''}</small>`,
          `game-btn ${short ? 'stone' : 'green'}`,
          `data-obstacle-finish data-quote-state="${short ? 'short' : 'ready'}" ${short ? 'disabled' : ''} aria-label="${html(label)}" aria-description="${html(reason)}" title="${html(reason)}"`,
        ) +
        button(
          `obstacle-cancel:${o.id}`,
          `<span>${icon('X', 18)} Cancel clearing</span><small>Refund ${resource(d.resource)} ${n(d.cost)}</small>`,
          'game-btn stone',
          `aria-label="Cancel clearing ${html(d.name)}" aria-description="Refund ${n(d.cost)} ${GEM_TEXTS[d.resource]}"`,
        );
    } else {
      const quote = shopPurchasePresentation({
        resource: d.resource,
        cost: d.cost,
        balance: m.state[d.resource],
        capacity: m.resourceCap(d.resource),
      });
      const note =
        quote.state === 'storage'
          ? 'Upgrade storage'
          : quote.state === 'short'
            ? `Need ${GEM_TEXTS[d.resource]}`
            : '';
      const reason =
        quote.state === 'storage'
          ? 'Upgrade storage to hold the removal cost.'
          : quote.state === 'short'
            ? `Not enough ${GEM_TEXTS[d.resource]} — review a gem offer.`
            : 'Clear without using a builder.';
      actions =
        button(
          `obstacle-remove:${o.id}`,
          `<span>${icon('Axe', 18)} Remove</span>${this.contextQuoteFacts(d)}${note ? `<small class="context-quote-note">${note}</small>` : ''}`,
          `game-btn ${quote.state === 'ready' ? 'green' : 'stone'}`,
          `data-quote-state="${quote.state}" ${quote.canPurchase ? '' : 'disabled'} aria-label="Remove ${html(d.name)}" aria-description="${html(reason)}" title="${html(reason)}"`,
        ) +
        (o.movable
          ? button(
              `obstacle-move:${o.id}`,
              `<span>${icon('Move', 18)} Move</span><small>Free move</small>`,
              'game-btn blue',
              `aria-label="Move ${html(d.name)}"`,
            )
          : shovels
            ? button(
                `obstacle-shovel:${o.id}`,
                `<span>${icon('Move', 18)} Use Shovel</span><small>1 of ${shovels} held</small>`,
                'game-btn blue',
                'aria-label="Make movable with a Shovel of Obstacles" aria-description="Uses one Shovel and makes this obstacle permanently movable" title="Use one Shovel to permanently unlock movement"',
              )
            : '');
    }
    return `<section class="building-context obstacle-context world-object-context" data-anchor="${-o.id}" data-object-kind="${o.kind}" data-object-state="${state}" aria-label="${html(d.name)} obstacle controls"><img class="context-art" src="/${d.art.path}" alt=""><div class="context-info"><small>OBSTACLE</small><h2>${d.name}</h2><span>${d.size}×${d.size} tiles · No builder needed</span><small class="object-meta">${reward}</small><small class="context-job-label">${status}</small>${progress}</div><div class="context-actions">${actions}</div><button class="context-close" data-action="cancel" aria-label="Close obstacle">${icon('X', 18)}</button></section>`;
  }
  /** A pickup is not a purchase. Keep the quote and the placement instructions together. */
  private placementBanner() {
    const m = this.model;
    const movingObstacle = m.obstacles.find((o) => o.id === m.movingObstacle);
    const moving = m.moving !== null || m.movingDecoration !== null || !!movingObstacle;
    const building = m.placement && BUILDINGS[m.placement];
    const decoration = m.decorationPlacement && DECORATIONS[m.decorationPlacement];
    const d = building || decoration || (movingObstacle && OBSTACLES[movingObstacle.kind]);
    if (!d) return '';
    const stashed = !!(m.decorationPlacement && m.stashedDecorations[m.decorationPlacement]);
    const price = m.placement
      ? buildPrice(m.placement, m.countOf(m.placement))
      : decoration || undefined;
    const quote = moving
      ? 'Free move'
      : stashed
        ? 'Free from stash'
        : price
          ? `${n(price.cost)} ${price.resource === 'gems' ? 'Gems' : GEM_TEXTS[price.resource]}${m.placement === 'wall' ? ' each' : ' on placement'}`
          : '';
    return `<section class="placement-banner${m.editing ? ' placement-in-editor' : ''}" aria-label="Placement controls" data-placement-kind="${m.placement || m.decorationPlacement || movingObstacle?.kind}" data-placement-mode="${moving ? 'move' : stashed ? 'stash' : 'buy'}"><div class="placement-copy"><b>${moving ? 'Move' : 'Place'} ${html(d.name)}</b><small class="placement-quote">${d.size}×${d.size} ${d.size === 1 ? 'tile' : 'tiles'} · ${html(quote)}</small></div>${button('cancel', 'Cancel', 'game-btn stone placement-cancel', `aria-label="${movingObstacle ? 'Cancel moving' : 'Cancel placement'}" title="Cancel · Escape"`)}<small class="placement-status" data-placement-state="aim">Choose a tile on the map</small></section>`;
  }
  private placementBlocker(): string | null {
    const m = this.model;
    if (m.placement && m.moving === null) {
      const price = buildPrice(m.placement, m.countOf(m.placement));
      if (isMergedKind(m.placement)) return 'Requires a defense merge';
      if (m.countOf(m.placement) >= m.maxCount(m.placement)) return 'Building limit reached';
      if (needsBuilder(m.placement) && m.busy >= m.builders) return 'All builders are busy';
      if (m.state[price.resource] < price.cost)
        return `Need ${price.resource === 'gems' ? 'Gems' : GEM_TEXTS[price.resource]} to build`;
    } else if (
      m.decorationPlacement &&
      m.movingDecoration === null &&
      !m.stashedDecorations[m.decorationPlacement]
    ) {
      const d = DECORATIONS[m.decorationPlacement];
      if (m.chiefLevel < d.chiefLevel || m.decorationCount(m.decorationPlacement) >= d.max)
        return 'Shop requirement not met';
      if (m.state[d.resource] < d.cost)
        return `Need ${d.resource === 'gems' ? 'Gems' : GEM_TEXTS[d.resource]} to place`;
    }
    return null;
  }
  private placementStatus() {
    const m = this.model;
    const target = this.scene.placementTarget();
    const keyboard = !!this.scene.keyCursor && !this.drawerPanel;
    const text = keyboard ? 'Enter to place' : 'Tap or drop to place';
    if (!target || target.issue === 'hud')
      return {
        state: 'aim',
        text: m.placement
          ? 'Choose a tile inside the build area'
          : 'Choose a map tile · edges allowed',
      };
    if (target.issue === 'edge')
      return {
        state: 'blocked',
        text: m.placement ? 'Outside the build area' : 'Outside the village map',
      };
    if (target.issue === 'occupied')
      return { state: 'blocked', text: 'Space blocked · choose another tile' };
    const blocker = this.placementBlocker();
    if (blocker) return { state: 'blocked', text: blocker };
    return { state: 'clear', text: `Clear tile · ${text}` };
  }
  private patchPlacementStatus() {
    const label = this.contextEl.querySelector<HTMLElement>('.placement-status');
    if (!label) return;
    const status = this.placementStatus();
    if (label.dataset.placementState !== status.state) label.dataset.placementState = status.state;
    if (label.textContent !== status.text) {
      setText(label, status.text);
      this.canvasPlacementBoxes = null;
      if (this.root.querySelector('#toast.show')) this.scheduleToastPosition();
    }
  }
  private context() {
    const m = this.model;
    if (this.stashConfirm !== null && m.selectedDecoration?.id !== this.stashConfirm)
      this.stashConfirm = null;
    // The card can appear over the finger before the first move on compact screens.
    if (m.battle || m.holdingBuildingForEdit) return '';
    if (m.wallMove) return this.wallMoveContext();
    if (m.placement || m.decorationPlacement || m.movingObstacle !== null)
      return this.placementBanner();
    const decoration = m.selectedDecoration;
    if (decoration) return this.decorationContext(decoration.id, decoration.kind);
    const b = m.state.buildings.find((v) => v.id === m.selected);
    if (!b) {
      const o = m.selectedObstacle;
      return o ? this.obstacleContext(o) : '';
    }
    const rotate =
      b.kind === 'inferno' && !b.constructing
        ? button(
            'inferno-mode',
            `${icon('Target', 21)}<span>${b.infernoMode === 'multi' ? 'Multi-target' : 'Single-target'}</span>`,
            'game-btn blue',
            `aria-label="Switch Inferno Tower to ${b.infernoMode === 'multi' ? 'single' : 'multi'}-target mode"`,
          )
        : b.kind === 'airsweeper' && !b.constructing
          ? button(
              'sweeper-rotate',
              `${icon('RotateCw', 21)}<span>Rotate</span>`,
              'game-btn blue',
              'aria-label="Rotate Air Sweeper 45 degrees" title="Rotate clockwise · R"',
            )
          : b.kind === 'skeletontrap' && !b.constructing
            ? button(
                'skeleton-mode',
                `${icon(b.skeletonMode === 'air' ? 'Wind' : 'Swords', 21)}<span>${b.skeletonMode === 'air' ? 'Air' : 'Ground'}</span>`,
                'game-btn blue',
                `aria-label="Switch Skeleton Trap to ${b.skeletonMode === 'air' ? 'ground' : 'air'} mode"`,
              )
            : b.kind === 'xbow' && !b.constructing
              ? button(
                  'xbow-mode',
                  `${icon(b.xbowMode === 'both' ? 'Wind' : 'Swords', 21)}<span>${b.xbowMode === 'both' ? 'Ground & air' : 'Ground'}</span>`,
                  'game-btn blue',
                  `aria-label="Switch X-Bow to ${b.xbowMode === 'both' ? 'ground' : 'ground and air'} mode"`,
                )
              : b.kind === 'spelltower' && !b.constructing
                ? button(
                    'spelltower-mode',
                    `${icon('Sparkles', 21)}<span>${SPELL_TOWER_LABEL[b.spellMode ?? 'rage']}</span>`,
                    'game-btn blue',
                    `aria-label="Change the Spell Tower spell" ${spellTowerModes(b.level).length < 2 ? 'disabled title="Upgrade Spell Tower to unlock more spells" aria-description="Upgrade Spell Tower to unlock more spells"' : ''}`,
                  )
                : b.kind === 'multigeartower' && !b.constructing
                  ? button(
                      'gear-mode',
                      `${icon(b.gearMode === 'fast' ? 'Zap' : 'Target', 21)}<span>${b.gearMode === 'fast' ? 'Fast Attack' : 'Long Range'}</span>`,
                      'game-btn blue',
                      `aria-label="Switch Multi-Gear Tower to ${b.gearMode === 'fast' ? 'Long Range' : 'Fast Attack'} mode"`,
                    )
                  : b.kind === 'firespitter' && !b.constructing
                    ? button(
                        'sweeper-rotate',
                        `${icon('RotateCw', 21)}<span>Rotate</span>`,
                        'game-btn blue',
                        'aria-label="Rotate Firespitter 90 degrees" title="Rotate clockwise · R"',
                      )
                    : '';
    if (m.editing && (b.kind !== 'wall' || b.upgradeEnd))
      return `<section class="building-context selected-building editor-building" data-anchor="${b.id}" aria-label="Edit ${html(BUILDINGS[b.kind].name)}"><div class="context-info"><small>EDIT BUILDING</small><h2>${html(BUILDINGS[b.kind].name)}</h2><span>Level ${b.level} · Free move</span></div><div class="context-actions">${button(`move:${b.id}`, `${icon('Move', 18)}<span>Move</span>`, 'game-btn blue', `aria-label="Move ${html(BUILDINGS[b.kind].name)}"`)}${rotate}</div><button class="context-close" data-action="cancel" aria-label="Close building selection">${icon('X', 18)}</button></section>`;
    if (b.kind === 'wall' && !b.upgradeEnd) return this.wallContext(b);
    const d = BUILDINGS[b.kind];
    const production = producedResource(b.kind);
    const capped = b.level >= d.maxLevel;
    const gated = !capped && b.level >= m.maxLevel(b.kind);
    const job = b.upgradeEnd
      ? b.constructing
        ? 'Construction in progress'
        : b.improving
          ? `${buildingJobDetail(b)} in progress`
          : `Upgrading to level ${b.level + 1}`
      : '';
    const state = b.upgradeEnd
      ? b.constructing
        ? 'constructing'
        : (b.improving ?? 'upgrading')
      : capped
        ? 'maximum'
        : gated
          ? 'townhall'
          : 'ready';
    const weapon =
      b.kind === 'townhall' && !b.upgradeEnd
        ? townHallWeaponUpgrade(b.level, b.weaponLevel ?? 1)
        : null;
    const hall = requiredTownHall(b.kind, b.level + 1);
    const jobProgress = job
      ? `<small class="context-job-label">${html(job)}</small><progress class="context-job-progress" max="100" value="${this.contextJobProgress(b)}" data-context-job="${b.id}" aria-label="${html(job)}"></progress>`
      : '';
    const upgrade = b.upgradeEnd
      ? this.contextFinishButton(b)
      : capped
        ? '<span class="max-level context-cap">★ Max level</span>'
        : gated
          ? `<span class="max-level locked context-cap">${icon('LockKeyhole', 14)} ${hall ? `Requires Town Hall ${hall}` : 'Village tier maximum'}</span>`
          : this.upgradeControl(b);
    return `<section class="building-context selected-building" data-anchor="${b.id}" data-building-kind="${b.kind}" data-building-state="${state}" aria-label="${html(d.name)} controls"><img class="context-art" src="${hudAsset(b.kind, b.level, b.skeletonMode, b.xbowMode, b.infernoMode, b.spellMode ?? b.spellTowerWeapon, b.gearMode)}" alt=""><div class="context-info"><small>${d.category.toUpperCase()}</small><h2>${d.name}</h2><span>Level ${b.level} <i>·</i> ${d.trap ? `${icon('ShieldCheck', 13)} ${b.upgradeEnd ? 'Inactive' : 'Armed'}` : `${icon('Heart', 13)} ${n(b.maxHp)} HP`}</span>${jobProgress}</div><div class="context-actions">${button('info', `${icon('Info', 21)}<span>Info</span>`, 'game-btn stone')}${button(`move:${b.id}`, `${icon('Move', 21)}<span>Move</span>`, 'game-btn stone')}${rotate}${upgrade}${this.itemButtons(b, capped || gated)}${b.kind === 'blacksmith' ? button('blacksmith', `${icon('Anvil', 20)} Equipment`, 'game-btn blue') : ''}${b.kind === 'clancastle' && !b.constructing && !b.npc ? button('treasury', `${icon('Landmark', 20)} Treasury${TREASURY_RESOURCES.some((k) => m.treasury[k] > 0 && m.treasury[k] >= m.treasuryCapacity[k]) ? '<span class="notification">!</span>' : ''}`, 'game-btn blue') : ''}${b.kind === 'herohall' ? button('heroes', `${icon('ShieldCheck', 20)} Heroes`, 'game-btn blue', 'id="hero-hall-heroes"') : ''}${b.kind === 'herohall' && m.journeyOpen ? button('journey', `${icon('Map', 20)} Journey${m.journeyClaimable.length ? '<span class="notification">!</span>' : ''}`, 'game-btn orange') : ''}${b.kind === 'pethouse' ? button('pets', `${icon('PawPrint', 20)} Pets`, 'game-btn blue') : ''}${b.kind === 'helperhut' ? button('helpers', `${icon('Users', 20)} Helpers${m.helpersIdle ? '<span class="notification">!</span>' : ''}`, 'game-btn blue') : ''}${b.kind === 'townhall' ? button('progression', `${icon('Layers', 20)} Progression`, 'game-btn blue') : ''}${this.mergeButtons(b)}${this.guardianButtons(b)}${this.craftingButton(b)}${weapon ? this.contextPaidButton(`th-weapon:${b.id}`, `${icon('Zap', 19)} Weapon ${weapon.level}`, weapon, 'green') : ''}${b.kind === 'laboratory' ? button('research', `${icon('FlaskConical', 20)} Research`, 'game-btn blue') : ''}${this.contextArmyButton(b)}${production ? this.contextCollectButton(b) : ''}</div><button class="context-close" data-action="cancel" aria-label="Close building">${icon('X', 18)}</button></section>`;
  }

  private contextArmyButton(b: Building) {
    const family: ArmyFamily | undefined =
      b.kind === 'barracks'
        ? 'elixir'
        : b.kind === 'darkbarracks'
          ? 'dark'
          : b.kind === 'spellfactory' || b.kind === 'darkspellfactory'
            ? 'spells'
            : b.kind === 'workshop'
              ? 'siege'
              : b.kind === 'camp'
                ? 'all'
                : undefined;
    if (!family) return '';
    const label =
      family === 'spells'
        ? 'Spells'
        : family === 'siege'
          ? 'Siege'
          : family === 'all'
            ? 'Army'
            : 'Train';
    const name =
      family === 'all'
        ? 'Manage army from camp'
        : family === 'spells'
          ? 'Prepare spells'
          : family === 'siege'
            ? 'Prepare siege machines'
            : `Train ${family === 'dark' ? 'Dark Elixir' : 'Elixir'} troops`;
    return button(
      'army',
      `${icon(family === 'spells' ? 'Sparkles' : 'Swords', 20)} ${label}`,
      'game-btn blue',
      `data-army-family="${family}" aria-label="${name}"`,
    );
  }
  private contextJobProgress(b: Building) {
    if (!b.upgradeEnd || b.upgradeStart === undefined) return 0;
    return Math.round(
      Math.max(
        0,
        Math.min(
          100,
          ((this.model.clock - b.upgradeStart) / Math.max(1, b.upgradeEnd - b.upgradeStart)) * 100,
        ),
      ),
    );
  }
  private contextFinishButton(b: Building) {
    const m = this.model,
      price = m.finishCost(b),
      short = m.state.gems < price;
    const reason = short ? `Need ${n(price - m.state.gems)} more gems` : 'Finish this job now';
    return button(
      `finish:${b.id}`,
      `<small data-upgrade="${b.id}">${time((b.upgradeEnd! - m.clock) / 1000)}</small><span>Finish ${gem} <i data-finish="${b.id}">${price}</i></span><small class="context-quote-note" data-finish-note>${short ? 'Need gems' : ''}</small>`,
      `game-btn ${short ? 'stone' : 'green'} context-finish`,
      `data-context-finish="${b.id}" data-quote-state="${short ? 'short' : 'ready'}" ${short ? 'disabled' : ''} aria-label="Finish ${html(BUILDINGS[b.kind].name)} for ${price} gems" aria-description="${reason}" title="${reason}"`,
    );
  }
  private contextCollectionView(b: Building) {
    const m = this.model,
      kind = producedResource(b.kind)!;
    const stored = Math.floor(b.stored),
      room = Math.max(0, m.resourceCap(kind) - m.state[kind]);
    const amount = b.upgradeEnd ? 0 : Math.min(stored, room);
    const state = b.upgradeEnd ? 'paused' : !stored ? 'waiting' : !amount ? 'blocked' : 'ready';
    const label =
      state === 'paused'
        ? 'Paused'
        : state === 'waiting'
          ? 'Producing'
          : state === 'blocked'
            ? 'Storage full'
            : `${n(amount)} ready`;
    const description =
      state === 'paused'
        ? 'Resources are kept until the building is ready.'
        : state === 'waiting'
          ? 'Nothing to collect yet.'
          : state === 'blocked'
            ? `Storage cannot hold the ${n(stored)} stored ${GEM_TEXTS[kind]}.`
            : `Collect ${n(amount)} ${GEM_TEXTS[kind]}${amount < stored ? `; ${n(stored - amount)} will remain stored` : ''}.`;
    return { kind, state, label, description };
  }
  private contextCollectButton(b: Building) {
    const { kind, state, label, description } = this.contextCollectionView(b);
    return button(
      `collect-building:${b.id}`,
      `<span>${resource(kind)} Collect</span><small data-context-collect-label>${html(label)}</small>`,
      `game-btn ${state === 'ready' ? 'gold' : 'stone'} context-collect`,
      `data-context-collect="${b.id}" data-collect-state="${state}" aria-label="Collect" aria-description="${html(description)}" title="${html(description)}"`,
    );
  }
  private contextQuoteFacts(
    quote: { resource: GemResource; cost: number; seconds: number },
    builders = false,
  ) {
    const m = this.model;
    return `<small class="upgrade-facts"><span title="${GEM_TEXTS[quote.resource]}">${resource(quote.resource)} ${n(quote.cost)}</span><span title="Duration">${icon('Clock3', 12)} ${time(quote.seconds)}</span>${builders ? `<span title="Free builders">${icon('Hammer', 12)} ${Math.max(0, m.builders - m.busy)}/${m.builders}</span>` : ''}</small>`;
  }
  private contextPaidButton(
    action: string,
    label: string,
    quote: { resource: GemResource; cost: number; seconds: number },
    tone = 'blue',
  ) {
    const m = this.model;
    const { state, canPurchase } = shopPurchasePresentation({
      resource: quote.resource,
      cost: quote.cost,
      balance: m.state[quote.resource],
      capacity: m.resourceCap(quote.resource),
      busy: m.busy >= m.builders,
    });
    const note =
      state === 'busy'
        ? 'Builders busy'
        : state === 'storage'
          ? 'Upgrade storage'
          : state === 'short'
            ? `Need ${GEM_TEXTS[quote.resource]}`
            : '';
    const reason =
      state === 'busy'
        ? 'All builders are busy.'
        : state === 'storage'
          ? 'Upgrade storage to hold the quoted amount.'
          : state === 'short'
            ? `Not enough ${GEM_TEXTS[quote.resource]} — review a gem offer.`
            : 'Ready to start';
    return button(
      action,
      `<span>${label}</span>${this.contextQuoteFacts(quote)}${note ? `<small class="context-quote-note">${note}</small>` : ''}`,
      `game-btn ${state === 'ready' ? tone : 'stone'} context-paid`,
      `data-quote-state="${state}" ${canPurchase ? '' : 'disabled'} aria-description="${html(reason)}" title="${html(reason)}"`,
    );
  }

  /**
   * A building's magic items: a Book for its running upgrade, the Hammer of Building for its next
   * level, and on the Town Hall the inventory itself.
   */
  private itemButtons(b: Building, blocked: boolean) {
    const m = this.model;
    const book = b.upgradeEnd ? m.booksFor({ building: b.id })[0] : undefined;
    const hammer =
      !b.upgradeEnd && !b.constructing && !blocked && m.magicItemCount('hammer-of-building') > 0;
    const issue = hammer ? m.upgradeIssue(b) : null;
    const hammerBlocked = !!issue && issue.kind !== 'resources';
    return `${book ? button(`book-building:${b.id}`, `${icon('BookOpen', 20)}<span>${MAGIC_ITEMS[book].name.replace('Book of ', 'Book: ')}</span>`, 'game-btn blue', `aria-label="Finish with the ${MAGIC_ITEMS[book].name}"`) : ''}${hammer ? button(`hammer-building:${b.id}`, `${icon('Hammer', 20)}<span>Hammer</span>`, 'game-btn blue', `aria-label="Upgrade instantly with the Hammer of Building" ${hammerBlocked ? 'disabled' : ''} ${hammerBlocked ? `aria-description="${html(issue!.reason)}" title="${html(issue!.reason)}"` : ''}`) : ''}${b.kind === 'townhall' ? button('magic-items', `${icon('Sparkles', 20)}<span>Items</span>`, 'game-btn stone', 'aria-label="Magic items"') : ''}`;
  }
  /**
   * Upgrade with everything that decides it in view: cost, duration and free builders, and the
   * exact blocker when there is one (with a way to the building a Town Hall merge needs).
   */
  private upgradeControl(b: Building) {
    const m = this.model,
      d = BUILDINGS[b.kind];
    const issue = m.upgradeIssue(b);
    const quote = { resource: d.resource, cost: m.upgradeCost(b), seconds: m.upgradeSeconds(b) };
    const storage = issue?.kind === 'resources' && quote.cost > m.resourceCap(quote.resource);
    const canPurchase = !issue || (issue.kind === 'resources' && !storage);
    const state = storage
      ? 'storage'
      : issue?.kind === 'resources'
        ? 'short'
        : (issue?.kind ?? 'ready');
    const reason = issue
      ? `${issue.reason}${storage ? ' Upgrade storage to hold this amount.' : ''}`
      : '';
    const target = issue?.requiredBuilding
      ? m.state.buildings.find((v) => v.kind === issue.requiredBuilding)
      : undefined;
    return `<div class="upgrade-control" data-quote-state="${state}">${button(
      `upgrade:${b.id}`,
      `<span>${icon('ArrowBigUp', 19)} Upgrade to ${b.level + 1}</span>${this.contextQuoteFacts(quote, true)}`,
      `game-btn ${issue ? 'stone' : 'green'}`,
      `${canPurchase ? '' : 'disabled'} ${issue ? `aria-describedby="upgrade-blocker-${b.id}" title="${html(reason)}"` : ''}`,
    )}${issue ? `<small class="upgrade-blocker" id="upgrade-blocker-${b.id}" role="note">${icon('Info', 12)} ${html(reason)}${target ? ` ${button(`select-building:${target.id}`, `Show ${BUILDINGS[target.kind].name}`, 'replay-link')}` : issue.requiredBuilding ? ` ${button('progression', 'See requirements', 'replay-link')}` : ''}</small>` : ''}</div>`;
  }
  private wallMoveContext() {
    const move = this.model.wallMove!;
    return `<section class="wall-move-toolbar" aria-label="Move wall row" tabindex="-1">
      <div class="wall-move-heading"><b>Move ${move.source.length} walls</b><span><i data-wall-turn>0° rotation</i> · Free move</span><small data-wall-instruction>Tap ground or drag the row, then Place</small></div>
      <p class="wall-move-status" role="status">Clear ground · Ready to place</p>
      <div class="wall-move-actions">${button('cancel', `${icon('X', 18)} Cancel`, 'game-btn stone', 'aria-description="Discard the preview without moving the walls" title="Cancel · Escape"')}${button('wall-rotate', `${icon('RotateCw', 18)} Rotate`, 'game-btn blue', 'aria-label="Rotate wall row 90 degrees" title="Rotate clockwise · R"')}${button('wall-place', `${icon('Check', 18)} Place`, 'game-btn green', 'title="Place this row · Enter"')}</div>
    </section>`;
  }
  /** The selected walls' Wall Ring upgrade, when rings are held. */
  private ringButton(walls: readonly Building[]) {
    const m = this.model,
      held = m.magicItemCount('wall-ring');
    if (m.editing || !held) return '';
    const quote = m.wallRingQuote(walls.map((wall) => wall.id));
    if (!quote) return '';
    const { rings } = quote;
    return button(
      walls.length === 1 ? `wall-ring:${walls[0].id}` : 'wall-ring-group',
      `<span>${icon('Circle', 18)} Ring</span><small>${rings} of ${held} Wall Rings</small>`,
      'game-btn blue',
      `${held < rings ? 'disabled' : ''} aria-label="Upgrade with ${rings} Wall ${rings === 1 ? 'Ring' : 'Rings'}"`,
    );
  }
  private wallContext(anchor: Building) {
    const m = this.model;
    const walls = m.selectedWalls,
      ids = walls.map((b) => b.id);
    const gold = m.wallUpgradeQuote(ids, 'gold'),
      pink = m.wallUpgradeQuote(ids, 'elixir');
    const low = Math.min(...walls.map((b) => b.level)),
      high = Math.max(...walls.map((b) => b.level));
    const rowAvailable = m.wallAxis
      ? m.selectedWallRow(m.wallAxis === 'x' ? 'y' : 'x').length > 1
      : Math.max(m.selectedWallRow('x').length, m.selectedWallRow('y').length) > 1;
    const adjust = (delta: number) =>
      button(
        `wall-count:${delta}`,
        `${delta > 0 ? '+' : '−'}${Math.abs(delta)}`,
        'game-btn stone',
        `${m.canAdjustWallSelection(delta) ? '' : 'disabled'} aria-label="${delta > 0 ? 'Add' : 'Remove'} ${Math.abs(delta)} ${Math.abs(delta) === 1 ? 'wall' : 'walls'}"`,
      );
    const purchase = (kind: 'gold' | 'elixir', quote: typeof gold) =>
      button(
        `wall-upgrade:${kind}`,
        `<span>${icon('ArrowBigUp', 18)} Upgrade ${quote.walls.length > 1 ? quote.walls.length : ''}</span><small>${resource(kind)} ${n(quote.cost)}</small>`,
        // Short of the price: grey like the Shop's unaffordable tiles, still tappable for gems.
        `game-btn ${quote.short ? 'stone' : 'green'}`,
        `${quote.issue && !quote.short ? 'disabled' : ''} aria-label="Upgrade ${quote.walls.length} ${quote.walls.length === 1 ? 'wall' : 'walls'} with ${kind}"${quote.issue ? ` title="${html(quote.issue)}" aria-description="${html(quote.issue)}"` : ''}`,
      );
    const levelText = low === high ? `Level ${low}` : `Levels ${low}–${high}`;
    const note = !gold.walls.length
      ? requiredTownHall('wall', low + 1)
        ? `Requires Town Hall ${requiredTownHall('wall', low + 1)} for the next level.`
        : 'Maximum wall level reached.'
      : m.busy >= m.builders
        ? 'Gold and Elixir upgrades need a free builder.'
        : gold.skipped
          ? `${gold.walls.length} of ${walls.length} walls can upgrade; capped or unfinished walls stay as they are.`
          : gold.issue && !gold.short && (low < 4 || (pink.issue && !pink.short))
            ? 'Upgrade storage to hold the quoted amount, or select fewer walls.'
            : 'Instant upgrade · Requires one free builder';
    return `<div class="building-context wall-context" data-anchor="${anchor.id}" data-wall-row="${!!m.wallAxis}">
      <img class="context-art" src="${hudAsset('wall', anchor.level)}" alt="">
      <div class="context-info"><small>${m.wallAxis ? `WALL ROW ${m.wallAxis === 'x' ? '↘' : '↙'}` : 'WALLS'}</small><h2>${walls.length === 1 ? 'Wall' : `${walls.length} Walls`}</h2><span>${levelText} · ${walls.length} selected</span></div>
      <div class="wall-tools">${button('info', `${icon('Info', 17)} Info`, 'game-btn stone')}${walls.length === 1 ? button(`move:${anchor.id}`, `${icon('Move', 17)} Move`, 'game-btn stone') : button('wall-single', 'Single wall', 'game-btn stone')}${button('wall-row', `${icon('LayoutGrid', 17)} ${m.wallAxis ? 'Other row' : 'Select row'}`, 'game-btn stone', rowAvailable ? '' : `disabled aria-description="${m.wallAxis ? 'No perpendicular row at the selected wall' : 'Connect at least two walls to select a row'}"`)}${m.wallAxis ? button('wall-move', `${icon('Move', 18)} Move row`, 'game-btn blue') : ''}</div>
      ${m.editing ? '' : m.wallAxis ? `<div class="wall-row-note"><span>Connected row · Each eligible wall gains one level</span>${button('wall-single', 'Select by level', 'game-btn stone')}</div>` : `<div class="wall-quantity" aria-label="Select walls of the same level">${adjust(-10)}${adjust(-1)}<span><b>${walls.length}</b><small>selected</small></span>${adjust(1)}${adjust(10)}</div>`}
      ${m.editing ? '' : `<div class="wall-upgrade-actions">${gold.walls.length ? purchase('gold', gold) + (low >= 4 ? purchase('elixir', pink) : '') : ''}${this.ringButton(walls)}</div>`}
      <p class="wall-note">${m.editing ? (m.wallAxis ? 'Move or rotate this connected row together.' : rowAvailable ? 'Select a connected row or move this wall.' : 'No connected row here. Move this wall individually.') : note}</p><button class="context-close" data-action="cancel" aria-label="Close wall selection">${icon('X', 18)}</button></div>`;
  }

  private jumpToJourneyTier(index: number) {
    if (index !== -1 && (!Number.isInteger(index) || !JOURNEY_TIERS[index])) return;
    this.journeyJump = index;
    const select = this.modalEl.querySelector<HTMLSelectElement>('#journey-jump');
    if (select) select.value = String(index);
    const body = this.modalScrollBody();
    const target = this.modalEl.querySelector<HTMLElement>(
      index === -1 ? '#journey-overview-heading' : `#journey-tier-${index}`,
    );
    if (index === -1) body?.scrollTo(0, 0);
    else target?.scrollIntoView({ block: 'start' });
    target?.focus({ preventScroll: true });
  }
  private journeyTimeLeft(milliseconds: number) {
    const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
    return seconds >= 86400
      ? `${Math.floor(seconds / 86400)}d ${Math.floor(seconds / 3600) % 24}h`
      : time(seconds);
  }
  private journeyQuestCard(view: NonNullable<ReturnType<typeof journeyView>['active']>) {
    const target = view.item
      ? `${nativeItemImage(view.item, 'journey-icon')} ${html(nativeItemName(view.item))}`
      : `<img class="journey-icon" src="${heroPortrait(view.hero)}" alt=""> ${html(HERO_SOURCE[view.hero])}`;
    const requirement = view.effectiveItem
      ? `Deploy ${html(HERO_SOURCE[view.hero])} carrying ${html(nativeItemName(view.effectiveItem))}. ${view.fallback ? `${html(nativeItemName(view.item!))} is not owned yet, so this starting item qualifies instead.` : ''}`
      : `Deploy ${html(HERO_SOURCE[view.hero])} in ladder matches.`;
    return `<section class="journey-quest" data-journey-quest-tier="${view.tier}"><span class="eyebrow">ACTIVE HERO QUEST</span><h3 id="journey-quest-heading" tabindex="-1">${target}</h3><p>Earn <b>${n(view.stars)} / ${JOURNEY_QUEST_STARS}</b> stars in ladder matches. <b data-journey-quest>${this.journeyTimeLeft(view.remaining)}</b> left.</p><div class="journey-bar" role="progressbar" aria-label="Hero Quest stars" aria-valuemin="0" aria-valuemax="${JOURNEY_QUEST_STARS}" aria-valuenow="${Math.min(JOURNEY_QUEST_STARS, view.stars)}"><i style="transform:${fillScale((view.stars / JOURNEY_QUEST_STARS) * 100)}"></i></div><p>${requirement}</p><p data-quest-readiness="${view.issue}">${html(view.label)}</p><p>Complete the quest to open Shiny, Glowy and Starry Ore Chests. Ore is stored up to your Blacksmith capacity.</p><div class="journey-quest-actions">${view.issue === 'equipment' && view.effectiveItem ? button(`native-item:${view.effectiveItem}`, 'Manage quest equipment', 'game-btn stone') : !view.ready ? button(`journey-prepare:${view.hero}`, 'Prepare quest hero', 'game-btn stone') : ''}${button('ladder', 'Play ladder match', `game-btn ${view.canPlay ? 'blue' : 'stone'}`, `${view.canPlay ? '' : 'disabled'} aria-description="${html(view.canPlay ? 'Deploy the required hero to earn quest stars' : view.label)}"`)}</div></section>`;
  }
  private journeyInventory() {
    const m = this.model,
      items = MAGIC_ITEM_KINDS.filter((k) => m.magicItemCount(k) > 0),
      upgrading = HERO_KINDS.filter((h) => m.heroProgress(h)?.upgradeEnd);
    return `<section class="journey-items"><div class="journey-section-heading"><h3 id="journey-items-heading" tabindex="-1">Magic items · ${items.length} types held</h3>${button('magic-items', 'Manage magic items', 'game-btn stone')}</div>${
      items.length
        ? items
            .map((k) => {
              const def = MAGIC_ITEMS[k],
                book = k === 'book-of-heroes' || k === 'book-of-everything',
                targets = book ? upgrading.filter((h) => m.booksFor({ hero: h })[0] === k) : [];
              return `<article class="journey-item" data-journey-item="${k}">${def.icon ? `<img class="journey-icon" src="/${def.icon.path}" alt="">` : ''}<div class="journey-item-text"><strong>${html(def.name)}</strong><b>${n(m.magicItemCount(k))} / ${n(def.max)} held</b><small>${html(def.description)}</small></div>${targets.length ? `<div class="journey-item-actions">${targets.map((h) => button(`book-of-heroes:${h}`, `Finish ${html(HERO_SOURCE[h])}`, 'game-btn green', `aria-description="Use one ${html(def.name)} to finish this hero upgrade"`)).join('')}</div>` : book ? '<small class="journey-hint">Use it while an eligible hero upgrades.</small>' : ''}</article>`;
            })
            .join('')
        : '<p>No magic items currently held. Claim rewards along the track or open the inventory.</p>'
    }</section>`;
  }
  private journeyRewardIcon(reward: JourneyReward) {
    switch (reward.type) {
      case 'elixir':
      case 'dark':
        return resource(reward.type);
      case 'ore':
        return gearImage(reward.ore);
      case 'item':
        return icon('Sparkles', 18);
      case 'equipment':
        return icon('Anvil', 18);
      case 'quest':
        return icon('Swords', 18);
      case 'skin':
        return icon('Crown', 18);
    }
  }
  /** Hero's Journey: reachable milestones, exact claim previews and an active quest. */
  private journey() {
    const m = this.model,
      view = journeyView(m);
    if (!view.open)
      return `<div class="modal-body journey-body journey-gate" data-journey-gate="${view.gate}"><section class="journey-locked"><h2>${icon('LockKeyhole', 23)} Hero’s Journey locked</h2><p>Hero’s Journey opens at Town Hall ${JOURNEY_TOWN_HALL} with a completed Hero Hall. Your Town Hall: ${m.townhallLevel}.</p>${view.gate === 'townhall' ? button('progression', 'Town Hall progression', 'game-btn blue') : view.gate === 'building' && view.building ? `<p>Hero Hall under construction · <b data-upgrade="${view.building.id}">${time(((view.building.upgradeEnd ?? m.clock) - m.clock) / 1000)}</b> left.</p>${button(`select-building:${view.building.id}`, 'Locate Hero Hall', 'game-btn blue')}` : `<p>Build and finish the Hero Hall first.</p>${button('shop', 'Open the shop', 'game-btn green')}`}</section></div>`;
    const options = `<option value="-1" ${this.journeyJump === -1 ? 'selected' : ''}>Overview</option>${view.rows.map((r) => `<option value="${r.index}" ${this.journeyJump === r.index ? 'selected' : ''}>Level ${r.tier.level} · ${html(r.title)}</option>`).join('')}`;
    const pending = view.claimable.length,
      remaining = view.rows.length - view.claimed,
      next = view.next >= 0 ? JOURNEY_TIERS[view.next] : null;
    const rows = view.rows
      .map((row) => {
        const { index, tier, state, title } = row;
        const label =
          state === 'claimed'
            ? 'Claimed'
            : state === 'quest-completed'
              ? 'Quest complete'
              : state === 'quest-active'
                ? 'In progress'
                : state === 'quest-ended'
                  ? 'Quest ended'
                  : state === 'quest-blocked'
                    ? 'Finish the active quest first'
                    : state === 'locked'
                      ? `${n(tier.level - view.points)} more hero levels`
                      : '';
        const preview = row.preview
          ? `<small data-journey-preview="${index}">${html(row.preview.note)}</small>`
          : '';
        return `<li class="journey-tier ${row.taken ? 'taken' : row.reached ? 'reached' : ''}" id="journey-tier-${index}" data-journey-tier-state="${state}" tabindex="-1"><b class="journey-level">${n(tier.level)}</b><div class="journey-reward-body"><span class="journey-reward">${this.journeyRewardIcon(tier.reward)}<span>${html(title)}</span></span>${preview}</div><div class="journey-tier-action">${state === 'claimable' ? button(`journey-claim:${index}`, tier.reward.type === 'quest' ? 'Start' : 'Claim', 'game-btn green', `aria-label="${tier.reward.type === 'quest' ? 'Start' : 'Claim'} level ${tier.level}: ${html(title)}"`) : `<span class="journey-state ${state === 'locked' ? 'locked' : ''}">${row.taken ? icon(state === 'quest-active' ? 'Clock3' : 'Check', 15) : ''}${html(label)}</span>`}</div></li>`;
      })
      .join('');
    return `<div class="journey-toolbar"><header class="journey-progress"><div><b>${n(view.points)}</b><small>Hero levels / ${n(view.last)}</small></div><div class="journey-progress-detail"><div class="journey-bar" role="progressbar" aria-label="Total Hero Journey levels" aria-valuemin="0" aria-valuemax="${view.last}" aria-valuenow="${Math.min(view.last, view.points)}"><i style="transform:${fillScale((view.points / view.last) * 100)}"></i></div><small>${next ? `Next milestone: ${n(next.level)} · ${n(next.level - view.points)} more levels` : remaining ? 'All milestones reached' : 'All milestones claimed or started'} · ${n(pending)} ready</small></div></header><div class="journey-toolbar-actions">${button('journey-ready', `Ready (${n(pending)})`, 'game-btn green', pending ? '' : 'disabled')}${button('journey-next', 'Next milestone', 'game-btn stone', next ? '' : 'disabled')}<div class="journey-jump"><select id="journey-jump" aria-label="Jump to reward tier">${options}</select>${button('journey-jump', 'View', 'game-btn stone', 'aria-label="View selected reward tier"')}</div></div></div><div class="modal-body journey-body"><section class="journey-overview"><div class="journey-section-heading"><h2 id="journey-overview-heading" tabindex="-1">Journey overview</h2>${button('heroes', 'Open Hero Hall', 'game-btn stone')}</div><p>${n(view.reached)} / ${view.rows.length} milestones reached · ${n(view.claimed)} claimed or started · ${n(pending)} available now.</p><p>Progress is the sum of your permanent hero levels; temporary boosts do not add levels here.</p><div class="journey-heroes">${view.heroes.map((h) => `<div><img src="${heroPortrait(h.kind)}" alt=""><span>${html(HERO_SOURCE[h.kind])}<b>${h.level ? `Level ${h.level}` : 'Not recruited'}</b></span></div>`).join('')}</div></section>${view.active ? this.journeyQuestCard(view.active) : '<section class="journey-quest journey-quest-idle"><h3>No active Hero Quest</h3><p>Start a reached Quest milestone to earn stars with its required hero or equipment. Only one quest can run at a time.</p></section>'}${this.journeyInventory()}<h2 class="journey-track-heading">Reward track</h2><ol class="journey-track" aria-label="Hero’s Journey milestones">${rows}</ol><p class="journey-note">Ladder matches stand in for multiplayer stars. Unclaimed rewards remain available; an expired quest is not resumable in this village.</p></div>`;
  }
  private patchJourney() {
    const m = this.model,
      quest = m.journey.quest;
    if (quest)
      setText(
        this.modalEl.querySelector('[data-journey-quest]'),
        this.journeyTimeLeft(quest.ends - m.clock),
      );
    const notes = Array.from(this.modalEl.querySelectorAll<HTMLElement>('[data-journey-preview]'));
    if (!notes.length) return;
    const snapshot = journeySnapshot(m);
    for (const note of notes) {
      const index = Number(note.dataset.journeyPreview);
      if (JOURNEY_TIERS[index]) setText(note, journeyRewardPreview(m, index, snapshot).note);
    }
  }
  // ----------------------------------------------------------------- battle
  private battleHUD() {
    const replay = this.replayView();
    if (replay) return this.replayHUD(replay);
    const m = this.model,
      b = m.battle!,
      v = b.practice
        ? {
            name: m.replay?.recordId === null && !m.goblinRaid ? 'Shared village' : 'Your village',
            gold: 0,
            elixir: 0,
          }
        : { ...campaignStage(b.index, b.catalog), ...b.availableLoot };
    const scout =
      !b.started && !b.finished && !m.replay
        ? battleScoutView(m, this.scene.scoutingArtNotice())
        : null;
    const live = battleLiveView(m);
    const lootKeys = campaignResourceKeys(v);
    if (b.nativeSplitRecall && typeof Image !== 'undefined')
      for (const asset of Object.values(RECALL_CARD_ART)) {
        if (this.recallCardImages.has(asset)) continue;
        const image = new Image();
        this.recallCardImages.set(asset, image);
        image.onerror = () => this.recallCardImages.delete(asset);
        image.decoding = 'async';
        image.src = asset;
      }
    const lootLeft = (k: CampaignResource) =>
      Math.max(0, campaignAmount(v, k) - (b.lootTaken?.[k] ?? 0));
    const limitedStorage =
      !b.practice &&
      !m.replay &&
      lootKeys.some((k) => (b.lootRoom?.[k] ?? campaignAmount(v, k)) < campaignAmount(v, k));
    const lootBar = (k: CampaignResource) => {
      const quote = scout?.loot.find((row) => row.kind === k);
      const actual = live?.loot.find((row) => row.kind === k);
      const name = k === 'dark' ? 'Dark Elixir' : k === 'gold' ? 'Gold' : 'Elixir';
      const detail = quote
        ? `Maximum fitting loot: ${n(quote.maxFits)} ${name} of ${n(quote.available)} available`
        : actual
          ? this.liveLootDescription(actual)
          : '';
      return `<div class="loot-row ${k}" aria-label="${name} remaining"${quote ? ` data-scout-loot-fit="${quote.maxFits}"` : ''}${actual ? ` data-live-loot-taken="${actual.taken}" data-live-loot-lost="${actual.lost}"` : ''}${detail ? ` aria-description="${html(detail)}" title="${html(detail)}"` : ''}>${resource(k)}<div class="loot-track"><i data-lootbar="${k}" style="transform:${fillScale((lootLeft(k) / Math.max(1, campaignAmount(v, k))) * 100)}"></i></div><b data-loot="${k}">${n(actual?.remaining ?? lootLeft(k))}</b>${actual ? `<b class="live-loot-keep" data-live-loot-keep="${k}">${n(actual.keep)}</b>` : ''}</div>`;
    };
    const eyebrow =
      scout?.modeLabel ??
      live?.modeLabel ??
      (m.goblinRaid
        ? 'GOBLIN RAID'
        : m.replay
          ? m.replay.recordId === null
            ? 'SHARED REPLAY'
            : 'ATTACK REPLAY'
          : b.practice
            ? 'PRACTICE ATTACK'
            : b.ladder
              ? 'LADDER MATCH'
              : 'ENEMY VILLAGE');
    const scoutNote =
      (scout ?? live)?.mode === 'provided'
        ? '<small class="scout-mode-note">Your army stays home</small>'
        : '';
    const warning = live
      ? `<small class="loot-capacity-note" data-live-overflow ${limitedStorage || live.lost ? '' : 'hidden'}>${live.lost ? 'Excess loot lost · keep shown' : 'Storage limited · keep capped'}</small>`
      : limitedStorage
        ? `<small class="loot-capacity-note">${scout ? 'Storage limited · excess loot lost.' : 'Loot beyond your storage capacity will be lost.'}</small>`
        : '';
    const lootHeading = live
      ? '<div class="live-loot-head"><span>Loot remaining</span><span>Keep now</span></div>'
      : '<small>AVAILABLE LOOT</small>';
    const header = `<div class="battle-enemy"><span class="eyebrow">${eyebrow}</span><h2>${html(v.name)}</h2>${m.goblinRaid ? '<small class="practice-note">Watch your defenses fight back.<br>No resources or troops are spent.</small>' : m.replay ? '<small class="practice-note">Recorded attack · Watch &amp; learn</small>' : b.practice ? '<small class="practice-note">Your village and army are safe.<br>No loot or trophies at stake.</small>' : b.ladder ? `<small class="ladder-stake">${icon('Trophy', 15)} ${n(b.ladder.opponent)} · Win <b>+${b.ladder.win}</b> · Defeat <b>−${b.ladder.loss}</b></small><small class="practice-note">No loot at stake.</small>${live?.ladderDelta !== undefined ? `<small data-live-ladder>If ended now: ${this.signedTrophies(live.ladderDelta)} trophies</small>` : ''}` : `${lootHeading}<div class="loot-bars">${lootKeys.map(lootBar).join('')}</div>${warning}${scoutNote}`}</div>
 <div class="battle-clock ${b.started ? '' : 'prep'}"${scout ? ` aria-description="${html(scout.clockNote)}" title="${html(scout.clockNote)}"` : ''}><span>${battleClockLabel(b)}</span><b id="battle-timer">${battleClockValue(b)}</b>${scout ? `<small data-scout-clock-note>${scout.artNotice && scout.timed ? 'Paused · art pending' : 'Scouting · 1×'}</small>` : live ? `<small data-live-clock-note>${this.liveClockNote(live)}</small>` : ''}</div>
 <div class="destruction"><span>Total destruction</span><div id="battle-stars" class="battle-stars" role="img" aria-label="${starCountLabel(b.stars)}" data-stars="${b.stars}">${'★'.repeat(b.stars)}<span>${'★'.repeat(3 - b.stars)}</span></div><b id="destruction-value">${b.destruction}%</b><div class="destruction-bar" role="progressbar" aria-label="Village destruction" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${b.destruction}"><i id="destruction-fill" style="transform:${fillScale(b.destruction)}"></i><span class="notch half" style="left:50%"></span><span class="notch full" style="left:100%"></span></div><small>★ 50% <i>·</i> ★ Town Hall <i>·</i> ★ 100%</small></div>
 ${m.practiceGuide && !m.replay ? this.practiceGuideBanner(scout?.artNotice) : scout ? this.scoutingBanner(scout) : ''}`;
    const clockedHeader = scout
      ? `<div class="scouting-hud-top" data-scout-mode="${scout.mode}" data-scout-art="${scout.artNotice ? 'waiting' : 'ready'}">${header}</div>`
      : live
        ? `<div class="battle-live-top" data-live-mode="${live.mode}">${header}</div>`
        : header;
    return `${clockedHeader}
  ${
    m.replay
      ? ''
      : `<div class="battle-bottom"><button id="battle-exit" class="game-btn ${scout ? 'stone' : 'red'} end-battle" data-action="${b.started ? 'surrender' : 'home'}"${scout ? ` aria-description="${html(scout.exitNote)}"` : live ? ' aria-description="Review the current attack before ending it"' : ''}>${icon(scout ? 'House' : 'Flag', 23)} ${b.started ? 'Surrender' : 'Return home'}</button>${button('battle-speed', `${icon('FastForward', 20)} ${scout ? `<span class="scout-speed-content"><b>${m.battleSpeed}×</b><small>Battle</small></span>` : `<b>${m.battleSpeed}×</b>`}`, `game-btn ${m.battleSpeed > 1 ? 'green' : 'stone'} battle-speed`, `aria-label="Battle speed ${m.battleSpeed}×, tap to change"${scout ? ` aria-description="${html(scout.speedNote)}" title="${html(scout.speedNote)}"` : live ? ' aria-description="Change combat speed between 1×, 2× and 4×"' : ''}`)}<div class="deploy-tray"><div class="deploy-label" role="status">${this.deployHint()}</div><div class="army-tray" role="group" aria-label="Deployment army">${this.battleHeroCards()}${TROOP_ORDER.filter(
          (k) => b.carriedArmy[k] > 0,
        )
          .map((k) =>
            this.troopCard(
              k,
              b.remaining[k],
              `troop:${k}`,
              m.troopSelected &&
                !m.activeHero &&
                !m.activeHeroKind &&
                !m.activeSpell &&
                m.activeTroop === k,
            ),
          )
          .join('')}${SPLIT_HOG_KINDS.filter((kind) => b.recalledSplits?.[kind] !== undefined)
          .map((kind) =>
            this.troopCard(
              kind,
              m.troopRemaining(kind),
              `troop:${kind}`,
              m.troopSelected &&
                !m.activeHero &&
                !m.activeHeroKind &&
                !m.activeSpell &&
                m.activeTroop === kind,
            ),
          )
          .join('')}${
          SPELL_ORDER.some((k) => b.carried[k])
            ? `<span class="tray-divider"></span>${SPELL_ORDER.filter((k) => b.carried[k])
                .map((k) => this.spellCard(k, b.spells[k], `spell:${k}`, m.activeSpell === k))
                .join('')}`
            : ''
        }</div></div><div class="battle-tip">${icon('MousePointer2', 19)}<span>Troops <b>1–7, Q, E, Z</b> · Spells <b>8, 9, 0</b> · Heroes <b>H</b><br>Drag the base to move the camera</span></div></div>`
  }`;
  }

  private liveClockNote(view: NonNullable<ReturnType<typeof battleLiveView>>) {
    return this.scene.scoutingArtNotice()
      ? 'Paused · art pending'
      : view.timed
        ? `Combat · ${this.model.battleSpeed}×`
        : `Elapsed ${clock(view.elapsed)}`;
  }
  private signedTrophies(value: number) {
    return value > 0 ? `+${n(value)}` : value < 0 ? `−${n(-value)}` : '0';
  }
  private liveLootDescription(row: NonNullable<ReturnType<typeof battleLiveView>>['loot'][number]) {
    const name = row.kind === 'dark' ? 'Dark Elixir' : row.kind === 'gold' ? 'Gold' : 'Elixir';
    return `${name}: ${n(row.remaining)} remaining, ${n(row.taken)} removed, ${n(row.keep)} can be kept if ended now${row.lost ? `, ${n(row.lost)} lost to storage limits` : ''}`;
  }
  private patchLiveBattle(live: LiveBattleRefs | null) {
    if (!live) return;
    const m = this.model;
    const b = m.battle;
    if (!b) return;
    const sig = `${b.elapsed}|${b.prep}|${b.started ? 1 : 0}|${b.finished ? 1 : 0}|${b.destruction}|${b.stars}|${b.units.length}|${m.revision}|${m.activeTroop ?? ''}|${m.activeSpell ?? ''}|${m.activeHero ?? ''}|${m.replay ? `${m.replay.time}:${m.replay.paused ? 1 : 0}:${m.replay.speed}` : ''}`;
    if (
      this.lastLiveBattleRefs === live &&
      this.lastLiveBattleRef === b &&
      this.lastLiveBattleSig === sig
    )
      return;
    this.lastLiveBattleRefs = live;
    this.lastLiveBattleRef = b;
    this.lastLiveBattleSig = sig;
    const view = battleLiveView(m);
    if (!view) return;
    const clockNote = this.liveClockNote(view);
    if (live.lastClockNote !== clockNote) {
      live.lastClockNote = clockNote;
      setText(live.clockNote, clockNote);
    }
    if (view.ladderDelta !== undefined && live.lastLadderDelta !== view.ladderDelta) {
      live.lastLadderDelta = view.ladderDelta;
      setText(live.ladder, `If ended now: ${this.signedTrophies(view.ladderDelta)} trophies`);
    }
    for (let i = 0; i < view.loot.length; i++) {
      const row = view.loot[i];
      const ref = live.lootRows.get(row.kind);
      if (!ref) continue;
      if (
        ref.lastRemaining === row.remaining &&
        ref.lastKeep === row.keep &&
        ref.lastTaken === row.taken &&
        ref.lastLost === row.lost
      )
        continue;
      ref.lastRemaining = row.remaining;
      ref.lastKeep = row.keep;
      ref.lastTaken = row.taken;
      ref.lastLost = row.lost;
      setText(ref.remaining, n(row.remaining));
      setText(ref.keep, n(row.keep));
      const taken = String(row.taken);
      if (ref.el.dataset.liveLootTaken !== taken) ref.el.dataset.liveLootTaken = taken;
      const lost = String(row.lost);
      if (ref.el.dataset.liveLootLost !== lost) ref.el.dataset.liveLootLost = lost;
      const description = this.liveLootDescription(row);
      if (ref.el.getAttribute('aria-description') !== description)
        ref.el.setAttribute('aria-description', description);
      if (ref.el.getAttribute('title') !== description) ref.el.setAttribute('title', description);
    }
    const note = live.overflow;
    if (note) {
      const b = this.model.battle!;
      let limited = false;
      for (let i = 0; i < view.loot.length; i++) {
        const r = view.loot[i];
        if ((b.lootRoom?.[r.kind] ?? r.total) < r.total) {
          limited = true;
          break;
        }
      }
      const hide = !limited && !view.lost;
      if (live.lastOverflowHide !== hide) {
        live.lastOverflowHide = hide;
        if (note.hidden !== hide) note.hidden = hide;
      }
      if (live.lastOverflowLost !== view.lost) {
        live.lastOverflowLost = view.lost;
        setText(note, view.lost ? 'Excess loot lost · keep shown' : 'Storage limited · keep capped');
      }
    }
  }
  // ----------------------------------------------------------------- drawer
  private replayView() {
    if (!this.model.replay) return null;
    const art: ReplayArtState = this.scene.replayNeedsConnection()
      ? 'offline'
      : this.scene.scoutingArtNotice() ? 'loading' : 'ready';
    const range = this.hudEl.querySelector<HTMLInputElement>('#replay-progress');
    return replayTransportView(this.model, art,
      this.replayScrubPointer !== null && range ? Number(range.value) : undefined);
  }
  private replayTimeText(v: NonNullable<ReturnType<typeof replayTransportView>>) {
    return `${v.seeking && !v.scrubbing ? `${clock(v.time)} → ` : ''}${clock(v.position)} / ${clock(v.duration)}`;
  }
  private replayRangeText(v: NonNullable<ReturnType<typeof replayTransportView>>) {
    return `${clock(v.position)} of ${clock(v.duration)}${v.seeking && !v.scrubbing ? `; reconstructing from ${clock(v.time)}` : ''}`;
  }
  private replayClockNote(v: NonNullable<ReturnType<typeof replayTransportView>>) {
    return v.art !== 'ready' ? 'Paused · art pending' : v.seeking ? 'Reconstructing' : `Playback · ${v.speed}×`;
  }
  private replayLootDescription(row: NonNullable<ReturnType<typeof replayTransportView>>['loot'][number]) {
    const name = GEM_TEXTS[row.kind];
    return `${name}: ${n(row.remaining)} remaining, ${n(row.received)} recorded credit, ${n(row.lost)} lost to recorded storage limits`;
  }
  private replayLossText(v: NonNullable<ReturnType<typeof replayTransportView>>) {
    return `Lost: ${v.loot.filter(row=>row.lost).map(row=>`${n(row.lost)} ${GEM_TEXTS[row.kind]}`).join(' · ')}`;
  }
  private replayLadderText(v: NonNullable<ReturnType<typeof replayTransportView>>) {
    if (!v.ladder) return '';
    return v.ladder.recordedChange !== undefined
      ? `Recorded trophy change: ${this.signedTrophies(v.ladder.recordedChange)}`
      : `Score stake: ${this.signedTrophies(v.ladder.scoreStake)} · no home change`;
  }
  private replayHUD(v: NonNullable<ReturnType<typeof replayTransportView>>) {
    const b = this.model.battle!;
    const rewards = v.loot.length
      ? `<div class="replay-loot-head"><span>Left</span><span>Recorded credit</span></div><div class="replay-loot-rows">${v.loot.map(row=>`<div class="replay-loot-row" data-replay-loot="${row.kind}" role="group" aria-label="${GEM_TEXTS[row.kind]} recorded loot" aria-description="${html(this.replayLootDescription(row))}" title="${html(this.replayLootDescription(row))}">${resource(row.kind)}<b data-replay-remaining>${n(row.remaining)}</b><b data-replay-received>${n(row.received)}</b></div>`).join('')}</div><small class="replay-loot-loss" data-replay-loss ${v.lost?'':'hidden'}>${v.lost?html(this.replayLossText(v)):''}</small>`
      : v.ladder
        ? `<small class="ladder-stake">Opponent ${n(v.ladder.opponent)} · +${n(v.ladder.win)} / −${n(v.ladder.loss)}</small><small data-replay-ladder>${html(this.replayLadderText(v))}</small>`
        : `<small class="practice-note">${v.opening?'Watch your defenses fight back. No resources or troops are spent.':'Practice recording · no raid loot or trophies.'}</small>`;
    return `<div class="battle-replay-top" data-replay-origin="${v.origin}" data-replay-mode="${v.mode}"><div class="battle-enemy"><span class="eyebrow">${v.originLabel}</span><h2>${html(v.name)}</h2><small class="replay-mode-label">${v.modeLabel}</small>${rewards}${v.opening ? '' : `<small class="replay-safe-note">${v.firstDeployment===null ? 'No deployments recorded.' : 'No home rewards or cost.'}</small>`}</div><div class="battle-clock ${b.started?'':'prep'}"><span>${battleClockLabel(b)}</span><b id="battle-timer">${battleClockValue(b)}</b><small data-replay-clock-note>${this.replayClockNote(v)}</small></div><div class="destruction"><span>Total destruction</span><div id="battle-stars" class="battle-stars" role="img" aria-label="${starCountLabel(b.stars)}" data-stars="${b.stars}">${'★'.repeat(b.stars)}<span>${'★'.repeat(3-b.stars)}</span></div><b id="destruction-value">${b.destruction}%</b><div class="destruction-bar" role="progressbar" aria-label="Village destruction" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${b.destruction}"><i id="destruction-fill" style="transform:${fillScale(b.destruction)}"></i><span class="notch half" style="left:50%"></span><span class="notch full" style="left:100%"></span></div><small>★ 50% <i>·</i> ★ Town Hall <i>·</i> ★ 100%</small></div></div>${this.replayControls(v)}`;
  }
  private replayButtonLabel(glyph: string, full: string, short: string) {
    return `${icon(glyph,17)}<span class="replay-control-label">${full}</span><span class="replay-control-short" aria-hidden="true">${short}</span>`;
  }
  private replayFirstReason(v: NonNullable<ReturnType<typeof replayTransportView>>) {
    return v.firstDeployment === null
      ? 'No troop, hero or spell deployment was recorded.'
      : v.duration <= 0 ? 'No seekable timeline.'
      : v.seeking ? 'Wait for the seek to finish.'
      : v.scrubbing ? 'Release the timeline first.'
      : `Jump to the first deployment at ${clock(v.firstDeployment)}.`;
  }
  private replayJumpReason(v: NonNullable<ReturnType<typeof replayTransportView>>, direction: -10 | 10) {
    return v.seeking ? 'Wait for the seek to finish.'
      : v.scrubbing ? 'Release the timeline first.'
      : !v.canSeek ? 'No seekable timeline.'
      : direction < 0 && !v.canBack ? 'At the start of the replay.'
      : direction > 0 && !v.canForward ? 'At the end of the replay.'
      : direction < 0 ? 'Jump back 10 seconds.' : 'Jump forward 10 seconds.';
  }
  private replayPlayReason(v: NonNullable<ReturnType<typeof replayTransportView>>) {
    return v.complete ? 'Replay complete; Restart to watch again.'
      : v.scrubbing ? 'Release the timeline first.'
      : v.seeking ? `${v.playbackAction} after the seek completes.`
      : v.art !== 'ready' ? `${v.playbackAction} when replay art is ready.`
      : `${v.playbackAction} replay.`;
  }
  private replayControls(v: NonNullable<ReturnType<typeof replayTransportView>>) {
    const speeds = `<div class="replay-speeds" role="group" aria-label="Playback speed">${[1,2,4].map(speed=>button(`replay-speed:${speed}`,`${speed}×`,`game-btn ${v.speed===speed?'green':'stone'}`,`aria-pressed="${v.speed===speed}" aria-description="Set playback speed to ${speed} times"`)).join('')}</div>`;
    const status = `<div class="replay-status"><strong aria-live="polite">${html(v.status)}</strong><span id="replay-time">${html(this.replayTimeText(v))}</span></div>`;
    if (v.opening)
      return `<section class="replay-controls goblin-raid-controls" data-replay-phase="${v.phase}" aria-label="Goblin raid" aria-description="Opening practice raid; return to your village at any time">${status}<div class="replay-buttons">${speeds}${button('replay-exit',`${icon('House',17)} Back to village`,`game-btn ${v.complete?'green':'stone'}`)}</div></section>`;
    const attrs = (label:string, enabled:boolean, reason:string, extra='') => `${enabled?'':'disabled '}aria-label="${html(label)}" title="${html(reason)}" aria-description="${html(reason)}" ${extra}`;
    return `<section class="replay-controls replay-transport" data-replay-phase="${v.phase}" data-replay-seeking="${v.seeking}" aria-label="Replay playback">${status}<input id="replay-progress" data-action="replay-position" type="range" aria-label="Replay position" aria-valuetext="${html(this.replayRangeText(v))}" aria-description="${v.canSeek ? 'Drag or use the keyboard to select a recorded position' : 'No elapsed timeline in this recording.'}" min="0" max="${v.duration||1}" step="any" value="${v.position}" ${v.canSeek?'':'disabled'}><div class="replay-actions"><div class="replay-shortcuts">${button('replay-jump:-10','−10s','replay-link',attrs('Back 10 seconds',v.canBack,this.replayJumpReason(v,-10)))}${button('replay-jump:10','+10s','replay-link',attrs('Forward 10 seconds',v.canForward,this.replayJumpReason(v,10)))}${button('replay-skip',this.replayButtonLabel('SkipForward','First deployment','First'),'replay-link',attrs('First deployment',v.canFirst,this.replayFirstReason(v)))}${button('replay-export',this.replayButtonLabel('Download','Export replay','Export'),'replay-link',attrs('Export replay',v.canExport,'Export a portable replay file (512 KB limit).'))}</div><div class="replay-buttons">${button('replay-pause',this.replayButtonLabel(v.playbackAction,v.playbackAction,v.playbackAction),'game-btn blue',attrs(v.playbackAction,v.canPlay,this.replayPlayReason(v),`data-replay-intent="${v.playbackAction}"`))}${button('replay-restart',this.replayButtonLabel('RotateCcw','Restart','Restart'),'game-btn stone',attrs('Restart',v.canRestart,'Restart at the current playback speed.'))}${speeds}${button('replay-exit',this.replayButtonLabel('ArrowLeft','Back to log','Back'),'game-btn stone',attrs('Back to log',true,'Return to the Battle Log without changing the village.'))}</div></div></section>`;
  }
  private patchReplayUI() {
    // A newer recording may exist while the pointer is still on the old transport.
    if (this.hudReplay !== this.model.replay) return;
    const v = this.replayView(), transport = this.hudEl.querySelector<HTMLElement>('.replay-controls');
    if (!v || !transport) return;
    if (transport.dataset.replayPhase !== v.phase) transport.dataset.replayPhase = v.phase;
    transport.dataset.replaySeeking = String(v.seeking);
    setText(transport.querySelector('.replay-status strong'),v.status);
    setText(transport.querySelector('#replay-time'),this.replayTimeText(v));
    const range = transport.querySelector<HTMLInputElement>('#replay-progress');
    if (range && !v.scrubbing && performance.now()-this.replayInputAt>300) {
      if (range.value!==String(v.position)) range.value=String(v.position);
      const description=this.replayRangeText(v);
      if (range.getAttribute('aria-valuetext')!==description)range.setAttribute('aria-valuetext',description);
    }
    const top = this.hudEl.querySelector('.battle-replay-top');
    setText(top?.querySelector('[data-replay-clock-note]'),this.replayClockNote(v));
    for(const row of v.loot){
      const el=top?.querySelector(`[data-replay-loot="${row.kind}"]`);
      setText(el?.querySelector('[data-replay-remaining]'),n(row.remaining));
      setText(el?.querySelector('[data-replay-received]'),n(row.received));
      const desc=this.replayLootDescription(row);
      if(el&&el.getAttribute('aria-description')!==desc){el.setAttribute('aria-description',desc);el.setAttribute('title',desc);}
    }
    const loss=top?.querySelector<HTMLElement>('[data-replay-loss]');
    if(loss){loss.hidden=!v.lost;setText(loss,v.lost?this.replayLossText(v):'');}
    setText(top?.querySelector('[data-replay-ladder]'),this.replayLadderText(v));
    // Preserve a pressed action's visible intent until release. Dispatch rechecks its actual gate.
    if (this.pressedActions.size || v.scrubbing) return;
    if(range)range.disabled=!v.canSeek;
    const control=(action:string,enabled:boolean,reason:string,label?:string)=>{
      const el=transport.querySelector<HTMLButtonElement>(`[data-action="${action}"]`);
      if(!el)return;
      el.disabled=!enabled;
      if(el.title!==reason)el.title=reason;
      if(el.getAttribute('aria-description')!==reason)el.setAttribute('aria-description',reason);
      if(label&&el.getAttribute('aria-label')!==label)el.setAttribute('aria-label',label);
      return el;
    };
    const play=control('replay-pause',v.canPlay,this.replayPlayReason(v),v.playbackAction);
    if(play&&play.dataset.replayIntent!==v.playbackAction){
      play.dataset.replayIntent=v.playbackAction;
      play.innerHTML=this.replayButtonLabel(v.playbackAction,v.playbackAction,v.playbackAction);
    }
    control('replay-jump:-10',v.canBack,this.replayJumpReason(v,-10));
    control('replay-jump:10',v.canForward,this.replayJumpReason(v,10));
    control('replay-skip',v.canFirst,this.replayFirstReason(v));
    control('replay-restart',v.canRestart,'Restart at the current playback speed.');
    control('replay-export',v.canExport,'Export a portable replay file (512 KB limit).');
    for(const speed of [1,2,4]){
      const el=transport.querySelector<HTMLButtonElement>(`[data-action="replay-speed:${speed}"]`);
      if(el){const selected=v.speed===speed;el.classList.toggle('green',selected);el.classList.toggle('stone',!selected);if(el.getAttribute('aria-pressed')!==String(selected))el.setAttribute('aria-pressed',String(selected));}
    }
    if(v.opening){
      const exit=transport.querySelector('[data-action="replay-exit"]');
      exit?.classList.toggle('green',v.complete);exit?.classList.toggle('stone',!v.complete);
    }
  }
  private deployHint() {
    const m = this.model,
      b = m.battle!;
    if (m.activeHeroKind) return this.nativeDeploymentHint(m.activeHeroKind);
    if (m.activeHero) return this.kingDeploymentHint();
    if (m.activeSpell === 'revive' && b.nativeReviveTargets)
      return 'Revive · Tap a knocked-out Hero card or the battlefield';
    if (m.activeSpell) return `Tap the battlefield to cast ${SPELLS[m.activeSpell].name}`;
    if (!m.troopSelected) return 'Select a troop, hero or spell';
    if (isSplitHog(m.activeTroop))
      return `${TROOPS[m.activeTroop].name} · ${m.troopRemaining(m.activeTroop) ? 'Recalled · Tap, hold or drag to redeploy' : 'All redeployed'}`;
    const siege = m.deployedSiege;
    if (siege?.kind === m.activeTroop)
      return this.siegeHasCargo(siege.id)
        ? `${TROOPS[siege.kind].name} · Release cargo destroys the machine and deploys its troops`
        : `${TROOPS[siege.kind].name} · End siege destroys this machine`;
    if (this.siegeUnavailable(m.activeTroop))
      return `${TROOPS[m.activeTroop].name} · Only one siege machine per attack`;
    if (b.remaining[m.activeTroop] <= 0)
      return b.carriedArmy[m.activeTroop] > 0
        ? `${TROOPS[m.activeTroop].name} · All deployed`
        : 'Select a troop, hero or spell';
    return `${TROOPS[m.activeTroop].name} · ${TROOPS[m.activeTroop].prefersResources ? 'Resources ×2' : TROOPS[m.activeTroop].wallBreaker ? 'Walls ×40' : TROOPS[m.activeTroop].prefersDefenses ? 'Targets defenses' : TROOPS[m.activeTroop].role.toLowerCase()} · Tap, hold or drag to deploy`;
  }
  private nativeDeploymentHint(kind: HeroKind) {
    const battle = this.model.battle,
      hero = battle?.nativeHeroes?.find((h) => h.kind === kind),
      unit = battle?.units.find((u) => u.id === hero?.unitId);
    const tome = battle && hero ? eternalTomeRemaining(battle, hero, unit) : 0;
    const vial = battle ? rageVialRemaining(battle, unit) : 0;
    const name = HERO_SOURCE[kind];
    const status =
      !battle || !hero || hero.unitId === null
        ? 'Tap outside the red boundary to deploy'
        : heroRevivalPending(battle, hero, unit)
          ? 'Reviving'
          : unit && unit.hp <= 0
            ? 'Defeated · Returns next attack'
            : tome
              ? `Eternal Tome active · ${tome}s`
              : unit && phoenixLifeFraction(unit, battle.elapsed) !== undefined
                ? `Phoenix revival · ${hero.abilityUsed ? 'Ability used' : 'Ability available'}`
                : vial
                  ? 'Rage Vial active'
                  : hero.abilityUsed
                    ? 'Ability used · Fighting'
                    : `Tap ${kind === 'king' ? 'his' : 'its'} card or press H to activate`;
    return `${name} · ${status}`;
  }
  private kingDeploymentHint() {
    const battle = this.model.battle,
      hero = battle?.hero,
      unit = battle?.units.find((u) => u.id === hero?.unitId);
    const status =
      !hero || hero.unitId === null
        ? 'Tap outside the red boundary to deploy'
        : unit && unit.hp <= 0
          ? 'Defeated · Returns next attack'
          : hero.abilityUsed
            ? 'Ability used · Fighting'
            : 'Tap his card or press H to activate';
    return `Barbarian King · ${status}`;
  }
  /** Battle cards: the native roster when present, otherwise the legacy King. */
  private battleHeroCards() {
    const m = this.model;
    if (m.battle?.nativeHeroes?.length) return this.nativeHeroCards();
    return this.heroCard();
  }
  private nativeHeroCards() {
    const m = this.model,
      battle = m.battle!;
    return battle
      .nativeHeroes!.map((hero) => this.nativeHeroCard(hero.kind, this.nativeHeroHotkey(hero.kind)))
      .join('');
  }
  private nativeHeroHotkey(kind: HeroKind) {
    return battleHeroHotkey(this.model) === kind;
  }
  private nativeHeroCard(kind: HeroKind, hotkey = false) {
    const view = battleHeroView(this.model, kind);
    return view ? this.battleHeroCardMarkup(view, hotkey, `hero-select:${kind}`) : '';
  }
  private battleHeroCardMarkup(
    view:
      | NonNullable<ReturnType<typeof battleHeroView>>
      | NonNullable<ReturnType<typeof battleLegacyHeroView>>,
    hotkey: boolean,
    action: string,
  ) {
    const health = Math.round(view.fraction * 100);
    return `<button class="troop-card hero-card${view.tome ? ' tome-active' : view.vialActive ? ' vial-active' : ''} ${view.selected ? 'selected' : ''}" data-hero-state="${view.state}" data-card-state="${view.state}" data-hero-intent="${view.intent}" data-action="${action}" aria-pressed="${view.selected}" aria-label="${html(view.name)}, ${html(view.accessibleLabel)}" aria-description="Level ${view.level} · ${html(view.reason)} · ${view.phoenix ? 'Phoenix revival' : 'Health'} ${health}%" ${hotkey ? 'aria-keyshortcuts="H"' : ''} ${view.enabled ? '' : 'disabled'}><span class="tray-identity">${html(view.short)}</span><kbd class="troop-key" ${hotkey ? '' : 'hidden'}>H</kbd><img src="${heroRosterIcon(view.kind)}" alt=""><span class="troop-level">★ ${view.level}</span><span class="hero-health" role="progressbar" aria-label="${html(view.name)} ${view.phoenix ? 'Phoenix revival remaining' : 'health'}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${health}"><i style="width:${pct(view.fraction * 100)}${view.phoenix ? ';background:#fff2bf' : ''}"></i></span><span class="troop-name">${html(view.label)}</span></button>`;
  }
  /** Keep the actual card mounted; never change a held card into a different action. */
  private patchBattleHeroCard(
    ref: HeroCardRef,
    view:
      | NonNullable<ReturnType<typeof battleHeroView>>
      | NonNullable<ReturnType<typeof battleLegacyHeroView>>,
    hotkey: boolean,
  ) {
    const card = ref.el;
    if (
      this.pressedActions.size &&
      (card.dataset.heroIntent !== view.intent || card.dataset.heroState !== view.state)
    ) {
      this.renderPending = true;
      return;
    }
    const tome = !!view.tome;
    const health = Math.round(view.fraction * 100);
    const width = pct(view.fraction * 100);
    if (
      ref.lastState === view.state &&
      ref.lastIntent === view.intent &&
      ref.lastSelected === view.selected &&
      ref.lastTome === tome &&
      ref.lastVial === view.vialActive &&
      ref.lastEnabled === view.enabled &&
      ref.lastHotkey === hotkey &&
      ref.lastLabel === view.label &&
      ref.lastLevel === view.level &&
      ref.lastHealth === health &&
      ref.lastWidth === width &&
      ref.lastPhoenix === view.phoenix &&
      ref.lastReason === view.reason &&
      ref.lastAccessible === view.accessibleLabel
    )
      return;
    const attr = (el: Element | null, key: string, value: string) => {
      if (el && el.getAttribute(key) !== value) el.setAttribute(key, value);
    };
    if (ref.lastState !== view.state) {
      card.dataset.heroState = view.state;
      card.dataset.cardState = view.state;
      ref.lastState = view.state;
    }
    if (ref.lastIntent !== view.intent) {
      card.dataset.heroIntent = view.intent;
      ref.lastIntent = view.intent;
    }
    if (ref.lastSelected !== view.selected) {
      card.classList.toggle('selected', view.selected);
      attr(card, 'aria-pressed', String(view.selected));
      ref.lastSelected = view.selected;
    }
    if (ref.lastTome !== tome) {
      card.classList.toggle('tome-active', tome);
      ref.lastTome = tome;
    }
    if (ref.lastVial !== view.vialActive) {
      card.classList.toggle('vial-active', view.vialActive);
      ref.lastVial = view.vialActive;
    }
    if (ref.lastEnabled !== view.enabled) {
      (card as HTMLButtonElement).disabled = !view.enabled;
      ref.lastEnabled = view.enabled;
    }
    if (ref.lastAccessible !== view.accessibleLabel) {
      attr(card, 'aria-label', `${view.name}, ${view.accessibleLabel}`);
      ref.lastAccessible = view.accessibleLabel;
    }
    if (
      ref.lastLevel !== view.level ||
      ref.lastReason !== view.reason ||
      ref.lastPhoenix !== view.phoenix ||
      ref.lastHealth !== health
    ) {
      attr(
        card,
        'aria-description',
        `Level ${view.level} · ${view.reason} · ${view.phoenix ? 'Phoenix revival' : 'Health'} ${health}%`,
      );
      ref.lastReason = view.reason;
    }
    if (ref.lastHotkey !== hotkey) {
      if (hotkey) attr(card, 'aria-keyshortcuts', 'H');
      else if (card.hasAttribute('aria-keyshortcuts')) card.removeAttribute('aria-keyshortcuts');
      if (ref.badge) ref.badge.hidden = !hotkey;
      ref.lastHotkey = hotkey;
    }
    if (ref.lastLabel !== view.label) {
      setText(ref.nameEl, view.label);
      ref.lastLabel = view.label;
    }
    if (ref.lastLevel !== view.level) {
      setText(ref.levelEl, `★ ${view.level}`);
      ref.lastLevel = view.level;
    }
    if (ref.lastHealth !== health) {
      attr(ref.healthEl, 'aria-valuenow', String(health));
      ref.lastHealth = health;
    }
    if (ref.lastPhoenix !== view.phoenix) {
      attr(
        ref.healthEl,
        'aria-label',
        `${view.name} ${view.phoenix ? 'Phoenix revival remaining' : 'health'}`,
      );
      if (ref.fillEl) {
        const color = view.phoenix ? '#fff2bf' : '';
        if (!!ref.fillEl.style.background !== view.phoenix) ref.fillEl.style.background = color;
      }
      ref.lastPhoenix = view.phoenix;
    }
    if (ref.lastWidth !== width) {
      if (ref.fillEl && ref.fillEl.style.width !== width) ref.fillEl.style.width = width;
      ref.lastWidth = width;
    }
  }
  /** Home village tray: the saved lineup with levels; opens the Hero Hall. */
  private rosterCards() {
    const m = this.model;
    if (!m.heroHall) return '';
    const lineup = m.heroLineup;
    if (!lineup.length) return '';
    return lineup
      .map((kind) => {
        const progress = m.heroProgress(kind);
        if (!progress) return '';
        const upgrading = !!progress.upgradeEnd;
        return `<button class="troop-card hero-card" data-action="heroes" data-card-state="${upgrading ? 'upgrading' : 'ready'}" aria-label="${HERO_SOURCE[kind]}, level ${progress.level}${upgrading ? ', upgrading' : ''}"><img src="${heroPortrait(kind)}" alt=""><span class="troop-level">★ ${progress.level}</span><span class="troop-name">${HERO_SOURCE[kind].replace('Barbarian ', '').replace('Archer ', '').replace('Grand ', '').replace('Royal ', '').replace('Minion ', '').replace('Dragon ', '')}</span></button>`;
      })
      .join('');
  }
  private heroCard() {
    if (!this.model.battle) return this.rosterCards();
    const view = battleLegacyHeroView(this.model);
    return view ? this.battleHeroCardMarkup(view, view.enabled, 'hero-select') : '';
  }
  /** Builder shortcuts open the exact Shop card and return keyboard focus to the counter. */
  private openBuilderShop(kind: BuildingKind) {
    this.panel = null;
    this.tab = kind === 'builder' ? 'All' : BUILDINGS[kind].category;
    this.showDrawer('shop');
    this.drawerLauncher = focusMark(this.hudEl.querySelector('[data-action="builders"]'));
    const selector = `[data-action="build:${kind}"]`;
    this.revealShopTile(selector);
    const control = this.drawerEl.querySelector<HTMLButtonElement>(selector);
    if (control && !control.disabled) control.focus({ preventScroll: true });
    else
      this.drawerEl.querySelector<HTMLElement>('.drawer-head h2')?.focus({ preventScroll: true });
  }
  private builderOptionText(o: BuilderOption) {
    const currency = o.resource === 'gems' ? 'Gems' : GEM_TEXTS[o.resource];
    const shortage = o.missing ? `Need ${n(o.missing)} more ${currency}.` : '';
    const state =
      o.state === 'storage'
        ? 'Storage too small'
        : o.state === 'builders'
          ? `Waiting for a builder${o.missing ? ` · Need ${n(o.missing)} ${currency}` : ''}`
          : o.state === 'resources'
            ? `Need ${n(o.missing)} ${currency}`
            : 'Ready to start';
    const description =
      o.state === 'storage'
        ? `Storage cannot hold the required ${n(o.cost)} ${currency}.`
        : o.state === 'builders'
          ? `${this.model.builders ? 'All builders are busy.' : 'No builder is available.'}${shortage ? ` ${shortage}` : ''}`
          : o.state === 'resources'
            ? `${shortage} Review the upgrade to see available payment options.`
            : `A builder and the required ${currency} are available.`;
    return { currency, state, description };
  }
  private builderJobProgress(j: BuilderJob) {
    const m = this.model;
    const item = j.hero ? m.heroProgress(j.hero) : m.state.buildings.find((b) => b.id === j.id);
    if (!item?.upgradeEnd || item.upgradeStart === undefined) return null;
    return Math.round(
      Math.max(
        0,
        Math.min(
          100,
          ((m.clock - item.upgradeStart) / Math.max(1, item.upgradeEnd - item.upgradeStart)) * 100,
        ),
      ),
    );
  }
  /** Jobs and eligible work use the model's actual timers and quotes. */
  private builderMenu() {
    const m = this.model,
      menu = builderMenu(m);
    this.builderMenuKey = this.builderMenuSignature(menu);
    const free = Math.max(0, m.builders - m.busy),
      count = m.countOf('builder'),
      limit = m.maxCount('builder');
    const hutPrice = buildPrice('builder', count),
      canAdd = count < limit;
    const action = canAdd ? 'More builders' : 'Builder huts';
    const hutMissing = Math.max(0, hutPrice.cost - m.state.gems);
    const hutNote = canAdd
      ? `${hutPrice.cost ? `${n(hutPrice.cost)} Gems` : 'Free'} · ${count}/${limit} huts${hutMissing ? ` · Need ${n(hutMissing)} more` : ''}`
      : `${count}/${limit} huts owned`;
    const option = (o: BuilderOption) => {
      const d = BUILDINGS[o.kind],
        view = this.builderOptionText(o);
      const source = o.level && m.state.buildings.find((b) => b.id === o.ids[0]);
      const portrait = source
        ? hudAsset(
            source.kind,
            source.level,
            source.skeletonMode,
            source.xbowMode,
            source.infernoMode,
            source.spellMode ?? source.spellTowerWeapon,
            source.gearMode,
          )
        : hudAsset(o.kind, 1);
      const level = o.level ? `Level ${o.level} → ${o.level + 1}` : 'New construction';
      const price = `${resource(o.resource)} ${n(o.cost)} ${view.currency}`;
      const duration = o.seconds ? time(o.seconds) : 'Instant';
      return `<li>${button(`builder-option:${o.kind},${o.level}`, `<img src="${portrait}" alt=""><span class="builder-option-main"><b>${html(d.name)}${o.ids.length > 1 ? ` <i>×${o.ids.length}</i>` : ''}</b><small>${level}</small><small class="builder-option-status">${html(view.state)}</small></span><span class="builder-option-facts"><em class="${o.affordable ? '' : 'short'}">${price}</em><small>${icon('Clock3', 13)} ${duration}</small></span>`, 'builder-option', `data-builder-option data-builder-state="${o.state}" aria-label="${html(d.name)}${o.ids.length > 1 ? `, ${o.ids.length} eligible buildings` : ''}: ${level}, ${n(o.cost)} ${view.currency}, ${duration}, ${html(view.state)}" aria-description="${html(view.description)} ${o.ids.length ? 'Locate the building in your village.' : 'Open this building in the Shop.'}"`)}</li>`;
    };
    const job = (j: BuilderJob) => {
      const b = j.hero ? undefined : m.state.buildings.find((b) => b.id === j.id);
      const portrait = j.hero
        ? heroRosterIcon(j.hero)
        : b
          ? hudAsset(
              b.kind,
              b.level,
              b.skeletonMode,
              b.xbowMode,
              b.infernoMode,
              b.spellMode ?? b.spellTowerWeapon,
              b.gearMode,
            )
          : '';
      const progress = this.builderJobProgress(j);
      const label = b?.constructing ? `Construction · Level ${b.level}` : j.detail;
      return `<li>${button(j.hero ? `hero-builder-job:${j.hero}` : `select-building:${j.id}`, `<img src="${portrait}" alt=""><span class="builder-option-main"><b>${html(j.name)}</b><small>${html(label)}</small>${progress !== null ? `<progress max="100" value="${progress}" data-builder-progress aria-label="${html(j.name)} ${html(label)} progress"></progress>` : ''}</span><span class="builder-option-facts"><em ${j.hero ? `data-hero-timer="${j.hero}"` : `data-upgrade="${j.id}"`}>${time((j.end - m.clock) / 1000)}</em><small>${icon('Clock3', 13)} Time left</small></span>`, 'builder-option working', `data-builder-job="${j.hero ? `hero:${j.hero}` : `building:${j.id}`}" aria-label="${html(j.name)}, ${html(label)}, ${time((j.end - m.clock) / 1000)} left" aria-description="${j.hero ? 'Open this hero in the Hero Hall.' : 'Locate this active job in your village.'}"`)}</li>`;
    };
    const jobs = menu.jobs.length
      ? `<ul class="builder-list" data-builder-section="jobs">${menu.jobs.map(job).join('')}</ul>`
      : `<p class="builder-idle">${icon('Hammer', 16)} ${m.builders ? 'All builders are free.' : 'No builders are available.'}</p>`;
    return `<div class="modal-body builder-menu"><div class="builder-overview" data-builder-availability="${free === 0 ? 'busy' : free === m.builders ? 'free' : 'working'}"><span>${icon('Hammer', 22)}<b>${free} / ${m.builders}</b> builders free</span><small>${m.busy ? `${m.busy} ${m.busy === 1 ? 'job' : 'jobs'} in progress` : 'No active jobs'}</small></div><div class="builder-directory-entry">${button('buildings', `${icon('LayoutGrid', 18)} <span>Browse all buildings</span>`, 'game-btn blue')}${button('builder-hut', `${icon('Plus', 18)} <span>${action}<small>${hutNote}</small></span>`, 'game-btn green', `aria-label="Builder huts in the Shop" aria-description="${html(hutNote)}"`)}</div><h3>${html(BUILDER_MENU_TEXTS.inProgress)}</h3>${jobs}<h3>${html(BUILDER_MENU_TEXTS.suggested)}</h3>${menu.suggested.length ? `<ul class="builder-list" data-builder-section="suggested">${menu.suggested.map(option).join('')}</ul>` : `<p class="builder-idle">${menu.other.length ? 'No affordable building upgrades right now.' : 'No available building-level upgrades or construction.'}</p>`}<h3>${html(BUILDER_MENU_TEXTS.other)}</h3>${menu.other.length ? `<ul class="builder-list" data-builder-section="other">${menu.other.map(option).join('')}</ul>` : '<p class="builder-idle">No other building-level options.</p>'}</div>`;
  }
  private builderMenuSignature(menu: ReturnType<typeof builderMenu>) {
    const m = this.model;
    return JSON.stringify({
      builders: m.builders,
      busy: m.busy,
      huts: [
        m.countOf('builder'),
        m.maxCount('builder'),
        Math.min(m.state.gems, buildPrice('builder', m.countOf('builder')).cost),
      ],
      jobs: menu.jobs.map(({ end: _end, ...job }) => job),
      suggested: menu.suggested,
      other: menu.other,
    });
  }
  private updateBuilderMenu() {
    const content = this.modalEl.querySelector<HTMLElement>('.builder-menu');
    if (!content) return false;
    const menu = builderMenu(this.model);
    const key = this.builderMenuSignature(menu);
    if (key !== this.builderMenuKey) {
      // A quote changed or a job moved in the deadline order. Preserve focus and
      // the scroll anchor when the same row moves between recommendation groups.
      const active = document.activeElement;
      const mark = content.contains(active) ? focusMark(active) : null;
      const scroll = content.scrollTop;
      const before =
        mark && active instanceof HTMLElement
          ? active.getBoundingClientRect().top - content.getBoundingClientRect().top
          : null;
      const template = document.createElement('template');
      template.innerHTML = this.builderMenu();
      const next = template.content.firstElementChild!;
      // Keep the actual button nodes, including rows that move between the two
      // recommendation groups. A touch or keyboard target retains its identity.
      const previousButtons = new Map(
        Array.from(content.querySelectorAll<HTMLButtonElement>('button[data-action]')).map(
          (btn) => [btn.dataset.action, btn],
        ),
      );
      for (const incoming of Array.from(
        next.querySelectorAll<HTMLButtonElement>('button[data-action]'),
      )) {
        const old = previousButtons.get(incoming.dataset.action);
        if (!old) continue;
        for (const attr of Array.from(old.attributes))
          if (!incoming.hasAttribute(attr.name)) old.removeAttribute(attr.name);
        for (const attr of Array.from(incoming.attributes))
          if (old.getAttribute(attr.name) !== attr.value) old.setAttribute(attr.name, attr.value);
        if (old.innerHTML !== incoming.innerHTML) old.innerHTML = incoming.innerHTML;
        incoming.replaceWith(old);
      }
      content.replaceChildren(...Array.from(next.childNodes));
      content.scrollTop = scroll;
      restoreFocusMark(mark);
      if (mark && content.contains(document.activeElement) && before !== null) {
        const after =
          document.activeElement!.getBoundingClientRect().top - content.getBoundingClientRect().top;
        content.scrollTop += after - before;
      } else if (mark)
        this.modalEl
          .querySelector<HTMLElement>('[data-action="close"]')
          ?.focus({ preventScroll: true });
      return true;
    }
    // Only the timers, accessible countdowns, and job bars change on ordinary ticks.
    for (const j of menu.jobs) {
      const row = content.querySelector<HTMLButtonElement>(
        `[data-builder-job="${j.hero ? `hero:${j.hero}` : `building:${j.id}`}"]`,
      );
      if (!row) continue;
      const timeLeft = time((j.end - this.model.clock) / 1000);
      const name = row.querySelector('.builder-option-main > small')?.textContent ?? j.detail;
      const label = `${j.name}, ${name}, ${timeLeft} left`;
      if (row.getAttribute('aria-label') !== label) row.setAttribute('aria-label', label);
      const progress = row.querySelector<HTMLProgressElement>('[data-builder-progress]');
      const value = this.builderJobProgress(j);
      if (progress && value !== null && progress.value !== value) progress.value = value;
    }
    return false;
  }
  private focusTreasureReturn(review: TreasureReview) {
    const tile = this.drawerEl.querySelector<HTMLElement>(
      `[data-pack="${review.resource}-${review.share}"]`,
    );
    const target =
      tile?.querySelector<HTMLElement>('[data-action^="treasure-pack:"]:enabled') ||
      tile?.querySelector<HTMLElement>('h3') ||
      this.drawerEl.querySelector<HTMLElement>(`[data-action="tab:${GEM_TEXTS.treasureTab}"]`);
    if (target && target.matches('h3')) target.tabIndex = -1;
    target?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    target?.focus({ preventScroll: true });
  }
  private focusTreasureReview() {
    const target =
      this.modalEl.querySelector<HTMLElement>('[data-action="treasure-review"]:enabled') ||
      this.modalEl.querySelector<HTMLElement>('[data-action="treasure-buy"]:enabled') ||
      this.modalEl.querySelector<HTMLElement>('[data-treasure-heading]');
    target?.scrollIntoView({ block: 'nearest' });
    target?.focus({ preventScroll: true });
  }
  private treasureTitle() {
    const p = this.treasureConfirm;
    return p ? GEM_TEXTS.packHeader.replace('<resource>', GEM_TEXTS[p.resource]) : 'Treasure';
  }
  private treasureLine(view: ReturnType<typeof treasureReviewView>) {
    return view.quote.amount
      ? GEM_TEXTS.packText.replace('<count>', n(view.quote.amount)).replace('<resource>', view.name)
      : GEM_TEXTS.packLocked;
  }
  private treasureNote(view: ReturnType<typeof treasureReviewView>) {
    if (view.state === 'battle') return 'Return home to buy resources.';
    if (view.state === 'storage') {
      const why = !view.capacity
        ? `Build storage for ${view.name} first.`
        : view.stored >= view.capacity
          ? 'The storages are full or exceed their current capacity.'
          : !view.room
            ? 'Less than one whole unit of room remains.'
            : `This pack needs ${n(view.wanted)} ${view.name} of room; only ${n(view.room)} fit.`;
      return `${GEM_TEXTS.packLocked} ${why}`;
    }
    if (view.state === 'gems')
      return `${GEM_TEXTS.notEnoughGems} · Need ${n(view.missingGems)} more gems.`;
    return view.changed
      ? 'The pack amount or price has changed. Accept the updated quote before buying.'
      : 'Ready to purchase. Nothing is charged until you confirm.';
  }
  private treasureChangeText(view: ReturnType<typeof treasureReviewView>) {
    return `Previously reviewed: ${n(view.reviewed.amount)} ${view.name} for ${n(view.reviewed.gems)} gems. ${view.quote.amount ? `Current quote: ${n(view.quote.amount)} ${view.name} for ${n(view.quote.gems)} gems.` : 'The pack no longer fits.'}`;
  }
  private patchTreasure() {
    const p = this.treasureConfirm;
    if (!p) return;
    const view = treasureReviewView(this.model, p),
      body = this.modalEl.querySelector<HTMLElement>('.treasure-confirm-body');
    if (!body) return;
    body.dataset.treasureState = view.state;
    const values = {
      line: this.treasureLine(view),
      stored: n(view.stored),
      capacity: n(view.capacity),
      room: n(view.room),
      amount: n(view.quote.amount),
      after: view.quote.amount ? n(view.afterStored) : '—',
      wallet: n(view.wallet),
      'after-gems': view.quote.amount && view.afterGems >= 0 ? n(view.afterGems) : '—',
      note: this.treasureNote(view),
      change: this.treasureChangeText(view),
      price: view.quote.amount ? n(view.quote.gems) : 'Unavailable',
    };
    for (const [key, value] of Object.entries(values))
      setText(this.modalEl.querySelector(`[data-treasure-${key}]`), value);
    body.querySelector('[data-treasure-changed]')?.toggleAttribute('hidden', !view.changed);
    body.querySelector('[data-treasure-meters]')?.toggleAttribute('hidden', !view.capacity);
    body
      .querySelector('[data-treasure-after-meter]')
      ?.toggleAttribute('hidden', !view.quote.amount);
    for (const [selector, amount] of [
      ['[data-treasure-before-meter]', view.stored],
      ['[data-treasure-after-meter]', view.afterStored],
    ] as const) {
      const progress = body.querySelector<HTMLProgressElement>(selector);
      if (progress) {
        progress.max = Math.max(1, view.capacity);
        progress.value = Math.max(0, Math.min(view.capacity, amount));
        progress.setAttribute('aria-valuetext', `${n(amount)} of ${n(view.capacity)} ${view.name}`);
      }
    }
    const review = body.querySelector<HTMLElement>('[data-treasure-review-action]');
    if (review && view.canReview !== !!review.querySelector('button')) {
      const focused = review.contains(document.activeElement);
      review.innerHTML = view.canReview
        ? button('treasure-review', 'Accept updated quote', 'game-btn blue')
        : '';
      if (focused) this.focusTreasureReview();
    }
    const buy = this.modalEl.querySelector<HTMLButtonElement>('[data-action="treasure-buy"]');
    if (buy) {
      const focused = document.activeElement === buy;
      buy.disabled = !view.canBuy;
      buy.classList.toggle('green', view.canBuy);
      buy.classList.toggle('stone', !view.canBuy);
      buy.setAttribute(
        'aria-label',
        view.quote.amount
          ? `Buy ${n(view.quote.amount)} ${view.name} for ${n(view.quote.gems)} gems`
          : 'Purchase unavailable',
      );
      buy.setAttribute('aria-description', this.treasureNote(view));
      buy.querySelector('[data-treasure-gem-icon]')?.toggleAttribute('hidden', !view.quote.amount);
      if (focused && buy.disabled) this.focusTreasureReview();
    }
  }
  /** Confirm the current resource pack and explicitly accept any changed terms. */
  private treasureBody() {
    const p = this.treasureConfirm;
    if (!p)
      return `<div class="modal-body confirm-body shortfall-body treasure-confirm-body"><h2 tabindex="-1" data-treasure-heading>No Treasure pack selected</h2><p>Return to the Treasure tab to choose a pack.</p></div><footer class="modal-footer treasure-confirm-footer">${button('close', html(GEM_TEXTS.cancel), 'game-btn stone')}</footer>`;
    const view = treasureReviewView(this.model, p);
    return `<div class="modal-body confirm-body shortfall-body treasure-confirm-body" data-treasure-state="${view.state}"><section class="treasure-pack-heading"><span>${resource(p.resource)}</span><div><h2 tabindex="-1" data-treasure-heading>${html(view.pack.name)}</h2><p class="confirm-line" data-treasure-line>${html(this.treasureLine(view))}</p></div></section><section class="treasure-storage-quote"><h3>Village storage</h3><dl class="treasure-facts"><div><dt>Current ${view.name}</dt><dd data-treasure-stored>${n(view.stored)}</dd></div><div><dt>Capacity</dt><dd data-treasure-capacity>${n(view.capacity)}</dd></div><div><dt>Available room</dt><dd data-treasure-room>${n(view.room)}</dd></div><div><dt>Pack adds</dt><dd data-treasure-amount>${n(view.quote.amount)}</dd></div></dl><div class="treasure-meters" data-treasure-meters ${view.capacity ? '' : 'hidden'}><div><label>Before purchase</label><progress data-treasure-before-meter max="${Math.max(1, view.capacity)}" value="${Math.min(view.stored, view.capacity)}" aria-label="Storage before purchase"></progress></div><div><label>After purchase <b data-treasure-after>${view.quote.amount ? n(view.afterStored) : '—'}</b></label><progress data-treasure-after-meter ${view.quote.amount ? '' : 'hidden'} max="${Math.max(1, view.capacity)}" value="${Math.min(view.afterStored, view.capacity)}" aria-label="Storage after purchase"></progress></div></div></section><section class="treasure-gem-quote"><h3>Gem wallet</h3><div class="gem-balance treasure-wallet-current"><small>You have</small><b>${gem} <span data-treasure-wallet>${n(view.wallet)}</span> gems</b></div><p><small>After purchase</small><b><span data-treasure-after-gems>${view.quote.amount && view.afterGems >= 0 ? n(view.afterGems) : '—'}</span> gems</b></p></section><div class="treasure-changed" data-treasure-changed ${view.changed ? '' : 'hidden'}><b>Quote updated</b><p data-treasure-change>${html(this.treasureChangeText(view))}</p></div><p class="treasure-quote-note" data-treasure-note>${html(this.treasureNote(view))}</p><div class="treasure-review-action" data-treasure-review-action>${view.canReview ? button('treasure-review', 'Accept updated quote', 'game-btn blue') : ''}</div></div><footer class="modal-footer treasure-confirm-footer">${button('close', html(GEM_TEXTS.cancel), 'game-btn stone')}${button('treasure-buy', `<span data-treasure-gem-icon ${view.quote.amount ? '' : 'hidden'}>${gem}</span> <span data-treasure-price>${view.quote.amount ? n(view.quote.gems) : 'Unavailable'}</span>`, `game-btn ${view.canBuy ? 'green' : 'stone'}`, `${view.canBuy ? '' : 'disabled'} aria-label="${view.quote.amount ? `Buy ${n(view.quote.amount)} ${view.name} for ${n(view.quote.gems)} gems` : 'Purchase unavailable'}" aria-description="${html(this.treasureNote(view))}"`)}</footer>`;
  }
  private shortfallTitle() {
    const view = this.shortfallView();
    if (!view) return 'Resource offer';
    if (view.issue) return 'Resource offer unavailable';
    if (!view.offer.missing) return 'Resources ready';
    return GEM_TEXTS.header.replace('<resource>', view.name);
  }
  private shortfallView() {
    return this.shortfallReview ? shortfallReviewView(this.model, this.shortfallReview) : null;
  }
  private shortfallNote(view: NonNullable<ReturnType<typeof shortfallReviewView>>) {
    if (view.issue) return `${view.issue} No gems will be charged.`;
    if (view.state === 'gems')
      return `${GEM_TEXTS.notEnoughGems} · Need ${n(view.missingGems)} more ${view.missingGems === 1 ? 'gem' : 'gems'}.`;
    if (view.changed)
      return 'Your resource balance has changed. Accept the new quote before continuing.';
    if (view.state === 'funded')
      return 'You can now pay the full resource cost. No gems will be charged.';
    return 'Confirm to add the missing resources and continue the action. Nothing is charged until you confirm.';
  }
  private shortfallLine(view: NonNullable<ReturnType<typeof shortfallReviewView>>) {
    return view.offer.missing
      ? GEM_TEXTS.text
          .replace('<count>', shortfallNumber(view.offer.missing))
          .replace('<resource>', view.name)
      : `You have enough ${view.name} now.`;
  }
  private shortfallGemPrice(gems: number) {
    return `${n(gems)} ${gems === 1 ? 'gem' : 'gems'}`;
  }
  private shortfallChangeText(view: NonNullable<ReturnType<typeof shortfallReviewView>>) {
    return `Previously reviewed: ${shortfallNumber(view.reviewed.missing)} ${view.name} for ${this.shortfallGemPrice(view.reviewed.gems)}. Current quote: ${shortfallNumber(view.offer.missing)} ${view.name} for ${this.shortfallGemPrice(view.offer.gems)}.`;
  }
  private shortfallAction(view: NonNullable<ReturnType<typeof shortfallReviewView>>) {
    const label = view.issue
      ? 'Return to review'
      : view.canReview
        ? 'Accept updated quote'
        : !view.offer.missing
          ? 'Continue · no gems'
          : `Buy ${shortfallNumber(view.offer.missing)} ${view.name} for ${this.shortfallGemPrice(view.offer.gems)}`;
    const text =
      view.issue || view.canReview || !view.offer.missing
        ? html(label)
        : `${gem} ${n(view.offer.gems)}`;
    return {
      label,
      text,
      action: view.issue ? 'shortfall-return' : view.canReview ? 'shortfall-review' : 'shortfall-buy',
      disabled: view.state === 'gems',
      style: view.canReview ? 'blue' : view.canContinue ? 'green' : 'stone',
    };
  }
  private focusShortfallAction() {
    (
      this.modalEl.querySelector<HTMLElement>('[data-shortfall-primary]:enabled') ??
      this.modalEl.querySelector<HTMLElement>('.shortfall-footer [data-action="close"]')
    )?.focus({ preventScroll: true });
  }
  private patchShortfall() {
    const body = this.modalEl.querySelector<HTMLElement>('.shortfall-review-body');
    if (!body) return;
    const view = this.shortfallView();
    if (!view) {
      if (body.dataset.shortfallState !== 'unavailable') this.render();
      return;
    }
    if (body.dataset.shortfallState === 'unavailable') return;
    body.dataset.shortfallState = view.state;
    setText(this.modalEl.querySelector('#modal-title'), this.shortfallTitle());
    this.shortfallCandidate = view.canReview ? reviewShortfall(this.model) : null;
    const values = {
      line: this.shortfallLine(view),
      subject: view.subject,
      held: shortfallNumber(view.held),
      cost: shortfallNumber(view.offer.cost),
      missing: shortfallNumber(view.offer.missing),
      capacity: shortfallNumber(view.capacity),
      wallet: n(view.wallet),
      charge: n(view.offer.gems),
      after: view.afterGems < 0 || view.issue ? '—' : n(view.afterGems),
      change: this.shortfallChangeText(view),
      note: this.shortfallNote(view),
    };
    for (const [key, value] of Object.entries(values))
      setText(body.querySelector(`[data-shortfall-${key}]`), value);
    body
      .querySelector('[data-shortfall-changed]')
      ?.toggleAttribute('hidden', !view.changed || !!view.issue);
    const primary = body.querySelector<HTMLButtonElement>('[data-shortfall-primary]');
    if (primary) {
      const focused = document.activeElement === primary,
        action = this.shortfallAction(view);
      primary.dataset.action = action.action;
      primary.disabled = action.disabled;
      for (const style of ['stone', 'green', 'blue'])
        primary.classList.toggle(style, style === action.style);
      primary.setAttribute('aria-label', action.label);
      primary.setAttribute('aria-description', this.shortfallNote(view));
      if (primary.innerHTML !== action.text) primary.innerHTML = action.text;
      if (focused && primary.disabled) this.focusShortfallAction();
    }
  }
  /** A compact review of the refused action and the exact current gem purchase. */
  private shortfallBody() {
    const view = this.shortfallView();
    if (!view)
      return `<div class="shortfall-body shortfall-review-body" data-shortfall-state="unavailable"><div class="modal-body shortfall-scroll"><p>No resource offer is available. Return to your previous action.</p></div><footer class="modal-footer confirm-actions shortfall-footer">${button('close', html(GEM_TEXTS.cancel), 'game-btn stone')}</footer></div>`;
    this.shortfallCandidate = view.canReview ? reviewShortfall(this.model) : null;
    const action = this.shortfallAction(view);
    return `<div class="shortfall-body shortfall-review-body" data-shortfall-state="${view.state}"><div class="modal-body confirm-body shortfall-scroll"><section class="shortfall-heading"><span>${resource(view.request.resource)}</span><div><h2 data-shortfall-subject>${html(view.subject)}</h2><p class="confirm-line" data-shortfall-line>${html(this.shortfallLine(view))}</p></div></section><dl class="shortfall-facts"><div><dt>Total cost</dt><dd data-shortfall-cost>${shortfallNumber(view.offer.cost)}</dd></div><div><dt>Available ${html(view.name)}</dt><dd data-shortfall-held>${shortfallNumber(view.held)}</dd></div><div><dt>Storage capacity</dt><dd data-shortfall-capacity>${shortfallNumber(view.capacity)}</dd></div><div class="shortfall-needed"><dt>Missing resources</dt><dd data-shortfall-missing>${shortfallNumber(view.offer.missing)}</dd></div></dl><section class="shortfall-wallet" aria-label="Gem wallet"><h3>Gem wallet</h3><dl><div><dt>You have</dt><dd>${gem} <span data-shortfall-wallet>${n(view.wallet)}</span></dd></div><div><dt>Gem cost</dt><dd data-shortfall-charge>${n(view.offer.gems)}</dd></div><div><dt>After purchase</dt><dd data-shortfall-after>${view.afterGems < 0 || view.issue ? '—' : n(view.afterGems)}</dd></div></dl></section><section class="shortfall-changed" data-shortfall-changed ${view.changed && !view.issue ? '' : 'hidden'}><b>Quote changed</b><p data-shortfall-change>${html(this.shortfallChangeText(view))}</p></section><p class="shortfall-note" data-shortfall-note role="status">${html(this.shortfallNote(view))}</p></div><footer class="modal-footer confirm-actions shortfall-footer">${button('close', html(GEM_TEXTS.cancel), 'game-btn stone')}${button(action.action, action.text, `game-btn ${action.style}`, `data-shortfall-primary ${action.disabled ? 'disabled' : ''} aria-label="${html(action.label)}" aria-description="${html(this.shortfallNote(view))}"`)}</footer></div>`;
  }
  /** The Trader's Weekly Deals: the free one, then this week's Gem offers. */
  private treasuryReceipt?: { moved: Treasury; remaining: Treasury };
  private treasuryCollectionNote(view: ReturnType<typeof treasuryView>) {
    return view.state === 'empty'
      ? 'The Treasury is empty.'
      : view.state === 'blocked'
        ? 'None of the banked loot fits in your village storages. Make room before collecting.'
        : view.state === 'unavailable'
          ? view.gate === 'ready'
            ? 'Return to your village to collect.'
            : 'A completed Clan Castle is needed to collect.'
          : view.state === 'partial'
            ? 'Collect what fits now. The rest stays in the Treasury.'
            : 'All banked resources fit in your village storages.';
  }
  private treasuryRowState(row: ReturnType<typeof treasuryView>['rows'][number]) {
    return row.over
      ? 'Retained surplus'
      : row.full
        ? 'Treasury full'
        : row.held
          ? 'Banked'
          : 'Empty';
  }
  private treasuryBonus(view: ReturnType<typeof treasuryView>) {
    return `<section class="treasury-bonus-section"><header><h2>${icon('Star', 17)} Star Bonus</h2><small data-treasury-bonus-status>${Math.min(this.model.starBonus.stars, STAR_BONUS_STARS)}/${STAR_BONUS_STARS} stars · ${html(this.starBonusStatus())}</small></header><p class="treasury-boost" data-treasury-boost ${view.boostLeft ? '' : 'hidden'}>${icon('Zap', 14)} ${TOWN_HALL_BOOST_MULTIPLIER}× Town Hall boost · <b data-treasury-boost-time>${time(view.boostLeft)}</b> left</p>${view.gate === 'ready' ? `<p>Next payout estimate at the current league and boost. Banked loot that does not fit in the Treasury is lost; collection leftovers are retained.</p><div class="treasury-bonus-grid">${view.rows.map((row) => `<div data-treasury-bonus-resource="${row.kind}"><b>${resource(row.kind)} ${row.name}</b><small>Reward <strong data-bonus-reward>${n(row.bonus)}</strong></small><small>Fits <strong data-bonus-fit>${n(row.bonusFit)}</strong></small><small>Lost <strong data-bonus-lost>${n(row.bonusLost)}</strong></small></div>`).join('')}</div><p>Ore rewards go to the Blacksmith, not the Treasury.</p>` : '<p>Until the Clan Castle is built, the Star Bonus pays into village storages instead. Ore goes to the Blacksmith.</p>'}${button('treasury-bonus', 'View Star Bonus', 'game-btn blue')}</section>`;
  }
  private patchTreasury() {
    const m = this.model,
      body = this.modalEl.querySelector<HTMLElement>('.treasury-body');
    if (!body) return;
    const view = treasuryView(m),
      rows = view.rows.filter((row) => row.visible);
    if (
      body.dataset.treasuryGate !== view.gate ||
      body.dataset.treasuryRows !== rows.map((row) => row.kind).join(',') ||
      (view.gate !== 'ready' && body.dataset.treasuryAny !== String(view.any))
    ) {
      this.scheduleRender();
      return;
    }
    body.dataset.collectionState = view.state;
    setText(this.modalEl.querySelector('[data-treasury-townhall]'), String(view.townhall));
    setText(this.modalEl.querySelector('[data-treasury-full-count]'), String(view.full));
    setText(
      this.modalEl.querySelector('[data-treasury-full-label]'),
      view.full === 1 ? 'resource full' : 'resources full',
    );
    setText(
      this.modalEl.querySelector('[data-treasury-castle-level]'),
      String(view.castle?.level ?? 0),
    );
    for (const row of view.rows) {
      const card = body.querySelector<HTMLElement>(`[data-treasury="${row.kind}"]`);
      if (card) {
        card.classList.toggle('full', row.full);
        setText(
          card.querySelector('[data-treasury-balance]'),
          `${n(row.held)} / ${n(row.capacity)}`,
        );
        setText(card.querySelector('[data-treasury-row-status]'), this.treasuryRowState(row));
        setText(card.querySelector('[data-treasury-room]'), n(row.bankRoom));
        setText(
          card.querySelector('[data-treasury-over]'),
          row.over ? `${n(row.over)} above current Treasury capacity.` : '',
        );
        setText(
          card.querySelector('[data-storage-balance]'),
          `${n(row.storage)} / ${n(row.storageCap)}`,
        );
        setText(card.querySelector('[data-storage-room]'), n(row.storageRoom));
        setText(card.querySelector('[data-treasury-move]'), n(row.move));
        setText(card.querySelector('[data-treasury-remain]'), n(row.remain));
        const bar = card.querySelector<HTMLElement>('[data-treasury-bar]');
        if (!!bar !== !!row.capacity) this.scheduleRender();
        else if (bar) {
          bar.setAttribute('aria-valuemax', String(row.capacity));
          bar.setAttribute('aria-valuenow', String(Math.min(row.held, row.capacity)));
          bar.setAttribute('aria-valuetext', `${n(row.held)} of ${n(row.capacity)} ${row.name}`);
          const fill = bar.querySelector<HTMLElement>('i');
          if (fill)
            fill.style.width = `${row.capacity ? Math.min(100, (row.held / row.capacity) * 100) : 0}%`;
        }
      }
      setText(body.querySelector(`[data-treasury-retained="${row.kind}"]`), n(row.held));
      const bonus = body.querySelector<HTMLElement>(`[data-treasury-bonus-resource="${row.kind}"]`);
      setText(bonus?.querySelector('[data-bonus-reward]'), n(row.bonus));
      setText(bonus?.querySelector('[data-bonus-fit]'), n(row.bonusFit));
      setText(bonus?.querySelector('[data-bonus-lost]'), n(row.bonusLost));
      bonus?.classList.toggle('loss', row.bonusLost > 0);
    }
    setText(
      body.querySelector('[data-treasury-bonus-status]'),
      `${Math.min(m.starBonus.stars, STAR_BONUS_STARS)}/${STAR_BONUS_STARS} stars · ${this.starBonusStatus()}`,
    );
    body.querySelector('[data-treasury-boost]')?.toggleAttribute('hidden', !view.boostLeft);
    setText(body.querySelector('[data-treasury-boost-time]'), time(view.boostLeft));
    const note = this.treasuryCollectionNote(view);
    setText(this.modalEl.querySelector('[data-treasury-collection-note]'), note);
    const collect = this.modalEl.querySelector<HTMLButtonElement>(
      '[data-action="treasury-collect"]',
    );
    if (collect) {
      const focused = document.activeElement === collect;
      collect.disabled = !view.canCollect;
      collect.classList.toggle('green', view.canCollect);
      collect.classList.toggle('stone', !view.canCollect);
      collect.setAttribute('aria-description', note);
      if (focused && collect.disabled)
        this.modalEl
          .querySelector<HTMLElement>('[data-treasury-summary-heading]')
          ?.focus({ preventScroll: true });
    }
  }
  /** The Clan Castle's bank, exact storage transfer and next deposit preview. */
  private treasury() {
    const m = this.model,
      view = treasuryView(m),
      rows = view.rows.filter((row) => row.visible),
      receipt = this.treasuryReceipt;
    const actions = `<footer class="modal-footer treasury-footer"><p data-treasury-collection-note>${html(this.treasuryCollectionNote(view))}</p>${button('treasury-collect', `${icon('Download', 16)} Collect`, `game-btn ${view.canCollect ? 'green' : 'stone'}`, `${view.canCollect ? '' : 'disabled'} aria-description="${html(this.treasuryCollectionNote(view))}" aria-label="Collect all resources that fit in village storages"`)}</footer>`;
    const bodyAttributes = `data-treasury-gate="${view.gate}" data-treasury-rows="${rows.map((r) => r.kind).join(',')}" data-treasury-any="${view.any}" data-collection-state="${view.state}"`;
    if (view.gate !== 'ready') {
      const building = view.building;
      return `<div class="modal-body treasury-body" ${bodyAttributes}><section class="treasury-gate"><span class="helper-glyph">${icon('Landmark', 30)}</span><h2 tabindex="-1" data-treasury-summary-heading>${view.gate === 'constructing' ? 'Clan Castle under construction' : 'Treasury unavailable'}</h2><p>${view.gate === 'constructing' ? `Finish the Clan Castle to access the Treasury.${building?.upgradeEnd ? ` Time left: <b data-upgrade="${building.id}">${time((building.upgradeEnd - m.clock) / 1000)}</b>.` : ''}` : view.gate === 'locked' ? `The Clan Castle becomes available at Town Hall ${view.unlock}. Your Town Hall is level <span data-treasury-townhall>${m.townhallLevel}</span>.` : 'Build the Clan Castle to bank and collect bonus loot.'}</p>${view.gate === 'constructing' && building ? button(`select-building:${building.id}`, 'Locate Clan Castle', 'game-btn blue') : view.gate === 'locked' ? button('progression', 'Town Hall progression', 'game-btn blue') : button('shop:Army', 'Open Shop', 'game-btn blue')}${view.any ? `<div class="treasury-retained"><b>Previously banked resources remain saved until the castle is available.</b>${view.rows.map((row) => `<span>${resource(row.kind)} ${row.name}: <b data-treasury-retained="${row.kind}">${n(row.held)}</b></span>`).join('')}</div>` : ''}</section>${this.treasuryBonus(view)}</div>${actions}`;
    }
    const cards = rows
      .map(
        (row) =>
          `<section class="treasury-row${row.full ? ' full' : ''}" data-treasury="${row.kind}"><header>${resource(row.kind)}<b>${row.name}</b><small data-treasury-row-status>${this.treasuryRowState(row)}</small></header><div class="treasury-bank"><div><small>Treasury balance</small><b data-treasury-balance>${n(row.held)} / ${n(row.capacity)}</b></div>${row.capacity ? `<span class="journey-bar" role="progressbar" data-treasury-bar aria-label="${row.name} in the Treasury" aria-valuemin="0" aria-valuemax="${row.capacity}" aria-valuenow="${Math.min(row.held, row.capacity)}" aria-valuetext="${n(row.held)} of ${n(row.capacity)} ${row.name}"><i style="width:${Math.min(100, (row.held / row.capacity) * 100)}%"></i></span>` : ''}<small>Treasury room: <b data-treasury-room>${n(row.bankRoom)}</b></small><small class="treasury-over" data-treasury-over>${row.over ? `${n(row.over)} above current Treasury capacity.` : ''}</small></div><div class="treasury-storage"><span>Village storage <b data-storage-balance>${n(row.storage)} / ${n(row.storageCap)}</b></span><span>Room <b data-storage-room>${n(row.storageRoom)}</b></span></div><div class="treasury-transfer"><div><small>Collect now</small><b data-treasury-move>${n(row.move)}</b></div><div><small>Stays banked</small><b data-treasury-remain>${n(row.remain)}</b></div></div></section>`,
      )
      .join('');
    const result = receipt
      ? `<section class="treasury-receipt"><h2 id="treasury-receipt-heading" tabindex="-1">Last collection</h2><p>Actual amounts transferred and left at collection.</p><div>${TREASURY_RESOURCES.filter(
          (k) => receipt.moved[k] || receipt.remaining[k],
        )
          .map(
            (k) =>
              `<p>${resource(k)} <b>${TREASURY_NAMES[k]}</b> · <strong data-receipt-moved="${k}">${n(receipt.moved[k])}</strong> collected · <strong data-receipt-remained="${k}">${n(receipt.remaining[k])}</strong> left</p>`,
          )
          .join('')}</div></section>`
      : '';
    return `<section class="treasury-summary"><div><b tabindex="-1" data-treasury-summary-heading>Town Hall <span data-treasury-townhall>${view.townhall}</span> Treasury</b><small>Clan Castle level <span data-treasury-castle-level>${view.castle!.level}</span>${view.castle!.upgradeEnd ? ` · Upgrading · <span data-upgrade="${view.castle!.id}">${time((view.castle!.upgradeEnd - m.clock) / 1000)}</span> left` : ''}</small></div><span><b data-treasury-full-count>${view.full}</b> <span data-treasury-full-label>${view.full === 1 ? 'resource full' : 'resources full'}</span></span></section><div class="modal-body treasury-body" ${bodyAttributes}>${result}${cards}${view.townhall < TREASURY_DARK_TOWN_HALL && !view.rows.find((r) => r.kind === 'dark')!.visible ? `<p class="treasury-note">Dark Elixir Treasury capacity unlocks at Town Hall ${TREASURY_DARK_TOWN_HALL}.</p>` : ''}<p class="treasury-note">Treasury capacity follows your Town Hall. Collect transfers all resources that fit into village storages at once.</p>${button('treasury-storage', 'View village storages', 'game-btn stone')}${this.treasuryBonus(view)}</div>${actions}`;
  }
  private focusTraderDeal(id: string) {
    const card = this.modalEl.querySelector<HTMLElement>(`[data-deal="${id}"]`);
    const target =
      card?.querySelector<HTMLElement>(`[data-action="trader-buy:${id}"]:enabled`) ||
      card?.querySelector<HTMLElement>('h3') ||
      this.modalEl.querySelector<HTMLElement>('[data-deal] h3');
    target?.scrollIntoView({ block: 'nearest' });
    target?.focus({ preventScroll: true });
  }
  private traderGateText() {
    const th = this.model.townhallLevel;
    return th < TRADER_TOWN_HALL
      ? `Trader arrives at Town Hall Level ${TRADER_TOWN_HALL}. Gem deals unlock at ${TRADER_GEM_TOWN_HALL}.`
      : th < TRADER_GEM_TOWN_HALL
        ? `Gem Offers unlock at Town Hall Level ${TRADER_GEM_TOWN_HALL}.`
        : '';
  }
  private traderStatus(view: ReturnType<typeof traderDealView>) {
    return view.state === 'ready'
      ? view.deal.gems
        ? 'Available'
        : 'Free claim'
      : view.state === 'sold'
        ? 'Out of stock'
        : view.state === 'storage'
          ? 'Storage Full'
          : view.state === 'gems'
            ? 'Need gems'
            : 'Locked';
  }
  private traderNote(view: ReturnType<typeof traderDealView>) {
    const d = view.deal;
    switch (view.state) {
      case 'ready':
        return `${d.gems ? 'After purchase' : 'After claim'}: ${n(view.afterHeld)} / ${n(view.capacity)} held${d.gems ? ` · ${n(view.afterGems)} gems remaining` : ' · no gems spent'}.`;
      case 'sold':
        return 'Out of stock · This offer restocks with the next weekly rotation.';
      case 'storage':
        return `Storage Full · This bundle needs room for all ${n(d.amount)}. Only ${n(view.room)} fit; make room for ${n(view.missingRoom)} more.`;
      case 'gems':
        return `Not enough gems · Need ${n(view.missingGems)} more gems to buy this bundle.`;
      default:
        return view.issue ?? '';
    }
  }
  private traderManageButton(view: ReturnType<typeof traderDealView>, week: number) {
    return view.state === 'storage'
      ? button(
          `trader-manage:${view.deal.id}`,
          view.item ? 'Manage items' : 'Check ore storage',
          'game-btn blue',
          `data-deal-week="${week}" aria-label="${view.item ? 'Manage' : 'Check storage for'} ${html(view.name)}"`,
        )
      : '';
  }
  private patchTrader() {
    const m = this.model,
      body = this.modalEl.querySelector<HTMLElement>('.weekly-deals-body');
    if (!body) return;
    const summary = weeklyDealsView(m);
    // A rotation changes the cards, not just their countdown. Rebuild after a pending press,
    // while the purchase command itself rejects a button from the older week.
    if (
      Number(body.dataset.traderWeek) !== summary.week ||
      !!body.querySelector('.weekly-gate') !== !!this.traderGateText()
    ) {
      this.scheduleRender();
      return;
    }
    setText(
      this.modalEl.querySelector('[data-panel="trader"] .modal-header p'),
      `New deals in ${weeklyCountdown(m.clock)}!`,
    );
    setText(this.modalEl.querySelector('[data-trader-gems]'), n(summary.gems));
    setText(
      this.modalEl.querySelector('[data-trader-stock]'),
      `${summary.left} / ${summary.total}`,
    );
    setText(this.modalEl.querySelector('[data-trader-ready]'), String(summary.ready));
    setText(body.querySelector('[data-trader-gate-note]'), this.traderGateText());
    setText(body.querySelector('[data-trader-th]'), String(m.townhallLevel));
    for (const view of summary.deals) {
      const card = body.querySelector<HTMLElement>(`[data-deal="${view.deal.id}"]`);
      if (!card) continue;
      card.dataset.dealState = view.state;
      setText(card.querySelector('[data-deal-stock]'), `${view.left}/${view.deal.quantity} left`);
      setText(card.querySelector('[data-deal-status]'), this.traderStatus(view));
      setText(card.querySelector('[data-deal-held]'), n(view.held));
      setText(card.querySelector('[data-deal-capacity]'), n(view.capacity));
      setText(card.querySelector('[data-deal-room]'), n(view.room));
      setText(card.querySelector('[data-deal-note]'), this.traderNote(view));
      const progress = card.querySelector<HTMLProgressElement>('[data-deal-progress]');
      if (progress) progress.value = view.left;
      const buy = card.querySelector<HTMLButtonElement>('[data-action^="trader-buy:"]');
      if (buy) {
        const focused = document.activeElement === buy;
        buy.disabled = view.state !== 'ready';
        buy.classList.toggle('green', !buy.disabled);
        buy.classList.toggle('stone', buy.disabled);
        buy.setAttribute('aria-description', this.traderNote(view));
        if (focused && buy.disabled) this.focusTraderDeal(view.deal.id);
      }
      const manage = card.querySelector<HTMLElement>('[data-deal-manage]');
      if (manage && (view.state === 'storage') !== !!manage.querySelector('button')) {
        const focused = manage.contains(document.activeElement);
        manage.innerHTML = this.traderManageButton(view, summary.week);
        if (focused) this.focusTraderDeal(view.deal.id);
      }
    }
  }
  private trader() {
    if (this.panel === 'trader-equipment') return this.traderEquipment();
    const m = this.model,
      summary = weeklyDealsView(m),
      gate = this.traderGateText();
    const cards = summary.deals
      .map((view) => {
        const d = view.deal;
        const item = view.item ? MAGIC_ITEMS[view.item] : undefined;
        const art = item?.icon
          ? `<img src="/${item.icon.path}" alt="" width="54" height="54" loading="lazy">`
          : view.ore
            ? gearImage(view.ore)
            : icon('Sparkles', 30);
        const description = item
          ? item.description
          : m.blacksmith
            ? 'Used for Hero Equipment upgrades at the Blacksmith.'
            : 'Ore can be held before building the Blacksmith and used for equipment later.';
        const price = d.gems ? `${gem} ${n(d.gems)}` : 'Free';
        const label = `Buy ${d.amount} ${view.name} ${d.gems ? `for ${n(d.gems)} gems` : 'for free'}`;
        return `<article class="magic-item trader-deal weekly-deal" data-deal="${d.id}" data-deal-state="${view.state}"><div class="weekly-deal-art">${art}</div><div class="weekly-deal-content"><h3 id="trader-heading-${d.id}" tabindex="-1">${n(d.amount)}× ${html(view.name)} <b data-deal-stock>${view.left}/${d.quantity} left</b></h3><p>${html(description)}</p><span class="weekly-deal-status" data-deal-status>${html(this.traderStatus(view))}</span></div><div class="weekly-deal-details"><div class="weekly-stock"><label for="trader-stock-${d.id}">Weekly stock</label><progress id="trader-stock-${d.id}" data-deal-progress max="${d.quantity}" value="${view.left}" aria-label="${html(view.name)} purchases remaining this week"></progress></div><div class="weekly-storage"><span>${view.item ? 'Inventory' : 'Ore storage'}: <b data-deal-held>${n(view.held)}</b> / <b data-deal-capacity>${n(view.capacity)}</b></span><span>Room: <b data-deal-room>${n(view.room)}</b></span></div><div class="weekly-price"><div><small>Bundle price</small><b>${price}</b></div>${button(`trader-buy:${d.id}`, price, `game-btn ${view.state === 'ready' ? 'green' : 'stone'}`, `data-deal-week="${summary.week}" ${view.state === 'ready' ? '' : 'disabled'} aria-label="${html(label)}" aria-description="${html(this.traderNote(view))}" aria-describedby="trader-note-${d.id}"`)}</div><p id="trader-note-${d.id}" class="weekly-note" data-deal-note>${html(this.traderNote(view))}</p><div data-deal-manage>${this.traderManageButton(view, summary.week)}</div></div></article>`;
      })
      .join('');
    return `<section class="weekly-deals-toolbar" aria-label="Weekly offer summary"><div><b>Next reset</b><small>${html(weeklyResetDate(summary.reset))}</small></div><div><span><b data-trader-ready>${summary.ready}</b> of ${summary.deals.length} offers available</span><small><b data-trader-stock>${summary.left} / ${summary.total}</b> purchases left</small></div><div class="trader-wallet">${gem} <b data-trader-gems>${n(summary.gems)}</b> gems</div></section><div class="modal-body magic-items-body weekly-deals-body" data-trader-week="${summary.week}">${gate ? `<section class="weekly-gate"><p><b data-trader-gate-note>${html(gate)}</b> Your Town Hall is level <span data-trader-th>${m.townhallLevel}</span>.</p>${button('progression', 'Town Hall progression', 'game-btn blue')}</section>` : ''}<p class="weekly-intro">Each purchase gives the full listed bundle. The offers and purchase limits refresh together every Tuesday.</p><div class="magic-item-grid">${cards}</div><p class="weekly-intro">Raid Medal deals require Clan Capital, which is not available here.</p></div><footer class="modal-footer trader-footer weekly-deals-footer">${button('trader-equipment', `${icon('Anvil', 16)} Epic Equipment`, 'game-btn orange')}${button('magic-items', `${icon('Sparkles', 16)} Magic items`, 'game-btn stone')}</footer>`;
  }
  private focusEpicCard(slug: string) {
    const heading = this.modalEl.querySelector<HTMLElement>(`#epic-shop-heading-${slug}`);
    heading?.scrollIntoView({ block: 'nearest' });
    heading?.focus({ preventScroll: true });
  }
  private epicForgeState() {
    const m = this.model;
    if (m.blacksmith) return 'ready';
    return m.state.buildings.some((b) => b.kind === 'blacksmith' && b.constructing)
      ? 'constructing'
      : 'missing';
  }
  private epicShopNote(view: ReturnType<typeof epicShopItemView>) {
    switch (view.state) {
      case 'owned':
        return view.unlocked
          ? view.level === view.max
            ? 'Already owned at maximum level. Open Details to equip.'
            : 'Already owned. Open Details to equip or upgrade.'
          : 'Already owned. Complete the Blacksmith to manage equipment.';
      case 'forge':
        return 'Build a Blacksmith before acquiring Epic equipment.';
      case 'constructing':
        return 'Complete Blacksmith construction before acquiring Epic equipment.';
      case 'battle':
        return 'Return to your village to acquire equipment.';
      case 'gems':
        return `Not enough gems · Need ${n(view.missingGems)} more.`;
      default:
        return `After purchase: ${n(view.afterGems)} gems remaining. Unlocks at level 1; your equipment slots stay unchanged.`;
    }
  }
  private epicEquipText(view: ReturnType<typeof epicShopItemView>) {
    return !view.owned
      ? 'Not owned · Level 1 preview'
      : view.equippedSlot >= 0
        ? `Equipped in slot ${view.equippedSlot + 1}`
        : 'Owned · Not equipped';
  }
  private epicCapText(view: ReturnType<typeof epicShopItemView>) {
    return !view.unlocked
      ? view.level === view.max
        ? `Maximum level ${view.max} reached.`
        : `Maximum level ${view.max} · Complete the Blacksmith to upgrade.`
      : view.surplusCap
        ? `Blacksmith cap ${view.cap} · Retained level ${view.level} is above this cap.${view.level === view.max ? ' Maximum level reached.' : ''}`
        : view.level === view.max
          ? `Maximum level ${view.max} reached.`
          : `Blacksmith cap ${view.cap} · Maximum level ${view.max}`;
  }
  private epicHeroTabs(roster: ReturnType<typeof epicShopRoster>) {
    return `<div class="shop-tabs epic-shop-tabs" role="tablist" aria-label="Epic equipment by hero">${roster.map(({ hero, catalog, owned }) => button(`trader-equipment-hero:${hero}`, `<span>${html(HERO_SOURCE[hero].replace('Barbarian ', ''))}</span><small data-epic-tab-count="${hero}">${owned}/${catalog.length} owned</small>`, `tab ${this.inspectedSmithHero === hero ? 'active' : ''}`, `id="trader-equipment-hero-tab-${hero}" role="tab" aria-selected="${this.inspectedSmithHero === hero}" tabindex="${this.inspectedSmithHero === hero ? 0 : -1}" aria-controls="trader-equipment-hero-panel"`)).join('')}</div>`;
  }
  private patchEpicShop() {
    const m = this.model,
      body = this.modalEl.querySelector<HTMLElement>('.trader-equipment-body');
    if (!body) return;
    const roster = epicShopRoster(m),
      forge = this.epicForgeState(),
      selected = roster.find((r) => r.hero === this.inspectedSmithHero);
    if (
      body.dataset.epicRoster !== roster.map((r) => r.hero).join(',') ||
      body.dataset.epicForge !== forge ||
      body.dataset.epicHero !== (selected?.hero ?? '') ||
      (forge === 'missing' && body.dataset.epicTownhall !== String(m.townhallLevel))
    ) {
      this.scheduleRender();
      return;
    }
    setText(this.modalEl.querySelector('[data-epic-wallet]'), n(m.state.gems));
    setText(
      this.modalEl.querySelector('[data-epic-total]'),
      `${roster.reduce((n, r) => n + r.owned, 0)} / ${roster.reduce((n, r) => n + r.catalog.length, 0)}`,
    );
    setText(
      this.modalEl.querySelector('[data-epic-selected-total]'),
      selected ? `${selected.owned} / ${selected.catalog.length}` : '0 / 0',
    );
    for (const r of roster)
      setText(
        this.modalEl.querySelector(`[data-epic-tab-count="${r.hero}"]`),
        `${r.owned}/${r.catalog.length} owned`,
      );
    for (const slug of selected?.catalog ?? []) {
      const card = body.querySelector<HTMLElement>(`[data-epic="${slug}"]`),
        view = epicShopItemView(m, slug);
      if (!card) continue;
      if (card.dataset.epicLevel !== String(view.level ?? 0)) {
        this.scheduleRender();
        continue;
      }
      card.dataset.epicState = view.state;
      setText(card.querySelector('[data-epic-note]'), this.epicShopNote(view));
      setText(card.querySelector('[data-epic-equip]'), this.epicEquipText(view));
      setText(card.querySelector('[data-epic-cap]'), this.epicCapText(view));
      const buy = card.querySelector<HTMLButtonElement>(`[data-action="epic-buy:${slug}"]`);
      if (buy) {
        const focused = document.activeElement === buy;
        buy.disabled = !view.canBuyEpic;
        buy.classList.toggle('green', view.canBuyEpic);
        buy.classList.toggle('stone', !view.canBuyEpic);
        buy.setAttribute('aria-description', this.epicShopNote(view));
        if (focused && buy.disabled) this.focusEpicCard(slug);
      }
    }
  }
  /** Permanent Epic purchases share the Blacksmith command and do not consume weekly deals. */
  private traderEquipment() {
    const m = this.model,
      roster = epicShopRoster(m),
      forge = this.epicForgeState();
    if (roster.length && !roster.some((r) => r.hero === this.inspectedSmithHero))
      this.inspectedSmithHero = roster[0].hero;
    const selected = roster.find((r) => r.hero === this.inspectedSmithHero),
      hero = selected?.hero,
      catalog = selected?.catalog ?? [];
    const summary = `<div class="epic-shop-summary"><div><b data-epic-total>${roster.reduce((n, r) => n + r.owned, 0)} / ${roster.reduce((n, r) => n + r.catalog.length, 0)}</b> Epic items owned<small>Recruited heroes · separate from Weekly Deals</small></div><div class="trader-wallet">${gem} <span><b data-epic-wallet>${n(m.state.gems)}</b> gems</span></div></div>`;
    const forgeBuilding = m.state.buildings.find((b) => b.kind === 'blacksmith');
    const gate =
      forge === 'ready'
        ? ''
        : `<section class="epic-shop-gate"><p>${forge === 'constructing' ? `Blacksmith under construction${forgeBuilding?.upgradeEnd ? ` · <b data-upgrade="${forgeBuilding.id}">${time((forgeBuilding.upgradeEnd - m.clock) / 1000)}</b> left` : ''}. Complete it to buy Epic items.` : 'Build a Blacksmith at Town Hall 8 to purchase Epic equipment.'}</p>${forge === 'constructing' && forgeBuilding ? button(`select-building:${forgeBuilding.id}`, 'Locate Blacksmith', 'game-btn blue') : m.townhallLevel < 8 ? button('progression', 'Town Hall progression', 'game-btn blue') : button('blacksmith', 'Blacksmith requirements', 'game-btn blue')}</section>`;
    const cards = catalog
      .map((slug) => {
        const view = epicShopItemView(m, slug),
          preview = epicShopPreview(slug, view.inspectLevel),
          name = nativeItemName(slug);
        const price = `${gem} ${n(EPIC_ITEM_GEMS)}`;
        return `<article class="magic-item trader-epic epic-shop-card" data-epic="${slug}" data-epic-state="${view.state}" data-epic-level="${view.level ?? 0}"><div class="epic-shop-art">${nativeItemImage(slug)}</div><div class="epic-shop-title"><h3 id="epic-shop-heading-${slug}" tabindex="-1">${html(name)} <b>${view.owned ? `Level ${view.level}` : 'Epic'}</b></h3><small class="epic-shop-owner">${html(HERO_SOURCE[hero!])} · ${preview.passive ? 'Passive' : 'Active ability'} · Epic</small><strong class="epic-shop-status" data-epic-equip>${html(this.epicEquipText(view))}</strong></div><div class="epic-shop-card-details"><p>${html(preview.description)}</p>${preview.attributes.length ? `<dl class="epic-shop-attributes" aria-label="${html(name)} level ${view.inspectLevel} preview">${preview.attributes.map(([label, value]) => `<div><dt>${html(label)}</dt><dd>${html(value)}</dd></div>`).join('')}</dl>` : ''}<p class="epic-shop-cap" data-epic-cap>${html(this.epicCapText(view))}</p><div class="epic-shop-actions">${button(`epic-buy:${slug}`, view.owned ? 'Owned' : price, `game-btn ${view.canBuyEpic ? 'green' : 'stone'}`, `${view.canBuyEpic ? '' : 'disabled'} aria-label="${html(view.owned ? `${name}: owned` : `Buy ${name} for ${n(EPIC_ITEM_GEMS)} gems`)}" aria-description="${html(this.epicShopNote(view))}" aria-describedby="epic-shop-note-${slug}"`)}${button(`native-item:${slug}`, 'Details', 'game-btn stone', `aria-label="Details for ${html(name)}"`)}</div><p class="epic-shop-note" id="epic-shop-note-${slug}" data-epic-note>${html(this.epicShopNote(view))}</p></div></article>`;
      })
      .join('');
    return `<div class="epic-shop-toolbar">${summary}${roster.length ? this.epicHeroTabs(roster) : ''}</div><div class="modal-body trader-equipment-body epic-shop-body" data-epic-roster="${roster.map((r) => r.hero).join(',')}" data-epic-forge="${forge}" data-epic-townhall="${m.townhallLevel}" data-epic-hero="${hero ?? ''}"${hero ? ` id="trader-equipment-hero-panel" role="tabpanel" aria-labelledby="trader-equipment-hero-tab-${hero}"` : ''}>${gate}${hero ? `<div class="epic-shop-roster-title"><h2>${html(HERO_SOURCE[hero])}</h2><b data-epic-selected-total>${selected!.owned} / ${catalog.length}</b> owned</div><div class="magic-item-grid">${cards || '<p class="army-empty">This hero has no Epic equipment.</p>'}</div>` : `<section class="epic-shop-empty"><p>Recruit a hero at the Hero Hall to see its Epic equipment.</p>${button('heroes', 'Hero Hall', 'game-btn blue')}</section>`}<p class="epic-shop-note">Purchasing equipment does not equip it or change weekly offer stock. Manage upgrades and slots in its Details.</p></div><footer class="modal-footer trader-footer epic-shop-footer">${button('trader', `${icon('ShoppingBasket', 16)} Weekly Deals`, 'game-btn stone')}<span>Permanent level 1 unlock · ${n(EPIC_ITEM_GEMS)} gems each</span></footer>`;
  }
  private magicItemJump = MAGIC_ITEM_KINDS[0];
  private focusMagicCard(kind: string, action?: string) {
    this.magicItemJump = kind;
    const select = this.modalEl.querySelector<HTMLSelectElement>('#magic-item-jump');
    if (select) select.value = kind;
    const card = this.modalEl.querySelector<HTMLElement>(`[data-item="${kind}"]`);
    const target =
      (action && card?.querySelector<HTMLElement>(`[data-action="${action}"]:enabled`)) ||
      card?.querySelector<HTMLElement>('h3');
    target?.scrollIntoView({ block: action ? 'nearest' : 'start' });
    target?.focus({ preventScroll: true });
  }
  private magicRuneNote(view: ReturnType<typeof magicInventoryView>) {
    const rune = view.rune!;
    return !rune.capacity
      ? `Build storage for ${GEM_TEXTS[rune.resource]} first.`
      : !rune.added
        ? 'Storage is already full.'
        : `Using one Rune adds ${n(rune.added)} ${GEM_TEXTS[rune.resource]}, filling storage.`;
  }
  private magicPotionNote(view: ReturnType<typeof magicInventoryView>) {
    const boost = view.boost!;
    if (view.held && boost.issue) return boost.issue;
    if (!view.held)
      return boost.left
        ? 'The active boost continues even with no potion held.'
        : 'No potion held.';
    return boost.left
      ? `Extend by ${time(boost.seconds)} · ${time(boost.left + boost.seconds)} total remaining.`
      : `Activate for ${time(boost.seconds)}.`;
  }
  private magicItemRoutes(kind: string) {
    const m = this.model,
      effect = MAGIC_ITEMS[kind].effect;
    if ('upgrade' in effect) {
      if (effect.upgrade.includes('building')) {
        const eligible = m.state.buildings.filter((b) => {
          if (b.kind === 'wall' || b.constructing || b.upgradeEnd) return false;
          const issue = m.upgradeIssue(b);
          return !issue || issue.kind === 'resources';
        }).length;
        return `<p class="inventory-note">${eligible} ${eligible === 1 ? 'building' : 'buildings'} can use this Hammer now. It covers the upgrade cost but requires an eligible target and free builder.</p>${button('buildings', 'Browse buildings', 'game-btn blue')}`;
      }
      if (effect.upgrade.includes('hero'))
        return `<p class="inventory-note">Instantly upgrade an eligible hero or pet. Heroes still need a free builder.</p>${button('heroes', 'Hero Hall', 'game-btn blue')}${button('pets', 'Pet House', 'game-btn blue')}`;
      return `<p class="inventory-note">Choose eligible ${effect.upgrade.includes('spell') ? 'spell' : 'troop'} research in the Laboratory; the Hammer covers its cost.</p>${button(effect.upgrade.includes('spell') ? 'item-route:spells' : 'research', 'Laboratory', 'game-btn blue')}`;
    }
    if ('ring' in effect) {
      const walls = m.state.buildings
        .filter((b) => b.kind === 'wall')
        .flatMap((b) => {
          const rings = m.wallRingQuote([b.id])?.rings;
          return rings ? [rings] : [];
        });
      const affordable = walls.filter((cost) => cost <= m.magicItemCount(kind)).length;
      return `<p class="inventory-note">${affordable} of ${walls.length} upgradeable walls can be paid for with your Rings.${walls.length ? ` Lowest cost: ${Math.min(...walls)}.` : ''} No builder needed.</p>${button('item-route:wall', 'Browse walls', 'game-btn blue')}`;
    }
    if ('super' in effect)
      return `<p class="inventory-note">Choose an eligible Super Troop; the potion pays for its normal boost.</p>${button('item-route:super', 'Super Troops', 'game-btn blue')}`;
    if ('shovel' in effect) {
      const candidates = m.obstacles.filter((o) => !o.movable && !o.removeEnd);
      const first = candidates[0];
      return `<p class="inventory-note">${candidates.length} fixed ${candidates.length === 1 ? 'obstacle can' : 'obstacles can'} be made movable. Choose an obstacle on the village map.</p>${first ? button(`item-obstacle:${first.id}`, `Locate ${html(OBSTACLES[first.kind].name)}`, 'game-btn blue', `aria-label="Locate ${html(OBSTACLES[first.kind].name)} at tile ${first.x}, ${first.y}"`) : '<small class="inventory-note">No eligible obstacle currently available.</small>'}`;
    }
    return '<p class="inventory-note">Retained in your inventory; no use or sale is implemented for this item.</p>';
  }
  private patchMagicItems() {
    const m = this.model,
      jobs = magicBookTargets(m),
      summary = magicInventorySummary(m);
    setText(this.modalEl.querySelector('[data-inventory-held]'), n(summary.held));
    setText(this.modalEl.querySelector('[data-inventory-owned]'), String(summary.owned));
    setText(this.modalEl.querySelector('[data-inventory-active]'), String(summary.active));
    setText(this.modalEl.querySelector('[data-inventory-gems]'), n(m.state.gems));
    for (const kind of MAGIC_ITEM_KINDS) {
      const card = this.modalEl.querySelector<HTMLElement>(`[data-item="${kind}"]`);
      if (!card) continue;
      const view = magicInventoryView(m, kind, jobs);
      if (view.rune) {
        setText(card.querySelector('[data-item-rune-balance]'), n(view.rune.balance));
        setText(card.querySelector('[data-item-rune-capacity]'), n(view.rune.capacity));
        setText(card.querySelector('[data-item-rune-note]'), this.magicRuneNote(view));
        const use = card.querySelector<HTMLButtonElement>('[data-action^="item-rune:"]');
        if (use) {
          use.disabled = !view.rune.added;
          use.setAttribute('aria-description', this.magicRuneNote(view));
        }
      }
      if (view.boost) {
        setText(card.querySelector('[data-item-boost-left]'), time(view.boost.left));
        card.querySelector('[data-item-boost-active]')?.toggleAttribute('hidden', !view.boost.left);
        setText(card.querySelector('[data-item-potion-note]'), this.magicPotionNote(view));
        const use = card.querySelector<HTMLButtonElement>('[data-action^="item-potion:"]');
        if (use) {
          use.disabled = !!view.boost.issue;
          setText(use, view.boost.left ? 'Extend' : 'Use');
          use.setAttribute(
            'aria-label',
            `${view.boost.left ? 'Extend' : 'Use'} ${view.definition.name}`,
          );
          use.setAttribute('aria-description', this.magicPotionNote(view));
        }
      }
      for (const target of Array.from(
        card.querySelectorAll<HTMLButtonElement>('[data-item-book-key]'),
      )) {
        const job = view.books.find((j) => j.key === target.dataset.itemBookKey);
        target.disabled = !job;
        setText(
          target.querySelector('[data-item-book-timer]'),
          job ? time((job.end - m.clock) / 1000) : 'Job changed',
        );
      }
    }
  }
  /** The Town Hall inventory, with the catalogue in stable held-first order. */
  private magicItems() {
    const m = this.model,
      jobs = magicBookTargets(m),
      summary = magicInventorySummary(m);
    const views = new Map(
      MAGIC_ITEM_KINDS.map((kind) => [kind, magicInventoryView(m, kind, jobs)]),
    );
    const kinds = [...MAGIC_ITEM_KINDS].sort(
      (a, b) =>
        Number(!views.get(a)!.held) - Number(!views.get(b)!.held) ||
        Number(!views.get(a)!.boost?.left) - Number(!views.get(b)!.boost?.left),
    );
    const cards = kinds.map((kind) => {
      const view = views.get(kind)!,
        d = view.definition,
        effect = d.effect;
      let body = '';
      if (view.rune) {
        const r = view.rune;
        body = `<div class="inventory-use"><div class="inventory-facts"><span>Available ${resource(r.resource)} <b data-item-rune-balance>${n(r.balance)}</b></span><span>Capacity <b data-item-rune-capacity>${n(r.capacity)}</b></span></div><p class="inventory-note" data-item-rune-note>${html(this.magicRuneNote(view))}</p>${view.held ? button(`item-rune:${kind}`, 'Use', 'game-btn green', `${r.added ? '' : 'disabled'} aria-label="Use ${html(d.name)}" aria-description="${html(this.magicRuneNote(view))}"`) : ''}</div>`;
      } else if (view.boost) {
        const b = view.boost;
        body = `<div class="inventory-use"><div class="inventory-facts"><span>${icon('Clock3', 14)} ${time(b.seconds)}</span><span>${b.multiplier ? `${b.multiplier}× speed` : 'Town Hall combat level'}</span></div><span class="inventory-active" data-item-boost-active ${b.left ? '' : 'hidden'}>${icon('Clock3', 15)} Active · <b data-item-boost-left>${time(b.left)}</b> left</span><p class="inventory-note" data-item-potion-note>${html(this.magicPotionNote(view))}</p>${view.held ? button(`item-potion:${kind}`, b.left ? 'Extend' : 'Use', 'game-btn green', `${b.issue ? 'disabled' : ''} aria-label="${b.left ? 'Extend' : 'Use'} ${html(d.name)}" aria-description="${html(this.magicPotionNote(view))}"`) : ''}</div>`;
      } else if ('finish' in effect && view.held) {
        body = `<div class="inventory-use">${view.books.length ? `<small class="inventory-target-label">Choose an upgrade to finish now</small><div class="inventory-book-targets">${view.books.map((job) => button(job.action, `<span><b>Finish ${html(job.name)}</b><small>${html(job.detail)}</small></span><small class="inventory-book-time">${icon('Clock3', 14)} <b data-item-book-timer>${time((job.end - m.clock) / 1000)}</b></small>`, 'game-btn green inventory-book-target', `data-item-book-key="${html(job.key)}" aria-label="Use ${html(d.name)} to finish ${html(job.name)}, ${html(job.detail)}"`)).join('')}</div>` : '<p class="inventory-note">No eligible upgrade is currently running.</p>'}${view.reserved ? `<p class="inventory-note">${view.reserved} ${view.reserved === 1 ? 'target has' : 'targets have'} a specific Book available first.</p>` : ''}</div>`;
      } else if (view.held || 'kept' in effect)
        body = `<div class="inventory-use inventory-routes">${this.magicItemRoutes(kind)}</div>`;
      const stock = view.surplus
        ? 'Legacy surplus'
        : !view.held
          ? 'Empty'
          : !view.space
            ? 'Full'
            : `${view.space} free ${view.space === 1 ? 'slot' : 'slots'}`;
      return `<article class="magic-item inventory-card ${view.held ? '' : 'empty'}" data-item="${kind}" data-item-stock="${view.surplus ? 'surplus' : !view.held ? 'empty' : !view.space ? 'full' : 'held'}"><div class="inventory-art">${d.icon ? `<img src="/${d.icon.path}" alt="" width="${d.icon.width / 2}" height="${d.icon.height / 2}" loading="lazy">` : `<span>${icon('Sparkles', 30)}</span>`}</div><div class="inventory-content"><h3 tabindex="-1" id="inventory-heading-${kind}">${html(d.name)} <b>${view.held}/${d.max}</b></h3><p class="inventory-stock">${stock}${view.surplus ? ` · ${view.surplus} above limit` : ''}</p><p>${html(d.description)}</p></div>${body || (view.held && d.gemValue) ? `<div class="magic-item-actions inventory-actions">${body}${view.held && d.gemValue ? `<div class="inventory-sale"><small>Sell one item for ${n(d.gemValue)} gems</small>${button(`item-sell:${kind}`, `Sell ${gem} ${n(d.gemValue)}`, 'game-btn stone', `aria-label="Sell one ${html(d.name)} for ${n(d.gemValue)} gems"`)}</div>` : ''}</div>` : ''}</article>`;
    });
    return `<div class="inventory-toolbar"><div class="inventory-summary"><span><b data-inventory-held>${n(summary.held)}</b> items · <b data-inventory-owned>${summary.owned}</b>/${MAGIC_ITEM_KINDS.length} kinds</span><span><b data-inventory-active>${summary.active}</b> active · ${gem} <b data-inventory-gems>${n(m.state.gems)}</b> gems</span>${button('trader', `${icon('ShoppingBasket', 16)} Weekly Deals`, 'game-btn orange')}</div><div class="inventory-jump"><label for="magic-item-jump">Jump to item</label><select id="magic-item-jump" aria-label="Jump to magic item">${MAGIC_ITEM_KINDS.map((kind) => `<option value="${kind}" ${kind === this.magicItemJump ? 'selected' : ''}>${html(MAGIC_ITEMS[kind].name)}</option>`).join('')}</select>${button('item-jump', 'View', 'game-btn stone', 'aria-label="View selected magic item"')}</div></div><div class="modal-body magic-items-body inventory-body"><p class="inventory-overflow">Held items appear first. New rewards that do not fit are exchanged for their listed gem value; older surplus can remain.</p><div class="magic-item-grid">${cards.join('')}</div></div>`;
  }
  private focusHeroCard(kind: HeroKind, preferredAction?: string) {
    const card = this.modalEl.querySelector<HTMLElement>(`[data-hero="${kind}"]`);
    const target =
      (preferredAction &&
        card?.querySelector<HTMLElement>(`[data-action="${preferredAction}"]:enabled`)) ||
      card?.querySelector<HTMLElement>('h2');
    if (target) {
      target.scrollIntoView({ block: 'nearest' });
      target.focus({ preventScroll: true });
    } else
      this.modalEl
        .querySelector<HTMLElement>('[data-action="close"]')
        ?.focus({ preventScroll: true });
  }
  private jumpToHero(kind: HeroKind) {
    this.heroHallJump = kind;
    const select = this.modalEl.querySelector<HTMLSelectElement>('#hero-hall-jump');
    if (select) select.value = kind;
    const target = this.modalEl.querySelector<HTMLElement>(`#hero-hall-heading-${kind}`);
    target?.scrollIntoView({ block: 'start' });
    target?.focus({ preventScroll: true });
  }
  private heroes() {
    const m = this.model,
      { hall, building, state } = heroHallState(m);
    if (!hall) {
      const constructing = state === 'building' && building;
      return `<div class="modal-body hero-body hero-hall-empty" data-hall-state="${state}"><div class="hero-portrait"><img src="${hudAsset('king')}" alt="Barbarian King"></div><h2>${constructing ? 'Hero Hall under construction' : 'Meet the Barbarian King'}</h2><p>${constructing ? `Your Hero Hall will unlock its first hero when construction completes. Time left: <b data-upgrade="${building.id}">${time(((building.upgradeEnd ?? m.clock) - m.clock) / 1000)}</b>.` : `Build a Hero Hall at Town Hall 4 to unlock your first hero. ${state === 'locked' ? 'Your Town Hall is level ' + m.townhallLevel + '.' : 'The Hero Hall is available in the Shop’s Army category.'}`}</p><p>Heroes fight without using army housing and return at full health for each new attack.</p>${constructing ? button(`select-building:${building.id}`, 'Locate Hero Hall', 'game-btn blue') : button('shop', 'Open the shop', 'game-btn green')}</div>`;
    }
    const slots = m.heroSlotCount,
      lineup = m.heroLineup;
    const ready = new Map(m.heroSetups().map(({ kind, level }) => [kind, level]));
    const options = HERO_KINDS.map(
      (kind) =>
        `<option value="${kind}"${this.heroHallJump === kind ? ' selected' : ''}>${html(HERO_SOURCE[kind])}${m.heroUnlocked(kind) ? '' : ' · Locked'}</option>`,
    ).join('');
    const roster = Array.from({ length: slots }, (_, index) => {
      const kind = lineup[index],
        hero = kind ? m.heroProgress(kind) : undefined;
      return `<li data-hero-hall-slot="${index + 1}" data-slot-state="${!kind ? 'empty' : ready.has(kind) ? 'ready' : 'upgrading'}">${kind ? `<img src="${heroPortrait(kind)}" alt=""><div><b>${html(HERO_SOURCE[kind])}</b><small>Level ${hero?.level ?? 1} · ${ready.has(kind) ? 'Ready' : 'Upgrading'}</small></div>` : `<div><b>Empty slot</b><small>Unlock another hero</small></div>`}</li>`;
    }).join('');
    return `<div class="hero-hall-toolbar"><div class="hero-hall-summary"><b>Hero Hall ${hall.level}</b><span>${ready.size}/${slots} ready · ${lineup.length} selected</span></div><div class="hero-hall-jump"><label for="hero-hall-jump">Jump to hero</label><select id="hero-hall-jump" aria-label="Jump to hero">${options}</select>${button('hero-jump', 'View', 'game-btn stone', 'aria-label="View selected hero"')}</div></div><div class="modal-body hero-body hero-hall-body" data-hall-state="ready"><section class="hero-hall-lineup"><h2>Battle lineup</h2><p>${slots} battle slot${slots === 1 ? '' : 's'} · ${lineup.length} selected · ${ready.size} ready to deploy. Heroes use no army space and return at full health for every attack.</p><ol>${roster}</ol>${hall.upgradeEnd ? `<p>Hero Hall upgrading to level ${hall.level + 1} · <b data-upgrade="${hall.id}">${time((hall.upgradeEnd - m.clock) / 1000)}</b> left. New unlocks become available when it finishes.</p>` : ''}</section>${m.boostLeft('heroes') ? `<p class="hero-hall-potion">${icon('Sparkles', 14)} Hero Potion · <b data-boost-end="${m.state.boosts!.heroes!.end}">${time(m.boostLeft('heroes'))}</b> left · heroes and pets fight at their Town Hall maximum.</p>` : ''}${HERO_KINDS.map((kind) => this.heroRosterCard(kind, ready.get(kind))).join('')}</div><footer class="hero-hall-footer"><span>${m.armyReady ? 'Practice without spending your army.' : 'Prepare troops or a ready hero to practice.'}</span>${button('practice', 'Practice with this army', 'game-btn blue', m.armyReady ? '' : 'disabled')}</footer>`;
  }
  private heroSwapTarget(lineup: HeroKind[], incoming: HeroKind) {
    const m = this.model;
    if (lineup.length < m.heroSlotCount) return undefined;
    const unavailable = m.heroProgress(incoming)?.upgradeEnd
      ? undefined
      : lineup.find((hero) => m.heroProgress(hero)?.upgradeEnd);
    return unavailable ?? lineup.at(-1);
  }
  private heroUpgradeMessage(
    view: NonNullable<ReturnType<typeof heroHallUpgradeView>>,
    kind: HeroKind,
  ) {
    if (view.state === 'maximum') return 'Maximum hero level';
    if (view.state === 'capped')
      return kind === 'king' && this.model.townhallLevel < 7
        ? 'Hero upgrades unlock at Town Hall 7'
        : view.missingGates.length
          ? `Upgrade to ${view.missingGates.join(' and ')} for level ${view.quote?.level ?? view.hero.level + 1}.`
          : 'At the current Hero Hall level cap.';
    if (view.state === 'working') return 'Unavailable for attacks until the upgrade completes.';
    if (view.state === 'busy') return 'All builders are busy.';
    if (view.state === 'storage')
      return `Storage cannot hold the full ${view.currency} cost. Upgrade storage first.`;
    if (view.state === 'short')
      return `Need ${n(view.missing)} more ${view.currency}. Collect resources first.`;
    if (view.state === 'offer')
      return `Need ${n(view.missing)} more ${view.currency}. Review a separate offer for ${n(view.gems)} gems before starting.`;
    return 'Resources and a builder are available.';
  }
  private heroUpgradeMarkup(
    kind: HeroKind,
    view: NonNullable<ReturnType<typeof heroHallUpgradeView>>,
  ) {
    const m = this.model,
      { hero, quote, currency, freeBuilders } = view;
    if (view.state === 'working') {
      const cancellation = m.heroUpgradeCancellation(kind),
        book = view.books[0];
      const cancel = cancellation
        ? this.heroCancelConfirm === kind
          ? `<div class="hero-hall-cancel"><p>Cancel this upgrade and recover ${n(cancellation.refund)} ${cancellation.resource === 'dark' ? 'dark elixir' : cancellation.resource}? The level will not increase.</p><div class="confirm-actions">${button('hero-cancel-keep', 'Keep upgrading', 'game-btn stone')}${button(`hero-cancel-confirm:${kind}`, 'Confirm cancellation', 'game-btn red')}</div></div>`
          : button(`hero-cancel-request:${kind}`, 'Cancel upgrade', 'game-btn stone')
        : '';
      const progress =
        hero.upgradeStart !== undefined
          ? Math.max(
              0,
              Math.min(
                100,
                (100 * (m.clock - hero.upgradeStart)) /
                  Math.max(1, hero.upgradeEnd! - hero.upgradeStart),
              ),
            )
          : 0;
      return `<section class="hero-upgrade hero-hall-upgrade" data-hero-upgrade-state="working"><h3>Upgrading to level ${hero.level + 1}</h3><p>${html(HERO_SOURCE[kind])} upgrade completes in <b data-hero-timer="${kind}">${time((hero.upgradeEnd! - m.clock) / 1000)}</b></p><progress data-hero-job-progress="${kind}" max="100" value="${progress}" aria-label="${html(HERO_SOURCE[kind])} upgrade progress"></progress><p class="hero-hall-job-note">${html(this.heroUpgradeMessage(view, kind))}</p><div class="hero-hall-action-grid">${button(`hero-finish:${kind}`, `Finish ${gem} <span data-hero-gems="${kind}">${view.finishCost}</span>`, `game-btn ${view.canFinish ? 'green' : 'stone'}`, `${view.canFinish ? '' : 'disabled'} aria-description="${view.canFinish ? 'Finish this upgrade now' : `Need ${n(view.finishCost - m.state.gems)} more gems`}"`)}${book ? button(`book-hero:${kind}`, `${icon('BookOpen', 17)} ${html(MAGIC_ITEMS[book].name)}`, 'game-btn blue') : ''}${cancel}</div><p class="hero-hall-job-note" data-hero-finish-note>${view.canFinish ? 'Finish instantly with gems.' : `Need ${n(Math.max(0, view.finishCost - m.state.gems))} more gems to finish.`}</p></section>`;
    }
    if (view.capped || !quote)
      return `<section class="hero-upgrade hero-hall-upgrade" data-hero-upgrade-state="${view.state}"><h3>Hero level</h3><p class="max-level">${html(this.heroUpgradeMessage(view, kind))}</p></section>`;
    const upgradeLabel =
      view.state === 'offer' ? 'Review missing resources' : `Upgrade to ${quote.level}`;
    return `<section class="hero-upgrade hero-hall-upgrade" data-hero-upgrade-state="${view.state}"><h3>Upgrade to level ${quote.level}</h3><div class="hero-hall-quote"><div><small>Cost</small><b>${resource(quote.resource)} ${n(quote.cost)} ${currency}</b></div><div><small>Time</small><b>${time(quote.seconds)}</b></div><div><small>Builder needed</small><b data-hero-builders>1 · ${freeBuilders} of ${m.builders} free</b></div></div><p class="hero-hall-wallet">Available ${currency}: <b data-resource="${quote.resource}">${n(view.balance)}</b> · Storage: <b data-hero-storage>${n(view.capacity)}</b></p><p data-hero-upgrade-note role="status">${html(this.heroUpgradeMessage(view, kind))}</p><div class="hero-hall-action-grid">${button(`hero-upgrade:${kind}`, `<span data-hero-upgrade-label>${upgradeLabel}</span> ${resource(quote.resource)} ${n(quote.cost)}`, `game-btn ${view.state === 'offer' ? 'blue' : view.canUpgrade ? 'green' : 'stone'}`, `${view.canUpgrade ? '' : 'disabled'} aria-description="${html(this.heroUpgradeMessage(view, kind))}"`)}${view.hammer ? button(`hammer-hero:${kind}`, `${icon('Hammer', 17)} Hammer of Heroes`, 'game-btn blue', `${view.canHammer ? '' : 'disabled'} aria-description="Instant upgrade without spending resources; requires a free builder"`) : ''}</div></section>`;
  }
  /** One roster entry: unlock gate, native stats, equipment, pet, upgrade and lineup. */
  private heroRosterCard(kind: HeroKind, battleLevel: number | undefined) {
    const m = this.model,
      hall = m.heroHall!,
      name = HERO_SOURCE[kind],
      view = heroHallUpgradeView(m, kind),
      unlocked = m.heroUnlocked(kind);
    const heading = `id="hero-hall-heading-${kind}" tabindex="-1"`;
    if (!unlocked || !view) {
      const th = heroUnlockTownHall(kind),
        hh = heroUnlockHall(kind);
      return `<section class="hero-section" data-hero="${kind}" data-hero-roster-state="${unlocked ? 'joining' : 'locked'}"><article class="hero-overview"><div class="hero-portrait"><img src="${heroPortrait(kind)}" alt=""></div><div><span class="eyebrow">${unlocked ? 'UNLOCKED' : 'LOCKED'}</span><h2 ${heading}>${html(name)}</h2><p>${unlocked ? 'Joining your village…' : `Requires Town Hall ${th} and Hero Hall ${hh}`}</p>${unlocked ? '' : `<p>Town Hall ${m.townhallLevel}/${th} · Hero Hall ${hall.level}/${hh}</p>`}</div></article></section>`;
    }
    const progress = view.hero,
      lineup = m.heroLineup,
      inLineup = lineup.includes(kind),
      replace = inLineup ? undefined : this.heroSwapTarget(lineup, kind);
    const gear = m.gear,
      loadout = (gear.loadouts[kind] ?? [])
        .filter((slug) => gear.levels[slug] !== undefined)
        .slice(0, 2),
      setup = {
        kind,
        level: progress.level,
        items: loadout.map((slug) => ({ slug, level: gear.levels[slug] })),
        ...(kind === 'warden' && m.wardenMode === 'air' ? { wardenAir: true as const } : {}),
      };
    const native = heroStatsFor(setup, m.townhallLevel),
      upcoming = view.capped
        ? null
        : heroStatsFor({ ...setup, level: progress.level + 1 }, m.townhallLevel),
      heal = heroAbilityHeal(setup, m.townhallLevel),
      scale = heroTownHallScale(kind, m.townhallLevel);
    const stat = (label: string, value: number, next?: number, suffix = '') =>
      `<div><small>${label}</small><b>${damageNumber(value)}${suffix}${next === undefined || damageNumber(next) === damageNumber(value) ? '' : ` <span class="hero-stat-next">→ ${damageNumber(next)}${suffix}</span>`}</b></div>`;
    const pets = m.petProgress,
      pet = pets.assigned[kind],
      petStatus = pet
        ? `${PET_DISPLAY[pet]}${pets.research?.kind === pet ? ' (unavailable while upgrading)' : ''}`
        : 'None';
    return `<section class="hero-section" data-hero="${kind}" data-hero-roster-state="${progress.upgradeEnd ? 'upgrading' : inLineup ? 'selected' : 'benched'}"><article class="hero-overview"><div class="hero-portrait"><img src="${kind === 'king' ? hudAsset('king') : heroPortrait(kind)}" alt=""></div><div><span class="eyebrow">HERO HALL ${hall.level}${inLineup ? ` · SLOT ${lineup.indexOf(kind) + 1} OF ${m.heroSlotCount}` : ' · BENCHED'}</span><h2 ${heading}>${html(name)}</h2><p>Level ${progress.level} / ${view.max} · ${progress.upgradeEnd ? 'Upgrading · unavailable for attacks' : inLineup ? 'In battle lineup' : 'Benched'}</p>${battleLevel !== undefined && battleLevel > progress.level ? `<p class="hero-battle-level">Deploys at level ${battleLevel} with Hero Potion</p>` : ''}${!inLineup ? button(`hero-lineup:${kind}`, replace ? `Swap in for ${html(HERO_SOURCE[replace])}` : 'Add to lineup', 'game-btn blue') : ''}${kind === 'warden' ? button('warden-mode', m.wardenMode === 'air' ? 'Air mode' : 'Ground mode', 'game-btn stone', `aria-label="Grand Warden mode: ${m.wardenMode}" aria-description="Switch between air and ground attack mode"`) : ''}</div></article><h3>Combat stats${upcoming ? ` · Level ${progress.level} → ${progress.level + 1}` : ''}</h3><div class="hero-stat-grid">${stat('Hitpoints', native.hp, upcoming?.hp)}${stat('Damage per second', native.dps, upcoming?.dps)}${stat('Damage per hit', native.damage, upcoming?.damage)}${stat('Attack interval', native.rate, undefined, 's')}${stat('Attack range', native.range, undefined, native.range === 1 ? ' tile' : ' tiles')}${stat('Movement', native.speed, undefined, ' tiles/s')}</div>${scale < 1 ? `<p class="hero-scaling">Town Hall ${m.townhallLevel} strength: ${scale * 100}% health, damage and recovery. Full strength at Town Hall 6.</p>` : ''}<p class="hero-stats-note">Stats include equipped items. ${upcoming ? 'Arrows preview the next hero level.' : ''}</p>${this.heroUpgradeMarkup(kind, view)}<h3>Equipment</h3><p class="hero-activation"><b>Recover ${damageNumber(heal)} hitpoints on activation.</b> Tap a deployed hero’s card to use their active ability once per attack. Passive equipment works automatically.</p>${loadout.length ? `<div class="hero-equipment">${loadout.map((slug) => `<article class="hero-ability">${nativeItemImage(slug, 'hero-gear-icon')}<div><span class="eyebrow">EQUIPPED · LEVEL ${gear.levels[slug]}</span><h3>${html(nativeItemName(slug))}</h3>${button(`native-slot:${slug}`, 'View equipment', 'replay-link')}</div></article>`).join('')}</div>` : '<p class="hero-stats-note">No equipment assigned.</p>'}<div class="hero-hall-pet"><div><b>Pet</b><p>${html(petStatus)}</p></div>${button('pets', 'Manage pets', 'replay-link')}</div></section>`;
  }
  private patchHeroHall() {
    const m = this.model;
    for (const card of Array.from(this.modalEl.querySelectorAll<HTMLElement>('[data-hero]'))) {
      const kind = card.dataset.hero as HeroKind,
        view = heroHallUpgradeView(m, kind),
        section = card.querySelector<HTMLElement>('[data-hero-upgrade-state]');
      if (!view || !section) continue;
      section.dataset.heroUpgradeState = view.state;
      setText(
        section.querySelector('[data-hero-builders]'),
        `1 · ${view.freeBuilders} of ${m.builders} free`,
      );
      setText(section.querySelector('[data-hero-storage]'), n(view.capacity));
      const note = this.heroUpgradeMessage(view, kind);
      setText(section.querySelector('[data-hero-upgrade-note]'), note);
      const upgrade = section.querySelector<HTMLButtonElement>(
          `[data-action="hero-upgrade:${kind}"]`,
        ),
        finish = section.querySelector<HTMLButtonElement>(`[data-action="hero-finish:${kind}"]`),
        hammer = section.querySelector<HTMLButtonElement>(`[data-action="hammer-hero:${kind}"]`);
      const patch = (
        btn: HTMLButtonElement | null,
        enabled: boolean,
        reason: string,
        color = 'green',
      ) => {
        if (!btn) return;
        const focused = document.activeElement === btn;
        btn.disabled = !enabled;
        for (const c of ['green', 'blue', 'stone'])
          btn.classList.toggle(c, c === (enabled ? color : 'stone'));
        if (btn.getAttribute('aria-description') !== reason)
          btn.setAttribute('aria-description', reason);
        if (focused && !enabled) this.focusHeroCard(kind);
      };
      patch(upgrade, view.canUpgrade, note, view.state === 'offer' ? 'blue' : 'green');
      setText(
        upgrade?.querySelector('[data-hero-upgrade-label]'),
        view.state === 'offer'
          ? 'Review missing resources'
          : `Upgrade to ${view.quote?.level ?? view.hero.level + 1}`,
      );
      patch(
        finish,
        view.canFinish,
        view.canFinish
          ? 'Finish this upgrade now'
          : `Need ${n(Math.max(0, view.finishCost - m.state.gems))} more gems`,
      );
      setText(
        section.querySelector('[data-hero-finish-note]'),
        view.canFinish
          ? 'Finish instantly with gems.'
          : `Need ${n(Math.max(0, view.finishCost - m.state.gems))} more gems to finish.`,
      );
      patch(
        hammer,
        view.canHammer,
        'Instant upgrade without spending resources; requires a free builder',
        'blue',
      );
      const bar = section.querySelector<HTMLProgressElement>('[data-hero-job-progress]');
      if (bar && view.hero.upgradeStart !== undefined && view.hero.upgradeEnd)
        bar.value = Math.max(
          0,
          Math.min(
            100,
            (100 * (m.clock - view.hero.upgradeStart)) /
              Math.max(1, view.hero.upgradeEnd - view.hero.upgradeStart),
          ),
        );
    }
  }
  private focusPetCard(kind: PetKind, preferredAction?: string) {
    const card = this.modalEl.querySelector<HTMLElement>(`[data-pet="${kind}"]`);
    const target =
      (preferredAction &&
        card?.querySelector<HTMLElement>(`[data-action="${preferredAction}"]:enabled`)) ||
      card?.querySelector<HTMLElement>('h2');
    if (target) {
      target.scrollIntoView({ block: 'nearest' });
      target.focus({ preventScroll: true });
    } else
      this.modalEl
        .querySelector<HTMLElement>('[data-action="close"]')
        ?.focus({ preventScroll: true });
  }
  private jumpToPet(kind: PetKind, preferredAction?: string) {
    this.petHouseJump = kind;
    const select = this.modalEl.querySelector<HTMLSelectElement>('#pet-house-jump');
    if (select) select.value = kind;
    if (preferredAction) {
      this.focusPetCard(kind, preferredAction);
      return;
    }
    const heading = this.modalEl.querySelector<HTMLElement>(`#pet-house-heading-${kind}`);
    heading?.scrollIntoView({ block: 'start' });
    heading?.focus({ preventScroll: true });
  }
  private petDeploymentText(view: ReturnType<typeof petHouseView>) {
    if (view.deployment === 'researching') return 'Unavailable for attacks while upgrading';
    if (view.deployment === 'unassigned') return 'Unassigned · choose a hero to deploy';
    if (view.deployment === 'missing-hero') return 'Assigned hero is not available';
    if (view.deployment === 'hero-upgrading') return 'Assigned hero is upgrading';
    if (view.deployment === 'benched') return 'Assigned hero is not in the battle lineup';
    return 'Ready to deploy with its hero';
  }
  private petResearchNote(view: ReturnType<typeof petHouseView>) {
    if (view.state === 'capped')
      return `Upgrade the Pet House to level ${view.nextGate} for pet level ${view.quote?.level ?? (view.level ?? 0) + 1}.`;
    if (view.state === 'maximum') return 'Maximum pet level';
    if (view.state === 'busy')
      return `${PET_DISPLAY[view.research!.kind]} is already researching. Only one pet research can run at a time.`;
    if (view.state === 'storage')
      return `Storage cannot hold the full Dark Elixir cost. Upgrade storage first.`;
    if (view.state === 'short')
      return `Need ${n(view.missing)} more Dark Elixir. Review a separate offer for ${n(view.reviewGems)} gems if you want to start now.`;
    return 'Dark Elixir and the research slot are available.';
  }
  private petResourceReviewButton(kind: PetKind, view: ReturnType<typeof petHouseView>) {
    return view.canReview
      ? button(
          `pet-resource-review:${kind}`,
          'Review missing resources',
          'game-btn blue',
          `aria-description="${html(this.petResearchNote(view))}"`,
        )
      : '';
  }
  private petResearchMarkup(kind: PetKind, view: ReturnType<typeof petHouseView>) {
    const m = this.model,
      { quote, research } = view;
    if (view.upgrading && research) {
      const book = view.books[0],
        progress = Math.max(
          0,
          Math.min(
            100,
            (100 * (m.clock - research.start)) / Math.max(1, research.end - research.start),
          ),
        );
      return `<section class="hero-upgrade pet-research-card" data-pet-research-state="working"><h3>Researching to level ${(view.level ?? 0) + 1}</h3><p>Unavailable for attacks. Upgrade completes in <b data-pet-timer>${time((research.end - m.clock) / 1000)}</b></p><progress max="100" value="${progress}" data-pet-job-progress aria-label="${html(PET_DISPLAY[kind])} research progress"></progress><div class="pet-research-actions">${button('pet-finish', `Finish ${gem} <span data-pet-gems>${view.finishCost}</span>`, `game-btn ${view.canFinish ? 'green' : 'stone'}`, `${view.canFinish ? '' : 'disabled'} aria-description="${view.canFinish ? 'Finish this pet research now' : `Need ${n(Math.max(0, view.finishCost - m.state.gems))} more gems`}"`)}${book ? button('book-pet', `${icon('BookOpen', 17)} ${html(MAGIC_ITEMS[book].name)}`, 'game-btn blue') : ''}</div><p data-pet-finish-note>${view.canFinish ? 'Finish instantly with gems.' : `Need ${n(Math.max(0, view.finishCost - m.state.gems))} more gems to finish.`}</p></section>`;
    }
    if (!quote || view.state === 'capped' || view.state === 'maximum')
      return `<section class="hero-upgrade pet-research-card" data-pet-research-state="${view.state}"><h3>Pet level</h3><p class="max-level">${html(this.petResearchNote(view))}</p></section>`;
    const hammer =
      m.magicItemCount('hammer-of-heroes') && view.canHammer
        ? button(
            `hammer-pet:${kind}`,
            `${icon('Hammer', 17)} Hammer of Heroes`,
            'game-btn blue',
            'aria-description="Instantly upgrade without a builder or Dark Elixir"',
          )
        : '';
    return `<section class="hero-upgrade pet-research-card" data-pet-research-state="${view.state}"><h3>Research to level ${quote.level}</h3><div class="pet-quote-grid"><div><small>Cost</small><b>${resource(quote.resource)} ${n(quote.cost)} ${html(GEM_TEXTS[quote.resource])}</b></div><div><small>Research time</small><b>${time(quote.seconds)}</b></div><div><small>Requirement</small><b>No builder needed</b></div></div><p class="pet-wallet">Available Dark Elixir: <b data-resource="dark">${n(view.balance)}</b> · Storage: <b data-pet-storage>${n(view.capacity)}</b></p><p data-pet-research-note role="status">${html(this.petResearchNote(view))}</p><div class="pet-research-actions">${view.state === 'busy' ? '' : button(`pet-research:${kind}`, `${resource(quote.resource)} ${n(quote.cost)} · Research to ${quote.level}`, `game-btn ${view.canResearch ? 'green' : 'stone'}`, `aria-label="Research to level ${quote.level} for ${n(quote.cost)} ${html(GEM_TEXTS[quote.resource])}" ${view.canResearch ? '' : 'disabled'} aria-description="${html(this.petResearchNote(view))}"`)}${this.petResourceReviewButton(kind, view)}${hammer}</div></section>`;
  }
  private petAssignmentMarkup(kind: PetKind, view: ReturnType<typeof petHouseView>) {
    const m = this.model,
      heroes = HERO_KINDS.filter((h) => m.heroProgress(h));
    return `<section class="pet-assignment"><h3>Assign to a hero</h3><p>${view.assigned ? `Assigned to ${html(HERO_SOURCE[view.assigned])}.` : 'No hero assigned.'} ${html(this.petDeploymentText(view))}. Each hero can carry one pet.</p>${
      heroes.length
        ? `<div class="pet-assignment-grid">${heroes
            .map((hero) => {
              const target = petAssignmentView(m, kind, hero),
                current = target.current,
                desc = target.selected
                  ? 'Already assigned to this hero.'
                  : `${target.previous ? `Move from ${HERO_SOURCE[target.previous]}. ` : ''}${target.replaced ? `Replaces ${target.replaced}, which becomes unassigned.` : 'This hero has an empty pet slot.'}`;
              return button(
                `pet-assign:${kind},${hero}`,
                `<img src="${heroPortrait(hero)}" alt=""><span><b>${html(HERO_SOURCE[hero])}</b><small>${target.selected ? 'Assigned' : current ? `Replace ${html(PET_DISPLAY[current])}` : 'Empty pet slot'}</small></span>`,
                `game-btn ${target.selected ? 'green' : 'stone'}`,
                `aria-label="${target.selected ? `Assigned ${html(PET_DISPLAY[kind])} to ${html(HERO_SOURCE[hero])}` : `Assign ${html(PET_DISPLAY[kind])} to ${html(HERO_SOURCE[hero])}`}" aria-description="${html(desc)}" ${target.canAssign ? '' : 'disabled'}`,
              );
            })
            .join('')}</div>`
        : '<p>No heroes recruited yet. Unlock a hero at the Hero Hall to assign pets.</p>'
    }${view.assigned ? button(`pet-assign:${kind},none`, 'Unassign', 'game-btn stone', `aria-description="Remove ${html(PET_DISPLAY[kind])} from ${html(HERO_SOURCE[view.assigned])}" ${m.battle ? 'disabled' : ''}`) : ''}</section>`;
  }
  private petRosterCard(kind: PetKind) {
    const m = this.model,
      house = m.petHouse!,
      view = petHouseView(m, kind),
      name = PET_DISPLAY[kind],
      heading = `id="pet-house-heading-${kind}" tabindex="-1"`;
    if (!view.owned)
      return `<section class="hero-section" data-pet="${kind}" data-pet-state="${view.state}"><article class="hero-overview"><div class="hero-portrait"><img src="${PET_PORTRAIT[kind]}" alt=""></div><div><span class="eyebrow">${view.state === 'joining' ? 'UNLOCKED' : 'LOCKED'}</span><h2 ${heading}>${html(name)}</h2><p>${view.state === 'joining' ? 'Joining your village…' : `Locked · Requires Pet House ${view.unlock}`}</p><p>${html(PET_DESCRIPTIONS[kind])}</p></div></article></section>`;
    const attributes = petAttributes(kind, view.level!),
      next = view.quote ? new Map(petAttributes(kind, view.quote.level)) : null;
    return `<section class="hero-section" data-pet="${kind}" data-pet-state="${view.state}"><article class="hero-overview"><div class="hero-portrait"><img src="${PET_PORTRAIT[kind]}" alt=""></div><div><span class="eyebrow">PET HOUSE ${house.level}</span><h2 ${heading}>${html(name)}</h2><p>Level ${view.level} / ${view.max} · Pet House cap ${view.cap}</p><p>Assigned to: <b>${view.assigned ? html(HERO_SOURCE[view.assigned]) : 'None'}</b></p><p class="pet-deployment" data-deployment="${view.deployment}">${html(this.petDeploymentText(view))}</p>${view.battleLevel > view.level! ? `<p class="pet-potion-level">Hero Potion battle level: ${view.battleLevel} when available</p>` : ''}</div></article><p class="pet-description">${html(PET_DESCRIPTIONS[kind])}</p><h3>Pet stats${next ? ` · Level ${view.level} → ${view.quote!.level}` : ''}</h3><div class="hero-stat-grid pet-stat-grid">${attributes
      .map(([label, value]) => {
        const upcoming = next?.get(label);
        return `<div><small>${html(label)}</small><b>${html(value)}${upcoming && upcoming !== value ? ` <span class="hero-stat-next">→ ${html(upcoming)}</span>` : ''}</b></div>`;
      })
      .join(
        '',
      )}</div>${this.petResearchMarkup(kind, view)}${this.petAssignmentMarkup(kind, view)}</section>`;
  }
  /** Pet House: one research at a time, exact assignments and current pet availability. */
  private pets() {
    const m = this.model,
      { house, building, state } = petHouseState(m);
    if (!house)
      return `<div class="modal-body hero-body pet-house-empty" data-pet-house-state="${state}"><div class="hero-portrait"><img src="${PET_PORTRAIT.lassi}" alt="L.A.S.S.I"></div><h2>${state === 'building' ? 'Pet House under construction' : 'Meet your future companions'}</h2><p>${state === 'building' && building ? `Unlock the first pet when construction finishes. Time left: <b data-upgrade="${building.id}">${time(((building.upgradeEnd ?? m.clock) - m.clock) / 1000)}</b>.` : `Build a Pet House at Town Hall 14 to research pets and assign one to each hero. ${state === 'locked' ? `Your Town Hall is level ${m.townhallLevel}.` : 'Find the Pet House in the Shop’s Army category.'}`}</p><p>A pet deploys with its hero and stays by its side in battle.</p>${state === 'building' && building ? button(`select-building:${building.id}`, 'Locate Pet House', 'game-btn blue') : button('shop', 'Open the shop', 'game-btn green')}</div>`;
    const pets = m.petProgress,
      research = pets.research,
      owned = PET_KINDS.filter((k) => pets.levels[k] !== undefined),
      ready = m.heroSetups().filter((h) => h.pet).length;
    return `<div class="pet-house-toolbar"><div class="pet-house-summary"><b>Pet House ${house.level}</b><span>${owned.length}/${PET_KINDS.length} unlocked · ${ready} ready</span></div><div class="pet-house-jump"><label for="pet-house-jump">Jump to pet</label><select id="pet-house-jump" aria-label="Jump to pet">${PET_KINDS.map((k) => `<option value="${k}" ${this.petHouseJump === k ? 'selected' : ''}>${html(PET_DISPLAY[k])}${pets.levels[k] === undefined ? ' · Locked' : ''}</option>`).join('')}</select>${button('pet-jump', 'View', 'game-btn stone', 'aria-label="View selected pet"')}</div></div><div class="modal-body hero-body pet-house-body" data-pet-house-state="ready"><section class="pet-house-overview"><h2>Research slot</h2>${research ? `<p>Researching ${html(PET_DISPLAY[research.kind])} to level ${(pets.levels[research.kind] ?? 0) + 1} · <b data-pet-job-left>${time((research.end - m.clock) / 1000)}</b> left.</p>${button('pet-job-jump', 'View research', 'game-btn blue')}` : '<p>No research in progress · one pet at a time, no builder needed.</p>'}${house.upgradeEnd ? `<p>Pet House upgrading to level ${house.level + 1} · <b data-upgrade="${house.id}">${time((house.upgradeEnd - m.clock) / 1000)}</b> left.</p>` : ''}<p>${resource('dark')} <b data-resource="dark">${n(m.state.dark)}</b> Dark Elixir · ${gem} <b data-resource="gems">${n(m.state.gems)}</b> gems</p>${m.boostLeft('pets') ? `<p class="pet-potion-level">Pet Potion · <b data-boost-end="${m.state.boosts!.pets!.end}">${time(m.boostLeft('pets'))}</b> left · research accelerated.</p>` : ''}${m.boostLeft('heroes') ? `<p class="pet-potion-level">Hero Potion · <b data-boost-end="${m.state.boosts!.heroes!.end}">${time(m.boostLeft('heroes'))}</b> left · pets fight at their Town Hall maximum when available.</p>` : ''}</section><section class="pet-house-overview pet-pairings"><h2>Hero companions</h2><p>One pet per hero. Only ready heroes in the selected battle lineup deploy their available pet.</p><div>${
      HERO_KINDS.filter((h) => m.heroProgress(h))
        .map((hero) => {
          const pet = pets.assigned[hero],
            view = pet ? petHouseView(m, pet) : null;
          return `<article data-pet-pairing="${hero}"><img src="${heroPortrait(hero)}" alt=""><div><b>${html(HERO_SOURCE[hero])}</b><small>${pet ? html(PET_DISPLAY[pet]) : 'No pet assigned'}${view ? ` · ${view.deployment === 'ready' ? 'Ready' : html(this.petDeploymentText(view))}` : ''}</small></div></article>`;
        })
        .join('') || '<p>No recruited heroes.</p>'
    }</div></section>${PET_KINDS.map((k) => this.petRosterCard(k)).join('')}</div>`;
  }
  private patchPetHouse() {
    const m = this.model,
      job = m.petProgress.research;
    if (job)
      setText(this.modalEl.querySelector('[data-pet-job-left]'), time((job.end - m.clock) / 1000));
    for (const card of Array.from(this.modalEl.querySelectorAll<HTMLElement>('[data-pet]'))) {
      const kind = card.dataset.pet;
      if (!validPet(kind)) continue;
      const view = petHouseView(m, kind),
        section = card.querySelector<HTMLElement>('[data-pet-research-state]');
      if (!section) continue;
      section.dataset.petResearchState = view.state;
      const research = section.querySelector<HTMLButtonElement>(
          `[data-action="pet-research:${kind}"]`,
        ),
        finish = section.querySelector<HTMLButtonElement>('[data-action="pet-finish"]'),
        actions = section.querySelector('.pet-research-actions');
      const patch = (btn: HTMLButtonElement | null, enabled: boolean, reason: string) => {
        if (!btn) return;
        const focused = document.activeElement === btn;
        btn.disabled = !enabled;
        btn.classList.toggle('green', enabled);
        btn.classList.toggle('stone', !enabled);
        if (btn.getAttribute('aria-description') !== reason)
          btn.setAttribute('aria-description', reason);
        if (focused && !enabled) this.focusPetCard(kind);
      };
      const note = this.petResearchNote(view);
      setText(section.querySelector('[data-pet-research-note]'), note);
      setText(section.querySelector('[data-pet-storage]'), n(view.capacity));
      patch(research, view.canResearch, note);
      const review = section.querySelector<HTMLButtonElement>(
        `[data-action="pet-resource-review:${kind}"]`,
      );
      if (view.canReview && !review)
        actions?.insertAdjacentHTML('beforeend', this.petResourceReviewButton(kind, view));
      else if (!view.canReview && review) {
        const focused = document.activeElement === review;
        review.remove();
        if (focused) this.focusPetCard(kind, `pet-research:${kind}`);
      } else if (review && review.getAttribute('aria-description') !== note)
        review.setAttribute('aria-description', note);
      patch(
        finish,
        view.canFinish,
        view.canFinish
          ? 'Finish this pet research now'
          : `Need ${n(Math.max(0, view.finishCost - m.state.gems))} more gems`,
      );
      setText(
        section.querySelector('[data-pet-finish-note]'),
        view.canFinish
          ? 'Finish instantly with gems.'
          : `Need ${n(Math.max(0, view.finishCost - m.state.gems))} more gems to finish.`,
      );
      const bar = section.querySelector<HTMLProgressElement>('[data-pet-job-progress]');
      if (bar && view.upgrading && job)
        bar.value = Math.max(
          0,
          Math.min(100, (100 * (m.clock - job.start)) / Math.max(1, job.end - job.start)),
        );
    }
  }
  /** Hero tabs above the forge: one loadout per hero the village has. */
  private smithTabs(action = 'blacksmith-hero') {
    const m = this.model;
    const heroes = HERO_KINDS.filter((hero) => m.heroProgress(hero));
    if (!heroes.length) return '';
    const tab = (value: HeroKind, label: string) =>
      button(
        `${action}:${value}`,
        label,
        `tab ${this.inspectedSmithHero === value ? 'active' : ''}`,
        `id="${action}-tab-${value}" role="tab" aria-selected="${this.inspectedSmithHero === value}" tabindex="${this.inspectedSmithHero === value ? 0 : -1}" aria-controls="${action}-panel"`,
      );
    return `<div class="shop-tabs" role="tablist" aria-label="Hero equipment">${heroes
      .map((hero) => tab(hero, HERO_SOURCE[hero].replace('Barbarian ', '')))
      .join('')}</div>`;
  }
  private focusEquipmentDetail() {
    const heading = this.modalEl.querySelector<HTMLElement>('#blacksmith-item-heading');
    heading?.scrollIntoView({ block: 'start' });
    heading?.focus({ preventScroll: true });
  }
  private equipmentUpgradeNote(view: ReturnType<typeof blacksmithView>) {
    return (
      view.upgradeIssue ??
      (view.gems
        ? `Missing ore costs ${n(view.gems)} gems. Review the purchase before upgrading.`
        : 'All required ore is available.')
    );
  }
  private equipmentConfirmNote(view: ReturnType<typeof blacksmithView>) {
    return (
      view.reviewIssue ??
      (view.reviewGems
        ? `Use stored ore first, then pay ${n(view.reviewGems)} gems for the missing ore.`
        : 'Your stored ore now covers the entire upgrade. No gems are needed.')
    );
  }
  private equipmentOreReview(view: ReturnType<typeof blacksmithView>) {
    if (!view.review) return '';
    return `<section class="ore-confirm-body" aria-label="Review missing ore"><h3 id="ore-review-heading" tabindex="-1">Review ore purchase</h3><p>${html(nativeItemName(view.slug))} · Reviewed level ${view.review.level} → ${view.review.level + 1}</p><div class="missing-ores">${view.reviewRows.map((row) => `<div data-review-ore="${row.kind}">${gearImage(row.kind)}<span><b data-review-missing>${n(row.missing)}</b> ${ORES[row.kind].name}<small> · Use <b data-review-used>${n(row.used)}</b> from storage</small></span><strong>${gem}<b data-review-ore-gems>${n(row.gems)}</b></strong></div>`).join('')}</div><p class="gem-balance">You have ${gem} <b data-review-wallet>${n(view.wallet)}</b> gems</p><p class="ore-review-maximum">Reviewed gem ceiling: ${n(view.review.gems)}</p><p role="status" data-ore-review-note class="${view.reviewIssue ? 'ore-insufficient' : ''}">${html(this.equipmentConfirmNote(view))}</p><div class="confirm-actions">${button('native-ore-cancel', 'Cancel', 'game-btn stone')}${button('native-ore-buy', `<span data-review-action-label>${view.reviewGems ? 'Buy & upgrade' : 'Upgrade with stored ore'}</span> ${gem} <span data-review-gems>${n(view.reviewGems)}</span>`, `game-btn ${view.canConfirm ? 'green' : 'stone'}`, `${view.canConfirm ? '' : 'disabled'} aria-description="${html(this.equipmentConfirmNote(view))}"`)}</div></section>`;
  }
  /** Native equipment for one hero: exact slot, cap, linked attributes and ore quote. */
  private nativeBlacksmith(hero: HeroKind) {
    const m = this.model,
      gear = m.gear,
      catalog = heroItems(hero),
      loadout = (gear.loadouts[hero] ?? []).filter((s) => gear.levels[s] !== undefined),
      smith = m.blacksmith;
    let slug = this.inspectedNativeItem;
    if (!catalog.includes(slug)) slug = loadout[0] ?? catalog[0] ?? '';
    this.inspectedNativeItem = slug;
    const view = blacksmithView(m, slug, this.nativeOrePurchase),
      { level, owned, rarity, cap, max, cost, unlockLevel } = view;
    const stats = nativeItemStats(slug, level ?? 1),
      attributes = equipmentAttributes(slug, level ?? 1),
      next = owned && cost ? new Map(equipmentAttributes(slug, level + 1)) : null;
    const catalogCards = catalog
      .map((s) => {
        const known = gear.levels[s],
          own = known !== undefined,
          rar = itemRarity(s),
          equipped = loadout.includes(s),
          limit = itemLevelCap(s, m.blacksmithLevel),
          badge = equipped
            ? 'Equipped'
            : own
              ? 'Available'
              : rar === 'EPIC'
                ? 'Epic · not owned'
                : `Locked · Forge ${itemUnlockBlacksmith(s)}`;
        return button(
          `native-item:${s}`,
          `<span class="equipment-badge">${html(badge)}</span>${nativeItemImage(s)}<strong>${html(nativeItemName(s))}</strong><span class="equipment-level">${own ? `Level ${known} / ${itemMaxLevel(s)}${known < itemMaxLevel(s) && known >= limit && smith ? ' · At cap' : ''}` : rar}</span>`,
          `equipment-card ${s === slug ? 'selected' : ''}`,
          `data-item-state="${equipped ? 'equipped' : own ? 'owned' : rar === 'EPIC' ? 'epic' : 'locked'}" aria-pressed="${s === slug}"`,
        );
      })
      .join('');
    const lock = smith
      ? ''
      : `<div class="equipment-locked">${icon('LockKeyhole', 20)}<span>${view.building?.constructing ? `Blacksmith under construction · <b data-upgrade="${view.building.id}">${time(((view.building.upgradeEnd ?? m.clock) - m.clock) / 1000)}</b> left. Equipment upgrades unlock when it finishes.` : `Build a Blacksmith at Town Hall 8 to equip and upgrade items. ${m.heroProgress(hero) ? 'Your default equipment is ready for battle.' : 'Recruit a hero to use equipment in battle.'}`}</span>${view.building?.constructing ? button(`select-building:${view.building.id}`, 'Locate Blacksmith', 'game-btn blue') : button('shop', 'Shop', 'game-btn green')}</div>`;
    const entries = attributes
      .map(([label, value]) => {
        const after = next?.get(label) ?? value;
        return `<tr><td>${html(label)}</td><td>${html(value)}</td>${next ? `<td class="${after !== value ? 'better' : ''}">${html(after)}</td>` : ''}</tr>`;
      })
      .join('');
    const equips = owned
      ? `<section class="equipment-equip"><span class="equipped-label">${view.equippedSlot >= 0 ? `${icon('Check', 18)} Equipped in slot ${view.equippedSlot + 1}` : 'Not currently equipped'}</span><div>${[
          0, 1,
        ]
          .filter((slot) => slot !== view.equippedSlot)
          .map((slot) =>
            button(
              `native-equip:${slug},${slot}`,
              view.equippedSlot >= 0 ? `Move to slot ${slot + 1}` : `Equip in slot ${slot + 1}`,
              'game-btn blue',
              `${view.canEquip ? '' : 'disabled'} aria-description="${html(view.slots[slot] ? `Replace ${nativeItemName(view.slots[slot])}${view.equippedSlot >= 0 ? ' by exchanging slots' : ''}` : 'Equip in the empty slot')}"`,
            ),
          )
          .join('')}</div></section>`
      : '';
    const epic =
      !owned && rarity === 'EPIC'
        ? `<div class="equipment-upgrade" data-equipment-state="epic"><div><b>Buy for ${gem} ${n(EPIC_ITEM_GEMS)}</b><p>Permanent level 1 unlock · Instant</p><p data-epic-note>${html(view.epicIssue ?? 'Available for purchase with gems.')}</p></div>${button(`epic-buy:${slug}`, 'Buy Epic equipment', `game-btn ${view.canBuyEpic ? 'green' : 'stone'}`, view.canBuyEpic ? '' : 'disabled')}</div>`
        : '';
    const upgrade =
      owned && cost
        ? `<section class="equipment-upgrade blacksmith-upgrade" data-equipment-state="${view.state}"><h3>Upgrade to level ${level + 1}</h3><p>Instant · No builder needed</p><div class="equipment-cost">${view.rows.map((row) => `<div data-cost-ore="${row.kind}" class="${row.missing ? 'short' : ''}">${gearImage(row.kind)}<span><b>${n(row.required)} ${ORES[row.kind].name}</b><small>Available: <b data-cost-held>${n(row.held)}</b> · Missing: <b data-cost-missing>${n(row.missing)}</b></small></span></div>`).join('')}</div><p role="status" data-upgrade-note>${html(this.equipmentUpgradeNote(view))}</p>${button(`native-upgrade:${slug},${level}`, `${icon('ArrowBigUp', 18)} <span data-upgrade-label>${view.gems ? 'Review missing ore' : 'Upgrade'}</span>`, `game-btn ${view.canUpgrade && !view.review ? (view.gems ? 'blue' : 'green') : 'stone'}`, `${view.canUpgrade && !view.review ? '' : 'disabled'} aria-description="${html(this.equipmentUpgradeNote(view))}"`)}</section>`
        : owned
          ? `<p class="max-level" data-equipment-state="maximum">Maximum item level</p>`
          : '';
    return `<div class="blacksmith-toolbar"><div class="blacksmith-overview"><b>${smith ? `Blacksmith ${smith.level}` : 'Equipment preview'}</b><span>${gem} <b data-smith-gems>${n(m.state.gems)}</b> gems${smith?.upgradeEnd ? ` · Upgrading to ${smith.level + 1}` : ''}</span></div><div class="ore-wallet" aria-label="Ore storage">${ORE_KEYS.map((k) => `<div class="ore-balance ${k}">${gearImage(k)}<span>${ORES[k].name}<b data-ore-held="${k}">${n(m.ores[k])}</b><small> / <span data-ore-cap="${k}">${n(m.oreCapacity[k])}</span></small></span></div>`).join('')}</div>${this.smithTabs()}</div><div class="modal-body blacksmith-body"><div${m.heroProgress(hero) ? ` id="blacksmith-hero-panel" role="tabpanel" aria-labelledby="blacksmith-hero-tab-${hero}"` : ''}>${lock}<div class="king-loadout"><img class="loadout-portrait" src="${heroPortrait(hero)}" alt=""><div class="loadout-label"><span class="eyebrow">${HERO_SOURCE[hero].toUpperCase()}</span><h2>Equipped abilities</h2><p>Active items trigger together when the hero uses their ability. Passive effects work while deployed.</p></div><div class="equipment-slots">${[
      0, 1,
    ]
      .map((slot) => {
        const equipped = loadout[slot];
        return equipped
          ? button(
              `native-slot:${equipped}`,
              `${nativeItemImage(equipped)}<span>Slot ${slot + 1}<b>${html(nativeItemName(equipped))}</b><small>Level ${gear.levels[equipped]}</small></span>`,
              'equipment-slot',
              `aria-label="Slot ${slot + 1}: ${html(nativeItemName(equipped))}, level ${gear.levels[equipped]}"`,
            )
          : `<span class="equipment-slot" aria-label="Slot ${slot + 1}: empty">Slot ${slot + 1}<b>Empty</b></span>`;
      })
      .join(
        '',
      )}</div></div><h3 class="equipment-catalog-title">${html(HERO_SOURCE[hero])} equipment · ${catalog.filter((s) => gear.levels[s] !== undefined).length}/${catalog.length} owned</h3><div class="equipment-catalog" role="group" aria-label="${html(HERO_SOURCE[hero])} equipment">${catalogCards}</div><section class="equipment-detail" aria-label="${html(nativeItemName(slug))} details" data-equipment-slug="${slug}"><div class="equipment-detail-heading">${nativeItemImage(slug)}<div><span class="eyebrow">${rarity} · ${stats.passive ? 'PASSIVE' : 'ACTIVE ABILITY'}</span><h2 id="blacksmith-item-heading" tabindex="-1">${html(nativeItemName(slug))}</h2><p>${owned ? `Level ${level} / ${max} · Blacksmith cap ${cap}` : rarity === 'COMMON' ? `Requires Blacksmith level ${unlockLevel}` : 'Epic item · Not owned'}</p></div></div>${button('equipment-catalog-back', 'Back to catalog', 'game-btn stone', 'aria-label="Back to equipment catalog"')}<p class="equipment-description">${html(EQUIPMENT_DESCRIPTIONS[slug] ?? 'Equipment attributes at the inspected level.')}</p><table class="equipment-stats"><thead><tr><th>Attribute</th><th>${owned ? `Level ${level}` : 'Level 1'}</th>${next ? `<th>Level ${level + 1}</th>` : ''}</tr></thead><tbody>${entries}</tbody></table>${equips}${epic}${upgrade}${this.equipmentOreReview(view)}</section></div><p class="ore-source-note">Ore comes from the Star Bonus (collect it under Achievements), and missing ore can be purchased with gems during an upgrade. Hero’s Journey quests (Hero Hall, Town Hall 7+) open Ore Chests. Clan War rewards are not available in this village.</p></div>`;
  }
  private patchBlacksmith() {
    const m = this.model,
      slug = this.inspectedNativeItem;
    if (!validItem(slug)) return;
    const view = blacksmithView(m, slug, this.nativeOrePurchase);
    for (const k of ORE_KEYS) {
      setText(this.modalEl.querySelector(`[data-ore-held="${k}"]`), n(m.ores[k]));
      setText(this.modalEl.querySelector(`[data-ore-cap="${k}"]`), n(m.oreCapacity[k]));
    }
    setText(this.modalEl.querySelector('[data-smith-gems]'), n(view.wallet));
    for (const row of view.rows) {
      const card = this.modalEl.querySelector<HTMLElement>(`[data-cost-ore="${row.kind}"]`);
      card?.classList.toggle('short', row.missing > 0);
      setText(card?.querySelector('[data-cost-held]'), n(row.held));
      setText(card?.querySelector('[data-cost-missing]'), n(row.missing));
    }
    for (const row of view.reviewRows) {
      const extra = this.modalEl.querySelector<HTMLElement>(`[data-review-ore="${row.kind}"]`);
      setText(extra?.querySelector('[data-review-missing]'), n(row.missing));
      setText(extra?.querySelector('[data-review-used]'), n(row.used));
      setText(extra?.querySelector('[data-review-ore-gems]'), n(row.gems));
    }
    const upgrade = this.modalEl.querySelector<HTMLButtonElement>(
      `[data-action="native-upgrade:${slug},${view.level}"]`,
    );
    const update = (
      control: HTMLButtonElement | null,
      enabled: boolean,
      color: string,
      reason?: string,
    ) => {
      if (!control) return;
      const focused = document.activeElement === control;
      control.disabled = !enabled;
      for (const c of ['green', 'blue', 'stone'])
        control.classList.toggle(c, c === (enabled ? color : 'stone'));
      if (reason && control.getAttribute('aria-description') !== reason)
        control.setAttribute('aria-description', reason);
      if (focused && !enabled) {
        const fallback =
          this.modalEl.querySelector<HTMLElement>('[data-action="native-ore-cancel"]') ??
          this.modalEl.querySelector<HTMLElement>('#blacksmith-item-heading');
        fallback?.focus({ preventScroll: true });
      }
    };
    const note = this.equipmentUpgradeNote(view);
    setText(
      this.modalEl.querySelector('[data-upgrade-label]'),
      view.gems ? 'Review missing ore' : 'Upgrade',
    );
    setText(this.modalEl.querySelector('[data-upgrade-note]'), note);
    update(upgrade, view.canUpgrade && !view.review, view.gems ? 'blue' : 'green', note);
    const state = this.modalEl.querySelector<HTMLElement>('.blacksmith-upgrade');
    if (state) state.dataset.equipmentState = view.state;
    const epicNote = view.epicIssue ?? 'Available for purchase with gems.';
    setText(this.modalEl.querySelector('[data-epic-note]'), epicNote);
    update(
      this.modalEl.querySelector<HTMLButtonElement>(`[data-action="epic-buy:${slug}"]`),
      view.canBuyEpic,
      'green',
      epicNote,
    );
    if (view.review) {
      const reviewNote = this.equipmentConfirmNote(view),
        status = this.modalEl.querySelector<HTMLElement>('[data-ore-review-note]');
      status?.classList.toggle('ore-insufficient', !!view.reviewIssue);
      setText(status, reviewNote);
      setText(this.modalEl.querySelector('[data-review-wallet]'), n(view.wallet));
      setText(this.modalEl.querySelector('[data-review-gems]'), n(view.reviewGems));
      setText(
        this.modalEl.querySelector('[data-review-action-label]'),
        view.reviewGems ? 'Buy & upgrade' : 'Upgrade with stored ore',
      );
      update(
        this.modalEl.querySelector<HTMLButtonElement>('[data-action="native-ore-buy"]'),
        view.canConfirm,
        'green',
        reviewNote,
      );
    }
  }
  /**
   * Every hero's equipment, King included, is the native `gear` record the battles carry. With
   * no hero yet, the King's items preview what the forge will work on.
   */
  private blacksmith() {
    const m = this.model;
    const hero = m.heroProgress(this.inspectedSmithHero)
      ? this.inspectedSmithHero
      : (HERO_KINDS.find((kind) => m.heroProgress(kind)) ?? 'king');
    this.inspectedSmithHero = hero;
    return this.nativeBlacksmith(hero);
  }
  private jumpToProgressionTier(tier: number) {
    if (this.panel !== 'progression' || !Number.isInteger(tier) || tier < 0 || tier > MAX_TOWNHALL)
      return;
    const body = this.modalEl.querySelector<HTMLElement>('.progression-body');
    if (!body) return;
    this.progressionJump = tier;
    const jump = this.modalEl.querySelector<HTMLSelectElement>('#progression-jump');
    if (jump) jump.value = String(tier);
    if (!tier) {
      body.scrollTop = 0;
      body.querySelector<HTMLElement>('#progression-overview-heading')?.focus({ preventScroll: true });
      return;
    }
    const card = body.querySelector<HTMLElement>(`#progression-tier-${tier}`);
    if (!card) return;
    body.scrollTop += card.getBoundingClientRect().top - body.getBoundingClientRect().top - 6;
    card.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  }
  private progressionOverview(view = townHallOverview(this.model)) {
    const m = this.model,
      hall = m.townhall;
    this.progressionOverviewKey = JSON.stringify(view);
    const next = view.next;
    const quote = next
      ? `<div class="progression-quote"><b>Town Hall ${next}</b><span>${resource('gold')} ${n(view.cost)} Gold</span><span>${icon('Clock3', 15)} ${time(view.seconds)}</span></div>`
      : '<p class="progression-max">Maximum Town Hall tier reached.</p>';
    const status =
      view.active && hall
        ? `<p class="progression-status" data-progression-state="running">${icon('Hammer', 16)} <span><b>${html(view.improving ? view.active : `Upgrading to Town Hall ${next}`)}</b> · <span data-upgrade="${hall.id}">${time((view.jobEnd! - m.clock) / 1000)}</span> left</span></p>${hall.upgradeStart !== undefined ? `<progress data-progression-progress max="100" value="${this.contextJobProgress(hall)}" aria-label="Town Hall job progress"></progress>` : ''}`
        : next
          ? `<p class="progression-status" data-progression-state="${view.blocker || view.merge ? 'blocked' : 'ready'}">${view.blocker || view.merge ? icon('LockKeyhole', 16) : icon('Check', 16)} <span>${html(view.blocker ?? view.merge ?? 'Ready to upgrade.')} ${view.blocker && view.merge ? html(view.merge) : ''} ${view.funding ? html(view.funding) : ''}</span></p><p class="progression-builder-fact">${icon('Hammer', 15)} ${view.free} ${view.free === 1 ? 'builder' : 'builders'} free</p>`
          : '';
    const actual = view.extra.length
      ? `<p class="progression-actual">Your village's current merge-adjusted allowances: ${view.extra.map(({ kind, count }) => `${html(BUILDINGS[kind].name)} ${n(count)}`).join(' · ')}.</p>`
      : '';
    return `<div class="progression-overview-head"><img src="${hudAsset('townhall', view.level)}" alt=""><div><span class="eyebrow">YOUR VILLAGE</span><h2 id="progression-overview-heading" tabindex="-1">Current Town Hall ${view.level}</h2><p>Explore the buildings, army and abilities that each tier makes available.</p></div></div>${quote}${status}${actual}${hall ? button(`select-building:${hall.id}`, `${icon('LocateFixed', 17)} View Town Hall`, 'game-btn blue progression-locate', 'aria-label="Locate your Town Hall in the village"') : ''}`;
  }
  private progressionBuildingRow(change: TierBuildingChange) {
    const { kind, before, after, merged, consumed } = change;
    const countChanged = before.count !== after.count;
    const capChanged = before.level !== after.level;
    const quantity = !after.count
      ? 'No standalone allowance'
      : !before.count
        ? `Unlock · Up to ${n(after.count)}`
        : countChanged
          ? `Allowance ${n(before.count)} → ${n(after.count)}`
          : `Up to ${n(after.count)}`;
    const level = after.level
      ? before.level && capChanged
        ? `Level cap ${before.level} → ${after.level}`
        : `Level cap ${after.level}`
      : '';
    const merge = consumed
      ? 'Consumed by the Town Hall upgrade'
      : merged && (!before.count || before.count < after.count) && isMergedKind(kind)
        ? `Create by merging ${mergeInputs(kind)
            .map(
              (input) =>
                `${input.geared ? 'geared ' : ''}level ${input.level} ${BUILDINGS[input.kind].name}`,
            )
            .join(' + ')}`
        : '';
    const base =
      before.baseCount !== after.baseCount &&
      (before.baseCount !== before.count || after.baseCount !== after.count)
        ? `Base allowance ${before.baseCount} → ${after.baseCount} before merges`
        : '';
    return `<span class="progression-unlock" data-progression-kind="${kind}" data-entry-count="${after.count}" data-level-cap="${after.level}" data-base-count="${after.baseCount}"><img src="${hudAsset(kind, after.level || before.level || 1)}" alt=""><span><b>${html(BUILDINGS[kind].name)}</b><small>${quantity}${level ? ` · ${level}` : ''}</small>${merge ? `<small class="progression-merge-note">${html(merge)}</small>` : ''}${base ? `<small>${base}</small>` : ''}</span></span>`;
  }
  private progressionTierCard(tier: TownHallTier) {
    const m = this.model,
      th = tier.level,
      current = m.townhallLevel;
    const state =
      th === current
        ? 'current'
        : th < current
          ? 'reached'
          : th === current + 1
            ? 'next'
            : 'future';
    const badge =
      state === 'current'
        ? 'Current tier'
        : state === 'reached'
          ? 'Reached'
          : state === 'next'
            ? m.townhall?.upgradeEnd && !m.townhall.improving
              ? 'Upgrade in progress'
              : 'Next tier'
            : 'Future tier';
    const quote =
      th === 1
        ? 'Starting tier'
        : `${resource('gold')} ${n(tier.cost)} Gold · ${icon('Clock3', 13)} ${time(tier.seconds)}`;
    const requirements = [
      ...(tier.requiredHero
        ? [
            `Complete Hero Hall level ${heroUnlockHall(tier.requiredHero)} to unlock ${HERO_SOURCE[tier.requiredHero]} before advancing.`,
          ]
        : []),
      ...tier.requiredMerges.map(
        (v) => `Complete ${v.count} ${BUILDINGS[v.kind].name} ${v.count === 1 ? 'merge' : 'merges'}.`,
      ),
      ...tier.consumed.map(
        (v) =>
          `This upgrade permanently merges level ${v.level} ${BUILDINGS[v.kind].name} into the Town Hall.`,
      ),
    ];
    const tile = (family: string, kind: string, name: string, src: string, detail: string) =>
      `<span class="progression-unlock" data-progression-family="${family}" data-progression-entity="${kind}"><img src="${src}" alt=""><span><b>${html(name)}</b><small>${html(detail)}</small></span></span>`;
    const group = (name: string, rows: string) =>
      rows
        ? `<section class="progression-group"><h3>${name}</h3><div class="progression-grid">${rows}</div></section>`
        : '';
    const buildings = tier.buildings.map((v) => this.progressionBuildingRow(v)).join('');
    const army =
      tier.troops
        .filter((v) => !v.original)
        .map((v) =>
          tile(
            'troop',
            v.kind,
            TROOPS[v.kind].name,
            hudAsset(v.kind),
            `Requires ${BUILDINGS[v.facility].name} ${v.level}`,
          ),
        )
        .join('') +
      tier.spells
        .map((v) =>
          tile(
            'spell',
            v.kind,
            SPELLS[v.kind].name,
            hudAsset(v.kind),
            `Requires ${BUILDINGS[v.facility].name} ${v.level}`,
          ),
        )
        .join('');
    const supers = tier.troops
      .filter((v) => v.original)
      .map((v) =>
        tile(
          'super',
          v.kind,
          TROOPS[v.kind].name,
          hudAsset(v.kind),
          `Boost · Requires ${TROOPS[v.original!].name} level ${v.minimum}`,
        ),
      )
      .join('');
    const heroes = tier.heroes
      .map((v) =>
        tile(
          'hero',
          v.kind,
          HERO_SOURCE[v.kind],
          heroRosterIcon(v.kind),
          v.before
            ? `Level cap ${v.before} → ${v.after}`
            : `Unlock · Hero Hall ${v.hall} · Level cap ${v.after}`,
        ),
      )
      .join('');
    const pets = tier.pets
      .map((v) =>
        tile(
          'pet',
          v.kind,
          PET_DISPLAY[v.kind],
          petRosterIcon(v.kind),
          v.before
            ? `Level cap ${v.before} → ${v.after}`
            : `Unlock · Pet House ${v.house} · Level cap ${v.after}`,
        ),
      )
      .join('');
    const milestones = [
      ...(tier.slotsAfter > tier.slotsBefore
        ? [
            `${tier.slotsAfter} hero ${tier.slotsAfter === 1 ? 'slot' : 'slots'} with the upgraded Hero Hall`,
          ]
        : []),
      ...(tier.weaponLevels && tier.weaponChanged
        ? [
            `${th === 17 ? 'Inferno Artillery' : 'Town Hall defense'} · Weapon level cap ${tier.weaponLevels}`,
          ]
        : []),
      ...(tier.guardians ? ['Choose a Town Hall Guardian: Longshot, Smasher or Logger'] : []),
    ];
    return `<article id="progression-tier-${th}" class="progression-tier ${state === 'current' ? 'current' : ''}" data-tier="${th}" data-tier-state="${state}" aria-labelledby="progression-heading-${th}"><header class="progression-tier-head"><img src="${hudAsset('townhall', th)}" alt=""><div><span class="progression-tier-badge">${badge}</span><h2 id="progression-heading-${th}" tabindex="-1">Town Hall ${th}${state === 'current' ? ' · Current' : ''}</h2><p>${quote}</p></div></header>${requirements.length ? `<section class="progression-requirements"><h3>Before upgrading</h3><ul>${requirements.map((r) => `<li>${html(r)}</li>`).join('')}</ul></section>` : ''}${milestones.length ? `<section class="progression-milestones"><h3>New abilities</h3><ul>${milestones.map((v) => `<li>${html(v)}</li>`).join('')}</ul></section>` : ''}${group('Buildings and limits', buildings)}${group('Army unlocks', army)}${group('Super Troop boosts', supers)}${group('Hero progression', heroes)}${group('Pet progression', pets)}</article>`;
  }
  private progression() {
    const m = this.model,
      current = m.townhallLevel;
    this.progressionLadder ??= townHallLadder(m);
    return `<div class="progression-nav"><label for="progression-jump"><span>Jump to</span><select id="progression-jump"><option value="0" ${this.progressionJump === 0 ? 'selected' : ''}>Village overview</option>${Array.from({ length: MAX_TOWNHALL }, (_, i) => `<option value="${i + 1}" ${this.progressionJump === i + 1 ? 'selected' : ''}>Town Hall ${i + 1}${i + 1 === current ? ' (current)' : ''}</option>`).join('')}</select></label>${button('progression-current', `${icon('LocateFixed', 16)} Current`, 'game-btn blue', `aria-label="Jump to current Town Hall ${current}"`)}${button('progression-next', `Next ${icon('ChevronRight', 16)}`, 'game-btn stone', `aria-label="${current < MAX_TOWNHALL ? `Jump to Town Hall ${current + 1}` : 'No next Town Hall tier'}" ${current >= MAX_TOWNHALL ? 'disabled' : ''}`)}</div><div class="modal-body progression-body"><section class="progression-overview" data-progression-overview>${this.progressionOverview()}</section><p class="progression-guide-note">Building limits are the entry allowances for each tier after earlier required merges. New merges can reduce the standalone limits. Army and hero unlocks still require their indicated facilities.</p>${this.progressionLadder.map((tier) => this.progressionTierCard(tier)).join('')}</div>`;
  }
  private updateProgressionOverview() {
    const el = this.modalEl.querySelector<HTMLElement>('[data-progression-overview]');
    if (!el) return false;
    const view = townHallOverview(this.model),
      key = JSON.stringify(view);
    if (key !== this.progressionOverviewKey) {
      const focused = el.contains(document.activeElement),
        mark = focused ? focusMark(document.activeElement) : null;
      el.innerHTML = this.progressionOverview(view);
      restoreFocusMark(mark);
      if (focused && !el.contains(document.activeElement))
        this.modalEl
          .querySelector<HTMLElement>('[data-action="close"]')
          ?.focus({ preventScroll: true });
      return true;
    }
    const progress = el.querySelector<HTMLProgressElement>('[data-progression-progress]');
    const hall = this.model.townhall;
    if (progress && hall && progress.value !== this.contextJobProgress(hall))
      progress.value = this.contextJobProgress(hall);
    return false;
  }
  /** Army catalog search and filters; kept while the drawer is closed and reopened. */
  /** Last selected building in each Builder menu group, keyed by kind and level. */
  private builderLastSelection = new Map<string, number>();
  /** The Treasure pack waiting for its confirmation. */
  private treasureConfirm: TreasureReview | null = null;
  private armyFilter = { query: '', show: 'all' as ArmyShow, family: 'all' as ArmyFamily };
  private armyFilters() {
    const f = this.armyFilter;
    const option = (value: string, label: string, current: string) =>
      `<option value="${value}"${value === current ? ' selected' : ''}>${label}</option>`;
    return `<div class="army-filters" role="search"><input id="army-search" type="search" placeholder="Search" aria-label="Search troops and spells" maxlength="40" autocomplete="off" value="${html(f.query)}"><select id="army-show" aria-label="Army availability">${option('all', 'All', f.show)}${option('unlocked', 'Unlocked', f.show)}${option('ready', 'Prepared', f.show)}</select><select id="army-family" aria-label="Army family">${option('all', 'Any family', f.family)}${option('elixir', 'Elixir', f.family)}${option('dark', 'Dark', f.family)}${option('super', 'Super', f.family)}${option('siege', 'Siege', f.family)}${option('spells', 'Spells', f.family)}</select></div>`;
  }
  /** Whether a catalog tile passes the Army drawer's search and filters. */
  private armyShown(kind: TroopKind | SpellKind, spell: boolean, queryNorm?: string, unlockedOverride?: boolean) {
    const m = this.model,
      f = this.armyFilter;
    if (f.family !== 'all') {
      if (spell ? f.family !== 'spells' : troopFamily(kind as TroopKind) !== f.family)
        return false;
    }
    const query =
      queryNorm !== undefined
        ? queryNorm
        : f.query
          ? f.query.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
          : '';
    if (query) {
      const name = (spell ? SPELLS[kind as SpellKind] : TROOPS[kind as TroopKind]).name;
      if (
        !name
          .toLowerCase()
          .replace(/[^\p{L}\p{N}]/gu, '')
          .includes(query)
      )
        return false;
    }
    if (f.show === 'ready') {
      const ready = spell
        ? m.state.spells[kind as SpellKind] > 0
        : m.state.army[kind as TroopKind] > 0;
      if (!ready) return false;
    } else if (f.show === 'unlocked') {
      const unlocked =
        unlockedOverride !== undefined
          ? unlockedOverride
          : spell
            ? m.spellUnlocked(kind as SpellKind)
            : m.troopUnlocked(kind as TroopKind);
      if (!unlocked) return false;
    }
    return true;
  }
  private resetArmyScroll() {
    this.drawerEl.querySelector('.army-strip')?.scrollTo(0, 0);
  }
  private armyCapacityView(kind: 'troops' | 'spells', limitOverride?: number) {
    const m = this.model;
    const amount =
      kind === 'troops' ? m.armySize + m.queuedSize : m.spellHousing + m.queuedSpellHousing;
    const limit =
      limitOverride !== undefined ? limitOverride : kind === 'troops' ? m.capacity : m.spellCapacity;
    const meter = capacityPresentation(amount, limit);
    const spaces = (count: number) => `${count} ${count === 1 ? 'space' : 'spaces'}`;
    const description =
      meter.state === 'unavailable'
        ? kind === 'troops'
          ? 'No completed Army Camp'
          : 'No spell housing available'
        : meter.state === 'over-capacity'
          ? `${spaces(amount - limit)} over capacity; prepared units are retained`
          : meter.state === 'full'
            ? 'Housing full'
            : `${spaces(limit - amount)} free`;
    return {
      amount,
      limit,
      meter,
      description,
      label: `Show ${kind}, ${amount} of ${limit} housing spaces`,
    };
  }
  private armyCapacityButton(kind: 'troops' | 'spells', limitOverride?: number) {
    const { amount, limit, meter, description, label } = this.armyCapacityView(kind, limitOverride);
    const name = kind === 'troops' ? 'Troops' : 'Spells';
    return button(
      `army-jump:${kind}`,
      `${icon(kind === 'troops' ? 'Tent' : 'Sparkles', 17)}<span>${name}<b>${amount}/${limit}</b></span>`,
      'army-category',
      `data-army-capacity="${kind}" aria-label="${label}" aria-description="${description}" title="${description}" data-capacity-state="${meter.state}" style="--capacity-used:${pct(meter.percent)}"`,
    );
  }
  private buildDrawerParts(): DrawerParts | null {
    if (!this.drawerPanel || this.model.battle) return null;
    const titles = { shop: 'Shop', army: 'Army' };
    const body: Pick<DrawerParts, 'body' | 'items' | 'foot' | 'fills'> & {
      capTroops?: number;
      capSpells?: number;
    } = this.drawerPanel === 'shop' ? this.shop() : this.army();
    if (this.drawerPanel === 'shop')
      body.body = body.body.replace(
        '>',
        ` id="shop-category-panel" role="tabpanel" aria-labelledby="shop-tab-${this.tab.toLowerCase()}">`,
      );
    const head = `<header class="drawer-head${this.drawerPanel === 'army' ? ' army-head' : ''}"><h2 tabindex="-1">${titles[this.drawerPanel]}</h2>${this.drawerPanel === 'shop' ? `<div class="shop-tabs" role="tablist" aria-label="Building category">${['All', 'Resources', 'Army', 'Defenses', 'Traps', DECORATION_TEXTS.shopTab, GEM_TEXTS.treasureTab].map((t) => button(`tab:${t}`, t, `tab ${this.tab === t ? 'active' : ''}`, `id="shop-tab-${t.toLowerCase()}" role="tab" aria-selected="${this.tab === t}" tabindex="${this.tab === t ? 0 : -1}" aria-controls="shop-category-panel"`)).join('')}</div>` : `<nav class="army-categories" aria-label="Army catalog">${this.armyCapacityButton('troops', body.capTroops)}${this.armyCapacityButton('spells', body.capSpells)}</nav>${this.armyFilters()}`}<button class="square-btn small close-btn" data-action="close-drawer" aria-label="Close">${icon('X', 22)}</button></header>`;
    const open = `<section class="drawer-sheet" data-drawer="${this.drawerPanel}" aria-label="${titles[this.drawerPanel]}">`;
    return {
      open,
      head,
      body: body.body,
      items: body.items,
      foot: body.foot,
      fills: body.fills,
    };
  }
  /** Resource and builder shortcuts reveal the matching card, not the previous category offset. */
  private revealShopTile(selector: string) {
    const strip = this.drawerEl.querySelector<HTMLElement>('.shop-strip');
    const tile = strip?.querySelector(selector)?.closest('.shop-tile');
    if (!strip || !tile) return;
    const padding = parseFloat(getComputedStyle(strip).paddingLeft);
    strip.scrollLeft +=
      tile.getBoundingClientRect().left - strip.getBoundingClientRect().left - padding;
  }
  private shopResourceName(kind: 'gold' | 'elixir' | 'dark' | 'gems') {
    return kind === 'gems' ? 'gems' : GEM_TEXTS[kind];
  }
  /** Decorations use the same wallet restrictions, but do not need a builder. */
  private decorationShop() {
    const m = this.model;
    const cards = DECORATION_KINDS.map((k) => {
      const d = DECORATIONS[k],
        owned = m.decorationCount(k),
        stashed = m.stashedDecorations[k] ?? 0;
      const locked = !stashed && m.chiefLevel < d.chiefLevel;
      const full = !stashed && owned >= d.max;
      const { state, canPurchase } = shopPurchasePresentation({
        locked,
        full,
        resource: d.resource,
        balance: m.state[d.resource],
        cost: stashed ? 0 : d.cost,
        capacity: d.resource === 'gems' ? Infinity : m.resourceCap(d.resource),
      });
      const shortage =
        state === 'storage'
          ? 'Upgrade storage'
          : state === 'short'
            ? `Need ${this.shopResourceName(d.resource)}`
            : '';
      const reason = locked
        ? `Requires Chief level ${d.chiefLevel}`
        : full
          ? 'Decoration limit reached'
          : state === 'storage'
            ? 'Upgrade storage to afford this decoration'
            : shortage || 'Available to place';
      const label = stashed
        ? `${icon('Move', 13)} Place · free`
        : locked
          ? `${icon('LockKeyhole', 13)} Level ${d.chiefLevel}`
          : full
            ? 'At limit'
            : `${resource(d.resource)} ${n(d.cost)}`;
      const actionName = stashed
        ? `Place stored ${d.name} for free`
        : locked
          ? `${d.name}: requires Chief level ${d.chiefLevel}`
          : full
            ? `${d.name}: at limit`
            : `Place ${d.name} for ${n(d.cost)} ${d.resource === 'gems' ? 'Gems' : GEM_TEXTS[d.resource]}`;
      return `<article class="shop-tile decoration-tile ${locked || full ? 'unavailable' : ''}" data-shop-state="${state}" data-decoration="${k}"><div class="shop-tile-art"><img src="/${d.art.path}" alt="" draggable="false"></div><h3>${d.name}</h3><small class="shop-count"><span>${owned}/${d.max}</span>${stashed ? `<span>${stashed} in Shop</span>` : shortage ? `<span>${shortage}</span>` : ''}</small>${button(`decoration:${k}`, label, `game-btn ${state === 'ready' ? 'green' : 'stone'} shop-buy`, `${canPurchase ? '' : 'disabled'} aria-label="${html(actionName)}" aria-description="${html(reason)}" title="${html(reason)}"`)}</article>`;
    });
    return {
      body: '<div class="drawer-body shop-strip">',
      items: cards,
      foot: `<footer class="drawer-foot">${icon('Sparkles', 16)} Purely ornamental · no builder needed <span>Decorations may also stand on the outer edge</span></footer>`,
    };
  }
  /** The client's Treasure: each resource the village stores in three packs, bought with gems. */
  private treasureShop() {
    const m = this.model;
    const cards = TREASURE_PACKS.filter((p) => m.resourceCap(p.resource) > 0).map((p) => {
      const pack = m.resourcePack(p.resource, p.share),
        blocked = !!pack.issue && pack.issue !== GEM_TEXTS.notEnoughGems;
      const name = this.shopResourceName(p.resource);
      const reason = blocked
        ? GEM_TEXTS.packLocked
        : pack.issue
          ? 'Not enough gems'
          : 'Available to purchase';
      return `<article class="shop-tile treasure-tile ${blocked ? 'unavailable' : ''}" data-shop-state="${blocked ? 'storage' : pack.issue ? 'short' : 'ready'}" data-pack="${p.resource}-${p.share}"><div class="shop-tile-art"><img src="/${p.art.path}" alt="" draggable="false" width="${p.art.width}" height="${p.art.height}"></div><h3>${html(p.name)}</h3><small class="shop-count"><span>${name}</span><span>${pack.amount ? `+${n(pack.amount)}` : '—'}</span></small>${button(`treasure-pack:${p.resource},${p.share}`, blocked ? 'No space' : `${gem} ${n(pack.gems)}${pack.issue ? '<span class="shop-price-note">Need gems</span>' : ''}`, `game-btn ${pack.issue ? 'stone' : 'green'} shop-buy`, `${blocked ? 'disabled' : ''} aria-label="${html(p.name)}: ${pack.amount ? `${n(pack.amount)} ${name} for ${n(pack.gems)} gems` : `${name}: ${html(GEM_TEXTS.packLocked)}`}" aria-description="${html(reason)}" title="${html(reason)}"`)}</article>`;
    });
    return {
      body: '<div class="drawer-body shop-strip">',
      items: cards,
      foot: `<footer class="drawer-foot">${gem} ${n(m.state.gems)} gems <span>Packs fill your storages at once</span></footer>`,
    };
  }
  private shop() {
    const m = this.model;
    if (this.tab === DECORATION_TEXTS.shopTab) return this.decorationShop();
    if (this.tab === GEM_TEXTS.treasureTab) return this.treasureShop();
    const cards = (Object.entries(BUILDINGS) as [BuildingKind, (typeof BUILDINGS)[BuildingKind]][])
      .filter(([k, d]) => k !== 'townhall' && (this.tab === 'All' || d.category === this.tab))
      .map(([k, d]) => ({ k, d, count: m.countOf(k), limit: m.maxCount(k) }))
      // A retired building leaves the catalog unless the village still has one.
      .filter(
        ({ k, count, limit }) => limit > 0 || m.townhallLevel < unlockTownHall(k) || count > 0,
      )
      // Placeable buildings first, then at-limit, merge-only and locked tiles.
      // Do not reorder on changes to the wallet or builder availability.
      .sort(
        (a, b) =>
          shopOrder(a.limit, a.count, isMergedKind(a.k)) -
            shopOrder(b.limit, b.count, isMergedKind(b.k)) ||
          (a.limit === 0 && b.limit === 0 ? unlockTownHall(a.k) - unlockTownHall(b.k) : 0),
      )
      .map(({ k, d, count, limit }) => {
        // Older saves may still hold an input that a later Town Hall retires.
        // Never present its already-met unlock requirement as a new prerequisite.
        const retired = limit === 0 && m.townhallLevel >= unlockTownHall(k);
        const locked = limit === 0 && !retired;
        const full = !locked && count >= limit;
        const countLabel = retired ? `${count} placed` : `${count}/${limit}`;
        // A Builder's Hut is priced per hut in gems, so the tile quotes the next one.
        const price = buildPrice(k, count);
        const busy = needsBuilder(k) && m.busy >= m.builders;
        const { state, canPurchase, canDrag } = shopPurchasePresentation({
          locked,
          full,
          busy,
          resource: price.resource,
          balance: m.state[price.resource],
          cost: price.cost,
          capacity: price.resource === 'gems' ? Infinity : m.resourceCap(price.resource),
        });
        if (isMergedKind(k))
          return `<article class="shop-tile merge-tile" data-shop-state="${locked ? 'locked' : full ? 'limit' : 'merge'}"><div class="shop-tile-art"><img src="${hudAsset(k)}" alt="" draggable="false"></div><h3>${d.name}</h3><small class="shop-count">${locked ? `Town Hall ${unlockTownHall(k)}` : `${countLabel}${full ? ' · At limit' : ''}`}</small>${button(
            `merge-details:${k}`,
            `${icon('Layers', 13)} Merge details`,
            'game-btn blue shop-buy',
            `aria-label="Merge details for ${html(d.name)}"`,
          )}</article>`;
        const status =
          state === 'busy'
            ? 'Busy builders'
            : state === 'storage'
              ? 'Upgrade storage'
              : state === 'short'
                ? `Need ${this.shopResourceName(price.resource)}`
                : '';
        const reason = locked
          ? `Requires Town Hall ${unlockTownHall(k)}`
          : full
            ? retired
              ? 'No additional builds available at this Town Hall'
              : 'Building limit reached'
            : state === 'busy'
              ? 'All builders are busy'
              : state === 'storage'
                ? 'Upgrade storage to afford this building'
                : state === 'short'
                  ? `Not enough ${this.shopResourceName(price.resource)}${canPurchase ? ' — review a gem offer' : ''}`
                  : 'Available to build';
        const priceName = price.cost
          ? `${n(price.cost)} ${price.resource === 'gems' ? 'Gems' : GEM_TEXTS[price.resource]}`
          : 'free';
        const actionName =
          locked || full ? `${d.name}: ${reason}` : `Build ${d.name} for ${priceName}`;
        return `<article class="shop-tile ${full || locked ? 'unavailable' : ''}" data-shop-state="${state}" ${canDrag ? `data-drag="${k}"` : ''}><div class="shop-tile-art"><img src="${hudAsset(k)}" alt="" draggable="false"></div><h3>${d.name}</h3><small class="shop-count">${locked ? `Town Hall ${unlockTownHall(k)}` : `<span>${countLabel}</span>${status ? `<span>${status}</span>` : ''}`}</small>${button(`build:${k}`, locked ? `${icon('LockKeyhole', 13)} Locked` : full ? 'At limit' : price.cost === 0 ? 'Free' : `${resource(price.resource)} ${n(price.cost)}`, `game-btn ${state === 'ready' ? 'green' : 'stone'} shop-buy`, `${canPurchase ? '' : 'disabled'} title="${reason}" aria-description="${reason}" aria-label="${html(actionName)}"`)}</article>`;
      });
    return {
      body: '<div class="drawer-body shop-strip">',
      items: cards,
      foot: `<footer class="drawer-foot">${icon('Hammer', 16)} ${m.builders - m.busy} of ${m.builders} builders free <span>Drag a building onto the village, or tap to pick it up</span></footer>`,
    };
  }
  private army() {
    const m = this.model;
    const fills = new Map<string, ArmyFill>();
    const fill = (action: string, room: number, description: string) => {
      fills.set(action, { room, description });
      return button(action, 'Fill', 'game-btn stone shop-buy tiny', 'data-army-fill');
    };
    // Single pass over village buildings for all facility levels and upgrade flags
    // instead of rescanning hundreds of buildings inside every troop and spell card.
    const facilityLevels: Record<string, number> = {
      barracks: 0,
      darkbarracks: 0,
      workshop: 0,
      spellfactory: 0,
      darkspellfactory: 0,
    };
    let thLevel = 1;
    let campCap = 0;
    let barracksUpgrading = false;
    let spellFactoryUpgrading = false;
    const buildings = m.state.buildings;
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (b.kind === 'townhall') {
        thLevel = b.level;
        continue;
      }
      if (b.constructing) continue;
      if (b.kind === 'camp') {
        campCap += campCapacity(b.level);
        continue;
      }
      if (b.kind in facilityLevels) {
        if (b.level > facilityLevels[b.kind]) facilityLevels[b.kind] = b.level;
        if (b.upgradeEnd) {
          if (b.kind === 'barracks') barracksUpgrading = true;
          else if (b.kind === 'spellfactory') spellFactoryUpgrading = true;
        }
      }
    }
    const upgradingFacilities: string[] = [];
    if (barracksUpgrading) upgradingFacilities.push(BUILDINGS.barracks.name);
    if (spellFactoryUpgrading) upgradingFacilities.push(BUILDINGS.spellfactory.name);
    const preparationLabel = upgradingFacilities.length
      ? 'Free &amp; instant during upgrades'
      : 'Free &amp; instant preparation';
    const troopSpace = campCap - m.armySize - m.queuedSize;
    const spellCapacity = m.spellCapacity;
    const spellSpaceLeft = spellCapacity - m.spellHousing;
    const spellRoomSpace = spellSpaceLeft - m.queuedSpellHousing;
    const siegeCount = m.siegeCount;
    const siegeCapacity = m.siegeCapacity;
    const darkCapacity = m.resourceCap('dark');
    const overTroops = troopSpace < 0;
    const overSpells = spellRoomSpace < 0;
    const overCapacity = overTroops || overSpells;
    const repeat = this.repeatAttack;
    const attack = repeat
      ? button(
          'repeat-adjusted-attack',
          repeat.ladder
            ? 'Find next match'
            : `Attack ${html(campaignStage(repeat.index, repeat.catalog).name)}`,
          'game-btn green',
          m.armyReady && !overCapacity ? '' : 'disabled',
        )
      : '';
    const power = m.boostLeft('army');
    const powerActive = power > 0;
    const superPotionCount = m.magicItemCount('super-potion');
    const darkBalance = m.state.dark;
    const preparationNote = overCapacity
      ? overTroops && overSpells
        ? 'Your army is kept. Deploy or remove troops and spells to make room.'
        : overSpells
          ? 'Your army is kept. Deploy or remove spells to make room.'
          : 'Your troops are kept. Deploy or remove troops to make room.'
      : upgradingFacilities.length
        ? `${upgradingFacilities.join(' and ')} upgrading`
        : '';
    const potionNote = power
      ? `<span class="army-footer-status" title="Troops and spells fight at their Town Hall maximum while active">Power Potion · <b data-boost-end="${m.state.boosts!.army!.end}">${time(power)}</b> left</span>`
      : '';
    const reserveNote =
      siegeCapacity || siegeCount || this.armyFilter.family === 'siege'
        ? `<span class="army-footer-status" data-siege-reserve>Siege reserve ${siegeCount}/${siegeCapacity}</span>`
        : '';
    const readyCount = (category: 'troop' | 'spell', k: TroopKind | SpellKind, count: number) =>
      `<span class="army-prepared-count"><b data-army-count="${category}:${k}">${count}</b> ready</span>`;
    const queryNorm = this.armyFilter.query
      ? this.armyFilter.query.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
      : '';
    const troopIssueFast = (k: TroopKind): { label: string; message: string } | null => {
      const original = superOriginal(k),
        name = TROOPS[k].name;
      if (original) {
        const townHall = m.superMinimumTownHall(k);
        if (thLevel < townHall)
          return {
            label: `TH${townHall} required`,
            message: `${name} requires Town Hall ${townHall}.`,
          };
        const minimum = superMinimum(k),
          baseName = TROOPS[original].name;
        if (m.troopLevel(original) < minimum)
          return {
            label: `${baseName} level ${minimum}`,
            message: `${name} requires ${baseName} level ${minimum}.`,
          };
        if ((m.state.superBoosts?.[k] ?? 0) <= m.clock)
          return { label: 'Boost to train', message: `Activate the ${name} boost before training.` };
      }
      const facility = troopFacility(k),
        req = TROOP_UNLOCK[k];
      if ((facilityLevels[facility] ?? 0) < req)
        return {
          label: `${BUILDINGS[facility].name} ${req}`,
          message: `${name} requires a completed level ${req} ${BUILDINGS[facility].name}.`,
        };
      return null;
    };
    const spellIssueFast = (k: SpellKind): { label: string; message: string } | null => {
      const facility = spellFactory(k),
        req = SPELL_UNLOCK[k];
      if ((facilityLevels[facility] ?? 0) >= req) return null;
      const name = BUILDINGS[facility].name;
      return {
        label: `${name} ${req}`,
        message: `${SPELLS[k].name} requires a completed level ${req} ${name}.`,
      };
    };
    const cardCache = this.armyCardCache;
    const troopTile = (k: TroopKind) => {
      const researchLevel = m.troopLevel(k);
      const level = powerActive ? m.armyLevel(k) : researchLevel;
      const issue = troopIssueFast(k);
      const unlocked = !issue;
      const superBase = superOriginal(k);
      const boostEnd = superBase ? (m.state.superBoosts?.[k] ?? 0) : 0;
      const activeBoost = boostEnd > m.clock && !!superBase;
      const siege = isSiege(k);
      const space = TROOPS[k].space;
      const room =
        m.battle || !unlocked
          ? 0
          : siege
            ? Math.max(0, siegeCapacity - siegeCount)
            : unitsThatFit(troopSpace, space);
      const blocked = room === 0;
      const prepared = m.state.army[k] ?? 0;
      const missingSpace = space - troopSpace;
      const capacityLabel = siege
        ? siegeCount >= siegeCapacity
          ? 'Reserve full'
          : null
        : missingSpace > 0
          ? `${missingSpace} more space${missingSpace === 1 ? '' : 's'}`
          : null;
      const fillDesc = `Fill: add ${room} ${TROOPS[k].name}${siege ? '' : `, ${room * space} housing space${room * space === 1 ? '' : 's'}`}`;
      const fillMarkup = fill(`train-fill:${k}`, room, fillDesc);
      const cancelKey =
        activeBoost && this.superCancelConfirm?.kind === k && this.superCancelConfirm.end === boostEnd
          ? '1'
          : '0';
      // Active super boosts show a live countdown timer; all other cards (including unboosted
      // super troops) depend only on their static tuple and cache cleanly across edits.
      const canCache = !activeBoost && !m.battle;
      const offerBoost = !!superBase && boostEnd <= m.clock;
      const boostTownHall = superBase ? m.superMinimumTownHall(k) : 0;
      const boostRequirementsMet =
        !!superBase && thLevel >= boostTownHall && m.troopLevel(superBase) >= superMinimum(k);
      const boostCapacity =
        boostRequirementsMet && offerBoost ? m.superBoostCapacityIssue(k) : null;
      const boostPrice = offerBoost ? Number(superLicence(k)?.ResourceCost ?? 0) : 0;
      const boostShort = offerBoost && darkBalance < boostPrice;
      const boostStorage = boostShort && boostPrice > darkCapacity;
      const cacheKey = `t:${k}`;
      const sig = canCache
        ? `${level}|${researchLevel}|${prepared}|${blocked ? 1 : 0}|${room >= 5 ? 1 : 0}|${capacityLabel ?? ''}|${issue?.label ?? ''}|${siege ? `${siegeCount}/${siegeCapacity}` : ''}|${offerBoost ? `${boostRequirementsMet ? 1 : 0}:${boostShort ? 1 : 0}:${boostStorage ? 1 : 0}:${boostCapacity ?? ''}:${superPotionCount}` : ''}`
        : '';
      if (canCache) {
        const hit = cardCache.get(cacheKey);
        if (hit && hit.sig === sig) return hit.html;
      }
      const d = m.troopStats(k, level),
        direct = !troopSummonsOnly(nativeUnitStats(k, level)),
        launcher =
          k === 'trooplauncher' && (!m.battle || m.battle.nativeTroopLauncherFriendly)
            ? troopLauncherStats(level)
            : undefined,
        hit =
          k === 'superdragon' && (!m.battle || m.battle.nativeSuperDragonBurst)
            ? damageNumber(superDragonBurstStats(level).damage)
            : k === 'flameflinger' && (!m.battle || m.battle.nativeFlameFlingerBursts)
              ? damageNumber(flameFlingerBurstStats(level).damage)
              : d.damage;
      const boostStatus = activeBoost
        ? `<small class="boost-left">${icon('Clock3', 11)} Boosted · <b data-boost-end="${boostEnd}">${time((boostEnd - m.clock) / 1000)}</b> left</small>`
        : '';
      const cancelBoost = activeBoost
        ? cancelKey === '1'
          ? `<small class="army-boost-requirement">Remove all prepared ${d.name} troops and end the boost without a refund?</small>${button('super-cancel-keep', 'Keep boost', 'game-btn stone shop-buy')}${button(`super-cancel-confirm:${k}`, 'Confirm cancellation', 'game-btn red shop-buy')}`
          : button(`super-cancel-request:${k}`, 'Cancel boost', 'game-btn stone shop-buy')
        : '';
      const addHint =
        issue?.message ??
        (capacityLabel
          ? siege
            ? 'Remove a Siege Machine or upgrade the Workshop to make room.'
            : 'Remove troops or upgrade an Army Camp to make room.'
          : 'Hold to keep adding');
      const boostRestriction = !boostRequirementsMet
        ? (issue?.message ?? 'Research the original troop first')
        : (boostCapacity ??
          (boostStorage
            ? 'Upgrade Dark Elixir Storage'
            : boostShort
              ? 'Need Dark Elixir — review a gem offer'
              : 'Activate for 3 days'));
      const potionCount = offerBoost ? superPotionCount : 0;
      const boostActions = offerBoost
        ? button(
            `boost-super:${k}`,
            `<span>Boost</span> <span class="catalog-price">${resource('dark')} ${n(boostPrice)}</span>`,
            `game-btn ${boostShort ? 'stone' : 'purple'} shop-buy catalog-wrap`,
            `${boostCapacity || !boostRequirementsMet || boostStorage ? 'disabled' : ''} aria-label="Boost ${html(d.name)} for ${n(boostPrice)} Dark Elixir for 3 days" aria-description="${html(boostRestriction)}" title="${html(boostRestriction)}"`,
          ) +
          (potionCount
            ? button(
                `super-potion:${k}`,
                `<span>Super Potion (${potionCount})</span>`,
                'game-btn blue shop-buy catalog-wrap',
                `${boostCapacity || !boostRequirementsMet ? 'disabled' : ''} aria-label="Boost ${html(d.name)} with a Super Potion" aria-description="${html(!boostRequirementsMet ? (issue?.message ?? 'Research the original troop first') : (boostCapacity ?? 'Activate for 3 days'))}"`,
              )
            : '')
        : '';
      const boostDetails = offerBoost
        ? `<small class="army-boost-requirement">3 days · TH${boostTownHall} · ${TROOPS[superBase!].name} level ${superMinimum(k)}</small>${boostCapacity ? `<small class="army-boost-requirement">${html(boostCapacity)}</small>` : boostStorage && boostRequirementsMet ? '<small class="army-boost-requirement">Upgrade storage</small>' : boostShort && boostRequirementsMet ? '<small class="army-boost-requirement">Need Dark Elixir</small>' : ''}`
        : '';
      const markup = `<article class="shop-tile army-tile ${unlocked ? '' : 'army-locked'}" data-army-category="troops" data-army-super="${!!superBase}" data-army-prepared="${prepared > 0}" data-army-state="${issue ? 'locked' : blocked ? 'capacity' : prepared ? 'prepared' : 'ready'}"><div class="shop-tile-art"${blocked ? '' : ` data-add="train:${k}" data-repeat`}><img src="${hudAsset(k)}" alt="" draggable="false">${d.flying ? '<span class="air-tag">AIR</span>' : ''}${readyCount('troop', k, prepared)}</div><h3>${d.name} ${level > researchLevel ? `<small class="potion-level" title="Power Potion">★${m.troopDisplayLevel(k) + level - researchLevel}</small>` : `<small>★${m.troopDisplayLevel(k)}</small>`}</h3>${button(`troop-info:${k}`, `${icon('Info', 13)} ${direct ? d.role : 'SUMMONER'}`, 'troop-info-button', `aria-label="About ${d.name}"`)}<small class="shop-count army-stats"><span title="Hitpoints">${icon('Heart', 11)} ${d.hp}</span><span title="${launcher ? 'Barrels' : direct ? 'Damage' : 'Summons'}">${launcher ? `${icon('Sparkles', 11)} ${launcher.count} barrels` : direct ? `${icon('Swords', 11)} ${hit}` : `${icon('Sparkles', 11)} Summons`}</span><span title="${siege ? 'Siege reserve space' : 'Housing space'}">${icon('Users', 11)} ${d.space}</span></small>${boostStatus}${boostActions}${button(`train:${k}`, issue ? `${icon('LockKeyhole', 13)} <span>${html(issue.label)}</span>` : (capacityLabel ?? '+ Add'), `game-btn ${blocked ? 'stone' : 'green'} shop-buy catalog-wrap`, `${blocked ? 'disabled' : ''} data-repeat title="${html(addHint)}" aria-description="${html(addHint)}" aria-label="${html(issue ? `${d.name}: ${issue.label}` : capacityLabel ? `${d.name}: ${capacityLabel}` : `Add one ${d.name}`)}"`)}<span class="army-bulk">${button(`train-five:${k}`, `×5`, 'game-btn stone shop-buy tiny', `${room < 5 ? 'disabled' : ''} aria-label="Add five ${html(d.name)}"`)}${fillMarkup}</span><span class="army-bulk">${button(`remove-troop:${k}`, `${icon('Minus', 12)} 1`, 'army-remove', `aria-label="Remove one ${d.name}" title="Remove one ${d.name}" data-repeat ${prepared ? '' : 'disabled'}`)}${button(`remove-all-troop:${k}`, `${icon('Minus', 12)} All`, 'army-remove', `aria-label="Remove every ${d.name}" title="Remove every ${d.name}" ${prepared > 1 ? '' : 'disabled'}`)}</span><small class="shop-note">${siege ? `Reserve ${siegeCount}/${siegeCapacity} · one per battle` : `${d.space} housing space${d.space === 1 ? '' : 's'}`}</small>${boostDetails}${cancelBoost}</article>`;
      if (canCache) cardCache.set(cacheKey, { sig, html: markup });
      return markup;
    };
    const spellTile = (k: SpellKind) => {
      const researchLevel = m.spellLevel(k);
      const level = powerActive ? m.armySpellLevel(k) : researchLevel;
      const issue = spellIssueFast(k);
      const unlocked = !issue;
      const space = SPELLS[k].space;
      const room = m.battle || !unlocked ? 0 : unitsThatFit(spellRoomSpace, space);
      const missingSpace = space - spellRoomSpace;
      const blocked = room === 0;
      const prepared = m.state.spells[k] ?? 0;
      const capacityLabel =
        missingSpace > 0 ? `${missingSpace} more space${missingSpace === 1 ? '' : 's'}` : null;
      const fillMarkup = fill(
        `brew-fill:${k}`,
        room,
        `Fill: add ${room} ${SPELLS[k].name}, ${room * space} spell space${room * space === 1 ? '' : 's'}`,
      );
      const cacheKey = `s:${k}`;
      const sig = `${level}|${researchLevel}|${prepared}|${blocked ? 1 : 0}|${spellCapacity ? 1 : 0}|${capacityLabel ?? ''}|${issue?.label ?? ''}`;
      const hit = cardCache.get(cacheKey);
      if (hit && hit.sig === sig) return hit.html;
      const d = m.spellStats(k, level);
      const addHint =
        issue?.message ??
        (capacityLabel
          ? 'Remove spells or upgrade a Spell Factory to make room.'
          : 'Hold to keep adding');
      const markup = `<article class="shop-tile army-tile ${unlocked ? '' : 'army-locked'}" data-army-category="spells" data-army-prepared="${prepared > 0}" data-army-state="${issue ? 'locked' : blocked ? 'capacity' : prepared ? 'prepared' : 'ready'}"><div class="shop-tile-art"${blocked || !spellCapacity ? '' : ` data-add="brew:${k}" data-repeat`}><img src="${hudAsset(k)}" alt="" draggable="false">${readyCount('spell', k, prepared)}</div><h3>${d.name.replace(' Spell', '')} ${level > researchLevel ? `<small class="potion-level" title="Power Potion">★${level}</small>` : `<small>★${level}</small>`}</h3>${button(`spell-info:${k}`, `${icon('Info', 13)} ${d.role}`, 'troop-info-button', `aria-label="About ${d.name}"`)}<small class="shop-count">${d.effect}</small>${button(`brew:${k}`, issue ? `${icon('LockKeyhole', 13)} <span>${html(issue.label)}</span>` : (capacityLabel ?? '+ Add'), `game-btn ${blocked || !spellCapacity ? 'stone' : 'green'} shop-buy catalog-wrap`, `${blocked || !spellCapacity ? 'disabled' : ''} data-repeat title="${html(addHint)}" aria-description="${html(addHint)}" aria-label="${html(issue ? `${d.name}: ${issue.label}` : capacityLabel ? `${d.name}: ${capacityLabel}` : `Add one ${d.name}`)}"`)}${fillMarkup}<span class="army-bulk">${button(`remove-spell:${k}`, `${icon('Minus', 12)} 1`, 'army-remove', `aria-label="Remove one ${d.name}" title="Remove one ${d.name}" data-repeat ${prepared ? '' : 'disabled'}`)}${button(`remove-all-spell:${k}`, `${icon('Minus', 12)} All`, 'army-remove', `aria-label="Remove every ${d.name}" title="Remove every ${d.name}" ${prepared > 1 ? '' : 'disabled'}`)}</span><small class="shop-note">${d.space} spell space${d.space === 1 ? '' : 's'}</small></article>`;
      cardCache.set(cacheKey, { sig, html: markup });
      return markup;
    };
    const troopTiles: string[] = [];
    for (let i = 0; i < TROOP_ORDER.length; i++) {
      const k = TROOP_ORDER[i];
      if (this.armyShown(k, false, queryNorm, this.armyFilter.show === 'unlocked' ? !troopIssueFast(k) : undefined))
        troopTiles.push(troopTile(k));
    }
    const spellTiles: string[] = [];
    for (let i = 0; i < SPELL_ORDER.length; i++) {
      const k = SPELL_ORDER[i];
      if (this.armyShown(k, true, queryNorm, this.armyFilter.show === 'unlocked' ? !spellIssueFast(k) : undefined))
        spellTiles.push(spellTile(k));
    }
    return {
      body: '<div class="drawer-body army-strip">',
      fills,
      capTroops: campCap,
      capSpells: spellCapacity,
      items: [
        `<div class="army-actions modern-army-actions" role="toolbar" aria-label="Army actions"><span class="army-ready-label">ARMY TOOLS</span>${armyAction('heroes', 'ShieldCheck', 'Heroes', 'blue')}${armyAction('progression', 'Layers', 'Progression', 'stone')}${armyAction('army-presets', 'Save', 'Quick armies', 'green')}${armyAction('retrain', 'RotateCcw', 'Last army', 'stone', !m.state.lastArmy)}${armyAction('research', 'FlaskConical', 'Research', 'blue')}${armyAction('practice', 'Swords', 'Practice', 'blue', !m.armyReady)}${armyAction('clear-army', 'X', 'Clear army', 'stone', !(m.armySize || m.siegeCount || m.spellCount))}</div>`,
        ...troopTiles,
        ...(troopTiles.length && spellTiles.length
          ? ['<span class="tray-divider tall"></span>']
          : []),
        ...spellTiles,
        ...(troopTiles.length || spellTiles.length
          ? []
          : [
              `<p class="army-empty">No troops or spells match. ${button('army-filter-clear', 'Clear filters', 'replay-link')}</p>`,
            ]),
      ],
      foot: `<footer class="drawer-foot ${overCapacity ? 'army-over-capacity' : ''}">${icon(overCapacity ? 'UsersRound' : 'Check', 17)} ${overCapacity ? 'Over capacity' : preparationLabel} ${preparationNote ? `<span class="army-footer-status">${preparationNote}</span>` : ''}${potionNote}${reserveNote}<span class="army-footer-hint">Tap a portrait or Add · hold to repeat</span>${attack}</footer>`,
    };
  }

  // ----------------------------------------------------------------- modals
  private modal() {
    const titles: Record<NonNullable<Panel>, string> = {
      'troop-info': TROOPS[this.inspectedTroop].name,
      'spell-info': SPELLS[this.inspectedSpell].name,
      'army-presets': 'Quick armies',
      cookbook: ARMY_RECIPE_TEXTS.tab,
      'recipe-confirm': 'Confirm recipe changes',
      'merge-details': 'Defense merge',
      'merge-confirm': 'Review defense merge',
      'battle-log': 'Battle log',
      blacksmith: 'Hero Equipment',
      heroes: 'Hero Hall',
      'magic-items': 'Magic items',
      trader: 'Weekly Deals',
      'trader-equipment': 'Epic Equipment',
      shortfall: this.shortfallTitle(),
      treasure: this.treasureTitle(),
      builders: 'Builders',
      treasury: 'Treasury',
      starter: STARTER_TITLE,
      journey: 'Hero’s Journey',
      crafting: 'Crafting Station',
      helpers: 'Helper Hut',
      pets: 'Pet House',
      progression: 'Town Hall progression',
      research: 'Laboratory',
      campaign: 'Campaign',
      'campaign-scout': 'Scout village',
      'practice-cargo': 'Practice siege cargo',
      settings: 'Settings',
      'import-confirm': 'Replace this village?',
      buildings: 'Buildings',
      achievements: 'Achievements',
      help: 'How to play',
      info: 'Building details',
      layouts: 'Saved layouts',
      surrender: 'End this battle?',
    };
    const subtitles: Record<NonNullable<Panel>, string> = {
      'troop-info': 'Troop stats, abilities and upgrade requirements.',
      'spell-info': 'Spell effects, targets and upgrade requirements.',
      'army-presets': 'Save and equip army compositions.',
      cookbook: 'Browse recipes for your Town Hall and save your favorites.',
      'recipe-confirm': 'Review the army and hero lineup before replacing your prepared army.',
      'merge-details': 'Check the requirements and locate eligible defenses.',
      'merge-confirm': 'Check the two defenses and the cost before starting.',
      'battle-log': 'Review your recent attacks, rewards and recorded battles.',
      blacksmith: 'Equip your heroes and upgrade their abilities.',
      heroes: 'Upgrade heroes and choose your attack lineup.',
      journey: 'Earn rewards as your heroes gain levels.',
      'magic-items': 'Use stored Magic items or sell them for gems.',
      trader: `New deals in ${weeklyCountdown(this.model.clock)}!`,
      'trader-equipment': `Permanent level 1 unlocks · ${n(EPIC_ITEM_GEMS)} gems each`,
      treasury: 'Star Bonus loot, kept safe in your Clan Castle.',
      shortfall: 'Confirm the gem cost for the missing resources.',
      treasure: 'Buy resources for your village storages.',
      builders: 'Track active work and choose your next upgrade.',
      starter: STARTER_END_TEXT,
      crafting: 'Choose a defense and upgrade its modules.',
      helpers: 'Assign Helpers to jobs around the village.',
      pets: 'Research pets and assign them to heroes.',
      progression: 'See what each Town Hall unlocks.',
      research: 'Research permanent troop and spell upgrades.',
      campaign: 'Choose a village to raid, or select another battle mode.',
      'campaign-scout': 'Study the layout before you attack.',
      'practice-cargo': 'Local loadout for one practice battle. Your village army is kept.',
      settings: 'Audio, display and village backups.',
      'import-confirm': 'Check the backup before it replaces your village.',
      buildings: 'Select any building to locate it on the village map.',
      achievements: 'Track progress and collect achievement rewards.',
      help: 'Build, prepare an army and attack.',
      info: 'Current stats and next-level upgrades.',
      layouts: 'Save, share or restore your village arrangements.',
      surrender: 'This review does not pause combat.',
    };
    const bodies: Record<NonNullable<Panel>, () => string> = {
      'magic-items': () => this.magicItems(),
      'shortfall': () => this.shortfallBody(),
      'treasure': () => this.treasureBody(),
      'builders': () => this.builderMenu(),
      'trader': () => this.trader(),
      'trader-equipment': () => this.trader(),
      'treasury': () => this.treasury(),
      'starter': () => this.starterPass(),
      'blacksmith': () => this.blacksmith(),
      'heroes': () => this.heroes(),
      'journey': () => this.journey(),
      'crafting': () => this.crafting(),
      'helpers': () => this.helpers(),
      'pets': () => this.pets(),
      'progression': () => this.progression(),
      'army-presets': () => this.armyPresets(),
      'cookbook': () => this.cookbook(),
      'battle-log': () => this.battleLog(),
      'spell-info': () => this.spellInfo(),
      'troop-info': () => this.troopInfo(),
      'campaign': () => this.campaign(),
      'campaign-scout': () => this.campaignScout(),
      'settings': () => this.settings(),
      'import-confirm': () => this.importConfirm(),
      'buildings': () => this.buildingList(),
      'achievements': () => this.achievements(),
      'research': () => this.research(),
      'info': () => this.info(),
      'layouts': () => this.layoutPanel(),
      'surrender': () => this.surrender(),
      'practice-cargo': () => this.practiceCargoPanel(),
      'recipe-confirm': () => this.confirmRecipe(),
      'merge-details': () => this.mergeDetails(),
      'merge-confirm': () => this.mergePreview(),
      'help': () => this.help(),
    };
    const content = bodies[this.panel!]();
    const parent = this.panelTrail.at(-1);
    const back =
      parent && PANEL_DETAIL_LINKS[parent.panel]?.includes(this.panel!)
        ? button(
            'panel-back',
            icon('ArrowLeft', 21),
            'square-btn small panel-back-btn',
            `aria-label="Back to ${html(titles[parent.panel])}" title="Back to ${html(titles[parent.panel])}"`,
          )
        : '';
    const close = `<button class="square-btn small close-btn" data-action="close" aria-label="Close dialog"${this.panel === 'surrender' ? ' aria-description="Keep fighting without ending the battle"' : ''}${this.panel === 'import-confirm' && this.applyingVillage ? ' disabled aria-busy="true"' : ''}>${icon('X', 25)}</button>`;
    const filter =
      this.panel === 'research' && (this.model.laboratory || this.model.state.research)
        ? button(
            'research-filter',
            icon('ListChecks', 20),
            'square-btn small research-filter-btn',
            `aria-label="Filter research" aria-expanded="${this.researchFilter.open}" title="Filter research"`,
          )
        : '';
    const controls =
      back || filter ? `<div class="modal-header-actions">${back}${filter}${close}</div>` : close;
    return `<div class="modal-backdrop"><section class="modal ${this.panel === 'campaign' ? 'campaign-modal' : ''} ${this.panel === 'surrender' ? 'small-modal' : this.panel === 'blacksmith' ? 'blacksmith-modal' : ''}" data-panel="${this.panel}" role="dialog" aria-modal="true" aria-labelledby="modal-title"><header class="modal-header"><div><small class="window-location">${PANEL_SECTION[this.panel!]}</small><h1 id="modal-title">${titles[this.panel!]}</h1><p>${subtitles[this.panel!]}</p></div>${controls}</header>${content}</section></div>`;
  }
  private composition(
    army: import('../game/model').Army,
    spells: import('../game/model').SpellBook,
    levels?: Pick<PracticeLevel, 'troopLevels' | 'spellLevels'>,
  ) {
    const stack = (kind: TroopKind | SpellKind, name: string, count: number, level?: number) => {
      const label = level ? `${name} · Level ${level}` : name;
      return `<span title="${label}" aria-label="${count} ${label}"><img src="${hudAsset(kind)}" alt=""><b>×${count}</b>${level ? `<small class="composition-level">Lvl ${level}</small>` : ''}</span>`;
    };
    return `<div class="composition">${TROOP_ORDER.filter((k) => army[k])
      .map((k) => stack(k, TROOPS[k].name, army[k], levels?.troopLevels[k]))
      .join('')}${SPELL_ORDER.filter((k) => spells[k])
      .map((k) => stack(k, SPELLS[k].name, spells[k], levels?.spellLevels[k]))
      .join('')}</div>`;
  }
  private castleComposition(castle?: ArmyRecipe['castle'], named = false, key = 'castle') {
    if (!castle || (!castle.troops.length && !castle.spells.length)) return '';
    const army = emptyArmy(),
      spells = emptySpells();
    for (const [kind, count] of castle.troops) army[kind] += count;
    for (const [kind, count] of castle.spells) spells[kind] += count;
    return `<details class="recipe-castle"${key !== 'castle' ? ` data-cookbook-castle="${key}"${this.cookbookCastleOpen.has(key) ? ' open' : ''}` : ''}><summary${named ? ` id="quick-castle-summary${key === 'castle' ? '' : `-${key}`}"` : ''}>${icon('ChevronRight', 15)} ${icon('Castle', 15)} Clan Castle · not used here</summary>${named ? this.quickArmyComposition(army, spells, key) : this.composition(army, spells)}</details>`;
  }
  /** A Quick army's heroes, items and pets, and what loading it here would change. */
  private presetHeroes(preset: ArmyPreset, note = 'When used here:') {
    const plan = this.model.presetHeroPlan(preset);
    const heroes = preset
      .heroes!.map((hero) => {
        const extras = [
          ...(hero.wardenMode ? [hero.wardenMode === 'air' ? 'Air mode' : 'Ground mode'] : []),
          ...hero.items.map((slug) => nativeItemName(slug)),
          ...(hero.pet ? [PET_DISPLAY[hero.pet as keyof typeof PET_DISPLAY] ?? hero.pet] : []),
        ];
        return `<b>${HERO_SOURCE[hero.kind]}</b>${extras.length ? ` (${extras.map(html).join(', ')})` : ''}`;
      })
      .join(' · ');
    return `<p class="preset-heroes">${icon('ShieldCheck', 14)} ${heroes}</p>${plan.changes.length ? `<p class="preset-empty">${note} ${plan.changes.map(html).join(' · ')}.</p>` : ''}`;
  }
  /** Visible names and separate housing families, without changing recipe or battle-log cards. */
  private quickArmyComposition(army: Army, spells: SpellBook, key: string) {
    const tile = (kind: ResearchKind, count: number) => {
      const name = isSpellKind(kind) ? SPELLS[kind].name : TROOPS[kind].name;
      return `<span data-composition-kind="${kind}" role="listitem" title="${html(name)}" aria-label="${count} ${html(name)}"><img src="${hudAsset(kind)}" alt=""><b>×${n(count)}</b><small>${html(name)}</small></span>`;
    };
    const heading = key === 'shared' || key.startsWith('castle') ? 'h5' : 'h4';
    const group = (name: string, family: string, kinds: ResearchKind[]) => kinds.length
      ? `<div class="quick-composition-group"><${heading}>${name} · ${family === 'siege' ? `${presetSiege(army)} siege` : `${kinds.length} ${kinds.length === 1 ? 'type' : 'types'}`}${kinds.length > 4 ? ' · Scroll to see all' : ''}</${heading}><div class="composition quick-composition-strip" data-composition-family="${family}" role="list" aria-label="${name} in composition" id="quick-composition-${key}-${family}" tabindex="0">${kinds.map((kind) => tile(kind, isSpellKind(kind) ? spells[kind] : army[kind])).join('')}</div></div>`
      : '';
    return `<div class="quick-composition">${group('Troops', 'troops', TROOP_ORDER.filter(k => !isSiege(k) && army[k]))}${group('Spells', 'spells', SPELL_ORDER.filter(k => spells[k]))}${group('Siege machines', 'siege', TROOP_ORDER.filter(k => isSiege(k) && army[k]))}</div>`;
  }
  private quickCapacity(army: Army, spells: SpellBook) {
    return `<div class="quick-capacities">${quickArmyCapacity(this.model, army, spells).map((v) =>
      `<div class="quick-capacity" data-quick-capacity="${v.kind}" data-capacity-state="${v.state}" data-amount="${v.amount}" data-limit="${v.limit}"><small>${v.label}</small><b>${n(v.amount)} / ${n(v.limit)}</b><span class="quick-capacity-meter" aria-hidden="true"><i style="width:${v.percent}%"></i></span>${v.state === 'over-capacity' ? '<small class="quick-capacity-note">Above capacity</small>' : v.state === 'unavailable' ? '<small class="quick-capacity-note">Unavailable</small>' : ''}</div>`).join('')}</div>`;
  }
  private armyPresets() {
    const m = this.model;
    const canSave = m.canSaveArmyPreset;
    const current = m.currentArmyComposition('Current army');
    const shareCurrent = !!m.armyShareCode();
    const currentIssue = m.armyPreparationIssue(current.army, current.spells);
    const jump = (target: string, label: string, description: string) =>
      button(`preset-jump:${target}`, label, 'game-btn stone', `aria-label="${description}"`);
    const nav = `<div class="quick-army-nav">${this.presetTabs()}<nav class="quick-army-jump" aria-label="Quick army sections">${jump('current', 'Current', 'Go to current army')}${[0, 1, 2].map(slot => jump(String(slot), String(slot + 1), `Go to army slot ${slot + 1}`)).join('')}${jump('shared', 'Link', 'Go to shared army link')}</nav></div>`;
    const overview = `<section class="preset-current quick-current" id="quick-current"><h3 id="quick-current-heading" data-quick-heading tabindex="-1">Current army</h3>${this.quickCapacity(current.army, current.spells)}<p class="quick-current-note">${canSave ? 'Save the prepared troops, spells and selected heroes. Research levels and queued preparation are not included.' : 'Add troops or a Siege Machine before saving or sharing an army.'}</p>${currentIssue ? `<p class="quick-status-message bad">${html(currentIssue)}</p>` : ''}${m.queuedSize || m.queuedSpellHousing ? `<p class="quick-current-note">Not saved: ${n(m.queuedSize)} queued troop spaces · ${n(m.queuedSpellHousing)} queued spell spaces.</p>` : ''}<div class="preset-actions quick-current-actions">${button('army-share:current', `${icon('Upload', 16)} Share current army`, 'game-btn stone', `${shareCurrent ? '' : 'disabled'} title="${shareCurrent ? 'Share the prepared army and hero lineup' : canSave ? 'This composition cannot be encoded as a link' : 'Add troops or a Siege Machine first'}"`)}${button('army', `${icon('Swords', 17)} Edit current army`, 'game-btn blue')}</div>${m.armySize || m.siegeCount || m.spellCount ? `<details class="quick-current-composition" id="quick-current-composition" ${this.quickArmyOpenCurrent ? 'open' : ''}><summary id="quick-current-composition-summary">${icon('ChevronRight', 16)} View current composition</summary>${this.quickArmyComposition(current.army, current.spells, 'current')}${current.heroes?.length ? this.presetHeroes(current, 'If loaded:') : ''}</details>` : ''}</section>`;
    const slots = [0, 1, 2].map(slot => {
      const view = quickArmySlot(m, slot), p = view.preset;
      // A draft belongs to these contents; an overwrite or Undo restores the saved name.
      if (this.presetNames.get(slot)?.preset !== p) this.presetNames.delete(slot);
      const name = this.presetNames.get(slot)?.name ?? p?.name ?? `Army ${slot + 1}`;
      const title = p ? `Slot ${slot + 1} · ${view.label}` : `Slot ${slot + 1} · Empty`;
      const saveReason = canSave ? p ? 'Replace this saved slot with the prepared army' : 'Save the prepared army to this slot' : 'Add troops or a Siege Machine to the current army first';
      return `<article class="preset-card quick-preset-card" data-preset-slot="${slot}" data-preset-state="${view.state}" aria-labelledby="quick-slot-heading-${slot}"><h3 class="quick-slot-heading" id="quick-slot-heading-${slot}" tabindex="-1" data-quick-heading>${html(title)}</h3><div class="preset-title"><span class="preset-number" aria-hidden="true">${slot + 1}</span><label for="preset-name-${slot}">Army name<input id="preset-name-${slot}" maxlength="32" autocomplete="off" aria-describedby="preset-name-note-${slot}" value="${html(name)}"></label></div><p class="quick-name-note" id="preset-name-note-${slot}" data-preset-name-note>${html(quickArmyNameNote(slot, p, name))}</p>${p ? this.quickCapacity(p.army, p.spells) : ''}${view.issue ? `<p class="quick-status-message bad">${html(view.issue)}</p>` : ''}<div class="preset-actions quick-slot-actions">${button(`preset-save:${slot}`, `${icon('Save', 16)} ${p ? 'Save current army' : 'Save army'}`, 'game-btn stone', `${canSave ? '' : 'disabled'} title="${html(saveReason)}" aria-description="${html(saveReason)}"`)}${button(`preset-load:${slot}`, `${icon('Check', 16)} ${view.issue ? 'Cannot use army' : 'Use army'}`, 'game-btn green', `${p && !view.issue ? '' : 'disabled'} aria-description="${html(view.issue ?? (p ? 'Replace the current prepared army and apply saved heroes' : 'Save an army in this slot first'))}"`)}${button(`army-share:${slot}`, `${icon('Upload', 16)} Share`, 'game-btn stone', `${view.share ? '' : 'disabled'} title="${view.share ? 'Share this saved army' : p ? 'This composition cannot be encoded as a link' : 'Save an army first'}"`)}${view.undo ? button(`preset-undo:${slot}`, `${icon('RotateCcw', 16)} Undo save`, 'game-btn stone', 'title="Restore the previous saved army"') : ''}</div>${p ? this.quickArmyComposition(p.army, p.spells, String(slot)) : '<p class="preset-empty">Build a composition in the Army drawer, then save it here.</p>'}${p?.heroes?.length ? this.presetHeroes(p) : ''}</article>`;
    }).join('');
    return `${nav}<div class="modal-body preset-body quick-armies-body"><div id="preset-panel-${this.panel}" role="tabpanel" aria-labelledby="preset-tab-${this.panel}">${overview}${slots}<section class="layout-import army-import" id="quick-shared"><h3 id="quick-shared-heading" tabindex="-1" data-quick-heading>${icon('Download', 18)} Shared army</h3><p class="quick-current-note" data-army-link-hint>${this.sharedArmyCopy ? 'Link ready to copy. Select the field to copy it manually.' : 'Paste an army link or code to preview it before replacing your current army.'}</p><label for="army-code">Army link</label><div class="quick-link-field"><input id="army-code" inputmode="url" autocomplete="off" spellcheck="false" maxlength="8192" placeholder="Paste a Crown &amp; Clan or Clash army link" value="${html(this.sharedArmyCode)}">${button('army-code-clear', 'Clear link', 'game-btn stone', this.sharedArmyCode ? '' : 'disabled')}</div><div class="army-import-preview" aria-live="polite">${this.sharedArmyPreview()}</div></section></div></div>`;
  }
  private patchSharedArmyPreview() {
    const field = this.modalEl.querySelector<HTMLInputElement>('#army-code');
    if (field && field.value !== this.sharedArmyCode) field.value = this.sharedArmyCode;
    const clear = this.modalEl.querySelector<HTMLButtonElement>('[data-action="army-code-clear"]');
    if (clear) clear.disabled = !this.sharedArmyCode;
    setText(this.modalEl.querySelector('[data-army-link-hint]'), this.sharedArmyCopy ? 'Link ready to copy. Select the field to copy it manually.' : 'Paste an army link or code to preview it before replacing your current army.');
    const preview = this.modalEl.querySelector('.army-import-preview');
    if (preview) preview.innerHTML = this.sharedArmyPreview();
  }
  private sharedArmyPreview() {
    const code = armyFromLink(this.sharedArmyCode) ?? this.sharedArmyCode.trim(),
      decoded = code ? decodeSharedArmy(code) : null,
      preset = decoded?.preset;
    if (!preset)
      return `<p class="layout-import-summary${code ? ' bad' : ''}" data-army-import-state="${code ? 'invalid' : 'empty'}">${code ? 'This army link is damaged or unsupported.' : 'Preview an army link here before using it.'}</p>`;
    const issue = this.model.armyPreparationIssue(preset.army, preset.spells);
    return `<div class="quick-shared-result" data-army-import-state="${issue ? 'blocked' : 'ready'}"><h4>${html(preset.name)}</h4><p class="layout-import-summary">${armySpace(preset.army)} troop spaces · ${spellSpace(preset.spells)} spell spaces${presetSiege(preset.army) ? ` · ${presetSiege(preset.army)} siege` : ''}</p>${this.quickCapacity(preset.army, preset.spells)}${issue ? `<p class="layout-import-summary bad">${html(issue)}</p>` : '<p class="quick-status-message">Ready to use. This replaces your current prepared army.</p>'}${button('army-import', `${icon('Check', 16)} Use shared army`, 'game-btn green', issue ? 'disabled' : '')}${this.quickArmyComposition(preset.army, preset.spells, 'shared')}${preset.heroes?.length ? this.presetHeroes(preset) : ''}${this.castleComposition(decoded?.castle, true)}${decoded!.notes.length ? `<p class="preset-empty army-import-notes">${decoded!.notes.map(html).join(' · ')}.</p>` : ''}</div>`;
  }
  private async shareArmy(slot?: number) {
    const code = this.model.armyShareCode(slot);
    if (!code) return;
    const link = armyLink(location.href, code);
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Crown & Clan army', url: link });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(link);
      this.model.notify('Army link copied.');
      return;
    } catch {
      // A browser may refuse both APIs; retain the selectable manual-copy fallback.
    }
    this.sharedArmyCode = link;
    this.sharedArmyCopy = true;
    this.render();
    const field = this.root.querySelector<HTMLInputElement>('#army-code');
    field?.focus();
    field?.select();
    this.model.notify('Copy the army link from the field below.');
  }
  receiveArmy(code: string) {
    this.sharedArmyCode = code;
    this.sharedArmyCopy = false;
    if (this.model.battle) {
      this.model.notify('Shared army ready. Return home and open Quick armies to use it.');
      return;
    }
    this.show('army-presets');
  }
  private focusPresetTab() {
    this.modalEl.querySelector<HTMLElement>('.preset-tabs [aria-selected="true"]')?.focus();
  }
  /** Quick armies and the Cookbook, as the original's army screen tabs them. */
  private presetTabs() {
    const tab = (panel: Panel, label: string) =>
      button(
        panel!,
        label,
        `tab ${this.panel === panel ? 'active' : ''}`,
        `id="preset-tab-${panel}" role="tab" aria-selected="${this.panel === panel}" tabindex="${this.panel === panel ? 0 : -1}" aria-controls="preset-panel-${panel}"`,
      );
    return `<div class="shop-tabs preset-tabs" role="tablist" aria-label="Army recipes">${tab('army-presets', 'Quick armies')}${tab('cookbook', ARMY_RECIPE_TEXTS.tab)}</div>`;
  }
  private patchCookbookFilter(resetScroll = false) {
    const modal = this.modalEl.querySelector<HTMLElement>('[data-panel="cookbook"]');
    if (!modal) return;
    const select = modal.querySelector<HTMLSelectElement>('#cookbook-filter');
    if (select) select.value = this.cookbookFilter;
    const cards = Array.from(modal.querySelectorAll<HTMLElement>('.recipe-card'));
    let shown = 0;
    for (const card of cards) {
      card.hidden = !cookbookMatches(this.cookbookFilter, card.dataset.recipeState as ReturnType<typeof cookbookRecipeView>['state'], card.dataset.recipeGuide === 'true');
      if (!card.hidden) shown++;
    }
    setText(modal.querySelector('[data-cookbook-count]'), `Showing ${shown} of ${cards.length} recipes`);
    const empty = modal.querySelector<HTMLElement>('.cookbook-filter-empty');
    if (empty) empty.hidden = shown !== 0;
    if (resetScroll) modal.querySelector('.cookbook-body')?.scrollTo(0, 0);
  }
  /** Cookbook recipes are kept in catalog order for the current Town Hall. */
  private cookbook() {
    const m = this.model, recipes = m.armyRecipes;
    const empty = m.townhallLevel < FIRST_RECIPE_TOWN_HALL
      ? `Featured and Creator recipes start appearing at Town Hall ${FIRST_RECIPE_TOWN_HALL}.`
      : `No recipes for Town Hall ${m.townhallLevel} yet.`;
    const occupied = (m.state.armyPresets ?? []).filter(Boolean).length;
    const filter = recipes.length ? `<div class="cookbook-filter"><label for="cookbook-filter">Show<select id="cookbook-filter">${COOKBOOK_FILTERS.map(([value,label]) => `<option value="${value}"${value === this.cookbookFilter ? ' selected' : ''}>${label}</option>`).join('')}</select></label><small role="status" data-cookbook-count>Showing ${recipes.length} of ${recipes.length} recipes</small></div>` : '';
    return `<div class="cookbook-nav">${this.presetTabs()}${filter}</div><div class="modal-body preset-body cookbook-body"><div id="preset-panel-${this.panel}" role="tabpanel" aria-labelledby="preset-tab-${this.panel}"><section class="preset-current cookbook-overview"><h3>Town Hall ${m.townhallLevel} · ${recipes.length} ${recipes.length === 1 ? 'recipe' : 'recipes'}</h3><p>Current army · ${occupied} of 3 slots saved</p>${this.quickCapacity(m.state.army,m.state.spells)}${recipes.length ? '<p>Use replaces your army. Save keeps a copy in Quick armies.</p>' : ''}</section>${recipes.length ? `${recipes.map(recipe => this.recipeCard(recipe)).join('')}<div class="cookbook-filter-empty" hidden><p>No recipes match this filter.</p>${button('cookbook-filter-reset', 'Show all recipes', 'game-btn stone')}</div>` : `<div class="cookbook-empty"><p>${empty}</p><p>Save your own armies under Quick armies.</p></div>`}</div></div>`;
  }
  private recipeConfirmation?: { id: string; scroll: number };
  private returnToRecipe() {
    const pending = this.recipeConfirmation;
    this.recipeConfirmation = undefined;
    this.show('cookbook');
    if (!pending) return;
    const card = this.modalEl.querySelector<HTMLElement>(`[data-recipe="${pending.id}"]`);
    if (card?.hidden) {
      this.cookbookFilter = 'all';
      this.patchCookbookFilter();
    }
    const body = this.modalEl.querySelector('.cookbook-body');
    if (card) {
      body?.scrollTo(0, pending.scroll);
      const use = card.querySelector<HTMLButtonElement>(`[data-action="recipe-use:${pending.id}"]`);
      const target = use && !use.disabled ? use : card.querySelector<HTMLElement>('.recipe-head h3');
      if (target && body) {
        const rect = target.getBoundingClientRect(), bounds = body.getBoundingClientRect();
        if (rect.top < bounds.top || rect.bottom > bounds.bottom)
          target.scrollIntoView({ block: 'nearest' });
        target.focus({ preventScroll: true });
        return;
      }
    }
    // The recipe might have disappeared, e.g. when the Town Hall upgraded during review.
    body?.scrollTo(0, 0);
    const filter = this.modalEl.querySelector<HTMLSelectElement>('#cookbook-filter');
    if (filter) filter.focus({ preventScroll: true });
    else this.focusPresetTab();
  }
  private reviewLineup(title: string, key: 'current' | 'after', heroes: readonly PresetHero[]) {
    const m = this.model;
    return `<section class="recipe-review-lineup" data-review-lineup="${key}"><h4>${title}</h4>${heroes.length ? heroes.map(hero => {
      const upgrade = m.heroProgress(hero.kind)?.upgradeEnd;
      const equipment = hero.items.map(slug => nativeItemName(slug));
      const pet = hero.pet ? PET_DISPLAY[hero.pet] : 'No pet assigned';
      return `<article class="recipe-review-hero" data-review-hero="${hero.kind}" data-review-items="${html(hero.items.join(','))}" data-review-pet="${hero.pet ?? ''}" data-review-mode="${hero.wardenMode ?? ''}"><img src="${heroRosterIcon(hero.kind)}" alt=""><div><strong>${HERO_SOURCE[hero.kind]}</strong>${upgrade ? '<small class="recipe-review-warning">Unavailable while upgrading</small>' : ''}<small>Equipment: ${equipment.length ? equipment.map(html).join(' · ') : 'None'}</small><small>Pet: ${html(pet)}</small>${hero.wardenMode ? `<small>${hero.wardenMode === 'air' ? 'Air' : 'Ground'} mode</small>` : ''}</div></article>`;
    }).join('') : '<p>No heroes selected in this village.</p>'}</section>`;
  }
  private confirmRecipe() {
    const m = this.model;
    const recipe = m.armyRecipes.find(({ id }) => id === this.recipeConfirmation?.id);
    const review = recipe ? recipeReviewView(m, recipe) : undefined;
    const issue = recipe ? review!.issue : 'This recipe is no longer available.';
    const content = recipe && review ? (() => {
      const family = (kind: 'troops' | 'spells' | 'siege', title: string) => {
        const units = review.units.filter(unit => unit.family === kind);
        if (!units.length) return '';
        return `<section class="recipe-review-unit-group" aria-label="${title}"><h4>${title}</h4>${units.map(unit => {
          const name = isSpellKind(unit.kind) ? SPELLS[unit.kind].name : TROOPS[unit.kind].name;
          const change = unit.after - unit.before;
          return `<div class="recipe-review-unit" data-review-unit="${unit.kind}" data-review-family="${kind}" data-before="${unit.before}" data-after="${unit.after}"><img src="${hudAsset(unit.kind)}" alt=""><strong>${html(name)}</strong><div class="recipe-review-count"><b aria-label="${unit.before} prepared, ${unit.after} after use">${n(unit.before)} → ${n(unit.after)}</b><small data-delta="${change > 0 ? 'added' : change < 0 ? 'removed' : 'same'}">${change > 0 ? `+${n(change)} added` : change < 0 ? `−${n(-change)} removed` : 'Unchanged'}</small></div></div>`;
        }).join('')}</section>`;
      };
      return `<section class="recipe-review-intro"><span class="eyebrow">TOWN HALL ${m.townhallLevel} · RECIPE</span><h2>${html(recipe.name)}</h2><p>Use replaces your prepared army. No resources or gems are spent.</p></section>${issue ? `<p class="recipe-review-blocked" role="status">${html(issue)}</p>` : ''}<section class="recipe-review-section" data-recipe-comparison><h3>Army composition</h3><p class="recipe-review-caption">Prepared now → after using the recipe</p><div class="recipe-review-capacities">${review.capacities.map(cap => `<div class="quick-capacity" data-review-capacity="${cap.kind}" data-before="${cap.before}" data-after="${cap.amount}" data-limit="${cap.limit}" data-capacity-state="${cap.state}"><small>${cap.label}</small><b>${n(cap.before)} → ${n(cap.amount)}</b><small>Capacity ${n(cap.limit)}</small><span class="quick-capacity-meter" aria-hidden="true"><i style="width:${cap.percent}%"></i></span>${cap.state === 'over-capacity' ? '<small class="quick-capacity-note">Above capacity</small>' : ''}</div>`).join('')}</div>${review.queuedTroops || review.queuedSpells ? `<p class="recipe-review-queue" data-review-queue>Waiting preparation will be cleared: ${n(review.queuedTroops)} troop spaces · ${n(review.queuedSpells)} spell spaces.</p>` : ''}${family('troops','Troops')}${family('spells','Spells')}${family('siege','Siege machines')}</section><section class="recipe-review-section"><h3>Hero lineup and equipment</h3><div class="recipe-review-hero-grid">${this.reviewLineup('Current lineup','current',review.currentHeroes)}${this.reviewLineup('After using recipe','after',review.afterHeroes)}</div><div class="recipe-review-notes"><h4>Lineup adjustments</h4>${review.notes.length ? `<ul>${review.notes.map(note => `<li data-review-note>${html(note)}</li>`).join('')}</ul>` : '<p>No substitutions are currently needed.</p>'}</div></section>${this.castleComposition(recipe.castle,true,`castle-review-${recipe.id}`)}`;
    })() : `<section class="recipe-review-intro"><h2>Recipe no longer available</h2><p role="status">${html(issue ?? 'This recipe is no longer available.')}</p><p>Return to the Cookbook to choose a recipe for your current Town Hall. Your army has not changed.</p></section>`;
    return `<div class="modal-body recipe-review-body" data-review-state="${issue ? recipe ? 'blocked' : 'stale' : review?.notes.length ? 'review' : 'ready'}">${content}</div><footer class="recipe-review-footer">${issue ? '<small class="recipe-review-warning">Cannot prepare this recipe. Review the requirements above.</small>' : '<small>Cancel does not apply this recipe.</small>'}<div class="confirm-actions recipe-review-actions">${button('recipe-confirm-cancel','Cancel','game-btn stone')}${button('recipe-confirm-use', 'Use army','game-btn green',`${issue ? 'disabled' : ''} aria-description="${html(issue ?? 'Replace your current army and apply the reviewed lineup')}"`)}</div></footer>`;
  }
  private recipeCard(recipe: ArmyRecipe) {
    const m = this.model, view = cookbookRecipeView(m, recipe);
    const creator = recipe.creator ? ARMY_RECIPE_TEXTS.creator.replace('<creator>', recipe.creator) : 'Featured';
    const siege = presetSiege(recipe.army);
    const presets = m.state.armyPresets ?? [null, null, null];
    const free = presets.findIndex(p => !p);
    const stateLabel = view.state === 'blocked' ? 'Cannot prepare' : view.state === 'review' ? 'Review lineup before use' : 'Ready to use';
    const save = free >= 0
      ? `<div class="recipe-save-choice">${button(`recipe-save:${recipe.id}`, `${icon('Save',16)} ${ARMY_RECIPE_TEXTS.save}`, 'game-btn stone', `title="Save recipe in Quick army slot ${free+1}" aria-description="Save recipe in Quick army slot ${free+1}"`)}<small>Save to slot ${free+1}</small></div>`
      : `<div class="cookbook-overwrite"><p>Save over a Quick army slot · Undo available in Quick armies</p><div class="recipe-slots">${[0,1,2].map(slot => `<div class="recipe-slot-choice">${button(`recipe-save:${recipe.id},${slot}`, String(slot+1), 'game-btn stone', `aria-label="Save over ${html(presets[slot]!.name)}" title="Replace Quick army slot ${slot+1}"`)}<small>${html(presets[slot]!.name)}</small></div>`).join('')}</div></div>`;
    return `<article class="preset-card recipe-card" data-recipe="${recipe.id}" data-recipe-state="${view.state}" data-recipe-guide="${!!recipe.guide}" aria-labelledby="recipe-heading-${recipe.id}"><div class="recipe-head"><h3 id="recipe-heading-${recipe.id}" tabindex="-1">${html(recipe.name)}</h3><small>${html(creator)} · ${armySpace(recipe.army)} troop · ${spellSpace(recipe.spells)} spell spaces${siege ? ` · ${siege} siege` : ''}</small></div><div class="recipe-state-row"><strong class="recipe-state-label">${html(stateLabel)}</strong>${view.savedSlots.length ? `<span class="recipe-saved-note">Saved in slot${view.savedSlots.length === 1 ? '' : 's'} ${view.savedSlots.map(slot => slot+1).join(', ')}</span>` : ''}</div>${this.quickCapacity(recipe.army,recipe.spells)}${view.issue ? `<p class="quick-status-message bad">${html(view.issue)} You can still save this recipe for later.</p>` : view.changes.length ? `<p class="quick-status-message">${view.changes.length} lineup or loadout ${view.changes.length === 1 ? 'note' : 'notes'} to review before using this army.</p>` : '<p class="quick-status-message">All preparation and lineup requirements are met.</p>'}<div class="preset-actions cookbook-card-actions">${button(`recipe-use:${recipe.id}`, `${icon('Check',16)} ${view.issue ? ARMY_RECIPE_TEXTS.cannotTrain : 'Use army'}`, 'game-btn green', `${view.issue ? 'disabled' : ''} aria-description="${html(view.issue ?? (view.changes.length ? 'Review lineup changes before replacing your army' : 'Replace the current prepared army'))}"`)}${recipe.guide ? `<a class="game-btn stone" href="${html(recipe.guide)}" target="_blank" rel="noopener noreferrer" title="Opens the creator’s video in a new tab">${icon('Play',16)} Watch guide</a>` : ''}${save}</div>${this.quickArmyComposition(recipe.army,recipe.spells,`recipe-${recipe.id}`)}${recipe.heroes.length ? this.presetHeroes(recipe,ARMY_RECIPE_TEXTS.autofix) : ''}${this.castleComposition(recipe.castle,true,`castle-${recipe.id}`)}</article>`;
  }
  private battleLog() {
    const v = battleLogView(this.model);
    const date = (at: number) => {
      const d = new Date(at);
      return Number.isFinite(d.getTime())
        ? `${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })} · ${d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`
        : 'Unknown date';
    };
    const row = (view: ReturnType<typeof battleLogRow>) => {
      const r = view.record, result = r.result;
      const loot = view.loot.length
        ? `<div class="raid-wallet" aria-label="Raid loot received">${view.loot.map(l=>`<span data-log-loot="${l.kind}">${resource(l.kind)} <span><small>${GEM_TEXTS[l.kind]}</small><b data-log-received>${n(l.received)}</b></span></span>`).join('')}</div>`
        : r.ladder ? '<p>No raid loot; trophy stake only.</p>' : '<p>Practice · no army losses or rewards</p>';
      const overflow = view.lost
        ? `<p class="raid-overflow">Loot lost to storage limits: ${view.loot.filter(l=>l.lost).map(l=>`<span data-log-lost="${l.kind}">${n(l.lost)} ${GEM_TEXTS[l.kind]}</span>`).join(' · ')}</p>`
        : '';
      const trophies = r.ladder || result.trophies !== 0
        ? `<p class="raid-trophies">${icon('Trophy',17)} <b data-log-trophies>${result.trophies > 0 ? '+' : ''}${result.trophies}</b> trophies${r.ladder ? ` · opponent ${n(r.ladder.opponent)} · stake +${n(r.ladder.win)} / −${n(r.ladder.loss)}` : ' · historic record'}</p>`
        : '';
      const cargo = view.cargo
        ? `<section class="raid-cargo"><h4>Practice siege cargo · Castle level ${view.cargo.castleLevel}</h4><ul>${view.cargo.troops.map(t=>`<li data-log-cargo-kind="${t.kind}"><img src="${hudAsset(t.kind)}" alt=""><span>${n(t.count)} × ${html(TROOPS[t.kind].name)} · Level ${t.level}</span></li>`).join('')}</ul><p>Recorded loadout; retry uses current village research and capacity.</p></section>`
        : '';
      const actions = [
        ...(view.canReplay ? [
          button(`replay:${r.id}`, `${icon('Play',16)} Watch replay`, 'game-btn blue replay-watch', `id="log-watch-${r.id}" aria-description="Watch this attack without changing your village"`),
          button(`replay-export:${r.id}`, `${icon('Download',16)} Export replay`, 'game-btn stone', `id="log-export-${r.id}" aria-description="Download a portable replay file for this attack"`),
        ] : []),
        ...(view.retry ? [button(view.retry.action, `${icon('Swords',16)} ${html(view.retry.label)}`, 'game-btn stone', `id="log-retry-${r.id}" ${view.retry.enabled ? '' : 'disabled'} aria-description="${html(view.retry.reason)}"`)] : []),
      ];
      return `<article class="raid-record" data-raid-id="${r.id}" data-log-mode="${view.mode}" aria-labelledby="raid-title-${r.id}"><header class="raid-record-head"><div><span class="raid-mode-label">${view.modeLabel}</span><small class="raid-date">${html(date(r.at))}</small><h3 id="raid-title-${r.id}" tabindex="-1">${html(view.name)}</h3></div><div class="raid-score"><strong>${view.title}</strong><b>${result.destruction}%</b><span role="img" aria-label="${starCountLabel(result.stars)}">${'★'.repeat(result.stars)}<i>${'★'.repeat(3-result.stars)}</i></span></div></header><p class="raid-duration">${icon('Clock3',14)} Elapsed ${clock(r.duration)}</p><div class="raid-loot">${loot}${overflow}${trophies}</div><section class="raid-army"><h4 class="deployed-label">ARMY USED</h4><p>${n(view.troops)} troops · ${n(view.siege)} siege machines · ${n(view.spellCount)} spells</p>${view.troops || view.siege || view.spellCount ? this.composition(r.deployed,r.spells) : ''}${view.heroes.map(h=>`<p class="hero-log">${html(HERO_SOURCE[h.kind])} · Level ${h.level} · ${h.abilityUsed ? 'Ability used' : 'Ability unused'}</p>`).join('')}</section>${cargo}${view.canReplay?'':`<p class="replay-unavailable">${icon('Info',15)} <span>Replay unavailable · ${html(view.replayReason)}</span></p>`}${view.retry && !view.retry.enabled ? `<p class="raid-retry-note" data-log-retry-note>${html(view.retry.reason)}</p>` : view.mode === 'legacy' ? '<p class="raid-retry-note">Historic valley record. Replay or review this result; legacy maps are not offered in the current campaign.</p>' : ''}${actions.length ? `<div class="raid-actions">${actions.join('')}</div>` : ''}</article>`;
    };
    return `<div class="replay-import-bar battle-log-toolbar"><div><h2 id="battle-log-heading" tabindex="-1">${v.rows.length}/20 attacks</h2><small>${v.recordings} compatible ${v.recordings===1?'recording':'recordings'} · new attacks retain up to five recent replays</small></div>${button('replay-import', `${icon('Upload',17)} Open shared replay`, 'game-btn blue', 'id="log-import" aria-description="Watch a replay file without replacing your village"')}</div><div class="modal-body battle-log-body" id="battle-log-details" role="region" aria-label="Recorded attacks" tabindex="0">${v.rows.length ? v.rows.map(row).join('') : `<div class="empty-log">${icon('ScrollText',48)}<h2>Your story starts here</h2><p>Complete a campaign, Ladder or practice attack to record the result and army used.</p>${v.armyReady ? button('practice','Practice your defense','game-btn blue','id="log-empty-action"') : button('log-prepare','Prepare army','game-btn blue','id="log-empty-action" aria-description="Open Army and prepare for a practice attack"')}</div>`}</div>`;
  }
  /** Return to the actual inspected tile, preserving a compatible catalog filter and scroll. */
  private returnToUnitArmy(kind: ResearchKind) {
    const spell = isSpellKind(kind);
    if (this.drawerBefore?.panel === 'army' && !this.model.battle) this.closePanel();
    else this.showDrawer('army');
    if (!this.armyShown(kind, spell)) {
      this.armyFilter = { query: '', show: 'all', family: spell ? 'spells' : 'all' };
      this.render();
    }
    const info = this.drawerEl.querySelector<HTMLButtonElement>(
      `[data-action="${spell ? 'spell' : 'troop'}-info:${kind}"]`,
    );
    info?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    info?.focus({ preventScroll: true });
  }
  private unitInfoResearch(kind: ResearchKind) {
    const m = this.model;
    const spell = isSpellKind(kind);
    const original = spell ? undefined : superOriginal(kind);
    const base = original ?? kind;
    const name = isSpellKind(base) ? SPELLS[base].name : TROOPS[base].name;
    const q = this.researchQuote(base);
    const available = m.laboratory;
    const requiredTownHall = unlockTownHall('laboratory');
    const buildingLab = m.state.buildings.some((b) => b.kind === 'laboratory' && b.constructing);
    const note = q.max
      ? 'Maximum permanent level reached.'
      : q.active
        ? `Research in progress · ${name} level ${q.nextLevel}`
        : !available
          ? m.townhallLevel < requiredTownHall
            ? `Research unlocks at Town Hall ${requiredTownHall}.`
            : buildingLab
              ? 'Complete Laboratory construction to begin research.'
              : `Build a Laboratory to research this ${spell ? 'spell' : 'troop'}.`
          : q.gated
            ? q.reason
            : m.state.research
              ? 'The Laboratory is busy.'
              : 'Open the Laboratory to review this upgrade.';
    return `<section class="troop-detail-research" data-${spell ? 'spell' : 'troop'}-research-kind="${base}"><span class="${spell ? 'detail-research-label' : 'eyebrow'}">PERMANENT RESEARCH</span><strong>${html(original ? name + ' · ' : '')}Level ${q.level}${q.max ? ' · Max' : ` → ${q.nextLevel}`}</strong><small>${html(note)}${q.active && m.state.research ? ` · <b data-research>${time((m.state.research.end - m.clock) / 1000)}</b> remaining` : ''}</small>${q.max || q.active ? '' : `<span class="troop-research-quote">${resource(q.researchResource)} <b>${n(q.cost)} ${q.currency}</b> · ${time(m.researchSeconds(base))} · Lab level ${q.requiredLab}</span>`}</section>`;
  }
  private troopInfo() {
    const kind = this.inspectedTroop,
      level = this.model.battle ? this.model.troopLevel(kind) : this.model.armyLevel(kind),
      displayLevel = this.model.troopDisplayLevel(kind) + level - this.model.troopLevel(kind),
      d = this.model.troopStats(kind, level),
      native = nativeUnitStats(kind, level),
      direct = !troopSummonsOnly(native),
      burst =
        kind === 'superdragon' && (!this.model.battle || this.model.battle.nativeSuperDragonBurst)
          ? superDragonBurstStats(native.level)
          : undefined,
      flameBurst =
        kind === 'flameflinger' &&
        (!this.model.battle || this.model.battle.nativeFlameFlingerBursts)
          ? flameFlingerBurstStats(native.level)
          : undefined,
      stoneSlammer =
        kind === 'stoneslammer' &&
        (!this.model.battle || !!this.model.battle.nativeStoneSlammerAttacks),
      rollingLog =
        kind === 'loglauncher' &&
        (!this.model.battle || !!this.model.battle.nativeLogLauncherPiercing),
      launcher =
        kind === 'trooplauncher' &&
        (!this.model.battle || !!this.model.battle.nativeTroopLauncherFriendly),
      guide = troopCombatGuide(kind, native, {
        superDragonBurst: !this.model.battle || !!this.model.battle.nativeSuperDragonBurst,
        stoneSlammerAttacks: !this.model.battle || !!this.model.battle.nativeStoneSlammerAttacks,
        troopLauncherFriendly:
          !this.model.battle || !!this.model.battle.nativeTroopLauncherFriendly,
        logLauncherPiercing: !this.model.battle || !!this.model.battle.nativeLogLauncherPiercing,
        drillSurfaceWalls: !this.model.battle || !!this.model.battle.nativeDrillSurfaceWalls,
        flameFlingerWallPulse:
          !this.model.battle || !!this.model.battle.nativeFlameFlingerWallPulse,
        flameFlingerBurnOverlap:
          !this.model.battle || !!this.model.battle.nativeFlameFlingerBurnOverlap,
        flameFlingerBursts: !this.model.battle || !!this.model.battle.nativeFlameFlingerBursts,
        siegeBarracksTroops: !this.model.battle || !!this.model.battle.nativeSiegeBarracksTroops,
        wallWreckerWindup: !this.model.battle || !!this.model.battle.nativeWallWreckerWindup,
        battleDrillWindup: !this.model.battle || !!this.model.battle.nativeBattleDrillWindup,
      }),
      original = superOriginal(kind),
      boostNote =
        level > this.model.troopLevel(kind)
          ? `<p class="hero-stats-note potion-level">Power Potion · Researched ${original ? `${TROOPS[original].name} ` : ''}level ${this.model.troopLevel(original ?? kind)} · <b data-boost-end="${this.model.state.boosts!.army!.end}">${time(this.model.boostLeft('army'))}</b> left</p>`
          : '',
      description = troopDetailDescription(kind, d.description);
    const healingStats = d.healer ? native : undefined;
    const heroHealingScale =
      kind === 'healer' && this.model.battle && !this.model.battle.nativeHealerHeroScaling
        ? 0.55
        : (healingStats?.heroMultiplier ?? 1);
    const target = d.healer
      ? healingStats?.airTargets
        ? 'Friendly ground and air troops'
        : 'Friendly ground troops'
      : troopFavoriteTarget(native);
    const tactic =
      guide.tactic ??
      (d.healer
        ? kind === 'druid'
          ? `Heals friendly ground and air troops with bouncing pulses, then stops healing and transforms into a Bear that targets defenses. The Bear keeps the Druid's health percentage. Heroes receive ${Math.round(heroHealingScale * 100)}% healing.`
          : `Deploy behind a ground army. Healing pulses land where the ally was when cast, restoring nearby ground troops. Heroes receive ${Math.round(heroHealingScale * 100)}% healing. Additional Healers have diminishing effectiveness; eight or more add no further healing to the same group.`
        : kind === 'dragon'
          ? 'Fly over walls and burn clustered buildings. Dragons have no favorite target, so clear outer buildings to guide them toward Air Defenses.'
          : kind === 'pekka'
            ? 'Open the walls and funnel this heavy attacker into the base. Support with Healers or spells; P.E.K.K.A has no preferred target or bonus against walls.'
            : d.wallBreaker
              ? 'Let Giants draw defensive fire first. Reaching a wall deals both attack and death damage; being defeated on the way deals only death damage. Both deal 40× damage to walls.'
              : d.prefersResources
                ? 'Clear a route through the walls, then send Goblins toward storages. Loot is released with each hit, so a quick raid can pay even without a star.'
                : kind === 'balloon'
                  ? 'Bombs damage nearby buildings when they land. Remove Air Defenses before sending Balloons over the walls.'
                  : d.flying
                    ? 'Fly over Walls to reach exposed buildings. Support against air defenses and spread out to avoid area damage.'
                    : d.prefersDefenses || native.preferredClass === 'Defense'
                      ? 'Deploy first to draw defensive fire, then send your more fragile troops behind.'
                      : 'Spread your deployment to avoid mortar splash. Support your frontline with ranged damage and spells.');
    const rows: [string, string][] = [
      original
        ? [
            'Boost requirement',
            `TH${this.model.superMinimumTownHall(kind)} · ${TROOPS[original].name} level ${superMinimum(kind)}`,
          ]
        : ['Unlock requirement', `${BUILDINGS[troopFacility(kind)].name} ${TROOP_UNLOCK[kind]}`],
      ['Favorite target', target],
      ...(direct
        ? ([
            [
              d.healer
                ? 'Healing per second'
                : flameBurst
                  ? 'Direct damage per second'
                  : stoneSlammer
                    ? 'Primary damage per second'
                    : rollingLog
                      ? 'Log damage per second'
                      : 'Damage per second',
              damageNumber((d.heal ?? d.damage) / d.rate),
            ],
            [
              d.healer
                ? launcher
                  ? 'Healing per barrel'
                  : 'Healing per pulse'
                : burst
                  ? 'Damage per flame'
                  : flameBurst
                    ? 'Damage per projectile'
                    : stoneSlammer
                      ? 'Primary damage per hit'
                      : rollingLog
                        ? 'Log damage per hit'
                        : 'Damage per hit',
              damageNumber(d.heal ?? burst?.damage ?? flameBurst?.damage ?? d.damage),
            ],
          ] as [string, string][])
        : []),
      ['Hitpoints', n(d.hp)],
      [isSiege(kind) ? 'Siege reserve space' : 'Housing space', `${d.space}`],
      ['Movement', troopMovement(native)],
      ['Movement speed', `${d.speed} tiles/s`],
      ...(direct
        ? ([
            [
              d.healer ? (launcher ? 'Reinforcement range' : 'Healing range') : 'Attack range',
              `${d.range} tile${d.range === 1 ? '' : 's'}`,
            ],
            [
              d.healer
                ? launcher
                  ? 'Barrel interval'
                  : 'Healing interval'
                : burst || flameBurst
                  ? 'Burst interval'
                  : 'Attack interval',
              `${burst?.period ?? flameBurst?.period ?? d.rate}s`,
            ],
          ] as [string, string][])
        : []),
    ];
    if (!d.healer) rows.splice(2, 0, ['Attack targets', troopAttackTargets(native)]);
    // Keep the main health and combat stats ahead of longer ability detail lists.
    const healthRow = rows.findIndex(([label]) => label === 'Hitpoints');
    if (healthRow >= 0) rows.splice(d.healer ? 2 : 3, 0, rows.splice(healthRow, 1)[0]);
    if (d.splash) rows.push([d.healer ? 'Healing radius' : 'Attack splash', `${d.splash} tiles`]);
    if (d.healer)
      rows.push(['Hero healing per second', damageNumber((d.heal! / d.rate) * heroHealingScale)]);
    if (d.deathDamage) {
      rows.push(['Damage on destruction', damageNumber(d.deathDamage)]);
      rows.push(['Death blast radius', `${d.deathRadius} tiles`]);
    }
    if (kind === 'wallbreaker' || kind === 'superwallbreaker') {
      const battle = this.model.battle;
      const separateBlasts =
        !battle || (kind === 'wallbreaker' ? battle.nativeWallBreakerWindup : battle.nativeSuperWallBreakerDeath);
      const attackDamage = d.damage * native.preferredMultiplier;
      const deathDamage = (d.deathDamage ?? 0) * native.preferredMultiplier;
      if (separateBlasts) {
        rows.push(
          ['Attack damage vs walls', damageNumber(attackDamage)],
          ['Death damage vs walls', damageNumber(deathDamage)],
        );
      } else {
        rows.push(['Combined blast damage vs walls', damageNumber(attackDamage + deathDamage)]);
      }
    }
    const core = rows.length;
    rows.push(...guide.facts);
    const availability = this.model.battle ? '' : (() => {
      const view = troopDetailAvailability(this.model, kind);
      return `<div class="troop-availability" data-troop-availability="${view.state}"><strong>${icon(view.state === 'ready' ? 'Check' : view.state === 'locked' ? 'LockKeyhole' : 'Info', 15)} ${html(view.label)}</strong><span>${html(view.detail)}</span><small>${n(view.prepared)} prepared${view.boostEnd ? ` · Boost active · <b data-boost-end="${view.boostEnd}">${time((view.boostEnd - this.model.clock) / 1000)}</b> left` : ''}</small></div>`;
    })();
    return `<div class="modal-body troop-info-body" data-troop-kind="${kind}"><div class="troop-info-scroll" id="troop-details-scroll" role="region" aria-label="Troop statistics and requirements" tabindex="0"><div class="troop-info-hero"><img src="${asset(kind)}" alt="${html(d.name)}"><div><span class="eyebrow">${direct ? d.role : 'SUMMONER'} · LEVEL ${displayLevel}</span><h2>${html(d.name)}</h2><p>${html(description)}</p>${availability}</div></div>${boostNote}<dl class="troop-stats">${rows.map(([label, value], i) => `<div data-troop-stat-group="${i < core ? 'core' : 'ability'}"><dt>${html(label)}</dt><dd>${html(value)}</dd></div>`).join('')}</dl><p class="troop-tactic">${icon('Info', 20)}<span>${html(tactic)}</span></p>${this.model.battle ? '' : this.unitInfoResearch(kind)}</div><div class="troop-info-actions">${button('army', `${icon('Swords', 18)} Train troops`, 'game-btn green', `title="Return to ${html(d.name)} in the Army catalog" aria-description="Opens the Army catalog at this troop"`)}${this.model.battle ? '' : button(`research-view:${original ?? kind}`, `${icon('FlaskConical', 18)} ${original ? 'Research base troop' : 'Research troop'}`, 'game-btn blue', `aria-label="${original ? 'Research base troop' : 'Research troop'}: ${html(TROOPS[original ?? kind].name)}"`)}</div></div>`;
  }
  private spellInfo() {
    const kind = this.inspectedSpell,
      level = this.model.battle ? this.model.spellLevel(kind) : this.model.armySpellLevel(kind),
      d = this.model.spellStats(kind, level),
      battle = this.model.battle,
      currentRules = !battle || !!battle.nativeContentExpansion,
      guide = spellCombatGuide(kind, level, {
        fullHaste: !battle || !!battle.nativeHasteTroopSpeed,
        iceBlockBuildingImmunity: !battle || !!battle.nativeIceBlockBuildingImmunity,
      }),
      boostNote =
        level > this.model.spellLevel(kind)
          ? `<p class="hero-stats-note potion-level">Power Potion · Researched level ${this.model.spellLevel(kind)} · <b data-boost-end="${this.model.state.boosts!.army!.end}">${time(this.model.boostLeft('army'))}</b> left</p>`
          : '';
    const rows: [string, string][] = [
      ['Unlock requirement', spellUnlockLabel(kind)],
      ['Housing space', `${d.space}`],
      ['Effect radius', `${d.radius} tiles`],
      [
        'Targets',
        guide?.targets ??
          (kind === 'freeze'
            ? 'Defenses and defending troops'
            : kind === 'clone'
              ? 'Eligible friendly troops'
              : kind === 'recall'
                ? currentRules ? 'Deployed friendly troops and heroes' : 'Your own troops'
              : kind === 'jump'
                ? 'Walls beneath the ring'
                : kind === 'revive'
                  ? 'Your fallen hero'
                  : 'Ground and air troops'),
      ],
    ];
    if (guide) rows.push(...guide.facts);
    else if (kind === 'jump')
      rows.push(['Damage', 'None'], ['Breach holds for', `${jumpSeconds(level)}s`]);
    else if (kind === 'clone') {
      rows.push(
        ['Damage', 'None'],
        ['Housing copied', `${cloneHousing(level)}`],
        ['Each copy lives', `${CLONE_LIFETIME}s`],
      );
      if (currentRules)
        rows.push([
          'Ineligible targets',
          !battle || battle.nativePetCloneImmunity
            ? 'Heroes, pets, Siege Machines and Totems'
            : 'Heroes, Siege Machines and Totems',
        ]);
    } else if (kind === 'recall') {
      rows.push(['Damage', 'None'], ['Housing recalled', `${recallHousing(level)}`]);
      if (currentRules) {
        rows.push(
          ['Recall priority', 'Heroes, then larger troops'],
          ['Ineligible targets', 'Siege Machines, Totems and Clone copies'],
        );
        if (!battle || battle.nativeRecallPetCapacity)
          rows.push(['Accompanying pets', 'May use extra housing']);
      }
    } else if (kind === 'revive')
      rows.push(
        ['Damage', 'None'],
        ['Hero returns with', `${Math.round(reviveFraction(level) * 100)}%`],
      );
    else if (kind === 'freeze')
      rows.push(['Damage', 'None'], ['Freeze duration', `${freezeSeconds(level)}s`]);
    else if (kind === 'heal')
      rows.push(
        ['Total troop healing', n(d.heal * HEAL_PULSES)],
        ['Total hero healing', damageNumber(d.heal * HEAL_PULSES * HEAL_HERO_MULTIPLIER)],
        ['Healing per pulse', `${d.heal}`],
        ['Pulses', `${HEAL_PULSES} · every ${SPELL_PULSE_INTERVAL}s`],
        ['Spell duration', `${damageNumber(d.duration)}s`],
      );
    else {
      rows.push(
        ['Damage increase', `+${d.damageBoost}%`],
        ['Movement increase', `+${d.speedBoost / 8} tiles/s`],
        ['Spell duration', `${d.duration}s`],
        ['Effect lingers', `${RAGE_LINGER}s after the last pulse`],
        ['Hero effectiveness', '50% of each boost'],
      );
      if (!battle || battle.nativeRageRules) {
        const preferred = rageModifiers(nativeRow('spells', SPELL_SOURCE.rage, level), false, true);
        rows.push(['Movement increase with favorite target', `+${damageNumber(preferred.speed)} tiles/s`]);
      }
    }
    const tactic =
      guide?.tactic ??
      (kind === 'jump'
        ? 'Lay it over the wall you want opened, not over your troops. Ground troops walk straight across while the ring holds, and the wall is still standing when it closes.'
        : kind === 'clone'
          ? 'Copy what is already winning, not what is about to die. Copies are made at full health and fade after half a minute whatever happens to them.'
          : kind === 'recall'
            ? currentRules
              ? 'Recall eligible troops and heroes to redeploy them elsewhere. Heroes are selected first, then larger troops; Clone copies, Totems and Siege Machines are not recalled.'
              : 'Take troops back out of a corner they cannot win and send them somewhere better. Recalled troops return to your hand at full count; Clone copies have nowhere to go and are lost.'
            : kind === 'revive'
              ? 'Cast it where your hero fell. The hero stands back up part way healed, keeping whatever ability charge it had left.'
              : kind === 'freeze'
                ? 'Cast it over the defences that are firing, not the ones ahead. Frozen defences stop mid-reload and pick a target again when they thaw, and frozen defenders stop where they stand. It deals no damage, so it buys time rather than destruction.'
                : kind === 'heal'
                  ? 'Place Healing where damaged troops will stay. Each spell heals independently, so overlapping rings stack. Heroes receive 55% of the healing; defeated troops cannot be revived.'
                  : 'Lead your troops with the ring. Damage and movement increase without changing attack speed. Overlapping Rage spells do not add their boosts, and the stronger spell or hero ability boost takes effect.');
    const availability = battle ? '' : (() => {
      const view = spellDetailAvailability(this.model, kind);
      return `<div class="troop-availability" data-spell-availability="${view.state}"><strong>${icon(view.state === 'ready' ? 'Check' : view.state === 'locked' ? 'LockKeyhole' : 'Info', 15)} ${html(view.label)}</strong><span>${html(view.detail)}</span><small>${n(view.prepared)} prepared</small></div>`;
    })();
    return `<div class="modal-body troop-info-body spell-info-body" data-spell-kind="${kind}"><div class="troop-info-scroll" id="spell-details-scroll" role="region" aria-label="Spell effects and requirements" tabindex="0"><div class="troop-info-hero"><img src="${hudAsset(kind)}" alt="${html(d.name)}"><div><span class="eyebrow">${d.role} · LEVEL ${level}</span><h2>${html(d.name)}</h2><p>${html(spellDetailDescription(kind, d.description, currentRules))}</p>${availability}</div></div>${boostNote}<dl class="troop-stats">${rows.map(([label, value], i) => `<div data-troop-stat-group="${i < 4 ? 'core' : 'ability'}"><dt>${html(label)}</dt><dd>${html(value)}</dd></div>`).join('')}</dl><p class="troop-tactic">${icon('Info', 20)}<span>${html(tactic)}</span></p>${battle ? '' : this.unitInfoResearch(kind)}</div><div class="troop-info-actions">${button('army', `${icon('Sparkles', 18)} Brew spells`, 'game-btn green', `title="Return to ${html(d.name)} in the Army catalog" aria-description="Opens the Army catalog at this spell"`)}${battle ? '' : button(`research-view:${kind}`, `${icon('FlaskConical', 18)} Research spell`, 'game-btn blue', `title="Review ${html(d.name)} research"`)}</div></div>`;
  }
  private surrenderTime(view: NonNullable<ReturnType<typeof surrenderView>>) {
    return `Elapsed ${clock(view.elapsed)} · ${view.timed ? `${battleClockValue(this.model.battle!)} left` : 'No time limit'}`;
  }
  private surrenderBonus(view: NonNullable<ReturnType<typeof surrenderView>>) {
    const bonus = view.bonus;
    if (!bonus) return '';
    return bonus.auto
      ? `${bonus.before} + ${bonus.earned} = ${bonus.total} stars. A Star Bonus will pay into ${bonus.destination} (storage limits apply); ${bonus.total - bonus.full} stars remain banked.`
      : `${bonus.before} + ${bonus.earned} = ${bonus.total}/${bonus.full} stars banked. ${bonus.cooldownSeconds ? `Cooldown: ${time(bonus.cooldownSeconds)}.` : bonus.total >= bonus.full ? 'Ready to collect after returning home.' : 'Progress toward your next Star Bonus.'}`;
  }
  private surrender() {
    const v = surrenderView(this.model);
    if (!v) return '';
    const r = v.settlement;
    const loot = v.loot.length
      ? `<section class="surrender-section" aria-label="Raid loot"><h2>Raid loot</h2><table class="surrender-table"><thead><tr><th scope="col">Resource</th><th scope="col">Taken</th><th scope="col">Keep</th><th scope="col">Lost</th></tr></thead><tbody>${v.loot.map((row) => `<tr data-surrender-loot="${row.kind}"><th scope="row">${resource(row.kind)} <span>${GEM_TEXTS[row.kind]}</span></th><td data-surrender-taken>${n(row.taken)}</td><td class="surrender-positive" data-surrender-kept>${n(row.keep)}</td><td class="surrender-lost" data-surrender-lost>${n(row.lost)}</td></tr>`).join('')}</tbody></table><p data-surrender-loot-note>${v.lost ? 'Storage limits prevent some taken loot from being kept. Lost loot does not return to the target.' : 'Taken loot fits in your village storage. Loot left at the target remains available.'}</p></section>`
      : `<section class="surrender-section"><h2>${v.mode === 'ladder' ? 'Trophies' : 'Practice rewards'}</h2>${v.mode === 'ladder' ? `<div class="surrender-trophy"><b data-surrender-trophy>${icon('Trophy', 19)} <span>${this.signedTrophies(r.trophies)}</span></b><span data-surrender-trophy-balance>${n(v.trophiesBefore)} → ${n(v.trophiesAfter)} trophies</span></div><p>No raid loot. Your score determines the trophy change.</p>` : '<p>No loot, trophies or Star Bonus progress from this practice.</p>'}</section>`;
    return `<div class="modal-body surrender-body" data-surrender-mode="${v.mode}" role="region" aria-label="Current battle outcome" tabindex="0">
      <section class="surrender-score"><div class="surrender-match"><small>${html(v.modeLabel)}</small><h2>${html(v.name)}</h2></div><div class="surrender-score-row"><div><strong data-surrender-outcome>${v.outcome}</strong><p class="confirm-line"><b data-surrender-destruction>${r.destruction}% destruction</b><span>·</span><b data-surrender-stars>${r.stars} ${r.stars === 1 ? 'star' : 'stars'}</b></p></div><div class="surrender-stars" role="img" aria-label="${starCountLabel(r.stars)}" data-surrender-star-display>${[0,1,2].map((i) => `<span class="${i < r.stars ? 'earned' : ''}">★</span>`).join('')}</div></div><small data-surrender-time>${this.surrenderTime(v)}</small></section>
      ${loot}
      ${v.best ? `<section class="surrender-section surrender-compact"><h2>Campaign record</h2><p data-surrender-best>Best stars: ${v.best.before} → ${v.best.after} of 3. A lower result never replaces your best.</p></section>` : ''}
      <section class="surrender-section"><h2>Army</h2><p>${html(v.armyNote)}</p><table class="surrender-table surrender-army"><thead><tr><th scope="col">Units</th><th scope="col">At entry</th><th scope="col">In tray</th><th scope="col">Home now</th></tr></thead><tbody>${v.groups.map((g) => `<tr data-surrender-army="${g.kind}"><th scope="row">${g.label}</th><td data-surrender-carried>${n(g.carried)}</td><td data-surrender-retained>${n(g.retained)}</td><td class="surrender-positive" data-surrender-home>${n(g.home)}</td></tr>`).join('')}</tbody></table><p data-surrender-splits ${v.splitRetained ? '' : 'hidden'}>Recalled split units in tray: <b>${n(v.splitRetained)}</b>. These units are battle-only.</p></section>
      ${v.bonus ? `<section class="surrender-section surrender-compact"><h2>Star Bonus</h2><p data-surrender-bonus>${html(this.surrenderBonus(v))}</p></section>` : ''}
      <p class="surrender-warning" data-surrender-guide ${v.guideActive ? '' : 'hidden'}>Ending also closes the active practice guide.</p>
      <p class="surrender-warning">${icon('Info', 16)} <span>This review does not pause combat. The outcome can change until you end the battle.</span></p>
      </div><footer class="modal-footer confirm-actions surrender-actions">${button('close', 'Keep fighting', 'game-btn green', 'data-surrender-keep aria-description="Dismiss this review and continue combat"')}${button('end', `${icon('Flag', 18)} End battle`, 'game-btn red', 'aria-description="Finish this battle at the current result"')}</footer>`;
  }
  private patchSurrender() {
    const view = this.surrenderBattle === this.model.battle ? surrenderView(this.model) : null;
    const body = this.modalEl.querySelector<HTMLElement>('.surrender-body');
    if (
      !view ||
      !body ||
      body.dataset.surrenderMode !== view.mode ||
      body.querySelector('.surrender-match h2')?.textContent !== view.name
    ) {
      const end = this.modalEl.querySelector<HTMLButtonElement>('[data-action="end"]');
      if (end) end.disabled = true;
      return false;
    }
    const r = view.settlement;
    const patch = (selector: string, value: string) => setText(body.querySelector(selector), value);
    patch('[data-surrender-destruction]', `${r.destruction}% destruction`);
    patch('[data-surrender-stars]', `${r.stars} ${r.stars === 1 ? 'star' : 'stars'}`);
    patch('[data-surrender-outcome]', view.outcome);
    patch('[data-surrender-time]', this.surrenderTime(view));
    const stars = body.querySelector<HTMLElement>('[data-surrender-star-display]');
    if (stars?.getAttribute('aria-label') !== starCountLabel(r.stars)) {
      stars?.setAttribute('aria-label', starCountLabel(r.stars));
      stars?.querySelectorAll('span').forEach((el, i) => el.classList.toggle('earned', i < r.stars));
    }
    for (const row of view.loot) {
      const item = body.querySelector(`[data-surrender-loot="${row.kind}"]`);
      setText(item?.querySelector('[data-surrender-taken]'), n(row.taken));
      setText(item?.querySelector('[data-surrender-kept]'), n(row.keep));
      setText(item?.querySelector('[data-surrender-lost]'), n(row.lost));
    }
    patch('[data-surrender-loot-note]', view.lost ? 'Storage limits prevent some taken loot from being kept. Lost loot does not return to the target.' : 'Taken loot fits in your village storage. Loot left at the target remains available.');
    patch('[data-surrender-trophy] span', this.signedTrophies(r.trophies));
    patch('[data-surrender-trophy-balance]', `${n(view.trophiesBefore)} → ${n(view.trophiesAfter)} trophies`);
    if (view.best) patch('[data-surrender-best]', `Best stars: ${view.best.before} → ${view.best.after} of 3. A lower result never replaces your best.`);
    for (const row of view.groups) {
      const item = body.querySelector(`[data-surrender-army="${row.kind}"]`);
      setText(item?.querySelector('[data-surrender-carried]'), n(row.carried));
      setText(item?.querySelector('[data-surrender-retained]'), n(row.retained));
      setText(item?.querySelector('[data-surrender-home]'), n(row.home));
    }
    const splits = body.querySelector<HTMLElement>('[data-surrender-splits]');
    if (splits) {
      splits.hidden = !view.splitRetained;
      setText(splits.querySelector('b'), n(view.splitRetained));
    }
    patch('[data-surrender-bonus]', this.surrenderBonus(view));
    const guide = body.querySelector<HTMLElement>('[data-surrender-guide]');
    if (guide) guide.hidden = !view.guideActive;
    return true;
  }
  private xbowModeOptions(b: Building) {
    return `<div class="xbow-mode-options" role="group" aria-label="X-Bow targeting">${(
      [
        ['ground', 'Ground only'],
        ['both', 'Ground & air'],
      ] as const
    ).map(([mode, label]) => {
      const active = mode === (b.xbowMode ?? 'ground');
      return button(
        `xbow-mode:${mode}`,
        `<span>${label}</span><small>${xbowRange(mode)} tiles</small>`,
        `game-btn ${active ? 'green' : 'stone'}`,
        `aria-pressed="${active}"`,
      );
    }).join('')}</div>`;
  }
  private info() {
    const m = this.model;
    const b = m.state.buildings.find((v) => v.id === m.selected);
    if (!b) return '<div class="modal-body"><p>Select a building first.</p></div>';
    const d = BUILDINGS[b.kind];
    const capped = b.level >= d.maxLevel;
    const destination = buildingDetailDestination(b);
    const now = statRows(b, b.level, m.townhallLevel);
    const next = destination
      ? statRows(destination.building, destination.building.level, m.townhallLevel)
      : [];
    const compared = compareBuildingStats(now, next, !destination);
    const portrait = b.crafted
      ? craftedArt(b.crafted, craftedArtTier(b.crafted, b.craftedModules?.[b.crafted]))
      : hudAsset(
          b.kind,
          b.level,
          b.skeletonMode,
          b.xbowMode,
          b.infernoMode,
          b.spellMode ?? b.spellTowerWeapon,
          b.gearMode,
        );
    const townHallUpgrade = b.kind === 'townhall' && !capped && !b.upgradeEnd;
    const mergeBlocker = townHallUpgrade ? m.townHallMergeIssue(b.level) : null;
    const issue = townHallUpgrade ? m.upgradeIssue(b) : null;
    const heroHallBlocker = issue?.requiredBuilding === 'herohall' ? issue.reason : null;
    const merges = townHallUpgrade ? townHallMergeInputs(b.level + 1) : [];
    const nextUnlocks =
      b.kind === 'barracks' || b.kind === 'darkbarracks' || b.kind === 'workshop'
        ? TROOP_ORDER.filter((k) => facilityUnlocks(b.kind, b.level + 1).includes(k)).map(
            (k) => TROOPS[k].name,
          )
        : b.kind === 'spellfactory' || b.kind === 'darkspellfactory'
          ? SPELL_ORDER.filter(
              (k) => spellFactory(k) === b.kind && SPELL_UNLOCK[k] === b.level + 1,
            ).map((k) => SPELLS[k].name)
          : [];
    this.infoActionMarkup = this.buildingDetailsAction(b);
    return `<div class="modal-body info-body"><div class="info-hero"><img src="${portrait}" alt=""><div><span class="eyebrow">${d.category.toUpperCase()} · LEVEL ${b.level} OF ${d.maxLevel}</span><h2>${d.name}</h2><p>${d.description}</p><p class="info-meta">${d.size} × ${d.size} ${d.size === 1 ? 'tile' : 'tiles'}${b.supercharge ? ` · Supercharge ${b.supercharge}` : ''}${b.constructing ? ' · Under construction' : ''}</p>${b.kind === 'skeletontrap' ? `<p class="trap-note"><b>${b.skeletonMode === 'air' ? 'Air mode' : 'Ground mode'}</b> · Skeletons pursue ${b.skeletonMode === 'air' ? 'flying' : 'ground'} troops.</p>` : ''}${d.trap ? `<p class="trap-note">${b.kind === 'gigabomb' ? 'Visible to attackers.' : 'Hidden from attackers until triggered.'} One use per attack; automatically armed for the next practice. Traps do not count toward destruction.</p>` : ''}<div class="info-levels" aria-hidden="true">${Array.from({ length: d.maxLevel }, (_, i) => `<i class="${i < b.level ? 'on' : ''}"></i>`).join('')}</div></div></div>
 ${b.kind === 'xbow' && !b.constructing ? this.xbowModeOptions(b) : ''}
 ${b.kind === 'multigeartower' ? `<p><b>${b.gearMode === 'fast' ? 'Fast Attack' : 'Long Range'} mode</b></p>` : b.geared && isGearable(b.kind) ? `<p><b>${b.kind === 'archertower' ? 'Fast Attack' : 'Burst'} mode</b></p>` : ''}
 <table class="info-table"><thead><tr><th scope="col">Stat</th><th scope="col">${b.constructing ? 'When complete' : `Level ${b.level}`}</th><th scope="col">${destination?.heading ?? (b.constructing ? 'Next' : 'Max')}</th></tr></thead><tbody>${compared.map(({ icon: ic, label, current, next: after, change }) => `<tr><td><span class="info-stat-label">${icon(ic, 15)} <span>${html(label)}</span></span></td><td>${html(current)}</td><td class="${change}">${html(after)}${change === 'better' ? ` ${icon('ArrowBigUp', 13)}` : change === 'lower' ? ` ${icon('ArrowBigDown', 13)}` : ''}</td></tr>`).join('')}</tbody></table>
 ${destination && !b.improving && nextUnlocks.length ? `<p class="upgrade-unlocks">Unlocks at level ${b.level + 1}: <b>${nextUnlocks.join(', ')}</b></p>` : ''}
 ${merges.length ? `<p class="upgrade-unlocks townhall-merge-consequence">Starting this upgrade permanently merges ${merges.map(({ kind, level }) => `level ${level} ${BUILDINGS[kind].name}`).join(', ')} into the Town Hall${b.level === 16 ? '. Inferno Artillery becomes available when Town Hall 17 completes' : ''}.</p>` : ''}
 ${mergeBlocker ? `<p id="townhall-merge-blocker" class="upgrade-unlocks townhall-merge-blocker" role="note">${icon('LockKeyhole', 15)} ${html(mergeBlocker)}</p>` : ''}
 <div class="info-upgrade">${heroHallBlocker ? `<p id="townhall-hero-hall-blocker" class="upgrade-unlocks" role="note">${icon('LockKeyhole', 15)} ${html(heroHallBlocker)}</p>` : ''}<div class="info-action-content">${this.infoActionMarkup}</div></div></div>`;
  }
  private buildingDetailsAction(b: Building) {
    const m = this.model;
    if (b.upgradeEnd) {
      const status = b.constructing
        ? 'Construction in progress'
        : b.improving
          ? buildingJobDetail(b)
          : `Upgrading to level ${b.level + 1}`;
      const cost = m.finishCost(b),
        short = m.state.gems < cost;
      return `<div class="info-cost info-job"><b>${html(status)}</b><span>${icon('Clock3', 15)} <b data-upgrade="${b.id}">${time((b.upgradeEnd - m.clock) / 1000)}</b></span></div>${b.upgradeStart !== undefined ? `<progress class="info-job-progress" data-info-job max="100" value="${this.contextJobProgress(b)}" aria-label="${html(status)} progress"></progress>` : ''}<p class="info-action-note" id="info-finish-note" data-info-finish-note>${short ? `Need ${n(cost - m.state.gems)} more gems` : 'Finish this job now'}</p>${button(`finish:${b.id}`, `Finish ${gem} <span data-finish="${b.id}">${cost}</span>`, `game-btn ${short ? 'stone' : 'green'}`, `data-context-finish data-quote-state="${short ? 'short' : 'ready'}" aria-label="Finish ${html(BUILDINGS[b.kind].name)} for ${cost} gems" aria-describedby="info-finish-note" ${short ? 'disabled' : ''}`)}`;
    }
    if (b.level >= BUILDINGS[b.kind].maxLevel) {
      const charge = superchargeQuote(b.kind, b.supercharge ?? 0);
      return `<span class="max-level">★ Maximum building level</span>${charge ? `<p class="info-action-note">${m.townhallLevel >= charge.townhall ? 'Supercharge available from the building controls.' : `Supercharge requires Town Hall ${charge.townhall}.`}</p>` : ''}${b.kind === 'craftingstation' ? '<p class="info-action-note">Upgrade the selected defense’s modules from Crafting.</p>' : ''}`;
    }
    if (b.level >= m.maxLevel(b.kind)) {
      const hall = requiredTownHall(b.kind, b.level + 1);
      return `<span class="max-level locked">${icon('LockKeyhole', 15)} ${hall ? `Requires Town Hall ${hall}` : 'Maximum level for the available Town Hall tiers'}</span>`;
    }
    const cost = m.upgradeCost(b),
      free = Math.max(0, m.builders - m.busy);
    const facts = `<span>${icon('Clock3', 15)} <b>${b.kind === 'wall' ? 'Instant' : time(m.upgradeSeconds(b))}</b></span><span>${icon('Hammer', 15)} <b>${free} ${free === 1 ? 'builder' : 'builders'} free</b></span>`;
    if (b.kind === 'wall') {
      const ids = [b.id];
      const currencies = (b.level >= 4 ? ['gold', 'elixir'] : ['gold']) as ('gold' | 'elixir')[];
      return `<div class="info-cost"><span>${resource('gold')} ${b.level >= 4 ? resource('elixir') : ''} <b>${n(cost)} ${b.level >= 4 ? 'Gold or Elixir' : 'Gold'}</b></span>${facts}</div><div class="info-wall-actions">${currencies
        .map((currency) => {
          const quote = m.wallUpgradeQuote(ids, currency),
            label = currency === 'gold' ? 'Gold' : 'Elixir';
          const note = quote.issue ?? `Upgrade this wall with ${label.toLowerCase()}.`;
          return `<div class="info-wall-option"><p class="info-action-note" id="info-wall-${currency}-note">${html(note)}</p>${button(`${currency === 'gold' ? 'wall-info-upgrade' : 'wall-info-elixir'}:${b.id}`, `${icon('ArrowBigUp', 19)} Upgrade with ${label}`, `game-btn ${quote.issue ? 'stone' : 'green'}`, `aria-describedby="info-wall-${currency}-note" ${quote.issue && !quote.short ? 'disabled' : ''}`)}</div>`;
        })
        .join('')}${this.ringButton([b])}</div>`;
    }
    const d = BUILDINGS[b.kind],
      issue = m.upgradeIssue(b);
    const storage = issue?.kind === 'resources' && cost > m.resourceCap(d.resource);
    const note = storage
      ? 'This upgrade exceeds your storage capacity.'
      : (issue?.reason ?? `Upgrade ${d.name} to level ${b.level + 1}.`);
    const disabled = !!issue && (issue.kind !== 'resources' || storage);
    return `<div class="info-cost"><span>${resource(d.resource)} <b>${n(cost)} ${GEM_TEXTS[d.resource]}</b></span>${facts}</div><p class="info-action-note" id="info-upgrade-note">${html(note)}</p>${button(`upgrade:${b.id}`, `${icon('ArrowBigUp', 19)} Upgrade to level ${b.level + 1}`, `game-btn ${issue ? 'stone' : 'green'}`, `aria-describedby="info-upgrade-note" data-quote-state="${disabled ? 'blocked' : issue ? 'short' : 'ready'}" ${disabled ? 'disabled' : ''}`)}`;
  }
  private layoutPanel() {
    const m = this.model;
    const slots = [0, 1, 2].map(i => layoutSlotView(m, i));
    const preview = sharedLayoutView(m, this.layoutCode);
    this.layoutReviewState = m.state;
    this.layoutReviewSlots = slots.map(({ index }) => JSON.stringify(m.layouts[index] ?? null));
    return `<div class="modal-body layouts-body"><section class="layout-overview"><div><h2>Village layouts</h2><p>Save building positions and defense settings. Restoring a layout can be undone in Edit mode.</p></div><strong>${slots.filter(s => s.stored).length} / 3 saved</strong></section><div class="layout-slots">${slots.map(v => {
      const { index: i, name } = v;
      const note = `layout-slot-note-${i}`;
      const attrs = (label: string, enabled = true) => `aria-label="${html(label)}" aria-describedby="${note}" ${enabled ? '' : 'disabled'}`;
      return `<article class="layout-row" data-layout-slot="${i}" data-layout-state="${v.status.toLowerCase().replaceAll(' ', '-')}"><div class="layout-slot-head"><div class="layout-icon" aria-hidden="true">${icon('LayoutGrid',24)}</div><div class="layout-slot-title"><h3>${html(name)}</h3><p>${v.stored ? `${n(v.stored)} buildings stored` : 'Empty slot'}</p></div><span class="layout-state">${html(v.status)}</span></div><p class="layout-slot-note" id="${note}">${html(v.detail)}${v.undo ? ' You can undo the last slot overwrite this session.' : ''}</p><div class="layout-actions">${button(`layout-save:${i}`,`${icon('Save',16)} ${v.stored ? 'Overwrite' : 'Save current'}`,'game-btn stone',attrs(v.stored ? `Overwrite ${name} with current village` : `Save current village to ${name}`))}${v.undo ? button(`layout-undo:${i}`,`${icon('RotateCcw',16)} Undo overwrite`,'game-btn stone',attrs(`Undo last overwrite of ${name}`)) : ''}${button(`layout-share:${i}`,`${icon('Upload',16)} Share`,'game-btn stone',attrs(`Share ${name}`,v.canShare))}${button(`layout-load:${i}`,`${icon('RotateCcw',16)} Restore`,'game-btn '+(v.issue ? 'stone' : 'green'),attrs(`Restore ${name}`,!!v.stored))}</div></article>`;
    }).join('')}</div><section class="layout-import" data-layout-import-state="${preview.state}"><h2>${icon('Download',18)} Shared layout</h2><label for="layout-code">Layout link or code</label><input id="layout-code" inputmode="url" autocomplete="off" spellcheck="false" autocapitalize="none" placeholder="Paste a layout link or code" value="${html(this.layoutCode)}" aria-describedby="layout-import-summary layout-import-detail" aria-invalid="${preview.state === 'invalid'}"><div class="layout-preview" role="status"><p id="layout-import-summary" class="layout-import-summary${preview.state === 'invalid' || preview.state === 'blocked' ? ' bad' : ''}">${html(preview.summary)}</p><p id="layout-import-detail">${html(preview.detail)}</p></div><div class="layout-actions">${slots.map(v => button(`layout-import:${v.index}`,`Copy to ${html(v.name)}`, 'game-btn blue',`aria-label="${html(`Copy to ${v.name}${v.stored ? ' (overwrite saved slot)' : ''}`)}" aria-describedby="layout-import-detail" ${preview.canCopy ? '' : 'disabled'}`)).join('')}</div><p class="layout-import-foot">Copying never moves the village. Overwriting a saved slot can be undone on its card.</p></section></div>`;
  }
  private patchLayoutImport() {
    const section = this.modalEl.querySelector<HTMLElement>('.layout-import');
    if (!section) return;
    const v = sharedLayoutView(this.model, this.layoutCode);
    section.dataset.layoutImportState = v.state;
    const summary = section.querySelector('#layout-import-summary');
    setText(summary, v.summary);
    summary?.classList.toggle('bad', v.state === 'invalid' || v.state === 'blocked');
    setText(section.querySelector('#layout-import-detail'), v.detail);
    section.querySelector('#layout-code')?.setAttribute('aria-invalid', String(v.state === 'invalid'));
    section.querySelectorAll<HTMLButtonElement>('[data-action^="layout-import:"]').forEach(b => b.disabled = !v.canCopy);
  }
  /** A saved layout as a link: the share sheet on phones, else the clipboard, else the field. */
  private async shareLayout(slot: number) {
    const code = this.model.layoutShareCode(slot);
    if (!code || !layoutSlotView(this.model, slot).canShare) return;
    const ticket = ++this.layoutShareTicket;
    const state = this.model.state;
    const current = () => ticket === this.layoutShareTicket && this.panel === 'layouts' && this.model.state === state && this.model.layoutShareCode(slot) === code;
    const link = layoutLink(location.origin, code);
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Crown & Clan layout', url: link });
        return;
      }
      await navigator.clipboard.writeText(link);
      if (current()) this.model.notify('Layout link copied.');
      return;
    } catch (error) {
      // A dismissed share sheet needs nothing more.
      if (error instanceof DOMException && error.name === 'AbortError') return;
    }
    // Neither works (an insecure page, a denied permission): show it to copy by hand.
    if (!current()) return;
    this.layoutCode = link;
    this.render();
    const field = document.querySelector<HTMLInputElement>('#layout-code');
    field?.focus();
    field?.select();
    this.model.notify('Copy the layout link from the field below.');
  }
  /** A layout link the page was opened with: offer it in the layouts panel. */
  receiveLayout(code: string) {
    this.layoutShareTicket++;
    this.layoutCode = code;
    if (this.model.battle) {
      this.model.notify('Shared layout ready. Return home and open Layouts to use it.');
      return;
    }
    this.show('layouts');
  }
  private patchResearchFilter(resetScroll = false) {
    const modal = this.modalEl.querySelector<HTMLElement>('[data-panel="research"]');
    if (!modal) return;
    const { query, family } = this.researchFilter;
    const search = modal.querySelector<HTMLInputElement>('#research-search');
    const select = modal.querySelector<HTMLSelectElement>('#research-family');
    if (search && search.value !== query) search.value = query;
    if (select && select.value !== family) select.value = family;
    const cards = Array.from(modal.querySelectorAll<HTMLElement>('[data-research-kind]'));
    let count = 0;
    for (const card of cards) {
      card.hidden =
        (family !== 'all' && card.dataset.researchFamily !== family) ||
        !(card.dataset.researchName ?? '').toLowerCase().includes(query.trim().toLowerCase());
      if (!card.hidden) count++;
    }
    setText(
      modal.querySelector('[data-research-count]'),
      `Showing ${count} of ${cards.length} research entries`,
    );
    const empty = modal.querySelector<HTMLElement>('.research-empty');
    if (empty) empty.hidden = count !== 0;
    if (resetScroll) modal.querySelector('.modal-body')?.scrollTo(0, 0);
  }
  private researchQuote(kind: ResearchKind) {
    const m = this.model,
      spell = isSpellKind(kind);
    const level = m.researchLevel(kind);
    const maximum = spell ? maxSpellLevelFor(kind) : maxTroopLevel(kind);
    const max = level >= maximum;
    const nextLevel = Math.min(level + 1, maximum);
    const unlockIssue = spell ? m.spellTrainingIssue(kind) : m.troopTrainingIssue(kind);
    const requiredLab = m.researchLaboratory(kind);
    const gated = !!unlockIssue || !m.laboratory || m.laboratory.level < requiredLab;
    const researchResource = m.researchResource(kind);
    const currency = researchResource === 'dark' ? 'Dark elixir' : 'Elixir';
    const cost = m.researchCost(kind);
    const missing = Math.max(0, cost - m.state[researchResource]);
    const short = missing > 0;
    const storage = short && cost > m.resourceCap(researchResource);
    const active = m.state.research?.kind === kind;
    const state = active
      ? 'active'
      : max
        ? 'max'
        : gated
          ? 'locked'
          : m.state.research
            ? 'busy'
            : storage
              ? 'storage'
              : short
                ? 'short'
                : 'ready';
    const disabled = max || gated || !!m.state.research || storage;
    const reason = active
      ? 'Research in progress'
      : max
        ? 'Maximum level'
        : gated
          ? (unlockIssue?.message ?? `Requires Laboratory level ${requiredLab}`)
          : m.state.research
            ? 'The Laboratory is busy'
            : storage
              ? `Upgrade storage to hold ${n(cost)} ${currency}`
              : short
                ? `Need ${n(missing)} more ${currency}`
                : 'Available to research';
    const priced = !active && !max && !gated;
    const hammer = spell ? 'hammer-of-spells' : 'hammer-of-fighting';
    const hammerCount = !max && !gated && !active ? m.magicItemCount(hammer) : 0;
    return {
      level,
      maximum,
      max,
      nextLevel,
      unlockIssue,
      requiredLab,
      gated,
      researchResource,
      currency,
      cost,
      short,
      storage,
      active,
      state,
      disabled,
      reason,
      priced,
      hammerCount,
    };
  }
  private researchWalletSignature() {
    const m = this.model;
    return JSON.stringify([
      m.state.elixir,
      m.state.dark,
      m.resourceCap('elixir'),
      m.resourceCap('dark'),
    ]);
  }
  /** Passive resource changes update the displayed price state without remounting actions. */
  private updateResearchQuotes() {
    const key = this.researchWalletSignature();
    if (key === this.researchWalletKey) return;
    this.researchWalletKey = key;
    for (const card of Array.from(this.modalEl.querySelectorAll<HTMLElement>('[data-research-kind]'))) {
      const start = card.querySelector<HTMLButtonElement>('[data-action^="research-start:"]');
      if (!start) continue;
      const q = this.researchQuote(card.dataset.researchKind as ResearchKind);
      card.dataset.researchState = q.state;
      start.disabled = q.disabled;
      start.classList.toggle('stone', q.disabled || q.short);
      start.classList.toggle('green', !q.disabled && !q.short);
      start.title = q.reason;
      start.setAttribute('aria-description', q.reason);
      setText(card.querySelector('[data-research-reason]'), q.reason);
    }
  }
  private researchFinishStatus() {
    const m = this.model;
    const cost = m.state.research
      ? m.finishCost({ upgradeEnd: m.state.research.end } as Building)
      : 0;
    const missing = Math.max(0, cost - m.state.gems);
    const reason = missing ? `Need ${n(missing)} more gems` : 'Finish research now';
    return { cost, missing, reason };
  }
  private researchCard(kind: ResearchKind) {
    const m = this.model,
      spell = isSpellKind(kind);
    const name = spell ? SPELLS[kind].name : TROOPS[kind].name;
    const original = spell ? undefined : superOriginal(kind);
    const family = spell ? 'spells' : troopFamily(kind);
    const identity = `data-research-kind="${kind}" data-research-family="${family}" data-research-name="${html(name)}"`;
    if (original)
      return `<article class="training-card" ${identity} data-research-state="derived"><span class="role-tag">SUPER TROOP</span><div class="training-art"><img src="${hudAsset(kind)}" alt=""></div><h3 tabindex="-1">${name}</h3><p>Research ${TROOPS[original].name} to upgrade this Super Troop. Boost requires level ${superMinimum(kind as TroopKind)} of the original troop.</p></article>`;
    const {
      level,
      maximum,
      max,
      nextLevel,
      unlockIssue,
      requiredLab,
      gated,
      researchResource,
      currency,
      cost,
      short,
      active,
      state,
      disabled,
      reason,
      priced,
      hammerCount,
    } = this.researchQuote(kind);
    const label = active
      ? 'In progress'
      : max
        ? '★ Fully researched'
        : unlockIssue
          ? `Requires ${html(unlockIssue.label)}`
          : gated
            ? `Requires laboratory ${requiredLab}`
            : `<span class="research-action-label">Research</span> <span class="research-price">${resource(researchResource)} <span>${n(cost)}</span></span>`;
    const priceLabel = priced
      ? ` aria-label="Research ${html(name)}, ${n(cost)} ${researchResource === 'dark' ? 'Dark elixir' : 'Elixir'}"`
      : '';
    let rows: [string, string, string, string][];
    if (isSpellKind(kind)) {
      const d = m.spellStats(kind),
        next = m.spellStats(kind, nextLevel);
      rows =
        kind === 'lightning'
          ? [
              ['Zap', 'Damage', damageNumber(d.damage), damageNumber(next.damage)],
              ['Scan', 'Radius', `${d.radius}`, `${next.radius}`],
            ]
          : kind === 'heal'
            ? [
                ['Heart', 'Healing', n(d.heal * HEAL_PULSES), n(next.heal * HEAL_PULSES)],
                ['Scan', 'Radius', `${d.radius}`, `${next.radius}`],
              ]
            : kind === 'rage'
              ? [
                  ['Swords', 'Damage', `+${d.damageBoost}%`, `+${next.damageBoost}%`],
                  ['Wind', 'Speed', `+${d.speedBoost / 8}`, `+${next.speedBoost / 8}`],
                ]
              : kind === 'freeze'
                ? [
                    [
                      'Clock3',
                      'Freeze duration',
                      `${freezeSeconds(level)} s`,
                      `${freezeSeconds(nextLevel)} s`,
                    ],
                  ]
                : kind === 'jump'
                  ? [
                      [
                        'Clock3',
                        'Jump duration',
                        `${jumpSeconds(level)} s`,
                        `${jumpSeconds(nextLevel)} s`,
                      ],
                    ]
                  : kind === 'clone'
                    ? [
                        [
                          'Users',
                          'Cloned housing',
                          n(cloneHousing(level)),
                          n(cloneHousing(nextLevel)),
                        ],
                      ]
                    : kind === 'recall'
                      ? [
                          [
                            'Users',
                            'Recall capacity',
                            n(recallHousing(level)),
                            n(recallHousing(nextLevel)),
                          ],
                        ]
                      : kind === 'revive'
                        ? [
                            [
                              'HeartPulse',
                              'Restored health',
                              `${damageNumber(reviveFraction(level) * 100)}%`,
                              `${damageNumber(reviveFraction(nextLevel) * 100)}%`,
                            ],
                          ]
                        : [['Sparkles', 'Effect', d.effect, next.effect]];
      const currentFacts = spellCombatGuide(kind, level)?.facts ?? [];
      const nextFacts = new Map(spellCombatGuide(kind, nextLevel)?.facts ?? []);
      const changes: [string, string, string, string][] = currentFacts
        .filter(
          ([label, value]) =>
            nextFacts.has(label) &&
            nextFacts.get(label) !== value &&
            !rows.some((row) => row[1] === label),
        )
        .map(([label, value]) => ['Sparkles', label, value, nextFacts.get(label)!]);
      if (changes.length && rows[0]?.[1] === 'Effect' && kind !== 'poison') rows = changes;
      else rows.push(...changes);
    } else {
      const d = m.troopStats(kind),
        next = m.troopStats(kind, nextLevel);
      // Damage scaled by a rate can carry float noise (209.00000000000003): print it rounded,
      // or a narrow phone card overflows.
      const source = nativeUnitStats(kind, level);
      rows = [
        ['Heart', 'Health', `${d.hp}`, `${next.hp}`],
        troopSummonsOnly(source)
          ? ['Swords', 'Direct attack', 'None', 'None']
          : d.healer
            ? [
                'HeartPulse',
                'Healing/s',
                damageNumber(d.heal! / d.rate),
                damageNumber(next.heal! / next.rate),
              ]
            : ['Swords', 'Damage', damageNumber(d.damage), damageNumber(next.damage)],
      ];
      const currentFacts = troopCombatGuide(kind, source).facts;
      const nextFacts = new Map(troopCombatGuide(kind, nativeUnitStats(kind, nextLevel)).facts);
      rows.push(
        ...currentFacts
          .filter(([label, value]) => nextFacts.has(label) && nextFacts.get(label) !== value)
          .map(([label, value]): [string, string, string, string] => [
            'Sparkles',
            label,
            value,
            nextFacts.get(label)!,
          ]),
      );
    }
    return `<article class="training-card" ${identity} data-research-state="${state}"><span class="role-tag">${active ? `RESEARCHING · L${level} → ${level + 1}` : `LEVEL ${level} OF ${maximum}${max ? ' · MAX' : ` → ${level + 1}`}`}</span><div class="training-art"><img src="${hudAsset(kind)}" alt=""></div><h3 tabindex="-1">${name.replace(' Spell', '')}</h3><div class="research-stats">${rows.map(([glyph, label, value, next]) => `<span>${icon(glyph, 16)} ${html(label)} <b>${html(value)}${max || value === next ? '' : ` <em>→ ${html(next)}</em>`}</b></span>`).join('')}</div><div class="research-actions">${button(`research-start:${kind}`, label, 'game-btn ' + (disabled || short ? 'stone' : 'green'), `${disabled ? 'disabled' : ''} title="${html(reason)}" aria-description="${html(reason)}"${priceLabel}`)}${hammerCount ? button(`hammer-research:${kind}`, `${icon('Hammer', 15)} Hammer · ${hammerCount}`, 'game-btn blue', `aria-label="Upgrade ${name} instantly with the ${spell ? 'Hammer of Spells' : 'Hammer of Fighting'}"`) : ''}</div><small class="research-card-note"><span data-research-reason>${html(reason)}</span>${max ? '' : `<span>${time(m.researchSeconds(kind))} research · ${currency}</span>`}</small></article>`;
  }
  private research() {
    const m = this.model,
      lab = m.laboratory,
      r = m.state.research;
    if (!lab && !r) {
      const building = m.state.buildings.find((b) => b.kind === 'laboratory' && b.constructing);
      const required = unlockTownHall('laboratory');
      const locked = m.townhallLevel < required;
      const title = building
        ? 'Laboratory under construction'
        : locked
          ? `Research unlocks at Town Hall ${required}`
          : 'Build a Laboratory';
      const detail = building?.upgradeEnd
        ? `Research opens when construction finishes in <b data-upgrade="${building.id}">${time((building.upgradeEnd - m.clock) / 1000)}</b>.`
        : locked
          ? 'Upgrade your Town Hall, then build a Laboratory to research troop upgrades.'
          : 'Find the Laboratory in the Army section of the Shop.';
      const action = building
        ? ''
        : locked
          ? button('progression', 'View Town Hall progression', 'game-btn blue')
          : button('shop:Army', 'Open Army Shop', 'game-btn green');
      return `<div class="modal-body confirm-body"><h2>${title}</h2><p>${detail}</p>${action}</div>`;
    }
    const name = r
      ? isSpellKind(r.kind)
        ? SPELLS[r.kind].name.replace(' Spell', '')
        : TROOPS[r.kind].name
      : '';
    const finish = this.researchFinishStatus();
    const book = m.booksFor({ research: true })[0];
    this.researchWalletKey = this.researchWalletSignature();
    const filters = this.researchFilter.open
      ? `<div class="research-filters"><label for="research-search">Find research<input id="research-search" type="text" inputmode="search" autocomplete="off" maxlength="64" placeholder="Troop or spell"></label><label for="research-family">Category<select id="research-family"><option value="all">All</option><option value="elixir">Elixir troops</option><option value="dark">Dark troops</option><option value="siege">Siege machines</option><option value="super">Super troops</option><option value="spells">Spells</option></select></label>${button('research-filter-reset', 'Reset', 'game-btn stone', 'aria-label="Reset research filters"')}<small role="status" data-research-count></small></div>`
      : '';
    const wallet = (kind: 'elixir' | 'dark' | 'gems', title: string) =>
      `<div class="research-wallet-item">${resource(kind)}<div><small>${title}</small><b data-resource="${kind}">${n(m.state[kind])}</b></div></div>`;
    return `${filters}<div class="modal-body research-body"><div class="research-banner"><img src="${hudAsset(r?.kind ?? 'laboratory', r ? undefined : (lab?.level ?? 1))}" alt=""><div><span class="eyebrow">LABORATORY LEVEL ${lab?.level ?? 0}</span><h2>${r ? `${name} research` : 'Available research'}</h2><p>${r ? `Level ${m.researchLevel(r.kind)} → ${m.researchLevel(r.kind) + 1} · Research in progress` : 'Research permanently improves troops and spells. Upgrade the laboratory to unlock higher levels.'}</p>${r ? `<div class="research-status"><strong data-research>${time((r.end - m.clock) / 1000)}</strong>${button('research-finish', `Finish ${gem} <span data-research-cost>${finish.cost}</span>`, `game-btn ${finish.missing ? 'stone' : 'green'}`, `${finish.missing ? 'disabled' : ''} title="${finish.reason}" aria-label="Finish research for ${n(finish.cost)} gems" aria-description="${finish.reason}"`)}<small data-research-finish-note>${finish.reason}</small>${book ? button('book-research', `${icon('BookOpen', 17)} ${MAGIC_ITEMS[book].name} · ${m.magicItemCount(book)}`, 'game-btn blue') : ''}</div>` : ''}${lab?.upgradeEnd ? `<p class="facility-research-note">Upgrading to level ${lab.level + 1}. Research remains available at level ${lab.level}.</p>` : ''}</div></div><div class="training-grid research-grid">${[...TROOP_ORDER, ...SPELL_ORDER].map((kind) => this.researchCard(kind)).join('')}<p class="research-empty" hidden>No matching research. Change your search or reset the filters.</p></div></div><footer class="modal-footer research-wallet">${wallet('elixir', 'Elixir')}${wallet('dark', 'Dark elixir')}${wallet('gems', 'Gems')}<span>One research project at a time</span></footer>`;
  }
  private campaignMap(index: number) {
    return `<button class="campaign-map-button" data-action="campaign-scout:${index}" aria-label="Scout ${html(NATIVE_CAMPAIGN[index].name)}"><img class="campaign-map" data-campaign-map="${index}" alt="${html(NATIVE_CAMPAIGN[index].name)} base layout" width="94" height="94" decoding="async" draggable="false"></button>`;
  }
  private campaignMapObserver?: IntersectionObserver;
  private observeCampaignMaps() {
    this.campaignMapObserver?.disconnect();
    const list = this.modalEl.querySelector('.campaign-list');
    if (!list) return;
    const images = list.querySelectorAll<HTMLImageElement>('img[data-campaign-map]:not([src])');
    const load = (image: HTMLImageElement) =>
      (image.src = campaignMapSource(Number(image.dataset.campaignMap)));
    if (typeof IntersectionObserver !== 'function') {
      images.forEach(load);
      return;
    }
    // Native lazy loading postpones decoding, but building every blob still blocks Attack.
    const observer = new IntersectionObserver(
      (entries, observer) => {
        for (const { isIntersecting, target } of entries) {
          if (!isIntersecting || !list.contains(target) || !list.isConnected) continue;
          observer.unobserve(target);
          load(target as HTMLImageElement);
        }
      },
      { root: list, rootMargin: '160px 0px' },
    );
    this.campaignMapObserver = observer;
    images.forEach((image) => observer.observe(image));
  }
  /** The stage a scouting preview shows. */
  private scoutedStage = 0;
  private scoutLogReturn?: BattleLogReturn;
  private scoutCampaignFocus: FocusMark | null = null;
  private scoutFromResult = false;
  /**
   * An enlarged look at a campaign village before attacking: its layout, the defenses on show
   * (hidden Teslas and traps stay hidden, as in battle), the loot left and the suggested tier.
   */
  /** The Practice guide's words, in the client's colours, and its Skip. */
  private practiceGuideBanner(artNotice?: string | null) {
    const text = this.model.guideText;
    return `<div class="practice-guide" role="status" aria-live="polite">${icon('Info', 22)}<div class="practice-guide-copy"><p>${text ? guideMarkup(text) : 'Follow the guide.'}</p><small data-guide-art ${artNotice ? '' : 'hidden'}>${html(artNotice ?? '')}</small></div>${button('guide-skip', 'Skip guide', 'game-btn stone')}</div>`;
  }
  private scoutingBanner(view: NonNullable<ReturnType<typeof battleScoutView>>) {
    const mode = view.inspecting ? 'Inspect mode' : 'Scout the base';
    const detail = view.inspection?.detail ?? '';
    return `<div class="prep-banner" data-inspecting="${view.inspecting}">${icon('Timer', 20)}<div class="scout-banner-copy"><b data-scout-heading>${mode}</b><small role="status">${html(view.status)}</small><small data-scout-defense ${detail ? '' : 'hidden'}>${html(detail)}</small></div>${button('scout-inspect', 'Inspect', `game-btn ${view.inspecting ? 'green' : 'stone'}`, `aria-pressed="${view.inspecting}" aria-description="Clear the selected army card to inspect defenses without deploying"`)}</div>`;
  }
  private patchBattleScout() {
    const top = this.hudEl.querySelector<HTMLElement>('.scouting-hud-top');
    if (!top) return;
    const view = battleScoutView(this.model, this.scene.scoutingArtNotice());
    if (!view) return;
    top.dataset.scoutArt = view.artNotice ? 'waiting' : 'ready';
    const clock = top.querySelector('.battle-clock');
    for (const name of ['title', 'aria-description'])
      if (clock?.getAttribute(name) !== view.clockNote) clock?.setAttribute(name, view.clockNote);
    setText(
      top.querySelector('[data-scout-clock-note]'),
      view.artNotice && view.timed ? 'Paused · art pending' : 'Scouting · 1×',
    );
    const loading = top.querySelector<HTMLElement>('[data-guide-art]');
    if (loading) {
      setText(loading, view.artNotice ?? '');
      loading.hidden = !view.artNotice;
    }
    const banner = top.querySelector<HTMLElement>('.prep-banner');
    if (!banner) return;
    banner.dataset.inspecting = String(view.inspecting);
    setText(
      banner.querySelector('[data-scout-heading]'),
      view.inspecting ? 'Inspect mode' : 'Scout the base',
    );
    setText(banner.querySelector('[role="status"]'), view.status);
    const detail = banner.querySelector<HTMLElement>('[data-scout-defense]');
    if (detail) {
      setText(detail, view.inspection?.detail ?? '');
      detail.hidden = !view.inspection;
    }
    const button = banner.querySelector<HTMLElement>('[data-action="scout-inspect"]');
    button?.classList.toggle('green', view.inspecting);
    button?.classList.toggle('stone', !view.inspecting);
    if (button?.getAttribute('aria-pressed') !== String(view.inspecting))
      button?.setAttribute('aria-pressed', String(view.inspecting));
  }
  /** A Practice level's own army, as its scout page shows it. */
  private practiceArmy(drill: PracticeLevel, automaticGuide: boolean) {
    const heroes = drill.heroes
      .map(
        (hero) =>
          `<b>${html(HERO_SOURCE[hero.kind])}</b> level ${hero.level}${hero.wardenAir ? ' · Air mode' : ''}`,
      )
      .join(' · ');
    const cargo = drill.siegeCargo
      ?.map(({ kind, count, level }) => `${count} × ${html(TROOPS[kind].name)} · Level ${level}`)
      .join(' · ');
    return `<section class="scout-army-section"><h3>Army provided</h3><p class="campaign-scout-note">This Practice level provides its own troops, spells and heroes at these levels; your own army stays home.${drill.steps.length ? (automaticGuide ? ' The guide starts automatically until this lesson earns a star.' : ' You can replay with the guide again.') : ''}</p>${this.composition(drill.army, drill.spells, drill)}${cargo ? `<p><b>Siege cargo</b> · ${cargo}</p>` : ''}${heroes ? `<p class="preset-heroes">${icon('ShieldCheck', 14)} ${heroes}</p>` : ''}</section>`;
  }
  private scoutArmyKey(view: NonNullable<ReturnType<typeof scoutView>>) {
    return view.row.drill
      ? 'fixed'
      : JSON.stringify([
          this.model.state.army,
          this.model.state.spells,
          view.army,
          TROOP_ORDER.filter((k) => this.model.state.army[k]).map((k) => this.model.armyLevel(k)),
          SPELL_ORDER.filter((k) => this.model.state.spells[k]).map((k) => this.model.armySpellLevel(k)),
        ]);
  }
  private scoutHomeArmy(view: NonNullable<ReturnType<typeof scoutView>>) {
    const m = this.model,
      army = view.army;
    const levels = {
      troopLevels: Object.fromEntries(
        TROOP_ORDER.map((k) => [k, m.armyLevel(k)]),
      ) as PracticeLevel['troopLevels'],
      spellLevels: Object.fromEntries(
        SPELL_ORDER.map((k) => [k, m.armySpellLevel(k)]),
      ) as PracticeLevel['spellLevels'],
    };
    const heroes = army.heroes
      .map(
        (hero) =>
          `${html(HERO_SOURCE[hero.kind])} · Level ${hero.level}${hero.wardenAir ? ' · Air mode' : ''}`,
      )
      .join(' · ');
    return `<section class="scout-army-section"><h3>Your prepared army</h3><p>${m.armyReady ? 'Ready to deploy.' : 'Prepare troops, a siege machine or a ready hero before attacking.'}</p><dl class="scout-army-counts"><div><dt>Troop housing</dt><dd>${n(army.housing)} / ${n(army.capacity)}</dd></div><div><dt>Spell housing</dt><dd>${n(army.spellHousing)} / ${n(army.spellCapacity)}</dd></div><div><dt>Siege machines</dt><dd>${n(army.siege)}</dd></div><div><dt>Ready heroes</dt><dd>${n(army.heroes.length)}</dd></div></dl>${this.composition(m.state.army, m.state.spells, levels)}${heroes ? `<p class="preset-heroes">${icon('ShieldCheck', 14)} ${heroes}</p>` : ''}${view.canPrepare && m.armyReady ? button(`scout-prepare:${view.row.index}`, 'Manage army', 'game-btn blue', 'aria-description="Change your army without losing this village preview"') : ''}</section>`;
  }
  private scoutStatus(view: NonNullable<ReturnType<typeof scoutView>>) {
    if (view.state === 'pending') return 'This layout is not ready to attack.';
    if (view.state === 'locked') return view.row.gate.reason;
    if (view.state === 'battle') return 'Return to your village before attacking.';
    if (view.state === 'prepare') return 'Open village · prepare your army first.';
    return view.row.drill ? 'Available · army provided' : 'Available · army ready';
  }
  private scoutLootNote(view: NonNullable<ReturnType<typeof scoutView>>) {
    if (!view.row.hasLoot)
      return view.row.originallyHadLoot
        ? 'Loot depleted; stars can still be earned.'
        : 'This stage has no loot reward.';
    return view.overflow
      ? 'Some remaining loot exceeds current storage room. If taken, excess is lost. Actual loot earned depends on the attack.'
      : 'All remaining loot fits in current storages. Actual loot earned depends on the attack.';
  }
  private scoutLootTable(view: NonNullable<ReturnType<typeof scoutView>>) {
    return `<section class="scout-loot-section"><h3>Loot and storage</h3><p class="campaign-scout-note">Maximum amounts based on available loot and current room; storage room is captured when the attack starts.</p><table class="scout-loot-table"><thead><tr><th scope="col">Resource</th><th scope="col">Remaining</th><th scope="col">Storage room</th><th scope="col">Max fits</th><th scope="col">Excess</th></tr></thead><tbody>${view.rewards.map((row) => `<tr data-scout-reward="${row.kind}"><th scope="row">${resource(row.kind)} ${html(GEM_TEXTS[row.kind])}</th><td data-scout-remaining>${n(row.remaining)}</td><td><b data-scout-room>${n(row.room)}</b><small data-scout-held>${n(row.held)} / ${n(row.capacity)} held</small></td><td data-scout-fits>${n(row.fits)}</td><td data-scout-excess>${n(row.excess)}</td></tr>`).join('')}</tbody></table><p class="campaign-scout-note" data-scout-loot-note>${html(this.scoutLootNote(view))}</p></section>`;
  }
  private campaignScout() {
    const i = this.scoutedStage,
      view = scoutView(this.model, i);
    const back = this.scoutLogReturn
      ? button('scout-back-log', 'Back to battle log', 'game-btn stone')
      : button('campaign', 'Back to campaign', 'game-btn stone');
    if (!view)
      return `<div class="campaign-scout"><div class="modal-body campaign-scout-content" data-scout-state="unavailable"><p>No village selected. Return to the list to choose one.</p></div><footer class="modal-footer campaign-scout-actions">${back}</footer></div>`;
    const { row, defenses } = view,
      v = row.stage,
      drill = row.drill;
    const mode = drill
      ? 'Provided-army Practice'
      : row.family === 'forged'
        ? 'Fan-made raid'
        : 'Single-player raid';
    const primary =
      view.state === 'prepare'
        ? button(`scout-prepare:${i}`, 'Prepare army', 'game-btn blue', 'data-scout-primary')
        : button(
            `attack:${i}`,
            view.state === 'locked'
              ? 'Locked'
              : view.state === 'pending'
                ? 'Coming soon'
                : `Attack ${icon('ArrowRight', 17)}`,
            `game-btn ${view.canAttack ? 'orange' : 'stone'}`,
            `data-scout-primary ${view.canAttack ? '' : 'disabled'} aria-description="${html(this.scoutStatus(view))}"`,
          );
    const guided = view.canGuide
      ? button(
          `attack-guided:${i}`,
          `${icon('Info', 17)} Guided attack`,
          'game-btn blue',
          'aria-description="Replay this Practice lesson with its guide"',
        )
      : '';
    return `<div class="campaign-scout"><div class="modal-body campaign-scout-content" data-scout-state="${view.state}" data-scout-score="${row.score}" data-scout-army="${html(this.scoutArmyKey(view))}"><div class="scout-map-wrap">${row.gate.pending ? '<div class="scout-map-unavailable">Layout preview not available</div>' : `<img class="campaign-scout-map" src="${campaignMapSource(i)}" alt="${html(v.name)} base layout" width="320" height="320">`}<small>Layout overview · concealed defenses omitted</small></div><div class="campaign-scout-info"><div class="scout-heading"><span class="eyebrow">STAGE ${v.stage} · ${html(mode)}${v.recommendedTownHall ? ` · SUGGESTED TOWN HALL ${v.recommendedTownHall}` : ''}</span><h2>${html(v.name)}</h2><div class="scout-status-row"><div class="campaign-stars" role="img" aria-label="${starCountLabel(row.score)}">${'★'.repeat(row.score)}<span>${'★'.repeat(3 - row.score)}</span></div><small data-scout-status>${html(this.scoutStatus(view))}</small></div><p class="campaign-loot scout-loot-summary" aria-label="Remaining loot">${view.rewards.map((r) => `<span>${resource(r.kind)} <b data-scout-loot="${r.kind}">${n(r.remaining)}</b></span>`).join('')}</p></div><section class="scout-defenses-section"><h3>Defenses on show</h3>${row.gate.pending ? '<p>Defense details are not available for this layout.</p>' : defenses.length ? `<ul class="campaign-scout-defenses">${defenses.map((d) => `<li><span data-scout-defense-heading><b>${d.count}×</b> ${html(d.name)}</span><small>${d.levels.map((l) => `Level ${l.level}${d.levels.length > 1 ? ` (${l.count})` : ''}`).join(' · ')}</small>${d.modes.length ? `<small>${d.modes.map((m) => `${html(m.mode)}${d.modes.length > 1 ? ` (${m.count})` : ''}`).join(' · ')}</small>` : ''}</li>`).join('')}</ul>` : '<p>No defenses in sight.</p>'}<p class="campaign-scout-note">Traps and hidden defenses are not shown until they trigger.</p>${view.defendingHeroes.length ? `<h3>Declared defending heroes</h3><p>${view.defendingHeroes.map((h) => `${html(HERO_SOURCE[h.kind])} · Level ${h.level}`).join(' · ')}</p>` : ''}</section>${this.scoutLootTable(view)}${drill ? this.practiceArmy(drill, view.automaticGuide) : this.scoutHomeArmy(view)}<p class="campaign-scout-note scout-rules">No time limit · no trophy changes · loot does not replenish${drill ? ' · provided army stays separate from your village' : ''}.</p></div></div><footer class="modal-footer confirm-actions campaign-scout-actions">${back}${guided}${primary}</footer></div>`;
  }
  private patchScout() {
    const body = this.modalEl.querySelector<HTMLElement>('.campaign-scout-content');
    if (!body) return;
    const view = scoutView(this.model, this.scoutedStage);
    if (!view) return;
    // A structural readiness/roster change gets a fresh footer action; do not mutate the intent
    // of a button already pressed. The action handler independently rechecks the actual stage.
    if (
      body.dataset.scoutState !== view.state ||
      body.dataset.scoutScore !== String(view.row.score) ||
      body.dataset.scoutArmy !== this.scoutArmyKey(view)
    ) {
      if (!this.pressedActions.size) this.render();
      return;
    }
    for (const row of view.rewards) {
      setText(body.querySelector(`[data-scout-loot="${row.kind}"]`), n(row.remaining));
      const el = body.querySelector(`[data-scout-reward="${row.kind}"]`);
      if (!el) continue;
      setText(el.querySelector('[data-scout-remaining]'), n(row.remaining));
      setText(el.querySelector('[data-scout-room]'), n(row.room));
      setText(el.querySelector('[data-scout-held]'), `${n(row.held)} / ${n(row.capacity)} held`);
      setText(el.querySelector('[data-scout-fits]'), n(row.fits));
      setText(el.querySelector('[data-scout-excess]'), n(row.excess));
    }
    setText(body.querySelector('[data-scout-loot-note]'), this.scoutLootNote(view));
  }
  private practiceCargo: SiegeCargoEntry[] = [];
  private cargoLogReturn?: BattleLogReturn;
  private returnFromPracticeCargo() {
    const previous = this.cargoLogReturn;
    this.cargoLogReturn = undefined;
    this.practiceCargo = [];
    if (previous) {
      this.returnToBattleLog(previous);
      return;
    }
    this.show('campaign');
    (
      this.modalEl.querySelector<HTMLElement>('[data-action="practice-cargo"]:enabled') ??
      this.modalEl.querySelector<HTMLElement>('[data-action="campaign-army"]:enabled')
    )?.focus({ preventScroll: true });
  }
  private cargoCastleLabel(view: ReturnType<typeof practiceCargoView>) {
    return view.castleLevel
      ? `Clan Castle · Level ${view.castleLevel}`
      : 'Clan Castle not available';
  }
  private cargoSiegeLabel(view: ReturnType<typeof practiceCargoView>) {
    return view.sieges.length
      ? `Prepared siege: ${view.sieges.map((s) => `${s.count} × ${s.name} (Level ${s.level})`).join(' · ')}`
      : 'No Siege Machine prepared';
  }
  private cargoRoomLabel(view: ReturnType<typeof practiceCargoView>) {
    return `${n(view.troopCount)} ${view.troopCount === 1 ? 'troop' : 'troops'} · ${view.over ? `${n(view.over)} over capacity` : `${n(view.free)} housing free`}`;
  }
  private cargoRowNote(
    view: ReturnType<typeof practiceCargoView>,
    row: ReturnType<typeof practiceCargoView>['rows'][number],
  ) {
    return row.lockReason || (!view.issue ? row.addReason : '');
  }
  private practiceCargoPanel() {
    const view = practiceCargoView(this.model, this.practiceCargo);
    const attrs = (enabled: boolean, reason: string) =>
      `${enabled ? '' : 'disabled'} aria-description="${html(reason)}" title="${html(reason)}"`;
    const rows = view.rows.map((row) => {
      const note = this.cargoRowNote(view, row);
      return `<li data-cargo-row="${row.kind}" data-cargo-selected="${row.count > 0}" data-cargo-available="${row.available}"><img src="${hudAsset(row.kind)}" alt="" width="40" height="40"><span class="cargo-troop-copy"><b>${html(row.name)}</b><small data-cargo-level>Level ${row.level} · ${row.space} housing each</small><small data-cargo-note ${note ? '' : 'hidden'}>${html(note)}</small></span>${button(`practice-cargo-remove:${row.kind}`, '−', 'game-btn stone', `aria-label="Remove ${html(row.name)}" ${attrs(row.canRemove, row.canRemove ? `Remove one ${row.name} from cargo` : 'None selected')}`)}<output aria-label="${html(row.name)} in cargo" data-cargo-count>${row.count}</output>${button(`practice-cargo-add:${row.kind}`, '+', 'game-btn green', `aria-label="Add ${html(row.name)}" ${attrs(row.canAdd, row.addReason || `Add one ${row.name} · ${row.space} housing`)}`)}</li>`;
    });
    return `<section class="practice-cargo-summary" data-capacity-state="${view.capacityState}"><div class="cargo-summary-main"><div><p role="status" class="practice-cargo-capacity">${view.housing} / ${view.capacity} troop housing</p><small data-cargo-room>${html(this.cargoRoomLabel(view))}</small></div>${button('practice-cargo-clear', `${icon('RotateCcw', 16)} Clear cargo`, 'game-btn stone', attrs(view.canClear, view.canClear ? 'Empty this practice cargo only' : 'Cargo is empty'))}</div><div class="cargo-meter" role="progressbar" aria-label="Cargo housing" aria-valuemin="0" aria-valuemax="${Math.max(1, view.capacity)}" aria-valuenow="${Math.min(view.capacity, view.housing)}" aria-valuetext="${view.housing} of ${view.capacity} troop housing"><i style="width:${view.percent}%"></i></div><small class="cargo-status" data-cargo-status role="status">${html(view.status)}</small></section><div class="modal-body practice-cargo-body"><section class="cargo-context"><small data-cargo-castle>${html(this.cargoCastleLabel(view))}</small><p data-cargo-sieges>${html(this.cargoSiegeLabel(view))}</p><p class="cargo-note">One prepared siege carries these troops. End it or let it fall to release them. Practice against your village without spending your army or resources.</p></section><ul class="practice-cargo-rows" data-cargo-keys="${view.rows.map((row) => row.kind).join(',')}">${rows.join('')}</ul>${rows.length ? '' : '<p class="cargo-empty">No regular troops are available. Complete a Barracks or Dark Barracks to unlock troops.</p>'}</div><footer class="modal-footer practice-cargo-footer">${button('practice-cargo-back', 'Back', 'game-btn stone', this.cargoLogReturn ? 'aria-description="Discard this draft and return to Battle Log"' : 'aria-description="Discard this draft and return to Campaign"')}${button('practice-cargo-start', 'Start practice', 'game-btn green', attrs(view.canStart, view.status))}</footer>`;
  }
  /** Patch the mounted controls so repeated selection does not recreate the troop list. */
  private patchPracticeCargo(): boolean {
    const panel = this.modalEl.querySelector<HTMLElement>('[data-panel="practice-cargo"]');
    if (!panel) return false;
    const view = practiceCargoView(this.model, this.practiceCargo);
    const list = panel.querySelector<HTMLElement>('.practice-cargo-rows');
    if (!list || list.dataset.cargoKeys !== view.rows.map((row) => row.kind).join(','))
      return false;
    const focus = document.activeElement as HTMLElement | null;
    const attr = (el: Element | null, name: string, value: string) => {
      if (el && el.getAttribute(name) !== value) el.setAttribute(name, value);
    };
    const control = (el: HTMLButtonElement | null, enabled: boolean, reason: string) => {
      if (!el) return;
      if (el.disabled === enabled) el.disabled = !enabled;
      attr(el, 'aria-description', reason);
      attr(el, 'title', reason);
    };
    const get = (action: string) =>
      panel.querySelector<HTMLButtonElement>(`[data-action="${action}"]`);
    setText(
      panel.querySelector('.practice-cargo-capacity'),
      `${view.housing} / ${view.capacity} troop housing`,
    );
    setText(panel.querySelector('[data-cargo-room]'), this.cargoRoomLabel(view));
    setText(panel.querySelector('[data-cargo-status]'), view.status);
    setText(panel.querySelector('[data-cargo-castle]'), this.cargoCastleLabel(view));
    setText(panel.querySelector('[data-cargo-sieges]'), this.cargoSiegeLabel(view));
    attr(panel.querySelector('.practice-cargo-summary'), 'data-capacity-state', view.capacityState);
    const meter = panel.querySelector('.cargo-meter');
    attr(meter, 'aria-valuemax', String(Math.max(1, view.capacity)));
    attr(meter, 'aria-valuenow', String(Math.min(view.capacity, view.housing)));
    attr(meter, 'aria-valuetext', `${view.housing} of ${view.capacity} troop housing`);
    const fill = meter?.querySelector<HTMLElement>('i');
    if (fill && fill.style.width !== `${view.percent}%`) fill.style.width = `${view.percent}%`;
    control(
      get('practice-cargo-clear'),
      view.canClear,
      view.canClear ? 'Empty this practice cargo only' : 'Cargo is empty',
    );
    control(get('practice-cargo-start'), view.canStart, view.status);
    for (const row of view.rows) {
      const el = list.querySelector<HTMLElement>(`[data-cargo-row="${row.kind}"]`);
      if (!el) continue;
      attr(el, 'data-cargo-selected', String(row.count > 0));
      attr(el, 'data-cargo-available', String(row.available));
      setText(
        el.querySelector('[data-cargo-level]'),
        `Level ${row.level} · ${row.space} housing each`,
      );
      setText(el.querySelector('[data-cargo-count]'), String(row.count));
      const note = el.querySelector<HTMLElement>('[data-cargo-note]');
      const reason = this.cargoRowNote(view, row);
      setText(note, reason);
      if (note && note.hidden === !!reason) note.hidden = !reason;
      control(
        get(`practice-cargo-remove:${row.kind}`),
        row.canRemove,
        row.canRemove ? `Remove one ${row.name} from cargo` : 'None selected',
      );
      control(
        get(`practice-cargo-add:${row.kind}`),
        row.canAdd,
        row.addReason || `Add one ${row.name} · ${row.space} housing`,
      );
    }
    if (focus?.matches('button:disabled') && panel.contains(focus)) {
      const row = focus.closest('[data-cargo-row]');
      (
        row?.querySelector<HTMLElement>('button:enabled') ??
        panel.querySelector<HTMLElement>('[data-action="practice-cargo-back"]')
      )?.focus({ preventScroll: true });
    }
    return true;
  }
  /** Campaign list filter and position; kept between visits. */
  private campaignFilter: CampaignFilter = 'all';
  private campaignScroll: number | null = null;
  private campaignLadderReview?: ReturnType<typeof campaignView>['ladder'];
  /** Card markup by stage; rebuilt only when that stage's state changes. */
  private campaignCards = new Map<number, { key: string; markup: string }>();
  private campaignCardStatus(row: CampaignStageView) {
    if (row.state === 'pending') return 'Unavailable';
    if (row.state === 'locked') return 'Locked';
    if (row.state === 'complete') return 'Three stars earned';
    if (row.state === 'partial') return `${row.score} of 3 stars earned`;
    return row.needsArmy ? 'Open · army needed' : 'Open · not yet won';
  }
  private campaignRow(row: CampaignStageView) {
    const { stage: v, index: i, gate, score, drill, loot, needsArmy, state } = row;
    const key = `${state}|${needsArmy}|${score}|${loot.gold}|${loot.elixir}|${loot.dark}`;
    const cached = this.campaignCards.get(i);
    if (cached?.key === key) return cached.markup;
    const label = gate.pending
      ? 'Coming soon'
      : !gate.open
        ? 'Locked'
        : needsArmy
          ? 'Scout'
          : `Attack ${icon('ArrowRight', 17)}`;
    const description =
      gate.reason ||
      (drill
        ? 'The level provides its army.'
        : needsArmy
          ? 'Scout the village and prepare an army.'
          : 'Start this raid with your prepared army.');
    const info =
      gate.reason ||
      (drill
        ? `Army provided: ${practiceArmyLine(drill)}. Your own army stays home.`
        : score === 3
          ? 'All stars earned. You may return for remaining loot.'
          : score
            ? 'Replay to earn the remaining stars.'
            : v.dependencies.length
              ? 'Win a star to open the next path.'
              : 'Your campaign begins here.');
    const lootPart = (k: 'gold' | 'elixir' | 'dark', amount: number) =>
      `<span data-campaign-loot="${k}" aria-label="${n(amount)} ${html(GEM_TEXTS[k])}">${resource(k)} ${n(amount)}</span>`;
    const lootNote = !row.hasLoot
      ? row.originallyHadLoot
        ? `Loot depleted · ${score < 3 ? 'Replay for stars' : 'All stars earned'}`
        : 'No loot reward'
      : score === 3
        ? 'Loot remains after the three-star clear.'
        : '';
    const markup = `<article class="campaign-card ${gate.open ? '' : 'locked'}" id="campaign-stage-${i}" data-stage="${v.stage}" data-campaign-state="${state}" data-campaign-family="${row.family}" data-campaign-key="${key}"><div class="campaign-number" aria-label="Stage ${v.stage}">${v.stage}</div>${this.campaignMap(i)}<div class="campaign-info"><span class="campaign-kind">${drill ? 'Provided-army Practice' : row.family === 'forged' ? 'Fan-made raid' : 'Single-player raid'}</span><h3>${html(v.name)}</h3><small class="campaign-stage-status">${html(this.campaignCardStatus(row))}</small><p>${html(info)}</p>${row.family === 'forged' ? '<small class="campaign-fan-made">Fan-made · not a client village</small>' : ''}${v.recommendedTownHall ? `<small class="campaign-recommendation">Suggested Town Hall: ${v.recommendedTownHall}</small>` : ''}<span class="campaign-loot-caption">Remaining loot</span><div class="campaign-loot" aria-label="Remaining loot">${lootPart('gold', loot.gold)}${lootPart('elixir', loot.elixir)}${loot.dark !== undefined ? lootPart('dark', loot.dark) : ''}</div>${lootNote ? `<small class="campaign-depleted">${html(lootNote)}</small>` : ''}</div><div class="campaign-action"><div class="campaign-stars" role="img" aria-label="${starCountLabel(score)}">${'★'.repeat(score)}<span>${'★'.repeat(3 - score)}</span></div>${button(`attack:${i}`, label, `game-btn ${gate.open ? 'orange' : 'stone'}`, `${gate.open ? '' : 'disabled'} aria-description="${html(description)}"`)}</div></article>`;
    this.campaignCards.set(i, { key, markup });
    return markup;
  }
  private campaign() {
    const view = campaignView(this.model, this.campaignFilter),
      filter = this.campaignFilter;
    this.campaignLadderReview = view.ladder;
    const filterNames: Record<CampaignFilter, string> = {
      all: 'All villages',
      open: 'Not yet won',
      stars: 'Missing stars (open)',
      done: 'Three stars',
    };
    const filterOptions = CAMPAIGN_FILTERS.map(
      (value) =>
        `<option value="${value}" ${value === filter ? 'selected' : ''}>${filterNames[value]} · ${view.counts[value]}</option>`,
    ).join('');
    const sectionName = {
      goblin: 'Goblin map',
      challenge: PRACTICE_TEXTS.title,
      forged: 'Fan-made villages',
    };
    const sections = CAMPAIGN_RANGES.map(
      (group) =>
        `<optgroup label="${html(sectionName[group.family])} · ${NATIVE_CAMPAIGN[group.first].stage}–${NATIVE_CAMPAIGN[group.last].stage}">${NATIVE_CAMPAIGN.slice(
          group.first,
          group.last + 1,
        )
          .map(
            (stage, offset) =>
              `<option value="${group.first + offset}">${stage.stage} · ${html(stage.name)}</option>`,
          )
          .join('')}</optgroup>`,
    ).join('');
    const ladder = view.ladder.match,
      opponent = NATIVE_CAMPAIGN[view.ladder.index],
      armyLabel = view.armyReady ? 'Manage army' : 'Prepare army';
    const modeSummary = `<div class="campaign-mode-actions">${button('campaign-army', `${icon('Tent', 17)} <span>${armyLabel}</span>`, 'game-btn green', `aria-label="${armyLabel}"`)}${button('practice', `${icon('ShieldCheck', 17)} <span>Practice your defense<small>Timed · keep army</small></span>`, `game-btn ${view.armyReady ? 'blue' : 'stone'}`, `${view.armyReady ? '' : 'disabled'} aria-label="Practice your defense" aria-description="${view.armyReady ? 'Practice against your village without spending your army.' : 'Prepare a deployable army first.'}"`)}${view.cargoReady ? button('practice-cargo', 'Practice siege cargo', 'game-btn blue', 'aria-description="Configure the troops carried by a siege machine in practice."') : ''}${button('ladder', `${icon('Trophy', 17)} <span>Ladder match<small>Local · +${ladder.win} / −${ladder.loss}</small><small class="campaign-ladder-opponent">Opponent: ${n(ladder.opponent)} trophies</small></span>`, `game-btn ${view.armyReady ? 'orange' : 'stone'}`, `${view.armyReady ? '' : 'disabled'} aria-label="Ladder match: win up to ${ladder.win} trophies, lose ${ladder.loss}" aria-description="${view.armyReady ? html(`Local opponent ${opponent.name}, ${n(ladder.opponent)} trophies. Timed, trophies only, no loot.`) : 'Prepare a deployable army first.'}"`)}</div>`;
    const next =
      view.next === null
        ? `<p class="campaign-complete-note" data-campaign-next>${view.complete === view.total ? 'All villages have three stars.' : 'All open villages have three stars; other paths remain locked.'}</p>`
        : button(
            'campaign-continue',
            `<span>Continue · <span class="campaign-continue-name">${html(NATIVE_CAMPAIGN[view.next].name)}</span></span>`,
            'game-btn orange',
            `data-campaign-next aria-label="Continue · ${html(NATIVE_CAMPAIGN[view.next].name)}" title="${html(NATIVE_CAMPAIGN[view.next].name)}"`,
          );
    const empty =
      filter === 'done'
        ? 'No three-star villages yet.'
        : filter === 'open'
          ? 'No open villages without a star.'
          : filter === 'stars'
            ? 'No open villages missing stars.'
            : 'No villages to show.';
    return `<div class="campaign-summary">${modeSummary}<div class="campaign-counts"><span>${view.total} villages · ${view.familyCounts.forged} fan-made</span><b>${n(view.stars)} / ${n(view.maxStars)} ${icon('Star', 15)}</b><small>Showing ${view.visible.length} / ${view.total}</small></div></div><div class="campaign-nav">${next}<select id="campaign-filter" aria-label="Show villages">${filterOptions}</select><select id="campaign-section" aria-label="Jump to">${'<option value="">Jump to village…</option>'}${sections}</select></div><p class="campaign-rules">Campaign villages: no time limit · no trophy changes · loot does not replenish</p><div class="modal-body campaign-list">${view.visible.length ? view.visible.map((row) => this.campaignRow(row)).join('') : `<div class="campaign-empty" id="campaign-empty" data-campaign-key="${filter}"><h2>${empty}</h2><p>Choose another filter or jump to a village above.</p></div>`}</div>`;
  }

  private settingsControlRows() {
    return settingsRows(this.model, { vibration: typeof navigator.vibrate === 'function', fullscreen: this.fullscreen.available, fullscreenActive: this.fullscreen.active, fullscreenPending: this.fullscreenPending });
  }
  private settingsInputCurrent(input: HTMLInputElement) {
    return this.panel === 'settings' && !this.model.battle && this.settingsRenderedState === this.model.state && input === this.modalEl.querySelector(`#${input.id}`);
  }
  private settingsRow(row: SettingRow) {
    const { key:k, title, description, on, pending, volume } = row;
    const id = k === 'sound' ? 'effects-volume' : 'music-volume';
    const name = k === 'sound' ? 'Sound effects volume' : 'Music volume';
    return `<div class="setting-row${volume !== undefined ? ' audio-setting' : ''}" data-setting="${k}"><div class="setting-copy"><h3>${html(title)}</h3><p id="setting-${k}-note">${html(description)}</p></div><button class="toggle ${on ? 'on' : ''}" data-action="${k}" data-setting-intent="${on}" role="switch" aria-checked="${on}" aria-label="${html(title)}" aria-describedby="setting-${k}-note" ${pending ? 'aria-busy="true"' : ''}><span class="toggle-track" aria-hidden="true"><i></i></span><b aria-hidden="true">${pending ? 'Wait…' : on ? 'On' : 'Off'}</b></button>${volume !== undefined ? `<label class="audio-volume" for="${id}"><span>Volume${on ? '' : ' · Muted'}</span><output id="${id}-value" for="${id}">${volume}%</output><input id="${id}" type="range" min="0" max="100" step="1" value="${volume}" aria-label="${name}" aria-valuetext="${volume} percent${on ? '' : ', muted'}"></label>` : ''}</div>`;
  }
  private settings() {
    const rows = this.settingsControlRows();
    const save = settingsSaveStatus(this.saveOk);
    const offline = offlineSettingsView(offlineStatus());
    const replaced = replacedVillage();
    this.settingsRenderedState = this.model.state;
    this.settingsRollbackAt = replaced?.at;
    const rollback = replaced ? `<div class="settings-rollback"><h4>Previous village available</h4><p>Town Hall ${replaced.state.buildings.find(b => b.kind === 'townhall')?.level ?? 1} · ${n(replaced.state.buildings.length)} buildings · ${html(new Date(replaced.at).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'}))}</p><p>Undo restores that village instead of this one; changes made since the import will be replaced.</p>${button('import-undo',`${icon('RotateCcw',18)} Undo import`,'game-btn stone','aria-describedby="settings-rollback-note"')}<span id="settings-rollback-note" class="visually-hidden">Replaces your current village with the previous one.</span></div>` : '';
    const group = (title: string, items: SettingRow[], extra = '') => `<section class="settings-group"><h2>${title}</h2>${items.map(row => this.settingsRow(row)).join('')}${extra}</section>`;
    const install = !this.fullscreen.available && safariTab() ? '<div class="setting-row setting-tip"><div><h3>Full screen on iPhone</h3><p>Tap Share, then Add to Home Screen to play without browser bars. The installed game keeps its own save: export your village below and import it there.</p></div></div>' : '';
    return `<div class="modal-body settings-body">${group('Audio',rows.audio)}${group('Gameplay',rows.gameplay)}${group('Display',rows.display,install)}<section class="save-section settings-group"><h2>${icon('Save',20)} Village backups</h2><div class="settings-save-status" role="status" data-settings-save-state="${save.state}"><strong>${save.title}</strong><p>${save.detail}</p></div><div class="settings-backup-actions"><article><h3>Complete backup</h3><p>Village progress, settings and recent recordings (within the file size limit).</p>${button('export',`${icon('Download',18)} Export village`,'game-btn blue','aria-description="Export village with recent battle recordings"')}</article><article><h3>Smaller backup</h3><p>Keep village progress and raid summaries without replay files.</p>${button('export-village',`${icon('Download',18)} Export without recordings`,'game-btn stone')}</article><article><h3>Restore a backup</h3><p>Choose a JSON file, review its village and confirm before replacing this one.</p>${button('import',`${icon('Upload',18)} Import backup`,'game-btn stone')}</article></div>${rollback}</section><section class="settings-group settings-offline" data-settings-offline="${offline.state}"><h2>Offline play</h2><div role="status"><strong>${offline.title}</strong><p>${offline.detail}</p></div>${offline.retry ? button('offline-retry',`${icon('RotateCcw',16)} Retry`,'game-btn stone','aria-label="Retry offline storage"') : ''}</section><p class="settings-note">Version 0.2 · Independent fan project · Clash of Clans assets and trademarks belong to Supercell</p></div>`;
  }
  private bonusReview: StarBonusReview | null = null;
  private bonusReceipt?: StarBonusReview;
  private achievementReceipt?: { id: string; tier: number; gems: number; xp: number };
  /** The Star Bonus line names both independent requirements, even when both are missing. */
  private starBonusStatus(view = starBonusView(this.model)) {
    if (view.state === 'battle') return 'Return to your village to collect';
    const parts: string[] = [];
    if (view.missing) parts.push(`${view.missing} more ${view.missing === 1 ? 'star' : 'stars'}`);
    if (view.waiting)
      parts.push(`${view.missing ? 'Cooldown ends in' : 'Ready in'} ${time(view.waiting / 1000)}`);
    if (!parts.length) parts.push('Ready to collect');
    if (view.stacked) parts.push('Next bonus stacked');
    return parts.join(' · ');
  }
  private starBonusDestination(view: ReturnType<typeof starBonusView>) {
    return view.review.deposit.destination === 'treasury'
      ? 'Gold, Elixir and Dark Elixir are banked in the Clan Castle’s Treasury. Ore goes to your ore balance.'
      : 'No completed Clan Castle: resources go directly into village storages. Ore goes to your ore balance.';
  }
  private starBonusNote(view: ReturnType<typeof starBonusView>) {
    if (view.hasLoss)
      return `Some rewards do not fit and will be lost. Collection uses ${STAR_BONUS_STARS} stars, even if nothing fits.`;
    return 'All rewards fit at the current destination. The next payout depends on your league and active boost.';
  }
  private starBonusReceipt() {
    const receipt = this.bonusReceipt;
    if (!receipt) return '';
    const destination =
      receipt.deposit.destination === 'treasury' ? 'Treasury' : 'village storages';
    const rows = [...TREASURY_RESOURCES, ...ORE_KEYS].filter((k) => receipt.deposit.reward[k] > 0);
    return `<section class="star-bonus-receipt"><h3 id="star-bonus-receipt" tabindex="-1">Star Bonus collected</h3><p>${STAR_BONUS_STARS} stars used · Resources sent to ${destination}; ore credited separately.</p><dl>${rows.map((k) => `<div data-bonus-receipt="${k}"><dt>${ORE_KEYS.includes(k as (typeof ORE_KEYS)[number]) ? ORES[k as (typeof ORE_KEYS)[number]].name : TREASURY_NAMES[k as keyof Treasury]}</dt><dd><strong data-bonus-received>${n(receipt.deposit.taken[k])}</strong> received${receipt.deposit.lost[k] ? ` · <span data-bonus-discarded>${n(receipt.deposit.lost[k])}</span> lost` : ''}</dd></div>`).join('')}</dl></section>`;
  }
  private starBonusCard() {
    const view = starBonusView(this.model);
    this.bonusReview = view.review;
    return `<section class="star-bonus${view.boostLeft ? ' boosted' : ''}" data-bonus-state="${view.state}"><header class="star-bonus-head" tabindex="-1">${icon('Star', 20)}<h2>Star Bonus</h2></header><div class="star-bonus-progress" role="progressbar" aria-label="Banked stars toward Star Bonus" aria-valuemin="0" aria-valuemax="${STAR_BONUS_STARS}" aria-valuenow="${view.shown}"><div class="star-bonus-stars" aria-hidden="true">${Array.from({ length: STAR_BONUS_STARS }, (_, i) => `<span data-bonus-star="${i}" class="${i < view.shown ? 'filled' : ''}">★</span>`).join('')}</div><b data-star-bonus-status>${view.shown}/${STAR_BONUS_STARS} stars · ${html(this.starBonusStatus(view))}</b></div><p class="star-bonus-note" data-bonus-carried ${view.carried ? '' : 'hidden'}>${n(view.carried)} extra ${view.carried === 1 ? 'star' : 'stars'} carried forward.</p><p class="star-bonus-note boosted" data-bonus-boost ${view.boostLeft ? '' : 'hidden'}>${icon('Zap', 14)} ${TOWN_HALL_BOOST_MULTIPLIER}× Town Hall boost · <b data-bonus-boost-time>${time(view.boostLeft)}</b> left</p><p data-bonus-destination class="star-bonus-note">${html(this.starBonusDestination(view))}</p><table class="star-bonus-reward"><caption>Next reward at your current league</caption><thead><tr><th scope="col">Reward type</th><th scope="col">Reward</th><th scope="col">Fits</th><th scope="col">Lost</th></tr></thead><tbody>${view.rows.map((row) => `<tr data-bonus-resource="${row.kind}" ${row.reward ? '' : 'hidden'}><th scope="row">${row.ore ? gearImage(row.kind as (typeof ORE_KEYS)[number]) : resource(row.kind)} <span>${html(row.name)}</span></th><td data-star-bonus-reward>${n(row.reward)}</td><td data-star-bonus-fits>${n(row.fits)}</td><td data-star-bonus-lost>${n(row.lost)}</td></tr>`).join('')}</tbody></table><p class="star-bonus-note" data-bonus-note>${html(this.starBonusNote(view))}</p><div class="star-bonus-actions">${button('star-bonus', 'Collect', `game-btn ${view.canCollect ? 'green' : 'stone'}`, `${view.canCollect ? '' : 'disabled'} aria-label="Collect Star Bonus" aria-description="${html(this.starBonusStatus(view))}"`)}${button('bonus-treasury', 'View Treasury', 'game-btn blue', `data-bonus-treasury ${view.review.deposit.destination === 'treasury' ? '' : 'hidden'}`)}</div>${this.starBonusReceipt()}</section>`;
  }
  private patchStarBonus() {
    const card = this.modalEl.querySelector<HTMLElement>('.star-bonus[data-bonus-state]');
    if (!card) return;
    const view = starBonusView(this.model);
    this.bonusReview = view.review;
    card.dataset.bonusState = view.state;
    card.classList.toggle('boosted', !!view.boostLeft);
    card.querySelector('[role="progressbar"]')?.setAttribute('aria-valuenow', String(view.shown));
    for (const star of Array.from(card.querySelectorAll<HTMLElement>('[data-bonus-star]')))
      star.classList.toggle('filled', Number(star.dataset.bonusStar) < view.shown);
    setText(
      card.querySelector('[data-star-bonus-status]'),
      `${view.shown}/${STAR_BONUS_STARS} stars · ${this.starBonusStatus(view)}`,
    );
    const carried = card.querySelector<HTMLElement>('[data-bonus-carried]');
    if (carried) {
      carried.hidden = !view.carried;
      setText(
        carried,
        `${n(view.carried)} extra ${view.carried === 1 ? 'star' : 'stars'} carried forward.`,
      );
    }
    card.querySelector('[data-bonus-boost]')?.toggleAttribute('hidden', !view.boostLeft);
    setText(card.querySelector('[data-bonus-boost-time]'), time(view.boostLeft));
    setText(card.querySelector('[data-bonus-destination]'), this.starBonusDestination(view));
    setText(card.querySelector('[data-bonus-note]'), this.starBonusNote(view));
    for (const row of view.rows) {
      const el = card.querySelector<HTMLElement>(`[data-bonus-resource="${row.kind}"]`);
      if (!el) continue;
      el.hidden = !row.reward;
      setText(el.querySelector('[data-star-bonus-reward]'), n(row.reward));
      setText(el.querySelector('[data-star-bonus-fits]'), n(row.fits));
      setText(el.querySelector('[data-star-bonus-lost]'), n(row.lost));
    }
    const collect = card.querySelector<HTMLButtonElement>('[data-action="star-bonus"]');
    if (collect) {
      const focused = document.activeElement === collect;
      collect.disabled = !view.canCollect;
      collect.classList.toggle('green', view.canCollect);
      collect.classList.toggle('stone', !view.canCollect);
      collect.setAttribute('aria-description', this.starBonusStatus(view));
      if (focused && collect.disabled)
        card.querySelector<HTMLElement>('.star-bonus-head')?.focus({ preventScroll: true });
    }
    const treasury = card.querySelector<HTMLButtonElement>('[data-bonus-treasury]');
    if (treasury) {
      const focused = treasury === document.activeElement;
      treasury.hidden = view.review.deposit.destination !== 'treasury';
      if (focused && treasury.hidden)
        card.querySelector<HTMLElement>('.star-bonus-head')?.focus({ preventScroll: true });
    }
  }
  /** Achievement tiers and Starter Pass rewards waiting to be claimed. */
  private get awardsReady() {
    const m = this.model;
    return m.achievementsReady + (m.starterActive ? m.starterClaimable : 0);
  }
  private starterReceipt?: StarterGrant;
  private starterDisplayedGrants = new Map<number, StarterGrant>();
  private starterRewardJump = 0;
  private starterGroupJump = 2;
  /** The Starter Pass summary in the profile, while it runs (Town Halls below 7). */
  private starterCard() {
    const m = this.model;
    if (!m.starterActive) return '';
    const points = m.starterPoints,
      ready = m.starterClaimable,
      claimed = m.state.starter?.claimed.length ?? 0;
    return `<div class="starter-card"><div class="star-bonus-head">${icon('Flag', 20)}<b>${STARTER_TITLE}</b><small>${n(points)} / ${n(STARTER_MAX_POINTS)} points</small></div><span class="journey-bar" role="progressbar" aria-label="Starter Pass points" aria-valuemin="0" aria-valuemax="${STARTER_MAX_POINTS}" aria-valuenow="${Math.min(points, STARTER_MAX_POINTS)}"><i style="width:${Math.min(100, (points / STARTER_MAX_POINTS) * 100)}%"></i></span><p class="starter-profile-status">${claimed} / ${STARTER_TIERS.length} rewards claimed · ${ready} ready</p>${button('starter', `${icon('ListChecks', 16)} Challenges${ready ? `<span class="notification">${ready}</span>` : ''}`, 'game-btn blue')}</div>`;
  }
  private starterReward(grant: StarterGrant) {
    const { kind, amount, item } = grant.reward,
      name = starterRewardName(grant);
    if (kind !== 'item')
      return `${resource(kind === 'gems' ? 'gem' : kind)} <span>${n(amount)} ${html(name)}</span>`;
    const magic = MAGIC_ITEM_KINDS.find((k) => MAGIC_ITEMS[k].name === item),
      art = magic && MAGIC_ITEMS[magic].icon;
    return `${art ? `<img src="/${art.path}" alt="" width="28" height="28" loading="lazy">` : icon('Sparkles', 18)} <span>${n(amount)}× ${html(name)}</span>`;
  }
  private starterStatus(view: ReturnType<typeof starterPassView>) {
    if (view.state === 'locked') return 'Complete the Town Hall 2 upgrade to unlock the pass.';
    if (view.state === 'ended')
      return view.claimed === view.tiers.length
        ? 'The Starter Pass has ended. All remaining reward tiers were granted at Town Hall 7, subject to storage room and item limits.'
        : 'This saved pass is marked complete. No more claims are available.';
    if (view.state === 'past')
      return 'This village is past the Starter Pass Town Hall range. No additional rewards are available.';
    if (view.state === 'battle') return 'Return to the village to claim rewards.';
    return 'No time limit. Completing challenges unlocks rewards; reaching Town Hall 7 grants every remaining tier.';
  }
  private starterSummaryTitle(view: ReturnType<typeof starterPassView>) {
    return view.state === 'ended'
      ? 'Starter Pass complete'
      : view.state === 'active'
        ? 'Your progress'
        : 'Starter Pass unavailable';
  }
  private starterGrantText(grant: StarterGrant) {
    const name = starterRewardName(grant);
    if (grant.reward.kind === 'item')
      return `${n(grant.kept)}× ${name} kept${grant.sold ? ` · ${n(grant.sold)} sold for ${n(grant.gems)} gems` : ''}.`;
    return `${n(grant.kept)} ${name} received${grant.lost ? ` · ${n(grant.lost)} did not fit` : ''}.`;
  }
  private starterTierStatus(row: ReturnType<typeof starterPassView>['tiers'][number]) {
    if (row.status === 'claimed') return 'Claimed';
    if (row.status === 'ready') return 'Ready to claim';
    if (row.status === 'points') return `Need ${n(row.needed)} more points`;
    if (row.status === 'storage') return `Storage Full · Need ${n(row.missingRoom)} more room`;
    return 'Unavailable';
  }
  private starterTierNote(row: ReturnType<typeof starterPassView>['tiers'][number]) {
    const grant = row.grant;
    if (row.status === 'claimed' || row.status === 'inactive') return '';
    if (grant.reward.kind === 'gold' || grant.reward.kind === 'elixir') {
      const room = Math.max(0, Math.floor((grant.capacity ?? 0) - grant.held));
      return grant.reward.amount > (grant.capacity ?? 0)
        ? `Storage capacity ${n(grant.capacity ?? 0)} · Upgrade storage for this reward.`
        : `Storage room: ${n(room)} · Reward needs ${n(grant.reward.amount)}.`;
    }
    if (grant.reward.kind === 'item')
      return `Inventory: ${n(grant.held)} / ${n(grant.capacity ?? 0)} · ${n(grant.kept)} kept${grant.sold ? `, ${n(grant.sold)} converted to ${n(grant.gems)} gems` : ''}.`;
    return `Gem wallet: ${n(grant.held)} · ${n(grant.gems)} added on claim.`;
  }
  private starterClaimLabel(row: ReturnType<typeof starterPassView>['tiers'][number]) {
    return `Claim reward tier ${row.index + 1}: ${n(row.grant.reward.amount)} ${starterRewardName(row.grant)}`;
  }
  private focusStarterTier(index: number) {
    if (!Number.isInteger(index) || index < 0 || index >= STARTER_TIERS.length) return;
    this.starterRewardJump = index;
    const select = this.modalEl.querySelector<HTMLSelectElement>('#starter-reward-jump');
    if (select) select.value = String(index);
    const tile = this.modalEl.querySelector<HTMLElement>(`[data-tier="${index}"]`);
    // Reveal the entire card horizontally, then the heading vertically, independent of body scroll.
    tile?.scrollIntoView({ block: 'nearest', inline: 'center' });
    const heading = tile?.querySelector<HTMLElement>('[data-starter-tier-heading]');
    heading?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    heading?.focus({ preventScroll: true });
  }
  private focusStarterGroup(th: number) {
    const heading = this.modalEl.querySelector<HTMLElement>(`[data-starter-group="${th}"]`);
    if (!heading) return;
    this.starterGroupJump = th;
    heading.scrollIntoView({ block: 'start' });
    heading.focus({ preventScroll: true });
  }
  private starterFinalReceipt() {
    const grants = this.model.starterFinalGrants;
    if (!this.model.state.starter?.ended || !grants) return '';
    const gold = grants.filter((g) => g.reward.kind === 'gold'),
      elixir = grants.filter((g) => g.reward.kind === 'elixir');
    const sum = (rows: StarterGrant[], key: 'kept' | 'lost' | 'gems') =>
      rows.reduce((a, g) => a + g[key], 0);
    return `<section class="starter-final-receipt"><h3 tabindex="-1" id="starter-final-heading">Automatic grant · ${n(grants.length)} remaining tiers</h3><p>Actual rewards received on the Town Hall 7 upgrade; previously claimed tiers are not paid again.</p><dl><div><dt>Gold</dt><dd data-final-kept="gold">${n(sum(gold, 'kept'))}</dd><small>${n(sum(gold, 'lost'))} did not fit</small></div><div><dt>Elixir</dt><dd data-final-kept="elixir">${n(sum(elixir, 'kept'))}</dd><small>${n(sum(elixir, 'lost'))} did not fit</small></div><div><dt>Gems (including sales)</dt><dd data-final-kept="gems">${n(sum(grants, 'gems'))}</dd></div>${grants
      .filter((g) => g.reward.kind === 'item')
      .map(
        (g) =>
          `<div data-final-item="${g.index}"><dt>${html(starterRewardName(g))}</dt><dd>${n(g.kept)} kept</dd><small>${g.sold ? `${n(g.sold)} sold for ${n(g.gems)} gems` : 'No items sold'}</small></div>`,
      )
      .join('')}</dl></section>`;
  }
  private starterPass() {
    const view = starterPassView(this.model),
      autoGrants = this.model.state.starter?.ended ? (this.model.starterFinalGrants ?? []) : [];
    this.starterDisplayedGrants = new Map(
      view.tiers.filter((t) => t.status === 'ready').map((t) => [t.index, t.grant]),
    );
    const tiers = view.tiers
      .map((row) => {
        const status = this.starterTierStatus(row),
          note = this.starterTierNote(row),
          receipt =
            autoGrants.find((g) => g.index === row.index) ??
            (this.starterReceipt?.index === row.index ? this.starterReceipt : undefined);
        return `<li class="starter-tier ${row.status}" data-tier="${row.index}" data-starter-tier-state="${row.status}"><h3 tabindex="-1" data-starter-tier-heading>Tier ${row.index + 1}</h3><small class="starter-tier-score">${n(row.tier.score)} points</small><span class="starter-reward-label">${this.starterReward(row.grant)}</span><b class="starter-tier-status" data-starter-tier-status>${html(status)}</b><p class="starter-tier-note" data-starter-tier-note ${note ? '' : 'hidden'}>${html(note)}</p>${button(`starter-claim:${row.index}`, 'Claim', `game-btn ${row.status === 'ready' ? 'green' : 'stone'}`, `data-starter-claim ${row.status === 'ready' ? '' : 'disabled'} ${row.status === 'claimed' || row.status === 'inactive' ? 'hidden' : ''} aria-label="${html(this.starterClaimLabel(row))}" aria-description="${html(status + (note ? ' · ' + note : ''))}"`)}${receipt ? `<p class="starter-tier-receipt" role="status">${html(this.starterGrantText(receipt))}</p>` : ''}</li>`;
      })
      .join('');
    const groups = view.groups
      .map(
        (group) =>
          `<section class="starter-challenge-group"><h3 class="starter-group" tabindex="-1" data-starter-group="${group.th}">Town Hall ${group.th} <small data-starter-group-count>${group.done} / ${group.total} complete</small></h3>${group.rows.map(({ def, progress, done, unavailable }) => `<article class="starter-challenge${done ? ' done' : ''}${unavailable ? ' unavailable' : ''}" data-challenge="${def.id}" data-starter-challenge-state="${unavailable ? 'unavailable' : done ? 'done' : 'progress'}"><div><h4>${html(def.title)}</h4><p>${html(def.info)}</p>${unavailable ? `<small class="item-note">${html(unavailable)} · No progress in this village</small>` : `<span class="journey-bar" role="progressbar" aria-label="${html(def.title)}" aria-valuemin="0" aria-valuemax="${def.quantity}" aria-valuenow="${progress}"><i style="width:${(progress / def.quantity) * 100}%"></i></span><small data-starter-challenge-progress>${n(progress)} / ${n(def.quantity)}${done ? ' · Complete' : ''}</small>${starterChallengeScope(def) ? `<small class="starter-scope">${html(starterChallengeScope(def))}</small>` : ''}`}</div><b class="starter-points" data-starter-challenge-points>${done ? 'Earned ' : ''}${n(def.score)} pts</b></article>`).join('')}</section>`,
      )
      .join('');
    return `<div class="modal-body starter-body" data-starter-state="${view.state}"><section class="starter-overview"><h2 tabindex="-1" id="starter-summary-heading">${this.starterSummaryTitle(view)}</h2><p data-starter-status>${html(this.starterStatus(view))}</p>${view.active ? `<div class="starter-summary"><b data-starter-points>${n(view.points)}</b><small>/ ${n(view.target)} points for final reward</small><span class="journey-bar" role="progressbar" aria-label="Starter Pass points" aria-valuemin="0" aria-valuemax="${view.target}" aria-valuenow="${view.progress}" data-starter-progress><i style="width:${(view.progress / view.target) * 100}%"></i></span></div>` : ''}<p data-starter-reward-summary>${view.claimed} / ${view.tiers.length} rewards claimed${view.active ? ` · ${view.ready} ready · ${view.blocked} waiting for storage` : ''}</p>${view.active ? `<p data-starter-challenge-summary>${view.completed} / ${view.revealed} revealed challenges complete · ${view.unrevealed} at later Town Halls · ${view.unavailable} unavailable here</p><p data-starter-next>${view.next ? `${n(view.next.needed)} more points for tier ${view.next.index + 1}.` : 'Final reward threshold reached.'}</p>` : ''}</section>${this.starterFinalReceipt()}<section class="starter-reward-panel"><h2>Reward track</h2><div class="starter-track-tools"><label for="starter-reward-jump">Go to reward tier<select id="starter-reward-jump">${view.tiers.map((row) => `<option value="${row.index}" ${row.index === this.starterRewardJump ? 'selected' : ''}>Tier ${row.index + 1} · ${n(row.tier.score)} pts · ${html(starterRewardName(row.grant))}</option>`).join('')}</select></label>${button('starter-next-ready', 'Find ready reward', `game-btn ${view.ready ? 'blue' : 'stone'}`, `${view.ready ? '' : 'disabled'}`)}</div><ol class="starter-track" aria-label="Rewards" tabindex="0">${tiers}</ol><p class="starter-track-hint">Swipe the track or choose a reward tier above. Magic items beyond their inventory limits convert to gems.</p></section>${view.active ? `<section class="starter-challenges-section"><header><h2>Challenges</h2><label for="starter-group-jump">Town Hall group<select id="starter-group-jump">${view.groups.map((group) => `<option value="${group.th}" ${group.th === this.starterGroupJump ? 'selected' : ''}>Town Hall ${group.th}</option>`).join('')}</select></label></header><p>Each new Town Hall reveals more challenges. Completed challenges grant their points; ${n(view.availablePoints)} points come from supported challenges, and some require unavailable online features.</p>${groups}</section>` : ''}</div>`;
  }
  private patchStarter() {
    const body = this.modalEl.querySelector<HTMLElement>('.starter-body');
    if (!body) return;
    const view = starterPassView(this.model);
    if (
      body.dataset.starterState !== view.state ||
      (view.active && body.querySelectorAll('[data-challenge]').length !== view.revealed)
    ) {
      if (!this.pressedActions.size) this.render();
      return;
    }
    setText(body.querySelector('[data-starter-points]'), n(view.points));
    const progress = body.querySelector<HTMLElement>('[data-starter-progress]');
    if (progress) {
      progress.setAttribute('aria-valuenow', String(view.progress));
      const bar = progress.querySelector<HTMLElement>('i');
      if (bar) bar.style.width = `${(view.progress / view.target) * 100}%`;
    }
    setText(
      body.querySelector('[data-starter-reward-summary]'),
      `${view.claimed} / ${view.tiers.length} rewards claimed${view.active ? ` · ${view.ready} ready · ${view.blocked} waiting for storage` : ''}`,
    );
    setText(
      body.querySelector('[data-starter-challenge-summary]'),
      `${view.completed} / ${view.revealed} revealed challenges complete · ${view.unrevealed} at later Town Halls · ${view.unavailable} unavailable here`,
    );
    setText(
      body.querySelector('[data-starter-next]'),
      view.next
        ? `${n(view.next.needed)} more points for tier ${view.next.index + 1}.`
        : 'Final reward threshold reached.',
    );
    this.starterDisplayedGrants = new Map(
      view.tiers.filter((t) => t.status === 'ready').map((t) => [t.index, t.grant]),
    );
    const next = body.querySelector<HTMLButtonElement>('[data-action="starter-next-ready"]');
    if (next) {
      const focused = next === document.activeElement;
      next.disabled = !view.ready;
      next.classList.toggle('blue', !!view.ready);
      next.classList.toggle('stone', !view.ready);
      if (focused && next.disabled)
        body.querySelector<HTMLElement>('#starter-reward-jump')?.focus({ preventScroll: true });
    }
    for (const row of view.tiers) {
      const tile = body.querySelector<HTMLElement>(`[data-tier="${row.index}"]`);
      if (!tile) continue;
      for (const status of ['ready', 'points', 'storage', 'claimed', 'inactive'])
        tile.classList.toggle(status, row.status === status);
      tile.dataset.starterTierState = row.status;
      const status = this.starterTierStatus(row),
        note = this.starterTierNote(row);
      setText(tile.querySelector('[data-starter-tier-status]'), status);
      const noteEl = tile.querySelector<HTMLElement>('[data-starter-tier-note]');
      if (noteEl) {
        noteEl.hidden = !note;
        setText(noteEl, note);
      }
      const control = tile.querySelector<HTMLButtonElement>('[data-starter-claim]');
      if (control) {
        const focused = control === document.activeElement;
        control.hidden = row.status === 'claimed' || row.status === 'inactive';
        control.disabled = row.status !== 'ready';
        control.classList.toggle('green', row.status === 'ready');
        control.classList.toggle('stone', row.status !== 'ready');
        control.setAttribute('aria-description', status + (note ? ' · ' + note : ''));
        if (focused && control.disabled)
          tile
            .querySelector<HTMLElement>('[data-starter-tier-heading]')
            ?.focus({ preventScroll: true });
      }
    }
    if (view.active)
      for (const group of view.groups) {
        setText(
          body.querySelector(`[data-starter-group="${group.th}"] [data-starter-group-count]`),
          `${group.done} / ${group.total} complete`,
        );
        for (const { def, progress, done, unavailable } of group.rows) {
          const el = body.querySelector<HTMLElement>(`[data-challenge="${def.id}"]`);
          if (!el) continue;
          el.classList.toggle('done', done);
          el.dataset.starterChallengeState = unavailable
            ? 'unavailable'
            : done
              ? 'done'
              : 'progress';
          const meter = el.querySelector<HTMLElement>('[role="progressbar"]');
          if (meter) {
            meter.setAttribute('aria-valuenow', String(progress));
            const bar = meter.querySelector<HTMLElement>('i');
            if (bar) bar.style.width = `${(progress / def.quantity) * 100}%`;
          }
          setText(
            el.querySelector('[data-starter-challenge-progress]'),
            `${n(progress)} / ${n(def.quantity)}${done ? ' · Complete' : ''}`,
          );
          setText(
            el.querySelector('[data-starter-challenge-points]'),
            `${done ? 'Earned ' : ''}${n(def.score)} pts`,
          );
        }
      }
  }
  private achievements() {
    const m = this.model,
      s = m.state,
      view = achievementView(m);
    return `<div class="modal-body achievements-body"><div class="league-banner">${icon('Trophy', 49)}<div><h2>${html(m.league.name)}</h2><p>${n(s.trophies)} trophies · Chief level ${m.chiefLevel}</p>${this.chiefXpLine()}<p class="profile-gem-wallet">${gem} ${n(s.gems)} gems</p></div></div><nav class="achievement-jumps" aria-label="Profile sections">${button('achievement-jump:bonus', 'Star Bonus', 'game-btn blue')}${button('achievement-jump:awards', `Achievements · ${n(view.ready)} ready`, 'game-btn blue')}</nav>${this.starterCard()}${this.starBonusCard()}<h2 class="profile-stats-heading">Village statistics</h2><div class="profile-stats">${(
      [
        ['Swords', 'Raids won', n(s.stats.wins ?? 0)],
        ['Flag', 'Raids completed', n(s.stats.raids)],
        ['Castle', 'Buildings destroyed', n(s.stats.destroyed)],
        ['Coins', 'Resources collected', n(s.stats.collected)],
        [
          'Star',
          'Campaign stars',
          `${n((s.nativeCampaign?.stars ?? []).reduce((a, b) => a + b, 0))} / ${n(NATIVE_CAMPAIGN.length * 3)}`,
        ],
        [
          'Star',
          'Goblin map stars',
          `${n(m.goblinStars)} / ${n(NATIVE_CAMPAIGN.filter(goblinMap).length * 3)}`,
        ],
        ['LayoutGrid', 'Town Hall', `Level ${m.townhallLevel}`],
        ['Hammer', 'Builders', String(m.builders)],
      ] as const
    )
      .map(
        ([ic, label, value]) =>
          `<div class="profile-stat">${icon(ic, 18)}<b>${value}</b><small>${label}</small></div>`,
      )
      .join('')}</div>${this.achievementList(view)}</div>`;
  }
  private achievementList(view = achievementView(this.model)) {
    const cards = view.rows.map(({ def, claimed, next, value, ready, shown, percent, state }) => {
      const stars = def.tiers
        .map((_, i) => `<i class="${i < claimed ? 'won' : ''}">★</i>`)
        .join('');
      const receipt = this.achievementReceipt?.id === def.id ? this.achievementReceipt : undefined;
      const label = next
        ? `Claim ${def.title} tier ${claimed + 1}: ${n(next.gems)} gems and ${n(next.xp)} XP`
        : '';
      return `<article class="quest achievement" data-achievement="${def.id}" data-achievement-state="${state}"><div class="quest-icon">${icon(ACHIEVEMENT_ICONS[def.action] ?? 'Star', 28)}</div><div class="achievement-copy"><h3 tabindex="-1">${html(def.title)}</h3><div class="achievement-tier"><span class="achievement-stars" aria-label="${claimed} of ${def.tiers.length} tiers claimed">${stars}</span><small>${next ? `Tier ${claimed + 1} of ${def.tiers.length}` : `${claimed} of ${def.tiers.length} tiers claimed`}</small></div><p>${html(next ? next.info : (def.completed ?? 'All tiers claimed'))}</p>${next ? `<div class="quest-progress" role="progressbar" aria-label="${html(def.title)} tier ${claimed + 1}" aria-valuemin="0" aria-valuemax="${next.count}" aria-valuenow="${shown}"><i style="width:${pct(percent)}"></i></div><small class="quest-count">${n(shown)} / ${n(next.count)}${value > next.count ? ` · ${n(value)} recorded` : ''}</small><small class="achievement-prize">${gem} ${n(next.gems)} gems · +${n(next.xp)} XP</small>` : '<p class="achievement-complete">All rewards claimed</p>'}${receipt ? `<p class="achievement-receipt" role="status">Tier ${receipt.tier} claimed · +${n(receipt.gems)} gems · +${n(receipt.xp)} XP</p>` : ''}</div>${next ? button(`claim:${def.id},${claimed}`, ready ? `${gem} ${n(next.gems)}<span>Claim</span>` : `${gem} ${n(next.gems)}<span>In progress</span>`, `game-btn ${ready ? 'green' : 'stone'} quest-claim`, `${ready ? '' : 'disabled'} aria-label="${html(label)}" aria-description="${ready ? 'Ready to claim' : `${n(Math.max(0, next.count - value))} remaining`}"`) : `<b class="claimed-check" aria-label="All tiers claimed">${icon('ShieldCheck', 23)}</b>`}</article>`;
    });
    return `<section class="achievement-section"><h2 class="achievement-heading" tabindex="-1">Achievements <small>${n(view.ready)} ready</small></h2><p class="achievement-summary">${n(view.claimed)} of ${n(view.total)} reward tiers claimed · ${n(view.complete)} of ${n(view.available)} achievements completed</p><div class="quest-list">${cards.join('')}</div><p class="achievement-note">${n(view.unavailable)} more achievements require online features not available in this village: clans, wars, Clan Games, Season Challenges, ranked leagues, defenses or an account.</p></section>`;
  }
  private help() {
    const m = this.model;
    const description = (rows: readonly (readonly [string,string])[]) => `<dl class="guide-controls-list">${rows.map(([label,detail]) => `<div><dt>${html(label)}</dt><dd>${html(detail)}</dd></div>`).join('')}</dl>`;
    const heading = (key: string, label: string) => `<h2 id="help-${key}" tabindex="-1">${html(label)}</h2>`;
    return `<div class="modal-body help-body"><section class="guide-hero"><img src="${asset('swordsman')}" alt=""><div><span class="guide-kicker">YOUR VILLAGE · TOWN HALL ${m.townhallLevel}</span><h2>Village field guide</h2><p>From the first building to your next raid. Choose a topic for controls, battle rules and saving progress.</p></div></section><nav class="guide-nav" aria-label="Guide topics">${GUIDE_TOPICS.map(topic => button(`help-jump:${topic.key}`,html(topic.label),'game-btn stone',`aria-controls="help-${topic.key}"`)).join('')}</nav><section class="guide-section">${heading('village','1 · Develop your village')}<div class="guide-village-list">${GUIDE_VILLAGE.map(({title,detail}) => `<article><h3>${html(title)}</h3><p>${html(detail)}</p></article>`).join('')}</div></section><section class="guide-section">${heading('battle','2 · Choose a battle mode')}<p class="guide-section-intro">Open the Campaign map or Attack to find these four different ways to play.</p><div class="guide-modes">${guideBattleModes(m).map(mode => `<article data-guide-mode="${mode.key}"><div class="guide-mode-heading"><h3>${html(mode.title)}</h3><span>${html(mode.badge)}</span></div><p>${html(mode.detail)}</p><small>${html(mode.state)}</small></article>`).join('')}</div><p class="guide-tip">Tip: inspect troop and defense details for targets, ranges and abilities. Air troops cross walls; use air-targeting defenses and test your layout in Practice.</p></section><section class="guide-section">${heading('controls','3 · Controls')}<h3>Touch and mouse</h3>${description(GUIDE_TOUCH)}<h3>Keyboard shortcuts</h3>${description(GUIDE_KEYS)}</section><section class="guide-section">${heading('progress','4 · Save and review')}<article class="guide-progress"><h3>Battle Log</h3><p>Review recent attacks, loot and trophies. Watch available recordings without changing your village, and export or open replay files.</p><h3>Settings and backups</h3><p>Adjust audio, motion and display options. Progress saves in this browser. Export a backup to keep your village or move it to another device; importing replaces the current village only after review.</p><h3>Offline play</h3><p>Settings reports offline readiness. Art for a village you have not visited may need a connection.</p></article></section></div><footer class="modal-footer guide-footer">${button('tutorial',`${icon('ArrowLeft',18)} Return to village`,'game-btn green start-btn')}</footer>`;
  }
  private nextGoblinScout() {
    return nextResultScout(this.model);
  }
  private result() {
    const v = battleResultView(this.model);
    if (!v) return '';
    const r = v.result;
    const name = (kind: 'gold' | 'elixir' | 'dark') => GEM_TEXTS[kind];
    const loot = v.loot.length
      ? `<section class="result-reward-section" aria-label="Raid loot"><h2>Raid loot received</h2><div class="result-loot">${v.loot.map(row=>`<div data-result-loot="${row.kind}">${resource(row.kind)}<b data-count="${row.received}">${n(row.received)}</b><small>${name(row.kind)} received</small></div>`).join('')}</div>${v.lost ? `<p class="loot-overflow-note">Storages full: ${v.loot.filter(r=>r.lost).map(row=>`${n(row.lost)} ${row.kind === 'dark' ? 'Dark Elixir' : row.kind}`).join(', ')} could not be stored.</p>` : ''}</section>`
      : v.ladder
        ? `<section class="result-reward-section"><h2>Trophy result</h2><p class="ladder-result">${icon('Trophy', 20)} <b>${r.trophies > 0 ? '+' : ''}${r.trophies}</b> trophies · now ${n(v.ladder.after)} · ${html(v.ladder.afterLeague)}</p><p data-result-trophy-balance>${n(v.ladder.before)} → ${n(v.ladder.after)} trophies${v.ladder.beforeLeague === v.ladder.afterLeague ? '' : ` · ${html(v.ladder.beforeLeague)} → ${html(v.ladder.afterLeague)}`}</p><p>No raid loot. Any Star Bonus is listed separately.</p></section>`
        : `<p class="practice-result-note">Your village, troops and spells are unchanged. No raid loot or trophies are awarded.</p>`;
    const campaign = v.campaign ? `<section class="result-reward-section result-campaign-record"><h2>Campaign record</h2><p data-result-best>Best stars: ${v.campaign.bestBefore} → ${v.campaign.bestAfter} of 3</p><p class="result-remaining" aria-label="Loot remaining at target">${campaignResourceKeys(v.campaign.remaining).map(k=>`<span>${resource(k)} <b data-result-remaining="${k}">${n(campaignAmount(v.campaign!.remaining,k))}</b> ${name(k)}</span>`).join('')}</p><p>${campaignResourceKeys(v.campaign.remaining).some(k=>campaignAmount(v.campaign!.remaining,k)>0) ? 'Remaining loot stays available for another raid.' : 'No loot remains. The village stays attackable.'} Campaign attacks do not change trophies.</p></section>` : '';
    const bonus = v.bonus ? `<section class="result-reward-section result-bonus" aria-label="Star Bonus receipt"><h2>${icon('Star',17)} Star Bonus${v.bonus.payout ? ' collected' : ''}</h2><p data-result-bonus-stars>${v.bonus.before} + ${v.bonus.earned} stars${v.bonus.payout ? ` − ${v.bonus.required} used` : ''} = <b>${v.bonus.after} banked</b></p>${v.bonus.payout ? `<p>Resources sent to ${v.bonus.payout.destination === 'treasury' ? 'the Treasury' : 'village storages'}; ore credited separately.</p><table class="result-bonus-table"><thead><tr><th scope="col">Reward</th><th scope="col">Received</th><th scope="col">Lost</th></tr></thead><tbody>${v.bonus.rows.map(row=>`<tr data-result-bonus="${row.kind}"><th scope="row">${row.kind === 'gold' || row.kind === 'elixir' || row.kind === 'dark' ? resource(row.kind) : gearImage(row.kind)} ${html(row.name)}</th><td data-result-bonus-received>${n(row.received)}</td><td data-result-bonus-lost>${n(row.lost)}</td></tr>`).join('')}</tbody></table>` : ''}<p>${v.bonus.cooldownAtEnd ? `Cooldown at settlement: ${time(v.bonus.cooldownAtEnd)}.` : v.bonus.after >= v.bonus.required ? 'Ready to collect at home.' : `${Math.max(0,v.bonus.required-v.bonus.after)} more stars for the next bonus.`}</p></section>` : '';
    const u = v.usage;
    const usage = `<section class="result-reward-section result-army-use"><h2>Army used</h2><p data-result-usage>${n(u.troops)} ${u.troops === 1 ? 'troop' : 'troops'} · ${n(u.siege)} ${u.siege === 1 ? 'siege machine' : 'siege machines'} · ${n(u.spellCount)} ${u.spellCount === 1 ? 'spell' : 'spells'}</p>${u.troops || u.siege || u.spellCount ? this.composition(u.army, u.spells) : ''}${u.heroes.length ? `<ul class="result-hero-use">${u.heroes.map(h=>`<li>${html(HERO_SOURCE[h.kind])} · Level ${h.level} · ${h.abilityUsed ? 'Ability used' : 'Ability unused'}</li>`).join('')}</ul>` : ''}<p>Net troops and siege machines after recalls, plus spells cast. ${html(u.note)}</p></section>`;
    const actions = [
      ...(v.replay.id === null ? [] : [button(`replay:${v.replay.id}`, `${icon('Play',18)} Watch replay`, 'game-btn stone', 'aria-description="Watch this recorded attack without spending your army"')]),
      button('raid-again', `${icon('RotateCcw',18)} ${v.repeatLabel}`, 'game-btn blue', `aria-description="${html(v.rematchNote)}"`),
      ...(v.guided ? [button('raid-again-guided', `${icon('Info',18)} Guided attack`, 'game-btn stone','aria-description="Repeat the supplied-army lesson with deployment guidance"')] : []),
      ...(v.next === undefined ? [] : [button('campaign-next', `${icon('Map',18)} Scout ${html(NATIVE_CAMPAIGN[v.next].name)}`, 'game-btn blue', 'aria-description="Review the next accessible village before attacking"')]),
      button('home', `${icon('House',22)} Return to village`, 'game-btn green', 'aria-description="Return home with the settled result"'),
    ];
    return `<div class="modal-backdrop result-backdrop"><section class="result-modal" role="dialog" aria-modal="true" aria-labelledby="result-title" data-result-mode="${v.mode}" data-result-record="${v.recordId ?? ''}"><div class="result-summary" id="result-details" role="region" aria-label="Battle result details" tabindex="0"><header class="result-heading"><div class="result-rays"></div><span class="result-eyebrow">BATTLE COMPLETE · ${html(v.modeLabel)}</span><h1 id="result-title" tabindex="-1">${v.title}</h1><div class="result-stars" role="img" aria-label="${starCountLabel(r.stars)}">${[0,1,2].map(i=>`<span class="${i < r.stars ? 'earned' : ''}">★</span>`).join('')}</div><p class="result-opponent"><b>${r.destruction}% destruction</b><span> · </span>${html(v.name)}</p><p class="result-time">Elapsed ${clock(v.duration)}</p></header><div class="result-settlement">${loot}${campaign}${v.xp ? `<p class="result-xp" data-result-xp>${icon('Zap',15)} +${n(v.xp)} XP · Town Hall destroyed</p>` : ''}${bonus}${usage}${v.guided && r.stars===3 ? `<p class="practice-result-note">${html(PRACTICE_TEXTS.repeatQuestion)}</p>` : ''}<p class="result-note">${html(v.rematchNote)}${v.loot.length ? ' Loot does not replenish.' : ''}</p>${v.replay.reason ? `<p class="result-replay-unavailable" data-result-replay-reason>${icon('Info',15)} <span>${html(v.replay.reason)}</span></p>` : ''}</div></div><footer class="result-actions" style="--result-action-count:${actions.length}">${actions.join('')}</footer></section></div>`;
  }
  /** Runs this result screen's loot numbers up once; exact values survive later renders. */
  private countUp() {
    for (const el of Array.from(this.modalEl.querySelectorAll<HTMLElement>('.result-modal [data-count]'))) {
      const target = Number(el.dataset.count);
      if (!Number.isFinite(target) || this.model.reducedMotion) {
        el.textContent = n(target || 0);
        continue;
      }
      el.textContent = '0';
      const started = performance.now();
      const step = () => {
        if (!el.isConnected) return;
        const t = Math.min(1, (performance.now() - started) / 780);
        el.textContent = n(target * (1 - Math.pow(1 - t, 3)));
        if (t < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
  }
  /** Looks up every element updateLive() patches, once per rebuilt region. */
  private collectLiveRefs(): LiveRefs {
    const all = <T extends HTMLElement = HTMLElement>(selector: string) =>
      Array.from(this.root.querySelectorAll<T>(selector));
    const one = <T extends HTMLElement = HTMLElement>(selector: string) =>
      this.root.querySelector<T>(selector);
    const loot = new Map<string, HTMLElement>(),
      lootBars = new Map<string, HTMLElement>();
    for (const el of all('[data-loot]')) loot.set(el.dataset.loot!, el);
    for (const el of all('[data-lootbar]')) lootBars.set(el.dataset.lootbar!, el);
    const tray = this.hudEl.querySelector('.deploy-tray .army-tray');
    const liveTop = this.hudEl.querySelector<HTMLElement>('.battle-live-top');
    let liveBattle: LiveBattleRefs | null = null;
    if (liveTop) {
      const lootRows = new Map<string, LiveLootRowRef>();
      for (const kind of ['gold', 'elixir', 'dark'] as const) {
        const el = liveTop.querySelector<HTMLElement>(`.loot-row.${kind}`);
        if (el)
          lootRows.set(kind, {
            el,
            remaining: el.querySelector<HTMLElement>('[data-loot]'),
            keep: el.querySelector<HTMLElement>('[data-live-loot-keep]'),
          });
      }
      liveBattle = {
        clockNote: liveTop.querySelector<HTMLElement>('[data-live-clock-note]'),
        ladder: liveTop.querySelector<HTMLElement>('[data-live-ladder]'),
        overflow: liveTop.querySelector<HTMLElement>('[data-live-overflow]'),
        lootRows,
      };
    }
    const inBattle = !!this.model.battle;
    const toHeroRef = (el: HTMLElement, withKind: boolean): HeroCardRef => {
      const healthEl = el.querySelector<HTMLElement>('.hero-health');
      return {
        el,
        kind: withKind
          ? (el.dataset.action!.slice('hero-select:'.length) as HeroKind)
          : undefined,
        badge: el.querySelector<HTMLElement>('.troop-key'),
        nameEl: el.querySelector<HTMLElement>('.troop-name'),
        levelEl: el.querySelector<HTMLElement>('.troop-level'),
        healthEl,
        fillEl: healthEl?.querySelector<HTMLElement>('i') ?? null,
      };
    };
    const legacyCardEl = inBattle ? one('.hero-card') : null;
    return {
      buildingListRows:
        this.panel === 'buildings'
          ? all<HTMLButtonElement>('[data-building-list-id]').map((button) => ({
              button,
              status: button.querySelector<HTMLElement>('[data-building-list-status]')!,
            }))
          : [],
      heroTimers: inBattle ? [] : all('[data-hero-timer]'),
      helperTimers: inBattle ? [] : all('[data-helper-timer]'),
      helperJobTimes: inBattle ? [] : all('[data-helper-job]'),
      heroGems: inBattle ? [] : all('[data-hero-gems]'),
      petTimers: inBattle ? [] : all('[data-pet-timer]'),
      petGems: inBattle ? [] : all('[data-pet-gems]'),
      nativeHeroCards: inBattle
        ? all('.deploy-tray .hero-card[data-action^="hero-select:"]').map((el) =>
            toHeroRef(el, true),
          )
        : [],
      legacyHeroCard: legacyCardEl ? toHeroRef(legacyCardEl, false) : null,
      trayButtons: tray
        ? Array.from(
            tray.querySelectorAll<HTMLButtonElement>(
              '[data-action^="troop:"],[data-action^="spell:"],[data-action="siege-end"]',
            ),
            (el) => ({
              el,
              levelEl: el.querySelector<HTMLElement>('.troop-level'),
              countEl: el.querySelector<HTMLElement>('.troop-count'),
              nameEl: el.querySelector<HTMLElement>('.troop-name'),
              healthBar: el.querySelector<HTMLElement>('.hero-health'),
              healthFill: el.querySelector<HTMLElement>('.hero-health i'),
            }),
          )
        : [],
      deployLabel: inBattle ? this.hudEl.querySelector<HTMLElement>('.deploy-label') : null,
      liveBattle,
      resources: all('[data-resource]'),
      collectButton: inBattle ? null : one('.collect-btn'),
      storageMeters: inBattle
        ? []
        : all('[data-storage-meter]').map((bar) => ({
            kind: bar.dataset.storageMeter as GemResource,
            bar,
            fill: bar.querySelector<HTMLElement>('.resource-fill')!,
            topline: bar.querySelector<HTMLElement>('.resource-topline')!,
          })),
      obstacleTimes: inBattle ? [] : all('[data-obstacle-time]'),
      upgrades: inBattle ? [] : all('[data-upgrade]'),
      finishes: inBattle ? [] : all('[data-finish]'),
      research: inBattle ? null : one('[data-research]'),
      researchCost: inBattle ? null : one('[data-research-cost]'),
      boostTimers: inBattle ? [] : all('[data-boost-end]'),
      armyCounts: inBattle ? [] : all('[data-army-count]'),
      armyCapacityButtons: inBattle ? [] : all('[data-army-capacity]'),
      siegeReserve: inBattle ? null : one('[data-siege-reserve]'),
      contextJob: inBattle ? null : one<HTMLProgressElement>('[data-context-job]'),
      contextCollect: inBattle ? null : one<HTMLButtonElement>('[data-context-collect]'),
      queue: inBattle ? null : one('[data-queue]'),
      battleTimer: inBattle ? one('#battle-timer') : null,
      battlePhase: inBattle ? one('.battle-clock > span') : null,
      battlePrepFill: inBattle ? one('#battle-prep-fill') : null,
      destructionValue: inBattle ? one('#destruction-value') : null,
      destructionFill: inBattle ? one('#destruction-fill') : null,
      battleStars: inBattle ? one('#battle-stars') : null,
      loot,
      lootBars,
    };
  }
  private updateLive() {
    const m = this.model;
    this.audio.musicScene(musicScene(m.battle));
    let refs = (this.liveRefs ??= this.collectLiveRefs());
    if (this.panel === 'progression' && this.updateProgressionOverview())
      refs = this.liveRefs = this.collectLiveRefs();
    if (this.panel === 'builders' && this.updateBuilderMenu())
      refs = this.liveRefs = this.collectLiveRefs();
    if (this.panel === 'info') {
      const b = m.state.buildings.find((v) => v.id === m.selected);
      const content = this.modalEl.querySelector<HTMLElement>('.info-action-content');
      if (b && content && !b.upgradeEnd) {
        const markup = this.buildingDetailsAction(b);
        if (markup !== this.infoActionMarkup) {
          const focused = content.contains(document.activeElement);
          const mark = focused ? focusMark(document.activeElement) : null;
          content.innerHTML = markup;
          this.infoActionMarkup = markup;
          restoreFocusMark(mark);
          if (focused && !content.contains(document.activeElement))
            this.modalEl
              .querySelector<HTMLElement>('[data-action="close"]')
              ?.focus({ preventScroll: true });
          refs = this.liveRefs = this.collectLiveRefs();
        }
      } else if (b?.upgradeEnd && content) {
        const short = m.state.gems < m.finishCost(b);
        const progress = content.querySelector<HTMLProgressElement>('[data-info-job]');
        if (progress && progress.value !== this.contextJobProgress(b))
          progress.value = this.contextJobProgress(b);
        setText(
          content.querySelector('[data-info-finish-note]'),
          short ? `Need ${n(m.finishCost(b) - m.state.gems)} more gems` : 'Finish this job now',
        );
      }
    }
    if (this.panel === 'buildings' && refs.buildingListRows.length) {
      const byId = new Map(m.state.buildings.map((b) => [b.id, b]));
      const read = buildingStatusReader(m);
      for (const { button, status } of refs.buildingListRows) {
        const b = byId.get(Number(button.dataset.buildingListId));
        if (!b) continue;
        const view = read(b);
        setText(status, view.label);
        if (button.dataset.buildingListState !== view.state)
          button.dataset.buildingListState = view.state;
        const label = `Locate ${BUILDINGS[b.kind].name}, level ${b.level}, ${buildingListTile(b)}, ${view.label}`;
        if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label);
        if (button.getAttribute('aria-description') !== view.detail)
          button.setAttribute('aria-description', view.detail);
      }
    }

    if (m.wallMove) {
      const toolbar = this.contextEl.querySelector<HTMLElement>('.wall-move-toolbar');
      if (toolbar) {
        const issue = m.wallPlacementIssue;
        const status = toolbar.querySelector<HTMLElement>('.wall-move-status');
        status?.classList.toggle('blocked', !!issue);
        setText(status, issue ?? 'Clear ground · Ready to place');
        setText(toolbar.querySelector('[data-wall-turn]'), `${m.wallMove.turns * 90}° rotation`);
        setText(
          toolbar.querySelector('[data-wall-instruction]'),
          this.scene.keyCursor
            ? 'Arrows move · R rotates · Enter places'
            : 'Tap ground or drag the row, then Place',
        );
        const place = toolbar.querySelector<HTMLButtonElement>('[data-action="wall-place"]');
        if (place) {
          place.disabled = !!issue;
          if (issue) place.setAttribute('aria-description', issue);
          else place.removeAttribute('aria-description');
        }
      }
    } else if (m.editing) {
      const status = this.hudEl.querySelector<HTMLElement>('[data-editor-status]');
      if (status) {
        const preview = m.editDragPreview;
        const issue = preview?.issue;
        const message = !m.holdingBuildingForEdit
          ? 'Drag buildings or select one to move'
          : !preview
            ? 'Hold and drag to a clear tile'
            : issue === 'hud'
              ? 'Over a control · Release to return'
              : issue === 'edge'
                ? 'Outside build area · Release to return'
                : issue
                  ? 'Blocked ground · Release to return'
                  : 'Clear tile · Release to move';
        status.dataset.editState = issue ? 'blocked' : preview ? 'clear' : 'idle';
        setText(status, message);
      }
    } else if (m.wallAxis && m.selectedWalls.length > 1) {
      const wallet = this.hudEl.querySelector<HTMLElement>('[data-editor-status]');
      const text = this.wallWallet();
      if (wallet && wallet.textContent !== text) {
        setText(wallet, text);
        this.anchorCard = null;
      }
    }
    if (m.placement || m.decorationPlacement || m.movingObstacle !== null) {
      this.patchPlacementStatus();
      if (this.canvasPlacementBoxes === null)
        this.positionCanvasPlaceActions(this.scene.ghostScreenPoint());
      if (!this.canvasPlaceEl.hidden) {
        const confirm = this.canvasPlaceEl.querySelector<HTMLButtonElement>('.confirm');
        if (confirm)
          confirm.disabled = !this.scene.ghostScreenPoint()?.valid || !!this.placementBlocker();
      }
    }
    if (m.battle) {
      if (!m.battle.started) this.patchBattleScout();
      this.patchLiveBattle(refs.liveBattle);
    }
    if (this.panel === 'surrender') this.patchSurrender();
    // Legacy King and per-hero upgrade timers in the roster panel.
    for (const el of refs.heroTimers) {
      const kind = el.dataset.heroTimer;
      const end =
        kind && (HERO_KINDS as string[]).includes(kind)
          ? m.heroProgress(kind as HeroKind)?.upgradeEnd
          : m.state.king?.upgradeEnd;
      if (end) setText(el, time((end - m.clock) / 1000));
    }
    for (const el of refs.heroGems) {
      const kind = el.dataset.heroGems;
      const end =
        kind && (HERO_KINDS as string[]).includes(kind)
          ? m.heroProgress(kind as HeroKind)?.upgradeEnd
          : m.state.king?.upgradeEnd;
      if (end) setText(el, String(m.finishCost({ upgradeEnd: end } as Building)));
    }
    // Helper Hut: a working helper's hour, a resting one's rest, and each job's time left.
    for (const el of refs.helperTimers) {
      const kind = el.dataset.helperTimer as HelperKind;
      const h = m.helper(kind);
      const end = h && (helperWorking(kind, h) ? helperWorkEnd(kind, h) : h.readyAt);
      if (end) setText(el, time((end - m.clock) / 1000));
    }
    if (refs.helperJobTimes.length) {
      const ends = new Map<string, number>(
        HELPER_KINDS.flatMap((kind) =>
          m.helperJobs(kind).map((j) => [`${kind}.${helperJobId(j.target)}`, j.end] as const),
        ),
      );
      for (const el of refs.helperJobTimes) {
        const end = ends.get(el.dataset.helperJob!);
        if (end) setText(el, time((end - m.clock) / 1000));
      }
    }
    const petResearch = m.state.pets?.research;
    if (petResearch) {
      for (const el of refs.petTimers) setText(el, time((petResearch.end - m.clock) / 1000));
      for (const el of refs.petGems)
        setText(el, String(m.finishCost({ upgradeEnd: petResearch.end } as Building)));
    }
    // Native battle cards: refresh state transitions, otherwise just the health bars.
    if (m.battle?.nativeHeroes?.length) {
      const hotkey = battleHeroHotkey(m);
      for (let i = 0; i < refs.nativeHeroCards.length; i++) {
        const ref = refs.nativeHeroCards[i];
        if (!ref.el.isConnected) continue;
        const kind = ref.kind!;
        const view = battleHeroView(m, kind);
        if (view) this.patchBattleHeroCard(ref, view, hotkey === kind);
      }
    }
    const heroCard = refs.legacyHeroCard;
    if (heroCard?.el.isConnected && m.battle?.hero && !m.battle.nativeHeroes?.length) {
      const view = battleLegacyHeroView(m);
      if (view) this.patchBattleHeroCard(heroCard, view, view.enabled);
    }
    // Deploy tray counts: patched live so each deploy doesn't rebuild the whole
    // HUD. Mirrors troopCard/spellCard state (count, empty, disabled, selected).
    if (m.battle && !m.replay && refs.trayButtons.length) {
      const b = m.battle;
      const tray = refs.deployLabel?.closest('.deploy-tray')?.querySelector('.army-tray');
      let added = false;
      if (tray)
        for (const kind of SPLIT_HOG_KINDS) {
          if (
            b.recalledSplits?.[kind] === undefined ||
            tray.querySelector(`[data-action="troop:${kind}"]`)
          )
            continue;
          const card = this.troopCard(kind, m.troopRemaining(kind), `troop:${kind}`),
            divider = tray.querySelector('.tray-divider');
          if (divider) divider.insertAdjacentHTML('beforebegin', card);
          else tray.insertAdjacentHTML('beforeend', card);
          added = true;
        }
      if (added) refs = this.liveRefs = this.collectLiveRefs();
      let siegeCardsChanged = false;
      const siege = m.deployedSiege;
      for (const ref of refs.trayButtons) {
        const el = ref.el;
        const action = el.dataset.action!;
        if (action === 'siege-end') {
          if (!siege || siege.kind !== el.dataset.siegeKind) {
            if (this.pressedActions.size) {
              this.renderPending = true;
              continue;
            }
            const kind = el.dataset.siegeKind as TroopKind;
            el.outerHTML = this.troopCard(kind, m.troopRemaining(kind), `troop:${kind}`);
            siegeCardsChanged = true;
          } else {
            const width = pct((siege.hp / siege.maxHp) * 100);
            if (ref.healthFill && ref.healthFill.style.width !== width)
              ref.healthFill.style.width = width;
            const now = String(Math.max(0, Math.min(100, Math.round((siege.hp / siege.maxHp) * 100))));
            if (ref.healthBar && ref.healthBar.getAttribute('aria-valuenow') !== now)
              ref.healthBar.setAttribute('aria-valuenow', now);
            const issue = m.guideAbilityIssue({ troop: siege.kind as TroopKind });
            const label = issue
              ? 'Follow guide'
              : this.siegeHasCargo(siege.id)
                ? 'Release cargo'
                : 'End siege';
            if (!this.pressedActions.size) {
              if (el.disabled !== !!issue) el.disabled = !!issue;
              setText(ref.nameEl, label);
              const nextState = issue
                ? 'guide-locked'
                : this.siegeHasCargo(siege.id)
                  ? 'cargo-ready'
                  : 'siege-active';
              if (el.dataset.cardState !== nextState) el.dataset.cardState = nextState;
              const name = TROOPS[siege.kind].name;
              const reason =
                issue ??
                (this.siegeHasCargo(siege.id)
                  ? `Destroy ${name} now and deploy its cargo.`
                  : `Destroy ${name} now. Already released troops and shots remain active.`);
              if (el.getAttribute('title') !== reason) el.setAttribute('title', reason);
              if (el.getAttribute('aria-description') !== reason)
                el.setAttribute('aria-description', reason);
            }
          }
          continue;
        }
        const troop = action.startsWith('troop:')
          ? (action.slice('troop:'.length) as DeployTroopKind)
          : null;
        if (troop && siege?.kind === troop) {
          if (this.pressedActions.size) {
            this.renderPending = true;
            continue;
          }
          el.outerHTML = this.siegeReleaseCard(siege);
          siegeCardsChanged = true;
          continue;
        }
        const spell = troop ? null : (action.slice('spell:'.length) as SpellKind);
        const view = troop ? battleTroopView(m, troop) : battleSpellView(m, spell!);
        const count = view.count,
          siegeBlocked = !!troop && this.siegeUnavailable(troop),
          unavailable = !view.canSelect,
          selected = view.selected;
        if (
          ref.lastCount === count &&
          ref.lastLevel === view.level &&
          ref.lastSiegeBlocked === siegeBlocked &&
          ref.lastSelected === selected &&
          ref.lastCanSelect === view.canSelect
        )
          continue;
        ref.lastCount = count;
        ref.lastLevel = view.level;
        ref.lastSiegeBlocked = siegeBlocked;
        ref.lastSelected = selected;
        ref.lastCanSelect = view.canSelect;
        const name = troop ? TROOPS[troop].name : SPELLS[spell!].name;
        setText(ref.levelEl, `★ ${view.level}`);
        const description = `Level ${view.level} · ${view.reason}`;
        if (el.getAttribute('aria-description') !== description)
          el.setAttribute('aria-description', description);
        setText(ref.countEl, `x${count}`);
        const state = deploymentCardState(count, siegeBlocked, selected);
        if (el.dataset.cardState !== state) el.dataset.cardState = state;
        if (el.getAttribute('aria-pressed') !== String(selected))
          el.setAttribute('aria-pressed', String(selected));
        if (el.classList.contains('empty') !== unavailable) el.classList.toggle('empty');
        if (el.classList.contains('selected') !== selected) el.classList.toggle('selected');
        if (el.disabled !== unavailable) el.disabled = unavailable;
        const label = troop
          ? this.troopCardLabel(troop, count, siegeBlocked)
          : `${name}, ${count} available`;
        if (el.getAttribute('aria-label') !== label) el.setAttribute('aria-label', label);
      }
      if (siegeCardsChanged) refs = this.liveRefs = this.collectLiveRefs();
    }
    if (m.battle && !m.replay) setText(refs.deployLabel, this.deployHint());
    for (const el of refs.resources) {
      const amount = m.state[el.dataset.resource as 'gold' | 'elixir' | 'dark' | 'gems'];
      setText(el, n(amount));
      if (el.classList.contains('resource-amount')) {
        const size = this.walletAmountClass(amount);
        if (el.dataset.walletSize !== size) el.dataset.walletSize = size;
      }
    }
    if (refs.collectButton) {
      const view = this.collectPresentation();
      if (refs.collectButton.dataset.collectState !== view.state) refs.collectButton.dataset.collectState = view.state;
      if (refs.collectButton.getAttribute('aria-description') !== view.description) refs.collectButton.setAttribute('aria-description', view.description);
      if (refs.collectButton.title !== view.description) refs.collectButton.title = view.description;
    }
    for (const { kind, bar, fill, topline } of refs.storageMeters) {
      const amount = m.state[kind],
        capacity = m.resourceCap(kind);
      const view = capacityPresentation(amount, capacity);
      const next = fillScale(view.percent);
      if (fill.style.transform !== next) fill.style.transform = next;
      if (bar.dataset.state !== view.state) bar.dataset.state = view.state;
      const full = capacity > 0 && amount >= capacity;
      if (bar.classList.contains('full') !== full) bar.classList.toggle('full', full);
      setText(topline, `${GEM_TEXTS[kind]} · ${capacity ? `Max: ${n(capacity)}` : 'No storage'}`);
      if (capacity > 0) {
        if (fill.hasAttribute('aria-hidden')) fill.removeAttribute('aria-hidden');
        for (const [key, value] of Object.entries({
          role: 'progressbar',
          'aria-label': `${GEM_TEXTS[kind]} storage`,
          'aria-valuemin': '0',
          'aria-valuemax': String(capacity),
          'aria-valuenow': String(view.meterValue),
          'aria-valuetext': this.storageDescription(kind, amount, capacity),
        }))
          if (fill.getAttribute(key) !== value) fill.setAttribute(key, value);
      } else {
        for (const key of [
          'role',
          'aria-label',
          'aria-valuemin',
          'aria-valuemax',
          'aria-valuenow',
          'aria-valuetext',
        ])
          if (fill.hasAttribute(key)) fill.removeAttribute(key);
        if (fill.getAttribute('aria-hidden') !== 'true') fill.setAttribute('aria-hidden', 'true');
      }
    }
    // Army tile counts, patched while a held Add or Remove defers the drawer's redraw.
    for (const el of refs.armyCounts) {
      const [type, kind] = el.dataset.armyCount!.split(':');
      const ready =
        type === 'troop'
          ? (m.state.army[kind as TroopKind] ?? 0)
          : (m.state.spells[kind as SpellKind] ?? 0);
      setText(el, String(ready));
      const tile = el.closest<HTMLElement>('.army-tile');
      if (tile && tile.dataset.armyPrepared !== String(ready > 0))
        tile.dataset.armyPrepared = String(ready > 0);
      if (tile?.dataset.armyState === 'ready' || tile?.dataset.armyState === 'prepared') {
        const state = ready ? 'prepared' : 'ready';
        if (tile.dataset.armyState !== state) tile.dataset.armyState = state;
      }
    }
    // The header must keep up with held Add/Remove without replacing the held button.
    for (const el of refs.armyCapacityButtons) {
      const kind = el.dataset.armyCapacity as 'troops' | 'spells';
      const { amount, limit, meter, description, label } = this.armyCapacityView(kind);
      const count = el.querySelector('b');
      if (count) setText(count, `${amount}/${limit}`);
      if (el.dataset.capacityState !== meter.state) el.dataset.capacityState = meter.state;
      if (el.style.getPropertyValue('--capacity-used') !== pct(meter.percent))
        el.style.setProperty('--capacity-used', pct(meter.percent));
      for (const [key, value] of [
        ['aria-label', label],
        ['aria-description', description],
        ['title', description],
      ])
        if (el.getAttribute(key) !== value) el.setAttribute(key, value);
    }
    if (refs.siegeReserve)
      setText(refs.siegeReserve, `Siege reserve ${m.siegeCount}/${m.siegeCapacity}`);
    for (const el of refs.boostTimers)
      setText(el, time(Math.max(0, Number(el.dataset.boostEnd) - m.clock) / 1000));
    if (this.panel === 'achievements') this.patchStarBonus();
    if (this.panel === 'campaign-scout') this.patchScout();
    if (this.panel === 'practice-cargo' && !this.patchPracticeCargo() && !this.pressedActions.size)
      this.render();
    if (this.panel === 'starter') this.patchStarter();
    if (refs.obstacleTimes.length) {
      const byId = new Map(m.obstacles.map((o) => [o.id, o]));
      for (const el of refs.obstacleTimes) {
        const o = byId.get(Number(el.dataset.obstacleTime));
        if (o?.removeEnd) {
          setText(el, time((o.removeEnd - m.clock) / 1000));
          const finish = el.closest<HTMLButtonElement>('[data-obstacle-finish]');
          if (finish) {
            const { price, short, reason, label } = this.obstacleFinishView(o);
            if (finish.disabled !== short) finish.disabled = short;
            if (finish.dataset.quoteState !== (short ? 'short' : 'ready'))
              finish.dataset.quoteState = short ? 'short' : 'ready';
            finish.classList.toggle('stone', short);
            finish.classList.toggle('green', !short);
            setText(finish.querySelector('[data-obstacle-finish-price]'), String(price));
            setText(finish.querySelector('[data-obstacle-finish-note]'), short ? 'Need gems' : '');
            for (const [key, value] of [
              ['aria-label', label],
              ['aria-description', reason],
              ['title', reason],
            ])
              if (finish.getAttribute(key) !== value) finish.setAttribute(key, value);
          }
          const progress = finish
            ?.closest('.world-object-context')
            ?.querySelector<HTMLProgressElement>('[data-obstacle-progress]');
          if (progress) {
            const value = this.obstacleProgress(o);
            if (progress.value !== value) progress.value = value;
          }
        }
      }
    }
    if (refs.upgrades.length || refs.finishes.length) {
      const byId = new Map(m.state.buildings.map((v) => [v.id, v]));
      for (const el of refs.upgrades) {
        const b = byId.get(Number(el.dataset.upgrade));
        if (b?.upgradeEnd) setText(el, time((b.upgradeEnd - m.clock) / 1000));
      }
      for (const el of refs.finishes) {
        const b = byId.get(Number(el.dataset.finish));
        if (b?.upgradeEnd) {
          const cost = m.finishCost(b);
          setText(el, String(cost));
          const finish = el.closest<HTMLButtonElement>('[data-context-finish]');
          if (finish) {
            const short = m.state.gems < cost,
              state = short ? 'short' : 'ready';
            const reason = short
              ? `Need ${n(cost - m.state.gems)} more gems`
              : 'Finish this job now';
            if (finish.disabled !== short) finish.disabled = short;
            if (finish.dataset.quoteState !== state) finish.dataset.quoteState = state;
            finish.classList.toggle('stone', short);
            finish.classList.toggle('green', !short);
            const label = `Finish ${BUILDINGS[b.kind].name} for ${cost} gems`;
            for (const [key, value] of [
              ['aria-label', label],
              ['aria-description', reason],
              ['title', reason],
            ])
              if (finish.getAttribute(key) !== value) finish.setAttribute(key, value);
            setText(finish.querySelector('[data-finish-note]'), short ? 'Need gems' : '');
          }
        }
      }
    }
    if (refs.contextJob) {
      const b = m.state.buildings.find((v) => v.id === Number(refs.contextJob!.dataset.contextJob));
      if (b?.upgradeEnd) {
        const value = this.contextJobProgress(b);
        if (refs.contextJob.value !== value) refs.contextJob.value = value;
      }
    }
    if (refs.contextCollect) {
      const collect = refs.contextCollect;
      const b = m.state.buildings.find((v) => v.id === Number(collect.dataset.contextCollect));
      if (b) {
        const { state, label, description } = this.contextCollectionView(b);
        if (collect.dataset.collectState !== state) collect.dataset.collectState = state;
        collect.classList.toggle('gold', state === 'ready');
        collect.classList.toggle('stone', state !== 'ready');
        setText(collect.querySelector('[data-context-collect-label]'), label);
        for (const key of ['aria-description', 'title'])
          if (collect.getAttribute(key) !== description) collect.setAttribute(key, description);
      }
    }
    if (this.panel === 'research' && this.modalEl.querySelector('.research-grid'))
      this.updateResearchQuotes();
    if (this.panel === 'merge-details') this.patchMergeFunding();
    if (this.panel === 'merge-confirm') this.patchMergeReview();
    if (this.panel === 'heroes') this.patchHeroHall();
    if (this.panel === 'blacksmith') this.patchBlacksmith();
    if (this.panel === 'pets') this.patchPetHouse();
    if (this.panel === 'journey') this.patchJourney();
    if (this.panel === 'helpers') this.patchHelperHut();
    if (this.panel === 'crafting') this.patchCrafting();
    if (this.panel === 'magic-items') this.patchMagicItems();
    if (this.panel === 'trader') this.patchTrader();
    if (this.panel === 'trader-equipment') this.patchEpicShop();
    if (this.panel === 'treasury') this.patchTreasury();
    if (this.panel === 'treasure') this.patchTreasure();
    if (this.panel === 'shortfall') this.patchShortfall();
    if (m.state.research) {
      setText(refs.research, time((m.state.research.end - m.clock) / 1000));
      const finish = this.researchFinishStatus();
      setText(refs.researchCost, String(finish.cost));
      const action = refs.researchCost?.closest('button');
      if (action) {
        action.disabled = finish.missing > 0;
        action.classList.toggle('stone', finish.missing > 0);
        action.classList.toggle('green', finish.missing === 0);
        action.title = finish.reason;
        action.setAttribute('aria-label', `Finish research for ${n(finish.cost)} gems`);
        action.setAttribute('aria-description', finish.reason);
        setText(this.modalEl.querySelector('[data-research-finish-note]'), finish.reason);
      }
    }
    if (refs.queue) {
      let nextEnd = Infinity;
      for (const q of m.state.queue) if (q.end < nextEnd) nextEnd = q.end;
      for (const q of m.state.spellQueue) if (q.end < nextEnd) nextEnd = q.end;
      if (nextEnd !== Infinity) setText(refs.queue, time((nextEnd - m.clock) / 1000));
    }
    if (m.replay) this.patchReplayUI();
    const b = m.battle;
    if (b) {
      setText(refs.battlePhase, battleClockLabel(b));
      const clockBox = refs.battlePhase?.parentElement;
      clockBox?.classList.toggle('prep', !b.started);
      const urgent =
        !b.finished &&
        timedBattle(b) &&
        (b.started ? BATTLE_SECONDS - b.elapsed <= 30 : b.prep <= 10);
      clockBox?.classList.toggle('urgent', urgent);
      if (!b.finished && !m.replay && timedBattle(b)) {
        const leftSec = Math.ceil(b.started ? BATTLE_SECONDS - b.elapsed : b.prep);
        if (leftSec > 0 && leftSec <= 10 && leftSec !== this.lastCountdownSec) {
          this.lastCountdownSec = leftSec;
          this.audio.playCountdownTick(leftSec <= 3);
        } else if (leftSec > 10) {
          this.lastCountdownSec = -1;
        }
      } else {
        this.lastCountdownSec = -1;
      }
      setText(refs.battleTimer, battleClockValue(b));
      if (refs.battlePrepFill && !b.started && timedBattle(b)) {
        const nextPrep = fillScale((b.prep / PREP_SECONDS) * 100);
        if (refs.battlePrepFill.style.transform !== nextPrep)
          refs.battlePrepFill.style.transform = nextPrep;
      }
      refs.deployLabel?.classList.toggle('spell-armed', Boolean(m.activeSpell));
      setText(refs.destructionValue, `${b.destruction}%`);
      const fill = refs.destructionFill;
      if (fill) {
        const next = fillScale(b.destruction);
        if (fill.style.transform !== next) fill.style.transform = next;
        if (fill.parentElement?.getAttribute('aria-valuenow') !== String(b.destruction))
          fill.parentElement?.setAttribute('aria-valuenow', String(b.destruction));
      }
      const stars = refs.battleStars;
      if (stars && stars.dataset.stars !== String(b.stars)) {
        const prev = Number(stars.dataset.stars ?? '0');
        stars.dataset.stars = String(b.stars);
        stars.setAttribute('aria-label', starCountLabel(b.stars));
        stars.innerHTML = clashStarsMarkup(b.stars, 3, 22);
        if (b.stars > prev) {
          if (!m.reducedMotion) {
            stars.classList.remove('star-pop');
            void stars.offsetWidth;
            stars.classList.add('star-pop');
          }
          if (!b.finished && !m.replay?.seeking) this.showStarCallout(b.stars);
        }
      }
      if (refs.loot.size || refs.lootBars.size)
        for (const k of campaignResourceKeys(b.availableLoot ?? { gold: 0, elixir: 0 })) {
          const available = b.availableLoot?.[k] ?? 0;
          const left = Math.max(0, available - (b.lootTaken?.[k] ?? 0));
          setText(refs.loot.get(k), n(left));
          const bar = refs.lootBars.get(k);
          const next = fillScale((left / Math.max(1, available)) * 100);
          if (bar && bar.style.transform !== next) bar.style.transform = next;
        }
    }
  }
}

/** UI framing is independent of world registration; Cannon crops retain original pixels. */
function hudAsset(...args: Parameters<typeof asset>) {
  if (args[0] === 'archertower') return archerTowerPortrait(args[1] ?? 1);
  if (args[0] === 'cannon') return cannonIconAsset(args[1] ?? 1);
  return buildingPortrait(args[0], args[1] ?? 1) ?? rosterIcon(args[0]) ?? asset(...args);
}
