/**
 * Crown & Clan's tracking plan, owned by Eleanor (product "Crown & Clan", gcNYjyn66w7K2E4eB6uz).
 * Event and property names are Eleanor's; do not rename them here without changing the plan.
 *
 * The HUD reports two things:
 *  - every top-level player action (`beginAction` / `endAction`), with the HUD state before and
 *    after it, which becomes the click events (Act On …, Buy …, Select …);
 *  - its view state on every update (`observe`), whose transitions become the View events.
 */
import type { Battle, Building, GameModel } from '../game/model';
import { BUILDINGS, SPELLS, TROOPS, buildPrice, upgradeCost, upgradeSeconds } from '../game/data';
import type { BuildingKind, SpellKind } from '../game/data';
import { NATIVE_CAMPAIGN } from '../game/native-campaign';
import { HERO_SOURCE, type HeroKind } from '../game/native-hero-data';
import { TREASURE_PACKS } from '../game/gem-costs';
import { STARTER_MAX_POINTS } from '../game/starter-challenges';
import { battleDefenseInspection } from '../game/battle-inspection';
import { campaignStage } from '../game/campaign-catalog';
import { battleModeInfo } from '../ui/battle-scout-view';
import { campaignStageView, campaignView, type CampaignStageView } from '../ui/campaign-view';
import { scoutView } from '../ui/scout-view';
import { battleLogView } from '../ui/battle-log-view';
import { GUIDE_TOPICS } from '../ui/guide-view';
import { incrementUserProperty, setUserProperties, setUserPropertiesOnce, track } from './mixpanel';

/** What the plan needs from the HUD's own view state. */
export interface HudView {
  panel: string | null;
  drawer: 'shop' | 'army' | null;
  shopTab: string;
  scoutedStage: number;
  resultShown: boolean;
  /** The "Getting started" banner on show, if any. */
  coach: { index: number; title: string; total: number } | null;
  /** The control that started the current action. */
  source: HTMLElement | null;
}

interface Snapshot {
  view: HudView;
  battle: Battle | null;
  /** The battle's state when the action began (the Battle object itself changes in place). */
  battleStarted: boolean;
  battleFinished: boolean;
  replay: boolean;
  selected: Building | undefined;
  editing: boolean;
  placement: BuildingKind | null;
  gold: number;
  elixir: number;
  army: Record<string, number>;
  housing: number;
}

type CameraAction = 'Zoom In' | 'Zoom Out' | 'Recenter';
const CAMERA: Record<string, CameraAction> = {
  'zoom-in': 'Zoom In',
  'zoom-out': 'Zoom Out',
  recenter: 'Recenter',
};
const ARMY_ACTIONS: Record<string, string> = {
  'close-drawer': 'Close',
  heroes: 'Heroes',
  progression: 'Progression',
  'army-presets': 'Quick armies',
  retrain: 'Last army',
  research: 'Research',
  practice: 'Practice',
  'clear-army': 'Clear army',
  'train-five': 'Add x5',
  'train-fill': 'Fill',
  'remove-troop': 'Remove 1',
  'remove-all-troop': 'Remove All',
};
const TROOP_CHANGES: Record<string, string> = {
  train: 'Add',
  'train-five': 'Add x5',
  'train-fill': 'Fill',
  'remove-troop': 'Remove 1',
  'remove-all-troop': 'Remove All',
};
const SETTINGS: Record<string, { name: string; category: string }> = {
  sound: { name: 'Sound Effects', category: 'Audio' },
  music: { name: 'Music', category: 'Audio' },
  'hero-ability-auto': { name: 'Automatic Hero Abilities', category: 'Gameplay' },
  haptics: { name: 'Vibration', category: 'Gameplay' },
  motion: { name: 'Reduced Motion', category: 'Display' },
  battery: { name: 'Battery Saver', category: 'Display' },
};
const SHOP_TABS = ['All', 'Resources', 'Army', 'Defenses', 'Traps', 'Decorations', 'Treasure'];
const RESOURCE_NAMES: Record<string, string> = { gold: 'Gold', elixir: 'Elixir' };

const titleCase = (resource: string) => resource.charAt(0).toUpperCase() + resource.slice(1);
const minutes = (seconds: number) => Math.round((seconds / 60) * 100) / 100;

export class TrackingPlan {
  private depth = 0;
  private before?: Snapshot;
  private last?: { verb: string; arg: string; view: HudView };
  private pending?: { verb: string; arg: string; view: HudView };
  private prev?: {
    home: boolean;
    panel: string | null;
    drawer: string | null;
    battle: Battle | null;
    resultShown: boolean;
    coach: number;
    selected: number | null;
    editing: boolean;
    undo: number;
    placement: BuildingKind | null;
  };
  private shopBought = false;
  private armyAtOpen = '';
  private settingsChanged = false;
  private guideTopic = 'Village';
  private awardsTab = 'Star Bonus';
  private editStart = 0;
  private editLayout = new Map<number, string>();
  private editPositions = new Map<number, string>();
  private searchTimer?: ReturnType<typeof setTimeout>;

  constructor(
    private readonly model: GameModel,
    private readonly view: () => HudView,
  ) {
    if (typeof document === 'undefined') return;
    document.addEventListener('change', (e) => this.onChange(e.target), { capture: true });
    document.addEventListener('input', (e) => this.onInput(e.target), { capture: true });
  }

  // ---- Shared property readers -------------------------------------------------------------

  private get freeBuilders() {
    return Math.max(0, this.model.builders - this.model.busy);
  }
  private get campaignStars() {
    return (this.model.state.nativeCampaign?.stars ?? []).reduce((s, v) => s + Math.min(3, v || 0), 0);
  }
  private raidName(battle: Battle) {
    return battleModeInfo(battle).name;
  }
  private building(b: Building) {
    return { 'Building Name': BUILDINGS[b.kind].name, 'Building Level': b.level };
  }
  /** The plan prices upgrades in gold; a building upgraded with another resource omits them. */
  private upgradePrice(b: Building) {
    if (BUILDINGS[b.kind].resource !== 'gold') return {};
    const cost = upgradeCost(b.kind, b.level);
    return { 'Upgrade Cost Gold': cost, 'Has Sufficient Gold': this.model.state.gold >= cost };
  }
  private stageProps(index: number) {
    const stage = NATIVE_CAMPAIGN[index];
    return stage ? { 'Raid Name': stage.name, 'Raid Stage': `Stage ${stage.stage}` } : {};
  }
  private cardStatus(row: CampaignStageView) {
    if (row.state === 'pending') return 'Unavailable';
    if (row.state === 'locked') return 'Locked';
    if (row.state === 'complete') return 'Three stars earned';
    if (row.state === 'partial') return `${row.score} of 3 stars earned`;
    return row.needsArmy ? 'Open · army needed' : 'Open · not yet won';
  }
  private scoutAvailability(view: NonNullable<ReturnType<typeof scoutView>>) {
    if (view.state === 'pending') return 'Unavailable';
    if (view.state === 'locked') return 'Locked';
    if (view.state === 'battle') return 'In battle';
    if (view.state === 'prepare') return 'Open · prepare army';
    return view.row.drill ? 'Available · army provided' : 'Available · army ready';
  }
  private awardsCounts() {
    const m = this.model;
    return {
      'Ready Achievements Count': m.achievementsReady,
      ...(m.starterActive ? { 'Ready Challenges Count': m.starterClaimable } : {}),
    };
  }
  private snapshot(): Snapshot {
    const m = this.model;
    return {
      view: this.view(),
      battle: m.battle,
      battleStarted: !!m.battle?.started,
      battleFinished: !!m.battle?.finished,
      replay: !!m.replay,
      selected: m.state.buildings.find((b) => b.id === m.selected),
      editing: m.editing,
      placement: m.placement,
      gold: m.state.gold,
      elixir: m.state.elixir,
      army: { ...m.state.army },
      housing: m.armySize,
    };
  }

  // ---- Actions -----------------------------------------------------------------------------

  /** Call before the HUD runs an action; only the outermost action of a chain is tracked. */
  beginAction(a: string) {
    if (this.depth++ === 0) {
      try {
        this.before = this.snapshot();
        const [verb, arg = ''] = a.split(':');
        this.pending = { verb, arg, view: this.before.view };
      } catch {
        this.before = undefined;
      }
    }
  }
  /** The action running now, or else the last one, for view events it caused. */
  private get recent() {
    return this.depth > 0 ? this.pending : this.last;
  }
  endAction(a: string) {
    if (--this.depth > 0) return;
    const before = this.before;
    this.before = undefined;
    this.pending = undefined;
    if (!before) return;
    const [verb, arg = ''] = a.split(':');
    this.last = { verb, arg, view: before.view };
    try {
      this.actionEvents(verb, arg, before);
    } catch {
      // Analytics must never break the game.
    }
  }

  private actionEvents(verb: string, arg: string, before: Snapshot) {
    const m = this.model;
    const { panel, drawer, source } = before.view;
    const label = source?.getAttribute('aria-label') ?? '';

    // Getting started banner.
    if (verb === 'goblin-raid' && before.view.coach) {
      const step = {
        'Tutorial Step Name': before.view.coach.title,
        'Tutorial Step Number': before.view.coach.index + 1,
      };
      track('Act On Raid Tutorial Prompt', { Action: 'Watch' });
      track('Watch Practice Raid', step);
      setUserPropertiesOnce({ 'Practice Raid Watched Date': new Date().toISOString() });
      return;
    }
    if (verb === 'skip-tutorial' && before.view.coach) {
      track('Act On Raid Tutorial Prompt', { Action: 'Skip' });
      track('Skip Tutorial Step', {
        'Tutorial Step Name': before.view.coach.title,
        'Tutorial Step Number': before.view.coach.index + 1,
      });
      return;
    }

    // Battle.
    if (before.battle && !before.replay) {
      if (this.battleAction(verb, before)) return;
    }

    // Village camera and editor toolbar.
    if (CAMERA[verb] && !before.battle) {
      track('Adjust Village Camera', {
        'Camera Action': CAMERA[verb],
        'Entry Point': before.editing ? 'Village Editor' : 'Home Village',
      });
      if (before.editing) track('Act On Village Editor', { Action: CAMERA[verb] });
      return;
    }
    if (before.editing && !panel) {
      if (verb === 'undo' || verb === 'redo') {
        const direction = verb === 'undo' ? 'Undo' : 'Redo';
        track('Step Edit History', { 'History Direction': direction });
        track('Act On Village Editor', { Action: direction });
      } else if (verb === 'layouts') track('Act On Village Editor', { Action: 'Layouts' });
      else if (verb === 'edit-done') {
        track('Act On Village Editor', { Action: 'Done' });
        track('Leave Village Editor', {
          'Duration (s)': Math.round((Date.now() - this.editStart) / 1000),
          'Buildings Moved Count': this.movedSinceEdit(),
        });
      }
      if (verb !== 'move' && verb !== 'cancel') return;
    }

    // Drawers.
    if (drawer === 'shop' && this.shopAction(verb, arg, before)) return;
    if (drawer === 'army' && this.armyAction(verb, arg, before)) return;

    // Modals.
    switch (panel) {
      case 'campaign':
        return this.campaignAction(verb, arg);
      case 'campaign-scout':
        return this.scoutAction(verb, arg, before);
      case 'battle-log':
        if (verb === 'close') {
          track('Act On Battle Log', { Action: 'Close' });
          track('Close Battle Log', { 'Attacks Recorded Count': m.state.raidLog?.length ?? 0 });
        } else if (verb === 'replay-import') {
          track('Act On Battle Log', { Action: 'Open shared replay' });
          track('Open Shared Replay', { 'Compatible Recordings Count': battleLogView(m).recordings });
        } else if (verb === 'practice') {
          track('Act On Battle Log', { Action: 'Practice your defense' });
          track('Select Battle Mode', { 'Battle Mode': 'Practice Defense', 'Entry Point': 'Battle Log' });
        }
        return;
      case 'settings':
        if (SETTINGS[verb] && source?.dataset.settingIntent !== undefined) {
          this.settingsChanged = true;
          track('Change Setting', {
            'Setting Name': SETTINGS[verb].name,
            'Setting Category': SETTINGS[verb].category,
            'Is Enabled': source.dataset.settingIntent !== 'true',
          });
        } else if (verb === 'close') {
          track('Act On Settings', { Action: 'Close' });
          track('Close Settings', { 'Has Changed Settings': this.settingsChanged });
        }
        return;
      case 'help': {
        const topic = GUIDE_TOPICS.find((t) => t.key === arg)?.label;
        if (verb === 'help-jump' && topic) {
          track('Act On Village Guide', { Action: topic });
          track('Select Guide Topic', {
            'Guide Topic': topic,
            'Previous Guide Topic': this.guideTopic,
            'Town Hall Level': m.townhallLevel,
          });
          this.guideTopic = topic;
        } else if (verb === 'close') {
          track('Act On Village Guide', { Action: 'Close' });
          track('Close Village Guide', { 'Guide Topic': this.guideTopic });
        } else if (verb === 'tutorial') {
          track('Act On Village Guide', { Action: 'Return to village' });
          track('Return To Village', { 'Entry Point': 'Village Guide' });
        }
        return;
      }
      case 'achievements': {
        if (verb === 'close') {
          track('Act On Awards', { Action: 'Close' });
          track('Close Awards', this.awardsCounts());
        } else if (verb === 'achievement-jump') {
          const tab = arg === 'bonus' ? 'Star Bonus' : 'Achievements';
          track('Act On Awards', { Action: tab });
          track('Select Awards Tab', {
            'Awards Tab': tab,
            'Previous Awards Tab': this.awardsTab,
            'Ready Achievements Count': m.achievementsReady,
          });
          this.awardsTab = tab;
        } else if (verb === 'starter') {
          track('Act On Awards', { Action: 'Challenges' });
          track('View Challenges', {
            'Ready Challenges Count': m.starterClaimable,
            'Starter Pass Points Earned': m.starterPoints,
            'Starter Pass Points Total': STARTER_MAX_POINTS,
            'Rewards Claimed Count': m.state.starter?.claimed.length ?? 0,
          });
        }
        return;
      }
      case 'builders':
        return this.buildersAction(verb, arg, source);
      case 'info':
        if (before.selected && (verb === 'close' || verb === 'upgrade'))
          this.buildingAction(verb, before.selected, 'Building Details Modal');
        return;
    }
    if (panel) return;

    // Building action bar over the village.
    if (before.selected && !before.battle && !before.placement && !drawer) {
      if (['info', 'move', 'upgrade', 'magic-items', 'progression', 'cancel'].includes(verb)) {
        this.buildingAction(verb, before.selected, before.editing ? 'Village Editor' : 'Building Action Bar');
        return;
      }
    }

    // Home village controls.
    switch (verb) {
      case 'collect':
        if (!arg && !before.battle)
          track('Collect Resources', {
            'Gold Collected': Math.max(0, m.state.gold - before.gold),
            'Elixir Collected': Math.max(0, m.state.elixir - before.elixir),
          });
        return;
      case 'resource-shop':
        if (RESOURCE_NAMES[arg])
          track('Add Resources', {
            'Resource Type': RESOURCE_NAMES[arg],
            'Resource Balance': m.state[arg as 'gold' | 'elixir'],
            'Resource Capacity': m.resourceCap(arg as 'gold' | 'elixir'),
          });
        return;
      case 'builders':
        track('View Builders', {
          'Free Builders Count': this.freeBuilders,
          'Total Builders Count': m.builders,
          'Active Jobs Count': m.busy,
        });
        return;
      case 'achievements':
        if (label.startsWith('Chief level') || /trophies/i.test(label))
          track('View Player Profile', { 'Player Level': m.chiefLevel, 'Trophy Count': m.state.trophies });
        else {
          const counts = this.awardsCounts();
          track('View Awards', {
            'Awards Badge Count': m.achievementsReady + (m.starterActive ? m.starterClaimable : 0),
            'Trophy Count': m.state.trophies,
            ...counts,
            ...(m.starterActive ? { 'Starter Pass Points Earned': m.starterPoints } : {}),
          });
        }
        this.awardsTab = 'Star Bonus';
        return;
      case 'campaign':
        if (source?.closest('.left-tools'))
          track('View Map', { 'Has Notification Badge': !!source.querySelector('.notification') });
        else if (source?.closest('.attack-btn')) {
          // The plan's second Start Attack definition: the home "Attack!" (Battle Modes) button.
          track('Start Attack', {
            'Soldier count': m.armySize,
            'Army Capacity': m.capacity,
            'Trophy Count': m.state.trophies,
          });
          this.attackStarted();
        }
        return;
      case 'army':
        if (label.startsWith('Manage Army'))
          track('Manage Army', { 'Entry Point': 'Home Village', 'Campaign Stars Earned': this.campaignStars });
        else if (label === 'Train troops')
          track('Open Troop Training', {
            'Troop Housing Used': m.armySize,
            'Troop Housing Capacity': m.capacity,
          });
        return;
    }
  }

  private battleAction(verb: string, before: Snapshot) {
    const m = this.model,
      battle = before.battle!;
    const raid = this.raidName(battle);
    if (before.view.resultShown && before.battleFinished) {
      const stars = battle.result?.stars ?? battle.stars;
      if (verb === 'home') {
        track('Return To Village', { 'Entry Point': 'Battle Result', 'Raid Name': raid, 'Stars Earned': stars });
        return true;
      }
      if (verb === 'raid-again') {
        const loot = m.campaignLoot(battle.index, battle.catalog);
        track('Repeat Attack', {
          'Raid Name': raid,
          'Stars Earned': stars,
          ...(battle.practice || battle.ladder
            ? {}
            : { 'Has Loot Remaining': loot.gold + loot.elixir + (loot.dark ?? 0) > 0 }),
        });
        return true;
      }
      if (verb === 'replay') {
        track('Watch Replay', { 'Raid Name': raid, 'Stars Earned': stars });
        return true;
      }
      return false;
    }
    if (before.battleFinished) return false;
    switch (verb) {
      case 'troop':
      case 'spell':
      case 'hero-select': {
        const card = this.selectedCard(battle);
        if (card && (verb !== 'spell' || m.activeSpell)) track('Select Army Card', card);
        return true;
      }
      case 'battle-speed':
        track('Change Battle Speed', { 'Battle Speed Multiplier': m.battleSpeed });
        return true;
      case 'scout-inspect':
        track('Toggle Inspect Mode', { 'Raid Name': raid, 'Is Enabled': !m.deploymentSelected });
        return true;
      case 'end':
        if (before.view.panel !== 'surrender') return false;
      // falls through: a confirmed surrender leaves the battle
      case 'home':
        if (verb === 'home' && before.battleStarted) return false;
        track('Leave Battle', {
          'Raid Name': raid,
          'Stars Earned': battle.stars,
          'Destruction Percentage': Math.round(battle.destruction),
          'Has Deployed Units': before.battleStarted,
        });
        return true;
    }
    return false;
  }

  /** The battle card now selected, with how many of it are left to deploy. */
  private selectedCard(battle: Battle) {
    const m = this.model;
    if (m.activeSpell)
      return {
        'Card Name': SPELLS[m.activeSpell].name,
        'Card Type': 'Spell',
        'Cards Remaining Count': battle.spells[m.activeSpell] ?? 0,
      };
    const hero = m.activeHeroKind as HeroKind | null;
    if (hero)
      return {
        'Card Name': HERO_SOURCE[hero],
        'Card Type': 'Hero',
        'Cards Remaining Count': battle.nativeHeroes?.find((h) => h.kind === hero)?.unitId === null ? 1 : 0,
      };
    if (m.troopSelected)
      return {
        'Card Name': TROOPS[m.activeTroop].name,
        'Card Type': 'Troop',
        'Cards Remaining Count': m.troopRemaining(m.activeTroop),
      };
    return null;
  }

  private shopAction(verb: string, arg: string, before: Snapshot) {
    const m = this.model;
    if (verb === 'close-drawer') {
      track('Act On Shop', { Action: 'Close' });
      track('Close Shop', {
        'Shop Category': SHOP_TABS.includes(before.view.shopTab) ? before.view.shopTab : undefined,
        'Has Bought Building': this.shopBought,
      });
      return true;
    }
    if (verb === 'tab' && SHOP_TABS.includes(arg)) {
      track('Act On Shop', { Action: arg });
      if (arg !== before.view.shopTab)
        track('Filter Shop Items', {
          'Shop Category': arg,
          'Previous Shop Category': SHOP_TABS.includes(before.view.shopTab) ? before.view.shopTab : undefined,
        });
      return true;
    }
    if (verb === 'build' && arg in BUILDINGS) {
      const kind = arg as BuildingKind;
      const count = m.countOf(kind),
        limit = m.maxCount(kind),
        price = buildPrice(kind, count);
      const sufficient = m.state[price.resource] >= price.cost;
      track('Act On Shop', { Action: limit > 0 && count >= limit ? 'At limit' : 'Buy' });
      track('Buy Building', {
        'Building Name': BUILDINGS[kind].name,
        'Building Count': count,
        'Building Limit': limit,
        'Cost Amount': price.cost,
        'Currency Type': titleCase(price.resource),
        'Has Sufficient Currency': sufficient,
      });
      if (m.placement === kind && before.placement !== kind) {
        this.shopBought = true;
        track('Pick Up Building', {
          'Building Name': BUILDINGS[kind].name,
          'Interaction Method': 'Tap',
          'Building Count': count,
        });
      }
      return true;
    }
    if (verb === 'treasure-pack') {
      const [resource, share] = arg.split(',');
      const pack = TREASURE_PACKS.find((p) => p.resource === resource && p.share === Number(share));
      if (!pack) return true;
      const quote = m.resourcePack(pack.resource, pack.share);
      track('Buy Treasure Pack', {
        'Pack Name': pack.name,
        'Resource Type': RESOURCE_NAMES[pack.resource],
        'Resource Amount': quote.amount,
        'Cost Amount': quote.gems,
        'Currency Type': 'Gems',
        'Has Sufficient Currency': m.state.gems >= quote.gems,
      });
      return true;
    }
    return false;
  }

  private armyAction(verb: string, arg: string, before: Snapshot) {
    const m = this.model;
    const source = before.view.source;
    const portrait = !!source && !source.dataset.action && !!source.dataset.add;
    const tile = source?.closest('.army-tile');
    const locked = verb === 'train' && !!tile?.classList.contains('army-locked');
    const action = locked
      ? 'Locked'
      : verb === 'train'
        ? portrait
          ? 'Troop portrait'
          : 'Add'
        : verb === 'army-jump'
          ? arg === 'spells'
            ? 'Spells'
            : 'Troops'
          : ARMY_ACTIONS[verb];
    if (!action) return false;
    track('Act On Army', { Action: action });
    if (locked && arg in TROOPS) {
      const requirement = source?.getAttribute('aria-label')?.split(':')[1]?.trim();
      track('Select Locked Troop', { 'Troop Name': TROOPS[arg as keyof typeof TROOPS].name, 'Unlock Requirement': requirement });
      return true;
    }
    if (TROOP_CHANGES[verb] && arg in TROOPS) {
      const changed = Math.abs((m.state.army[arg as keyof typeof m.state.army] ?? 0) - (before.army[arg] ?? 0));
      if (changed > 0)
        track('Change Troop Count', {
          'Troop Name': TROOPS[arg as keyof typeof TROOPS].name,
          'Change Action': portrait ? 'Portrait Tap' : TROOP_CHANGES[verb],
          'Quantity Changed': changed,
          'Troop Housing Used': m.armySize,
        });
    } else if (verb === 'clear-army') track('Clear Army', { 'Troop Housing Used': before.housing });
    else if (verb === 'retrain') track('Load Last Army', { 'Troop Housing Used': m.armySize });
    else if (verb === 'practice')
      track('Select Battle Mode', { 'Battle Mode': 'Practice Defense', 'Entry Point': 'Army Panel' });
    else if (verb === 'close-drawer')
      track('Close Army', {
        'Troop Housing Used': m.armySize,
        'Has Changed Army': JSON.stringify(m.state.army) !== this.armyAtOpen,
      });
    return true;
  }

  private campaignAction(verb: string, arg: string) {
    const m = this.model;
    const stars = this.campaignStars;
    switch (verb) {
      case 'close':
        track('Act On Campaign', { Action: 'Close' });
        track('Close Campaign', { 'Campaign Stars Earned': stars });
        return;
      case 'campaign-army':
        track('Act On Campaign', { Action: 'Manage army' });
        track('Manage Army', { 'Entry Point': 'Campaign', 'Campaign Stars Earned': stars });
        return;
      case 'practice':
        track('Act On Campaign', { Action: 'Practice your defense' });
        track('Select Battle Mode', { 'Battle Mode': 'Practice Defense', 'Entry Point': 'Campaign' });
        return;
      case 'ladder': {
        const { match } = m.ladderPreview;
        track('Act On Campaign', { Action: 'Ladder match' });
        track('Select Battle Mode', {
          'Battle Mode': 'Ladder Match',
          'Entry Point': 'Campaign',
          'Opponent Trophies': match.opponent,
          'Trophy Gain Potential': match.win,
          'Trophy Loss Potential': match.loss,
        });
        return;
      }
      case 'campaign-continue': {
        track('Act On Campaign', { Action: 'Continue' });
        const next = campaignView(m).next;
        track('Continue Campaign', {
          'Raid Name': next === null ? undefined : NATIVE_CAMPAIGN[next]?.name,
          'Campaign Stars Earned': stars,
        });
        return;
      }
      case 'attack': {
        const index = Number(arg);
        if (!NATIVE_CAMPAIGN[index]) return;
        const row = campaignStageView(m, index);
        if (!row.gate.open) {
          track('Act On Campaign', { Action: 'Locked' });
          return;
        }
        track('Act On Campaign', { Action: 'Attack' });
        track('Select Raid', {
          'Raid Name': row.stage.name,
          'Raid Number': row.stage.stage,
          'Raid Status': this.cardStatus(row),
          'Stars Earned': row.score,
          'Gold Loot Remaining': row.loot.gold,
          'Elixir Loot Remaining': row.loot.elixir,
        });
        return;
      }
    }
  }

  private scoutAction(verb: string, arg: string, before: Snapshot) {
    const m = this.model;
    const index = before.view.scoutedStage;
    const stage = this.stageProps(index);
    if (verb === 'close') {
      track('Act On Scout Village', { Action: 'Close' });
      track('Close Scout Village', stage);
    } else if (verb === 'campaign') {
      track('Act On Scout Village', { Action: 'Back to campaign' });
      track('Return To Campaign', { ...stage, 'Troop Housing Used': m.armySize });
    } else if (verb === 'attack' && Number(arg) === index) {
      track('Act On Scout Village', { Action: 'Attack' });
      const battle = m.battle;
      if (!battle || battle === before.battle) return;
      const view = scoutView(m, index);
      const loot = battle.availableLoot ?? campaignStage(battle.index, battle.catalog);
      track('Start Attack', {
        ...stage,
        'Gold Loot Remaining': loot.gold,
        'Elixir Loot Remaining': loot.elixir,
        'Troop Housing Used': before.housing,
        ...(view ? { 'Has Excess Loot': view.overflow } : {}),
      });
      this.attackStarted();
    }
  }

  /** Start Attack's user properties (Eleanor: First/Last/Total Times Start Attack). */
  private attackStarted() {
    const now = new Date().toISOString();
    setUserPropertiesOnce({ 'First Time Start Attack': now });
    setUserProperties({ 'Last Time Start Attack': now });
    incrementUserProperty('Total Times Start Attack');
  }

  private buildersAction(verb: string, arg: string, source: HTMLElement | null) {
    const m = this.model;
    if (verb === 'close') {
      track('Act On Builders', { Action: 'Close' });
      track('Close Builders', { 'Free Builders Count': this.freeBuilders, 'Active Jobs Count': m.busy });
    } else if (verb === 'buildings') {
      track('Act On Builders', { Action: 'Browse all buildings' });
      track('Browse All Buildings', { 'Free Builders Count': this.freeBuilders, 'Active Jobs Count': m.busy });
    } else if (verb === 'builder-hut') {
      track('Act On Builders', { Action: 'More builders' });
      const count = m.countOf('builder'),
        price = buildPrice('builder', count);
      track('Buy Builder Hut', {
        'Cost Amount': price.cost,
        'Currency Type': titleCase(price.resource),
        'Has Sufficient Currency': m.state.gems >= price.cost,
        'Gem Balance': m.state.gems,
        'Builder Huts Count': count,
        'Builder Huts Limit': m.maxCount('builder'),
      });
    } else if (verb === 'builder-option') {
      track('Act On Builders', { Action: 'Suggested upgrade' });
      const [kind, level] = [arg.split(',')[0] as BuildingKind, Number(arg.split(',')[1])];
      if (!(kind in BUILDINGS) || !Number.isInteger(level)) return;
      // The list the player chose from, which a re-render may already have detached.
      let list: ParentNode = document;
      for (let node = source; node?.parentElement; node = node.parentElement) list = node.parentElement;
      const options = Array.from(list.querySelectorAll<HTMLElement>('[data-action^="builder-option:"]'));
      const rank = options.findIndex((o) => o.dataset.action === `builder-option:${arg}`);
      const fresh = level === 0;
      const resource = fresh ? buildPrice(kind, m.countOf(kind)).resource : BUILDINGS[kind].resource;
      track('Select Suggested Upgrade', {
        'Building Name': BUILDINGS[kind].name,
        'Upgrade Type': fresh ? 'New Construction' : 'Level Upgrade',
        'Building Level': fresh ? undefined : level,
        'Cost Amount': fresh ? buildPrice(kind, m.countOf(kind)).cost : upgradeCost(kind, level),
        'Currency Type': RESOURCE_NAMES[resource],
        'Upgrade Duration (m)': minutes(fresh ? BUILDINGS[kind].build : upgradeSeconds(kind, level)),
        'Suggestion Rank': rank >= 0 ? rank + 1 : undefined,
      });
    }
  }

  private buildingAction(verb: string, b: Building, entry: string) {
    const actions: Record<string, string> = {
      info: 'Info',
      move: 'Move',
      upgrade: 'Upgrade',
      'magic-items': 'Items',
      progression: 'Progression',
      cancel: 'Close',
      close: 'Close',
    };
    // A move in the editor is tracked when it lands (see observeViews).
    if (entry === 'Village Editor' && verb === 'move') return;
    const props = this.building(b);
    if (entry !== 'Village Editor') track('Act On Building Details', { Action: actions[verb], 'Entry Point': entry });
    switch (verb) {
      case 'info':
        track('View Building Info', props);
        break;
      case 'progression':
        track('View Building Progression', props);
        break;
      case 'move':
        track('Move Building', { ...props, 'Entry Point': entry });
        break;
      case 'upgrade':
        track('Upgrade Building', {
          ...props,
          ...this.upgradePrice(b),
          'Upgrade Duration (m)': minutes(upgradeSeconds(b.kind, b.level)),
          'Entry Point': entry,
        });
        break;
      case 'cancel':
      case 'close':
        if (entry !== 'Village Editor') track('Close Building Details', { ...props, 'Entry Point': entry });
        break;
    }
  }

  // ---- Battle placement --------------------------------------------------------------------

  /** A troop, hero or spell placed on the battlefield. */
  unitDeployed(spell?: SpellKind) {
    try {
      const m = this.model,
        battle = m.battle;
      if (!battle || m.replay || m.goblinRaid) return;
      const card = spell
        ? { 'Card Name': SPELLS[spell].name, 'Card Type': 'Spell', 'Cards Remaining Count': battle.spells[spell] ?? 0 }
        : this.selectedCard(battle);
      if (card) track('Deploy Unit', { 'Raid Name': this.raidName(battle), ...card });
    } catch {
      // Analytics must never break the game.
    }
  }

  // ---- Inputs outside the action dispatcher -----------------------------------------------

  private onChange(target: EventTarget | null) {
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return;
    try {
      const view = this.view();
      if ((target.id === 'effects-volume' || target.id === 'music-volume') && view.panel === 'settings') {
        this.settingsChanged = true;
        track('Adjust Volume', {
          'Setting Name': target.id === 'effects-volume' ? 'Sound Effects' : 'Music',
          'Volume Percentage': Number(target.value),
        });
      } else if ((target.id === 'army-show' || target.id === 'army-family') && target instanceof HTMLSelectElement) {
        track('Filter Army Units', {
          'Filter Name': target.id === 'army-show' ? 'Unit Category' : 'Unit Family',
          'Filter Value': target.selectedOptions[0]?.textContent?.trim(),
        });
      }
    } catch {
      // Analytics must never break the game.
    }
  }

  /** Army search is tracked once the player pauses typing. */
  private onInput(target: EventTarget | null) {
    // The HUD clears the village picker as it jumps, so read it before the HUD does.
    if (target instanceof HTMLSelectElement && target.id === 'campaign-section' && target.value) {
      const stage = NATIVE_CAMPAIGN[Number(target.value)];
      if (stage) track('Jump To Village', { 'Raid Name': stage.name, 'Raid Number': stage.stage });
      return;
    }
    if (!(target instanceof HTMLInputElement) || target.id !== 'army-search') return;
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => {
      const query = target.value.trim();
      if (!query || !target.isConnected) return;
      track('Search Army Units', {
        'Search Query': query,
        'Results Count': Array.from(document.querySelectorAll('#drawer .army-tile')).filter((t) => t.getClientRects().length).length,
      });
    }, 1000);
  }

  // ---- Views -------------------------------------------------------------------------------

  /** Call whenever the HUD updates; view events fire on transitions only. */
  observe() {
    try {
      this.observeViews();
    } catch {
      // Analytics must never break the game.
    }
  }

  private observeViews() {
    const m = this.model,
      view = this.view();
    const battle = m.battle && !m.replay && !m.goblinRaid ? m.battle : null;
    const home = !view.panel && !view.drawer && !m.battle && !m.replay && !m.editing && !view.resultShown;
    const cur = {
      home,
      panel: view.panel,
      drawer: view.drawer,
      battle,
      resultShown: view.resultShown,
      coach: home && view.coach ? view.coach.index : -1,
      selected: m.selected,
      editing: m.editing,
      undo: m.editHistory.undo,
      placement: m.placement,
    };
    const prev = this.prev;
    this.prev = cur;
    const last = this.recent;

    if (home && !prev?.home)
      track('View Home Village', {
        'Town Hall Level': m.townhallLevel,
        'Player Level': m.chiefLevel,
        'Trophy Count': m.state.trophies,
        'Troop Housing Used': m.armySize,
        'Free Builders Count': this.freeBuilders,
        'Gold Balance': m.state.gold,
      });
    if (cur.coach >= 0 && cur.coach !== prev?.coach && view.coach)
      track('View Raid Tutorial Prompt', {
        'Tutorial Step Name': view.coach.title,
        'Tutorial Step Number': view.coach.index + 1,
        'Tutorial Total Steps': view.coach.total,
      });

    if (view.panel !== prev?.panel && view.panel) this.panelOpened(view, prev?.panel ?? null);
    if (view.drawer !== prev?.drawer && view.drawer) this.drawerOpened(view.drawer);

    // Battles.
    if (battle && battle !== prev?.battle) {
      const loot = battle.availableLoot ?? (battle.practice || battle.ladder ? undefined : campaignStage(battle.index, battle.catalog));
      const entry =
        last?.verb === 'raid-again' ? 'Battle Result' : last?.view.panel === 'campaign-scout' ? 'Scout Village' : undefined;
      track('View Battle', {
        'Raid Name': this.raidName(battle),
        'Entry Point': entry,
        'Gold Loot Remaining': loot?.gold,
        'Elixir Loot Remaining': loot?.elixir,
      });
    }
    if (battle && view.resultShown && !prev?.resultShown && battle.finished) {
      const result = battle.result;
      const stars = result?.stars ?? battle.stars;
      track('View Battle Result', {
        'Raid Name': this.raidName(battle),
        'Battle Outcome': stars > 0 ? 'Victory' : 'Defeat',
        'Stars Earned': stars,
        'Destruction Percentage': Math.round(result?.destruction ?? battle.destruction),
        'Gold Loot Received': result?.gold,
        'Elixir Loot Received': result?.elixir,
      });
    }
    // A tap on a defense while scouting shows its range.
    if (battle && !battle.started && m.selected !== null && m.selected !== prev?.selected) {
      const inspection = battleDefenseInspection(m, battle.buildings.find((b) => b.id === m.selected));
      if (inspection) track('Inspect Defense', { 'Raid Name': this.raidName(battle), 'Defense Name': inspection.name });
    }

    // Village selection, editing and placement.
    if (!m.battle && m.selected !== null && m.selected !== prev?.selected && !m.editing && !view.panel) {
      const b = m.state.buildings.find((v) => v.id === m.selected);
      if (b) this.buildingDetailsViewed(b, 'Building Action Bar');
    }
    if (m.editing && !prev?.editing) {
      this.editStart = Date.now();
      this.editLayout = this.positions();
      this.editPositions = this.positions();
      track('View Village Editor', { 'Town Hall Level': m.townhallLevel });
    }
    if (m.editing && prev?.editing && cur.undo > prev.undo && last?.verb !== 'redo') {
      const now = this.positions();
      const moved = [...now.keys()].filter((id) => this.editPositions.get(id) !== now.get(id));
      // The dragged building stays selected; a swap also moves the building it landed on.
      const id = moved.includes(m.selected ?? NaN) ? m.selected : moved[0];
      const b = m.state.buildings.find((v) => v.id === id);
      if (b) track('Move Building', { ...this.building(b), 'Entry Point': 'Village Editor' });
      this.editPositions = now;
    } else if (m.editing && cur.undo !== prev?.undo) this.editPositions = this.positions();
    if (m.placement && m.placement !== prev?.placement && this.depth === 0 && prev?.drawer === 'shop') {
      // A building dragged out of the Shop (a tap goes through the action dispatcher).
      this.shopBought = true;
      track('Pick Up Building', {
        'Building Name': BUILDINGS[m.placement].name,
        'Interaction Method': 'Drag',
        'Building Count': m.countOf(m.placement),
      });
      track('Act On Shop', { Action: 'Building Card' });
    }
  }

  private positions() {
    return new Map(this.model.state.buildings.map((b) => [b.id, `${b.x},${b.y}`]));
  }
  /** Buildings whose tile differs from where they stood when editing began. */
  private movedSinceEdit() {
    let moved = 0;
    for (const [id, at] of this.positions()) if (this.editLayout.has(id) && this.editLayout.get(id) !== at) moved++;
    return moved;
  }

  private buildingDetailsViewed(b: Building, entry: string) {
    track('View Building Details', {
      ...this.building(b),
      ...this.upgradePrice(b),
      'Free Builders Count': this.freeBuilders,
      'Entry Point': entry,
    });
  }

  private panelOpened(view: HudView, previous: string | null) {
    const m = this.model,
      last = this.recent;
    switch (view.panel) {
      case 'campaign': {
        const summary = campaignView(m);
        const entry =
          previous === 'campaign-scout'
            ? 'Scout Village'
            : last?.verb === 'campaign' && last.view.source?.closest('.attack-btn')
              ? 'Home Attack Button'
              : undefined;
        track('View Campaign', {
          'Entry Point': entry,
          'Total Villages Count': summary.total,
          'Fan Made Villages Count': summary.familyCounts.forged,
          'Campaign Stars Earned': summary.stars,
          'Campaign Stars Total': summary.maxStars,
        });
        return;
      }
      case 'campaign-scout': {
        const scout = scoutView(m, view.scoutedStage);
        if (!scout) return;
        track('View Scout Village', {
          ...this.stageProps(view.scoutedStage),
          'Raid Availability': this.scoutAvailability(scout),
          'Gold Loot Remaining': scout.row.loot.gold,
          'Elixir Loot Remaining': scout.row.loot.elixir,
          'Troop Housing Used': m.armySize,
        });
        return;
      }
      case 'battle-log':
        track('View Log', {
          'Has Notification Badge': !!document.querySelector('[data-action="battle-log"] .notification'),
          'Attacks Recorded Count': m.state.raidLog?.length ?? 0,
          'Compatible Recordings Count': battleLogView(m).recordings,
        });
        return;
      case 'help':
        this.guideTopic = 'Village';
        track('View Village Guide', { 'Town Hall Level': m.townhallLevel });
        return;
      case 'layouts':
        track('View Village Layouts', { 'Town Hall Level': m.townhallLevel });
        return;
      case 'settings':
        this.settingsChanged = false;
        return;
      case 'info': {
        const b = m.state.buildings.find((v) => v.id === m.selected);
        if (b) this.buildingDetailsViewed(b, 'Building Details Modal');
        return;
      }
    }
  }

  private drawerOpened(drawer: 'shop' | 'army') {
    const m = this.model,
      last = this.recent;
    if (drawer === 'shop') {
      this.shopBought = false;
      track('View Shop', {
        'Gold Balance': m.state.gold,
        'Elixir Balance': m.state.elixir,
        'Gem Balance': m.state.gems,
        'Free Builders Count': this.freeBuilders,
        'Town Hall Level': m.townhallLevel,
      });
      return;
    }
    this.armyAtOpen = JSON.stringify(m.state.army);
    const label = last?.view.source?.getAttribute('aria-label') ?? '';
    const entry =
      last?.verb === 'campaign-army'
        ? 'Campaign Manage Army'
        : last?.verb === 'army' && label.startsWith('Manage Army')
          ? 'Home Village Manage Army'
          : last?.verb === 'army' && label === 'Train troops'
            ? 'Home Village Train Button'
            : undefined;
    track('View Army', {
      'Entry Point': entry,
      'Troop Housing Used': m.armySize,
      'Troop Housing Capacity': m.capacity,
      'Spell Housing Capacity': m.spellCapacity,
    });
  }
}
