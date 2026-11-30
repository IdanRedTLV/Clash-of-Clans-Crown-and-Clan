# Page and control audit

This follows the [shared interface](UI-ALIGNMENT.md) work with a control-level
review of the authored Crown & Clan browser interface. The retained
[REA audit](REA-FIDELITY-AUDIT.md) identifies gameplay data, available controls,
and observed journeys, not a complete recording of every proprietary native
screen or text treatment. The audit aligns the **purpose, availability and
feedback** of the web controls to the documented gameplay and keeps the web
interface's own design language.

## Scope and evidence

All 35 named dialog destinations, both drawers, every Shop category, the
first-session coach, the village and edit controls, the 50 supported building
kinds, scouting, battle, surrender, results, populated Battle Log and replay
transport were inventoried in a starter or developed test village. The
390×844 portrait and 568×320 landscape inventories include disabled controls
and the late-game context states. The inventory also checks native inputs,
links, tabs and switches; portrait taps and Shop drag handles are checked
against their corresponding delegated commands.

| Area | Pages, launch points and controls | Gameplay evidence |
| --- | --- | --- |
| Village and development | Village HUD, Shop (All, Resources, Army, Defenses, Traps, Decorations, Treasure), Builders, Buildings, building details, edit/layouts, merge details and merge review | [Facility progression](FACILITY-PROGRESSION.md), [defense progression](DEFENSE-PROGRESSION.md), [builder menu](BUILDER-MENU.md), [decorations](DECORATIONS.md), [layout sharing](LAYOUT-SHARING.md) |
| Economy and inventory | Resource shortcuts, Treasure confirmation, resource-shortfall confirmation, Treasury, Magic items, Weekly Deals, Epic Equipment, Helper Hut, Crafting Station | [Gem purchases](GEM-PURCHASES.md), [Treasury](TREASURY.md), [Magic items](MAGIC-ITEMS.md), [Trader](TRADER.md), [Helpers](HELPERS.md) |
| Army | Army drawer, filters, category shortcuts, troop/spell details, Laboratory, Quick armies, Cookbook, recipe review, practice cargo | [Army unlocks](ARMY-UNLOCKS.md), [army recipes](ARMY-RECIPES.md), [army sharing](ARMY-SHARING.md), [spell progression](SPELL-PROGRESSION.md) |
| Heroes and progress | Hero Hall, Hero Equipment, Pet House, Hero’s Journey, Town Hall progression, Starter Pass, Achievements and inline Star Bonus | [Hero progression](HERO-PROGRESSION.md), [Blacksmith](BLACKSMITH.md), [Hero’s Journey](HEROES-JOURNEY.md), [Treasury](TREASURY.md) |
| Combat | Campaign, scout village, defense Practice, pre-deployment, live battle, surrender, results, Battle Log and replay | [Campaign rules](CAMPAIGN-RULES.md), [Practice mode](PRACTICE-MODE.md), [replays](REPLAYS.md) |
| Options | How to play, Settings, import backup review, browser-specific switches, sliders and file actions | [REA interaction coverage](REA-FIDELITY-AUDIT.md#interaction-coverage); browser-specific decisions are local |

## Corrected controls

- The late-game defenses that require merges no longer display their complete
  requirement in a clipped, disabled price button. A compact **Merge details**
  button opens a dedicated page. It reads the existing merge inputs, levels,
  cost, duration, Town Hall requirement and availability from the same model as
  the actual merge. The player can go back to the exact Shop category and
  scroll position, or locate an eligible defense and review the existing
  irreversible merge confirmation. Merely inspecting requirements does not
  consume defenses or resources.
- Army facility-level restrictions fit narrow cards, including long dark
  facility and Siege Workshop names. Super Troop boost costs use a separate
  unbroken currency group, with the duration and prerequisites in the card's
  note. Catalog purchases and unit preparation controls identify the exact
  product, unit, quantity and currency by accessible name. Weekly Deals also
  show the gem-shortfall reason rather than an unexplained disabled price.
- Shop categories, Quick armies/Cookbook, Blacksmith hero selection and Epic
  Equipment hero selection now have the same arrow-key, Home/End and wrapping
  behavior. They expose one selected, tabbable tab and a named associated
  content panel. The active tab remains reachable after the catalog rerenders.
- Clicking Details from Epic Equipment opens the item, rather than the top of
  the Blacksmith. Back returns to the same market hero, scroll and Details
  button, even if another hero was selected in the forge. Clicking a running
  Hero upgrade in the Builders list now has the corresponding Back route.
- Modal title, subtitle, section and body maps are exhaustive over `Panel`.
  A future missing window fails the TypeScript check instead of silently
  falling back to How to play. The Star Bonus is an inline reward card in
  Achievements, not a separate phantom dialog.
- The gallery review discovered that the Quick armies slot headers shared an
  absolute-positioning rule with troop-level badges. Slot names, numbers and
  status now remain within their own cards in normal document flow. The control
  audit checks that each header fits its card and does not overlap the next row.
- Village and Edit mode notices now disappear when their originating mode is
  left. A village-edit hint cannot obscure a newly opened scout/battle, and a
  combat notice cannot follow the player back to the village. Same-battle
  result notices retain their existing deferred handling.

## Repeatable checks

- [Source action contract](../tests/ui-action-contract.test.ts) derives the
  command families from the actual HUD dispatcher and statically emitted
  action prefixes. The replay-position range is separately handled by input
  events. Literal action prefixes must have an implementation.
- [Browser control inventory](../tests/browser/ui-control-audit.spec.ts) derives
  the page list from the actual `Panel` type, provides conditional review
  fixtures and checks the rendered controls for accessible names, recognized
  commands, valid tab groups and the corrected narrow catalog labels. It emits
  detailed `controls.json` artifacts with surface, control, action and disabled
  state. It also drives actual navigation, transition and cancellation actions.
  Set `UI_AUDIT_CAPTURE_ALL=1` to capture every developed-village dialog,
  Shop category, Army drawer, edit, scouting, battle, result and replay state
  for visual review in the ignored test-output directory.
- [Window frame tour](../tests/browser/game-theme.spec.ts) checks the shared
  visual shell and reachability across desktop and four phone viewports.
  Existing specialist suites cover actual purchases, troop and spell changes,
  upgrade timers, merges, hero equipment, placement, replay, and other
  conditional actions.

The two control inventories passed with **238 surface observations, 4,864
rendered control instances, 158 distinct runtime command families** and no
unhandled, unnamed, malformed-tab or clipped-catalog findings, and no browser
page errors. All 35 dialog types were opened at both sizes. The separate real
launcher test passed 28 named routes, including home buttons, resource
shortcuts, Army tools, edit mode, the building list and facility commands.
The Shop merge and keyboard/Epic Equipment regression tests also passed.

The broader regression run passed 23 focused browser cases, including the
desktop, small-portrait and wide-landscape window tour, Shop price geometry,
Army requirements/touch controls, Super Troop boosts, Cookbook and Epic
Equipment transactions, and linked navigation. After the gallery findings
were fixed, all 12 final browser cases passed, including both complete
inventories, real launch routes, Quick armies saves/tab focus and battle toast
layout. The final galleries contain 50 screenshots at each of the two
viewports (100 in total). The 49 targeted unit tests, TypeScript checks,
documentation links and production build passed. A packaged 390×844 touch
smoke exercised the merge-details return, keyboard tab selection, Army slot
geometry, Edit exit and scouting without page errors.

The source dispatcher has 225 command families, including legacy/internal,
conditional and state-changing commands. The inventory does not claim every
possible parameter or condition for all 225 was activated, nor that a native
client screen was pixel-matched. Conditional gameplay commands have their own
specialist tests; source-only families are not represented as runtime clicks.
This is a repeatable page/control contract for the web game, rather than a
reconstruction of unrecorded native widgets or wording.

The subsequent focused [page-by-page iteration queue](UI-PAGE-ITERATIONS.md)
tracks one surface at a time, with its own corrections and verification.

The focused queue is now complete (48/48 surfaces, each committed). The
final integrated inventory observed 238 presentations and 5,001 rendered
controls across the two phone orientations, with 186 distinct runtime
action families, all 35 modal types in both orientations, and zero findings
or page errors. See the [iteration log and completion verification](UI-PAGE-ITERATIONS.md#completion-and-cross-page-verification)
for individual corrections, conditional checks and retained evidence limits.
