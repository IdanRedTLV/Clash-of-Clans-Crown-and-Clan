import { expect, test, type Page } from '@playwright/test';
import { TREASURE_PACKS, GEM_TEXTS, type TreasurePack } from '../../src/game/gem-costs';
test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  reducedMotion: 'reduce',
});
const panel = (page: Page) => page.locator('[data-panel="treasure"]');
const buy = (page: Page) => panel(page).locator('[data-action="treasure-buy"]');
const accept = (page: Page) => panel(page).locator('[data-action="treasure-review"]');
const tile = (page: Page, r: string, s: number) => page.locator(`[data-pack="${r}-${s}"]`);
const balance = (page: Page) =>
  page.evaluate(() => {
    const { gold, elixir, dark, gems } = window.__game.model.state;
    return { gold, elixir, dark, gems };
  });
async function boot(page: Page) {
  await page.clock.setFixedTime(Date.now());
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
    m.state.buildings = [
      makeBuilding(1001, 'townhall', 20, 20, 18),
      makeBuilding(1002, 'builder', 3, 3),
    ];
    let id = 1030;
    for (const k of ['goldstorage', 'elixirstorage', 'darkstorage'])
      for (let i = 0; i < m.maxCount(k); i++)
        m.state.buildings.push(makeBuilding(id++, k, 4 + i * 4, 28, m.maxLevel(k)));
    m.state.nextId = id;
    m.state.obstacles = [];
    m.state.decorations = [];
    m.state.king = undefined;
    m.state.heroes = {};
    m.state.heroLineup = [];
    m.state.gold = m.state.elixir = m.state.dark = 0;
    m.state.gems = 100000;
    m.selected = null;
    hud.render();
    hud.toast('');
  });
  await page.locator('.shop-btn').tap();
  await page.locator('[data-action="tab:Treasure"]').tap();
  await expect(page.locator('.treasure-tile')).toHaveCount(9);
}
async function setup(page: Page, r: string, s: number, profile = 'empty') {
  return page.evaluate(
    ({ r, s, profile }) => {
      const { model: m, hud } = window.__game;
      const cap = m.resourceCap(r);
      m.state[r] =
        profile === 'half'
          ? Math.floor(cap / 2)
          : profile === 'exact-room'
            ? cap - (s === 100 ? 1 : Math.floor((cap * s) / 100))
            : profile === 'fraction'
              ? cap - 1.5
              : 0;
      m.state.gems = 100000;
      const q = m.resourcePack(r, s);
      if (profile === 'poor') m.state.gems = q.gems - 1;
      hud.render();
      return { ...q, cap, stored: m.state[r], wallet: m.state.gems };
    },
    { r, s, profile },
  );
}
async function open(page: Page, p: Pick<TreasurePack, 'resource' | 'share'>) {
  await tile(page, p.resource, p.share).locator('button').tap();
  await expect(panel(page)).toBeVisible();
  await expect(panel(page).locator('#modal-title')).toHaveText(`Buy ${GEM_TEXTS[p.resource]}?`);
}
async function cancel(page: Page) {
  await panel(page).locator('.treasure-confirm-footer [data-action="close"]').tap();
  await expect(panel(page)).toHaveCount(0);
}

test('all nine Treasure pack confirmations, cancel, exact purchases and Shop return focus', async ({
  page,
}) => {
  test.setTimeout(120000);
  await boot(page);
  for (const p of TREASURE_PACKS) {
    const q = await setup(page, p.resource, p.share);
    const before = await balance(page);
    await open(page, p);
    await expect(panel(page).locator('[data-treasure-heading]')).toHaveText(p.name);
    await expect(panel(page).locator('[data-treasure-amount]')).toHaveText(
      q.amount.toLocaleString('en-US'),
    );
    await expect(panel(page).locator('[data-treasure-capacity]')).toHaveText(
      q.cap.toLocaleString('en-US'),
    );
    await expect(panel(page).locator('[data-treasure-after]')).toHaveText(
      (q.stored + q.amount).toLocaleString('en-US'),
    );
    await expect(panel(page).locator('[data-treasure-after-gems]')).toHaveText(
      (q.wallet - q.gems).toLocaleString('en-US'),
    );
    await expect(buy(page)).toHaveAttribute(
      'aria-label',
      `Buy ${q.amount.toLocaleString('en-US')} ${GEM_TEXTS[p.resource]} for ${q.gems.toLocaleString('en-US')} gems`,
    );
    await cancel(page);
    expect(await balance(page)).toEqual(before);
    await expect(tile(page, p.resource, p.share).locator('button')).toBeFocused();
    await open(page, p);
    await buy(page).tap();
    await expect(panel(page)).toHaveCount(0);
    expect(await balance(page)).toEqual({
      ...before,
      [p.resource]: before[p.resource] + q.amount,
      gems: before.gems - q.gems,
    });
    await expect(page.locator('[data-action="tab:Treasure"]')).toHaveAttribute(
      'aria-selected',
      'true',
    );
    if (p.share === 100) {
      await expect(tile(page, p.resource, p.share).locator('button')).toBeDisabled();
      await expect(tile(page, p.resource, p.share).locator('h3')).toBeFocused();
    } else await expect(tile(page, p.resource, p.share).locator('button')).toBeFocused();
  }
});

test('Treasure live repricing up and down, explicit review and stale click refusal', async ({
  page,
}) => {
  await boot(page);
  const p = { resource: 'gold', share: 100 } as const;
  const q = await setup(page, 'gold', 100, 'half');
  await open(page, p);
  const old = await buy(page).elementHandle();
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.gold = Math.floor(m.resourceCap('gold') / 3);
    hud.updateLive();
  });
  await expect(panel(page).locator('[data-treasure-state]')).toHaveAttribute(
    'data-treasure-state',
    'changed',
  );
  await expect(buy(page)).toBeDisabled();
  await expect(accept(page)).toBeVisible();
  expect(await old.evaluate((el) => el.isConnected)).toBe(true);
  await expect(panel(page).locator('[data-treasure-change]')).toContainText(
    `Previously reviewed: ${q.amount.toLocaleString('en-US')}`,
  );
  const pending = await balance(page);
  await accept(page).tap();
  expect(await balance(page)).toEqual(pending);
  await expect(buy(page)).toBeEnabled();
  await expect(buy(page)).toBeFocused();
  // Mutate the pack after the UI review but before its old button dispatches.
  const stale = await page.evaluate(() => {
    const { model: m } = window.__game;
    m.state.gold = Math.floor((m.resourceCap('gold') * 3) / 4);
    const before = {
      gold: m.state.gold,
      elixir: m.state.elixir,
      dark: m.state.dark,
      gems: m.state.gems,
    };
    document.querySelector('[data-action="treasure-buy"]').click();
    return before;
  });
  expect(await balance(page)).toEqual(stale);
  await expect(panel(page)).toBeVisible();
  await expect(buy(page)).toBeDisabled();
  await expect(accept(page)).toBeFocused();
  await expect(panel(page).locator('[data-treasure-changed]')).toBeVisible();
  await accept(page).tap();
  const actual = await page.evaluate(() => window.__game.model.resourcePack('gold', 100));
  await buy(page).tap();
  expect(await balance(page)).toEqual({
    ...stale,
    gold: stale.gold + actual.amount,
    gems: stale.gems - actual.gems,
  });
  // Capacity drives the fixed-size pack, whereas ordinary balance changes do not reprice it.
  await setup(page, 'elixir', 10);
  await open(page, { resource: 'elixir', share: 10 });
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.elixir = 100;
    hud.updateLive();
  });
  await expect(buy(page)).toBeEnabled();
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.buildings = m.state.buildings.filter((b) => b.kind !== 'elixirstorage');
    hud.updateLive();
  });
  await expect(buy(page)).toBeDisabled();
  await expect(accept(page)).toBeVisible();
  const before = await balance(page);
  await cancel(page);
  expect(await balance(page)).toEqual(before);
});

test('Treasure wallet and storage blockers, fractional room and cancellation controls', async ({
  page,
}) => {
  await boot(page);
  const p = { resource: 'dark', share: 50 } as const;
  const q = await setup(page, 'dark', 50, 'poor');
  await open(page, p);
  await expect(buy(page)).toBeDisabled();
  await expect(panel(page)).toContainText('Not enough Gems');
  const handle = await buy(page).elementHandle();
  await page.evaluate((gems) => {
    const { model: m, hud } = window.__game;
    m.state.gems = gems;
    hud.updateLive();
  }, q.gems);
  await expect(buy(page)).toBeEnabled();
  expect(await handle.evaluate((el) => el.isConnected)).toBe(true);
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.dark = m.resourceCap('dark') - Math.floor(m.resourceCap('dark') / 2) + 1;
    hud.updateLive();
  });
  await expect(buy(page)).toBeDisabled();
  await expect(panel(page)).toContainText('Not enough storage space!');
  await expect(accept(page)).toHaveCount(0);
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.dark = m.resourceCap('dark') - Math.floor(m.resourceCap('dark') / 2);
    hud.updateLive();
  });
  await expect(buy(page)).toBeEnabled();
  await buy(page).tap();
  expect((await balance(page)).gems).toBe(0);
  await setup(page, 'elixir', 100, 'fraction');
  await open(page, { resource: 'elixir', share: 100 });
  await expect(panel(page).locator('[data-treasure-amount]')).toHaveText('1');
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.elixir = m.resourceCap('elixir') - 0.5;
    hud.updateLive();
  });
  await expect(buy(page)).toBeDisabled();
  await expect(panel(page)).toContainText('Less than one whole unit');
  const before = await balance(page);
  await page.getByRole('button', { name: 'Close dialog' }).tap();
  expect(await balance(page)).toEqual(before);
  await expect(tile(page, 'elixir', 100).locator('h3')).toBeFocused();
  await setup(page, 'gold', 10);
  await open(page, { resource: 'gold', share: 10 });
  const untouched = await balance(page);
  await page.keyboard.press('Escape');
  await expect(panel(page)).toHaveCount(0);
  expect(await balance(page)).toEqual(untouched);
  await expect(tile(page, 'gold', 10).locator('button')).toBeFocused();
});

test('Treasure quote and decision controls remain reachable in narrow landscape and empty selection', async ({
  page,
}) => {
  await boot(page);
  await setup(page, 'gold', 100, 'half');
  await open(page, { resource: 'gold', share: 100 });
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.gold = 0;
    hud.updateLive();
  });
  await expect(accept(page)).toBeVisible();
  for (const [width, height] of [
    [320, 480],
    [320, 568],
    [568, 320],
    [700, 390],
    [844, 390],
    [390, 844],
    [1440, 960],
  ]) {
    await page.setViewportSize({ width, height });
    const result = await page.evaluate(() => {
      const panel = document.querySelector('[data-panel="treasure"]');
      const body = panel.querySelector('.modal-body');
      return {
        overflow: body.scrollWidth > body.clientWidth + 1,
        issues: Array.from(panel.querySelectorAll('button'))
          .map((el) => {
            el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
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
  await cancel(page);
  await page.evaluate(() => {
    const { hud } = window.__game;
    hud.treasureConfirm = null;
    hud.show('treasure');
    hud.render();
  });
  await expect(panel(page)).toContainText('No Treasure pack selected');
  await expect(buy(page)).toHaveCount(0);
  await cancel(page);
});
