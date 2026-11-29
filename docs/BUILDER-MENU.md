# Builder menu

Tapping the village builder counter opens the Builders page. The workforce summary shows free builders, total builders and active job count. It lists:

- **Upgrades in progress:** each building under construction or upgrade and each hero being upgraded, soonest first, with its portrait, job type, remaining time and progress (when a start time is known). A building's row selects it and shows its card (with Finish); a hero's opens the Hero Hall.
- **Suggested upgrades:** the five cheapest upgrades and new buildings the village can afford; a separate status says whether a builder is available.
- **Other upgrades:** the remaining regular building upgrades and construction choices, cheapest first. Each row shows a full name, level step or new construction, cost with named currency, time, and explicit readiness or a resource, storage or builder blocker. Unaffordable prices are also marked in red. Tapping one still shows the building, where its Upgrade offers the missing resources for gems (see [Gem purchases](GEM-PURCHASES.md)).

Buildings of one kind at one level share a row (for instance "Cannon ×2 · Level 2 → 3"). As the wiki's [Builder](https://clashofclans.fandom.com/wiki/Builder) page (revision 625022, read through the MediaWiki API on October 6, 2026) describes, "Clicking on an upgrade shows the location of the structure (or if there are more than one of the same suggested upgrade available, the location of one of said structure; repeatedly clicking on the upgrade cycles between all such structures in this case)": each tap centres the next building of the row and opens its card. A new building's row opens the Shop on its tab, and **More builders** shows the actual next hut price, number owned, and any gem shortage. At the limit it becomes **Builder huts** with the owned count. Both open the corresponding Shop card; closing the Shop returns keyboard focus to the builder counter. **Browse all buildings** opens the directory and Back returns to the same menu control.

The retained catalog in `reference/builder-menu/catalog.json` records the original section terminology. The visible section headings are the established functional labels; the current subtitle, workforce summary, row explanations, and visual treatment are authored for Crown & Clan. The interface uses the model's own building progression and wallet rules rather than claiming exact native visual or text parity.

Building Details shows the active job and its remaining time. Its Finish
button uses the same gem quote and completion action as the village card.
After the job completes, Details shows the building's resulting level and
the available next action. This is Web CoC's Details behavior.

## Choices

The client's tables do not say which upgrades its menu suggests; these rules are this game's:

- Suggested are affordable rows only, cheapest first, at most five; a gem price counts as dearer than any resource price.
- Rows include regular building upgrades that could become available with a free builder, sufficient resources, or storage upgrades. Ones at their Town Hall's ceiling, at their last level, or held by a Town Hall merge or Hero Hall prerequisite are left out, even while builders are busy.
- Resource-funded wall upgrades need a free builder but finish immediately without reserving a timed job; walls are not listed. New traps, Builder's Huts, the Crafting Station and the Helper Hut are built without a builder and are not offered as new buildings (trap upgrades, which take one, are listed); nor are kinds made by merging (their upgrades are).

Every row and header action is at least 44 pixels tall. Narrow phones use two-column cards so full names and prices wrap instead of truncating. Timers update in place; changes in availability or deadline order retain the same action nodes and preserve keyboard focus and the scroll anchor.

## Tests

`tests/builder-menu.test.ts` checks the client headings, the work list and its order, suggestions (affordable, cheapest first, at most five), grouping by kind and level, new buildings, and the exclusions. `tests/browser/builder-menu.spec.ts`, at phone size with touch, opens the menu with a Gold Storage upgrading, checks the three headings and row heights, taps the shared Cannon row twice and lands on each Cannon in turn, opens the upgrading storage from its row and the Shop from More builders.

The detailed iteration regression in `tests/browser/builder-menu-iteration.spec.ts` exercises 120 presentations over six representative Town Hall tiers, four village states, and five viewport sizes, alongside individual option destinations, live jobs and quote changes, all hero-job links, maximum/empty presentation and portrait/landscape cutouts. The model test also reviews all eighteen Town Hall tiers. See [UI page iterations](UI-PAGE-ITERATIONS.md).
