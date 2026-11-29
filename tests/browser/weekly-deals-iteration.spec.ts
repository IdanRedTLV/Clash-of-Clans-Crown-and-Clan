import { expect, test, type Page } from '@playwright/test';
import {
  FREE_OFFER,
  TRADER_OFFERS,
  traderWeek,
  traderWeekEnds,
  weeklyDeals,
  type TraderOffer,
} from '../../src/game/trader';
const EPOCH = Date.UTC(2027, 0, 5, 9),
  WEEK = 7 * 86400000;
test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  reducedMotion: 'reduce',
});
const panel = (page: Page) => page.locator('[data-panel="trader"]');
const card = (page: Page, id: string) => panel(page).locator(`[data-deal="${id}"]`);
const buy = (page: Page, id: string) => card(page, id).locator(`[data-action="trader-buy:${id}"]`);
function weekFor(id: string) {
  for (let i = 0; i < 26; i++)
    if (weeklyDeals(traderWeek(EPOCH) + i).some((d) => d.id === id)) return EPOCH + i * WEEK;
  throw Error(`No offer: ${id}`);
}
async function boot(page: Page) {
  await page.clock.setFixedTime(new Date(EPOCH));
  await page.goto('/?lazyart');
  await page.waitForFunction(() => window.__game?.scene.artSettled);
  await expect(page.locator('#loading')).toBeHidden();
  if (await page.locator('[data-action="skip-tutorial"]').count())
    await page.locator('[data-action="skip-tutorial"]').tap();
  await page.evaluate(async () => {
    const { model: m, hud, scene, game } = window.__game;
    const { makeBuilding } = await import('/src/game/model.ts');
    scene.paused = true;
    game.loop.sleep();
    m.state.obstacles = [];
    m.state.decorations = [];
    m.state.buildings = [
      makeBuilding(1001, 'townhall', 20, 20, 18),
      makeBuilding(1002, 'builder', 3, 3),
      makeBuilding(1003, 'blacksmith', 28, 20, m.maxLevel('blacksmith')),
      makeBuilding(1004, 'herohall', 28, 26, m.maxLevel('herohall')),
    ];
    m.state.nextId = 1100;
    m.state.king = { level: 20 };
    m.state.heroes = {};
    m.state.heroLineup = ['king'];
    m.state.magicItems = {};
    m.state.ores = { shiny: 0, glowy: 0, starry: 0 };
    m.state.gems = 100000;
    delete m.state.trader;
    m.selected = 1001;
    hud.show('trader');
    hud.render();
    hud.toast('');
  });
}
async function setup(page: Page, clock: number) {
  await page.evaluate((clock) => {
    const { model: m, hud } = window.__game;
    m.clock = clock;
    m.state.lastTick = clock;
    m.state.magicItems = {};
    m.state.ores = { shiny: 0, glowy: 0, starry: 0 };
    m.state.gems = 100000;
    delete m.state.trader;
    hud.render();
    hud.toast('');
  }, clock);
}
async function read(page: Page, deal: TraderOffer) {
  return page.evaluate((deal) => {
    const m = window.__game.model;
    return {
      held: 'item' in deal.good ? m.magicItemCount(deal.good.item) : m.ores[deal.good.ore],
      gems: m.state.gems,
      bought: m.traderBought(deal.id),
    };
  }, deal);
}

test('all 20 weekly offers purchase every listed bundle through sold-out stock', async ({
  page,
}) => {
  test.setTimeout(180000);
  await boot(page);
  const seen = new Set<string>();
  for (let w = 0; w < 26; w++) {
    const clock = EPOCH + w * WEEK;
    await setup(page, clock);
    const ids = await panel(page)
      .locator('.trader-deal')
      .evaluateAll((els) => els.map((el) => el.dataset.deal));
    expect(ids).toEqual(weeklyDeals(traderWeek(clock)).map((d) => d.id));
    ids.forEach((id) => seen.add(id));
  }
  expect(seen.size).toBe(20);
  for (const deal of [FREE_OFFER, ...TRADER_OFFERS]) {
    await setup(page, weekFor(deal.id));
    const view = card(page, deal.id);
    const action = buy(page, deal.id);
    await expect(view).toHaveAttribute('data-deal-state', 'ready');
    await expect(view.locator('h3')).toContainText(`${deal.amount}×`);
    await expect(action).toContainText(deal.gems ? deal.gems.toLocaleString('en-US') : 'Free');
    await expect(view.locator('[data-deal-stock]')).toHaveText(
      `${deal.quantity}/${deal.quantity} left`,
    );
    for (let n = 0; n < deal.quantity; n++) {
      const before = await read(page, deal);
      await action.tap();
      expect(await read(page, deal)).toEqual({
        held: before.held + deal.amount,
        gems: before.gems - deal.gems,
        bought: before.bought + 1,
      });
      await expect(view.locator('[data-deal-stock]')).toHaveText(
        `${deal.quantity - n - 1}/${deal.quantity} left`,
      );
      if (n === deal.quantity - 1) {
        await expect(action).toBeDisabled();
        await expect(view).toContainText('Out of stock');
        await expect(view.locator('h3')).toBeFocused();
      } else await expect(action).toBeFocused();
    }
  }
});

test('every weekly offer live shortage and exact room/price, without replacing the buy control', async ({
  page,
}) => {
  test.setTimeout(180000);
  await boot(page);
  for (const deal of [FREE_OFFER, ...TRADER_OFFERS]) {
    await setup(page, weekFor(deal.id));
    const view = card(page, deal.id),
      action = buy(page, deal.id);
    const handle = await action.elementHandle();
    const capacity = await page.evaluate(async (deal) => {
      const { model: m, hud } = window.__game;
      const { MAGIC_ITEMS } = await import('/src/game/magic-items.ts');
      const cap =
        'item' in deal.good ? MAGIC_ITEMS[deal.good.item].max : m.oreCapacity[deal.good.ore];
      if ('item' in deal.good) m.state.magicItems[deal.good.item] = cap - deal.amount + 1;
      else m.state.ores[deal.good.ore] = cap - deal.amount + 1;
      hud.updateLive();
      return cap;
    }, deal);
    expect(await handle.evaluate((el) => el.isConnected)).toBe(true);
    await expect(view).toHaveAttribute('data-deal-state', 'storage');
    await expect(action).toBeDisabled();
    await expect(view).toContainText('make room for 1 more');
    await expect(view.locator('[data-action^="trader-manage:"]')).toBeVisible();
    await page.evaluate(
      ({ deal, capacity }) => {
        const { model: m, hud } = window.__game;
        if ('item' in deal.good) m.state.magicItems[deal.good.item] = capacity - deal.amount;
        else m.state.ores[deal.good.ore] = capacity - deal.amount;
        m.state.gems = Math.max(0, deal.gems - 1);
        hud.updateLive();
      },
      { deal, capacity },
    );
    if (deal.gems) {
      await expect(view).toHaveAttribute('data-deal-state', 'gems');
      await expect(view).toContainText('Need 1 more gems');
      await expect(action).toBeDisabled();
    }
    await page.evaluate((gems) => {
      const { model: m, hud } = window.__game;
      m.state.gems = gems;
      hud.updateLive();
    }, deal.gems);
    await expect(action).toBeEnabled();
    await expect(view).toHaveAttribute('data-deal-state', 'ready');
    await expect(view.locator('[data-action^="trader-manage:"]')).toHaveCount(0);
    expect(await handle.evaluate((el) => el.isConnected)).toBe(true);
    await expect(view.locator('[data-deal-room]')).toHaveText(deal.amount.toLocaleString('en-US'));
    await action.tap();
    expect(await read(page, deal)).toEqual({ held: capacity, gems: 0, bought: 1 });
  }
});

test('Weekly Deals live countdown and automatic rotation, stale button rejection and free restock', async ({
  page,
}) => {
  await boot(page);
  const reset = traderWeekEnds(EPOCH);
  await setup(page, reset - 2000);
  await expect(panel(page).locator('.modal-header p')).toHaveText('New deals in 2s!');
  const old = await buy(page, FREE_OFFER.id).elementHandle();
  await buy(page, FREE_OFFER.id).tap();
  await expect(buy(page, FREE_OFFER.id)).toBeDisabled();
  const sold = await buy(page, FREE_OFFER.id).elementHandle();
  await page.evaluate((clock) => {
    const { model: m, hud } = window.__game;
    m.clock = clock;
    m.state.lastTick = clock;
    hud.updateLive();
  }, reset - 1000);
  await expect(panel(page).locator('.modal-header p')).toHaveText('New deals in 1s!');
  expect(await sold.evaluate((el) => el.isConnected)).toBe(true);
  await page.evaluate((clock) => {
    const { model: m, hud } = window.__game;
    m.clock = clock;
    m.state.lastTick = clock;
    hud.updateLive();
  }, reset);
  await expect(panel(page).locator('.weekly-deals-body')).toHaveAttribute(
    'data-trader-week',
    String(traderWeek(reset)),
  );
  await expect(panel(page).locator('.modal-header p')).toHaveText('New deals in 7d!');
  await expect(buy(page, FREE_OFFER.id)).toBeEnabled();
  expect(await old.evaluate((el) => el.isConnected)).toBe(false);
  expect(
    await panel(page)
      .locator('.trader-deal')
      .evaluateAll((els) => els.map((el) => el.dataset.deal)),
  ).toEqual(weeklyDeals(traderWeek(reset)).map((d) => d.id));
  await buy(page, FREE_OFFER.id).tap();
  expect(await read(page, FREE_OFFER)).toEqual({ held: 20, gems: 100000, bought: 1 });
  // A DOM button from a prior week must not purchase even when the same deal ID returns.
  await setup(page, reset - 1);
  const before = await read(page, FREE_OFFER);
  await page.evaluate((clock) => {
    const { model: m } = window.__game;
    m.clock = clock;
    m.state.lastTick = clock;
    document.querySelector('[data-action="trader-buy:free-glowy-ore"]').click();
  }, reset);
  expect(await read(page, FREE_OFFER)).toEqual(before);
  await expect(panel(page).locator('.weekly-deals-body')).toHaveAttribute(
    'data-trader-week',
    String(traderWeek(reset)),
  );
  await buy(page, FREE_OFFER.id).tap();
  expect(await read(page, FREE_OFFER)).toMatchObject({ held: before.held + 10, bought: 1 });
});

test('Weekly Deals gates, storage routes, inventory return, Epic navigation and compact footers', async ({
  page,
}) => {
  await boot(page);
  for (const th of [5, 6, 7]) {
    await page.evaluate((th) => {
      const { model: m, hud } = window.__game;
      m.townhall.level = th;
      hud.render();
    }, th);
    await expect(buy(page, FREE_OFFER.id)).toBeDisabled();
    await expect(card(page, FREE_OFFER.id)).toContainText(
      th < 6 ? 'Trader arrives at Town Hall Level 6' : 'Gem Offers unlock at Town Hall Level 8',
    );
  }
  await panel(page).locator('[data-action="progression"]').tap();
  await expect(page.locator('[data-panel="progression"]')).toBeVisible();
  await page.locator('[data-panel="progression"] [data-action="panel-back"]').tap();
  await expect(panel(page)).toBeVisible();
  await expect(panel(page).locator('[data-action="progression"]')).toBeFocused();
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.townhall.level = 8;
    m.state.buildings = m.state.buildings.filter((b) => b.kind !== 'blacksmith');
    hud.render();
  });
  await expect(buy(page, FREE_OFFER.id)).toBeEnabled();
  await expect(card(page, FREE_OFFER.id)).toContainText('before building the Blacksmith');
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.ores.glowy = m.oreCapacity.glowy;
    hud.updateLive();
  });
  const oreManage = card(page, FREE_OFFER.id).locator('[data-action^="trader-manage:"]');
  await oreManage.tap();
  await expect(page.locator('[data-panel="blacksmith"]')).toBeVisible();
  await page.locator('[data-panel="blacksmith"] [data-action="panel-back"]').tap();
  await expect(oreManage).toBeFocused();
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.townhall.level = 18;
    m.state.magicItems = {};
    hud.render();
  });
  await setup(page, weekFor('wall-rings'));
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.magicItems['wall-ring'] = 25;
    hud.updateLive();
  });
  const manage = card(page, 'wall-rings').locator('[data-action="trader-manage:wall-rings"]');
  await manage.tap();
  await expect(page.locator('[data-panel="magic-items"] [data-item="wall-ring"] h3')).toBeFocused();
  for (let i = 0; i < 5; i++)
    await page.locator('[data-panel="magic-items"] [data-action="item-sell:wall-ring"]').tap();
  await page.locator('[data-panel="magic-items"] [data-action="panel-back"]').tap();
  await expect(buy(page, 'wall-rings')).toBeEnabled();
  await expect(buy(page, 'wall-rings')).toBeFocused();
  for (const [action, destination] of [
    ['trader-equipment', 'trader-equipment'],
    ['magic-items', 'magic-items'],
  ]) {
    const link = panel(page).locator(`[data-action="${action}"]`);
    await link.tap();
    await expect(page.locator(`[data-panel="${destination}"]`)).toBeVisible();
    await page.locator(`[data-panel="${destination}"] [data-action="panel-back"]`).tap();
    await expect(link).toBeFocused();
  }
  for (const [width, height] of [
    [320, 480],
    [568, 320],
    [700, 390],
    [701, 390],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    const result = await page.evaluate(() => {
      const panel = document.querySelector('[data-panel="trader"]');
      const body = panel.querySelector('.modal-body');
      return {
        overflow: body.scrollWidth > body.clientWidth + 1,
        issues: Array.from(panel.querySelectorAll('button'))
          .map((el) => {
            el.scrollIntoView({ block: 'nearest' });
            const r = el.getBoundingClientRect(),
              p = panel.getBoundingClientRect();
            return {
              action: el.dataset.action,
              bad:
                r.width < 44 ||
                r.height < 44 ||
                r.left < p.left - 1 ||
                r.right > p.right + 1 ||
                r.top < p.top - 1 ||
                r.bottom > p.bottom + 1 ||
                (!el.disabled &&
                  !el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))),
            };
          })
          .filter((x) => x.bad),
      };
    });
    expect(result).toEqual({ overflow: false, issues: [] });
  }
  await page.getByRole('button', { name: 'Close dialog' }).tap();
  await expect(panel(page)).toHaveCount(0);
});
