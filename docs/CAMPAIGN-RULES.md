# Single-player campaign rules

Updated November 6, 2026. The campaign runs **154 villages** in three families, all playable and all in one list:

| Villages | Family     | Source                                                               |
| -------- | ---------- | -------------------------------------------------------------------- |
| 1–90     | Goblin map | The pinned client's `npc1`–`npc90`, complete.                        |
| 91–103   | Challenge  | 13 of the client's 19 Practice Mode levels.                          |
| 104–150  | Forged     | This project's own, built by `scripts/generate-campaign-stages.mjs`. |
| 151–154 | Challenge | Angry Babies, Flying Circus, Whirl Power and Yeti Smash, appended without renumbering existing villages. |

## Challenge villages (91–103 and 151–154)

The client ships 19 Challenge maps beside the Goblin map — ordinary Home Villages from Town Hall 4 to 13, each with its own layout, loot and defending heroes. They are the original's Practice Mode levels and play as such: each opens at its own Town Hall and is fought with the army it provides, not the player's (see [PRACTICE-MODE.md](PRACTICE-MODE.md)). They carry no `MapInstanceName` and no `MapDependencies`, so no star on the map opens them. Their Goblin-map GlobalIDs are read as ordinary Home buildings: a Challenge Town Hall is a Town Hall, not a Goblin Hall.

Two source facts these villages introduced:

- **Defending heroes.** The `npcs.csv` rows name a hero and a level but no position. The level files do give one: a `heroFlags` entry per hero (a 2×2 hero flag, naming the hero by GlobalID), which `scripts/import-native-practice.py` reads. The 14 Practice levels with defending heroes, and only those, post each hero at its flag's centre. A hero without a flag would stand round the Hero Hall, as a practice attack on your own village stands yours, clamped inside the board.
- **Geared defenses and loaded X-Bows.** A Cannon, Archer Tower or Mortar marked `gear=1` with the Alt attack is geared up. An X-Bow carrying at least the ammunition this game simulates is a loaded X-Bow; a shorter load is a starting state the simulation does not represent, and still closes the village.

Two Challenges remain withheld rather than shipped locked. The [pinned readiness audit](PRACTICE-MODE.md#withheld-level-readiness) finds out-of-bounds footprints in **all six** against the legacy 48-cell board after the two-tile coordinate conversion, including the three previously listed only for missing garrison captures. Balloon 5 and Lava Hound 5 now have captured defender bodies and versioned combat support, and retain their complete source Castle rosters; Ice Golem 5 now has its captured body, defensive combat row, melee frost and defensive death-freeze (recording version 235), but Bane of the Ring’s guide waits for absent object `500000108`. Its missing-target semantics remain unverified. Baby Dragon 6 is already captured. Version 233 adds 52-cell bounds for source full-map Practice battles; Angry Babies and Flying Circus now retain their complete source layouts at stages 151–152; Whirl Power and Yeti Smash follow at 153–154. Miner Mania remains gated because its guide references missing source object `500000234`; its wait semantics require verification. The catalog records the remaining reasons. The runtime refuses footprints outside the selected board and missing source tables; it never shifts, clips or substitutes a building to make a level appear supported.

## Forged villages (104–150)

The client has no more Home Village maps, so the tail past 103 is this project's own. `scripts/generate-campaign-stages.mjs` builds all 47 deterministically into `reference/campaign/generated.json`, and `--check` proves a rerun reproduces them byte for byte. The constraint that keeps them honest: **a forged village may place only a `(GlobalID, level)` pair that an imported village already places**, so every hitpoint, damage figure and piece of artwork is one the pinned source already proved. They carry no Goblin-only or late family, so none needs a source mode, inferno or late state.

Each is an ordinary walled base: a Town Hall in the middle, the garrison grown outward with a tile of walking room, half of each defensive family posted on the rim so a besieger cannot stand outside unopposed, traps in the gaps, and three wall rings inside a three-tile deployment margin. The tier climbs from Town Hall 9 to 16 and the loot with it; each opens on a star from the one before. `tests/forged-campaign.test.ts` holds the invariants.

## The Goblin map (1–90)

The native 90 villages come from the pinned public client bundle, and **all 90 are playable** with their complete source layouts: every building, trap, level, defending roster and scenery object, from Payback to M.O.M.M.A's Madhouse. Names, initial loot, buildings, traps, levels, hitpoints and scenery positions come from [reference/campaign](../reference/campaign/README.md). There is no authored health or defense multiplier in native attacks. All 90 are reachable along the map's dependency paths under the alternative-dependency interpretation below.

Goblin Picnic includes its hidden Santa Trap, original animated components and five timed strikes; [the Santa implementation](SANTA-TRAP.md) separates source facts from engine and particle interpretations. Obsidian Tower includes its five level-three Skeleton Traps and all twenty defending skeletons. Rat Valley, Brute Force, Bouncy Castle and Full Frontal include their native Pumpkin Bomb placements, damage and reconstructed animation. Invaders includes its level-3 Bomb Tower, four X-Bows (two in each targeting mode), source Town Hall 9 recommendation and 300,000 gold/300,000 elixir/2,000 Dark Elixir treasury. Cross and Bows, Forest Outing and Skeleton Run retain all 59 level-three Seeking Air Mines with their source 2,100 single-target damage. No Flight Zone includes its original Castle, Dragon 7 and three Balloons 8; see the [garrison fidelity notes](../reference/garrison/README.md). Magic Practice includes all eight original Shrink Traps; see [its documented local timing and recovery rules](SHRINK-TRAP.md). Unsupported entities are still never replaced, dropped or level-clamped: the gate keeps closing any village that gains an unknown entity or a level above an implemented source table.

## Late Goblin Map (villages 62–90)

Combat version 44 adds the families and levels the last 29 villages need. Each family keeps its pinned source rows, SHA-256-pinned inputs (with fingerprint SHA-1 membership), a `--check` importer, interpretations and limits in its reference README:

- **Higher levels**: Walls 13–16, Gold/Elixir Storages 12–16, Gold Mines and Elixir Collectors 13–14, Air Defense 11–13, Bombs 9–11, Giant Bombs 6–8 and Air Bombs 7–10 use the pinned rows. Home ceilings are unchanged.
- **[Eagle Artillery](../reference/eagle-artillery/README.md)**: dormant until 200 deployed housing (Heroes count 25, each spell housing space 5), heat-map group targeting, three 5-second ballistic shells per 11.52-second cycle, a heavy 0.75-tile hit spell, a 3-tile shockwave with pushback, a 7-tile blind spot and 30 shells.
- **[Scattershot](../reference/scattershot/README.md)**: tracking rocks with a 1-tile impact on the target's layer, trailing shards in a 90° cone 1–5 tiles behind it, a 3-tile blind spot, a new-target delay and 90 throws.
- **[Monolith](../reference/monolith/README.md)**: base damage plus a percentage of the target's maximum hitpoints, with projectile variants by target hitpoints.
- **[Spell Tower](../reference/spell-tower/README.md)**: each placement's source weapon casts defensive Rage (boosting defenses and defending units), Poison (damage over time with movement and attack slows) or Invisibility (buildings attackers cannot target), including destruction casts.
- **[Tornado Trap](../reference/tornado-trap/README.md)** and **[Goblin Freeze Trap](../reference/freeze-trap/README.md)**: a vortex that damages and carries troops by housing tier, and a burst that freezes attackers in place.
- **[Ghost Trap](../reference/ghost-trap/README.md)**: releases a concealed Royal Ghost.
- **[Goblin buildings](../reference/late-goblin-buildings/README.md)**: Communications Masts, Goblin Hall levels 1–2 (level 2 wakes when damaged or at 51% destruction and fires three tracked arrows), Goblin Castle and Foreboding Cave bodies, and the Goblin Boss Hall's bomb thrower.
- **[Armed Builder's Huts](../reference/builder-hut/README.md)**: source levels 2–4 wake on deployment, fire nails at ground and air, and send out a repairing Defending Builder.
- **[Garrisons](../reference/garrison/README.md) and [characters](../reference/characters/README.md)**: Clan Castle, Goblin Castle and Foreboding Cave release every roster member at its source VisualLevel: Goblin, Archer, Dragon 5/7, P.E.K.K.A, Valkyrie, Headhunter, Super Minion, Baby Dragon, Electro Dragon, Golem, Witch, Bowler, Lava Hound, Electro Titan, Golden Dragon and M.O.M.M.A, with Golemites, Lava Pups and summoned Skeletons. Besieged records a bunkerless roster; with no source `Bunker=TRUE` building its Electro Dragons cannot deploy, and that inert rule is tested rather than replaced by a synthesized Castle.

**Sub-tile collision.** Version-44 native battles route ground attackers and defenders through the client's sub-tile building collision: every non-wall building leaves `max(1, Width − BuildingW)` passable sub-tiles along its edges (`LogicTile.RefreshSubTiles`, `LogicBuilding.PassableSubtilesAtEdge` in the cited reconstruction), so touching buildings keep half-tile lanes. This makes fully ringed storages, such as Flagged for Traps', reachable. As in `LogicPathFinderNew.FindPath`, a route whose start and goal sub-tiles pass the client's three-line sight test (walls collide) is a single straight walk to its goal; blocked routes keep every searched sub-tile. Because this engine separates crowds, a unit already pushed past a non-wall half-tile waypoint along its next leg, and within a quarter tile of that leg, drops the waypoint rather than walking back to it, so dense groups keep troop speed (local rule). Crowd separation, Wall Breaker breaches, Eagle Artillery pushback and vortex carries use the same collision; older recordings, practice and the legacy catalog keep whole-tile routes. The runtime catalog records each building's source `BuildingW`.

**Loading.** The late family art, including armed Builder's Huts, and every defending character added for these villages (about 40 MB) load the first time a battle or replay contains a late building, not at boot. No Flight Zone's Dragon and Balloons still load at boot. While the art loads, the battle holds its clock, deployments and replay playback, hides the affected buildings' placeholder sprites, and says "Loading village art…" if the wait passes 400 ms. The offline service worker still precaches these files.

Version-44 recordings accept the new kinds, NPC identities, Spell Tower weapons, garrison families and levels, and up to 1,000 buildings (Underground Workaround has 820). Versions 34–43 keep their previous validation and playback. Remaining limits are recorded per family: native executable timing and targeting parity are not claimed, several original particles and sounds are simplified or absent for the newest defending troops, and effect-level pixel witnesses were not built for these families.

Pumpkin Bombs deal 25 ground splash damage, trigger within 1.5 tiles and affect a three-tile radius. Their two-second fuse is inferred from native action frame 48 divided by the clip's 24 fps; the 44-frame animation is held at its last frame until damage resolves. Source facts and unverified timing/playback details are retained in [the Pumpkin Bomb reference](../reference/pumpkin-bomb/README.md). The Pumpkin Bomb pass verified 847 model tests, including 144 native battles, eight affected browser cases per engine at DPR 2, and production checks in both engines. See [QA.md](QA.md) for evidence and limits.

## Timing and results

Campaign scouting waits indefinitely for the first troop, hero or spell. Combat has no timeout: destruction, exhaustion of usable attackers/spells, surrender or suspending a committed attack resolves it. From combat version 54, summoned units (Witch skeletons, hero and spell summons, units spawned by other units) cannot hold a battle open alone: once nothing is left to deploy and the only living fighters are summons, the battle ends after 30 seconds (`STALLED_BATTLE_SECONDS`) in which no building other than a Wall or trap, and no defender, lost hit points. Before this a level-1 skeleton could stand hitting a 7,000-hit-point Wall for several minutes with no way to finish the raid. Troops and heroes the player deployed are never timed out, and any damage to a structure or defender restarts the clock. Recordings before version 54 keep the old rule. Trophy balances are unchanged on wins, losses and surrender. Native dependency edges determine unlocks; Payback and Goblin Forest are always open. Later attempts can improve saved stars. Local practice retains its 30-second preparation and 180-second attack limit and does not consume troops, spells or campaign inventory.

This follows Supercell's [Single Player Attacks](https://support.supercell.com/clash-of-clans/en/articles/single-player-attacks-2.html) rules for unlimited time, unchanged trophies and star-based progression. Multiple native dependencies are interpreted as alternative paths (OR). This matches the branching map interpretation but still needs direct native-client interaction verification; the source records alone do not establish the Boolean rule.

## Finite loot

Each village has a persistent gold/elixir/Dark Elixir inventory. Villages without a Dark Elixir reward keep their two-resource battle display. Scouting shows what remains. Damage removes loot from the inventory; only the portion that fits the attacker's snapshotted storage headroom is credited. Excess is lost, reported separately in the result. Defeat and mid-attack suspension settle earned loot once. Returning from scouting costs nothing. A new attack restores building health and traps but never replenishes the remaining inventory. Depleted villages stay attackable for stars.

`Save.nativeCampaign` has the explicit `goblin-v1` identifier, 90 star entries and 90 remaining-resource entries, including reserved Dark Elixir balances. It is initialized when a native result settles. The old twelve-village `Save.campaignLoot` (`valley-v1`), stars and result history remain intact. Old progress is never reassigned to a similarly numbered native village. Old results retain their original names; prior incompatible recordings remain summaries. The campaign UI now opens native villages, while legacy internal fixtures preserve the authored catalog.

The campaign star achievements count native Goblin map stars only, as the original counts its Campaign Map (see [ACHIEVEMENTS.md](ACHIEVEMENTS.md)). Profile progress shows the native star total, three stars for each village the campaign screen lists.

Supercell's [TH14 patch notes](https://supercell.com/en/games/clashofclans/blog/release-notes/full-patch-notes-th14-update/) establish that campaign storage presentation reflects remaining level loot. [Community campaign documentation](https://clashofclans.fandom.com/wiki/Single_Player_Campaign) explicitly describes one-time resources and repaired buildings. Full-storage overflow is consistent with [reported single-player behavior](https://www.reddit.com/r/ClashOfClans/comments/dlchk5/ask_question_regarding_single_player_missions/); a current primary-source description of its precise accounting remains unavailable.

Native allocation gives equal shares to the Town Hall and matching resource storages; collectors contain no single-player loot. This follows community campaign documentation. Payout remains proportional to lost building health with local integer rounding. Legacy snapshots retain storage weight 4, collector weight 1 and Town Hall weight 2. Native payout intervals, exact rounding, Town Hall payout timing, overflow accounting remain fidelity work. [Dark Elixir Storage](DARK-ELIXIR-STORAGE.md) now has native fill artwork; its exact fill thresholds and other resource storage artwork remain fidelity work. Dark Elixir now follows the same finite-inventory, matching-storage/Town-Hall allocation, capacity and overflow rules. Explicit zero inventory stays depleted after save/load; practice and replay viewing never credit the home village. The finite inventory total and its source are separate from that damage-to-loot approximation.

## Replays and persistence

Combat version 33 uses the Seeking Air Mine’s retained action frame and 24 fps clip for its 7/24-second release. All eight source mine levels survive snapshots and portable sharing; the home ceiling is level 1 at TH8 and level 2 at TH9. Version 32 snapshots all three resources and preserves Dark Elixir in standalone replay files. New snapshots for villages with a Dark Elixir reward require bounded integer inventory and headroom, including explicit zero. Version 31 added native X-Bow targeting, ammunition and projectiles. Version 30 added campaign-only Santa Trap identity and deterministic timed strikes. Version 29 added level-three/four Skeleton Traps and distinct spawn positions for each full burst. Version 28 added the campaign-only Pumpkin Bomb identity and its damage/fuse rules. Version 27 added native catalog identity, scenery and layouts up to 600 entities to the version-25 inventory/headroom snapshot. Playback, seeking and standalone sharing reproduce loot and overflow without reading or changing the viewing village's inventory. Old combat versions remain readable as result records and are not reinterpreted by the new engine.

Idle campaign scouting produces no simulation changes or replay frames. Once combat begins, recordings allow 60,000 steps (50 minutes at the normal fixed 20 Hz), 2,000 actions, 700 carried troops and 100 carried spells. The live attack has no recording-related time limit; exceeding a recording budget keeps the result and marks why its replay is unavailable. Earlier recordings keep their previous 6,000-step/230-second validation limits. Playback and seeking retain the 100-step/8ms-per-update work limits; portable files remain capped at 512 KB. Save validation accepts full battle durations while rejecting malformed inventories and overflow values.

## Range-boundary correction

Removing the timer exposed a Wizard stalled indefinitely in authored stage 9. Its tile center was within range of the Town Hall, but the Wizard's actual sub-tile position was outside range. The route finder returned an empty path, leaving the troop unable to move or attack. It now keeps the final approach to the tile center for building targets as well as defending units. A focused regression reproduces the exact position and verifies that the Wizard moves into range and lands damage.

## Earlier verification (authored catalog)

The model suite passes 679 tests across 61 files. New cases cover unlimited scouting, attacks/replays past five minutes, full and partial depletion, overflow, defeat/suspension idempotency, older-save transition, replay isolation, invalid input, recording budgets and the range-boundary regression. The 288-battle campaign matrix now allows up to ten minutes for natural resolution and still requires a viable opening and a veteran three-star approach for every stage. Two cases naturally finish beyond three minutes; the longest finishes at 527 seconds. It found and verified the range fix; the test does not force unfinished battles to count as complete.

Browser and production checks are in `tests/browser/campaign-rules.spec.ts` and `scripts/campaign-production-check.mjs`. Evidence is written under `output/playtest/campaign-*`. These cover the finite-loot map, no-limit scouting/combat HUD, full-storage feedback, accessible surrender, reload, long replay seeking and portable replay import/export. The production check exercises the built bundle without developer controls, including an offline Chromium reload.

Final browser validation passed **31 scenarios per engine** in Chromium and WebKit at DPR 2, plus four settled Chromium capture reruns. Campaign views cover 1440×960, 390×844 and 844×390. The new production check passed in both engines with exact five-minute replay results, saved inventory reload and portable sharing; Chromium also passed these flows after an offline reload. WebKit offline behavior was not checked. The landscape army tray no longer overlaps Surrender, and the control remains at least 44 CSS pixels high.

## Native scenery and targeting

`logic/obstacles.csv` and `logic/decos.csv` identify all used scenery as passable in combat. A base `Passable = FALSE` is overridden by `IsFadedAndPassableInCombat = TRUE`. These objects never create deployment exclusions or pathfinding barriers. Their IDs and positions survive save/replay sharing. Generated visual recreations cover 16 silhouettes; several native variants share artwork. Faded objects render at 50% alpha, an authored approximation. Neither this opacity nor native pixel identity is verified.

The special Tutorial Cannon retains its 1.6 damage every 0.8 seconds but its native BuildingClass is Npc. Defense-preferring troops therefore treat it as an ordinary target. Goblin Huts remain passive; their saved army arrays do not spawn hostile troops.

## Dense-layout pathfinding

The native combat matrix exposed expensive route searches in Chimp in Armor and Choose Wisely. Their resource armies resolved naturally, but each simulation consumed tens of seconds of CPU. A stable binary heap replaces the A* frontier's linear scans and computes each node's distance heuristic once. First-in tie ordering is preserved. A golden route digest covers dense native layouts and both melee/ranged approaches; the same routes survive the optimization. Both slow cases then simulated in under one second on this workstation, and all 132 native army/layout combinations passed. This is local CPU evidence, not a physical-phone performance certification.

## Native verification

825 model tests pass, including all 132 native battle combinations and full-layout/replay/save checks. Twelve final affected browser scenarios pass per engine at DPR 2. General and campaign production checks pass in Chromium and WebKit; Chromium additionally verifies offline reload and portable sharing with exact remaining loot. The source, runtime data, build cache, logs and known gaps are captured in `output/playtest/native-campaign-verification.json`. The complete game, remaining campaign mechanics, native pixel identity and physical-device qualification remain unfinished.

## Dark Elixir and defense mode groundwork

The native adapter now recognizes X-Bows and Dark Elixir Storage, maps current X-Bow ground/air and Skeleton Trap air modes by source ID, coordinates and level, and rejects unmatched/duplicate modes. An independent comparison against all 90 original layouts verifies all 125 X-Bow ammunition values (1,500) and current attack modes. War/draft flags do not replace current modes.

Stage 51, Invaders, is now playable with all 272 original buildings/traps. Native Goblin Town Hall levels 1–11 and their source artwork are now implemented. All 17 Hidden Tesla levels now have native artwork and source combat values. All 13 Bomb Tower levels now use source combat and presentation data, including Invaders’ level-3 defender, thrown bomb, impact and death charge. Villages 52–54 now support their original level-three Seeking Air Mines. Village 55, Magic Practice, still requires Wizard Tower level 11 and the campaign Shrink Trap; subsequent villages add more unsupported levels and mechanics. Dark Elixir settlement and browser tests use explicit supported-entity fixtures with the catalog reward, without weakening the real village guards. They cover half-damage allocation, full-storage loss, suspension, idempotent settlement, depletion after reload, portable replay/rewind, old-record compatibility and invalid snapshot rejection.

The groundwork pass verified 928 model tests across 76 files, TypeScript compilation, and three Dark Elixir browser cases per engine (Chromium and WebKit, DPR 2) at desktop, portrait and landscape sizes. Captures/logs are under `output/playtest/dark-loot-*`. These fixture checks establish resource handling and layout, not implementation of the gated source villages.

### Preparing from a campaign row

In the web Campaign list, selecting an open village with no deployable army opens
that village's scout screen. Prepare army returns to the same scout screen, where
the player can confirm the attack once ready. Leaving before first deployment
keeps the army and does not record a raid. Rows with a ready army keep their
direct attack action, and Practice levels still provide their own armies.

Escape from the scout screen follows its Back button to Campaign or Battle
Log, restores the originating row focus, and preserves the list position.

The pinned campaign records identify the village, layout, and Practice roster.
They do not establish an original-client confirmation sequence or screen layout.

### Exact whole-percent destruction

Graduation Ceremony has 50 countable buildings. Its 243 wall segments, 31
traps and 68 scenery objects are outside that total. With 29 buildings down,
the previous division-first calculation displayed 57% because its floating
point intermediate fell just below 58. Campaign replay version 293 scales the
integer count before division and displays 58%. Earlier recordings retain
their original score calculation. This preserves the established Web CoC
floor policy and the existing Town Hall, 50% and 100% star thresholds.


### Campaign selection and navigation

The [Campaign selection page audit](UI-PAGE-ITERATIONS.md#35--campaign)
checks all 154 available stage cards: 90 Goblin villages, 17 provided-army
Practice lessons (including the four appended after the forged tail), and
47 authored fan-made raids. The list retains each stage's actual stars,
remaining finite loot, alternative path prerequisites and Practice Town Hall
gate. The direct village selector spans all stage indices; the filter counts
and empty/finished states agree with the model. Continue and a jump reveal
an Attack/Scout action when available, or the inspectable thumbnail of a
locked stage. The mode controls distinguish the local timed Ladder and
own-village practice from untimed campaign/Practice raids, and the Army
launcher stays available to change a ready army. The card reconciliation
retains unchanged rows and their lazily loaded maps; changed rows retain an
already loaded thumbnail. These navigational/layout decisions are local,
not native-client visual or action-sequence claims.

### Scout review

The [Scout preview audit](UI-PAGE-ITERATIONS.md#36--scout-village-preview)
uses the same stage gates and finite remaining loot as Campaign. The map
and defense summary omit concealed Teslas and traps, group visible armed
buildings by type and actual level/mode, and list explicitly declared
opposing heroes separately. No hidden garrison composition is exposed.
The storage table shares `campaignLootRoom` with battle entry, so its
maximum fitting loot is computed in whole units after accounting for the
current wallet and capacity; the actual reward still depends on damage.
The player's ready troops, spells, siege and heroes are distinguished from
the fixed Practice roster (including its supplied siege cargo). A first
unstarred guided lesson starts its guide automatically; a completed lesson
can be replayed with the guide. Preparation, ordinary attack and guided
attack actions check the currently selected opponent and its current gate.
Returning from preparation restores the preview and the appropriate
focused action even if readiness changes. Back and Escape preserve the
originating Campaign or Battle Log route. These Scout presentation and
navigation choices are local rather than verified original-client screens.

### Local practice siege cargo

The [Practice siege cargo audit](UI-PAGE-ITERATIONS.md#37--practice-siege-cargo)
uses the retained [Clan Castle capacity table](../reference/official-wiki/spells-siege-super/clan-castle.md)
and the same `prepareSiegeCargo` validator used at battle entry. A completed
Castle and an existing prepared Siege Machine open the local cargo editor.
Capacity is the Castle's troop housing (10–55 across levels 1–14), not its
spell or donated-siege capacity. Only locally unlocked ordinary troops can
be added; the editor uses their actual researched levels, and cargo is
separate from the prepared home army. It does not implement requests,
donations, Clan Castle spell slots or online reinforcement.

The live summary shows selected count, housing used/free, readiness and
prepared siege names and levels. A previously selected troop that becomes
unavailable stays visible and removable. A changed Castle, lost siege,
locked troop or oversized loadout prevents Start, even if the button was
pressed before the state changed. Clear, Back, Escape and Close only discard
this local draft. Back/Escape preserve Campaign position and return focus
(or the Army launcher if cargo is no longer available). Start snapshots the
validated draft for the current own-village practice; it does not alter the
home army, resources or trophies. The existing combat engine handles cargo
release and recording. The layout and wording are authored rather than a
verified original-client cargo preparation screen.

### Battlefield scouting HUD

The [battle scouting audit](UI-PAGE-ITERATIONS.md#38--battle-scouting-hud)
separates the pre-commit map phase from live combat. Campaign and
provided-army Practice remain untimed; local practice and Ladder retain
30 seconds of scouting and begin combat when their countdown expires.
The battle-speed setting applies after scouting, which always runs at 1×.
If required village art is pending, timed scouting is paused and both
ordinary and guided Practice show the current loading or offline notice.

The opponent panel identifies the local mode and stage, available finite
loot and the battle-entry storage-room snapshot. Provided-army Practice
identifies its supplied roster; own-village practice and Ladder state the
actual stakes. Scouting Inspect clears the troop, spell and hero selection
without changing the army, recording or battle. Selecting a spell replaces
the inspection instruction with the cast instruction. Visible defense
inspection shares the same name, level, range and mode metadata for mouse,
touch and the keyboard map cursor; hidden traps/Teslas are not exposed.
An active Practice guide retains its required choice until skipped. The
Return home action is cost-free before commitment, and a countdown that
expires during the action still routes to surrender confirmation.

The compact HUD groups the opponent, clock, score and guide/inspection
panels without overlap, retaining the playable center and the scrolling
army. The UI wording, placement and inspection-mode control are local
choices, not a captured original-client screen.

### Live battle HUD

The [live deployment audit](UI-PAGE-ITERATIONS.md#39--live-battle--deployment-hud)
continues the scouting phase without changing the opponent's mode identity.
The live loot columns distinguish finite remaining village loot from what
can be kept if the raid ends now. The kept amount follows the battle's
entry-room cap and the same current-storage calculation as final
settlement; the per-resource descriptions identify removed and excess
amounts. Ladder shows the current trophy change if ended, without claiming
loot; own-village practice has no stake. Timed combat keeps its countdown
and untimed raids retain infinity with an elapsed clock.

All deployed army cards retain their slots and current counts, displayed
levels, selection, depletion and one-siege-per-attack restrictions. The
hero action label, health/temporary Phoenix remaining meter, ability and
revive states and H shortcut resolve the current actionable hero. A held
deploy card cannot activate a newly available ability when released; the
actual current action is checked independently of its rendered state.
Forced guide ability restrictions also appear on the affected hero/siege
controls. The live score, guide and loot panels keep distinct touch-safe
positions, and the shared deck caption reserves separate space for level,
name, health and key badges. These visual and textual treatments are
local; the native source rules and battle/replay mechanics are unchanged.

### Surrender review

The [Surrender confirmation audit](UI-PAGE-ITERATIONS.md#40--surrender-confirmation)
covers a committed attack, not scouting or replay. It shows the current
mode, opponent, destruction, stars and elapsed/remaining time. The
settlement preview and live HUD use the same pure model quote as
`finishBattle()`: removed loot is distinct from what fits in storage and
what is lost, and the Ladder trophy change is clamped to the actual
balance. Campaign best stars cannot decrease. Provided-army lessons and
local practice retain their distinct army rules; home-army expenditures
have already occurred when ordinary troops or spells were deployed, not
when this dialog is accepted. The Star Bonus is separate from raid loot.

The review does not pause the simulation or commit a result. Its numbers
update in place, while the close and confirmation actions remain mounted.
Keep fighting, Close and Escape dismiss it without resetting the current
deployment selection or the guide. The confirmation belongs to one
particular active battle; if that battle ends automatically or changes,
an old End battle action cannot settle a different encounter. The result
is recorded exactly once by the existing battle settlement path. The
responsive footer keeps both decisions reachable while the detail body
scrolls. Presentation and wording are local choices.

### Battle result receipt

The [Battle results audit](UI-PAGE-ITERATIONS.md#41--battle-results)
uses the settled battle result and a read-only local receipt from the actual
settlement. Mode, opponent, score, elapsed duration, retained/lost raid
loot, saved campaign stars, remaining inventory and Town Hall XP are
explicit. The actual net troop/siege deployments, cast spells and deployed
heroes with ability use are listed separately from the home-army cost. Ladder reports the actual clamped trophy balance and league,
with the auto-collected Star Bonus separately identifying the actual
Treasury or village/ore credits and storage losses. Practice distinguishes
supplied armies from local own-village or cargo practice.

Receipt metadata is kept outside the deterministic battle object and
persisted record/replay schema. The current result's Replay action
identifies exactly its own compatible recording, or explains why a
recording is absent. Re-rendering a receipt never re-awards the result
or resets already-counted loot to zero. Repeat, guided repeat, Next
Ladder match, next accessible Goblin scout, and Return to village follow
the existing routes and recheck the exact current result at dispatch.
The detail region scrolls independently of the responsive action footer;
the result title and controls remain keyboard accessible. Presentation
and wording are authored, not a captured original-client screen.
