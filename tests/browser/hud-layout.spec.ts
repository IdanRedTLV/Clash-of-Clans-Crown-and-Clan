import { test, expect, type Page } from '@playwright/test';
import { useDevelopedVillage } from './developed-village';

const sizes = [
  [320, 480],
  [320, 568],
  [568, 320],
  [667, 375],
  [700, 390],
  [701, 390],
  [740, 360],
  [844, 390],
  [915, 412],
  [799, 600],
  [800, 600],
  [1024, 550],
  [1024, 600],
  [1024, 650],
  [700, 700],
  [701, 700],
  [1024, 768],
  [390, 844],
  [1440, 960],
];
const controls =
  '#hud > :is(.player-hud,.village-status,.resources,.left-tools,.right-tools,.bottom-left,.bottom-right) button,.bottom-center .army-label button';

async function boot(page: Page) {
  await page.goto('/');
  await page.waitForFunction(() => window.__game?.scene.artSettled);
  await page.locator('[data-action="skip-tutorial"]').click();
  await expect(page.locator('#loading')).toBeHidden();
}

async function obscuredControls(page: Page) {
  return page.locator(controls).evaluateAll((buttons) =>
    buttons.flatMap((el) => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height || getComputedStyle(el).visibility === 'hidden') return [];
      const misses = [
        [0.5, 0.5],
        [0.2, 0.2],
        [0.8, 0.2],
        [0.2, 0.8],
        [0.8, 0.8],
      ].filter(([x, y]) => {
        const target = document.elementFromPoint(r.x + r.width * x, r.y + r.height * y);
        return !target || !el.contains(target);
      });
      return misses.length ? [{ action: el.getAttribute('data-action'), misses }] : [];
    }),
  );
}

for (const developed of [false, true]) {
  test(`${developed ? 'developed' : 'starter'} village controls stay unobscured across compact layout boundaries`, async ({
    page,
    browserName,
  }) => {
    test.setTimeout(60000);
    await boot(page);
    if (developed) await useDevelopedVillage(page);
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await expect
        .poll(() => obscuredControls(page), { message: `${width}×${height} controls` })
        .toEqual([]);
      await expect(page.locator(controls)).not.toHaveCount(0);
      if (height <= 700) {
        const small = await page
          .locator('.right-tools button,.left-tools button')
          .evaluateAll((buttons) =>
            buttons
              .filter((el) => {
                const r = el.getBoundingClientRect();
                return r.width < 44 || r.height < 44;
              })
              .map((el) => el.getAttribute('data-action')),
          );
        expect(small, `${width}×${height} touch targets`).toEqual([]);
      }
      // Read actual behavior: the old overlap collected resources when pressed
      // at Zoom out, despite the zoom button having a visible DOM rectangle.
      await page.locator('[data-action="recenter"]').click();
      const before = await page.evaluate(() => window.__game.scene.viewZoom);
      // Query and measure together: a queued HUD redraw can replace a retained
      // element handle between Playwright's lookup and boundingBox calls.
      const point = await page.evaluate(() => {
        const r = document.querySelector('[data-action="zoom-out"]')!.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      });
      await page.mouse.click(point.x, point.y);
      await expect
        .poll(() => page.evaluate(() => window.__game.scene.viewZoom))
        .toBeLessThan(before);
      if (
        !developed &&
        ((width >= 568 && height <= 600 && width / height >= 4 / 3) ||
          (width <= 700 && height > width))
      ) {
        const trailingSpace = await page.evaluate(() => {
          const tray = document.querySelector('.bottom-center .army-tray')!.getBoundingClientRect();
          const last = document.querySelector('.train-add')!.getBoundingClientRect();
          return tray.right - last.right;
        });
        expect(trailingSpace).toBeLessThan(12);
      }
    }
    for (const [width, height] of [
      [320, 480],
      [568, 320],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height });
      await page.locator('[data-action="settings"]').click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.keyboard.press('Escape');
      await page.evaluate(() => {
        const m = window.__game.model;
        m.state.gold = 0;
        m.state.buildings.find((b) => b.kind === 'goldmine').stored = 300;
        m.changed();
      });
      const zoom = await page.evaluate(() => window.__game.scene.viewZoom);
      await page.locator('.collect-btn').click();
      await expect
        .poll(() => page.evaluate(() => window.__game.model.state.gold))
        .toBeGreaterThan(0);
      expect(await page.evaluate(() => window.__game.scene.viewZoom)).toBe(zoom);
      await page.screenshot({
        path: `output/playtest/hud-layout-${developed ? 'developed' : 'starter'}-${width}x${height}-${browserName}.png`,
      });
    }
  });
}

test.describe('dense touch controls', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
  });
  test('rotation, inset spacing, army scrolling and edit controls keep their touch actions', async ({
    page,
  }) => {
    await boot(page);
    await useDevelopedVillage(page);
    for (const [width, height] of [
      [844, 390],
      [568, 320],
      [320, 568],
    ]) {
      await page.setViewportSize({ width, height });
      if (width === 568) {
        // Reserve notch/home-indicator space without claiming physical-device emulation.
        await page.locator('#ui').evaluate((el: HTMLElement) => {
          el.style.setProperty('--hud-left', '44px');
          el.style.setProperty('--hud-right', '44px');
          el.style.setProperty('--hud-bottom', '21px');
        });
      } else await page.locator('#ui').evaluate((el) => el.removeAttribute('style'));
      await expect.poll(() => obscuredControls(page)).toEqual([]);
      await page.locator('.train-add').scrollIntoViewIfNeeded();
      await page.locator('.train-add').tap();
      await expect(page.locator('.drawer-sheet')).toBeVisible();
      const header = page.locator('.army-head');
      const headerControls = header.locator('.army-category, input, select, .close-btn');
      await expect(headerControls).toHaveCount(6);
      await expect
        .poll(() =>
          headerControls.evaluateAll((controls) =>
            controls.filter((control) => {
              const box = control.getBoundingClientRect();
              const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
              return !control.contains(hit);
            }).length,
          ),
        )
        .toBe(0);
      if (width <= 700) {
        await expect
          .poll(() =>
            header.evaluate((node) => {
              const categories = node.querySelector('.army-categories')!.getBoundingClientRect();
              const filters = node.querySelector('.army-filters')!.getBoundingClientRect();
              return filters.top - categories.bottom;
            }),
          )
          .toBeGreaterThanOrEqual(0);
      }
      await page.locator('[data-action="close-drawer"]').tap();
      await page.locator('[data-action="edit"]').tap();
      await page.locator('[data-action="recenter"]').tap();
      const zoom = await page.evaluate(() => window.__game.scene.viewZoom);
      await page.locator('[data-action="zoom-out"]').tap();
      await expect.poll(() => page.evaluate(() => window.__game.scene.viewZoom)).toBeLessThan(zoom);
      await page.locator('[data-action="edit-done"]').tap();
      await page.locator('.shop-btn').tap();
      await expect(page.locator('.drawer-sheet')).toBeVisible();
      await page.locator('[data-action="close-drawer"]').tap();
    }
  });
});

test('compact first-run coaching leaves Collect, Shop and Skip actionable', async ({ page }) => {
  await boot(page);
  for (const [width, height] of [
    [320, 480],
    [568, 320],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => {
      const m = window.__game.model;
      m.state.tutorial = false;
      m.state.goblinRaidSeen = true;
      m.state.stats.collected = 0;
      m.state.stats.built = 0;
      m.state.gold = 0;
      m.state.buildings.find((b) => b.kind === 'goldmine').stored = 300;
      m.changed();
    });
    await expect(page.locator('.coach-banner')).toContainText('Collect resources');
    await page.locator('.collect-btn.coach-target').click();
    await expect(page.locator('.coach-banner')).toContainText('Place a building');
    await page.locator('.shop-btn.coach-target').click();
    await expect(page.locator('.drawer-sheet')).toBeVisible();
    await page.locator('[data-action="close-drawer"]').click();
    await page.locator('[data-action="skip-tutorial"]').click();
    await expect(page.locator('.coach-banner')).toHaveCount(0);
  }
});

test.describe('short landscape onboarding', () => {
  test.use({ viewport: { width: 568, height: 320 }, isMobile: true, hasTouch: true });

  test('the opening coach leaves Battle Log reachable by touch', async ({ page }) => {
    await page.goto('/?lazyart');
    await expect(page.locator('#loading')).toBeHidden({ timeout: 30000 });
    const coach = page.locator('.coach-banner');
    await expect(coach).toContainText('Goblins are raiding');
    await page.getByRole('button', { name: 'Settings', exact: true }).tap();
    await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
    await page.getByRole('button', { name: 'Close dialog' }).tap();
    const log = page.getByRole('button', { name: 'Battle log', exact: true });
    const box = (await log.boundingBox())!;
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.locator('.battle-log-body')).toBeVisible();
    await page.getByRole('button', { name: 'Close dialog' }).tap();
    await coach.getByRole('button', { name: 'Watch' }).tap();
    await expect(page.getByRole('region', { name: 'Goblin raid' })).toBeVisible();
  });
});

test.describe('small portrait onboarding', () => {
  test.use({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });

  for (const enlarged of [false, true]) {
    test(`Settings and the opening coach remain tappable ${enlarged ? 'with insets and enlarged text' : 'at default size'}`, async ({
      page,
      browserName,
    }) => {
      test.skip(enlarged && browserName !== 'chromium', 'Safe-area emulation requires CDP.');
      if (enlarged) {
        const session = await page.context().newCDPSession(page);
        await session.send('Emulation.setSafeAreaInsetsOverride' as never, {
          insets: { top: 59, right: 0, bottom: 34, left: 0 },
        } as never);
      }
      await page.goto('/?lazyart');
      await expect(page.locator('#loading')).toBeHidden({ timeout: 30000 });
      if (enlarged)
        await page.addStyleTag({
          content: '.coach-banner b { font-size: 22.5px } .coach-banner small { font-size: 15px }',
        });
      const coach = page.locator('.coach-banner');
      await expect(coach).toContainText('Goblins are raiding');
      const settings = page.getByRole('button', { name: 'Settings', exact: true });
      const box = (await settings.boundingBox())!;
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
      await page.getByRole('button', { name: 'Close dialog' }).tap();
      await coach.getByRole('button', { name: 'Watch' }).tap();
      await expect(page.getByRole('region', { name: 'Goblin raid' })).toBeVisible();
      await page.getByRole('button', { name: 'Back to village' }).tap();
      await page.locator('.collect-btn').tap();
      await expect(coach).toContainText('Place a building');
      await settings.tap();
      await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
      await page.getByRole('button', { name: 'Close dialog' }).tap();
      await coach.getByRole('button', { name: 'Skip' }).tap();
      await expect(coach).toHaveCount(0);
    });
  }
});

test.describe('Campaign loot with compact battle controls', () => {
  test.use({ hasTouch: true, viewport: { width: 568, height: 320 } });

  test('short landscape actions leave loot readable and remain reachable by touch', async ({
    page,
  }) => {
    await boot(page);
    await page.evaluate(async () => {
      const { freshNativeCampaign } = await import('/src/game/native-campaign.ts');
      const { model } = window.__game;
      model.state.nativeCampaign = freshNativeCampaign();
      model.state.nativeCampaign.stars.fill(1);
      model.startCampaign(61);
    });
    await expect(page.locator('.loot-capacity-note')).toBeVisible();
    await page.waitForFunction(() => !window.__game.scene.battleArtPending());
    await page.locator('[data-action="troop:swordsman"]').tap();

    const point = await page.evaluate(() => {
      const { model, scene } = window.__game;
      for (let y = 65; y < innerHeight - 130; y += 12)
        for (let x = 35; x < innerWidth - 35; x += 15) {
          if (document.elementFromPoint(x, y) !== scene.game.canvas) continue;
          const tile = scene.gridAtScreen(x, y);
          if (!model.deployBlocked(tile.x, tile.y)) return { x, y };
        }
      throw Error('No visible legal deployment tile');
    });
    await page.touchscreen.tap(point.x, point.y);
    const surrender = page.getByRole('button', { name: 'Surrender', exact: true });
    await expect(surrender).toBeVisible();

    for (const [width, height] of [
      [568, 320],
      [667, 375],
      [390, 844],
    ]) {
      await page.setViewportSize({ width, height });
      const collisions = await page.evaluate(() => {
        const obstacles = ['.loot-bars', '.loot-capacity-note', '.army-tray'];
        return ['.end-battle', '.battle-speed'].flatMap((selector) => {
          const button = document.querySelector(selector)!;
          const rect = button.getBoundingClientRect();
          return obstacles
            .filter((obstacle) => {
              const other = document.querySelector(obstacle)!.getBoundingClientRect();
              return (
                rect.left < other.right &&
                rect.right > other.left &&
                rect.top < other.bottom &&
                rect.bottom > other.top
              );
            })
            .map((obstacle) => `${selector} overlaps ${obstacle}`);
        });
      });
      expect(collisions, `${width}×${height}`).toEqual([]);
      for (const button of [surrender, page.locator('.battle-speed')]) {
        const bounds = (await button.boundingBox())!;
        expect(bounds.height).toBeGreaterThanOrEqual(44);
        await button.tap({ trial: true });
      }
    }

    await page.setViewportSize({ width: 568, height: 320 });
    await page.locator('.battle-speed').tap();
    await expect(page.locator('.battle-speed')).toContainText('2×');
    await surrender.tap();
    await expect(page.locator('[data-action="end"]')).toBeVisible();
  });
});
