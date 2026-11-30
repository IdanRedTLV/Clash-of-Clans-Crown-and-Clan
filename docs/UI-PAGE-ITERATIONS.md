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
| 04 | Army drawer — every troop/spell family, filters, shortcuts and preparation states | Complete |
| 05 | Selected building controls — all building kinds, upgrade and mode states | Complete |
| 06 | Obstacle and decoration context controls | Complete |
| 07 | Placement and move previews, cancel/error states | Complete |
| 08 | Edit village mode, wall rows, undo/redo | Complete |
| 09 | Buildings list | Complete |
| 10 | Building details | Complete |
| 11 | Builders | Complete |
| 12 | Town Hall progression | Complete |
| 13 | Laboratory | Complete |
| 14 | Troop details | Complete |
| 15 | Spell details | Complete |
| 16 | Quick armies | Complete |
| 17 | Cookbook | Complete |
| 18 | Recipe confirmation | Complete |
| 19 | Defense merge details | Complete |
| 20 | Defense merge review | Complete |
| 21 | Hero Hall | Complete |
| 22 | Hero Equipment / Blacksmith | Complete |
| 23 | Pet House | Complete |
| 24 | Hero's Journey | Complete |
| 25 | Helper Hut | Complete |
| 26 | Crafting Station | Complete |
| 27 | Magic items | Complete |
| 28 | Weekly Deals | Complete |
| 29 | Epic Equipment | Complete |
| 30 | Treasury | Complete |
| 31 | Treasure purchase confirmation | Complete |
| 32 | Resource shortfall confirmation | Complete |
| 33 | Achievements / Star Bonus | Complete |
| 34 | Starter Pass | Complete |
| 35 | Campaign | Complete |
| 36 | Scout village preview | Complete |
| 37 | Practice siege cargo | Complete |
| 38 | Battle scouting HUD | Complete |
| 39 | Live battle / deployment HUD | Complete |
| 40 | Surrender confirmation | Complete |
| 41 | Battle results | Complete |
| 42 | Battle Log | Complete |
| 43 | Replay transport | Complete |
| 44 | Saved layouts | Complete |
| 45 | Settings | Complete |
| 46 | Backup import review | Complete |
| 47 | How to play | Complete |
| 48 | Startup, recovery and offline/update prompts | Complete |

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


### 04 — Army drawer

The full Army catalog was inspected in starter and Town Hall 18 villages,
including completed facilities, maximum-size camps, a Super Potion, an active
Super Troop boost, zero Dark Elixir and imported prepared units. The review
uses [Army unlocks](ARMY-UNLOCKS.md), [facility upgrades](FACILITY-UPGRADES.md),
[Super Troop boosts](SUPER-TROOP-BOOSTS.md), [spell progression](SPELL-PROGRESSION.md)
and the retained [REA findings](REA-FIDELITY-AUDIT.md) as the source of the
requirements. Elixir troops, Dark Elixir troops, Super Troops, siege machines and
spells were checked separately, along with the combined catalog and all
availability/search filters. Changes:

- Every troop and spell card has a clear, live prepared-count badge that stays
  visible even when the unit cannot be replenished. Training eligibility,
  full housing, an unavailable facility, and already-prepared units are
  independent states. Names, level tags, grouped statistics and Add rows are
  easier to scan. The removal controls are compact minus-one/minus-all buttons
  with explicit accessible names, eliminating the clipping on every baseline
  card. Fill quotes preserve the actual number that fits, including 325 units
  in the late fixture, and bulk Add uses the real housing rules.
- The seven Army tools retain visible captions on compact phones. A shorter
  header and three-column toolbar fit all seven tools at 568×320 while normal
  preparation controls remain accessible. Tall boost and confirmation cards
  can be reached using both horizontal and vertical touch swipes instead of
  being locked to horizontal panning.
- Search and availability/family changes restart at the relevant catalog
  beginning without remounting the fields. Prepared names the filter that
  shows carried units, rather than implying that they are available to train.
  The Troops shortcut returns to the catalog entrance and tools; Spells
  reveals its first card. Both reset vertical scrolling. Modal returns and
  ordinary training edits still preserve the previous reader position.
- Troop/spell meters report their actual weighted housing, including legacy
  queued units, and refresh during a held Add or Remove. A held action stops
  at capacity or the last unit without repeating failed actions. The footer
  shows the independently calculated siege reserve, Power Potion countdown,
  upgrade and over-capacity information. Preparation remains free and instant.
- Every Super Troop boost price, requirement, slot limit and item option was
  reviewed. Currency shortfalls remain reviewable when storage can hold the
  price and impossible storage-limited offers are disabled. Active boosts
  show a timer and offer cancellation with a keep/confirm choice. Expired
  prepared units remain visible and removable.

**Verified:** 60 family/viewport samples across 320×568, 390×844, 568×320,
844×390 and 1440×960, covering 1,500 card observations and 9,140 button
observations. All 75 distinct cards (57 troops and 18 spells), 466 unique card
actions and seven Army toolbar actions were inventoried. No sampled card
button overflows its tile or clips its text. The model comparisons confirm
name, prepared count, facility/boost restrictions, Add, Fill, five-unit and
remove eligibility for each rendered card. All 17 Super Troop quotes and
cancellation/potion routes were checked. In total, 52 distinct targeted
Chromium browser cases and 57 unit tests passed, including focus/scroll
retention, Practice, Last army, facility upgrades and the Power Potion.
Native touch scrolling and held-at-capacity feedback passed; the touch
regression passed three successive runs after waiting for kinetic scroll to
settle. TypeScript and documentation links passed. Vertical scrolling is
intentionally retained for
long boost details and the shortest screens. The before/after captures and
catalog evidence are in `output/ui-page-iterations/04-army/`. No simulation
rules or newly extracted proprietary assets were added, and the production
build was not rerun for this individual iteration.

Commit: `Refine Army catalog controls and live capacity feedback`.

**Next:** 05 — Selected building controls, all building kinds and upgrade states.


### 05 — Selected building controls

The contextual card was reviewed for all 50 supported home-village building
kinds: producers, storages, the Town Hall, army facilities, defenses, traps,
walls, merged defenses and late-game facilities. Requirements and quoted
prices, durations, modes and limits were checked against the simulation and
retained [facility progression](FACILITY-PROGRESSION.md),
[Town Hall tiers](TOWNHALL-TIERS.md), [wall upgrades](WALL-UPGRADES.md) and
[building presentation](BUILDING-PRESENTATION.md) evidence.

- The anchored building card now has bounded, wrapping action rows, a real
  44-pixel close control and safe-area-aware sizing. The baseline 844×390
  layouts had 43 non-close controls outside their card, including two off the
  screen. The revised card stays inside the available width while preserving
  the artwork, building name, level and health/armed state. Its position
  respects the actual wallet height when room permits, and live content
  growth triggers a remeasurement instead of letting the card drift.
- The next level, quoted price, duration and free builders are grouped without
  clipping. A structured issue category distinguishes Town Hall/prerequisite,
  busy-builder, storage and wallet blocks. Impossible purchases are disabled;
  ordinary resource shortfalls that fit storage still offer the gem review.
  Hammer availability follows the actual prerequisites but can bypass a
  currency shortage. A required building can be located from the blocker.
- Construction, normal upgrades, Gear Up, weapon, Guardian, supercharge and
  module jobs display their own identity, actual progress, live remaining
  time and finish-gem quote. The Finish button becomes available when the
  declining price can be paid; Book actions remain independent. Special paid
  improvements use the same wallet and builder feedback. Merge actions remain
  entry points to review rather than direct purchases.
- Producer cards show the exact collectible amount and explain waiting,
  storage restrictions and paused production without changing the collection
  rules or replacing the card during a passive income tick. Partial
  collection leaves the excess stored, as before.
- Each Army facility has a useful shortcut: Barracks, Dark Barracks, Army
  Camp, Spell Factory, Dark Spell Factory and Workshop reveal the relevant
  catalog family. Completed mode controls remain available, but a constructing
  Skeleton Trap no longer offers an impossible toggle. Context-origin dialogs
  and Army drawers return to the selected building, and a canceled wall
  shortfall retains its row selection.
- Wall quantity, currency and Ring controls retain the established selection
  tools and their 44-pixel targets; long prices wrap without horizontal
  overflow. Blockers retain the model's actual reasons.

**Verified:** 1,500 contextual card observations across five sizes (320×568,
390×844, 568×320, 844×390 and 1440×960) and six QA fixture profiles (funded,
maximum, running, empty wallet, all builders busy, Town Hall gated). These
include synthetic running-job snapshots to exercise presentation independently
of whether every kind legally has an initial construction timer. The audit
checks the model's quote and availability and the card's actual button hit
areas, including scrolling where necessary. It records 7,465 button
observations across 35 action families. Every sampled button fits and all
available targets are reachable. Actual purchase, shortfall, facility,
Guardian, weapon, Gear Up, supercharge, collection and modal-return flows are
covered by 32 distinct focused Chromium browser cases. Notch-safe portrait
and landscape bounds, mode changes, wall purchase and selection, Book/Hammer
use and related facility routes passed; 33 unit tests, TypeScript and
documentation links passed. The before/after captures and inventory are
in `output/ui-page-iterations/05-building/`. The model's issue category is
presentation metadata; no purchase or simulation rule was changed. The
production build was not rerun in this individual iteration.

Commit: `Refine selected building controls and upgrade states`.

**Next:** 06 — Obstacle and decoration context controls.


### 06 — Obstacle and decoration context controls

This pass covers the selection cards, active removal and stash confirmation
for the obstacle and decoration catalogs, with requirements checked against
retained REA findings, [obstacle behavior](OBSTACLES.md),
[decoration behavior](DECORATIONS.md) and the live simulation.

- Obstacle cards describe the actual clearing price, duration, gem reward
  category, movement restriction and Shovel count. Removal does not claim
  a builder. A resource shortfall that fits storage opens the gem review and
  returns to the selected obstacle when canceled; an impossible storage
  requirement is disabled. Movable obstacles explicitly offer a free move.
- An active removal shows completion progress, remaining time, the live
  finish-gem quote and the exact cancellation refund. Finish eligibility
  changes with the quote and available Gems without replacing the card.
- Decoration cards show footprint, ownership limit, stored count and free
  movement. Stash confirmation wraps into a dedicated row. Escape, Cancel,
  Close and changing selection all clear the confirmation; only an explicit
  confirmation on the current decoration can stash it. The Shop shortcut
  remains available for free replacement.
- Both kinds use the bounded context layout, including a full-size close
  button, 44-pixel physical targets and safe-area-aware positioning. Toast
  positioning now also protects the selected decoration card. The baseline
  had two long stash confirmation samples extending beyond their card and
  1,345 button observations with physical dimensions below 44 pixels (some
  had an extended pseudo-element hit area).

**Verified:** 925 card observations across 23 obstacle entries (including
legacy aliases), seven obstacle state profiles, 12 decoration kinds and two
states at each of the five audit sizes. The 2,430 button observations span
ten action families. All sampled controls fit, all enabled targets are
reachable, and no sampled card has content overflow. Seventeen distinct
focused Chromium cases passed, including five new object-context cases,
eleven existing movement, regrowth, clearing and decoration regressions,
and the 50-building context geometry regression. The live clearing test
was repeated using simulation ticks. Thirty-five unit tests passed, along
with TypeScript and documentation links. Comparison screenshots and audit
JSON are in `output/ui-page-iterations/06-objects/`. No simulation rules or
new assets were added; the production build was not rerun. Visual and text
parity with the original native game has not been established.

Commit: `Refine obstacle and decoration context controls`.

**Next:** 07 — Placement and move previews, cancel and error states.


### 07 — Placement and move previews

Retained REA notes document Shop pickup, the Mortar preview, build grid and
cancellation. This pass covers the local single-object placement controls for
buildings, traps, walls, obstacles and decorations. Rules and costs come from
the live simulation and retained [obstacle](OBSTACLES.md) and
[decoration](DECORATIONS.md) data; the banner and feedback are authored UI.
Multi-wall row placement and the Edit toolbar have their own next iteration.

- The command strip names the held object and its footprint, distinguishes a
  new purchase (actual next price, charged on placement), free repositioning
  and free replacement from the stash, and labels repeated wall purchases per
  wall. Cancel is a visible 44-pixel control. On portrait the strip uses the
  empty roster row; on landscape it stays between Attack and Collect/Shop.
  Large landscape cutouts trigger stacked controls; the Edit variant sits
  above the existing toolbar. The roster steps aside for decoration and
  obstacle pickup just as it does for building pickup.
- One snapped-footprint calculation drives the ghost, its grid highlight,
  keyboard cursor description and live banner. It distinguishes covered HUD,
  blocked footprint, building-only margin, the map boundary and clear ground.
  The banner also reports a newly unavailable purchase (busy builders,
  ownership or Shop requirement, missing currency) without remounting the
  Cancel control. Messages remain readable beside the placement strip.
- A touch that begins on the canvas but releases over the HUD cannot buy or
  move the held object. Escape also cancels a live Shop drag so its old
  release cannot buy a building; canceling a single-object preview in Edit
  leaves the editor open. A canceled purchase returns focus to Shop and a
  canceled move returns focus to the village. Keyboard movement now correctly
  ignores the picked-up object's original footprint for every object family.

**Verified:** the five-size baseline found 14 overflowing banners, 386
banners intersecting other HUD buttons, and 795 sub-44-pixel physical Cancel
buttons in 795 observations. The revised baseline has zero of those issues.
The detailed audit exercises 50 building kinds, 12 decoration kinds and 23
obstacle entries (including aliases), 159 mode combinations and three tile
states at each of five sizes: 2,385 banner/button observations. Unpurchasable
building kinds are synthetic quote/blocker presentation fixtures, not new
purchase options. Control geometry, hit testing, labels, quotes, valid/blocked
footprints and keyboard instructions were checked against the model. Twenty-nine
distinct Chromium cases passed (six new, 17 pickup/drag/preview regressions,
six movement, keyboard and decoration regressions). Fifty-two unit tests,
TypeScript and documentation links passed. Both notch orientations were
exercised with actual simulated safe-area insets. The before/after screenshots
and audit JSON are in `output/ui-page-iterations/07-placement/`. No simulation
purchase rules or new assets were added; the production build was not rerun.
Exact native visual and text parity remains unverified.

Commit: `Refine placement previews and cancel feedback`.

**Next:** 08 — Edit village mode, wall rows, undo/redo.


### 08 — Edit village mode, wall rows and layout history

This pass uses the retained REA placement observations, the actual editor
model, [wall movement](WALL-MOVEMENT.md), [wall upgrades](WALL-UPGRADES.md)
and [layout sharing](LAYOUT-SHARING.md) behavior. Native editor widget
composition and wording are not established by that evidence.

- The editor now has a persistent mode label and instruction at the top,
  a three-button camera strip and a bounded four-button history/layout/Done
  toolbar at the bottom. The entire command strip owns its hit area, including
  the gaps. Selected cards are measured between these rails instead of
  covering editor buttons; long cards can scroll without exceeding the
  viewport. All non-wall building kinds have an explicit Move and Close
  action in the editor, with the seven existing defense mode controls kept
  when eligible. Move is reachable by keyboard as well as direct drag.
- An active direct drag shows the attempted footprint with the existing
  valid/blocked grid colors and a textual clear, occupied, boundary or HUD
  state. Releasing on blocked ground restores the original location, including
  feedback on the first rejected tile. Escape cancels the held gesture and
  its later release without ending Edit. Done closes the editor and any
  pending single-object preview; focus returns to the village Edit button.
- A connected row has Info, Single wall, Other row and Move row controls
  together, with the alternate-row eligibility explained. Home row selection
  temporarily uses a dedicated camera strip and live Gold/Elixir/Gems balance
  instead of overlapping unrelated village navigation; closing the selection
  returns the normal HUD. The existing wall upgrade quotes, quantity route,
  Wall Ring and shortfall routes remain available. In Edit, row upgrades and
  unrelated economic controls on buildings remain excluded.
- Both modes retain camera controls during row preview. The strip explicitly
  says movement is free, displays the current quarter turn and the model's
  precise placement issue, and enables Place only for the whole valid row.
  The view patches feedback in place. With the keyboard cursor, arrows move
  the preview, R rotates it and Enter commits it. Cancel/Escape discards the
  preview and returns to the map, leaving Edit active if it was active.
  Releases over the HUD cannot retarget or commit a move.
- History controls report their actual available step counts and are disabled
  while an object is held. Keyboard undo/redo cannot mutate history behind
  an active row preview, and canceling a held building is one uncommitted
  gesture. Mode and row changes undo and redo atomically. Layouts opens the
  existing saved-layout dialog and returns to its launcher; the dialog's own
  detailed review remains in iteration 44.

**Verified:** the comparable 325-state baseline across the five audit sizes
had 286 missed enabled-control hit tests and 120 intersecting panel samples.
The revised baseline has zero missed hits, panel intersections, overflow or
undersized controls in 2,805 button observations. The extended audit exercises
50 building kinds in ready and synthetic constructing states, all 23 obstacle
entries in three movement/clearing profiles, all 12 decorations in normal
and confirmation states, both row selection axes and eight preview states
in both home and Edit: 1,070 samples and 9,935 button observations. All
sampled controls fit, with vertical card scrolling when needed, and enabled
controls are reachable. Twenty-eight distinct Chromium cases passed (five
new, ten drag/row movement regressions and thirteen wall-upgrade, contextual
and responsive regressions). Two older drag cases were reproduced failing on
the untouched previous commit; their tests now translate the actual roof
pickup offset and choose legal visible destinations, rather than assuming a
centered drop. The corrected cases still verify exact positions, undo/redo,
layout saves, native event counts and cancellation. Eighty-one unit tests,
TypeScript and documentation links passed. Portrait and landscape notch
insets passed. Comparison screenshots and audit JSON are in
`output/ui-page-iterations/08-editor/`. No new assets or economy rules were
added; the production build was not rerun for this individual iteration.
Exact native visual and text parity remains unverified.

Commit: `Refine village editor and wall row controls`.

**Next:** 09 — Buildings list.


### 09 — Buildings list

The directory is a local map-locator/accessibility surface. Retained REA
catalog and [building presentation](BUILDING-PRESENTATION.md) evidence,
[facility progression](FACILITY-PROGRESSION.md) and the simulation underpin
building names, levels and eligibility; no native directory widget or wording
has been established by the reference.

- Every placed building has its own row, grouped into Army, Defenses,
  Resources and Traps, with the existing level portrait, current level and
  one-based anchor tile (the same numbering as the keyboard map cursor).
  Sorting is deterministic even for duplicate, same-level walls and huts.
  A row is a locator, not a purchase or collection action.
- The fixed search/category strip shows filtered and total counts, has exact
  `level N` and `tile X,Y` matching as well as name search, and provides Reset
  and a no-results state. All rows remain mounted during filter changes; the
  native input and select retain focus and typing. The list scrolls beneath
  these controls. Close and Back have 44-pixel physical targets, including
  short landscape and simulated cutout sizes.
- Running construction, normal upgrades, Gear Up, weapon, Guardian,
  supercharge and module jobs show their own identity and live deadline.
  Producer labels give the actually collectible amount, any remaining stored
  amount or full storage. Idle labels distinguish maximum level, Town Hall
  gate, building prerequisite, busy builders, insufficient currency and
  storage capacity, with reasons exposed to assistive technology. Wall
  eligibility follows actual Gold/Elixir and Wall Ring quotes, including
  occupied builders. Status updates patch the existing row rather than
  replacing it during passive economy or timer updates.
- Builders now offers a visible Browse all buildings route for touch users,
  with Back to the same launcher. B and the keyboard shortcut button remain;
  B opens with search focused. Closing without selection preserves a prior
  map selection and returns focus; activating a row centers and selects
  the actual building ID and aligns an active map cursor. Edit-mode selection
  returns to its Move control. The shortcut is not offered in battle or
  behind a dialog.

**Verified:** all 50 building kinds in five model snapshot profiles
(funded, maximum, running construction/upgrade, short wallet and Town Hall
restricted) at five screen sizes: 1,250 row observations and 100 fixed
filter/header control observations. Synthetic high-tier/unfinished fixtures
exercise presentation without granting new gameplay options. The comparable
baseline had 715 ambiguous generic Ready labels and 25 physical Close
controls below 44 pixels; the final baseline has none. All sampled rows and
controls fit and are reachable. Fifty individual row activations were checked
against the selected building ID and contextual card. A 354-entry fixture
(including 350 walls) verified duplicate identity, exact tile/level search,
filter/reset, scroll and focus stability. Twelve distinct Chromium cases
passed (five new, seven existing keyboard/map and Builder-menu cases);
31 unit tests, TypeScript and documentation links passed. The existing
keyboard test now selects the actual Town Hall accessible name instead of
matching the words "Town Hall" in another building's requirement label.
Portrait and landscape notch cases passed. Screenshots and audit JSON are
in `output/ui-page-iterations/09-buildings/`. No new asset, simulation or
purchase rule was introduced; the production build was not rerun. Exact
native visual and text parity remains unverified.

Commit: `Refine building directory labels and navigation`.

**Next:** 10 — Building details.


### 10 — Building details

The detail sheet now compares named statistics instead of comparing unrelated
rows by array position. A newly armed hut, new pet, or new ability can appear
in the destination column; missing values have an em dash, and numerical
increases/decreases and qualitative changes are distinguished rather than
painting every change as an improvement. Construction shows its completion
stats; weapon, gear-up, supercharge, Guardian and crafted-module jobs preview
the state they actually produce without claiming another building level.

- Reviewed all 50 building families, including the ordinary and late defenses,
  traps, defensive modes, facilities and storage systems. Hitpoints include
  the selected crafted defense and completed charges. Defense stats follow
  their configured weapon, burst, range, target, damage and ammunition rules;
  Eagle Artillery distinguishes a shell's direct hit and shockwave, the
  Monolith its percentage bonus, Revenge Tower its destruction stages, and
  Builder's Huts their repair capacity. Spell Tower, Tornado Trap and Giga Bomb
  have their own actual activation, duration, radius and visibility facts.
  Hero Hall and Pet House show level-dependent slots and limits, Blacksmith
  separates common and epic equipment ceilings, and Town Hall, Treasury,
  dark spell and siege facilities show actual capacities. The prior generic
  Town Hall level cap and King-only equipment/Hero Hall descriptions are gone.
  Revised descriptions for ten advanced building types explain their actual
  function instead of using generic placeholders. All wording is authored for
  Crown & Clan from the existing simulation and retained REA data.
- Close is 44 × 44 or larger, the compact portrait treatment leaves more room
  for stats, and tables, level markers, quote facts and targeting options
  remain readable and vertically scrollable in portrait and short landscape.
  Upgrades display the actual currency, destination cost, duration, builder
  availability and blocker. Affordable resource shortfalls still open the
  existing gem offer; storage, prerequisite or builder blockers disable the relevant
  action with an accessible explanation. Maximum building level is separate
  from available supercharges/modules. The timer, progress and Finish gem
  quote update while the sheet stays open, with insufficient gems explicitly
  disabling Finish. Wall Details offers Gold, eligible Elixir and a held Wall
  Ring; each action quotes and changes the displayed wall only, even when a
  row is selected. X-Bow targeting toggles update the selected weapon and stats.

**Verified:** all 547 supported building levels had nonempty, finite, unique
stat rows and the expected building hitpoints where applicable. The comparable
five-profile/five-viewport sweep covered 1,250 sheets and 2,050 control
observations after changes (2,035 before). All sampled controls fit and are
reachable; physical controls below 44 pixels dropped from 1,250 to zero.
The five new Chromium tests cover the exhaustive sweep, live upgrade/Finish
eligibility and a single completion, three single-wall payment paths, both
X-Bow targets, all five special-job comparisons, and two simulated screen
cutouts. Twenty-five existing facility, defense, Wall, X-Bow and Skeleton Trap
regression cases also passed (30 distinct browser cases in total). The
Laboratory shortfall cancellation regression was rerun successfully after a development-server reload interrupted it.
Eleven focused unit tests, TypeScript and documentation links passed.
Screenshots and detailed audit JSON are in `output/ui-page-iterations/10-details/`.
No new game asset or simulation purchase rule was introduced; the production
build was not rerun. Exact native visual and text parity remains unverified.

Commit: `Refine building details statistics and upgrade feedback`.

**Next:** 11 — Builders.


### 11 — Builders

The Builders page now starts with the actual workforce summary and quick
routes to the building directory and Builder's Huts. The hut route discloses
its next real price, owned limit and any gem shortfall; at the cap it becomes
a view of the owned huts rather than implying another purchase. The header
Close is 44 × 44 or larger. Narrow layouts wrap full names, level steps and
quotes instead of truncating them, and short landscape keeps the header
compact enough to scroll the work list.

- Active jobs use the corresponding building or hero portrait, destination
  level or named special job, live time remaining and progress when a start
  timestamp exists. Jobs stay ordered by deadline; navigation opens the
  exact building ID or the specific hero's upgrade, and Back restores the
  originating hero-job control. The same button nodes survive passive
  countdowns, wallet quote changes, and movement between recommendation
  sections. Focus and the scroll anchor are retained when rows reorder; if
  the focused job completes and disappears, focus returns to Close.
- Every eligible regular upgrade/new building shows its actual model cost,
  named payment currency, duration, and clear ready, waiting-for-builder,
  resource-short or storage-too-small state. The existing five cheapest
  affordable recommendation rule stays intact, separate from readiness.
  Busy builders no longer mask a persistent Town Hall merge prerequisite.
  Grouped options still cycle through the eligible building IDs; new work
  opens the exact Shop tile and category, and dismissing that Shop returns
  focus to the Builder counter. Empty job and option lists are explicit.
  The subtitle and status explanations are authored from the existing
  model and retained REA evidence.

**Verified:** all eighteen Town Hall tiers were checked in the model. A
comparable baseline over six representative tiers and four profiles at
five viewports yielded 120 sheets and 4,535 control observations; the final
sweep has 4,530 observations, of which 4,110 are option rows and 60 active
job rows. Clipped names fell from 428 to zero; 120 undersized Close buttons
fell to zero. No sampled action was unreachable or horizontally overflowing.
The 44-pixel Close box and icon were hit-tested separately from Chromium's
expanded mobile touch area. Actual destination checks activated 47 upgrade
rows and 32 new-building rows plus active/special building and all six hero
jobs. The new browser cases include live quote changes with preserved node
identity, job order, directory/Shop navigation, empty work, hut maximum and
two simulated cutouts. Fourteen distinct browser cases passed, including
nine existing regression cases. Twenty-one focused unit tests, TypeScript and docs
links passed. Screenshots and machine-readable observations are in
`output/ui-page-iterations/11-builders/`. No new assets, economy rule or
purchase behavior was introduced; the production build was not rerun.
Exact native visual and text parity remains unverified.

Commit: `Refine builder job queue and upgrade suggestions`.

**Next:** 12 — Town Hall progression.


### 12 — Town Hall progression

The earlier guide opened the same long list at Town Hall 1 regardless of the
player's tier, omitted changes that affected only building counts, and treated
Super Troops' Barracks data as ordinary permanent troop unlocks. It now has a
current-village overview, an 18-tier picker, Current and Next shortcuts, and a
View Town Hall route that selects the live building. The current upgrade quote
and actual builder, funding/storage, Hero Hall and merge blockers are separate
from historical/future catalog facts. A regular or special running Town Hall
job shows its real name, timer and progress, and the max tier does not offer
another jump forward. Passive updates change the overview without disturbing
the tier picker or scroll position.

- All 18 cards compare both counts and level ceilings using the model's entry
  allowances after earlier mandatory merges. New merged defenses explain
  their inputs and the Town Hall 17 card records consumption of Eagle
  Artillery. Current-village merge adjustments are distinguished from the
  hypothetical tier limits. Each incoming tier shows the previous level's
  Gold quote, duration and applicable Hero Hall/mandatory merge requirements.
- Normal troop, siege and spell gates use their actual facilities. Super
  Troop boosts are separate and disclose their base troop research requirement.
  Hero and pet unlocks/level caps, hero slots, Town Hall weapon and Guardian
  milestones are sourced from their model readers. All names, prices,
  requirements and existing portraits are presented in Crown & Clan's
  authored interface rather than adding unverified native wording.
- Header Close and Back and all new navigation controls are at least 44 pixels.
  The compact toolbar stays reachable while tier cards scroll; mobile cards
  wrap the full names and limits. The selector reaches each heading and
  focuses it. Closing from the Army, Laboratory and Town Hall controls
  preserves their established return paths. Portrait and landscape cutouts
  are checked, including Back with two header controls.

**Verified:** the model tests compare all 50 building families at every one
of 18 tiers against the actual entry merge adjustments, costs, durations,
army, hero/pet and prerequisite gates. The baseline and final sweep covered
15 presentations (three current tiers and five viewports), 270 tier cards,
and 8,910 final row observations (7,560 before). Sixteen unique count-only
changes formerly omitted and 17 premature Super Troop unlocks formerly
shown are corrected: 240 missing-change and 255 premature-unlock observations
fell to zero. All 75 final control observations fit and were reachable, with
no small targets or row overflow; all 482 distinct referenced portrait paths
exist. The previous 15 undersized Close observations
are gone. All 18 tier destinations and the overview, direct current/next/locate actions,
return routes, live quote/job states, and two safe-area cases are exercised.
Nine distinct browser cases, 24 focused unit tests, TypeScript and documentation links passed.
Screenshots and audit evidence are in `output/ui-page-iterations/12-progression/`.
No new assets or gameplay/purchase rules were introduced; the production
build was not rerun. Exact native visual and text parity remains unverified.

Commit: `Refine Town Hall progression guide and tier navigation`.

## 13 — Laboratory

The Laboratory catalog is now a clearer research interface using retained
research levels, source requirements, combat facts, prices and the simulation's
actual payment paths. Every directly researchable unit and spell has a
current/next stat comparison, duration, currency, and readable availability
reason. It distinguishes the completed facility requirements, maximum level,
active job, busy Laboratory, storage ceiling and ordinary resource shortfall.
Named ability effects supplement the attack/health rows; summons-only units
do not advertise their placeholder direct attack values. All 17 Super Troops
explain their original troop's research and boost level instead of selling
a separate upgrade.

- Open the catalog from the Army or Laboratory; the spell-detail route jumps
  to and focuses its exact research entry. The optional filter toolbar has
  a name search, six category choices including All, a result count, clear
  empty state and Reset. It preserves its selection through research changes.
  Back/Close and the first-construction and Town Hall/Army Shop routes remain
  available. No purchase or upgrade is implied by a filter selection.
- The running job shows the target unit, destination level, remaining time,
  gem quote, and compatible Book and its inventory count. Finish is disabled
  when the wallet cannot pay; the quote and affordability update live. A
  Hammer is separate from the regular research action and retains the correct
  independent-job behavior. The building's own upgrade notice remains
  independent of research.
- The footer shows the live Elixir, Dark Elixir and gem balances. Visible
  research reasons track passive wallet changes without replacing the card
  or losing its action. The normal shortfall flow remains reachable when the
  storage can hold the research cost.
- The dedicated action stack resolves the landscape overlap between Research
  and Hammer. The compact header, sticky scrollable status column, wallet
  and name/price wrapping retain the catalog at phone and desktop sizes.

**Verified:** 30 presentations (six village states across five widths/heights)
include 2,250 catalog-card observations and 2,095 final control observations
(2,065 before). The baseline's 114 overlapping card observations and 132
control issues fell to zero; no card or body overflow was observed. The
action sweep paid and started all 58 direct research entries, completed each
with its matching Book, and applied every corresponding Hammer while preserving
another active job. All 17 derived items had no direct purchase action.
Focused browser coverage includes search, all categories, Reset, no results,
passive wallet and Finish updates, research from spell details, Back and Close
with a compact safe-area inset, facility gates and independent timers,
payment/shortfall, spell/troop previews and persistence. An additional 25
filter and active-job control observations with compact safe areas were
reachable at all five sizes. 30 distinct browser cases and 92 focused unit tests
passed. Evidence is in `output/ui-page-iterations/13-laboratory/`.
No new artwork, gameplay or payment rules were introduced; the production
build was not rerun. Exact original-client visual and text parity remains
unverified.

Commit: `Refine Laboratory research controls and upgrade feedback`.

## 14 — Troop details

The detailed troop screen now includes live training availability,
the actual prepared count, room for additional units (or the first missing
facility/boost requirement), and the troop's permanent research quote.
The earlier layout fit the tested screens but lacked these state facts and
a direct research route. Thirty late troop and siege descriptions were
facility-name placeholders; all are replaced by concise authored summaries
of the supported behaviors. The 17 Super Troop descriptions distinguish
their individual abilities from the active boost/base-research requirement.

- All 57 troop variants retain the model's current or Power Potion combat
  levels and existing combat-guide facts. Health and ordinary combat
  rows precede longer special-ability lists. Siege machines identify their
  separate reserve space rather than claiming ordinary Army Camp capacity.
  The research section uses the permanent level, proper currency, time,
  required Laboratory, and progress or maximum-level state. An active
  research timer updates independently of a temporary army boost.
- Train troops returns to the actual inspected catalog tile, preserving
  compatible Army filters, drawer scroll and focus. Research troop opens
  the exact Laboratory entry; for a Super Troop it opens the base troop
  entry instead. Back returns to the original details, including the
  reader's scroll position and the launching button. Close retains the
  Army drawer return route. Locked starter villages can follow the same
  research link to the Laboratory construction or Town Hall requirement.
- The details have a focusable scroll region and a separate fixed action
  footer so Train and Research do not obscure the combat rows. Both
  remain reachable without scrolling; narrow portrait and landscape
  layouts wrap names, requirements and long ability facts. The shared
  Spell details layout is unchanged.

**Verified:** the baseline and comparable final sweep include 1,140 troop
presentations, 17,280 stat row observations, and 2,280 before / 3,420 after
control observations. The final regression adds the full-capacity fixture
for 1,425 presentations, 21,600 stat row observations and 4,275 control
observations across five screens. All control and row fit checks passed
with no duplicate labels, card overflow, or small/unreachable actions.
The 600 placeholder-description observations and 1,140 missing training
status observations fell to zero in the comparable sweep. All 57 Info,
Research, Back, Train and Close action sequences reached the correct
target and restored their focus. Focused browser coverage includes
source-level ability facts, researched previews, Power Potion, Super Troop
boosts, siege/summoner facts, filtered and gated returns, and portrait and
landscape safe-area insets. 41 distinct focused browser cases and 144 unit
tests passed. Evidence is in
`output/ui-page-iterations/14-troop-details/`. No new artwork or gameplay
rules were introduced; the production build was not rerun. Exact
original-client visual and text parity remains unverified.

Commit: `Refine troop details, research navigation and training feedback`.

## 15 — Spell details

The eighteen spell details now follow the same information and action
structure as the troop details. The earlier page displayed effect stats
but omitted live preparation state and a direct return to the inspected
Army tile, and the permanent research quote was only available after
opening the Laboratory.

- Completed Spell Factory or Dark Spell Factory requirements, current
  spell housing, prepared count and room for another spell are read from
  the model. The permanent research card reports the actual level, next
  level, currency, cost, time, Laboratory requirement and running timer;
  a temporary Power Potion never substitutes its combat level for the
  permanent research quote.
- Eight spell descriptions are clarified. The current Haste guide no
  longer incorrectly applies the old half-speed value to favorite-target
  troops; it reports the full 3.5–7 tiles/s increase, with the historical
  reduced values retained for older recordings. Rage retains its
  distinct preferred-target boost. Ice Block explicitly leaves enemy
  buildings active in current rules; old recordings retain the previous
  description. Clone and Recall show distinct targeting, eligibility
  and priority facts, consistent with their implemented behavior.
- Brew spells returns to the precise Army catalog tile with compatible
  filters, drawer scroll and focus. Research spell opens the precise
  Laboratory card, while Back restores the spell details and its scroll
  position, including the early Laboratory gate. Close returns to the
  launcher. A shared scrollable detail region and separate fixed action
  footer keep both actions available without covering any stat rows.

**Verified:** the before/after sweep covered 450 presentations (18 spells,
five village states, five viewports) with 3,400 before / 3,550 final
stat row observations and 900 before / 1,350 final control observations.
The 450 missing preparation states are now present; no stat or body
overflow, duplicate labels, overlapping or unreachable controls were
observed. The action sweep verified Info, Research, Back, Brew and Close
for every spell. The focused browser cases include power-potion and
research timers, dark Elixir upgrades, source combat facts, filtered
returns and safe-area cutouts. 26 distinct focused browser cases and 93 unit
tests passed. Evidence is in
`output/ui-page-iterations/15-spell-details/`. No new artwork, gameplay
or payment rules were introduced; the production build was not rerun.
Exact original-client visual and text parity remains unverified.

Commit: `Refine spell details, source effects and research navigation`.

## 16 — Quick armies

The three saved slots now disclose their live state: empty, ready to use,
matching the prepared troops and spells, or blocked by the village's
actual preparation requirements. Each shows weighted troop and spell
housing separately from siege reserves, compared with the current
village's capacities. The current-army overview uses the same snapshot
that Save and Share use; queued preparation and research levels are
explicitly excluded. Spell-only/empty preparation explains why Save and
Share are unavailable. Share requires an encodable composition, not
merely an occupied slot.

- The current army, all three slots, and shared link have fixed section
  jumps alongside Quick armies/Cookbook tabs. Each jump focuses the
  intended heading; Close, tabs, jump controls, name fields, disclosure
  summaries and action buttons have at least 44-pixel targets.
- Name drafts explain that Save current army replaces the saved
  composition, rather than renaming it in isolation. Save, Use, Share
  and Undo remain separate actions above the preview. Undo restores
  the previous saved name and composition; unrelated drafts remain.
  Edit current army returns to the originating Army catalog and filters.
- Prepared and saved compositions show visible names and counts in
  separate troop, spell and siege strips, with keyboard/touch scrolling
  for long rosters. Hero equipment, pet and substitution notes are
  retained. Current composition can be expanded without losing its
  disclosure state during refreshes.
- Shared links show empty, damaged, ready or blocked states, actual
  capacity checks, and a clear replacement explanation. Clear link
  restores the field and focus without changing the army. When sharing
  APIs fail, the manual-copy message and selected link remain visible.
  Original-code Clan Castle exclusions retain their disclosure and
  now include visible unit names.

**Verified:** the baseline and final sweep covered 30 presentations
(six saved/current/import states, five viewport sizes), 90 slot
observations and 575 before / 780 final control observations. The
30 undersized Close observations fell to zero; all final controls
fit and remained reachable and no slot/body overflow was observed,
including a dense 70-type composition. The three-slot action sweep
saved, overwrote, undid, equipped and shared each slot, verifying
names and the encoded model counts. Browser tests cover invalid and
blocked links, native Castle previews, share-sheet/clipboard fallback,
reload, safe areas, draft retention, keyboard tabs and blocked
preparation during facility progression. 32 distinct focused browser
cases and 112 unit tests passed. Evidence is in `output/ui-page-iterations/16-quick-armies/`.
No gameplay, payment, save-format or share-format rules were changed;
the production build was not rerun. Exact original-client visual
and text parity remains unverified.

Commit: `Refine Quick armies slots, capacity feedback and sharing navigation`.

## 17 — Cookbook

All 37 retained recipes remain in their existing Town Hall ranges and
catalog order. The Cookbook distinguishes an actual troop/spell/siege
preparation blocker from a hero, equipment or pet adjustment that
requires review. The user's current capacities and Quick-army slot
occupancy are visible, and Save is explicitly independent of Use.
Recipes that cannot be prepared can still be saved for later.

- The fixed Quick armies/Cookbook tabs and filter stay reachable
  while cards scroll. All, Ready to use, Needs lineup review, Cannot
  prepare, and With video guide filters report the visible count;
  zero-result filters offer Show all recipes. Unsupported Town Hall
  tiers retain the existing empty-catalog explanation.
- Each card compares troop, spell and siege capacity with the current
  village, identifies its readiness and exact blocker or review notes,
  and shows whether the identical saved composition occupies a slot.
  The existing unit art and counts now have readable names; troops,
  spells and siege machines have separate scrollable strips. Excluded
  Clan Castle rows use their own named disclosure, with open state and
  horizontal position preserved during refreshes and review returns.
- Use army remains disabled for blocked compositions, opens the
  existing confirmation for lineup adjustments, and immediately
  applies a ready composition. Returning from review restores the
  filter, scroll position and focused recipe. Save shows the first
  available slot; when all slots are occupied, the three numbered
  overwrite actions identify their saved names and explain Undo.
  Saving the third recipe transfers focus to its new slot action.
  Watch guide retains the existing external destination and opens
  in a separate tab.

**Verified:** the comparable before/after sweep includes 135
presentations across five viewports, 555 recipe-card observations
and 2,635 before / 2,755 final control observations. The 135
undersized Close observations fell to zero. Adding equipped-hero
fixtures to the regression covers 175 presentations, 740 cards,
9,020 named tile observations and 3,535 controls; no small,
unreachable or overlapping controls or body/card overflow were
observed. All 37 recipes saved in the first free slot and overwrote
each of the three slots, with Undo restoring the previous snapshot.
The 20 eligible Use routes applied the matching composition; the
17 blocked routes left the original army unchanged. The tests also
exercise filters, empty states, direct ready-to-use and reviewed
routes, guide links, slot focus, keyboard tabs and compact safe-area
layouts. Ten focused browser cases and 50 unit tests passed.
Evidence is in `output/ui-page-iterations/17-cookbook/`.
No recipe data, gameplay, payment or save-format rules were changed;
the production build was not rerun. Exact original-client visual and
text parity remains unverified.

Commit: `Refine Cookbook recipe states, filters and slot actions`.

## 18 — Recipe confirmation

The previous review only named the recipe and listed lineup warnings.
It now shows the actual prepared army versus the proposed replacement,
including the troop, spell and separate siege capacities, counts gained
or removed, any queued preparation that will be cleared, and the
existing free preparation behavior. The comparison uses retained
recipe data and the live model rather than an assumed composition.

- The current and resulting hero lineup previews show the actual
  equipment and assigned pets, including retained loadouts, filled
  Hero Hall slots, pets reassigned from another hero, and heroes
  unavailable while upgrading. The exact model substitution notes are
  listed independently. If no changes are currently needed, the
  review says so; it does not automatically apply the recipe.
- The excluded Clan Castle composition has a named disclosure.
  Cancel and Use army remain in a fixed decision footer while the
  army, heroes and notes scroll. Close, disclosure and both actions
  are at least 44 pixels; the landscape review uses a compact header
  and summary. Confirm is disabled for a live preparation blocker or
  a recipe that is no longer offered at the current Town Hall.
- Cancel, Close and Escape return without applying the recipe.
  The originating Cookbook filter, scroll position and action focus
  are restored where still available. If a blocker arises during
  review, the disabled Use action is replaced as a focus destination
  by its recipe heading. If the recipe has disappeared, focus returns
  to the Cookbook filter or tab.

**Verified:** 745 before/after review presentations across five
viewport sizes (all 37 recipes in four hero/preparation states and
five stale-recipe presentations). The baseline's 745 undersized
Close observations fell to zero; 2,975 final control observations
(2,235 before), 8,520 unit comparison rows and 2,620 hero rows fit
and were readable. The 740 valid recipe presentations now show the
composition preview. The action sweep enabled the applicable Super
Troop boost fixtures and exercised Cancel and Use for 35 eligible
recipes; the remaining two preparation blockers left the current
army unchanged. The model projection was checked in 111 recipe/hero
fixtures against actual application where eligible, including
equipment and pets. Nine distinct focused browser cases and 84 unit
tests passed. Evidence is in
`output/ui-page-iterations/18-recipe-confirmation/`. No gameplay,
recipe, purchase or save rules were changed; the production build
was not rerun. Exact original-client visual and text parity remains
unverified.

Commit: `Refine recipe confirmation comparisons and return controls`.

**Next:** 19 — Defense merge details.


### 19 — Defense merge details

The four merge families previously showed the two recipe requirements and a
single general availability message, but did not identify the player's actual
inputs, distinguish structural and funding readiness, or preview the result.
This pass uses the existing REA-derived `mergeInputs`, `mergeQuote`, model
candidate selection, resource capacity, and defense-stat projections (see
[Native defenses](NATIVE-DEFENSES.md#village-systems)) rather than a duplicated
set of recipes or prices.

- Each required defense has its required level and geared/non-geared variant.
  Distinct owned candidates are shown in model order when eligible, and the
  closest remaining owned candidate is shown when a requirement is unmet.
  Missing, level, variant, upgrade/gear-up and construction conditions have
  explicit labels; a located defense shows its level, tile and live work timer.
- Current and required Town Hall, completed, constructing and placed results,
  the current merge limit and permanent consumption of the inputs are explicit.
  The separate cost, duration, builder and funding sections distinguish a
  missing resource balance from a storage-capacity blocker. Funding values
  refresh in place without reopening the details page. Level-one result stats
  come from the existing defense-stat display projection.
- The Close control is 44 pixels; both footer actions stay reachable while the
  main content scrolls. Back to Shop and Close preserve the Defense category,
  originating button and scroll position. Locate defense and the individual
  Locate controls select actual village inputs; Town Hall progression retains
  the originating details route. The details screen does not start or pay for
  a merge; that remains the responsibility of the existing review.

**Verified:** all four families, 13 conditions and five viewport sizes (260
before/after presentations, 520 requirements, 1,240 final control hit tests).
The baseline had 260 undersized Close observations; the final geometry audit
had zero undersized, clipped, or covered controls and zero horizontal body
overflow. All eight input slots and all four primary Locate actions
were exercised through the actual Shop and village, opening and cancelling
the review without charging resources. Live funding changes and progression
return focus were checked; portrait and landscape cutout simulations passed.
Eight focused browser cases, 25 unit tests, test typechecking and Markdown link
validation passed. Before/after screenshots and the state-by-state reports are
in `output/ui-page-iterations/19-merge-details/`. No gameplay, purchase, or save
rules were changed. Exact original-client visual and text parity remains
unverified; the production build was not rerun.

Commit: `Refine defense merge requirements and live readiness feedback`.

**Next:** 20 — Defense merge review.


### 20 — Defense merge review

The baseline confirmation only rendered currently valid inputs, so 360 of the
560 audited presentations lost the reviewed pair completely when a requirement
changed. It also offered the same Start merge action whether the resources were
available, could be added with gems, or could not fit in storage. This pass is
based on the retained [merge mechanics](../reference/official-wiki/defenses/merge.md),
REA-derived recipes and the actual model's ordered candidate selection, currency,
construction time, gem pricing and capacity. It does not reproduce an original
client confirmation image or wording.

- The review retains both selected input identities, variants, levels and tile
  locations. A removed defense remains visible as a missing reviewed defense,
  and an in-progress/under-level/wrong-variant input has its specific reason.
  An alternate eligible defense cannot silently replace a reviewed one. The
  result site follows the first input in recipe order, including when a selected
  Cannon is the second input of a Multi Gear Tower merge. The permanent
  consumption warning and result level are explicit.
- Cost, construction time, builder availability and live funding are separate
  facts. Funded confirmation says Start merge; an eligible resource shortage
  says Review missing resources with the missing amount, estimated gems and
  wallet balance. A storage blocker or invalid structural prerequisite disables
  confirmation and explains why. A live funding change updates the decision
  bar without remounting it, and focus moves to Cancel if confirmation becomes
  unavailable.
- Cancel, Close and Escape return to the originating selected defense without
  a charge. If the defense or action has disappeared, focus falls back to Info
  or the game view. An unanswered gem offer returns to this review. On a
  successful direct or gem-funded merge, the new construction remains selected;
  no consumed input or obsolete review is reopened. The merge retry revalidates
  the locked input IDs, builder availability and storage *before* charging gems,
  preventing payments for a stale merge. Recipe costs, durations and eligible
  input requirements are unchanged.
- Close and both decision actions have at least a 44-pixel target; the decision
  status and footer stay reachable while the input and cost details scroll.
  Narrow screens stack the two cards and landscape uses a compact header.

**Verified:** 560 before/after presentations (four families, both anchor slots,
14 funded, prerequisite and stale-candidate states, five viewport sizes).
The 560 undersized Close observations fell to zero; all 1,680 control checks
passed, with 1,120 displayed reviewed slots (400 previously) and zero horizontal
body overflow. All eight family/anchor combinations exercised Cancel, Close,
Escape and a direct paid merge; four gem-funded routes exercised cancellation,
stale-offer rejection without payment, and successful exact-pair construction.
Portrait and landscape cutout simulations and live funding/focus checks passed.
Eight focused browser cases, 43 unit tests, test typechecking and Markdown link
validation passed. Evidence is in `output/ui-page-iterations/20-merge-review/`.
Exact original-client visual and text parity remains unverified; the production
build was not rerun.

Commit: `Refine defense merge review and preserve exact paid inputs`.

**Next:** 21 — Hero Hall.


### 21 — Hero Hall

The full roster was a long undifferentiated list, with no direct way to reach
another hero. At the current Hall cap, non-King heroes incorrectly reported
maximum hero level even when the next level had a locked Town Hall/Hall gate.
The baseline also offered gem finishing with insufficient gems and clipped
long cap and cancellation text on narrow phones. The pass uses the actual
[Hero Hall client-derived gates](../reference/official-wiki/heroes-pets/hero-hall.md),
hero levels and upgrade rows, model lineup, equipment/pet records and gem
quotes instead of a separate UI progression table.

- The completed Hall has a fixed roster selector with all six names and lock
  labels; View jumps to and focuses that hero's heading. The lineup panel lists
  the actual occupied slots in order and distinguishes selected heroes who
  cannot deploy while upgrading. The practice action remains in a fixed footer,
  disabled with guidance if there is no ready army. The missing Hall, locked
  Town Hall, first-Hall construction, Hall upgrade and joining-hero states are
  distinct; the construction action locates the actual Hall.
- Each hero has a compact portrait/status, combat values and next-level
  comparison using their equipped loadout, actual level ceiling and next
  requirements. Upgrade sections show the precise cost, resource, time, builder
  availability, live balance and storage capacity. A true maximum is distinct
  from a temporary Town Hall or Hall cap. Gem finish and Hammer actions reflect
  their actual eligibility; the work-in-progress state shows a timer and
  progress, book availability, and the model's cancellation refund. The
  existing automatic lineup replacement order and Warden mode are unchanged.
- Non-King upgrades can use the model's existing gem shortfall route when the
  cost fits storage; the King retains his existing resource-only gate. A
  shortfall action says Review missing resources and presents the estimate;
  the retry rechecks the reviewed level, Hall, builder and storage before
  accepting gems. The King and other heroes use the same existing cost and
  duration rules. Passive currency changes patch the controls in place.
- Upgrade, cancel, finish, Book, Hammer and swap actions restore focus to the
  relevant hero or its next enabled action. The equipped-item and Pet House
  links keep the originating hero/card scroll on return; those destination
  pages are separate iterations. The 44-pixel targets, wrapping cost/refund
  text, compact landscape header and roster selector keep all controls
  reachable at phone and desktop sizes.

**Verified:** 645 before/after presentations (all 18 Town Hall tiers, 129
Tier/state combinations, five viewports). The baseline's 657 control geometry
failures and 35 overflowing bodies fell to zero, with 14,505 final control
observations (13,275 before) and 3,690 displayed roster cards (3,660 before).
The 170 false maximum messages for non-final tiers fell to zero. The durable
regression also covers affordable-storage shortfalls (650 presentations, 3,720
hero cards and 14,690 control observations). Actual controls exercised all six
hero jumps, lineup swaps, upgrade/cancel/Keep/Book/gem-finish/Hammer actions,
equipped-item and pet return links, Warden mode, practice, Hall locating,
resource review cancellation/stale payment/success and both safe-area layouts.
Fourteen distinct focused browser cases, 70 unit tests, test typechecking and
Markdown link validation passed. Evidence is in
`output/ui-page-iterations/21-hero-hall/`. Exact original-client visual and
text parity remains unverified; the production build was not rerun.

Commit: `Refine Hero Hall roster, level gates and upgrade feedback`.

**Next:** 22 — Hero Equipment / Blacksmith.


### 22 — Hero Equipment / Blacksmith

The baseline covered all 42 items, including nine ownership, cap and payment
states for each. It allowed an Upgrade button at the current forge cap even
though the model refused it. The long ability identifier rows were not usable
player-facing information, and the wallet/catalog overflowed compact phones.
The [equipment dossier](../reference/official-wiki/heroes-pets/hero-equipment.md),
[Blacksmith data](BLACKSMITH.md), pinned items, abilities and spells, and the
existing model transactions supply the underlying item types, costs, levels,
ability attributes and upgrade restrictions.

- The ore wallet (actual held/capacity for all three ores), gem balance, forge
  level and hero tabs remain available while browsing. The paired slot cards
  and all 42 catalog tiles show meaningful states. Tabs return to their
  catalog; selecting either equipped slot or a catalog item opens the exact
  detail and focuses its heading. Back to catalog restores the selected tile.
  The active tab remains reachable with touch and keyboard navigation.
- Every item's original description and attribute labels are authored from
  the retained mechanics rather than exposing raw internal ability IDs. Typed
  values come from the linked ability/spell row at the inspected level, and
  the table compares the current and next levels where available. Forge
  previews, locked Common items, unowned Epics, the actual current cap and
  global maximum have separate labels. The required forge tier is explicit
  and capped upgrades are disabled. Both equipment slots support the model's
  existing move/exchange behavior; the UI never invents another item.
- The upgrade quote names each required ore, current balance, missing quantity
  and instant/no-builder behavior. Missing ore opens an explicit review with
  the reviewed item/level, stored ore contribution, exact missing prices,
  current gem balance and reviewed gem ceiling. The live actual price may
  decrease (including to zero); an increased price or stale level disables
  confirmation until the user cancels and reviews again. A successful
  transaction uses the model's existing expected-level and gem-ceiling check.
  Cancel or Close does not charge; the original item and appropriate focus
  remain on return. Epic purchase availability follows the existing price and
  wallet rules. No game economy, upgrade, equip or acquisition rules changed.
- All action targets meet 44 pixels. The persistent wallet and horizontally
  scrollable tabs remain separate from the content; compact landscape item
  cards and wrapped text address the short-screen clipping. The missing or
  constructing forge identifies the actual Shop or locate action.

**Verified:** 1,890 before/after screen presentations (42 items × nine states ×
five viewport sizes). The baseline's 1,890 undersized Close controls and 756
horizontal body overflows fell to zero; 37,210 final control observations
(34,780 before) passed. All 190 incorrectly enabled cap-state upgrade
observations were corrected. The attributes were checked at every retained
item level and gates across all ten forge levels. Every item was opened from
its own catalog tile, moved through both equipment slots, upgraded with ore,
and taken through ore review cancel and confirm; every unowned Epic was
purchased through its named action. All six tabs and both equipped-slot
links per hero, preview/locate, Hero Hall and Trader return paths, live
repricing, stale-level rejection, and portrait/landscape cutouts passed.
Sixteen focused browser cases, 70 unit tests, test typechecking and Markdown
link validation passed. Evidence is in
`output/ui-page-iterations/22-blacksmith/`. Exact original-client visual and
text parity remains unverified; the production build was not rerun.

Commit: `Refine Blacksmith inventory, ability attributes and ore review`.

**Next:** 23 — Pet House.


### 23 — Pet House

The original roster displayed all twelve pets, but gave only level text and
bare hero names. During research the other pets lost their upgrade information;
there was no clear report of which hero could actually deploy its pet, or which
companion would be displaced by a new assignment. The pass uses the retained
[Pet House dossier](../reference/official-wiki/heroes-pets/pet-house.md), native
pet rows and linked ability/spell attributes, and the model's actual research,
lineup, boost and assignment rules.

- The fixed roster index reaches every pet (including locked pets). The
  research overview names the running job and provides a direct View research
  action. The hero pairing overview distinguishes ready, researching,
  upgrading-hero, benched and unassigned cases. Missing House, Town Hall 14
  gate, construction with a live timer, House upgrade and joining-pet states
  are distinct, with the actual Shop or locate action where appropriate.
- Each pet has an authored description, current and next-level attributes
  read from the retained pet/ability rows, an explicit current cap and the
  next required Pet House tier. The Hero Potion's battle level and the Pet
  Potion's remaining time are separate from permanent pet levels. Research
  displays the actual Dark Elixir cost, time, storage capacity and no-builder
  requirement. Other pets explain the occupied slot instead of silently
  dropping their next-level quote. Hammer remains available for a different
  eligible pet during research, matching the model's independent instant
  upgrade. Gem finish, Book and Hammer actions follow actual availability.
- When Dark Elixir is insufficient, the normal research action stays disabled.
  If the price fits storage, a separate Review missing resources button opens
  the model's existing gem offer. The retry rechecks the original pet level,
  Pet House cap, research slot and storage before accepting gems. Live
  affordability and finish-gem updates retain the current card and update
  focus if a control becomes unavailable. The resource, timer, and assignment
  rules themselves are unchanged.
- Assignment buttons name the full hero and their current companion, describe
  moving the selected pet or replacing its previous assignment, and distinguish
  the current selection from other choices. All actions leave focus on the
  named pet or its next enabled action. The Hero Hall → Pet House route retains
  its originating launcher and scroll. Responsive grids and compact landscape
  navigation keep the Close and all other controls at least 44 pixels.

**Verified:** 520 before/after screen presentations (104 tier/state
combinations across five viewport sizes), 6,000 pet cards and 26,360 final
control observations (23,990 before). The 520 undersized Close observations,
10 body overflows and 60 enabled-but-unaffordable gem finish observations fell
to zero. All 12 pets' attributes were checked at all retained levels and caps
across all 12 House tiers. Every roster jump, all 72 pet/hero assignment
actions, displacement/unassignment, research, gem finish, Book and Hammer
were exercised for the named pets; independent Hammer during another job,
resource review cancellation/stale payment/success, Hero Hall returns,
cutout simulations, potion/Book reload and battle availability all passed.
Ten distinct focused browser cases, 79 unit tests, test typechecking and
Markdown link validation passed. Evidence is in
`output/ui-page-iterations/23-pet-house/`.
Exact original-client visual and text parity remains unverified; the production
build was not rerun.

Commit: `Refine Pet House roster, assignment and research readiness`.

**Next:** 24 — Hero's Journey.


### 24 — Hero's Journey

The baseline covered all 113 milestone rows, but a fully reached track said
"Track complete" even when all rewards were still waiting. Claim actions did
not preview storage or inventory overflow, equipment rewards only named the
hero, and an equipment quest omitted the model's fallback starting item.
The track is server-configured and has no client table; the retained
[Journey catalog](HEROES-JOURNEY.md), actual quest and claim model, hero
progression and item/ore records are the source of the UI facts in this pass.

- The fixed toolbar shows the total permanent hero levels against the final
  milestone, not a misleading next-threshold fraction. It distinguishes
  reached, claimed/started and currently available rewards. Ready and Next
  jump to their exact milestone; the selector reaches the overview and all
  113 tiers. Claim and Start actions name their exact milestone for assistive
  technology and focus the claimed row or active quest after the transaction.
- Claimable resource and ore rows preview the amount that fits and the amount
  that will be lost; magic-item rows preview kept items and the exact gems
  from selling overflow. Equipment rows name the next unowned Epic if claimed
  now, or the Starry Ore fallback and its capacity limit. Claimed rows do not
  pretend to know a previously granted Epic because the model records only
  the tier, not that item's identity. Skin rows explain that they are recorded
  but not drawn here. Resource preview changes patch the existing row in place.
  Reward/quest toasts report actual accepted amounts, rather than overstating
  what entered a full storage. Claim rules and payout amounts are unchanged.
- The active quest card displays the exact hero, qualifying item (including
  the starting-item fallback for an unowned target), stars, live countdown,
  and the existing three-chest reward condition. It explains if the required
  hero is absent, upgrading, benched or missing the equipment. Preparation
  links open the exact Hero Hall or equipment destination and return to the
  originating Journey control. When ready, Play ladder match uses the current
  model lineup. The row distinguishes active, completed, ended and blocked
  quests; the current local no-resume behavior is explicit.
- The overview exposes all six actual hero levels and links to Hero Hall; the
  held magic-item inventory shows real counts, limits and eligible hero Book
  actions and links to Magic items. The locked Town Hall gate, missing Hall
  and building Hall have their respective progression, Shop and Locate routes.
  Narrow layouts wrap outcome text and keep every control at least 44 pixels.

**Verified:** 160 before/after presentations, 16,385 milestone rows and
10,040 final control observations (9,100 before) over five viewport sizes.
The baseline's 160 undersized Close observations fell to zero, with no body
overflow. All 113 threshold boundaries and their actual reward transactions
were checked in normal, full and partial-storage/inventory states. All 37
quest targets were checked against the model's equipment and lineup rules.
The browser action sweep jumped to every tier and exercised all 113 Claim/Start
actions, with all 37 quests ended through the actual expiry rule to test the
next quest. Live reward/countdown updates, every hero Book target, the Hero
Hall/equipment/inventory return links, the actual ladder launch, locked
facility routes and portrait/landscape cutouts passed. Six focused browser
cases, 147 unit tests, test typechecking and Markdown link validation passed.
Evidence is in `output/ui-page-iterations/24-hero-journey/`. Exact original-client
visual and text parity remains unverified; the production build was not rerun.

Commit: `Refine Hero’s Journey milestones, reward previews and quest readiness`.

**Next:** 25 — Helper Hut.


### 25 — Helper Hut

The review covers the three implemented helpers, all 27 individual purchases,
Town Hall and gem gates, maximum levels, ready/no-job, working, resting,
recurring and stopped assignments, all construction/upgrade/research targets,
and the six directions of resource conversion. The retained
[Helper Hut catalog](../reference/helpers/README.md) and
[helper mechanics](HELPERS.md), including the additive potion timing audit,
provide the level, gate, cost, work and conversion inputs. The catalog's
Prospector is not a playable feature in this version.

- The locked, missing and constructing facility states have their actual
  Town Hall progression, Shop and Locate routes. A helper index shows the
  hired count and real gem balance and jumps directly to each card. The
  Close button meets the 44-pixel target on all tested viewports.
- Every level displays its next cost, Town Hall requirement and the specific
  next rate or conversion limits. Locked cards identify these first-level
  stats as previews. Gem shortfall, remaining balance, working restriction,
  free hire and maximum-level states match the existing model checks; the
  focus remains on the upgraded card when its buy action disappears.
- Job rows identify duplicate buildings by position, distinguish ordinary
  upgrades, construction, gear-up, supercharge, weapon, guardian and crafted
  module work, and show hero/research level transitions. Live helper progress
  previews split at potion expiry and cap at completion, and active work shows
  the shorter projected session and the actual target's remaining upgrade time.
  The saved-time counter and recurrence/stop state are kept current without
  changing the assignment rules.
- Alchemist source and destination choices exclude a same-resource exchange.
  All seven levels' limits and bonus are shown; the range, available balance,
  free destination room, generated output, amount actually stored and exact
  overflow are calculated by the existing transaction formula. Selecting zero
  or losing all available source resources now disables Convert immediately.
  Balance and preview changes update the existing slider rather than remounting
  it; changing source resets the quote, re-selecting the same source preserves
  the amount. After conversion the resting timer replaces the actions.

**Verified:** 116 states at five viewport sizes (580 before/after presentations)
with 3,975 baseline and 5,685 final control observations; the baseline's 580
undersized Close controls fell to zero, with no inaccessible controls or body
overflow. The 71 focused unit tests include every helper level, all 42
level/direction combinations under full/partial/open storage, and helper
progress with and without overlapping potions. All eight focused browser cases
exercise purchases, assignment controls, stopped recurrence, live time and gem
updates, six conversion paths, the facility routes, narrow layouts and the
existing Book/reload behavior. Typechecking and Markdown links passed. Screenshots
and the control audit are in `output/ui-page-iterations/25-helper-hut/`.
The original-client visual and full-text parity remain unverified; this pass
retains the game's own authored visual design and does not add native assets.
The production build was not rerun.

Commit: `Refine Helper Hut assignments, level quotes and conversion receipts`.

**Next:** 26 — Crafting Station.


### 26 — Crafting Station

This pass uses the retained [Crafting Station evidence](CRAFTING-STATION.md):
all three defenses and their nine independent module tables, the pinned
client's Town Hall and timing facts, actual damage/health/effect projections,
visual tier thresholds and the existing station/builder model. The local
one-module-at-a-time rule is unchanged; Sparky Stones and rotating crafting
phases remain unimplemented.

- The fixed index shows the deployed defense, free builders and gem balance,
  and jumps to each defense. The empty platform explains its 1,000 hitpoints
  and lack of attack. The wrong/missing/constructing station states have
  working Open, Shop, progression or Locate routes. Each card identifies its
  independent total level and visual tier, displays the real range, cadence
  and special effect, and previews the current and next module values,
  including a visual-tier transition where applicable. Free switching
  preserves every module level and does not interrupt work on another defense.
- Every module presents the exact resource, price, duration and Town Hall
  gate, current storage and balance, and the real blocking reason. A shortfall
  within storage capacity can finally open the already implemented gem review;
  cancel restores the original module and successful review focuses its running
  row. The offer rechecks station identity, module level, Town Hall,
  builder/station occupancy and storage before debiting gems, preventing an
  outdated offer from charging for a job that can no longer start. No cost or
  upgrade time was changed.
- The running module has the live timer, progress bar, actual finish-gem
  quote and preferred available Book, even when a different defense is on the
  platform. Finish and Book actions affect the exact running target and return
  focus to its next upgrade or maximum-level row. The live funding and timer
  patches update the existing controls rather than rebuilding the whole page.
- The narrow layout wraps the former overflowing card headers, large prices,
  and multi-line stats. Portrait and short-landscape layouts keep the defense
  index reachable, and every button, including Close, is at least 44 pixels.

**Verified:** 197 states × five viewport sizes (985 before/after presentations),
10,585 baseline and 14,430 final control observations. The baseline's 985
undersized Close observations and 131 overflowing narrow states fell to zero.
The 155 focused unit tests compare every one of the 81 module transitions,
all nine module funding paths and stale-offer conditions with the model,
including effect values, visual tiers and existing item/combat rules. The
browser sweep exercises all 81 purchases and gem finishes, every Place and
jump action, all nine resource reviews, cancellation, actual shortfall payment
for each resource, zero-gem and blocked offers, timer/progress, both Book
routes, facility navigation, and existing art-tier/reload tests. All twelve focused browser cases, strict
and test typechecking, and Markdown link validation passed. Screenshots and
the full control audit are in `output/ui-page-iterations/26-crafting-station/`.
Exact original-client visual and full-text parity remain unverified; the
interface retains the authored Crown & Clan design. The production build was
not rerun.

Commit: `Refine Crafting Station module quotes, upgrade reviews and timers`.

**Next:** 27 — Magic items.


### 27 — Magic items

The retained [Magic items catalog and rules](MAGIC-ITEMS.md) supply all 21
pinned-client item definitions, stack limits, sale values and boost effects.
The local Mighty Morsel is retained as the 22nd inventory entry without an
implemented effect. The inventory audit covers every entry empty, held,
full and with legacy surplus; active/expired timed effects, full/partial/missing
storage, capped or missing combat units, and every running Book target type.

- The fixed inventory index shows total held items, owned kinds, active boosts
  and gem balance; it jumps to each of the 22 cards and links to Weekly Deals.
  Held items stay first; active timers remain visible even with zero potions
  held. Counts distinguish empty, full, remaining slots and legacy surplus.
  All 21 sale actions show the exact one-item gem return; focus remains on the
  item when its last copy moves to the empty group. The retained, zero-value
  Mighty Morsel cannot be accidentally sold through the model.
- Runes display storage balance, capacity and the exact amount they add.
  Full and missing storage states disable Use with the actual reason. Each
  timed potion shows duration, work-rate or combat-level effect, remaining
  time and extension total. The same model issue used by the transaction
  disables Power/Hero Potions when no level can be raised. Countdown, wallet,
  Rune and potion updates patch the mounted controls.
- Books identify the actual building/location, construction, weapon, guardian,
  gear-up, supercharge, crafted module, hero, pet or troop/spell research job
  and its level/remaining work. Specific Books retain priority; the Book of
  Everything explains reserved targets. An inventory action verifies the
  selected job identity and Book before consuming it, instead of silently
  finishing a different research or using a different item if the target changes.
- Contextual Hammers link to Buildings, Laboratory (spell filter for the spell
  Hammer), Hero Hall or Pet House. Wall Rings report currently affordable
  upgrades and link to the filtered wall directory; Super Potion opens the
  Super Troop catalog and returns to the original inventory control; Shovel
  locates a real eligible obstacle and focuses its existing action. These
  routes do not change the original item prerequisites or consume an item.
  The former undersized Close control and all new controls meet the 44-pixel
  target on the audited portrait and landscape sizes.

**Verified:** 98 state fixtures at five viewport sizes (490 before/after
presentations), 3,620 baseline and 5,200 final control observations, with zero
undersized/unreachable controls or horizontal overflow after correction. The
69 focused model/preview tests and ten focused Chromium browser cases passed,
including all 21 sales, all three Runes, six timed potion activations/extensions,
specific and fallback Book actions, stale research rejection, every navigation
route, and the existing Hammer, Shovel, Super Potion/reload and Trader checks.
The earlier viewport-only potion test now explicitly scrolls to the expanded
card and checks its live boost rather than assuming it is on the first screen.
Typechecking and Markdown links passed. Evidence is in
`output/ui-page-iterations/27-magic-items/`. Exact original-client visual and
full-text parity remain unverified; this is the authored Crown & Clan UI.
The production build was not rerun.

Commit: `Refine Magic items inventory, live previews and item routes`.

**Next:** 28 — Weekly Deals.


### 28 — Weekly Deals

The retained [Trader catalog and rules](TRADER.md) establish the nineteen
paid offer types, weekly quantities, bundle prices, the free Glowy Ore,
Town Hall 6/8 gates and source-derived item/ore limits. The local Tuesday
08:00 UTC rollover and week-seeded six-deal selection are unchanged; a live
server's rotating deals and price variation are not available in this game.

- The fixed summary shows the actual number of currently eligible offers,
  remaining weekly purchases, gem balance and the absolute UTC reset date.
  The countdown updates on the open page. At the boundary the entire rotation
  and stock restock, not just the clock. The purchase button supplies its
  displayed week to the model; a stale button cannot debit gems or claim a
  free bundle in the next week, even if the same offer ID reappears.
- Every card identifies its exact bundle, remaining quantity, weekly stock,
  price, held item/ore balance and room. A ready offer previews its actual
  post-purchase holdings and gems. Full/partial/legacy-surplus storage, gem
  shortage, locked Town Hall and claimed/sold-out states give separate
  reasons. Storage must accommodate the whole bundle; these purchases do
  not sell overflow. Ore storage follows the existing level-one fallback
  even before the Blacksmith is built.
- Purchases return focus to the same offer, or its heading once stock or
  storage blocks another buy. The full-storage route opens the exact magic
  item in inventory or the Blacksmith for ore; on return the offer reflects
  newly freed room. The locked gate leads to Town Hall progression; Epic
  Equipment and Magic items remain separate navigable destinations. The
  footer keeps both routes within the window at compact breakpoints.
- The live patch updates the existing buy control, wallet, stock and
  storage/shortage reasons without rebuilding the page between timer or
  resource changes. Only the rotated catalogue or changed gate requires a
  structural refresh. Offer tables, pricing and stock rules are unchanged.

**Verified:** 201 states across five viewports (1,005 before/after presentations),
10,050 baseline and 10,350 final control observations. The baseline's 1,005
undersized Close controls fell to zero, with no unreachable controls or
horizontal overflow. All 26 natural weekly rotations, all twenty offers
through their entire weekly stock, every exact-room/price transaction and
storage/gem shortage, live countdown/rotation, stale-button recheck, free
restock, gate and storage routes, return focus and both footer destinations
were exercised. The existing Trader camp, free claim, Epic purchase and
compact-footer regressions were included. All 55 focused unit tests and nine
Chromium browser cases passed, along with strict/test typechecking and Markdown
link validation. The prior Epic navigation test now targets the inventory’s
current Weekly Deals button rather than its former footer location. Evidence
is in `output/ui-page-iterations/28-weekly-deals/`. Exact original-client visual and
full-text parity remain unverified; the interface retains its authored Crown &
Clan design. The production build was not rerun.

Commit: `Refine Weekly Deals quotes, live restock and storage routes`.

**Next:** 29 — Epic Equipment.


### 29 — Epic Equipment

The retained [Trader](TRADER.md) and [Blacksmith](BLACKSMITH.md) evidence
establish the permanent 1,500-gem Epic unlock, all 18 playable Epic items,
their six hero assignments, levels, ability rows, forge caps and equipment
slots. This page is the local permanent catalogue, not the live server's
changing Epic offers; weekly purchases remain separate.

- The collection summary and all recruited hero tabs show actual ownership
  counts. Tabs use the visible hero's exact catalogue, retain the active
  selection, reset the content scroll when switching heroes, and remain
  touch/keyboard-reachable. An empty roster points to Hero Hall, and the
  missing, locked or constructing Blacksmith offers Requirements, Town Hall
  progression or the actual Locate action.
- Each Epic card labels the intended hero, active/passive ability, current
  level or level-one preview, selected equipment slot, and actual forge cap
  or maximum. The compact effect preview uses the same authored descriptions
  and typed source-row attributes as the Blacksmith details. A retained level
  above the forge cap is not presented as an available upgrade.
- Price and eligibility use the Blacksmith's existing view/model rules. Ready
  offers show exact remaining gems and explicitly state that purchase does
  not alter the equipped slots. Missing gems and forge status have distinct
  reasons; owned items cannot be bought twice. Wallet, eligibility and counts
  patch in place; purchase focuses the owned card. An old catalogue action is
  rejected if its hero has left the displayed roster or the selection changed.
- Details opens the named item's existing Blacksmith screen, both before and
  after ownership. Back restores the hero, card, scroll and Details control;
  buying from Details or equipping there is reflected on return. Epic purchase
  leaves the weekly record, ores and loadout unchanged until the user explicitly
  equips an item. Weekly Deals remains the fixed footer route, including short
  portrait and landscape layouts.

**Verified:** 177 states × five viewport sizes (885 before/after presentations),
12,300 baseline and 12,480 final control observations. All 885 undersized
Close controls were corrected; no inaccessible controls or horizontal overflow
remain in the tested states. The 97 focused unit tests compare all 18 purchases,
all 486 level previews, every forge/wallet gate, ownership and slots with the
actual model and Blacksmith. The browser suite exercises every hero tab,
all 18 purchases, all unowned and owned Details routes, equipment actions,
exact gem quotes, stale hero selection, facility/navigation routes and compact
footer checks, including the existing Epic and Weekly Deals regressions. All
six focused Chromium browser cases, strict/test typechecking and Markdown
link validation passed. Evidence is in `output/ui-page-iterations/29-epic-equipment/`.
Exact original-client visual and full-text parity remain unverified; the UI
retains its authored Crown & Clan design. The production build was not rerun.

Commit: `Refine Epic Equipment catalogue, previews and purchase readiness`.

**Next:** 30 — Treasury.


### 30 — Treasury

The retained [Treasury and Star Bonus data](TREASURY.md) supply the eighteen
Town Hall capacity rows, separate bank and storage balances, the fourfold
Town Hall boost, collection and banking rules. Clan Castle level does not
change the local capacity; Clan Perks and clan-only payouts are not implemented.

- Every bank row shows actual held/capacity, Treasury room, village storage
  balance/capacity and remaining storage room. The two transfer amounts
  explicitly distinguish what Collect will move and what remains banked.
  Full, partial, empty, blocked and retained-surplus states are separate. Dark
  Elixir retains its Town Hall 7 gate, but a legacy nonzero balance below the
  gate is visible rather than silently omitted. The capacity meter's accessible
  value clamps to its valid range and its text reports actual surplus.
- Collect is enabled only when at least one banked resource can actually move.
  The UI and model share a whole-unit transfer calculation. Fractional free
  room below one unit no longer consumes part of a banked resource, which
  could previously produce a non-integer Treasury value rejected by save
  validation. All ordinary integer collection, resource and Clan War Wealth
  amounts are unchanged. Actual collection creates a receipt and focuses its
  heading; the current balances remain separately visible.
- The next Star Bonus preview shows current-player reward, fitting amount
  and discarded amount for each resource, including the live boost/cooldown.
  It explains that deposit overflow is lost while collection leftovers stay
  banked, and ore goes to the Blacksmith. View Star Bonus opens the existing
  Achievements card and returns to this Treasury state. View village storages
  opens the existing filtered Buildings directory. The locked, missing and
  constructing Castle routes point to progression, Shop or Locate; a running
  Castle upgrade does not disable an already available Treasury. Previously
  banked loot remains visible when the Castle itself is unavailable.
- The balance, transfer and bonus previews and Collect eligibility update
  without replacing mounted controls. Footer and Close stay reachable on
  narrow portrait and short landscape viewports.

**Verified:** 184 states × five viewport sizes (920 before/after presentations),
1,840 baseline and 3,680 final control observations. The 920 undersized Close
observations fell to zero; all final controls fit with no horizontal overflow.
The 50 focused unit tests compare all 18 Town Hall transfer and deposit quotes,
ordinary and boosted bonuses, legacy/empty/blocked/partial and fractional-room
states with the actual model. The browser suite executes every Town Hall's
collection and receipt, live room changes, boosted deposit and expiry through
Achievements, storage and facility routes, and the existing boosted, ladder
and stacked-bonus cases. All eight focused Chromium browser cases, strict/test
typechecking and Markdown link validation passed. Evidence is in
`output/ui-page-iterations/30-treasury/`.
Exact original-client visual and full-text parity remain unverified; this is
the authored Crown & Clan UI. The production build was not rerun.

Commit: `Refine Treasury transfer previews, receipts and bonus navigation`.

**Next:** 31 — Treasure purchase confirmation.


### 31 — Treasure purchase confirmation

The retained [Gem purchases](GEM-PURCHASES.md) and gem-cost catalog determine
all nine packs, the fixed 10%/50% shares, remaining-room fill pack, storage
limits and piecewise gem prices. The review keeps the selected pack identity
and the amount/price the player actually reviewed.

- The confirmation identifies its exact resource and pack, current storage,
  capacity, free room, amount added, projected storage after purchase and
  current/remaining gem balances. Full, over-capacity, missing storage,
  insufficient gems and unavailable selection have distinct explanations.
  The existing title and resource price wording remain; the rest of the
  presentation is authored and uses the actual model quote.
- A live wallet or storage change patches the mounted facts and controls.
  If a fixed pack still fits and its amount/price are unchanged, it remains
  ready. If the amount or price changes (upwards or downwards), the previous
  and current terms are both shown and the new quote must be accepted before
  Buy becomes enabled. The purchase command also checks the reviewed amount
  and gem price at dispatch; a stale click cannot debit either currency or
  silently buy another amount. A failed purchase remains in the dialog.
  Explicit renewed review is a local UX decision, not a claim about the
  native client's unspecified stale-quote handling.
- A fill pack transfers whole resource units: less than one unit of room
  no longer offers a fractional pack that the integer display would show as
  zero. Normal integer resource quantities and source-derived prices are
  unchanged. Cancel, Close and Escape leave balances unchanged; success
  uses the actual model debit and collect sound. Returning restores the
  Treasure tab, originating tile and focus, including the tile heading if
  the pack has become blocked. The fixed footer preserves both decisions in
  short landscape and narrow portrait windows.

**Verified:** 277 states × five viewport sizes (1,385 before/after presentations),
4,145 baseline and 4,225 final control observations. All 1,385 undersized Close
controls were corrected, and final controls had no sizing/reachability or
horizontal overflow failures. The 43 focused unit tests cover nine packs at
every Town Hall, all thresholds, exact gem prices, fractional room and stale
amount/price rejection. Focused browser cases exercise every pack, Cancel and
purchase, return focus, dynamic storage/wallet changes, changed quote acceptance,
stale DOM dispatch, missing selection, compact layouts and existing Treasure,
resource-shortcut and shortfall regressions. All eleven focused Chromium browser
cases, strict/test typechecking and Markdown link validation passed. The old
broad audit fixture now
uses the actual integer 10% share rather than `0.1`. Evidence is in
`output/ui-page-iterations/31-treasure-confirmation/`. Exact original-client
visual and full-text parity remain unverified; the production build was not rerun.

Commit: `Refine Treasure confirmation quotes, stale review and Shop return`.

**Next:** 32 — Resource shortfall confirmation.


### 32 — Resource shortfall confirmation

The retained [Gem purchases data](GEM-PURCHASES.md) supplies the three
resource price curves, storage rule and the existing shortfall prompt. The
same offer serves all fifteen existing model routes: Shop building and
decoration placement, obstacle clearing, building and wall upgrades, gear-up,
Laboratory research, defense merge, Crafted Defense module, Guardian,
supercharge and Town Hall weapon upgrades, Super Troop boost, non-King hero
upgrade and pet research. The King retains the resource-only gate documented
in iteration 21; no separate gem purchase for him was introduced.

- The dialog identifies the refused action and its whole price, current
  resources, maximum storage, missing resources, gem cost, current wallet
  and projected remaining gems. The explicit original request identity is
  retained. No selection, insufficient gems, fully funded without gems,
  changed amount or price, storage loss, a changed/occupied job and battle
  restrictions have distinct feedback. The existing retained source wording
  is kept for the ordinary shortfall and insufficient-gem prompts; additional
  labels, status text and comparison layout are authored.
- Both the quote and the eligibility of the original action update while
  the dialog is open. An edited quote must be explicitly accepted before
  payment, even if the changed amount costs the same number of gems. The
  acceptance and payment commands each recheck the displayed terms; stale
  clicks cannot debit an unreviewed amount. If the resources are now
  sufficient, continuing spends zero gems. If the original action becomes
  unavailable the payment control becomes a separate Return to review action
  that cannot purchase even if eligibility recovers before dispatch.
  Every route has a pre-payment identity/eligibility check, in addition to
  checking storage and wallet. Explicit re-review is the local UX decision,
  not a documented native-client rule.
- Cancel, Close and Escape leave both currencies and the original job
  unchanged, restoring the corresponding Shop, contextual selection or
  source panel and focus. Success starts the exact requested action only
  once; a Shop purchase instead holds the selected item for placement, with
  its resource cost still available until actually placed. The footer keeps
  both choices reachable while the detailed comparison scrolls. Resource
  fractions, when present, are displayed rather than silently floored.

**Verified:** 253 states × five viewport sizes (1,265 before/after
presentations), 3,785 baseline and 3,790 final control observations. All 1,265
undersized Close controls were corrected, with no final sizing, hit-target or
horizontal overflow failures. The 225 focused unit tests cover all 15
existing routes (decline, confirm once and invalidate), changed and unchanged
price thresholds, all currencies, insufficient/exact wallet, paid and
zero-gem continuation, changed action identity, storage loss and battle
refusal, alongside the existing gem, merge, Crafting Station, Hero Hall and
Pet House tests. Focused Chromium browser cases exercise the Shop, research,
Dark Elixir, live update, stale action/acceptance dispatch, zero-gem review,
return focus and five-size touch layout, plus existing source-route
regressions. All 25 distinct focused Chromium cases passed across the two
regression runs (14 in the final route/race run). Strict/test typechecking
and Markdown links passed. Evidence is in
`output/ui-page-iterations/32-shortfall/`. Exact original-client visual
and full-text parity remain unverified; the production build was not rerun.

Commit: `Refine resource shortfall review and transactional eligibility`.

**Next:** 33 — Achievements / Star Bonus.


### 33 — Achievements / Star Bonus

The retained [Achievements catalog](ACHIEVEMENTS.md) and
[Treasury/Star Bonus rules](TREASURY.md) supply the 36 supported Home Village
achievements (104 reward tiers), 15 unavailable online-system achievements,
23 league reward tables, five-star requirement, cooldown, stacking, and
Town Hall boost timing. The existing profile and reward-screen representation
is an authored interface.

- The profile shows the chief XP progress, gem wallet, all existing village
  statistics and separate Goblin map stars (the scope counted by achievements).
  Both section jumps focus their heading; the conditional Starter Pass entry
  is retained. The achievement summary counts already claimed tiers and
  completed cards independently from the currently claimable next tiers.
  Each card shows its actual tier, clamped progress, exact reward and state;
  larger values wrap without truncation. Earned tiers sort first, while the
  fifteen unsupported online entries retain their explicit explanation.
- Each claim command includes the displayed tier, so a stale click cannot
  take a later earned tier. The actual model pays gems and XP once. The
  inline receipt records what was claimed and focus follows the same card
  even if it changes position in the list. A completed card no longer has a
  claim button. The Awards badge still includes available Starter Pass tiers.
- The Star Bonus progress distinguishes insufficient stars and cooldown
  (including both simultaneously), carried stars, stacked bonus, active
  Town Hall boost and expiry. The live reward table shows gross, accepted
  and discarded amounts for each currency, using the actual destination.
  Gold, Elixir and Dark Elixir go to the Treasury when the Castle is ready
  or otherwise village storages; ore goes to the ore balance. The model and
  both preview surfaces share a whole-unit deposit, so less than one unit of
  remaining room cannot consume a fractional reward. Automatic ladder payout
  and normal integer rewards/cooldown rules are unchanged. Collect uses
  five stars even when room is exhausted; the preview explains that loss.
- A manual collection rechecks the displayed cycle, destination and reward
  amounts, rejects stale terms without consuming stars, and displays a
  receipt of the actual accepted and lost amounts. The Treasury link and
  Back restore the originating profile control; the Treasury's existing
  View Star Bonus route still works. These previews, explicit stale-result
  checks, section jumps and receipts are local UX choices, not claims about
  the exact native client's controls. All header and reward controls have
  phone-sized targets and large numbers wrap in narrow portrait layouts.

**Verified:** 66 states × five viewport sizes (330 before/after presentations),
12,365 baseline and 13,345 final control observations. The 330 undersized Close
controls and two narrow-profile overflow presentations were corrected.
The 190 focused unit tests exercise all 104 claimable tiers, all 23 leagues
with both destinations and boost states, independent gates, full/partial and
fractional room, stale claim and collection, stacking and the existing
achievement, Star Bonus and Treasury regressions. The browser suite executes
all 104 tier buttons and stale dispatches, receipt/focus/award badge, live
boost expiry, partial and full payouts, stacked collection and both Treasury
routes, along with the existing chief XP, Starter Pass, profile stats and
ladder settlement cases. All seventeen distinct focused Chromium browser
cases passed after correcting two test fixture issues. Strict/test typechecking
and Markdown link validation passed. Evidence is in
`output/ui-page-iterations/33-achievements/`. Exact original-client visual
and full-text parity remain unverified; the production build was not rerun.

Commit: `Refine achievement claims and live Star Bonus reward review`.

**Next:** 34 — Starter Pass.


### 34 — Starter Pass

The retained [Starter Challenges data](STARTER-CHALLENGES.md) supplies the
60 tasks across Town Halls 2–6, 26 reward tiers, 5,000-point final reward
threshold and automatic final grant when Town Hall 7 finishes. Five tasks
requiring an unavailable system are distinguished from the 55 supported tasks
(5,125 supported points out of the catalog's 5,600). The source's reward
amounts, reveal levels and task definitions remain unchanged.

- The profile summary and pass separate earned points from capped progress,
  claimed/claimable/storage-blocked tiers, completed/revealed challenges and
  tasks at later Town Halls. Each tier names its complete reward and exact
  score requirement. Point-locked, storage-blocked, ready, claimed and inactive
  states are distinct. Claim controls and the direct reward-tier selector
  retain thumb-sized targets; the independently scrolling track no longer
  snaps a subsequent button out of reach in the narrow layouts. Find ready
  reward locates the first eligible tile. The Town Hall group selector focuses
  the named group's heading; unavailable tasks retain the reason and supported
  tasks have local scope notes where the catalog mentions systems such as
  multiplayer or Builder Base.
- Resource grants show current whole-unit room and the missing space. Item
  rewards show inventory and the actual kept/sold amounts, including gem
  conversion. Manual claims recheck the displayed grant, points, capacity
  and exact tier index before paying. A stale click leaves rewards unchanged;
  a successful claim gives only that tier, displays the receipt and retains
  its horizontal scroll position and focus. Both the reward and progress
  controls update live without replacing the mounted button. Whole-unit
  capacity handling leaves a fractional free unit unused, including when
  the final grant is partial; existing integer rewards are unchanged.
- The inactive states distinguish Town Hall 1 (not yet unlocked), the
  completed pass, and a village already past the pass. While a Town Hall 7
  upgrade completes with the pass open, the final grant receipt lists the
  actual remaining tiers delivered, resource overflow and item conversions;
  already claimed tiers are not paid again. The session receipt is not a new
  save field and no historic receipt is inferred for older saves. The profile
  no longer links to the ended pass, and Back focuses a surviving profile
  control rather than the removed Starter Pass launcher. Added navigation,
  detailed payout review and receipt are local UX choices, not claims about
  the exact original-client controls.

**Verified:** 59 states × five viewport sizes (295 before/after presentations),
2,400 baseline and 7,335 final control observations. All 938 undersized or
clipped controls were corrected, with no remaining sizing, hit-target or
horizontal overflow failures. The 108 focused unit tests cover each of the
60 catalog challenges, all 26 tier rewards, exact thresholds, whole-unit
storage, item conversion and stale review, completed final grant and legacy
save behavior, plus the existing battle/Practice counting regressions. The
browser cases exercise all 26 tier jumps/claims, duplicate dispatch, live
storage and conversion, all five challenge groups and viewport sizes, the
Town Hall 7 receipt and profile return, and the existing Starter Pass/Awards
flows. All eight focused Chromium cases, strict/test typechecking and Markdown
link validation passed. Exact original-client visual and full-text parity remain unverified;
the production build was not rerun. Evidence is in
`output/ui-page-iterations/34-starter-pass/`.

Commit: `Refine Starter Pass reward track, challenge navigation and final grant`.

**Next:** 35 — Campaign.


### 35 — Campaign

The retained [Campaign rules](CAMPAIGN-RULES.md), [Practice data](PRACTICE-MODE.md)
and local [Ladder rules](LADDER.md) supply all 154 shipped stages: 90 Goblin
villages, 17 provided-army Practice lessons (including four appended after
the forged tail), and 47 authored fan-made raids. The existing order, path
prerequisites, stars, finite loot and battle rules are unchanged.

- Each card identifies its stage number and mode, exact open/locked,
  unearned/partial/three-star state, path or Town Hall gate, suggested Town
  Hall (not a gate), and named remaining resources including Dark Elixir.
  Depleted loot and a three-star clear with remaining loot are separate;
  provided-army lessons identify the supplied roster instead of requiring
  a home army. Fan-made entries remain explicitly labeled. The locked map
  preview is still available for inspection, while a locked attack cannot
  start. The retained source prerequisite names and ordinary attack labels
  remain, with the rest of the presentation authored.
- Both native navigation pickers remain mounted. Filter counts, showing
  count, empty results and all-stars-complete feedback derive from the
  model. The jump selector covers every stage, grouped by the four actual
  consecutive catalog ranges, rather than assuming that all Practice levels
  precede the fan-made tail. Continue and direct jumps restore the existing
  filter if it already contains the destination, otherwise reveal it in All.
  The enabled Attack/Scout or locked thumbnail receives focus and scrolls
  into view. Returning from a preview or Army preparation preserves the
  row identity and position. Unchanged cards and lazy-loaded map images
  remain mounted on model refresh; changed rows preserve loaded images
  instead of rebuilding the entire list.
- The fixed controls now distinguish the persistent Prepare/Manage army
  route, own-village timed practice, siege cargo when eligible, and the
  project's local trophy-only Ladder. The deterministic Ladder preview and
  dispatch agree on stage, opponent and stake; a stale displayed offer does
  not start or advance the match seed. Short viewports reserve at least
  100 CSS pixels for the scrolling list. The mode labels and re-review
  behavior are local choices, not documented native controls.

**Verified:** 37 states × five viewport sizes (185 before/after
presentations), 44,675 baseline and 44,840 final control observations. The
185 undersized Close controls were corrected. All 36 populated presentations
with less than 100 pixels of list space now meet that minimum, as do empty
filters. Final controls had no sizing, reachability or horizontal overflow
failures. The 208 focused unit tests compare every stage at all 18 Town Halls,
all filters and gate states, all 154 actual attack entries and remaining-loot
quotes, and stale Ladder preview dispatch, alongside the existing campaign,
native and ladder regressions. Focused browser cases exercise the actual
stage jump/scout/return actions, live card and map identity, mode launchers,
filters, Continue, narrow landscapes and the existing navigation regressions.
All 19 distinct focused Chromium browser cases passed, including all 154
jump/scout/return dispatches after a test fixture event-type correction.
Strict/test typechecking and Markdown link validation passed. All shipped
stages are playable; no currently pending source stage was available for
an independent live pending-preview test. Evidence is in
`output/ui-page-iterations/35-campaign/`. Exact original-client
visual and full-text parity remain unverified; the production build was not
rerun.

Commit: `Refine Campaign stage navigation, mode clarity and stable rows`.

**Next:** 36 — Scout village preview.

### 36 — Scout village preview

The [Campaign rules](CAMPAIGN-RULES.md#scout-review) and retained stage and
Practice records support every one of the 154 shipped villages and lessons.
The scout preview now distinguishes the actual stage, mode, stars, gate,
remaining loot and readiness before an attack. Its enlarged layout and
visible-defense list do not reveal concealed Teslas or traps. Counted
armed building types include their grouped levels and modes, with declared
opposing heroes separate from concealed garrisons.

- The live loot table distinguishes remaining loot, storage room, maximum
  fitting units and excess, including Dark Elixir and already-full or
  over-capacity storage. It uses the same whole-unit calculation as the
  battle's entry snapshot, not a guaranteed reward. Loot and capacity
  values update in place without remounting the preview.
- The home army summary reflects actual troop and spell housing, siege,
  ready heroes and unit levels. Practice lessons clearly identify their
  provided army, guide behavior, hero levels and supplied siege cargo.
  Available, locked, pending, and prepare states have corresponding
  actions and explanations. Stale preparation does not initiate a raid;
  attack and guided replay dispatch verify the selected stage and gate.
- Close, Back, Escape, Prepare/Manage army, Attack and Guided attack have
  a dedicated review. The fixed action footer remains reachable while
  scrolling the enlarged map and details. Preparation returns to the same
  opponent and restores the appropriate action focus when readiness changes;
  Back restores the originating list and row instead of resetting selection.

**Verified:** 446 states × five viewport sizes (2,230 before and 2,230 after
presentations), 7,050 baseline and 8,035 final control observations. All
2,230 undersized Close controls were corrected; final observations had no
undersized, obscured or unreachable controls, horizontal overflow or body
space below 100 CSS pixels. The 366 focused model tests include all 154
stage defense summaries and battle-entry loot-room calculations, all 17
provided-army Practice lessons, readiness and legacy campaign cases, and
existing campaign rules. All 18 distinct focused Chromium browser cases
passed, including every stage's mounted scout panel, live loot while the
panel remains mounted, stale and mismatched action dispatch, Manage and
Prepare focus restoration, Close/Back/Escape, guided replay, locked and
provided-army stages, Battle Log rematches, and compact touch layouts.
The existing 320 × 480 preparation regression also exposed a first-run
Skip control overlapped by the camera rail; the compact coach placement
was corrected and the original touch test passed. Browser assertions
were refreshed to reflect the prior Campaign card labels and to measure
settled (rather than animating) footer controls. Strict/test typechecking
and Markdown link validation passed. Before/after screenshots and control
audit data are in `output/ui-page-iterations/36-scout/`.

Exact original-client visual and full-text parity remain unverified; the
presentation and action sequence are authored, and the production build
was not rerun.

Commit: `Refine Scout preview, loot room and stage-specific actions`.

**Next:** 37 — Practice siege cargo.

### 37 — Practice siege cargo

The [local cargo rules](CAMPAIGN-RULES.md#local-practice-siege-cargo),
[retained Clan Castle table](../reference/official-wiki/spells-siege-super/clan-castle.md)
and shipping siege-cargo validator supply the capacity and availability
semantics. All 14 Castle levels (10–55 troop housing), all 32 regular troop
types, their current research levels, housing costs and all applicable
Add/Remove buttons are covered. This is a local own-village practice
loadout, not the original client's server donation/reinforcement screen.

- The fixed summary shows actual selected troops, used/free housing,
  capacity meter and exact start blocker. The body identifies the Castle
  and prepared siege machines by name, count and actual deployment level,
  explains release and distinguishes local practice from the home army.
  Selected and unavailable rows are visually distinct. Each Add/Remove
  control exposes its current purpose or disabled reason. The ready,
  empty, full, over-capacity and no-available-troop states are explicit.
- The shared editor view and dispatch use current Castle, siege, ordinary
  troop eligibility, local levels and `prepareSiegeCargo` validation.
  Selected troops losing eligibility remain visible and removable rather
  than becoming an invisible payload. Start cannot accept a stale or
  invalid selection. Clear empties only the local draft; Add and Remove
  keep mounted rows and controls while updating their counts and gates.
- The Close target is 44 CSS pixels, capacity and Clear remain visible
  when scrolling, and Back and Start stay fixed. Compact landscape uses
  a smaller header and single-row summary grouping to expose a complete
  roster row before scrolling. Back and Escape discard the draft and
  return to the same Campaign list and focused launcher; if it is now
  unavailable, focus moves to the Army launcher. Close dismisses both.

**Verified:** 78 states × six viewport sizes (468 before and 468 after
presentations), 26,040 baseline and 26,532 final control observations.
All 468 undersized Close controls were corrected. No final control sizing,
reachability, horizontal overflow or body-height failures (the smallest
scrolling body measured 106 CSS pixels). All 228 focused
unit tests passed, including the 448 Castle-level/ordinary-troop
combinations, validation/replay tests, and existing Campaign rules. The
focused browser checks include all 448 mounted row states (794 enabled
Add/Remove dispatches), touch capacity fill and cleanup, clear, Back,
Escape, Close, a stale Start race, live research and Castle changes,
missing siege recovery and the real practice launch preserving home
army/resources/trophies. All seven focused Chromium browser cases passed,
including the existing Campaign-mode navigation and Stone Slammer cargo
and Battle Drill manual-release/replay regressions. Strict and test
typechecking and Markdown link validation passed. Before/after
screenshots and control data are in `output/ui-page-iterations/37-practice-cargo/`.

Exact original-client visual and full-text parity remain unverified; this
practice configuration is a local feature, not a native-client screen.
The production build was not rerun.

Commit: `Refine Practice siege cargo validation, controls and responsive review`.

**Next:** 38 — Battle scouting HUD.

### 38 — Battle scouting HUD

The [battle scouting rules](CAMPAIGN-RULES.md#battlefield-scouting-hud),
retained campaign and Practice data, and actual battle-entry model provide
all 154 opponents, the six local mode distinctions, finite resource
snapshots, timer behavior and visible-defense ranges. The pre-commit HUD
is separate from the live battle and replay surfaces in the next passes.

- Opponent and mode labels, finite available Gold/Elixir/Dark Elixir, per
  resource maximum fitting storage descriptions, the storage-limit note,
  supplied-army explanation and Ladder/own-village stakes now agree with
  the actual battle snapshot. Untimed raids retain infinity; timed modes
  use their real countdown. The chosen combat pace is distinct from 1×
  scouting. Loading/offline notices update while the page remains mounted,
  including a pending-art guided lesson, and the timer indicates its pause.
- Inspect is a scoped pre-commit mode control. Clearing a selected troop,
  hero or spell never deploys it or records a raid. The banner no longer
  instructs the player to tap a defense while a spell is selected. Mouse,
  touch and keyboard map cursor inspection use one visible-defense range
  and label helper, including weapon-bearing Goblin halls. Concealed
  defenses and traps remain concealed. The selected defense detail remains
  visible; the existing range notification and canvas ring are preserved.
  Guided Practice keeps its selected step and Skip control. Return home
  is clearly distinguished from Surrender; stale actions after the timed
  transition still require the existing surrender confirmation.
- A scoped grid replaces mutually overlapping absolute scouting panels.
  Opponent, destruction, countdown and inspection/guide information have
  separate boxes at all eight sizes, including 320 × 480 and the 700/701
  breakpoint. Compact screens prioritize exact loot amounts over redundant
  pre-deployment loot bars, retain all 44-pixel controls, and preserve the
  scrollable army. The backed clock owns its touch surface, preventing a
  spell from being cast through the timer. Live/replay layouts remain
  outside this scoped change.

**Verified:** 272 states × eight viewport sizes (2,176 before and 2,176 after
presentations), 20,312 baseline and 22,216 final control observations. The
1,360 baseline overlapping-panel presentations were corrected; final
observations found no panel overlap, out-of-viewport, undersized or
unreachable-control failures. All 360 focused unit tests passed, including
all 154 actual stage entries, storage snapshot consistency, visible-defense
ranges and hidden-trap omissions, guided and timed modes, and the
existing campaign/scout/cargo/Practice regressions. The browser checks
cover all 154 mounted headers, real touch/keyboard inspection, spell
safety, Return home, timed progression, delayed art and guided steps. All
21 distinct focused Chromium browser cases passed, including real-speed
countdowns, loaded-art touch safety, short-landscape guide targeting,
Builder’s Hut and Spell Tower range checks, and result/replay clocks. The
frozen timed fixture now explicitly supplies the ready-art state, and the
held-touch guide regression freezes the short wait while preparing the
input to prove it began on the prior step; both passed on retry. Strict
and test typechecking and Markdown link validation passed.
Geometry captures are in `output/ui-page-iterations/38-battle-scout/`;
that frozen high-volume fixture does not wait for each late canvas to
finish loading. Actual loaded touch/keyboard screenshots are in
`output/battle-scout-iteration-browser/`.

Exact original-client visual and full-text parity remain unverified;
this HUD and its explicit inspection control are authored. The production
build was not rerun.

Commit: `Refine battle scouting HUD, inspection and phase-safe controls`.

**Next:** 39 — Live battle / deployment HUD.

### 39 — Live battle / deployment HUD

The [live battle rules](CAMPAIGN-RULES.md#live-battle-hud), retained roster
and campaign/Practice data, and actual settlement model supply all 154
encounters, 57 troop/siege/super types, 18 spells, recalled split cards,
six hero kinds and battle-mode states. The Surrender confirmation and
results are the next individual surfaces.

- Combat keeps the mode label from scouting. The opponent panel separates
  remaining loot from the amount collectible if the raid ends now; each
  resource exposes actual removed and excess figures. This uses the
  entry-room cap plus the same current-storage calculation as the result.
  Local Ladder reports the actual if-ended-now trophy change, local
  practice has no stake, timed battles retain the countdown, and untimed
  combat shows infinity plus elapsed time; the clock reports a pause when
  required art is pending. Backed information panels do not cast a
  selected spell through the clock.
- Every troop and spell card's mounted stock, displayed level, selected,
  depleted or restricted state and action description agree with the
  model. Recalled split levels refresh as their first stock changes.
  A stale dispatch cannot select a restricted second Siege Machine.
  The active siege shows its identity, health, release/end action and
  guide restriction; the carrier identity is checked at activation.
- Hero cards share one state presentation and action gate for deploy,
  redeploy, ability, used, defeated, reviving, temporary Phoenix, Tome,
  Vial, and Revive targeting. Their identity, health or temporary-life
  meter and current action remain visible. The H badge identifies the
  actual target of the next shortcut, including eligible Revive targets.
  A held Deploy control cannot turn into an ability activation when the
  model changes underneath it. The pending render respects the press.
- The responsive combat header reuses the scoped scouting layout and
  maintains a playable field. The shared deployment cards reserve
  distinct caption, level and health space; large counts do not obscure
  assigned keys. Long unit names and action labels are readable. The
  scrolling tray, Surrender and battle speed stay reachable across all
  eight sizes; narrower fallback notifications can fit beside a crowded
  guided Practice HUD; the next iteration reviews the confirmation itself.

**Verified:** 243 states × eight viewport sizes (1,944 before and 1,944
after presentations), 18,712 control observations in each pass. The 515
baseline overlapping-panel presentations and 524 card-content collisions
were corrected, with no final panel, card-content, sizing or control
reachability failures. All 342 focused unit tests passed, including
actual settlement for all 154 stage snapshots, all troop/spell gates,
six hero kinds, recalled level change, and campaign/scout/cargo rules.
Browser checks cover all 154 mounted live headers, H and held-action
transitions, actual siege release and blocked reserve selection, live
loot updates, and safe clock and Surrender taps. All 18 distinct focused
Chromium cases passed, including depletion/rematch, three Revive targeting
paths, active Vial and hero-only defeat, recalled split redeployment,
manual siege release, and notification/guide layouts. The expanded pass
found and corrected the compact toast and hero-only live hint. The older
King assertion now recognizes the real active Vial label, and the recall
hold fixture captures an actual pointer-down instead of testing a
held-input predicate without a pointer. Strict/test typechecking and
Markdown link validation passed. Geometry captures are
in `output/ui-page-iterations/39-live-battle/`; the frozen full-catalog
fixture does not wait for each late canvas to finish loading. Loaded
combat screenshots are in `output/live-battle-iteration-browser/`.

Exact original-client visual and full-text parity remain unverified;
this combat frame is authored and the production build was not rerun.

Commit: `Refine live battle HUD, deployment cards and actionable hero state`.

**Next:** 40 — Surrender confirmation.

### 40 — Surrender confirmation

The [campaign settlement rules](CAMPAIGN-RULES.md#surrender-review), retained
campaign and supplied-army lesson data, and the existing REA web audit
underpin this review. It covers the confirmed combat phase on Campaign,
fan-made raids, provided-army lessons, own-village/cargo practice and
Ladder, not the separate scouting withdrawal or replay transport.

- End this battle? now presents the live opponent, mode, victory/defeat
  or practice state, stars, whole-percent destruction, and elapsed or
  remaining combat time. The raid loot table explicitly separates
  resources taken, retained and lost; full and over-cap storages never
  promise a payout. Ladder uses the actual capped trophy change, and
  practice does not claim raid loot or trophy rewards. The campaign
  record preserves the better score. Star Bonus progression, cooldown
  and eligible automatic Ladder payment are separate from raid loot.
- Army totals distinguish troops, sieges and spells at entry, in the
  tray and in home stock. The text explains the prior deployment costs,
  unchanged supplied/practice army and recalled battle-only split stock.
  A guide notice explains that confirming closes the guide without
  resetting it on dismissal.
- All three controls are reviewed: Close, Keep fighting and End battle,
  plus Escape and safe keyboard focus. Opening/dismissing the review
  no longer clears the selected troop, spell, hero or map selection.
  A live tick patches the quote in place without replacing the controls
  or disrupting focus/scroll. An interrupted or expired confirmation
  cannot settle a different attack, and an automatic result supersedes
  the review. The actual payout uses the same pure model quote as the
  preview and live HUD. Existing rewinds, recording and history retain
  their settlement semantics.
- The result review is scrollable with a fixed two-action footer; the
  Close, Keep fighting and End battle targets remain at least 44 pixels
  and the actions remain reachable on small phones and landscape screens.
  Short landscape places the score beside the loot/stake so the decision
  can be reviewed without first scrolling past the score.

**Verified:** 217 states × six viewport sizes (1,302 before and 1,302 after
presentations), 3,906 control observations in each pass. The 1,302
undersized baseline Close controls were corrected. The final pass found
no undersized, clipped, unreachable controls or horizontal body overflow.
All 514 focused unit tests passed, including four storage conditions for
every one of the 154 shipped stages, actual settlement, home-army rules,
recalled split stock, trophy floor and bonus eligibility. Browser checks
cover all 154 mounted reviews, actual close/keep/escape behavior, spell
and hero retention, live updates without node replacement, automatic
finish, stale End, supplied-army guide and local Ladder/Practice modes.
All 15 distinct focused Chromium browser cases passed, including actual
loaded-art touch, blur/hidden/resize interruption, finite loot and
replayed results at three sizes, and the Ladder floor. The three
campaign regressions passed on retry with a larger test timeout for the
double art load and a corrected completed-replay clock assertion
(elapsed time, not the live infinity clock). Strict and test
typechecking, Markdown link validation and whitespace checks passed.

Geometry captures are in `output/ui-page-iterations/40-surrender/`.
As in earlier audits, frozen full-catalog fixtures do not wait for each
late canvas to finish loading. Loaded combat captures are in
`output/surrender-iteration-browser/`, `output/surrender-iteration-retest/`
and `output/surrender-iteration-final/`. Exact original-client visual and
full-text parity remain unverified; this review is authored. The production build
was not rerun.

Commit: `Refine Surrender review, live settlement and cancellation safety`.

**Next:** 41 — Battle results.

### 41 — Battle results

The [REA result findings](REA-FIDELITY-AUDIT.md#results-and-army-spell-details),
retained campaign/lesson data, [finite-loot and settlement rules](CAMPAIGN-RULES.md#battle-result-receipt)
and existing replay, league and experience models guide this screen.
The result-specific original-client frames and action order remain
unverified; the web's result receipt and responsive action arrangement
are authored.

- Every mode has its actual identity, opponent, victory/defeat or
  practice title, three-star score, destruction and elapsed time.
  Raid gold, elixir and Dark Elixir show the actual credits and storage
  losses. Campaign best stars and remaining village inventory distinguish
  new records, prior bests and depleted loot; campaign trophies do not
  change. Local own-village/cargo practice has no reward or army cost;
  provided-army lessons retain their own loot and progression rules.
- Ladder displays the actual settled trophy balance and league change.
  Town Hall experience and the banked Star Bonus are explicit. An
  automatic Ladder payout includes its actual destination and every
  credited and rejected resource/ore row, not a recalculation using
  later wallet state. The receipt also lists net troop and siege use
  after recalls, spells cast and deployed heroes/ability state.
- Return to village, Watch replay, Prepare & attack again, Next ladder
  match, both lesson retry routes and next Goblin scout are reviewed.
  Replay belongs to this result's exact record and is available only
  for compatible recordings; otherwise the reason is visible. The
  existing retry, Army preparation and guide routes are retained.
  An old pressed result action cannot operate on a replacement battle.
  Result metadata is outside the battle object and save/replay schema;
  the same result settles only once.
- A responsive score-and-receipt layout separates scrollable details
  from the fixed action footer, including four-action lesson/next-scout
  cases. Short landscape shows score and reward side by side. Keyboard
  focus starts at the outcome, reaches the scrollable receipt and
  cycles through the current actions. Re-rendering the result preserves
  scroll and focus and cannot leave credited values at zero after the
  count-up animation.

**Verified:** 261 states × eight viewport sizes (2,088 before and 2,088
after presentations); 6,432 baseline and 6,352 final control observations.
The 71 horizontally overflowing and 86 initially hidden-action baseline
presentations were corrected; ten unavailable replay actions per size
were replaced with an explanation. The final audit found no undersized,
unreachable, hidden or clipped controls or summary overflow. An
additional full-roster stress receipt showed all 75 troop/spell cards
and four deployed hero rows at each of the eight sizes (600 card
observations), without clipping or obscuring the fixed actions. All 766
focused unit checks passed, including all 154 campaign results, exact
settled rewards and Star Bonus deposits, immutable balances, six hero
identities, replay identity and deterministic replay snapshot comparisons.

Browser checks cover every mounted campaign result, exact payout and
overflow, stable numbers and focus, stale result presses, Watch replay,
all home/army/scout/guide/retry decisions and cargo preservation. The
browser fixture freezes wall-clock collection while checking no duplicate
settlement, independently of the save revision increment. Existing
compact-scout and result-focus assertions now check actual nonoverlap and
the newly keyboard-reachable receipt region. All 27 distinct focused
Chromium cases passed, including the corrected older assertions on retry.
Strict and test typechecking, Markdown links and whitespace checks passed.

Geometry captures are in `output/ui-page-iterations/41-battle-results/`.
The frozen high-volume fixture does not wait for every late canvas.
Loaded combat captures are in `output/battle-result-iteration-regression/`
and `output/battle-result-iteration-final/`. Exact original-client visual
and full-text parity remain unverified. The production build was not
rerun.

Commit: `Refine Battle results, settled reward receipts and phase-safe actions`.

**Next:** 42 — Battle Log.

### 42 — Battle Log

The [REA retained record/replay findings](REA-FIDELITY-AUDIT.md), actual
[history and recording rules](REPLAYS.md#battle-log-receipts-and-archived-cargo),
and the shipped model cover the 20-result history, up to five recent
recordings, all 154 current campaign encounters and twelve legacy valley
encounters.

- Each record displays its actual mode and outcome, opponent, timestamp,
  stars, destruction, elapsed time, credited/lost resources, trophy
  change including a zero Ladder loss, net troop/siege/spell use and
  deployed heroes. Provided lessons, local practice and fan-made raids
  are distinct; legacy catalog indices are not mapped to native ones.
  Watch and Export appear only for compatible recordings. Missing,
  incompatible, recording-limit and retention states explain their
  actual gate, and the import launcher remains reachable above history.
- Local cargo practice now stores its small, validated entry setup
  separately from the recording, with compatible optional save
  metadata. Checkpoint settlement, village-only backups and replay
  pruning preserve both its identity and actual historical counts and
  levels. Older cargo recordings retain their known loadout before
  subsequent replay pruning or backup omission. Review cargo returns
  to the local editor with the historical counts and current eligibility,
  capacity and research; Back/Escape return to the originating record.
- Every retry uses the real current gate and appropriate action. Locked
  or pending native records show the reason rather than an ineffective
  Attack button. Supplied-army lessons open their scout; ordinary native
  rematches can prepare Army; Ladder reviews its current offer; local
  practice and the empty log can prepare an empty army. A stale pressed
  row cannot act on a removed or newly locked record. Stable record
  IDs preserve exact focus and scroll across Scout, Army and replay
  routes, including after rotation.
- The fixed import/count toolbar, scrollable history, 44-pixel Close
  and aligned record-specific action grids keep even the 20-record
  and full-roster states reachable on small phones, landscape and
  desktop. Exact numeric values remain readable without horizontal
  overflow.

**Verified:** 224 states × eight viewport sizes (1,792 before and 1,792
after presentations), 12,560 control observations per pass. All 1,792
undersized baseline Close controls were corrected. The final pass found
no undersized, clipped or unreachable controls, horizontal history
overflow or collapsed scroll body. All 559 focused unit tests passed,
including every current and legacy stage, gate variants, correct cargo
checkpoint/backup/retention behavior, replay compatibility and existing
save/replay regression suites. Browser checks cover all mounted
campaign records, empty and populated preparation paths, stale record
presses, a scrolled archived cargo review with changed research and
missing Castle requirements, actual import/export and returning from
the exact replay/scout/Army record. All 19 distinct focused Chromium
cases passed. The archived cargo fixture now initializes the research
roster, and the rotation return reserves a small viewport-specific
margin to avoid fractional-pixel clipping; both passed on retry. Strict
and test typechecking, Markdown links and whitespace checks passed.

Geometry captures are in `output/ui-page-iterations/42-battle-log/`.
The high-volume fixture freezes the background and uses mounted history
records; it does not load every recorded battlefield. Loaded touch
and replay captures are in `output/battle-log-iteration-regression/`,
`output/battle-log-iteration-final/` and
`output/battle-log-iteration-rotation/`. Exact native history-screen visual and full-text parity remain unverified; this
history interface is authored. The production build was not rerun.

Commit: `Refine Battle Log records, archived cargo and retry navigation`.

**Next:** 43 — Replay transport.

### 43 — Replay transport

The [REA recorded-battle findings](REA-FIDELITY-AUDIT.md), retained
battle/roster data and [replay transport rules](REPLAYS.md#replay-transport-and-recorded-context)
cover local and shared playback, the introductory Goblin raid, all 154
current campaign layouts, available legacy recordings, and practice,
cargo, supplied-army, fan-made and Ladder replay states.

- The field-safe replay header identifies the replay origin and actual
  recorded battle mode, name, destruction/stars and underlying battle
  phase clock. The remaining and recorded-credit resource columns and
  loss amounts come from the recording, never the viewing village's
  storages. Ladder's recorded stake is explicit; local completed
  matches can report the actual saved trophy change, including the floor.
- Each control uses the current playback gate. Play/Pause reflects the
  requested arrival intent while a seek is pending; the timeline
  distinguishes requested position from actual reconstruction progress.
  First deployment is the actual recorded event rather than a fabricated
  thirty-second fallback. Start/end and zero-duration states are
  represented, jumps are gated while seeking, and Restart preserves the
  selected speed. Export and Back remain available where applicable.
  Loading and offline art states explicitly explain the pause.
- The transport and range remain mounted through changes within one
  replay. Keyboard seeks, pointer previews, second-pointer handling,
  queued Play, blur/hidden/resize cancellation and stale held action
  intent are rechecked. An action from a replaced replay cannot close
  or toggle its successor. The opening raid keeps its three speed
  controls and Return to village, rather than exposing hidden study
  controls. The shared controls do not change village rewards or army.
- The scoped replay header grid removes overlap; compact captions and
  full accessible names identify Play/Pause, Restart, First deployment,
  Export and Back. All 44-pixel targets stay on-screen, and short
  landscape uses a 100-pixel transport, independently of replay length.

**Verified:** 283 states × nine viewport sizes (2,547 before and 2,547
after presentations); 27,702 control observations in each pass. The
166 baseline overlapping-header presentations were corrected, with no
final header/transport overlap, off-screen or undersized/unreachable
controls or horizontal transport overflow. The shortest landscape
retains at least 80 pixels of clear field in this representative pass.
An additional three-resource recorded-loss stress with a long pending seek
(ready, loading and offline art × nine sizes, 27 presentations) retains all
controls and a minimum 67-pixel field at 568 × 320.
All 536 focused unit tests passed, including the 154 current recordings,
empty and timed no-deployment gates, actual recorded payout vs viewing
wallet, pending seek/restart behavior and existing deterministic replay,
shared-file and settlement/history checks.

24 distinct Chromium browser checks passed, covering all mounted campaign
headers, stable timeline and controls, actual first-deployment/jump/seek/
pause/restart/speed, stale held actions and art states, portable Export,
introductory raid, and the existing loaded-art and replay regressions. The
regressions confirmed that pending seeks survive an art wait, rotation cannot
commit a cancelled scrub, and return from a result replay reveals the exact
Battle Log record. TypeScript and documentation links passed.

Geometry captures are in `output/ui-page-iterations/43-replay/`.
The large frozen audit does not load every recorded battlefield; the
loaded-art and actual touch/keyboard checks are separate. Exact
original-client visual and full-text parity remains unverified; this
transport is authored. The production build was not rerun.

Commit: `Refine replay transport, recorded context and seek-safe controls`.

**Next:** 44 — Saved layouts.


### 44 — Saved layouts

The retained [layout-sharing notes](LAYOUT-SHARING.md) establish the copy-link
workflow and the difference between a stored arrangement and the active village.
The three local slots, placement fitting and local backup behavior are this
project’s implementation, not a captured native dialog.

- Each slot now names its saved/empty/older/needs-attention state, the exact
  building count, and the consequence of Save current, Overwrite, Undo
  overwrite, Share and Restore. The slot overwrite history is session-scoped;
  restoring positions can be undone in the editor. A read-only restore preflight
  uses the same model fit checks, including blocked obstacles, newly placed
  buildings and village features. A blocked Restore can explain the issue
  without moving anything.
- The shared link/code preview reports the source Town Hall and building count,
  actual fitted village count and buildings that will use free tiles. Damaged
  and unfittable links cannot be copied. Copying stores only a slot, explicitly
  warns about an overwrite, and after success reveals and focuses its Restore
  control. Defense modes remain local.
- Held slot actions are checked against the village and current slot; late
  rejected share sheets cannot replace a newer pasted link or changed village.
  The input preserves its caret during preview updates. The slot cards wrap
  names and actions, include text state badges and 44-pixel close/action targets,
  and keep the original editor-return path.

**Verified:** nine states × nine phone/landscape/desktop viewport sizes (81
 before and 81 after presentations, 1,296 controls each). The baseline had
 89 target issues (81 undersized Close buttons and eight off-screen controls
 under long-name stress), and four horizontal overflows. Final: zero. All 88
 focused unit tests and 11 distinct Chromium scenarios passed, including actual
 saves, overwrite/undo, loading and undoing layouts, fitting around the Trader
 and new buildings, valid/damaged link startup, clipboard and manual copy
 fallbacks, pending link during a raid, held actions and stale share completion.
 The close-size assertion was rerun with motion reduced to measure settled
 geometry. TypeScript and documentation links passed. Captures: `output/ui-page-iterations/44-layouts/`.

No new assets or save schema changes. Exact native screen and full-text parity
remain unverified. The production build was not rerun for this iteration.

Commit: `Refine saved layout slots, fit previews and safe sharing`.

**Next:** 45 — Settings.


### 45 — Settings

The [REA audit](REA-FIDELITY-AUDIT.md) verifies the retained Settings launcher
and the audio preference behavior. Settings ordering, browser-only features,
local backup controls and responsive presentation remain authored.

- Settings is grouped into Audio, Gameplay, Display, Village backups and
  Offline play. Every switch has an explicit On/Off label, accessible state,
  description and a 44-pixel target. Effects and music retain separate mute
  and volume values; their sliders stay usable while muted. System motion,
  explicit full-motion preference, battery cap, automatic Hero abilities,
  optional vibration and full-screen capabilities reflect actual state. A
  pending full-screen request shows Wait without issuing a duplicate request;
  unsupported browsers keep the existing platform-specific behavior.
- Last successful or failed autosave is distinct from offline-art readiness.
  The backup group describes complete vs recording-free files, the review
  before replacement, and the prior village available to Undo import. Undo
  names the saved version and explains what is replaced. Stale actions and
  range events cannot modify a changed village.
- Unsupported, preparing, ready and partial offline states explain their
  actual scope; Retry is a full-sized control, and a failed request does not
  claim preparation started. The narrow/landscape backup tiles wrap without
  hiding controls.

**Verified:** seven states × nine viewport sizes (63 before and 63 after
 presentations, 810 control observations each). All 486 baseline undersized
 targets (Close and switches) were corrected; final no target or horizontal
 overflow issues. Additional offline-art/save-failure/platform-state checks
 cover 27 presentations and 369 controls, with no issues. 56 focused unit
 tests and 19 distinct Chromium checks passed, covering
 actual volume drag, reload/import persistence, battery cap, vibration,
 full-screen request/refusal and coalescing, backup download/share/cancel,
 backup-cancel navigation, stale held switch intent and worker retry.
 Captures: `output/ui-page-iterations/45-settings/`. TypeScript and documentation
 links passed.

No source asset or save schema changes. Original-client widget order, exact
visuals and text remain unverified, and browser-local settings have no direct
native equivalent. The production build was not rerun for this iteration.

Commit: `Refine Settings controls, backup choices and offline status`.

**Next:** 46 — Backup import review.


### 46 — Backup import review

This is a local-file restore workflow without a captured original-client
equivalent. The reviewed data is the same validated, migrated village that
will be installed, not a generic preview or fabricated defaults.

- The comparison shows twelve current-versus-backup values: Town Hall,
  buildings/traps, all four wallet resources, trophies, experience, saved
  layouts, Quick armies, raid summaries and stored recording counts. Changed
  values are marked. The file name, last-played date, older-village context,
  and layout migration notice are explicit. Stored recordings are not
  represented as guaranteed playable.
- The fixed Cancel and Replace actions remain reachable while the detailed
  comparison scrolls. Close, Escape and Cancel return to the exact Import
  backup launcher without altering progress. The fallback for a missing
  preview has only a return action. The footer explicitly describes the
  whole-village replacement and that Undo depends on retaining a copy.
- Each file read belongs to its originating request and village. A slower
  file cannot displace a newer choice or reopen a dismissed review. The
  confirmation checks the reviewed backup and current village identities.
  During restoration, the page reports progress and blocks repeated or
  canceling actions. The previous village is preserved before the replacement
  save, and success, unavailable Undo, or session-only restoration are
  reported according to what actually succeeded. Undo uses the same busy
  view and keeps its prior rollback if saving the restored village fails.

**Verified:** six states × nine viewport sizes (54 before and 54 after
 presentations, 153 controls each). All 54 undersized Close button cases
 were corrected; zero final target/overflow issues. 46 focused unit tests
 and ten Chromium browser scenarios passed, including actual file selection,
 full comparison, narrow/landscape fixed actions, stale read and held
 Replace, cancel/close/Escape return, failed persistence, exported file
 round trip and recording-preserving Undo from both storage backends.
 TypeScript and documentation links passed. Captures:
 `output/ui-page-iterations/46-backup-review/`.

No source assets or save schema changes. Exact original-client text and
visual parity are not applicable to the local backup review and are not
claimed. The production build was not rerun for this iteration.

Commit: `Refine village backup comparison and guarded restore review`.

**Next:** 47 — How to play.


### 47 — How to play

Reviewed the guide against the retained [Campaign rules](CAMPAIGN-RULES.md),
[Practice Mode](PRACTICE-MODE.md), [layout sharing](LAYOUT-SHARING.md) and
current village and input code. The previous guide blended supplied-army
lessons with timed practice and described a fixed eight-hour collector limit
that the model no longer implements.

- Four clearly distinct modes show the actual rules: Campaign and the
  supplied-army Guided Practice lessons have no time limit or trophy
  changes, while Practice your defense and the local Ladder match are timed.
  The guide distinguishes finite loot, actual Town Hall gates, army
  readiness, local opponents, and whether village troops or trophies change.
- The village instructions explain the actual Shop, placement, upgrade,
  collection capacity, Edit and saved layout, Army and Laboratory workflows.
  Touch/keyboard reference covers camera, deployments, spells/heroes, map
  cursor, Buildings list and layout history with supported limits. Save and
  review explains Battle Log, backups and the scope of offline art.
- Four topic controls scroll to and focus the relevant heading. The fixed
  Return to village action and 44-pixel Close use the ordinary return/focus
  path. Cards organize long instructions and keep 12-pixel-or-larger body
  text across compact orientations rather than the previous tiny captions.

**Verified:** three Town Hall states at nine viewport sizes (27 before and
 27 after presentations). The 54 original controls included 27 undersized
 Close buttons; all 162 final control observations were reachable with
 no undersized targets or horizontal overflow. Minimum measured instruction
 and control-reference text grew from 8 to 12 CSS pixels. 48 focused unit
 tests and 17 Chromium scenarios passed, including all three phone/landscape/
 desktop guide navigation flows, keyboard focus and return, modal and touch
 regressions. TypeScript and documentation links passed. Captures:
 `output/ui-page-iterations/47-help/`.

No simulation, source asset or save schema changes. The guide copy is authored
and based on supported behavior; exact native instructions and screen
parity are unverified. The production build was not rerun for this iteration.

Commit: `Refine field guide topics, actual battle modes and controls`.

**Next:** 48 — Startup, recovery and offline/update prompts.


### 48 — Startup, recovery and offline/update prompts

The remaining surfaces are browser/session-specific. They use the same
authored presentation as the village, with the actual startup and retained
save/worker state rather than simulated native-client loading screens.

- Startup distinguishes opening, an active asset load, the exclusive-session
  wait, slow/failed terrain, retrying art, unsupported browser, generic
  startup failure, unreadable saves and restoration progress. The accessible
  percentage comes from the real loader; waiting/error states do not pretend
  to progress. Slow terrain can finish without a reload, and real error
  states have an actionable Try again.
- Recovery identifies each damaged local/primary copy by name and reports
  its individual Download action. A chosen backup is validated before
  restoration; every damaged copy must be preserved by the browser or have
  its own requested download if preservation fails. Recovery acquires the
  normal village-writer lock and rechecks the exact damaged data, so it
  cannot replace a healthy save installed by another tab. The restore
  progress prevents duplicate actions and a failure preserves the recovery
  path.
- A downloaded release offers a 44-pixel Reload action only when the village
  can be left, not during a dialog, editor, placement, building selection,
  battle or coach. Accepting is gated even if an older control is clicked
  after it becomes hidden; the pending state explicitly says Reloading.
  The release prompt and saving-unavailable status do not overlap the army
  tray, Collect, Attack, camera controls or each other.

**Verified:** fifteen actual startup/recovery/HUD-context states × nine
 viewport sizes (135 before and 135 after presentations; 117 baseline and
 108 final controls, reflecting the new retry actions and hidden unsafe
 release prompts). The baseline had 133 target/availability issues, two
 clipped presentations and 26 update/control overlaps. Final: zero. The
 additional saving-failure banner check covered 18 before and 18 after
 presentations, correcting six overlaps. 36 focused unit tests and 15
 Chromium browser scenarios passed, including the two-copy recovery gate,
 fresh-save recheck, actual downloads, single-writer tab handoff, real slow
 and failed terrain, shared-link startup, hidden update intent and retry.
 TypeScript and documentation links passed. Captures:
 `output/ui-page-iterations/48-startup/`.

No new source assets or save schema changes. The precise original-client
 startup/online-service behavior and native visual/text parity remain
 unverified; this is a browser-based implementation.

Commit: `Refine startup recovery, update prompts and safe reload controls`.

## Completion and cross-page verification

All 48 tracked surfaces have a focused iteration and individual commit; the
queue is complete. The final integrated control inventory re-opened all 35
modal types at both 390 × 844 and 568 × 320, and included the village, drawer,
editor, contextual, battle and replay surfaces. It observed 238 surface
presentations, 5,001 rendered controls and 186 distinct runtime action
families, with no unnamed/undispatched controls, invalid tab groups, clipped
catalog controls or page errors. The static dispatcher contract also passed.
The inventories are in `output/ui-page-iterations/final-control-inventory/`.

The full production build succeeded after the last iteration, including the
TypeScript check, lossless WebP conversion from the existing cache, and the
offline shell/resource manifest (3,926 hashed files). Documentation links
passed. This final cross-page audit complements the conditional and geometry
checks in each individual iteration; it is not an assertion that all possible
parameter permutations were clicked or that every original-client pixel or
string was matched. Retained REA facts establish the supported rules and
relationships; Crown & Clan's UI layout and copy remain authored.

The packaged Chromium release check also passed, including actual startup,
layout-link recovery, Shop, collection, research, saved-village tab handoff,
replay, and a real offline reload with Army and replay still usable. The
report has no page errors (`output/playtest/production-report.json`); the
worker cache matched the newly built release. WebKit was not run in this
environment because that browser was not installed.

All five cross-page browser cases passed after updating the aggregate test's
Epic hero-tab selector to the newly reviewed accessible name (the separate
Blacksmith tab retains its own name). The actual navigation cases cover
Shop/Army/Epic keyboard selection and return, merge Details, and 28 named
village/facility launch routes. The final startup update and save-failure
regressions were rerun after the last visual adjustments, both passing.
