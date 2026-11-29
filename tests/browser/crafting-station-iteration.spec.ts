import { expect, test, type Page } from '@playwright/test';
import {
  CRAFTED_KINDS,
  craftedModules,
  craftedArtTier,
  moduleUpgrade,
  type CraftedKind,
} from '../../src/game/crafted-defenses';
import { resourceGems } from '../../src/game/gem-costs';

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  reducedMotion: 'reduce',
});
const action = (page: Page, name: string) =>
  page.locator(`[data-panel="crafting"] [data-action="${name}"]`);
const card = (page: Page, kind: CraftedKind) => page.locator(`[data-crafted="${kind}"]`);
const row = (page: Page, kind: CraftedKind, i: number) =>
  page.locator(`[data-crafted-module="${kind}-${i}"]`);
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
    m.state.obstacles = [];
    m.state.decorations = [];
    m.state.king = undefined;
    m.state.heroes = {};
    m.state.heroLineup = [];
    m.state.magicItems = {};
    m.state.boosts = {};
    m.state.buildings = [
      makeBuilding(1001, 'townhall', 20, 20, 18),
      makeBuilding(1002, 'builder', 3, 3),
      makeBuilding(1003, 'builder', 6, 3),
      makeBuilding(1004, 'craftingstation', 28, 20),
    ];
    let id = 1030;
    for (const k of ['goldstorage', 'elixirstorage', 'darkstorage'])
      for (let i = 0; i < m.maxCount(k); i++)
        m.state.buildings.push(makeBuilding(id++, k, 4 + i * 4, 28, m.maxLevel(k)));
    m.state.nextId = id;
    m.state.gems = 1000000;
    m.state.gold = m.resourceCap('gold');
    m.state.elixir = m.resourceCap('elixir');
    m.state.dark = m.resourceCap('dark');
    m.selected = 1004;
    hud.craftingStation = 1004;
    hud.show('crafting');
    hud.render();
  });
}
for (const kind of CRAFTED_KINDS)
  test(`every ${kind} module purchase and gem finish through all ten levels`, async ({ page }) => {
    test.setTimeout(180000);
    await boot(page);
    await action(page, `craft-jump:${kind}`).tap();
    await expect(card(page, kind).locator('h3')).toBeFocused();
    const beforePlace = await page.evaluate(() => window.__game.model.state.gems);
    await action(page, `craft-choose:${kind}`).tap();
    await expect(card(page, kind)).toHaveClass(/on/);
    await expect(card(page, kind).locator('h3')).toBeFocused();
    expect(await page.evaluate(() => window.__game.model.state.gems)).toBe(beforePlace);
    for (let i = 0; i < 3; i++)
      for (let level = 1; level < 10; level++) {
        const q = moduleUpgrade(kind, i, level)!;
        const module = row(page, kind, i);
        const upgrade = action(page, `craft-module:${kind}-${i}`);
        await page.evaluate(
          ({ resource, cost }) => {
            const { model: m, hud } = window.__game;
            m.state[resource] = cost;
            hud.updateLive();
          },
          { resource: q.resource, cost: q.cost },
        );
        await expect(module).toHaveAttribute('data-craft-state', 'ready');
        await expect(module.locator('h4')).toContainText(`Level ${level} / 10`);
        await expect(module.locator('.crafted-quote')).toContainText(
          q.cost.toLocaleString('en-US'),
        );
        await expect(module.locator('.crafted-quote')).toContainText(`Town Hall ${q.townHall}`);
        await expect(upgrade).toContainText(`Upgrade to level ${q.level}`);
        await upgrade.tap();
        await expect(module).toHaveAttribute('data-craft-state', 'running');
        await expect(module.locator('[data-crafting-timer]')).toBeVisible();
        const started = await page.evaluate(
          ({ resource }) => {
            const m = window.__game.model,
              b = m.state.buildings.find((b) => b.id === 1004);
            return {
              job: b.moduleUpgrade,
              left: b.upgradeEnd - m.clock,
              resource: m.state[resource],
              gems: m.state.gems,
              finish: m.finishCost(b),
            };
          },
          { resource: q.resource },
        );
        expect(started).toMatchObject({
          job: { kind, module: i },
          left: q.seconds * 1000,
          resource: 0,
        });
        await expect(module.locator('h4')).toBeFocused();
        const finish = action(page, `craft-finish:${kind}-${i}`);
        await expect(finish).toContainText(started.finish.toLocaleString('en-US'));
        await finish.tap();
        const done = await page.evaluate(
          ({ kind, i }) => {
            const m = window.__game.model,
              b = m.state.buildings.find((b) => b.id === 1004);
            return {
              levels: b.craftedModules[kind],
              level: b.craftedModules[kind][i],
              job: b.moduleUpgrade,
              gems: m.state.gems,
            };
          },
          { kind, i },
        );
        expect(done.level).toBe(level + 1);
        expect(done.job).toBeUndefined();
        expect(done.gems).toBe(started.gems - started.finish);
        await expect(module.locator('h4')).toContainText(`Level ${level + 1} / 10`);
        await expect(card(page, kind).locator('header img')).toHaveAttribute(
          'src',
          `/assets/crafted-native/${kind}/tier-${craftedArtTier(kind, done.levels)}.png`,
        );
        if (level === 9) {
          await expect(upgrade).toHaveCount(0);
          await expect(module).toContainText('Max level');
          await expect(module.locator('h4')).toBeFocused();
        } else await expect(upgrade).toBeFocused();
      }
    await expect(card(page, kind)).toContainText('Level 30 / 30');
    await page.getByRole('button', { name: 'Close dialog' }).tap();
    await expect(page.locator('[data-panel="crafting"]')).toHaveCount(0);
  });

test('all nine resource review buttons, exact charges, cancel, stale and blocked offers', async ({
  page,
}) => {
  test.setTimeout(180000);
  await boot(page);
  const confirmed = new Set<string>();
  for (const kind of CRAFTED_KINDS)
    for (let i = 0; i < 3; i++) {
      const q = moduleUpgrade(kind, i, 1)!;
      const module = row(page, kind, i);
      const up = action(page, `craft-module:${kind}-${i}`);
      const old = await up.elementHandle();
      await page.evaluate(
        ({ resource, cost }) => {
          const { model: m, hud } = window.__game;
          m.state[resource] = cost - 1000;
          hud.updateLive();
        },
        { resource: q.resource, cost: q.cost },
      );
      expect(await old.evaluate((el) => el.isConnected)).toBe(true);
      await expect(module).toHaveAttribute('data-craft-state', 'short');
      await expect(up).toContainText('Review gems');
      await expect(up).toHaveAttribute('aria-label', /Review gems for/);
      await expect(module).toContainText('Need 1,000 more');
      const gems = await page.evaluate(() => window.__game.model.state.gems);
      await up.tap();
      const offer = page.locator('[data-panel="shortfall"]');
      await expect(offer).toBeVisible();
      expect(await page.evaluate(() => window.__game.model.shortfallOffer)).toMatchObject({
        resource: q.resource,
        missing: 1000,
        gems: resourceGems(q.resource, 1000),
      });
      await offer.locator('.confirm-actions [data-action="close"]').tap();
      await expect(up).toBeFocused();
      expect(await page.evaluate(() => window.__game.model.state.gems)).toBe(gems);
      if (!confirmed.has(q.resource)) {
        confirmed.add(q.resource);
        await up.tap();
        await offer.locator('[data-action="shortfall-buy"]').tap();
        await expect(module).toHaveAttribute('data-craft-state', 'running');
        await expect(module.locator('h4')).toBeFocused();
        expect(await page.evaluate(() => window.__game.model.state.gems)).toBe(
          gems - resourceGems(q.resource, 1000),
        );
        expect(
          await page.evaluate((resource) => window.__game.model.state[resource], q.resource),
        ).toBe(0);
        await action(page, `craft-finish:${kind}-${i}`).tap();
      }
    }
  // A zero-gem balance may review but cannot buy.
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    const b = m.state.buildings.find((b) => b.id === 1004);
    b.craftedModules = {};
    m.state.elixir = 0;
    m.state.gems = 0;
    hud.render();
  });
  const up = action(page, 'craft-module:candle-0');
  await up.tap();
  const offer = page.locator('[data-panel="shortfall"]');
  await expect(offer.locator('[data-action="shortfall-buy"]')).toBeDisabled();
  await offer.locator('.confirm-actions [data-action="close"]').tap();
  // Recheck the station's slot before taking gems from an older offer.
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.gems = 100000;
    hud.updateLive();
  });
  await up.tap();
  await page.evaluate(() => {
    const { model: m } = window.__game;
    m.state.buildings = m.state.buildings.filter((b) => b.kind !== 'builder');
  });
  await offer.locator('[data-action="shortfall-buy"]').tap();
  await expect(row(page, 'candle', 0)).toHaveAttribute('data-craft-state', 'builders');
  expect(
    await page.evaluate(() => ({
      gems: window.__game.model.state.gems,
      elixir: window.__game.model.state.elixir,
    })),
  ).toEqual({ gems: 100000, elixir: 0 });
  await page.evaluate(async () => {
    const { model: m, hud } = window.__game;
    const { makeBuilding } = await import('/src/game/model.ts');
    m.state.buildings.push(makeBuilding(1002, 'builder', 3, 3));
    m.state.buildings = m.state.buildings.filter((b) => b.kind !== 'elixirstorage');
    m.state.buildings.find((b) => b.id === 1004).craftedModules = { candle: [9, 1, 1] };
    hud.render();
  });
  await expect(row(page, 'candle', 0)).toHaveAttribute('data-craft-state', 'storage');
  await expect(up).toBeDisabled();
  await expect(row(page, 'candle', 0)).toContainText('Upgrade storage before starting');
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.townhall.level = 11;
    hud.render();
  });
  await expect(row(page, 'candle', 0)).toHaveAttribute('data-craft-state', 'gate');
  await expect(up).toBeDisabled();
});

test('switching while an alternate module upgrades, live timer/progress and Books', async ({
  page,
}) => {
  await boot(page);
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.magicItems = { 'book-of-building': 1, 'book-of-everything': 1 };
    hud.render();
  });
  await action(page, 'craft-choose:candle').tap();
  await action(page, 'craft-module:candle-0').tap();
  await action(page, 'craft-choose:hunter').tap();
  await expect(card(page, 'hunter')).toHaveClass(/on/);
  await expect(row(page, 'candle', 0)).toHaveAttribute('data-craft-state', 'running');
  await expect(action(page, 'craft-module:hunter-1')).toBeDisabled();
  await expect(page.locator('.crafting-overview')).toContainText('You may switch');
  const timer = row(page, 'candle', 0).locator('[data-crafting-timer]');
  const old = await timer.textContent();
  const handle = await timer.elementHandle();
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.clock += 60000;
    m.state.gems = 0;
    hud.updateLive();
  });
  expect(await handle.evaluate((el) => el.isConnected)).toBe(true);
  expect(await timer.textContent()).not.toBe(old);
  expect(
    await row(page, 'candle', 0)
      .locator('progress')
      .evaluate((el) => el.value),
  ).toBeGreaterThanOrEqual(0);
  await expect(action(page, 'craft-finish:candle-0')).toBeDisabled();
  await expect(row(page, 'candle', 0)).toContainText('more gems to finish');
  await expect(action(page, 'craft-book:candle-0')).toContainText('Book of Building');
  await action(page, 'craft-book:candle-0').tap();
  await expect(card(page, 'hunter')).toHaveClass(/on/);
  await expect(row(page, 'candle', 0).locator('h4')).toContainText('Level 2 / 10');
  expect(await page.evaluate(() => window.__game.model.magicItemCount('book-of-building'))).toBe(0);
  await action(page, 'craft-module:cake-0').tap();
  await expect(action(page, 'craft-book:cake-0')).toContainText('Book of Everything');
  await action(page, 'craft-book:cake-0').tap();
  expect(await page.evaluate(() => window.__game.model.magicItemCount('book-of-everything'))).toBe(
    0,
  );
  await expect(row(page, 'cake', 0).locator('h4')).toContainText('Level 2 / 10');
  await action(page, 'craft-choose:cake').tap();
  await expect(card(page, 'cake')).toHaveClass(/on/);
  await action(page, 'craft-choose:candle').tap();
  await expect(card(page, 'candle')).toHaveClass(/on/);
  await expect(row(page, 'candle', 0).locator('h4')).toContainText('Level 2 / 10');
});

test('missing, locked, wrong station and constructing routes, plus short viewports', async ({
  page,
}) => {
  await boot(page);
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    hud.craftingStation = 9999;
    hud.render();
  });
  await action(page, 'crafting:1004').tap();
  await expect(card(page, 'candle')).toBeVisible();
  for (const profile of ['locked', 'missing', 'building']) {
    await page.evaluate(async (profile) => {
      const { model: m, hud } = window.__game;
      const { makeBuilding } = await import('/src/game/model.ts');
      m.state.buildings = m.state.buildings.filter((b) => b.kind !== 'craftingstation');
      m.townhall.level = profile === 'locked' ? 17 : 18;
      if (profile === 'building') {
        const b = makeBuilding(1004, 'craftingstation', 28, 20);
        b.constructing = true;
        b.upgradeEnd = m.clock + 600000;
        m.state.buildings.push(b);
      }
      hud.craftingStation = 1004;
      hud.show('crafting');
      hud.render();
    }, profile);
    if (profile === 'locked') {
      await action(page, 'progression').tap();
      await expect(page.locator('[data-panel="progression"]')).toBeVisible();
    } else if (profile === 'missing') {
      await action(page, 'shop').tap();
      await expect(page.locator('.shop-tabs')).toBeVisible();
    } else {
      await action(page, 'select-building:1004').tap();
      expect(await page.evaluate(() => window.__game.model.selected)).toBe(1004);
    }
  }
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    const b = m.state.buildings.find((b) => b.id === 1004);
    b.constructing = false;
    b.upgradeEnd = undefined;
    hud.show('crafting');
    hud.render();
  });
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator('#modal-title')).toHaveText('Crafting Station');
    const result = await page.evaluate(() => {
      const panel = document.querySelector('[data-panel="crafting"]');
      const body = panel.querySelector('.modal-body');
      return {
        overflow: body.scrollWidth > body.clientWidth + 1,
        issues: Array.from(panel.querySelectorAll('button,input'))
          .map((el) => {
            el.scrollIntoView({ block: 'nearest' });
            const r = el.getBoundingClientRect(),
              p = panel.getBoundingClientRect();
            return {
              action: el.dataset.action || el.id,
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
});
