import { expect, test } from '@playwright/test';
import { useDevelopedVillage } from './developed-village';

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  reducedMotion: 'reduce',
});

const firstStep = 'Getting started, step 1 of 5';

test('opening coach remains readable and its controls stay out of the wallet at compact sizes', async ({
  page,
}, info) => {
  await page.goto('/?lazyart');
  await page.waitForFunction(() => window.__game?.scene.artSettled);
  const coach = page.getByRole('region', { name: firstStep });
  const watch = coach.getByRole('button', { name: 'Watch', exact: true });
  const skip = coach.getByRole('button', { name: 'Skip', exact: true });
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [390, 844],
    [844, 390],
    [1440, 960],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(coach).toBeInViewport({ ratio: 1 });
    await expect(watch).toHaveClass(/coach-target/);
    for (const control of [watch, skip]) {
      await expect(control).toBeInViewport({ ratio: 1 });
      expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await expect(control).toBeEnabled();
    }
    const overlapped = await coach.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return [
        ...document.querySelectorAll<HTMLElement>(
          '.resource-bar, .resource-plus, .resource-topline',
        ),
      ].filter((other) => {
        const r = other.getBoundingClientRect();
        return (
          r.left < rect.right && r.right > rect.left && r.top < rect.bottom && r.bottom > rect.top
        );
      }).length;
    });
    expect(overlapped, `${width}×${height} wallet separation`).toBe(0);
    await page.screenshot({ path: info.outputPath(`opening-${width}x${height}.png`) });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('#coach-announcer')).toContainText('Step 1 of 5');
  await page.getByRole('button', { name: 'Settings', exact: true }).tap();
  await expect(page.locator('.coach-target')).toHaveCount(0);
  await expect(page.locator('#coach-ring')).toBeHidden();
  await page.getByRole('button', { name: 'Close dialog' }).tap();
  await expect(watch).toHaveClass(/coach-target/);
  await watch.tap();
  const raid = page.getByRole('region', { name: 'Goblin raid' });
  await expect(raid).toBeVisible();
  const back = raid.getByRole('button', { name: 'Back to village' });
  await expect(back).toBeFocused();
  const speed = raid.locator('[data-action="replay-speed:2"]');
  await speed.tap();
  await expect(speed).toHaveAttribute('aria-pressed', 'true');
  await back.tap();
  await expect(page.locator('.collect-btn')).toBeFocused();
  await expect(page.locator('.coach-banner')).toHaveAttribute('data-coach-step', '2');
  await expect(page.locator('#coach-announcer')).toContainText('Step 2 of 5');
});

test('coach follows the visible Shop action, placement and Army management state', async ({
  page,
}, info) => {
  await page.goto('/?lazyart');
  await page.waitForFunction(() => window.__game?.scene.artSettled);
  await page.locator('.coach-watch').tap();
  await page.getByRole('button', { name: 'Back to village' }).tap();
  await page.locator('.collect-btn').tap();
  const coach = page.locator('.coach-banner');
  await expect(coach).toContainText('Place a building');
  await page.locator('.shop-btn.coach-target').tap();
  await expect(page.locator('.drawer-sheet .shop-buy.coach-target')).toBeVisible();
  await expect(coach).toContainText('Tap an available building');
  const toastDoesNotCoverCoach = () =>
    page.evaluate(() => {
      const coach = document.querySelector('.coach-banner')!.getBoundingClientRect();
      const toast = document.querySelector('#toast.show')?.getBoundingClientRect();
      return (
        !toast ||
        toast.right <= coach.left ||
        toast.left >= coach.right ||
        toast.bottom <= coach.top ||
        toast.top >= coach.bottom
      );
    });
  await expect.poll(toastDoesNotCoverCoach).toBe(true);
  await page.screenshot({ path: info.outputPath('shop-coach.png') });
  await page.setViewportSize({ width: 568, height: 320 });
  await page.evaluate(() => window.__game.model.notify('Resources collected'));
  await expect.poll(toastDoesNotCoverCoach).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  // Scrolling a catalog is not a structural change. A ring must not remain
  // attached to the clipped purchase button when the strip moves.
  await page.locator('.shop-strip').evaluate((el) => (el.scrollLeft = el.scrollWidth));
  await expect
    .poll(() =>
      page.locator('.coach-target').evaluateAll((els) =>
        els.every((el) => {
          const b = el.getBoundingClientRect();
          const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
          return !!hit && el.contains(hit);
        }),
      ),
    )
    .toBe(true);
  await page.locator('[data-action="tab:Treasure"]').tap();
  await expect(coach).toContainText('Choose All');
  await page.locator('[data-action="tab:All"]').tap();
  await page.locator('[data-action="build:goldmine"]').tap();
  await expect(coach).toContainText('Tap a clear green tile');
  await expect(page.locator('.coach-target')).toHaveCount(0);
  await expect(page.locator('#coach-ring')).toBeHidden();
  await page.locator('#context [data-action="cancel"]').tap();
  await expect(page.locator('.shop-btn')).toHaveClass(/coach-target/);
  // A saved veteran roster with an unfinished training step exposes the old
  // offscreen Train-card bug without changing the user's actual save.
  await useDevelopedVillage(page);
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.tutorial = false;
    m.state.goblinRaidSeen = true;
    m.state.stats.collected = 1;
    m.state.stats.built = 1;
    m.state.stats.trained = 0;
    hud.render();
  });
  await expect(coach).toContainText('Prepare troops');
  const manage = page.getByRole('button', { name: /Manage Army:/ });
  await expect(manage).toHaveClass(/coach-target/);
  await expect(manage).toBeInViewport({ ratio: 1 });
  const walletClear = await coach.evaluate((el) => {
    const box = el.getBoundingClientRect();
    return [...document.querySelectorAll('.resource-bar')].every(
      (bar) => bar.getBoundingClientRect().bottom <= box.top,
    );
  });
  expect(walletClear).toBe(true);
  await page.screenshot({ path: info.outputPath('long-army-coach.png') });
  await page.evaluate(() => {
    const m = window.__game.model;
    m.state.army.swordsman += m.capacity - m.armySize;
    m.changed();
  });
  await expect(coach).toContainText('Your camps are full');
  await manage.tap();
  await expect(coach).toContainText('Remove a troop');
  await expect(page.locator('.drawer-sheet .coach-target')).toBeVisible();
  await page.locator('[data-action="remove-troop:swordsman"]').tap();
  await expect(coach).toContainText('Choose an unlocked troop');
  const ringTarget = page.locator('.drawer-sheet .coach-target');
  await expect(ringTarget).toBeVisible();
  await page.screenshot({ path: info.outputPath('army-coach.png') });
  await page.locator('[data-action="train:swordsman"]').tap();
  // The next step points to Close while the current drawer remains open.
  await expect(coach).toContainText('Close Army');
  await expect(page.locator('[data-action="close-drawer"]')).toHaveClass(/coach-target/);
  await page.locator('[data-action="close-drawer"]').tap();
  await expect(page.locator('.attack-btn')).toHaveClass(/coach-target/);
  await expect(coach).toHaveAttribute('data-coach-step', '5');
  await page.screenshot({ path: info.outputPath('attack-coach.png') });
  await coach.getByRole('button', { name: 'Skip', exact: true }).tap();
  await expect(coach).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'How to play', exact: true })).toBeFocused();
  await page.reload();
  await expect(page.locator('#loading')).toBeHidden();
  await expect(coach).toHaveCount(0);
});
