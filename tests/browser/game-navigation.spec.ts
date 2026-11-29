import { expect, test, type Page } from '@playwright/test';

test.use({ hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

async function boot(page: Page) {
  await page.goto('/?lazyart');
  await page.waitForFunction(() => window.__game?.scene.artSettled);
  await page.locator('[data-action="skip-tutorial"]').tap();
  await expect(page.locator('#loading')).toBeHidden();
}

const scrollPosition = (page: Page) => page.locator('.modal-body').evaluate((el) => el.scrollTop);

async function checkBack(page: Page, name: string) {
  const back = page.getByRole('button', { name, exact: true });
  const close = page.getByRole('button', { name: 'Close dialog', exact: true });
  await expect(back).toBeInViewport({ ratio: 1 });
  await expect(close).toBeInViewport({ ratio: 1 });
  expect((await back.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await expect
    .poll(() => page.locator('.modal-header').evaluate((el) => el.scrollWidth - el.clientWidth))
    .toBeLessThanOrEqual(1);
  await back.tap();
}

test('linked Hero Equipment opens the selected item and Back restores the Hero Hall', async ({
  page,
}) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await boot(page);
  await page.evaluate(async () => {
    const { makeBuilding } = await import('/src/game/model.ts');
    const { model: m } = window.__game;
    m.townhall!.level = 8;
    m.state.buildings.push(
      makeBuilding(m.state.nextId++, 'herohall', 4, 4, 2),
      makeBuilding(m.state.nextId++, 'blacksmith', 8, 4),
    );
    m.state.king = { level: 20 };
    m.changed();
  });
  await page.locator('.train-add').tap();
  await page.getByRole('button', { name: 'Heroes', exact: true }).tap();
  const equipped = page.locator('[data-hero="king"] [data-action="native-slot:barbarian-puppet"]');
  await equipped.scrollIntoViewIfNeeded();
  const before = await scrollPosition(page);
  expect(before).toBeGreaterThan(0);
  await equipped.tap();
  await expect(page.locator('.equipment-detail h2')).toHaveText('Barbarian Puppet');
  await expect(page.locator('.equipment-detail h2')).toBeInViewport();
  await checkBack(page, 'Back to Hero Hall');
  await expect(page.locator('#modal-title')).toHaveText('Hero Hall');
  await expect(equipped).toBeFocused();
  expect(await scrollPosition(page)).toBeCloseTo(before, 0);
  await page.getByRole('button', { name: 'Close dialog' }).tap();
  await expect(page.locator('[data-drawer="army"]')).toBeVisible();
});

test('locked spell research explains progression and Back walks the original route', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await boot(page);
  await page.locator('.train-add').tap();
  await page.locator('#army-search').fill('Rage');
  const about = page.getByRole('button', { name: 'About Rage Spell', exact: true });
  await about.scrollIntoViewIfNeeded();
  await about.tap();
  const research = page.locator('[data-action="research-view:rage"]');
  await research.scrollIntoViewIfNeeded();
  const before = await scrollPosition(page);
  await research.tap();
  await expect(page.locator('#modal-title')).toHaveText('Laboratory');
  const progress = page.getByRole('button', { name: 'View Town Hall progression' });
  await expect(progress).toBeVisible();
  await progress.tap();
  await expect(page.locator('#modal-title')).toHaveText('Town Hall progression');
  expect(await scrollPosition(page)).toBe(0);
  await checkBack(page, 'Back to Laboratory');
  await expect(progress).toBeFocused();
  await checkBack(page, 'Back to Rage Spell');
  await expect(research).toBeFocused();
  expect(await scrollPosition(page)).toBeCloseTo(before, 0);
  await page.getByRole('button', { name: 'Close dialog' }).tap();
  await expect(about).toBeFocused();
  await expect(page.locator('#army-search')).toHaveValue('Rage');
});

test('related market pages restore the original view without looping or losing scroll', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await boot(page);
  await page.evaluate(() => window.__game.hud.show('magic-items'));
  await page.locator('.modal-body').evaluate((el) => (el.scrollTop = el.scrollHeight));
  const before = await scrollPosition(page);
  const deals = page.getByRole('button', { name: 'Weekly Deals', exact: true });
  await deals.tap();
  await expect(page.locator('#modal-title')).toHaveText('Weekly Deals');
  expect(await scrollPosition(page)).toBe(0);
  const epic = page.getByRole('button', { name: 'Epic Equipment', exact: true });
  await epic.tap();
  await expect(page.locator('#modal-title')).toHaveText('Epic Equipment');
  // The reciprocal footer link uses the same saved view as the Back arrow.
  await page.getByRole('button', { name: 'Weekly Deals', exact: true }).tap();
  await expect(epic).toBeFocused();
  await checkBack(page, 'Back to Magic items');
  await expect(deals).toBeFocused();
  expect(await scrollPosition(page)).toBeCloseTo(before, 0);
  await expect(page.locator('[data-action="panel-back"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Close dialog' }).tap();
  await expect(page.locator('.modal')).toHaveCount(0);
});

test('starter army tray takes its content width and attack label describes its destination', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await boot(page);
  const trailing = await page.locator('.bottom-center .army-tray').evaluate((tray) => {
    const button = tray.querySelector('.train-add')!.getBoundingClientRect();
    return tray.getBoundingClientRect().right - button.right;
  });
  expect(trailing).toBeLessThan(12);
  await page.getByRole('button', { name: 'Attack! BATTLE MODES', exact: true }).tap();
  await expect(page.getByRole('dialog', { name: 'Campaign', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /Ladder match/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Practice your defense' })).toBeVisible();
});

test('a paid defense merge returns to the new building instead of reopening consumed inputs', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await boot(page);
  await page.evaluate(async () => {
    const { makeBuilding } = await import('/src/game/model.ts');
    const { BUILDING_LEVELS } = await import('/src/game/progression.ts');
    const { mergeQuote } = await import('/src/game/native-merges.ts');
    const { model: m, hud } = window.__game;
    m.state.obstacles = [];
    m.state.buildings = [
      makeBuilding(1, 'townhall', 20, 20, 16),
      makeBuilding(2, 'builder', 2, 2),
      makeBuilding(10, 'cannon', 30, 30, 21),
      makeBuilding(11, 'cannon', 34, 30, 21),
    ];
    m.state.nextId = 100;
    for (let i = 0; i < m.maxCount('goldstorage'); i++)
      m.state.buildings.push(
        makeBuilding(
          m.state.nextId++,
          'goldstorage',
          4 + i * 4,
          12,
          BUILDING_LEVELS.goldstorage[15],
        ),
      );
    const quote = mergeQuote('ricochetcannon');
    if (m.resourceCap('gold') < quote.cost) throw new Error('The fixture needs enough storage');
    m.state.gold = quote.cost - 1000;
    m.state.gems = 100;
    m.selected = 10;
    m.changed();
    hud.action('merge:ricochetcannon.10');
  });
  await expect(page.locator('#modal-title')).toHaveText('Review defense merge');
  await page.getByRole('button', { name: 'Review missing resources' }).tap();
  await expect(page.locator('.shortfall-body')).toContainText('Buy the missing 1,000 Gold?');
  await page.locator('[data-action="shortfall-buy"]').tap();
  await expect(page.locator('.modal')).toHaveCount(0);
  expect(
    await page.evaluate(() => {
      const m = window.__game.model;
      const building = m.state.buildings.find((b) => b.id === m.selected);
      return {
        kind: building?.kind,
        constructing: building?.constructing,
        inputs: m.state.buildings.filter((b) => b.id === 10 || b.id === 11).length,
        gold: m.state.gold,
      };
    }),
  ).toEqual({ kind: 'ricochetcannon', constructing: true, inputs: 0, gold: 0 });
});
