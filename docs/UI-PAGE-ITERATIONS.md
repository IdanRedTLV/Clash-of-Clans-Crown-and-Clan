# Page-by-page UI alignment iterations

This is the durable queue for the one-page-at-a-time continuation of the
[UI control audit](UI-CONTROL-AUDIT.md). Each iteration opens one surface,
checks all of its controls, labels, state feedback, reachability and phone /
landscape layout, makes any necessary corrections, runs focused verification,
and records the commit. Conditional states of the same page are part of that
page's review. A page that only passed the earlier broad inventory is still
pending in this more detailed pass.

Evidence comes from the existing [REA findings](REA-FIDELITY-AUDIT.md) and the
web simulation. Requirements and state behavior are grounded in retained data;
visual treatments and wording remain an authored Crown & Clan interface. No
unverified native screen is described as an exact match.

## Queue

| # | Surface | Status |
| --- | --- | --- |
| 01 | Home village HUD (profile, Town Hall, builders, currency, navigation, camera, Collect, Shop, Army, Attack) | Complete |
| 02 | First-session coach and tutorial overlay | Complete |
| 03 | Shop drawer — all seven category tabs and purchase/merge tile states | Complete |
| 04 | Army drawer — every troop/spell family, filters, shortcuts and preparation states | Pending |
| 05 | Selected building controls — all building kinds, upgrade and mode states | Pending |
| 06 | Obstacle and decoration context controls | Pending |
| 07 | Placement and move previews, cancel/error states | Pending |
| 08 | Edit village mode, wall rows, undo/redo | Pending |
| 09 | Buildings list | Pending |
| 10 | Building details | Pending |
| 11 | Builders | Pending |
| 12 | Town Hall progression | Pending |
| 13 | Laboratory | Pending |
| 14 | Troop details | Pending |
| 15 | Spell details | Pending |
| 16 | Quick armies | Pending |
| 17 | Cookbook | Pending |
| 18 | Recipe confirmation | Pending |
| 19 | Defense merge details | Pending |
| 20 | Defense merge review | Pending |
| 21 | Hero Hall | Pending |
| 22 | Hero Equipment / Blacksmith | Pending |
| 23 | Pet House | Pending |
| 24 | Hero's Journey | Pending |
| 25 | Helper Hut | Pending |
| 26 | Crafting Station | Pending |
| 27 | Magic items | Pending |
| 28 | Weekly Deals | Pending |
| 29 | Epic Equipment | Pending |
| 30 | Treasury | Pending |
| 31 | Treasure purchase confirmation | Pending |
| 32 | Resource shortfall confirmation | Pending |
| 33 | Achievements / Star Bonus | Pending |
| 34 | Starter Pass | Pending |
| 35 | Campaign | Pending |
| 36 | Scout village preview | Pending |
| 37 | Practice siege cargo | Pending |
| 38 | Battle scouting HUD | Pending |
| 39 | Live battle / deployment HUD | Pending |
| 40 | Surrender confirmation | Pending |
| 41 | Battle results | Pending |
| 42 | Battle Log | Pending |
| 43 | Replay transport | Pending |
| 44 | Saved layouts | Pending |
| 45 | Settings | Pending |
| 46 | Backup import review | Pending |
| 47 | How to play | Pending |
| 48 | Startup, recovery and offline/update prompts | Pending |

## Iteration log

### 01 — Home village HUD

The previous gallery showed tiny capacity captions, an ambiguous help chip, and
an Army management launcher that was difficult to identify when the scrollable
roster filled the screen. This pass keeps Town Hall information in the profile
on compact viewports, names the trophy/achievement and guide destinations,
labels the Campaign Map, and makes the existing Army button explicitly
**Manage** with its actual housing count. Resource capacity captions are larger
and high balances are fitted without abbreviating or changing their values.
The builder status highlights a fully occupied workforce. Collect has a stable
ready/waiting/storage-blocked indicator and accessible description calculated
from completed producers and real free storage, including partial collection.
The button remains actionable when blocked so the model can explain why.
The camera, Shop, Attack, troop cards and their established touch targets retain
their existing behavior; the profile, all HUD launch points and collection
transition were included in the page review.

**Verified:** five targeted unit tests; 12 Chromium browser regressions,
including starter/developed HUD geometry at all 19 existing viewport sizes,
large wallet text and Army entry at four sizes, live collection and blocked
storage, resource meter updates, Army shortcuts, and portrait/landscape touch
probes. TypeScript and documentation links passed. The focused screenshots
are in `output/ui-page-iterations/01-village/`. No new source assets or
simulation rules were added. The production build was not rerun for this
individual iteration. Commit: `Refine village HUD labels and collection feedback`.

**Next:** 02 — First-session coach and tutorial overlay.


### 02 — First-session coach and tutorial overlay

Reviewed all five instructions and the opening practice raid against the
existing save-derived progress predicates and [REA first-session evidence](REA-FIDELITY-AUDIT.md#first-session-builders-huts).
The retained reference does not establish the original opening dialogue or
scene sequence. This pass improves the web coach rather than copying one.

- The first step identifies the opening raid as a risk-free practice preview.
  Watch and Skip retain clear touch targets, and playback speed, status, and
  Back to village remain functional. The keyboard focus moves into the preview
  on Watch and onto the next coach target on return.
- Each of the five steps exposes its current progress, instruction and Skip
  action. A persistent announcement communicates step changes without repeating
  them every live HUD update. Skip restores focus to the village guide and
  remains dismissed after reload.
- Collect directs the player to the actual Collect action, while the build
  step follows the visible Shop purchase or the All category. A placement
  preview explains placement on clear ground and cancellation without drawing a misleading
  button ring. The Army step targets the always-visible Manage action instead
  of a Train card that can scroll off the screen. Inside Army it highlights
  an available Add/Remove action or the category; full camps and a zero-star
  raid's Last army recovery have appropriate copy. Closing a drawer restores
  the next village instruction.
- Rings are limited to visible, enabled controls, follow catalog scrolling,
  and are suppressed behind a modal or during a map placement. Small portrait
  and short landscape layouts keep the opening Watch/Skip controls legible
  and separate from the resource counters. Imported villages with Dark Elixir
  have room for the fourth wallet row. Collection notifications use the
  existing HUD placement algorithm with the active coach and target protected.

**Verified:** 13 distinct focused Chromium browser cases, including the full
first raid and rearm/reload flows, both startup raid shapes, five viewport
sizes, safe insets and enlarged text, Shop scroll/placement/Army capacity and
zero-star recovery, and battle/coach notification geometry. Five unit checks,
TypeScript and documentation links passed. Final screenshots are in
`output/ui-page-iterations/02-coach-final/`. The production build was not rerun
for this individual iteration. Commit: `Refine onboarding coach and target feedback`.

**Next:** 03 — Shop drawer, all seven category tabs.


### 03 — Shop drawer

All seven categories (All, Resources, Army, Defenses, Traps, Decorations and
Treasure) were examined in a starter village and at Town Hall 18 with empty
wallets. The catalog was checked against the local model and the retained
[facility progression](FACILITY-PROGRESSION.md), [decoration](DECORATIONS.md),
[merge](REA-FIDELITY-AUDIT.md) and [gem purchase](GEM-PURCHASES.md) evidence.
The review covers the drawer header, Close, every card and its purchase or
review control, category navigation, and the footer. Changes:

- All price buttons now share one bottom baseline within each category, with
  stable name/count rows and a compact side-by-side layout on short screens.
  The original baseline had up to six distinct price-button bottoms.
- The displayed count and quoted currency remain visible. Locked, at-limit,
  busy-builder, insufficient-storage and insufficient-wallet states are
  differentiated; short-resource amounts that can be covered with a gem offer
  remain reviewable. Impossible purchases are disabled. Only truly available
  buildings advertise drag-to-place. Merged defenses keep their review button,
  and retained defenses from older saves show their actual placed count rather
  than an obsolete Town Hall unlock requirement.
- Decorations retain free replacement of stashed items and do not require a
  builder; their wallet and storage states are distinguished. Treasure cards
  identify the resource explicitly, show the quoted gain and gem price, and
  clarify insufficient space or Gems without silently spending either.
- Category switches start at their own scroll position and remember that
  position while the Shop remains open. Each currency shortcut reveals its
  relevant Treasure group, and builder suggestions reveal the requested
  building rather than leaving the player at an unrelated catalog position.

**Verified:** five focused state unit tests. Seventy category/viewport samples
across 320×568, 390×844, 568×320, 844×390 and 1440×960, covering 1,165 tile
layout checks and 70 unique actions (45 construction, four merge reviews,
12 decorations, nine resource packs); all sampled price bottoms align exactly,
with no clipped price or vertical scroll. Each unique action's displayed quote,
name, count/requirement and availability were also compared against the live
model in the starter and late-game fixtures. 29 distinct focused Chromium browser checks cover
resource purchase and cancellation, category scroll, merge requirements and
return, keyboard selection, builder shortcuts, coach, decorations and
pointer/touch pickup and placement. TypeScript and documentation links passed.
The before/after screenshots and tile inventories are in
`output/ui-page-iterations/03-shop/`. No native asset extraction or simulation
change was performed; the presentation and short labels are authored for the
web interface. The production build was not rerun for this individual iteration.
Commit: `Refine Shop catalog states and category navigation`.

**Next:** 04 — Army drawer, all troop/spell catalog categories and controls.
