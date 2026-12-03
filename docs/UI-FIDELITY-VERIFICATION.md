# Authored interface verification — December 3, 2026

This continuation reviews the Crown & Clan field-atlas design described in
[UI alignment](UI-ALIGNMENT.md) and the [48 page iterations](UI-PAGE-ITERATIONS.md).
It is a responsive, interaction and visual-quality audit of the existing browser
game. There is no complete, authorized, pixel-matched reference set for the
native client; the results below do not establish exact native-game fidelity.

## Corrections found by fresh inspection

| Surface | Finding | Resolution | Regression |
| --- | --- | --- | --- |
| Builders | Section headings were dark brown over a dark green gradient: minimum contrast 1.35:1. | Shared enamel background and cream headings, without the legacy dark outline. Minimum measured contrast 8.33:1. | `builder-menu-iteration.spec.ts`: 120 tier/profile/viewport combinations. |
| Wall, building and object selections | A neutral dismissal inherited a danger-red wall button and red inset border. | Shared parchment face, ink glyph and neutral edge/shadow for all contextual close buttons; touch geometry unchanged. | `building-context-iteration.spec.ts`: wall and ordinary building treatments match at five viewport sizes and close via actual input. |
| Campaign | At 568 × 320 with four mode actions, a 100px minimum list height extended beyond the frame, even though `clientHeight` passed the earlier check. | On narrow landscape, decorative button glyphs step aside and the list flexes to the actual available space; labels, 44px targets and scrollable content remain. | `campaign-iteration.spec.ts` checks containment as well as client height; integrated inventory checks every Campaign chrome row. |
| Placement | The initial checkout had a missing floating Place here dispatcher; current main restores the handler but lacks live eligibility and hidden-state safeguards. | Preserve main's handler, confirm the recorded ghost tile, share live eligibility and preview feedback, respect safe insets, theme the discard action, and guard hidden/blocked controls. Existing map tap/drop and keyboard paths are unchanged. | `placement-iteration.spec.ts`: blocked ground, funds changes, exact committed tile/price and stale click after discard. Static action contract passes. |
| Floating placement geometry | The visual gallery exposed the confirmation pair covering nearby camera, village and cancel controls on compact screens. | Position the pair in the nearest unobstructed safe-area rectangle, using cached HUD bounds and remeasuring on structural or size changes. If no rectangle fits, retain the existing map and keyboard actions and main Cancel. | 45 targeted real-browser samples across five viewport sizes; four pure positioning tests. |
| Verification | Two compact Army caption assertions were outdated, and a Builder safe-area test reloaded its deliberately overlapping fixture. | Preserve the authored narrow-screen captions and exercise both safe-area layouts without persisting/reloading an invalid test village. | Narrow portrait/landscape theme tests and isolated Builder touch navigation pass. |
| Integration | Current main moved ahead of the initial checkout with deployment/type-check fixes and an accessible dialog focus trap. | Fast-forwarded to main, preserving its build fixes, level badge states and keyboard behavior; applied the visual and placement corrections on top. | Runtime and test type checks, static action contract, dialog keyboard regression, and production build. |

## Page-by-page evidence map

The gallery shows the whole viewport, not a crop of a widget. The control
inventory records names, action dispatch coverage, tab relationships, window
bounds, fixed header/body/footer containment and close-control hit testing.
Each scenario is isolated in a browser test fixture, never a player save.
Conditional behavior is also covered by the corresponding focused iteration
specs; the integrated gallery does not enumerate every possible game state.

| # | Surface | Gallery or focused evidence |
| --- | --- | --- |
| 01 | Village HUD | `starter-village`, `village` |
| 02 | Onboarding coach | `onboarding`; `coach-iteration.spec.ts` |
| 03 | Shop | `tab-all`, `tab-resources`, `tab-army`, `tab-defenses`, `tab-traps`, `tab-decorations`, `tab-treasure` |
| 04 | Army drawer | `army-drawer`, starter counterpart |
| 05 | Selected building controls | `context-*` for all 50 building kinds, including wall |
| 06 | Obstacle and decoration | `obstacle-context`, `decoration-context`; `object-context-iteration.spec.ts` |
| 07 | Placement and move | `placement-clear`, `placement-blocked`; `placement-iteration.spec.ts` |
| 08 | Editor | `edit`, `context-wall` |
| 09 | Buildings list | `buildings` |
| 10 | Building details | `info` |
| 11 | Builders | `builders`; measured contrast and tier/profile audit |
| 12 | Town Hall progression | `progression` |
| 13 | Laboratory | `research` |
| 14 | Troop details | `troop-info` |
| 15 | Spell details | `spell-info` |
| 16 | Quick armies | `army-presets` |
| 17 | Cookbook | `cookbook` |
| 18 | Recipe confirmation | `recipe-confirm` |
| 19 | Defense merge details | `merge-details` |
| 20 | Defense merge review | `merge-confirm` |
| 21 | Hero Hall | `heroes` |
| 22 | Hero Equipment / Blacksmith | `blacksmith` |
| 23 | Pet House | `pets` |
| 24 | Hero's Journey | `journey` |
| 25 | Helper Hut | `helpers` |
| 26 | Crafting Station | `crafting` |
| 27 | Magic Items | `magic-items` |
| 28 | Weekly Deals | `trader` |
| 29 | Epic Equipment | `trader-equipment` |
| 30 | Treasury | `treasury` |
| 31 | Treasure confirmation | `treasure` |
| 32 | Resource shortfall | `shortfall` |
| 33 | Achievements / Star Bonus | `achievements` |
| 34 | Starter Pass | `starter`, starter counterpart |
| 35 | Campaign | `campaign`, including compact four-mode layout |
| 36 | Scout preview | `campaign-scout` |
| 37 | Practice siege cargo | `practice-cargo` |
| 38 | Battle scouting | `battle-scouting` |
| 39 | Live battle | `live-battle` |
| 40 | Surrender review | `surrender` |
| 41 | Battle results | `battle-results` |
| 42 | Battle Log | `battle-log`, `populated-battle-log` |
| 43 | Replay transport | `replay` |
| 44 | Saved layouts | `layouts` |
| 45 | Settings | `settings` |
| 46 | Backup import review | `import-confirm` |
| 47 | How to play | `help` |
| 48 | Startup, recovery and offline/update prompts | `startup-iteration.spec.ts`, including damaged-copy handling, writer lock, retry and update gating |

## Reproduction

See [Page-by-page visual gallery](QA.md#page-by-page-visual-gallery) for generating
the gallery on a fresh checkout. Screenshots and JSON inventories are ignored
build/test artifacts. An interrupted journey is distinguished from a completed
one in the report. The earlier run used a workspace-local Chromium
configuration; the cross-engine continuation uses the checked-in config.

## Integrated verification results

The five-size integrated inventory completed with no missing panel types,
unnamed or undispatched control families, invalid tab groups, checked window
overflow findings, or browser page errors:

| Viewport | Presentations and captures | Rendered controls | Panel types |
| --- | ---: | ---: | ---: |
| 320 × 568 | 142 | 3,189 | 35 |
| 390 × 844 | 142 | 3,191 | 35 |
| 568 × 320 | 104 | 1,912 | 35 |
| 844 × 390 | 104 | 1,912 | 35 |
| 1200 × 800 | 104 | 1,914 | 35 |
| **Total** | **596** | **12,118** | **35 unique** |

Across all presentations, the inventory observed 191 distinct action families.
The gallery is at `output/ui-fidelity-main/index.html`; the screenshots show the
integrated run just before the final floating-control collision refinement. The
final positioning refinement has independent 45-sample geometry evidence and
five corrected screenshots in `output/fidelity-placement-overlap-verified/`.
This distinction avoids presenting an earlier image as a capture of the final
positioning code. All 45 sampled placements fit, had hit-testable 44px targets,
and overlapped neither the instruction banner nor a fixed HUD button.

Seventeen focused onboarding, object, placement and startup cases passed during
the audit, including real safe-area, damaged save and update-gating behavior.
The five shared-frame viewport checks and the focused Builders, Campaign and
contextual dismissal regressions also passed. The post-fast-forward package
smoke opened Shop, Army and Campaign and reloaded offline at 390 × 844, with
zero page errors (`output/fidelity-packaged/report.json`).

After the last placement refinement, all twelve placement and dialog-keyboard
browser cases passed; 216 focused unit tests in eight files, runtime and test
type checks, documentation links, and the complete production build passed.
The build generated a 14-file offline shell and 3,926 hashed runtime files.

## Limits

- A browser viewport and reduced-motion fixture do not establish physical-phone,
  GPU, WebKit, notch, accessibility, or all display-density guarantees. Dedicated
  safe-area cases use Chromium emulation.
- Live clocks, world animation, and fixture villages make whole-frame hashes
  inappropriate as a cross-run visual equality claim.
- This pass verifies the existing authored field-atlas UI; legacy alternative
  native-style visual milestone expectations, native screen reproductions,
  asset extraction and multiplayer/service parity are not part of this pass.

## Cross-engine and safe-area continuation

The earlier audit could pass while a control was covered by its own drawer
footer, a select caption was truncated or a message was drawn over a catalog.
The continuation verifies content inside those frames, rather than counting a
visible outer rectangle as proof of reachability.

| Surface | Corrected behavior |
| --- | --- |
| Village HUD and onboarding | The profile, resource labels, status and coach clear a portrait cutout. The profile no longer draws into the wallet at 320px or into the centered title at 568px with side insets. |
| Shop and Army | The catalog scrollport stays between side insets even after scrolling; the surrounding sheet still paints to the screen edges. Transient notices prefer the free map area above an open drawer rather than covering its tabs or actions. |
| Army catalog | The taller portrait/desktop sheet keeps the first prepared unit's removal controls above the footer. Short landscape reserves space for the home indicator; at 844 × 390 all seven Army tools fit at 44px tall without scrolling. The 320px pickers and search prompt fit with 16px touch text. Super Troop cards grow to fit their boost controls instead of clipping them in WebKit. |
| Shared field controls | The paper theme preserves the dropdown indicator rather than overriding it with the background color, across both drawers and modal pages. |
| Replay | The transport centers in the safe width. Short landscape now keeps one action row when it fits and wraps into two when side insets would otherwise put controls under the cutout. The timeline, input order and playback behavior are unchanged. |

The final gallery is at `output/ui-fidelity-verified/index.html`. Each engine
covered four 2× touch sizes and one 1× mouse size. Chromium added an emulated
portrait cutout (59px top, 34px bottom) and a short landscape cutout (59px on
each side, 21px bottom), verified through the CSS environment values.

| Engine | Profiles | Presentations and captures | Control observations |
| --- | ---: | ---: | ---: |
| Chromium 153.0.8010.12 | 7 | 846 | 17,307 |
| WebKit 26.6 | 5 | 599 | 12,146 |
| **Total** | **12** | **1,445** | **29,453** |

Across 35 panel types and 191 distinct action families, the final inventory
recorded no missing panels, control findings or page errors. The companion
browser checks exercised Army labels and actions, replay seek and restart,
and Chromium notch touch targets. The packaged 320 × 568 Chromium smoke
opened Shop, Army and Campaign, then reloaded offline with no page errors
(`output/fidelity-verified-packaged/report.json`).

This is an authored-browser reference, not a native-client comparison.
Physical devices, untested conditional states and version-matched native
screenshots remain separate evidence requirements.
