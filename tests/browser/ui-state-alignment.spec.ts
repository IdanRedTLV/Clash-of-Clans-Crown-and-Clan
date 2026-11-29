import { expect, test, type Page } from '@playwright/test';
import { useDevelopedVillage } from './developed-village';

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  reducedMotion: 'reduce',
});

async function boot(page: Page) {
  await page.goto('/?lazyart');
  await page.waitForFunction(() => window.__game?.scene.artSettled);
  await page.locator('[data-action="skip-tutorial"]').tap();
  await expect(page.locator('#loading')).toBeHidden();
}

test('resource meters agree with the live wallet and Gems have no artificial maximum', async ({
  page,
}, info) => {
  await boot(page);
  const gold = page.locator('[data-storage-meter="gold"]');
  const meter = gold.getByRole('progressbar', { name: 'Gold storage' });
  const capacity = await page.evaluate(() => window.__game.model.resourceCap('gold'));
  await expect(meter).toHaveAttribute('aria-valuemax', String(capacity));
  await expect(gold.locator('.resource-topline')).toContainText('Gold');
  await expect(gold).toHaveAttribute('data-state', 'partial');
  await expect(page.locator('.resource-bar.gems .resource-fill')).toHaveCount(0);
  await expect(page.locator('.resource-bar.gems [data-resource="gems"]')).toBeVisible();

  await page.evaluate(() => {
    window.__meter = document.querySelector('[data-storage-meter="gold"] .resource-fill');
    const m = window.__game.model;
    m.state.gold = 0;
    m.changed(true);
  });
  await expect(gold).toHaveAttribute('data-state', 'empty');
  await expect(meter).toHaveAttribute('aria-valuenow', '0');
  await expect(meter).toHaveCSS('transform', 'matrix(0, 0, 0, 1, 0, 0)');
  await page.evaluate(() => {
    const m = window.__game.model;
    m.state.gold = m.resourceCap('gold');
    m.changed(true);
  });
  await expect(gold).toHaveAttribute('data-state', 'full');
  await expect(gold).toHaveClass(/full/);
  await expect(meter).toHaveAttribute('aria-valuenow', String(capacity));
  await expect(meter).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');
  await page.evaluate(() => {
    const m = window.__game.model;
    m.state.gold = m.resourceCap('gold') + 100;
    m.changed(true);
  });
  await expect(gold).toHaveAttribute('data-state', 'over-capacity');
  await expect(meter).toHaveAttribute('aria-valuenow', String(capacity));
  await expect(meter).toHaveAttribute('aria-valuetext', /over capacity/);
  await expect(gold.locator('[data-resource="gold"]')).toHaveText(
    (capacity + 100).toLocaleString('en-US'),
  );
  expect(
    await page.evaluate(
      () => window.__meter === document.querySelector('[data-storage-meter="gold"] .resource-fill'),
    ),
  ).toBe(true);
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    const overflows = await page
      .locator('.resource-topline')
      .evaluateAll((labels) =>
        labels
          .filter(
            (label) =>
              label.getBoundingClientRect().right >
              label.parentElement!.getBoundingClientRect().right + 1,
          )
          .map((label) => label.textContent),
      );
    expect(overflows).toEqual([]);
  }
  await page.screenshot({ path: info.outputPath('storage-states.png') });
});

test('Shop puts placeable buildings first and explains builder and wallet restrictions without reordering', async ({
  page,
}, info) => {
  await boot(page);
  await page.locator('.shop-btn').tap();
  const strip = page.locator('.shop-strip');
  const mine = strip
    .locator('.shop-tile')
    .filter({ has: page.locator('[data-action="build:goldmine"]') });
  const purchase = mine.locator('[data-action="build:goldmine"]');
  const order = () =>
    strip
      .locator('.shop-buy')
      .evaluateAll((buttons) => buttons.map((button) => button.getAttribute('data-action')));
  const before = await order();
  const ranks = await strip
    .locator('.shop-tile')
    .evaluateAll((tiles) =>
      tiles.map(
        (t) => ({ limit: 1, merge: 2, locked: 3 })[t.getAttribute('data-shop-state')!] ?? 0,
      ),
    );
  expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
  await expect(mine).toHaveAttribute('data-shop-state', 'ready');
  await page.evaluate(() => {
    const m = window.__game.model;
    m.state.elixir = 0;
    m.state.gems = 1000;
    m.changed();
  });
  await expect(mine).toHaveAttribute('data-shop-state', 'short');
  await expect(purchase).toBeEnabled(); // the gem-shortfall confirmation is still available
  await expect(mine).not.toHaveAttribute('data-drag');
  await expect(mine.locator('.shop-count')).toContainText('Need Elixir');
  expect(await order()).toEqual(before);
  await page.evaluate(() => {
    const m = window.__game.model;
    m.state.buildings
      .filter((b) => b.kind !== 'builder')
      .slice(0, m.builders)
      .forEach((b) => {
        b.upgradeStart = m.clock;
        b.upgradeEnd = m.clock + 120_000;
      });
    m.changed();
  });
  await expect(mine).toHaveAttribute('data-shop-state', 'busy');
  await expect(mine.locator('.shop-count')).toContainText('Busy');
  await expect(purchase).toBeDisabled();
  await expect(purchase).toHaveAttribute('aria-description', 'All builders are busy');
  await expect(mine).not.toHaveAttribute('data-drag');
  // Instant Builder's Huts are not blocked by busy workers.
  await expect(strip.locator('[data-action="build:builder"]')).toBeEnabled();
  expect(await order()).toEqual(before);
  await page.screenshot({ path: info.outputPath('shop-states.png') });
  await page.evaluate(() => {
    const m = window.__game.model;
    m.state.buildings.find((b) => b.upgradeEnd).upgradeEnd = undefined;
    m.changed();
  });
  await expect(mine).toHaveAttribute('data-shop-state', 'short');
  await expect(purchase).toBeEnabled();
  expect(await order()).toEqual(before);
});

test('Army shortcuts recover hidden categories and both meters count legacy queued housing', async ({
  page,
}, info) => {
  await boot(page);
  await useDevelopedVillage(page);
  const housing = await page.evaluate(() => {
    const m = window.__game.model;
    m.state.queue = [{ kind: 'archer', end: m.clock + 120_000 }];
    m.state.spellQueue = [{ kind: 'heal', end: m.clock + 120_000 }];
    m.changed();
    return {
      troops: m.armySize + m.queuedSize,
      capacity: m.capacity,
      spells: m.spellHousing + m.queuedSpellHousing,
      spellCapacity: m.spellCapacity,
    };
  });
  await expect(page.locator('.army-label button')).toHaveText(
    new RegExp(`${housing.troops}/${housing.capacity}`),
  );
  await page.locator('.train-add').tap();
  const spells = page.locator('[data-action="army-jump:spells"]');
  await expect(spells).toContainText(`${housing.spells}/${housing.spellCapacity}`);
  await expect(spells).toHaveAttribute('data-capacity-state', 'full');
  await page.locator('#army-search').fill('Barbarian');
  await page.locator('#army-family').selectOption('elixir');
  await expect(page.locator('[data-army-category="spells"]')).toHaveCount(0);
  await spells.tap();
  await expect(page.locator('#army-search')).toHaveValue('');
  await expect(page.locator('#army-family')).toHaveValue('spells');
  const lightning = page.locator('[data-action="brew:lightning"]');
  await expect(lightning).toBeInViewport({ ratio: 1 });
  await expect(lightning).toBeDisabled();
  await expect(lightning).toHaveText('1 more space');
  await expect(page.locator('.army-tile').filter({ has: lightning })).toHaveAttribute(
    'data-army-state',
    'capacity',
  );
  await page.locator('[data-action="remove-spell:rage"]').tap();
  await expect(lightning).toBeEnabled();
  await expect(spells).toHaveAttribute('data-capacity-state', 'partial');
  await page.locator('[data-action="army-jump:troops"]').tap();
  await expect(page.locator('#army-family')).toHaveValue('all');
  const barbarian = page
    .locator('.army-tile')
    .filter({ has: page.locator('[data-action="train:swordsman"]') });
  await expect(barbarian).toBeInViewport();
  await expect(barbarian).toHaveAttribute('data-army-state', 'prepared');
  await page.screenshot({ path: info.outputPath('army-capacity.png') });
});

test('Research identifies the active job and explains why other upgrades are disabled', async ({
  page,
}, info) => {
  await boot(page);
  await useDevelopedVillage(page);
  await page.locator('.train-add').tap();
  await page.getByRole('button', { name: 'Research', exact: true }).tap();
  const active = page.locator('[data-research-kind="swordsman"]');
  const archer = page.locator('[data-research-kind="archer"]');
  await expect(active).toHaveAttribute('data-research-state', 'ready');
  const prices = page.locator('.research-price');
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [568, 320],
  ]) {
    await page.setViewportSize({ width, height });
    const fragmented = await prices.evaluateAll((groups) =>
      groups
        .filter((group) => {
          const amount = group.lastElementChild!;
          const range = document.createRange();
          range.selectNodeContents(amount);
          const price = group.getBoundingClientRect();
          const button = group.parentElement!.getBoundingClientRect();
          return (
            range.getClientRects().length !== 1 ||
            price.left < button.left ||
            price.right > button.right + 1
          );
        })
        .map((group) => group.textContent),
    );
    expect(fragmented).toEqual([]);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await active.locator('[data-action="research-start:swordsman"]').tap();
  await expect(active).toHaveAttribute('data-research-state', 'active');
  await expect(active.locator('.role-tag')).toContainText('RESEARCHING');
  await expect(active.locator('[data-action="research-start:swordsman"]')).toHaveText(
    'In progress',
  );
  await expect(archer).toHaveAttribute('data-research-state', 'busy');
  await expect(archer.locator('[data-action="research-start:archer"]')).toHaveAttribute(
    'aria-description',
    'The Laboratory is busy',
  );
  await page.screenshot({ path: info.outputPath('research-active.png') });
  await page.locator('[data-action="research-finish"]').tap();
  await expect(active).toHaveAttribute('data-research-state', 'locked');
  await expect(active.locator('[data-action="research-start:swordsman"]')).toHaveText(
    'Requires laboratory 3',
  );
  await expect(archer).toHaveAttribute('data-research-state', 'ready');
});

test('the battle scoreboard exposes the same live destruction percentage as the visible meter', async ({
  page,
}) => {
  await boot(page);
  await page.locator('.attack-btn').tap();
  await page.locator('[data-action="attack:0"]').tap();
  const meter = page.getByRole('progressbar', { name: 'Village destruction' });
  await expect(meter).toHaveAttribute('aria-valuenow', '0');
  await page.evaluate(() => {
    const m = window.__game.model;
    window.__game.scene.paused = true;
    // Exercise the same passive HUD notification used by battle simulation.
    m.battle.destruction = 37;
    m.changed(true);
  });
  await expect(meter).toHaveAttribute('aria-valuenow', '37');
  await expect(page.locator('#destruction-value')).toHaveText('37%');
});
