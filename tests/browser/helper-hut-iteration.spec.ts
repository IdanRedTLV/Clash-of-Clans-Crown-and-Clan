import { expect, test, type Page } from '@playwright/test';
import {
  HELPER_KINDS,
  helperLevels,
  type HelperKind,
  type ConvertResource,
} from '../../src/game/helpers';

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  reducedMotion: 'reduce',
});
const action = (page: Page, name: string) =>
  page.locator(`[data-panel="helpers"] [data-action="${name}"]`);
const card = (page: Page, kind: HelperKind) => page.locator(`[data-helper="${kind}"]`);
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
    m.state.buildings = [
      makeBuilding(1001, 'townhall', 20, 20, 18),
      makeBuilding(1002, 'builder', 3, 3),
      makeBuilding(1003, 'builder', 6, 3),
      makeBuilding(1004, 'helperhut', 28, 20),
    ];
    let id = 1030;
    for (const k of ['goldstorage', 'elixirstorage', 'darkstorage'])
      for (let i = 0; i < m.maxCount(k); i++)
        m.state.buildings.push(makeBuilding(id++, k, 4 + i * 4, 28, m.maxLevel(k)));
    m.state.helpers = {};
    m.state.boosts = {};
    m.state.gems = 100000;
    m.state.gold = m.state.elixir = 1500000;
    m.state.dark = 10000;
    m.selected = 1004;
    hud.show('helpers');
    hud.render();
  });
}

test('every helper purchase and cap uses the actual model price and returns focus', async ({
  page,
}) => {
  test.setTimeout(120000);
  await boot(page);
  for (const kind of HELPER_KINDS) {
    await action(page, `helper-jump:${kind}`).tap();
    await expect(card(page, kind).locator('h3')).toBeFocused();
    for (const row of helperLevels(kind)) {
      const buy = action(page, `helper-buy:${kind}`);
      await expect(card(page, kind)).toContainText(`Town Hall ${row.townHall} required`);
      await expect(buy).toContainText(row.cost ? row.cost.toLocaleString('en-US') : 'Free');
      const before = await page.evaluate(() => window.__game.model.state.gems);
      await buy.tap();
      await expect(card(page, kind)).toContainText(
        `Level ${row.level} / ${helperLevels(kind).length}`,
      );
      expect(await page.evaluate(() => window.__game.model.state.gems)).toBe(before - row.cost);
    }
    await expect(action(page, `helper-buy:${kind}`)).toHaveCount(0);
    await expect(card(page, kind)).toContainText('Maximum level');
    await expect(card(page, kind).locator('h3')).toBeFocused();
  }
  await expect(page.locator('.helper-toolbar')).toContainText('3 / 3 hired');
  await page.getByRole('button', { name: 'Close dialog' }).tap();
  await expect(page.locator('[data-panel="helpers"]')).toHaveCount(0);
});

test('assignment targets, repeat and stop, live savings, working/resting and gem blockers', async ({
  page,
}) => {
  test.setTimeout(120000);
  await boot(page);
  const ids = await page.evaluate(async () => {
    const { model: m, hud } = window.__game;
    const { makeBuilding } = await import('/src/game/model.ts');
    m.state.helpers = { builder: { level: 4 }, lab: { level: 4 } };
    for (const [id, k, x, level, improving] of [
      [1101, 'cannon', 3, 12, undefined],
      [1102, 'cannon', 8, 12, undefined],
      [1103, 'goldmine', 12, 1, undefined],
      [1104, 'craftingstation', 16, 1, 'module'],
      [1105, 'cannon', 20, 12, 'gearup'],
      [1106, 'cannon', 24, 12, 'supercharge'],
      [1107, 'townhall', 28, 17, 'weapon'],
      [1108, 'townhall', 32, 18, 'guardian'],
    ]) {
      const b = makeBuilding(id, k, x, 8, level);
      b.upgradeStart = m.clock;
      b.upgradeEnd = m.clock + 3600000;
      b.improving = improving;
      if (id === 1103) b.constructing = true;
      if (id === 1104) {
        b.moduleUpgrade = { kind: 'candle', module: 1 };
        b.craftedModules = { candle: [1, 5, 1] };
      }
      m.state.buildings.push(b);
    }
    m.state.king = { level: 20, upgradeStart: m.clock, upgradeEnd: m.clock + 3600000 };
    m.state.research = { kind: 'archer', end: m.clock + 600000 };
    hud.render();
    return m
      .helperJobs('builder')
      .map((j) => ('building' in j.target ? `b.${j.target.building}` : `h.${j.target.hero}`));
  });
  const builder = card(page, 'builder');
  await expect(builder.locator('.helper-jobs li')).toHaveCount(ids.length);
  await expect(builder.locator('.helper-jobs')).toContainText('Tile 3, 8');
  await expect(builder.locator('.helper-jobs')).toContainText('Tile 8, 8');
  await expect(builder.locator('.helper-jobs')).toContainText('Construction');
  await expect(builder.locator('.helper-jobs')).toContainText('Gear-up');
  await expect(builder.locator('.helper-jobs')).toContainText('Supercharge');
  await expect(builder.locator('.helper-jobs')).toContainText('Weapon');
  for (const id of ids) {
    await page.evaluate(() => {
      const { model: m, hud } = window.__game;
      m.state.helpers.builder = { level: 4 };
      hud.render();
    });
    await action(page, 'helper-repeat:builder').tap();
    await expect(action(page, 'helper-repeat:builder')).toHaveAttribute('aria-pressed', 'true');
    await action(page, `helper-assign:builder.${id}`).tap();
    const assigned = await page.evaluate(() => window.__game.model.helper('builder').job);
    expect(assigned.repeat).toBe(true);
    if (id.startsWith('b.')) expect(assigned.target.building).toBe(Number(id.slice(2)));
    else expect(assigned.target.hero).toBe(id.slice(2));
    await expect(builder).toHaveClass(/working/);
    await expect(action(page, 'helper-buy:builder')).toBeDisabled();
    await action(page, 'helper-stop:builder').tap();
    expect(
      await page.evaluate(() => window.__game.model.helper('builder').job.repeat),
    ).toBeUndefined();
    await expect(builder).toHaveClass(/working/);
    await expect(builder.locator('h3')).toBeFocused();
  }
  const lab = card(page, 'lab');
  await expect(lab.locator('[data-helper-saving]')).toHaveText('8m');
  const before = await lab.locator('[data-helper-saving]').elementHandle();
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.research.end = m.clock + 300000;
    hud.updateLive();
  });
  await expect(lab.locator('[data-helper-saving]')).toHaveText('4m');
  expect(await before.evaluate((el) => el.isConnected)).toBe(true);
  await action(page, 'helper-assign:lab.r.archer').tap();
  await expect(lab).toHaveClass(/working/);
  await expect(lab.locator('[data-helper-timer]')).toHaveText('1m');
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.helpers.lab = { level: 4, readyAt: m.clock + 3600000, saved: 300 };
    m.state.research = { kind: 'lightning', end: m.clock + 600000 };
    hud.render();
  });
  await expect(lab).toHaveClass(/resting/);
  await expect(lab).toContainText('Available in');
  await expect(action(page, 'helper-buy:lab')).toBeEnabled();
  await page.evaluate(async () => {
    const { model: m, hud } = window.__game;
    const { startHelperJob } = await import('/src/game/helpers.ts');
    const helper = m.state.helpers.lab;
    startHelperJob('lab', helper, m.helperJobs('lab')[0].target, m.clock - 7200000, true);
    helper.job.applied = helper.job.start + 3600000;
    hud.render();
  });
  await expect(lab).toContainText('Returns to');
  await action(page, 'helper-stop:lab').tap();
  await expect(lab).toHaveClass(/resting/);
  expect(await page.evaluate(() => window.__game.model.helper('lab').job?.repeat)).toBeUndefined();
  await expect(lab).not.toContainText('Returns to');
  await expect(lab).toContainText('Resting after its last assignment');
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.helpers.lab = { level: 4 };
    m.state.gems = 0;
    hud.render();
  });
  await expect(action(page, 'helper-buy:lab')).toBeDisabled();
  await expect(lab).toContainText('Need 750 more gems');
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.gems = 750;
    hud.updateLive();
  });
  await expect(action(page, 'helper-buy:lab')).toBeEnabled();
  await expect(lab).toContainText('After purchase: 0 gems remaining.');
  await action(page, 'helper-assign:lab.r.lightning').tap();
  expect(await page.evaluate(() => window.__game.model.helper('lab').job.target.research)).toBe(
    'lightning',
  );
});

test('all six Alchemist paths, zero and live balance, overflow receipts and actual conversion', async ({
  page,
}) => {
  test.setTimeout(120000);
  await boot(page);
  await action(page, 'helper-buy:alchemist').tap();
  const alch = card(page, 'alchemist');
  const slider = alch.locator('#alchemy-amount');
  const resources: ConvertResource[] = ['gold', 'elixir', 'dark'];
  for (const from of resources)
    for (const to of resources.filter((r) => r !== from)) {
      await page.evaluate(() => {
        const { model: m, hud } = window.__game;
        m.state.helpers.alchemist = { level: 7 };
        m.state.gold = m.state.elixir = 1500000;
        m.state.dark = 10000;
        hud.alchemyAmount = null;
        hud.render();
      });
      await action(page, `alchemy-from:${from}`).tap();
      await expect(action(page, `alchemy-to:${from}`)).toBeDisabled();
      await action(page, `alchemy-to:${to}`).tap();
      await expect(action(page, `alchemy-from:${from}`)).toHaveAttribute('aria-pressed', 'true');
      await expect(action(page, `alchemy-to:${to}`)).toHaveAttribute('aria-pressed', 'true');
      await slider.fill('0');
      await expect(action(page, 'alchemy-convert')).toBeDisabled();
      await expect(alch.locator('[data-alchemy-zero]')).toBeVisible();
      await slider.fill(from === 'dark' ? '5000' : '500000');
      await expect(action(page, 'alchemy-convert')).toBeEnabled();
      const handle = await slider.elementHandle();
      const quote = await page.evaluate(
        async ({ from, to }) => {
          const { model: m, hud } = window.__game;
          const { conversionQuote } = await import('/src/ui/helper-hut.ts');
          m.state[to] = m.resourceCap(to) - 100;
          hud.updateLive();
          return conversionQuote(m, from, to, hud.alchemyAmount);
        },
        { from, to },
      );
      expect(await handle.evaluate((el) => el.isConnected)).toBe(true);
      await expect(alch.locator('[data-alchemy-out]')).toHaveText(
        quote.out.toLocaleString('en-US'),
      );
      await expect(alch.locator('[data-alchemy-kept]')).toHaveText('100');
      await expect(alch.locator('[data-alchemy-lost]')).toHaveText(
        quote.lost.toLocaleString('en-US'),
      );
      await expect(alch.locator('[data-alchemy-warn]')).toBeVisible();
      await action(page, 'alchemy-convert').tap();
      await expect(alch).toContainText('Available in');
      expect(
        await page.evaluate(
          ({ to }) => window.__game.model.state[to] === window.__game.model.resourceCap(to),
          { to },
        ),
      ).toBe(true);
    }
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.helpers.alchemist = { level: 7 };
    m.state.dark = 10000;
    hud.render();
  });
  await action(page, 'alchemy-from:dark').tap();
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.dark = 0;
    hud.updateLive();
  });
  await expect(slider).toBeDisabled();
  await expect(action(page, 'alchemy-convert')).toBeDisabled();
});

test('locked and unfinished hut routes and narrow landscape controls', async ({ page }) => {
  await boot(page);
  for (const profile of ['locked', 'missing', 'building']) {
    await page.evaluate(async (profile) => {
      const { model: m, hud } = window.__game;
      const { makeBuilding } = await import('/src/game/model.ts');
      m.state.buildings = m.state.buildings.filter((b) => b.kind !== 'helperhut');
      m.townhall.level = profile === 'locked' ? 8 : 9;
      if (profile === 'building') {
        const b = makeBuilding(1004, 'helperhut', 28, 20);
        b.constructing = true;
        b.upgradeEnd = m.clock + 600000;
        m.state.buildings.push(b);
      }
      hud.show('helpers');
      hud.render();
    }, profile);
    if (profile === 'locked') {
      await action(page, 'progression').tap();
      await expect(page.locator('[data-panel="progression"]')).toBeVisible();
    } else if (profile === 'missing') {
      await action(page, 'shop:Army').tap();
      await expect(page.locator('.shop-tabs')).toBeVisible();
    } else {
      await action(page, 'select-building:1004').tap();
      expect(await page.evaluate(() => window.__game.model.selected)).toBe(1004);
    }
  }
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.townhall.level = 18;
    m.state.buildings.find((b) => b.kind === 'helperhut').constructing = false;
    m.state.helpers = { builder: { level: 1 }, lab: { level: 1 }, alchemist: { level: 1 } };
    hud.show('helpers');
    hud.render();
  });
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    const result = await page.evaluate(() => {
      const panel = document.querySelector('[data-panel="helpers"]');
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
