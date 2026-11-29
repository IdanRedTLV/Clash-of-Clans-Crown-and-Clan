import { expect, test, type Page } from '@playwright/test';
import {
  HERO_KINDS,
  HERO_SOURCE,
  heroItems,
  itemRarity,
  itemName,
  itemMaxLevel,
  type HeroKind,
} from '../../src/game/native-hero-data';
const epics = (hero: HeroKind) => heroItems(hero).filter((slug) => itemRarity(slug) === 'EPIC');
test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  reducedMotion: 'reduce',
});
const panel = (page: Page) => page.locator('[data-panel="trader-equipment"]');
const card = (page: Page, slug: string) => panel(page).locator(`[data-epic="${slug}"]`);
const buy = (page: Page, slug: string) =>
  card(page, slug).locator(`[data-action="epic-buy:${slug}"]`);
const tab = (page: Page, hero: HeroKind) =>
  panel(page).locator(`[data-action="trader-equipment-hero:${hero}"]`);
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
    const { HERO_KINDS, heroDefaultItems } = await import('/src/game/native-hero-data.ts');
    const { traderWeek } = await import('/src/game/trader.ts');
    scene.paused = true;
    game.loop.sleep();
    m.state.obstacles = [];
    m.state.decorations = [];
    m.state.buildings = [
      makeBuilding(1001, 'townhall', 20, 20, 18),
      makeBuilding(1002, 'builder', 3, 3),
      makeBuilding(1003, 'herohall', 28, 20, m.maxLevel('herohall')),
      makeBuilding(1004, 'blacksmith', 28, 26, m.maxLevel('blacksmith')),
    ];
    m.state.nextId = 1100;
    m.state.king = undefined;
    m.state.heroes = {};
    m.state.heroLineup = HERO_KINDS.slice(0, 4);
    m.state.gear = { levels: {}, loadouts: {} };
    delete m.state.equipment;
    for (const hero of HERO_KINDS) {
      if (hero === 'king') m.state.king = { level: 20 };
      else m.state.heroes[hero] = { level: 20 };
      const pair = heroDefaultItems(hero);
      m.state.gear.loadouts[hero] = pair;
      for (const slug of pair) m.state.gear.levels[slug] = 1;
    }
    m.state.gems = 50000;
    m.state.ores = { shiny: 1000, glowy: 500, starry: 50 };
    m.state.trader = { week: traderWeek(m.clock), bought: { 'free-glowy-ore': 1 } };
    m.selected = 1001;
    hud.inspectedSmithHero = 'king';
    hud.show('trader-equipment');
    hud.render();
    hud.toast('');
  });
}
const balances = (page: Page) =>
  page.evaluate(() => {
    const m = window.__game.model;
    return {
      gems: m.state.gems,
      loadouts: structuredClone(m.gear.loadouts),
      ores: structuredClone(m.ores),
      weekly: structuredClone(m.state.trader),
    };
  });
async function openDetail(page: Page, slug: string) {
  await card(page, slug).locator(`[data-action="native-item:${slug}"]`).tap();
  const detail = page.locator('[data-panel="blacksmith"] [data-equipment-slug]');
  await expect(detail).toHaveAttribute('data-equipment-slug', slug);
  await expect(detail.locator('h2')).toHaveText(itemName(slug));
  await expect(detail.locator('h2')).toBeFocused();
  return detail;
}
async function backDetail(page: Page, slug: string, hero: HeroKind) {
  await page.locator('[data-panel="blacksmith"] [data-action="panel-back"]').tap();
  await expect(panel(page)).toBeVisible();
  await expect(tab(page, hero)).toHaveAttribute('aria-selected', 'true');
  await expect(card(page, slug).locator(`[data-action="native-item:${slug}"]`)).toBeFocused();
}

test('all six Epic hero tabs, every 18 purchases and both Details states', async ({ page }) => {
  test.setTimeout(180000);
  await boot(page);
  await expect(panel(page).locator('[data-epic-total]')).toHaveText('0 / 18');
  let owned = 0;
  for (const hero of HERO_KINDS) {
    await tab(page, hero).tap();
    await expect(tab(page, hero)).toHaveAttribute('aria-selected', 'true');
    await expect(tab(page, hero)).toBeFocused();
    await expect(panel(page).locator('.epic-shop-roster-title h2')).toHaveText(HERO_SOURCE[hero]);
    const slugs = epics(hero);
    expect(
      await panel(page)
        .locator('.trader-epic')
        .evaluateAll((els) => els.map((el) => el.dataset.epic)),
    ).toEqual(slugs);
    for (const [index, slug] of slugs.entries()) {
      const item = card(page, slug);
      const action = buy(page, slug);
      await expect(item).toHaveAttribute('data-epic-state', 'ready');
      await expect(item).toContainText('Level 1 preview');
      await expect(item.locator('.epic-shop-attributes dd').first()).toBeVisible();
      await expect(action).toContainText('1,500');
      const unowned = await openDetail(page, slug);
      await expect(unowned.locator(`[data-action="epic-buy:${slug}"]`)).toBeEnabled();
      await backDetail(page, slug, hero);
      const before = await balances(page);
      await action.tap();
      const after = await balances(page);
      expect(after).toEqual({ ...before, gems: before.gems - 1500 });
      expect(await page.evaluate((slug) => window.__game.model.gear.levels[slug], slug)).toBe(1);
      await expect(item).toHaveClass(/epic-shop-card/);
      await expect(item).toHaveAttribute('data-epic-state', 'owned');
      await expect(action).toBeDisabled();
      await expect(action).toHaveText('Owned');
      await expect(item.locator('h3')).toBeFocused();
      await expect(item).toContainText('Not equipped');
      await expect(tab(page, hero).locator('[data-epic-tab-count]')).toHaveText(
        `${index + 1}/${slugs.length} owned`,
      );
      await expect(panel(page).locator('[data-epic-total]')).toHaveText(`${++owned} / 18`);
      const detail = await openDetail(page, slug);
      await expect(detail.locator(`[data-action="epic-buy:${slug}"]`)).toHaveCount(0);
      await detail.locator(`[data-action="native-equip:${slug},0"]`).tap();
      await backDetail(page, slug, hero);
      await expect(item).toContainText('Equipped in slot 1');
    }
  }
  await expect(panel(page).locator('[data-epic-total]')).toHaveText('18 / 18');
  expect((await balances(page)).gems).toBe(50000 - 18 * 1500);
});

test('Epic forge gates, live exact gem quote, purchase through Details and legacy cap', async ({
  page,
}) => {
  await boot(page);
  const slug = epics('king')[0];
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.buildings = m.state.buildings.filter((b) => b.kind !== 'blacksmith');
    hud.render();
  });
  await expect(buy(page, slug)).toBeDisabled();
  await expect(card(page, slug)).toContainText('Build a Blacksmith');
  await panel(page).locator('[data-action="blacksmith"]').tap();
  await expect(page.locator('[data-panel="blacksmith"]')).toBeVisible();
  await page.locator('[data-panel="blacksmith"] [data-action="panel-back"]').tap();
  await expect(panel(page).locator('[data-action="blacksmith"]')).toBeFocused();
  await page.evaluate(async () => {
    const { model: m, hud } = window.__game;
    const { makeBuilding } = await import('/src/game/model.ts');
    const b = makeBuilding(1004, 'blacksmith', 28, 26, 1);
    b.constructing = true;
    b.upgradeStart = m.clock;
    b.upgradeEnd = m.clock + 600000;
    m.state.buildings.push(b);
    hud.render();
  });
  await expect(card(page, slug)).toHaveAttribute('data-epic-state', 'constructing');
  await expect(buy(page, slug)).toBeDisabled();
  await panel(page).locator('[data-action="select-building:1004"]').tap();
  expect(await page.evaluate(() => window.__game.model.selected)).toBe(1004);
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    const b = m.state.buildings.find((b) => b.id === 1004);
    b.constructing = false;
    b.upgradeEnd = undefined;
    m.state.gems = 1499;
    hud.show('trader-equipment');
    hud.render();
  });
  const action = buy(page, slug);
  await expect(action).toBeDisabled();
  await expect(card(page, slug)).toContainText('Need 1 more');
  const handle = await action.elementHandle();
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.gems = 1500;
    hud.updateLive();
  });
  await expect(action).toBeEnabled();
  expect(await handle.evaluate((el) => el.isConnected)).toBe(true);
  await expect(card(page, slug)).toContainText('After purchase: 0 gems');
  const detail = await openDetail(page, slug);
  await detail.locator(`[data-action="epic-buy:${slug}"]`).tap();
  await backDetail(page, slug, 'king');
  await expect(buy(page, slug)).toBeDisabled();
  await expect(card(page, slug)).toContainText('Level 1');
  expect((await balances(page)).gems).toBe(0);
  await page.evaluate(
    ({ slug, max }) => {
      const { model: m, hud } = window.__game;
      m.state.gear.levels[slug] = max;
      const pair = m.state.gear.loadouts.king;
      m.state.gear.loadouts.king = [pair[0], slug];
      hud.render();
    },
    { slug, max: itemMaxLevel(slug) },
  );
  await expect(card(page, slug)).toContainText('Equipped in slot 2');
  await expect(card(page, slug)).toContainText('above this cap');
  await expect(card(page, slug)).toContainText('Maximum level reached');
  await expect(buy(page, slug)).toBeDisabled();
});

test('Epic stale hero selection, empty/locked routes, keyboard tabs and compact controls', async ({
  page,
}) => {
  await boot(page);
  await tab(page, 'king').tap();
  await tab(page, 'king').press('End');
  await expect(tab(page, 'duke')).toBeFocused();
  await expect(tab(page, 'duke')).toHaveAttribute('aria-selected', 'true');
  await tab(page, 'duke').press('Home');
  await expect(tab(page, 'king')).toBeFocused();
  await tab(page, 'king').press('ArrowRight');
  await expect(tab(page, 'queen')).toBeFocused();
  await tab(page, 'queen').press('ArrowLeft');
  await expect(tab(page, 'king')).toBeFocused();
  const slug = epics('king')[0],
    before = (await balances(page)).gems;
  await page.evaluate((slug) => {
    const { model: m } = window.__game;
    m.state.king = undefined;
    document.querySelector(`[data-action="epic-buy:${slug}"]`).click();
  }, slug);
  expect((await balances(page)).gems).toBe(before);
  expect(
    await page.evaluate((slug) => window.__game.model.gear.levels[slug], slug),
  ).toBeUndefined();
  await expect(tab(page, 'queen')).toHaveAttribute('aria-selected', 'true');
  for (const [width, height] of [
    [320, 480],
    [568, 320],
    [700, 390],
    [701, 390],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    const result = await page.evaluate(() => {
      const panel = document.querySelector('[data-panel="trader-equipment"]');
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
  await panel(page).locator('[data-action="trader"]').tap();
  await expect(page.locator('[data-panel="trader"]')).toBeVisible();
  await page.locator('[data-panel="trader"] [data-action="panel-back"]').tap();
  await expect(panel(page).locator('[data-action="trader"]')).toBeFocused();
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.king = undefined;
    m.state.heroes = {};
    m.state.heroLineup = [];
    m.state.buildings = m.state.buildings.filter(
      (b) => b.kind !== 'herohall' && b.kind !== 'blacksmith',
    );
    m.townhall.level = 7;
    hud.render();
  });
  await expect(panel(page).locator('.trader-epic')).toHaveCount(0);
  await expect(panel(page)).toContainText('Recruit a hero');
  await panel(page).locator('[data-action="progression"]').tap();
  await expect(page.locator('[data-panel="progression"]')).toBeVisible();
  await page.locator('[data-panel="progression"] [data-action="panel-back"]').tap();
  await panel(page).locator('[data-action="heroes"]').tap();
  await expect(page.locator('[data-panel="heroes"]')).toBeVisible();
  await page.locator('[data-panel="heroes"] [data-action="panel-back"]').tap();
  await expect(panel(page).locator('[data-action="heroes"]')).toBeFocused();
  await page.getByRole('button', { name: 'Close dialog' }).tap();
  await expect(panel(page)).toHaveCount(0);
});
