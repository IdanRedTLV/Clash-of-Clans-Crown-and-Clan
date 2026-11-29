# Gem purchases

When a price is short, the village now offers the missing Gold, Elixir or Dark Elixir for gems, as the original does: "You need more Elixir · Buy the missing 5,000 Elixir?" with the gem price on the button. Buying pays the gems, tops the resource up to the price and goes ahead with what was refused. Speed-ups (finishing a build, upgrade, research, hero, pet or obstacle clearing) now cost the client's own prices too. The Shop's Treasure tab sells resources outright, in the client's three storage packs.

## Source

`python3 scripts/import-native-gem-costs.py` reads the pinned client's `logic/globals.csv` and `localization/texts.csv` and writes `reference/gem-costs/catalog.json`; `--check` verifies it reproduces. Every source is pinned by SHA-256 in `reference/full-client/manifest.json`.

| Prices           | Client rows                               | Points (amount → gems)                                                              |
| ---------------- | ----------------------------------------- | ----------------------------------------------------------------------------------- |
| Time (speed-ups) | `SPEED_UP_DIAMOND_COST_1_MIN` … `_1_WEEK` | 1 minute → 1, 1 hour → 20, 24 hours → 260, 1 week → 1,000                           |
| Gold and Elixir  | `RESOURCE_DIAMOND_COST_100` … `_10000000` | 100 → 1, 1,000 → 5, 10,000 → 20, 100,000 → 100, 1,000,000 → 250, 10,000,000 → 2,000 |
| Dark Elixir      | `DARK_ELIXIR_DIAMOND_COST_1` … `_100000`  | 1 → 1, 10 → 5, 100 → 20, 1,000 → 100, 10,000 → 250, 100,000 → 2,000                 |

Between two points the price follows a straight line, rounded to the nearest gem; below the first point it is the first point's price, and past the last point the last line continues. The wiki's [Treasure](https://clashofclans.fandom.com/wiki/Treasure) page (revision 575062, read through the MediaWiki API on October 6, 2026) gives this algorithm for resources ("where any fractions are rounded to the nearest integer"), and [Game Developer's analysis of the game's speed-up prices](https://www.gamedeveloper.com/business/clash-of-clans-time-monetization-formulas-demistifyed) describes the same shape for time ("a series of linear line segments", with 4 hours coming to 51 gems). The wiki's thresholds above 1,000 (25, 125, 600 and 3,000 gems) are higher than this client's; the client's are used. The dialog's title, line and buttons are the client's `TID_BUY_MISSING_RESOURCES_HEADER` ("You need more <resource>"), `TID_BUY_MISSING_RESOURCES_TEXT` ("Buy the missing <count> <resource>?"), `TID_POPUP_NOT_ENOUGH_DIAMONDS_TITLE` and `TID_BUTTON_CANCEL`.

Speed-ups previously used this game's own curve, which rounded up and charged 130 gems a day past the first day. With the client's week point, two days now cost 383 gems instead of 390 and four hours 51 instead of 52.

## Rules

- **Where.** Every price that refuses for want of Gold, Elixir or Dark Elixir offers the purchase: Shop buildings and decorations, building, wall, Town Hall weapon, Guardian, Crafted Defense, merge, gear-up and supercharge upgrades, Laboratory and pet research, non-King hero upgrades, Super Troop boosts and clearing obstacles. The King retains the existing resource-only gate.
- **Storages.** The offer stands only while the whole price fits the village's storages; a larger price only says what it needs. Gem prices (the gem decorations) never offer.
- **Price.** The live offer is priced from the amount still missing, so resources collected meanwhile lower it. The resource review displays the original action, total cost, available resources, storage capacity, missing amount and gem wallet. A changed amount or gem price must be accepted before confirming; when the balance becomes sufficient, continuation costs zero gems. Buying checks the exact reviewed terms, adds only what is missing and retries the same action. Without enough gems the button stays disabled. If the action or capacity itself is no longer eligible, Return to review replaces payment without a charge. Renewed review and these extra comparisons are local interface choices, not documented native-client behavior.
- **Phone input.** A tap on a Shop tile's price button or on an upgrade offers the purchase. Pressing a Shop tile to drag it out (or to scroll the sheet) never does; it only says what is missing. The dialog's buttons are at least 44 pixels tall.
- **Battles.** Nothing is offered during a battle.

An eligible Laboratory research button stays tappable when the price fits
storage but the balance is short. It opens the same confirmation used for
other resource shortfalls. Declining leaves the balance and queue unchanged. The
[resource shortfall confirmation audit](UI-PAGE-ITERATIONS.md#32--resource-shortfall-confirmation)
checks every existing offer route and conditional state, including the difference
between a Shop purchase that puts a building or decoration in hand (payment of
resources occurs on placement) and an action that immediately spends its price.

## Treasure

The Shop's **Treasure** tab (the client's `TID_SHOP_CATEGORY_TREASURE`) sells each resource the village can store in the client's three packs, priced from the same table:

| Pack                                      | Adds                              | Cannot be bought when          |
| ----------------------------------------- | --------------------------------- | ------------------------------ |
| Fill Storages by 10%                      | a tenth of the storages' capacity | the storages are over 90% full |
| Fill Storages by Half                     | half the capacity                 | they are over half full        |
| Fill Gold / Elixir / Dark Elixir Storages | whatever room is left             | they are full                  |

These are the wiki's rules; a blocked pack shows the client's "Not enough storage space!" (`TID_RESOURCE_PACK_LOCKED`). Dark Elixir packs appear once the village has somewhere to store it. A tap asks first, in the client's words ("Buy Gold?" · "Are you sure you want to buy 700 Gold?", `TID_BUY_RESOURCE_PACK_HEADER` and `_TEXT`), then fills the storages and plays the resource's collect sound; closing the dialog returns to the Treasure. The pictures are the client's `sc/shop.sc` piles (`icon_gold_small`, `_medium`, `_big` and their Elixir and Dark Elixir versions), scaled to 160 pixels across for the tiles. At Town Hall 2 (7,000 Gold storage) the three Gold packs cost 4, 9 and 15 gems.

The Treasure confirmation also shows its current storage, room, exact pack
amount and before/after gem wallet. The fill pack uses whole units of available
room. If the amount or price changes while the dialog is open, the player
accepts the updated quote before confirming; the purchase rechecks both
reviewed values and does not debit a stale quote. This renewed review is the
local interface's handling of changes, not a documented native-client rule.
The [Treasure confirmation page audit](UI-PAGE-ITERATIONS.md#31--treasure-purchase-confirmation)
records all nine pack and return states.

Not included: the original's two-resource offer (`TID_BUY_MISSING_RESOURCES_TEXT_TWO`), which no single price here needs, and the Treasure's real-money gem packs. The Gold, Elixir and Dark Elixir `+` shortcuts open the Treasure tab, following the retained client behavior. Collect remains available from its village button and the producers themselves.

## Tests

`tests/gem-purchases.test.ts` checks the time and resource prices, the nine Treasure packs, their amounts and locks and buying them, at and between the client's points, the offer for a building upgrade, its pricing when taken, declining it, a short gem balance, the storage limit, gem prices, Shop drags, a Shop building put in hand after buying and a wall upgrade. `tests/browser/gem-purchases.spec.ts`, at phone size with touch, taps an unaffordable Laboratory, checks the client's wording and gem price, buys it and gets the building in hand; then declines an offer it cannot afford. `tests/browser/treasure.spec.ts` opens the Treasure at phone size, confirms and buys a Gold pack, then finds full storages locked and a short gem balance unable to buy.
