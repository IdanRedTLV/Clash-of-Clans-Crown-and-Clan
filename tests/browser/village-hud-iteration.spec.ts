import { expect, test } from '@playwright/test';
import { useDevelopedVillage } from './developed-village';

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  reducedMotion: 'reduce',
});

test('village text and management stay readable with a large wallet and a long army', async ({
  page,
}, info) => {
  await page.goto('/?lazyart');
  await page.waitForFunction(() => window.__game?.scene.artSettled);
  await page.locator('[data-action="skip-tutorial"]').tap();
  await useDevelopedVillage(page);
  await page.evaluate(() => {
    const m = window.__game.model;
    m.state.gold = 12_345_678;
    m.state.elixir = 23_456_789;
    m.state.dark = 100_000_000;
    m.state.gems = 1_234_567;
    m.changed(true);
  });
  await expect(page.locator('.player-info .eyebrow')).toHaveText('TOWN HALL 7');
  await expect(page.locator('.trophy-pill')).toHaveAccessibleName(/trophies; open Achievements/);
  await expect(page.locator('.left-tools [data-action="campaign"] .tool-label')).toHaveText('Map');
  await expect(page.locator('.status-chips [data-action="help"]')).toHaveAccessibleName(
    'How to play',
  );
  const manage = page.getByRole('button', { name: /Manage Army:/ });
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [390, 844],
    [1440, 960],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(manage).toBeInViewport({ ratio: 1 });
    await expect(manage.locator('.army-manage-label')).toBeVisible();
    const issues = await page.locator('.resource-bar').evaluateAll((bars) =>
      bars.flatMap((bar) => {
        const b = bar.getBoundingClientRect();
        const amount = bar.querySelector('.resource-amount')!;
        const label = bar.querySelector('.resource-topline')!;
        const icon = bar.querySelector(':scope > .resource-icon')!.getBoundingClientRect();
        const a = amount.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(label);
        const t = range.getBoundingClientRect();
        return a.left < b.left || a.right > icon.left + 4 || t.right > b.right + 1
          ? [bar.className]
          : [];
      }),
    );
    expect(issues, `${width}×${height} wallet text`).toEqual([]);
    await page.screenshot({ path: info.outputPath(`wallet-${width}x${height}.png`) });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await manage.tap();
  await expect(page.locator('[data-drawer="army"]')).toBeVisible();
  await page.locator('[data-action="close-drawer"]').tap();
  await page.getByRole('button', { name: 'How to play', exact: true }).tap();
  await expect(page.getByRole('dialog', { name: 'How to play' })).toBeVisible();
});

test('collection feedback follows actual storage space without replacing a live control', async ({
  page,
}, info) => {
  await page.clock.setFixedTime(new Date('2026-11-29T09:00:00Z'));
  await page.goto('/?lazyart');
  await page.waitForFunction(() => window.__game?.scene.artSettled);
  await page.locator('[data-action="skip-tutorial"]').tap();
  const collect = page.getByRole('button', { name: 'Collect all resources', exact: true });
  await page.evaluate(() => {
    const m = window.__game.model;
    for (const b of m.state.buildings) b.stored = 0;
    m.state.gold = 0;
    m.changed();
  });
  await expect(collect).toHaveAttribute('data-collect-state', 'waiting');
  await page.evaluate(() => {
    const m = window.__game.model;
    window.__collectButton = document.querySelector('.collect-btn');
    m.state.gold = m.resourceCap('gold') - 100;
    m.state.buildings.find((b) => b.kind === 'goldmine').stored = 300;
    const producer = m.state.buildings.find((b) => b.kind === 'collector');
    producer.stored = 500;
    producer.upgradeEnd = m.clock + 60_000;
    m.changed(true);
  });
  await expect(collect).toHaveAttribute('data-collect-state', 'ready');
  await expect(collect).toHaveAttribute(
    'aria-description',
    '100 Gold ready to collect; some resources cannot fit in storage',
  );
  expect(
    await page.evaluate(() => window.__collectButton === document.querySelector('.collect-btn')),
  ).toBe(true);
  await collect.tap();
  await expect(collect).toHaveAttribute('data-collect-state', 'blocked');
  await expect(collect).toHaveAttribute(
    'aria-description',
    'Resources are waiting, but storage is full or missing',
  );
  expect(
    await page.evaluate(
      () => window.__game.model.state.gold === window.__game.model.resourceCap('gold'),
    ),
  ).toBe(true);
  await page.screenshot({ path: info.outputPath('blocked-collection.png') });
  await page.evaluate(() => {
    const m = window.__game.model;
    m.state.gold = 0;
    m.changed(true);
  });
  await expect(collect).toHaveAttribute('aria-description', '200 Gold ready to collect');
  await collect.tap();
  await expect(collect).toHaveAttribute('data-collect-state', 'waiting');
  expect(await page.evaluate(() => window.__game.model.state.gold)).toBe(200);
});
