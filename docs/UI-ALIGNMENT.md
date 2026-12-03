# Shared game interface

Crown & Clan uses one interface theme across its gameplay windows and HUDs. This
pass uses the observations in the [REA fidelity audit](REA-FIDELITY-AUDIT.md)
to identify the village → Shop/Army → campaign/scout → deployment → result/replay
journey, including locked units, facility requirements, available builders,
remaining loot, and ready armies.

The retained audit documents game data, available portrait/HUD slots and the
observed web flows. It does **not** establish every original client's screen
composition, interstitial transition or widget state. The interface is an
authored Crown & Clan design, not a pixel-for-pixel reconstruction of that client.
No source assets are extracted or added by this pass.

## Visual and UX system

The field-atlas theme uses evergreen enamel for the HUD and window headers,
brass edges for frames and selection, and parchment for detailed content.
Ordinary menus are still DOM rather than canvas UI. The presentation layer is
structured around player actions rather than independent page designs:

| Surface | Shared treatment |
| --- | --- |
| Village, edit mode, selected building, first-session coaching and placement | Enamel controls, readable resource and status indicators, consistent purchase and confirmation actions |
| Shop, Army, research and troop/spell details | Shared catalog cards, tabs, locked/disabled treatments, preparation controls and readable state |
| Builders, Town Hall progression, layouts, Treasury, Trader, Magic Items, Helpers and Crafting Station | Common document frame, section location, action hierarchy and paper detail cards |
| Hero Hall, Equipment, pets, Journey, starter rewards and achievements | Same frame and buttons; equipment rarity, ore and reward-specific presentation retained |
| Campaign, Practice, scout and Ladder | Battle-colored actions, stage and lock states, remaining loot and compact filters |
| Deployment, surrender, results, Battle Log and replay | Shared combat controls, selection rim, result frame and replay transport |
| Settings, help and confirmations | Common structure and close control, accessible focus and semantic switches |

Green is the default commit action, neutral parchment is secondary/cancel,
blue is navigation or a secondary action, copper identifies attack/reward
actions and red identifies ending/cancelling a consequential operation.
Equipment rarity and resource colors remain separate. Disabled buttons keep a
legible label rather than disappearing into a reduced-opacity control.
The Army has short visible shortcut labels on narrow portrait and landscape
screens, including compact 320 × 568 and 568 × 320 viewports. On portrait phones, the Campaign's two pickers share a
row, leaving more of the list visible. Research uses shrinkable columns and
wrapped controls so long requirements cannot push its desktop cards out of view.
The starter Army tray uses its content width on portrait phones instead of
reserving an empty part of the playfield.

## Navigation and wording

Window titles and actionable copy now consistently describe the local game:
**Campaign**, **Laboratory**, **Achievements**, **Hero Hall**, and **How to
play**, instead of promotional headings. The village Attack button says
**Battle modes** because it leads to Campaign, defense Practice and Ladder.
A zero-star raid is labeled **Defeat**. The onboarding steps and Settings
descriptions are short, direct instructions; the game's unavailable online
features remain clearly identified rather than implied to be implemented.

Regular detail links (Hero Hall → Equipment/Pets, spell details → Laboratory
→ progression, Achievements → starter rewards, and related market windows)
have an explicit Back button. It restores the originating window, its scroll
position, selected building when applicable, and launcher focus. Reciprocal
market links reuse the earlier view rather than adding circular history. Close
and Escape retain their existing outer-window behavior. A newly opened
destination starts at its own top, unless the initiating action targets a
specific card. Hero equipment links open the selected item's details. Gem
shortfall confirmation returns to the originating detail, research or
management screen on cancel or payment, keeping its scroll position.
Purchased buildings in hand and paid defense merges return to the village
instead of reopening their consumed placement/merge state. Backup review
returns to its Settings launcher whether cancelled, closed or escaped; leaving
the equipment window discards an unanswered inline ore offer.

These are authored interaction and wording refinements guided by the retained
requirements and game state. They do not assert that the original client's
widgets, text transformations or unrecorded screens have been recovered.

## Live states and feedback

Interface state is derived from the same village and battle models that govern
the actions. The player should not have to interpret a generic disabled button,
an obsolete meter or a selection that no longer represents a deployable unit.

| Surface | State behavior |
| --- | --- |
| Village resources | Gold, Elixir and Dark Elixir meters update in place as balances and storage capacities change. Full and over-capacity balances retain the actual amount; Gems show a balance without an invented storage limit. |
| Shop | Placeable buildings precede at-limit, merge-only and locked entries. Temporary wallet or builder changes do not change that order. The price remains visible and the count row explains busy builders, resource shortfalls or storage requirements. Instant Builder's Huts remain available while ordinary builders work. |
| Army | Troop and spell housing meters include any remaining legacy queued preparation. Category shortcuts still navigate when a search or family filter hides their destination. Prepared cards are distinguished from empty cards, and spells show the additional space needed when they cannot fit. |
| Research | Cards distinguish available, researching, busy, unaffordable, storage-limited, gated and maximum-level states. The active project has a dedicated highlight and in-progress label; unavailable actions retain a readable explanation. Prices keep the currency icon and formatted amount together, even on narrow cards. |
| Deployment | The selection and availability states agree with the live battle. Restricted siege reserves retain their carried counts; the separate reserve badge explains the restriction. Depleted cards remain visible but cannot appear ready. Destruction is exposed as an accessible progress value. |

The same state helpers are used during first rendering and passive updates.
These are consistency improvements to the authored web interface, not claims
about unrecorded source-client state treatments.

## Implementation

- [game-theme.css](../src/ui/game-theme.css) owns shared visual tokens and
  semantic action treatments. It is imported after the layout rules in
  [app.css](../src/app.css).
- [hud.ts](../src/ui/hud.ts) assigns each modal destination a section location
  (Village, Army, Attack, Progress or Options), retains its accessible title
  and gives drawers stable surface identifiers.
- [hud-state.ts](../src/ui/hud-state.ts) defines reusable, unit-tested capacity,
  deployment-card and catalog-order presentation states. It does not decide
  whether gameplay actions are valid.
- [compact-hud.css](../src/ui/compact-hud.css) and the base stylesheet retain
  the existing safe-area, height, scrolling, pointer and layout rules.
- The Attack button uses an authored themed face and the existing installed map
  icon, rather than a separate sliced background. No simulation, battle rules,
  save schema, recording compatibility or asset files changed.

## Control-level audit

The [page and control audit](UI-CONTROL-AUDIT.md) extends the shared-window
review to every declared dialog destination and the contextual controls, with
repeatable action-family and real-launcher checks. It documents the evidence
scope and corrected late-game requirements, keyboard tabs and return routes.

## Verification

The [shared window tests](../tests/browser/game-theme.spec.ts) exercise ordinary
destinations across desktop, two portrait phone sizes and two short landscape
sizes. Their developed-village fixture includes the unlocked Crafting Station,
Helper Hut, Pet House and Blacksmith, and checks body and footer overflow as
well as close-control reachability. [Navigation tests](../tests/browser/game-navigation.spec.ts)
check real detail links, Back focus restoration, market return routes and the
compact starter tray. Existing
browser tests exercise entry routes, modal focus, touch sizing, placement,
deployment, results and replay. Screenshots are kept in the ignored
`output/` directory. Detailed source-client layout comparisons are still
unavailable for the missing evidence listed by the fidelity audit.

The first implementation pass exercised 82 distinct targeted Chromium browser cases
across the shared window, HUD, touch, campaign, Research, modal-focus, safe-area
and Practice suites. The older phone-window test needed an unlocked Laboratory
fixture; it passed on rerun. The desktop all-window audit passed on rerun after
its timeout was extended for the 28-window tour. The 32 targeted unit checks,
type checks, local documentation links, production build and a packaged
390×844 village-to-battle smoke also passed. The packaged smoke recorded no
page errors. This is browser coverage, not physical-device or original-client
pixel matching.

The continuation added the navigation and confirmation regressions and exercised
67 distinct targeted Chromium browser cases, including the five-size advanced
window tour, 19 viewport boundaries for both starter and developed villages,
linked detail windows, purchase/merge returns, first raid coaching, backup
cancellation, Research, Equipment, Shop, and focus management. Cases interrupted
by the development server refresh or a busy runner passed on isolated reruns.
Eight targeted unit checks, both TypeScript checks, documentation links, the
final production build, and a packaged phone navigation-to-scouting smoke
passed. The packaged smoke recorded no page errors.

The live-state follow-up adds [presentation unit tests](../tests/hud-state.test.ts)
and [browser state checks](../tests/browser/ui-state-alignment.spec.ts). All
48 targeted unit tests and 22 final targeted Chromium browser regressions
passed, including all eight siege-release profiles, wallet/Army state
transitions, three-size Research price wrapping, short-landscape Shop prices,
enlarged Research controls, and Dark Elixir research. Both TypeScript checks,
documentation links and the production build passed. The broad unit and browser
runs were narrowed to the affected suites rather than completed in full.
The packaged 390×844 smoke used real touch controls for collection (Gold rose
from 750 to 4,350), Shop, Army and scouting; the visible meter values agreed
with game state and no page errors were reported.
