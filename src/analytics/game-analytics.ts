/**
 * Crown & Clan's tracking plan, implemented. The plan lives in Eleanor (product
 * "Crown & Clan"); names, properties and values here follow it exactly.
 *
 * Three entry points feed it, all from the HUD:
 * - `beforeAction` / `afterAction` wrap every `data-action` the player triggers
 *   (clicks, taps and keyboard activation share that path), so click events are
 *   tracked where the HUD already decides what an action means.
 * - `observe` runs after each HUD render and tracks views (screens, modals,
 *   panels) on the transition into them, once per opening.
 * - A few inputs that are not `data-action`s (sliders, selects, search, drag)
 *   call their own methods.
 * Deployments happen on the canvas, so `instrumentDeployments` wraps the model's
 * deploy methods instead.
 */
import type { Battle, Building, GameModel } from '../game/model';
import { BUILDINGS, SPELLS, TROOPS, buildPrice } from '../game/data';
import { HERO_SOURCE } from '../game/native-hero-data';
import { NATIVE_CAMPAIGN } from '../game/native-campaign';
import { builderMenu } from '../game/builder-menu';
import { battleModeInfo } from '../ui/battle-scout-view';
import { battleResultView } from '../ui/battle-result-view';
import { campaignView, campaignStageView } from '../ui/campaign-view';
import { scoutView } from '../ui/scout-view';
import { achievementView } from '../ui/achievements-view';
import { starterPassView } from '../ui/starter-pass-view';
import { GUIDE_TOPICS } from '../ui/guide-view';
import { compatibleReplayVersion } from '../game/replay';
import {
  track,
  setUserProperties,
  trackMilestoneUserProperties,
  type EventProperties,
} from './mixpanel';

/** What the HUD knows that the model does not. Built fresh by the HUD for each call. */
export interface HudContext {
  panel: string | null;
  drawer: 'shop' | 'army' | null;
  shopTab: string;
  scoutedStage: number;
  resultShown: boolean;
  /** Index of the first-run coaching step on show, or -1. */
  coachStep: number;
  coachTitles: readonly string[];
  awardsReady: number;
  /** The control that triggered the current action, if any. */
  source: HTMLElement | null;
}

type Phase = 'none' | 'scouting' | 'live' | 'result' | 'replay';

interface ViewState {
  panel: string | null;
  drawer: 'shop' | 'army' | null;
  battle: Battle | null;
  phase: Phase;
  editing: boolean;
  selected: number | null;
  coachStep: number;
  home: boolean;
}

/** Where the triggering control was, read before the action can re-render it away. */
interface SourceInfo {
  modal: boolean;
  drawer: boolean;
  context: boolean;
  hud: boolean;
  leftTools: boolean;
  attackButton: boolean;
  /** An army portrait (data-add without its own data-action). */
  portrait: boolean;
  badge: boolean;
  label: string;
  tileName?: string;
}

interface Before {
  verb: string;
  src: SourceInfo | null;
  arg: string;
  ctx: HudContext;
  phase: Phase;
  battle: Battle | null;
  editing: boolean;
  selected: Building | undefined;
  gold: number;
  elixir: number;
  troops: Record<string, number>;
  housing: number;
  card?: string;
  tab: string;
  // Values that an action can change, captured before it runs.
  price?: { resource: string; cost: number; count: number; limit: number; sufficient: boolean };
  upgrade?: { name: string; level: number; cost: number; resource: string; seconds: number };
  campaignNext?: number | null;
  result?: ReturnType<typeof battleResultView>;
}

const SETTING_NAMES: Record<string, { name: string; category: string }> = {
  sound: { name: 'Sound Effects', category: 'Audio' },
  music: { name: 'Music', category: 'Audio' },
  'hero-ability-auto': { name: 'Automatic Hero Abilities', category: 'Gameplay' },
  haptics: { name: 'Vibration', category: 'Gameplay' },
  motion: { name: 'Reduced Motion', category: 'Display' },
  battery: { name: 'Battery Saver', category: 'Display' },
};

const TROOP_CHANGE: Record<string, string> = {
  train: 'Add',
  'train-five': 'Add x5',
  'train-fill': 'Fill',
  'remove-troop': 'Remove 1',
  'remove-all-troop': 'Remove All',
};

const GUIDE_LABEL = Object.fromEntries(GUIDE_TOPICS.map((t) => [t.key, t.label])) as Record<
  string,
  string
>;

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export class GameAnalytics {
  private previous: ViewState | null = null;
  private campaignEntry: string | undefined;
  private battleEntry: string | undefined;
  private armyEntry: string | undefined;
  private settingsChanged = false;
  private shopBought = false;
  private armyAtOpen = '';
  private editStartedAt = 0;
  private editLayout = new Map<number, string>();
  private guideTopic: string | undefined;
  private awardsTab: string | undefined;
  /** While an action runs, views wait so the action's own events are sent first. */
  private buffering = false;
  private buffered: (() => void)[] = [];

  constructor(private readonly model: GameModel) {}

  // ---------------------------------------------------------------- shared values
  private get m() {
    return this.model;
  }
  private get freeBuilders() {
    return Math.max(0, this.m.builders - this.m.busy);
  }
  private troopCounts() {
    const counts: Record<string, number> = {};
    for (const [kind, n] of Object.entries(this.m.state.army)) counts[kind] = n ?? 0;
    for (const q of this.m.state.queue) counts[q.kind] = (counts[q.kind] ?? 0) + 1;
    return counts;
  }
  private phase(): Phase {
    const m = this.m;
    if (m.replay) return 'replay';
    const b = m.battle;
    if (!b) return 'none';
    if (b.finished) return 'result';
    return b.started ? 'live' : 'scouting';
  }
  private raidName(battle: Battle | null = this.m.battle) {
    return battle ? battleModeInfo(battle).name : undefined;
  }
  private buildingProps(b: Building | undefined) {
    if (!b) return {};
    return { 'Building Name': BUILDINGS[b.kind]?.name ?? b.kind, 'Building Level': b.level };
  }
  private upgradeQuote(b: Building | undefined) {
    if (!b || b.npc) return undefined;
    try {
      return {
        name: BUILDINGS[b.kind].name,
        level: b.level,
        cost: this.m.upgradeCost(b),
        resource: BUILDINGS[b.kind].resource as string,
        seconds: this.m.upgradeSeconds(b),
      };
    } catch {
      return undefined;
    }
  }
  /** "Upgrade Cost Gold" and "Has Sufficient Gold" exist only for gold upgrades. */
  private goldUpgradeProps(q: Before['upgrade']) {
    if (!q || q.resource !== 'gold') return {};
    return { 'Upgrade Cost Gold': q.cost, 'Has Sufficient Gold': this.m.state.gold >= q.cost };
  }
  private stageProps(index: number) {
    const stage = NATIVE_CAMPAIGN[index];
    if (!stage) return {};
    return { 'Raid Name': stage.name, 'Raid Stage': `Stage ${index + 1}` };
  }
  private campaignStars() {
    return campaignView(this.m).stars;
  }
  private compatibleRecordings() {
    return (this.m.state.raidLog ?? []).filter(
      (r) => !!r.replay && compatibleReplayVersion(r.replay.version),
    ).length;
  }
  private selectedBuilding() {
    const id = this.m.selected;
    return id === null || id === undefined
      ? undefined
      : this.m.state.buildings.find((b) => b.id === id);
  }

  // ---------------------------------------------------------------- views
  private viewState(ctx: HudContext): ViewState {
    const m = this.m;
    const phase = this.phase();
    return {
      panel: ctx.panel,
      drawer: ctx.drawer,
      battle: m.battle ?? null,
      phase: phase === 'result' && !ctx.resultShown ? 'live' : phase,
      editing: !!m.editing,
      selected: m.selected ?? null,
      coachStep: ctx.coachStep,
      home: !ctx.panel && !ctx.drawer && !m.battle && !m.replay && !m.editing,
    };
  }

  /** A view event: sent now, or after the running action's own events. */
  private view(event: string, properties: EventProperties) {
    if (this.buffering) this.buffered.push(() => track(event, properties));
    else track(event, properties);
  }

  /** Called after every HUD render: tracks views on the transition into them. */
  observe(ctx: HudContext) {
    const now = this.viewState(ctx);
    const was = this.previous;
    this.previous = now;
    const m = this.m;

    if (now.home && (!was || !was.home)) this.viewHomeVillage();

    if (now.panel !== (was?.panel ?? null) && now.panel) this.viewPanel(now.panel, was, ctx);

    if (now.drawer !== (was?.drawer ?? null) && now.drawer) {
      if (now.drawer === 'shop') {
        this.shopBought = false;
        this.view('View Shop', {
          'Gold Balance': m.state.gold,
          'Elixir Balance': m.state.elixir,
          'Gem Balance': m.state.gems,
          'Free Builders Count': this.freeBuilders,
          'Town Hall Level': m.townhallLevel,
        });
      } else {
        this.armyAtOpen = JSON.stringify(this.troopCounts());
        this.view('View Army', {
          'Entry Point': this.armyEntry,
          'Troop Housing Used': m.armySize,
          'Troop Housing Capacity': m.capacity,
          'Spell Housing Capacity': m.spellCapacity,
        });
      }
      this.armyEntry = undefined;
    }

    if (
      now.battle &&
      now.phase === 'scouting' &&
      (was?.battle !== now.battle || was?.phase !== 'scouting')
    ) {
      const b = now.battle;
      const loot = b.practice || b.ladder ? undefined : b.availableLoot;
      this.view('View Battle', {
        'Raid Name': this.raidName(b),
        'Entry Point': this.battleEntry,
        'Gold Loot Remaining': loot?.gold,
        'Elixir Loot Remaining': loot?.elixir,
      });
      this.battleEntry = undefined;
    }

    if (now.phase === 'result' && was?.phase !== 'result') {
      const view = battleResultView(m);
      if (view) {
        const received = Object.fromEntries(view.loot.map((row) => [row.kind, row.received]));
        this.view('View Battle Result', {
          'Raid Name': view.name,
          'Battle Outcome': view.title.replace(/!$/, ''),
          'Stars Earned': view.result.stars,
          'Destruction Percentage': Math.round(view.result.destruction),
          'Gold Loot Received': received.gold,
          'Elixir Loot Received': received.elixir,
        });
      }
    }

    if (now.editing && !was?.editing) {
      this.editStartedAt = Date.now();
      this.editLayout = new Map(m.state.buildings.map((b) => [b.id, `${b.x},${b.y}`]));
      this.view('View Village Editor', { 'Town Hall Level': m.townhallLevel });
    }

    // Selecting a building in the village opens its action bar.
    if (
      now.selected !== null &&
      now.selected !== (was?.selected ?? null) &&
      !m.battle &&
      !m.editing &&
      !now.panel
    ) {
      const b = this.selectedBuilding();
      if (b && !b.npc) {
        const q = this.upgradeQuote(b);
        this.view('View Building Details', {
          'Entry Point': 'Building Action Bar',
          ...this.buildingProps(b),
          ...this.goldUpgradeProps(q),
          'Free Builders Count': this.freeBuilders,
        });
      }
    }

    // Tapping a defense while attacking shows its range.
    if (
      now.battle &&
      now.selected !== null &&
      now.selected !== (was?.selected ?? null) &&
      !m.replay
    ) {
      const target = now.battle.buildings.find((b) => b.id === now.selected);
      if (target)
        this.view('Inspect Defense', {
          'Raid Name': this.raidName(now.battle),
          'Defense Name': BUILDINGS[target.kind]?.name ?? target.kind,
        });
    }

    if (now.coachStep >= 0 && now.home && (now.coachStep !== was?.coachStep || !was?.home))
      this.view('View Raid Tutorial Prompt', {
        'Tutorial Step Name': ctx.coachTitles[now.coachStep],
        'Tutorial Step Number': now.coachStep + 1,
        'Tutorial Total Steps': ctx.coachTitles.length,
      });
  }

  private viewHomeVillage() {
    const m = this.m;
    this.view('View Home Village', {
      'Town Hall Level': m.townhallLevel,
      'Player Level': m.chiefLevel,
      'Trophy Count': m.state.trophies,
      'Troop Housing Used': m.armySize,
      'Free Builders Count': this.freeBuilders,
      'Gold Balance': m.state.gold,
    });
  }

  private viewPanel(panel: string, was: ViewState | null, ctx: HudContext) {
    const m = this.m;
    switch (panel) {
      case 'campaign': {
        const view = campaignView(m);
        this.view('View Campaign', {
          'Entry Point': was?.panel === 'campaign-scout' ? 'Scout Village' : this.campaignEntry,
          'Total Villages Count': view.total,
          'Fan Made Villages Count': view.familyCounts.forged,
          'Campaign Stars Earned': view.stars,
          'Campaign Stars Total': view.maxStars,
        });
        this.campaignEntry = undefined;
        break;
      }
      case 'campaign-scout': {
        const view = scoutView(m, ctx.scoutedStage);
        if (!view) break;
        const loot = Object.fromEntries(view.rewards.map((r) => [r.kind, r.remaining]));
        this.view('View Scout Village', {
          ...this.stageProps(ctx.scoutedStage),
          'Raid Availability': view.state === 'ready' ? 'Available' : capitalize(view.state),
          'Gold Loot Remaining': loot.gold,
          'Elixir Loot Remaining': loot.elixir,
          'Troop Housing Used': m.armySize,
        });
        break;
      }
      case 'info': {
        const b = this.selectedBuilding();
        if (!b) break;
        this.view('View Building Details', {
          'Entry Point': 'Building Details Modal',
          ...this.buildingProps(b),
          ...this.goldUpgradeProps(this.upgradeQuote(b)),
          'Free Builders Count': this.freeBuilders,
        });
        break;
      }
      case 'achievements': {
        this.awardsTab = undefined;
        const starter = starterPassView(m);
        this.view('View Awards', {
          'Awards Badge Count': ctx.awardsReady,
          'Trophy Count': m.state.trophies,
          'Ready Achievements Count': achievementView(m).ready,
          'Ready Challenges Count': starter.active ? starter.ready : undefined,
          'Starter Pass Points Earned': starter.active ? starter.points : undefined,
        });
        break;
      }
      case 'starter': {
        const starter = starterPassView(m);
        this.view('View Challenges', {
          'Ready Challenges Count': starter.ready,
          'Rewards Claimed Count': starter.claimed,
          'Starter Pass Points Earned': starter.points,
          'Starter Pass Points Total': starter.target,
        });
        break;
      }
      case 'builders':
        this.view('View Builders', {
          'Free Builders Count': this.freeBuilders,
          'Total Builders Count': m.builders,
          'Active Jobs Count': builderMenu(m).jobs.length,
        });
        break;
      case 'battle-log':
        this.view('View Log', {
          // The Log button never carries a notification badge.
          'Has Notification Badge': false,
          'Attacks Recorded Count': m.state.raidLog?.length ?? 0,
          'Compatible Recordings Count': this.compatibleRecordings(),
        });
        break;
      case 'help':
        this.guideTopic = undefined;
        this.view('View Village Guide', { 'Town Hall Level': m.townhallLevel });
        break;
      case 'layouts':
        this.view('View Village Layouts', { 'Town Hall Level': m.townhallLevel });
        break;
      case 'settings':
        this.settingsChanged = false;
        break;
    }
  }

  // ---------------------------------------------------------------- actions
  beforeAction(action: string, ctx: HudContext): Before {
    const [verb, arg = ''] = action.split(':');
    const m = this.m;
    const el = ctx.source;
    const src: SourceInfo | null = el
      ? {
          modal: !!el.closest('#modal-root'),
          drawer: !!el.closest('#drawer'),
          context: !!el.closest('#context'),
          hud: !!el.closest('#hud'),
          leftTools: !!el.closest('.left-tools'),
          attackButton: !!el.closest('.attack-btn'),
          portrait: el.hasAttribute('data-add') && !el.hasAttribute('data-action'),
          badge: !!el.querySelector('.notification'),
          label: el.getAttribute('aria-label') ?? '',
          tileName: el.closest('.shop-tile')?.querySelector('h3')?.textContent?.trim() || undefined,
        }
      : null;
    this.buffering = true;
    const before: Before = {
      verb,
      src,
      arg,
      ctx,
      phase: this.phase(),
      battle: m.battle ?? null,
      editing: !!m.editing,
      selected: this.selectedBuilding(),
      gold: m.state.gold,
      elixir: m.state.elixir,
      troops: this.troopCounts(),
      housing: m.armySize,
      tab: ctx.shopTab,
      card: m.battle ? this.activeCard()?.name : undefined,
    };
    switch (verb) {
      case 'build': {
        const kind = arg as keyof typeof BUILDINGS;
        if (BUILDINGS[kind]) {
          const count = m.countOf(kind);
          const price = buildPrice(kind, count);
          before.price = {
            resource: price.resource,
            cost: price.cost,
            count,
            limit: m.maxCount(kind),
            sufficient: m.state[price.resource] >= price.cost,
          };
        }
        break;
      }
      case 'builder-hut': {
        const count = m.countOf('builder');
        const price = buildPrice('builder', count);
        before.price = {
          resource: price.resource,
          cost: price.cost,
          count,
          limit: m.maxCount('builder'),
          sufficient: m.state.gems >= price.cost,
        };
        break;
      }
      case 'upgrade':
        before.upgrade = this.upgradeQuote(m.state.buildings.find((b) => b.id === Number(arg)));
        break;
      case 'campaign-continue':
        before.campaignNext = campaignView(m).next;
        break;
      case 'raid-again':
      case 'home':
      case 'replay':
        before.result = battleResultView(m);
        break;
      case 'campaign':
        if (src?.attackButton) this.campaignEntry = 'Home Attack Button';
        break;
      case 'campaign-army':
        this.armyEntry = 'Campaign Manage Army';
        break;
      case 'army': {
        const label = src?.label ?? '';
        if (/^Manage Army/i.test(label)) this.armyEntry = 'Home Village Manage Army';
        else if (/^Train/i.test(label)) this.armyEntry = 'Home Village Train Button';
        break;
      }
      case 'attack':
        if (ctx.panel === 'campaign-scout') this.battleEntry = 'Scout Village';
        break;
    }
    return before;
  }

  afterAction(action: string, b: Before, ctx: HudContext) {
    try {
      this.actOn(b);
      this.trackAction(b, ctx);
    } catch {
      // Analytics must never break the game.
    }
    this.buffering = false;
    const views = this.buffered;
    this.buffered = [];
    for (const send of views) send();
    void action;
  }

  /** The plan's "Act On ..." events: which control was used in each modal or panel. */
  private actOn(b: Before) {
    const { verb, arg, ctx, src } = b;
    if (!src) return;
    const send = (event: string, action: string | undefined, extra: EventProperties = {}) => {
      if (action) track(event, { Action: action, ...extra });
    };
    if (src.modal) {
      switch (ctx.panel) {
        case 'campaign-scout':
          send(
            'Act On Scout Village',
            { close: 'Close', campaign: 'Back to campaign', attack: 'Attack' }[verb],
          );
          return;
        case 'settings':
          send('Act On Settings', verb === 'close' ? 'Close' : undefined);
          return;
        case 'info':
          send('Act On Building Details', { close: 'Close', upgrade: 'Upgrade' }[verb], {
            'Entry Point': 'Building Details Modal',
          });
          return;
        case 'campaign':
          send(
            'Act On Campaign',
            {
              close: 'Close',
              'campaign-army': 'Manage army',
              practice: 'Practice your defense',
              ladder: 'Ladder match',
              'campaign-continue': 'Continue',
              attack: 'Attack',
            }[verb],
          );
          return;
        case 'achievements':
          send(
            'Act On Awards',
            verb === 'close'
              ? 'Close'
              : verb === 'achievement-jump'
                ? arg === 'bonus'
                  ? 'Star Bonus'
                  : 'Achievements'
                : verb === 'starter'
                  ? 'Challenges'
                  : undefined,
          );
          return;
        case 'battle-log':
          send(
            'Act On Battle Log',
            {
              close: 'Close',
              'replay-import': 'Open shared replay',
              practice: 'Practice your defense',
            }[verb],
          );
          return;
        case 'builders':
          send(
            'Act On Builders',
            {
              close: 'Close',
              buildings: 'Browse all buildings',
              'builder-hut': 'More builders',
              'builder-option': 'Suggested upgrade',
            }[verb],
          );
          return;
        case 'help':
          send(
            'Act On Village Guide',
            verb === 'close'
              ? 'Close'
              : verb === 'tutorial'
                ? 'Return to village'
                : verb === 'help-jump'
                  ? GUIDE_LABEL[arg]
                  : undefined,
          );
          return;
      }
      return;
    }
    if (src.drawer) {
      if (ctx.drawer === 'shop')
        send(
          'Act On Shop',
          verb === 'close-drawer'
            ? 'Close'
            : verb === 'tab'
              ? arg
              : verb === 'build' || verb === 'treasure-pack'
                ? 'Buy'
                : undefined,
        );
      else if (ctx.drawer === 'army') {
        const portrait = src.portrait;
        send(
          'Act On Army',
          portrait
            ? 'Troop portrait'
            : verb === 'army-jump'
              ? capitalize(arg)
              : {
                  'close-drawer': 'Close',
                  heroes: 'Heroes',
                  progression: 'Progression',
                  'army-presets': 'Quick armies',
                  retrain: 'Last army',
                  research: 'Research',
                  practice: 'Practice',
                  'clear-army': 'Clear army',
                  ...TROOP_CHANGE,
                }[verb],
        );
      }
      return;
    }
    if (src.context && b.selected && !b.editing) {
      send(
        'Act On Building Details',
        {
          info: 'Info',
          move: 'Move',
          upgrade: 'Upgrade',
          'magic-items': 'Items',
          progression: 'Progression',
          cancel: 'Close',
        }[verb],
        { 'Entry Point': 'Building Action Bar' },
      );
      return;
    }
    if (verb === 'goblin-raid' || verb === 'skip-tutorial') {
      send('Act On Raid Tutorial Prompt', verb === 'goblin-raid' ? 'Watch' : 'Skip');
      return;
    }
    if (b.editing && src.hud)
      send(
        'Act On Village Editor',
        {
          'zoom-in': 'Zoom In',
          recenter: 'Recenter',
          'zoom-out': 'Zoom Out',
          undo: 'Undo',
          redo: 'Redo',
          layouts: 'Layouts',
          'edit-done': 'Done',
        }[verb],
      );
  }

  private trackAction(b: Before, ctx: HudContext) {
    const m = this.m;
    const { verb, arg } = b;
    const src = b.src;
    switch (verb) {
      case 'campaign':
        if (b.ctx.panel === 'campaign-scout')
          track('Return To Campaign', {
            ...this.stageProps(b.ctx.scoutedStage),
            'Troop Housing Used': m.armySize,
          });
        else if (src?.leftTools) track('View Map', { 'Has Notification Badge': src.badge });
        break;
      case 'achievements': {
        if (src && !src.leftTools && /chief level|trophies/i.test(src.label))
          track('View Player Profile', {
            'Player Level': m.chiefLevel,
            'Trophy Count': m.state.trophies,
          });
        break;
      }
      case 'resource-shop':
        if ((arg === 'gold' || arg === 'elixir') && !b.battle)
          track('Add Resources', {
            'Resource Type': capitalize(arg),
            'Resource Balance': m.state[arg],
            'Resource Capacity': m.resourceCap(arg),
          });
        break;
      case 'zoom-in':
      case 'zoom-out':
      case 'recenter':
        if (!b.battle && !m.replay)
          track('Adjust Village Camera', {
            'Camera Action': { 'zoom-in': 'Zoom In', 'zoom-out': 'Zoom Out', recenter: 'Recenter' }[
              verb
            ],
            'Entry Point': b.editing ? 'Village Editor' : 'Home Village',
          });
        break;
      case 'buildings':
        if (b.ctx.panel === 'builders')
          track('Browse All Buildings', {
            'Free Builders Count': this.freeBuilders,
            'Active Jobs Count': builderMenu(m).jobs.length,
          });
        break;
      case 'builder-hut':
        if (b.price)
          track('Buy Builder Hut', {
            'Cost Amount': b.price.cost,
            'Currency Type': 'Gems',
            'Has Sufficient Currency': b.price.sufficient,
            'Gem Balance': m.state.gems,
            'Builder Huts Count': b.price.count,
            'Builder Huts Limit': b.price.limit,
          });
        break;
      case 'builder-option': {
        if (b.ctx.panel !== 'builders') break;
        const [kind, level] = arg.split(',');
        const menu = builderMenu(m);
        const rank = menu.suggested.findIndex((o) => o.kind === kind && o.level === Number(level));
        // The option may have just started; read it from the menu as it was offered.
        const option =
          menu.suggested[rank] ??
          [...menu.suggested, ...menu.other].find(
            (o) => o.kind === kind && o.level === Number(level),
          );
        if (!option || rank < 0) break;
        track('Select Suggested Upgrade', {
          'Building Name': BUILDINGS[option.kind]?.name ?? option.kind,
          'Upgrade Type': option.level === 0 ? 'New Construction' : 'Level Upgrade',
          'Building Level': option.level,
          'Cost Amount': option.cost,
          'Currency Type': capitalize(option.resource),
          'Upgrade Duration (m)': Math.round(option.seconds / 60),
          'Suggestion Rank': rank + 1,
        });
        break;
      }
      case 'build':
        if (b.price && b.ctx.drawer === 'shop') {
          if (m.placement) this.shopBought = true;
          track('Buy Building', {
            'Building Name': BUILDINGS[arg as keyof typeof BUILDINGS]?.name ?? arg,
            'Building Count': b.price.count,
            'Building Limit': b.price.limit,
            'Cost Amount': b.price.cost,
            'Currency Type': capitalize(b.price.resource),
            'Has Sufficient Currency': b.price.sufficient,
          });
        }
        break;
      case 'treasure-pack': {
        const [resource, share] = arg.split(',');
        if (resource !== 'gold' && resource !== 'elixir' && resource !== 'dark') break;
        const quote = m.resourcePack(resource, Number(share) as 10 | 50 | 100);
        track('Buy Treasure Pack', {
          'Pack Name': src?.tileName,
          'Resource Type': resource === 'dark' ? 'Dark Elixir' : capitalize(resource),
          'Resource Amount': quote.amount,
          'Cost Amount': quote.gems,
          'Currency Type': 'Gems',
          'Has Sufficient Currency': m.state.gems >= quote.gems,
        });
        break;
      }
      case 'tab':
        if (b.ctx.drawer === 'shop' && arg !== b.tab)
          track('Filter Shop Items', { 'Shop Category': arg, 'Previous Shop Category': b.tab });
        break;
      case 'battle-speed':
        if (b.battle && !b.battle.finished)
          track('Change Battle Speed', { 'Battle Speed Multiplier': Number(m.battleSpeed) });
        break;
      case 'sound':
      case 'music':
      case 'hero-ability-auto':
      case 'haptics':
      case 'motion':
      case 'battery': {
        const s = m.state.settings;
        const enabled = {
          sound: s.sound,
          music: s.music,
          'hero-ability-auto': !s.manualHeroAbilities,
          haptics: s.haptics !== false,
          motion: !!m.reducedMotion,
          battery: !!s.batterySaver,
        }[verb];
        this.settingsChanged = true;
        track('Change Setting', {
          'Setting Name': SETTING_NAMES[verb].name,
          'Setting Category': SETTING_NAMES[verb].category,
          'Is Enabled': enabled,
        });
        break;
      }
      case 'train':
      case 'train-five':
      case 'train-fill':
      case 'remove-troop':
      case 'remove-all-troop': {
        if (!TROOPS[arg as keyof typeof TROOPS]) break;
        const after = this.troopCounts()[arg] ?? 0;
        const changed = Math.abs(after - (b.troops[arg] ?? 0));
        if (!changed) break;
        const portrait = !!src?.portrait;
        track('Change Troop Count', {
          'Troop Name': TROOPS[arg as keyof typeof TROOPS].name,
          'Change Action': portrait ? 'Portrait Tap' : TROOP_CHANGE[verb],
          'Quantity Changed': changed,
          'Troop Housing Used': m.armySize,
        });
        break;
      }
      case 'clear-army':
        track('Clear Army', { 'Troop Housing Used': b.housing });
        break;
      case 'retrain':
        track('Load Last Army', { 'Troop Housing Used': m.armySize });
        break;
      case 'close':
        this.trackClose(b.ctx.panel, b);
        break;
      case 'close-drawer':
        this.trackClose(b.ctx.drawer, b);
        break;
      case 'cancel':
        if (src?.context && b.selected && !b.editing)
          track('Close Building Details', {
            'Entry Point': 'Building Action Bar',
            ...this.buildingProps(b.selected),
          });
        break;
      case 'collect':
        track('Collect Resources', {
          'Gold Collected': Math.max(0, m.state.gold - b.gold),
          'Elixir Collected': Math.max(0, m.state.elixir - b.elixir),
        });
        break;
      case 'campaign-continue':
        if (b.campaignNext !== null && b.campaignNext !== undefined)
          track('Continue Campaign', {
            'Raid Name': NATIVE_CAMPAIGN[b.campaignNext]?.name,
            'Campaign Stars Earned': this.campaignStars(),
          });
        break;
      case 'campaign-army':
        track('Manage Army', {
          'Entry Point': 'Campaign',
          'Campaign Stars Earned': this.campaignStars(),
        });
        break;
      case 'army': {
        const label = src?.label ?? '';
        if (/^Manage Army/i.test(label))
          track('Manage Army', {
            'Entry Point': 'Home Village',
            'Campaign Stars Earned': this.campaignStars(),
          });
        else if (/^Train/i.test(label))
          track('Open Troop Training', {
            'Troop Housing Used': m.armySize,
            'Troop Housing Capacity': m.capacity,
          });
        break;
      }
      case 'home':
        if (b.phase === 'scouting' && b.battle)
          track('Leave Battle', {
            'Raid Name': this.raidName(b.battle),
            'Stars Earned': b.battle.stars,
            'Destruction Percentage': Math.round(b.battle.destruction),
            'Has Deployed Units': false,
          });
        else if (b.phase === 'result' && b.result && src?.modal)
          track('Return To Village', {
            'Entry Point': 'Battle Result',
            'Raid Name': b.result.name,
            'Stars Earned': b.result.result.stars,
          });
        break;
      case 'end':
        // The Surrender confirmation ends a battle in progress.
        if (b.phase === 'live' && b.battle && m.battle?.finished)
          track('Leave Battle', {
            'Raid Name': this.raidName(b.battle),
            'Stars Earned': m.battle.stars,
            'Destruction Percentage': Math.round(m.battle.destruction),
            'Has Deployed Units': true,
          });
        break;
      case 'tutorial':
        if (b.ctx.panel === 'help') track('Return To Village', { 'Entry Point': 'Village Guide' });
        break;
      case 'raid-again':
        if (b.result) {
          const battle = b.battle;
          const loot =
            battle && !battle.practice && !battle.ladder
              ? campaignStageView(m, battle.index).hasLoot
              : undefined;
          this.battleEntry = 'Battle Result';
          track('Repeat Attack', {
            'Raid Name': b.result.name,
            'Stars Earned': b.result.result.stars,
            'Has Loot Remaining': battle?.catalog === 'goblin-v1' ? loot : undefined,
          });
        }
        break;
      case 'replay':
        if (b.phase === 'result' && b.result)
          track('Watch Replay', {
            'Raid Name': b.result.name,
            'Stars Earned': b.result.result.stars,
          });
        break;
      case 'replay-import':
        if (b.ctx.panel === 'battle-log')
          track('Open Shared Replay', {
            'Compatible Recordings Count': this.compatibleRecordings(),
          });
        break;
      case 'move': {
        const building = m.state.buildings.find((x) => x.id === Number(arg));
        track('Move Building', {
          ...this.buildingProps(building),
          'Entry Point': b.editing ? 'Village Editor' : 'Building Action Bar',
        });
        break;
      }
      case 'info':
        if (src?.context && b.selected) track('View Building Info', this.buildingProps(b.selected));
        break;
      case 'progression':
        if (src?.context && b.selected)
          track('View Building Progression', this.buildingProps(b.selected));
        break;
      case 'upgrade': {
        const q = b.upgrade;
        if (!q) break;
        track('Upgrade Building', {
          'Entry Point': src?.modal ? 'Building Details Modal' : 'Building Action Bar',
          'Building Name': q.name,
          'Building Level': q.level,
          'Upgrade Duration (m)': Math.round(q.seconds / 60),
          ...(q.resource === 'gold'
            ? { 'Upgrade Cost Gold': q.cost, 'Has Sufficient Gold': b.gold >= q.cost }
            : {}),
        });
        break;
      }
      case 'undo':
      case 'redo':
        if (b.editing) track('Step Edit History', { 'History Direction': capitalize(verb) });
        break;
      case 'edit-done':
        if (b.editing) {
          let moved = 0;
          for (const building of m.state.buildings) {
            const start = this.editLayout.get(building.id);
            if (start !== undefined && start !== `${building.x},${building.y}`) moved++;
          }
          track('Leave Village Editor', {
            'Duration (s)': Math.round((Date.now() - this.editStartedAt) / 1000),
            'Buildings Moved Count': moved,
          });
        }
        break;
      case 'goblin-raid': {
        const step = b.ctx.coachStep;
        setUserProperties({ 'Practice Raid Watched Date': new Date().toISOString() });
        track('Watch Practice Raid', {
          'Tutorial Step Name': step >= 0 ? b.ctx.coachTitles[step] : undefined,
          'Tutorial Step Number': step >= 0 ? step + 1 : undefined,
        });
        break;
      }
      case 'skip-tutorial': {
        const step = b.ctx.coachStep;
        track('Skip Tutorial Step', {
          'Tutorial Step Name': step >= 0 ? b.ctx.coachTitles[step] : undefined,
          'Tutorial Step Number': step >= 0 ? step + 1 : undefined,
        });
        break;
      }
      case 'attack': {
        const index = Number(arg);
        if (b.ctx.panel === 'campaign') {
          const row = campaignStageView(m, index);
          track('Select Raid', {
            'Raid Name': row.stage.name,
            'Raid Number': index + 1,
            'Raid Status': row.state,
            'Stars Earned': row.score,
            'Gold Loot Remaining': row.loot.gold,
            'Elixir Loot Remaining': row.loot.elixir,
          });
        }
        // The raid launches from the Scout village Attack button, or straight from the
        // campaign card when the army is already prepared. Both are a started attack.
        if (
          (b.ctx.panel === 'campaign-scout' || b.ctx.panel === 'campaign') &&
          !b.battle &&
          m.battle
        ) {
          const loot = m.battle.availableLoot;
          const room = m.battle.lootRoom;
          trackMilestoneUserProperties('Start Attack');
          track('Start Attack', {
            ...this.stageProps(index),
            'Gold Loot Remaining': loot?.gold,
            'Elixir Loot Remaining': loot?.elixir,
            'Troop Housing Used': b.housing,
            'Has Excess Loot':
              loot && room ? loot.gold > room.gold || loot.elixir > room.elixir : undefined,
          });
        }
        break;
      }
      case 'practice':
      case 'ladder': {
        const entry =
          b.ctx.panel === 'campaign'
            ? 'Campaign'
            : b.ctx.panel === 'battle-log'
              ? 'Battle Log'
              : b.ctx.drawer === 'army'
                ? 'Army Panel'
                : undefined;
        if (!entry) break;
        const ladder = verb === 'ladder' ? m.ladderPreview.match : undefined;
        track('Select Battle Mode', {
          'Battle Mode': verb === 'ladder' ? 'Ladder Match' : 'Practice Defense',
          'Entry Point': entry,
          'Opponent Trophies': ladder?.opponent,
          'Trophy Gain Potential': ladder?.win,
          'Trophy Loss Potential': ladder?.loss,
        });
        break;
      }
      case 'help-jump':
        if (b.ctx.panel === 'help' && GUIDE_LABEL[arg]) {
          track('Select Guide Topic', {
            'Guide Topic': GUIDE_LABEL[arg],
            'Previous Guide Topic': this.guideTopic,
            'Town Hall Level': m.townhallLevel,
          });
          this.guideTopic = GUIDE_LABEL[arg];
        }
        break;
      case 'achievement-jump':
        if (b.ctx.panel === 'achievements') {
          const tab = arg === 'bonus' ? 'Star Bonus' : 'Achievements';
          track('Select Awards Tab', {
            'Awards Tab': tab,
            'Previous Awards Tab': this.awardsTab,
            'Ready Achievements Count': achievementView(m).ready,
          });
          this.awardsTab = tab;
        }
        break;
      case 'scout-inspect':
        if (b.battle)
          track('Toggle Inspect Mode', {
            'Raid Name': this.raidName(b.battle),
            'Is Enabled': !m.deploymentSelected,
          });
        break;
      case 'troop':
      case 'spell':
      case 'hero-select': {
        if (!b.battle || m.replay) break;
        const card = this.activeCard();
        if (!card || card.name === b.card) break;
        track('Select Army Card', {
          'Card Name': card.name,
          'Card Type': card.type,
          'Cards Remaining Count': card.remaining,
        });
        break;
      }
    }
    void ctx;
  }

  private trackClose(what: string | null, b: Before) {
    const m = this.m;
    switch (what) {
      case 'campaign-scout':
        track('Close Scout Village', this.stageProps(b.ctx.scoutedStage));
        break;
      case 'settings':
        track('Close Settings', { 'Has Changed Settings': this.settingsChanged });
        break;
      case 'info':
        track('Close Building Details', {
          'Entry Point': 'Building Details Modal',
          ...this.buildingProps(b.selected),
        });
        break;
      case 'campaign':
        track('Close Campaign', { 'Campaign Stars Earned': this.campaignStars() });
        break;
      case 'achievements': {
        const starter = starterPassView(m);
        track('Close Awards', {
          'Ready Achievements Count': achievementView(m).ready,
          'Ready Challenges Count': starter.active ? starter.ready : undefined,
        });
        break;
      }
      case 'battle-log':
        track('Close Battle Log', { 'Attacks Recorded Count': m.state.raidLog?.length ?? 0 });
        break;
      case 'builders':
        track('Close Builders', {
          'Free Builders Count': this.freeBuilders,
          'Active Jobs Count': builderMenu(m).jobs.length,
        });
        break;
      case 'help':
        track('Close Village Guide', { 'Guide Topic': this.guideTopic });
        break;
      case 'shop':
        track('Close Shop', { 'Shop Category': b.tab, 'Has Bought Building': this.shopBought });
        break;
      case 'army':
        track('Close Army', {
          'Troop Housing Used': m.armySize,
          'Has Changed Army': JSON.stringify(this.troopCounts()) !== this.armyAtOpen,
        });
        break;
    }
  }

  /** The battle card selected now: troop, spell or hero. */
  private activeCard(): { name: string; type: string; remaining: number } | undefined {
    const m = this.m;
    if (!m.battle) return undefined;
    if (m.activeSpell)
      return {
        name: SPELLS[m.activeSpell].name,
        type: 'Spell',
        remaining: m.battle.spells[m.activeSpell] ?? 0,
      };
    if (m.activeHeroKind)
      return { name: HERO_SOURCE[m.activeHeroKind], type: 'Hero', remaining: 1 };
    if (m.activeHero) return { name: HERO_SOURCE.king, type: 'Hero', remaining: 1 };
    if (m.troopSelected)
      return {
        name: TROOPS[m.activeTroop].name,
        type: 'Troop',
        remaining: m.troopRemaining(m.activeTroop),
      };
    return undefined;
  }

  // ---------------------------------------------------------------- non-action inputs
  /** A volume slider was released at a new level. */
  volumeChanged(id: string, percent: number) {
    track('Adjust Volume', {
      'Setting Name': id === 'effects-volume' ? 'Sound Effects' : 'Music',
      'Volume Percentage': Math.round(percent),
    });
    this.settingsChanged = true;
  }

  /** The army search was committed (Enter or leaving the field). */
  armySearched(query: string, results: number) {
    const q = query.trim();
    if (!q) return;
    track('Search Army Units', { 'Search Query': q.slice(0, 40), 'Results Count': results });
  }

  armyFiltered(id: string, value: string, label: string) {
    track('Filter Army Units', {
      'Filter Name': id === 'army-show' ? 'Unit Category' : 'Unit Family',
      'Filter Value': label || value,
    });
  }

  campaignJumped(index: number) {
    const stage = NATIVE_CAMPAIGN[index];
    if (stage) track('Jump To Village', { 'Raid Name': stage.name, 'Raid Number': index + 1 });
  }

  /** A Shop card was picked up for placement, by a tap or a drag. */
  buildingPickedUp(kind: keyof typeof BUILDINGS, dragged: boolean) {
    track('Pick Up Building', {
      'Building Name': BUILDINGS[kind]?.name ?? kind,
      'Interaction Method': dragged ? 'Drag' : 'Tap',
      'Building Count': this.m.countOf(kind),
    });
  }

  /**
   * Deployments happen on the canvas, through the model. Wrap its deploy methods
   * on this instance so every successful placement is tracked once.
   */
  instrumentDeployments() {
    const m = this.m;
    const methods = m as unknown as Record<string, (...args: unknown[]) => unknown>;
    const wrap = (name: 'deploy' | 'deployMany' | 'castSpell') => {
      const original = methods[name].bind(m);
      methods[name] = (...args: unknown[]) => {
        const card = m.replay ? undefined : this.activeCard();
        const battle = m.battle;
        const result = original(...args);
        if (card && battle && (typeof result === 'number' ? result > 0 : !!result)) {
          try {
            const after = this.activeCard();
            const remaining =
              card.type === 'Hero'
                ? 0
                : after?.name === card.name
                  ? after.remaining
                  : Math.max(0, card.remaining - (typeof result === 'number' ? result : 1));
            track('Deploy Unit', {
              'Raid Name': this.raidName(battle),
              'Card Name': card.name,
              'Card Type': card.type,
              'Cards Remaining Count': remaining,
            });
          } catch {
            /* ignore */
          }
        }
        return result;
      };
    };
    wrap('deploy');
    wrap('deployMany');
    wrap('castSpell');
  }
}
