import { expect, test, type Page } from '@playwright/test';
import { MAGIC_ITEMS, MAGIC_ITEM_KINDS } from '../../src/game/magic-items';

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  reducedMotion: 'reduce',
});
const card = (page: Page, kind: string) =>
  page.locator(`[data-panel="magic-items"] [data-item="${kind}"]`);
const ctl = (page: Page, kind: string, action: string) =>
  card(page, kind).locator(`[data-action="${action}"]`);
const panel = (page: Page) => page.locator('[data-panel="magic-items"]');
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
      makeBuilding(1003, 'builder', 6, 3),
    ];
    let id = 1030;
    for (const k of [
      'laboratory',
      'herohall',
      'pethouse',
      'barracks',
      'darkbarracks',
      'spellfactory',
      'darkspellfactory',
      'workshop',
    ])
      m.state.buildings.push(makeBuilding(id++, k, 4 + (id % 6) * 4, 12, m.maxLevel(k)));
    for (const k of ['goldstorage', 'elixirstorage', 'darkstorage'])
      for (let i = 0; i < m.maxCount(k); i++)
        m.state.buildings.push(makeBuilding(id++, k, 4 + i * 4, 28, m.maxLevel(k)));
    m.state.nextId = id;
    m.state.king = { level: 20 };
    m.state.heroes = { queen: { level: 15 } };
    m.state.heroLineup = ['king', 'queen'];
    m.state.pets = { levels: { lassi: 1 }, assigned: {} };
    m.state.magicItems = {};
    m.state.boosts = {};
    m.state.superBoosts = {};
    m.state.troopLevels = {};
    m.state.spellLevels = {};
    delete m.state.research;
    m.state.gems = 0;
    m.state.gold = m.state.elixir = m.state.dark = 0;
    m.selected = 1001;
    hud.show('magic-items');
    hud.render();
    hud.toast('');
  });
}
async function jump(page: Page, kind: string) {
  await panel(page).locator('#magic-item-jump').selectOption(kind);
  await panel(page).locator('[data-action="item-jump"]').tap();
  await expect(card(page, kind).locator('h3')).toBeFocused();
}

test('every item jump and all 21 sale actions, legacy surplus and retained item', async ({
  page,
}) => {
  test.setTimeout(120000);
  await boot(page);
  await page.evaluate(async () => {
    const { model: m, hud } = window.__game;
    const { MAGIC_ITEM_KINDS } = await import('/src/game/magic-items.ts');
    m.state.magicItems = Object.fromEntries(MAGIC_ITEM_KINDS.map((k) => [k, 1]));
    m.state.magicItems['wall-ring'] = 99;
    hud.render();
  });
  await expect(panel(page).locator('.inventory-card')).toHaveCount(MAGIC_ITEM_KINDS.length);
  for (const kind of MAGIC_ITEM_KINDS) {
    await jump(page, kind);
    const d = MAGIC_ITEMS[kind];
    const sell = ctl(page, kind, `item-sell:${kind}`);
    if (!d.gemValue) {
      await expect(sell).toHaveCount(0);
      await expect(card(page, kind)).toContainText('no use or sale');
      continue;
    }
    const before = await page.evaluate(
      (kind) => ({
        count: window.__game.model.magicItemCount(kind),
        gems: window.__game.model.state.gems,
      }),
      kind,
    );
    await expect(sell).toContainText(d.gemValue.toLocaleString('en-US'));
    if (kind === 'wall-ring') await expect(card(page, kind)).toContainText('Legacy surplus');
    await sell.tap();
    expect(
      await page.evaluate(
        (kind) => ({
          count: window.__game.model.magicItemCount(kind),
          gems: window.__game.model.state.gems,
        }),
        kind,
      ),
    ).toEqual({ count: before.count - 1, gems: before.gems + d.gemValue });
    if (before.count === 1) {
      await expect(card(page, kind)).toHaveClass(/empty/);
      await expect(card(page, kind).locator('h3')).toBeFocused();
    } else await expect(sell).toBeFocused();
  }
  await expect(panel(page).locator('[data-inventory-owned]')).toHaveText('2');
  await expect(panel(page).locator('[data-inventory-held]')).toHaveText('99');
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    const result = await page.evaluate(() => {
      const panel = document.querySelector('[data-panel="magic-items"]');
      const body = panel.querySelector('.modal-body');
      return {
        overflow: body.scrollWidth > body.clientWidth + 1,
        issues: Array.from(panel.querySelectorAll('button,select'))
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
  await panel(page).locator('[data-action="trader"]').tap();
  await expect(page.locator('[data-panel="trader"]')).toBeVisible();
  await page.locator('[data-panel="trader"] [data-action="panel-back"]').tap();
  await expect(panel(page)).toBeVisible();
  await expect(panel(page).locator('[data-action="trader"]')).toBeFocused();
  await page.getByRole('button', { name: 'Close dialog' }).tap();
  await expect(panel(page)).toHaveCount(0);
});

test('all Rune previews, full and no-storage blockers, live fill and focus', async ({ page }) => {
  await boot(page);
  for (const kind of MAGIC_ITEM_KINDS.filter((k) => 'fill' in MAGIC_ITEMS[k].effect)) {
    const effect = MAGIC_ITEMS[kind].effect as { fill: string };
    const r = effect.fill;
    await page.evaluate(
      ({ kind, r }) => {
        const { model: m, hud } = window.__game;
        m.state.magicItems[kind] = 1;
        m.state[r] = m.resourceCap(r);
        hud.render();
      },
      { kind, r },
    );
    const use = ctl(page, kind, `item-rune:${kind}`);
    await expect(use).toBeDisabled();
    await expect(card(page, kind)).toContainText('Storage is already full');
    const handle = await use.elementHandle();
    const quote = await page.evaluate((r) => {
      const { model: m, hud } = window.__game;
      const cap = m.resourceCap(r);
      m.state[r] = cap - 12345;
      hud.updateLive();
      return cap;
    }, r);
    expect(await handle.evaluate((el) => el.isConnected)).toBe(true);
    await expect(use).toBeEnabled();
    await expect(card(page, kind)).toContainText('12,345');
    await use.tap();
    expect(await page.evaluate((r) => window.__game.model.state[r], r)).toBe(quote);
    await expect(card(page, kind).locator('h3')).toBeFocused();
    await expect(use).toHaveCount(0);
  }
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.townhall.level = 1;
    m.state.buildings = m.state.buildings.filter((b) => b.kind !== 'darkstorage');
    m.state.dark = 0;
    m.state.magicItems['rune-of-dark-elixir'] = 1;
    hud.render();
  });
  await expect(ctl(page, 'rune-of-dark-elixir', 'item-rune:rune-of-dark-elixir')).toBeDisabled();
  await expect(card(page, 'rune-of-dark-elixir')).toContainText('Build storage');
});

test('all six timed potions activate, extend, tick live and preserve empty active cards', async ({
  page,
}) => {
  test.setTimeout(120000);
  await boot(page);
  for (const kind of MAGIC_ITEM_KINDS.filter((k) => 'boost' in MAGIC_ITEMS[k].effect)) {
    const effect = MAGIC_ITEMS[kind].effect as { boost: string; seconds: number };
    await page.evaluate((kind) => {
      const { model: m, hud } = window.__game;
      m.state.magicItems[kind] = 2;
      hud.render();
    }, kind);
    const use = ctl(page, kind, `item-potion:${kind}`);
    await expect(use).toHaveText('Use');
    await use.tap();
    await expect(use).toHaveText('Extend');
    await expect(use).toBeFocused();
    expect(await page.evaluate((k) => window.__game.model.boostLeft(k), effect.boost)).toBe(
      effect.seconds,
    );
    await use.tap();
    await expect(use).toHaveCount(0);
    await expect(card(page, kind)).toContainText('active boost continues');
    expect(await page.evaluate((k) => window.__game.model.boostLeft(k), effect.boost)).toBe(
      effect.seconds * 2,
    );
    await expect(card(page, kind).locator('h3')).toBeFocused();
  }
  await expect(panel(page).locator('[data-inventory-active]')).toHaveText('6');
  const timer = card(page, 'builder-potion').locator('[data-item-boost-left]');
  const old = await timer.textContent();
  const handle = await timer.elementHandle();
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.clock += 60000;
    hud.updateLive();
  });
  expect(await handle.evaluate((el) => el.isConnected)).toBe(true);
  expect(await timer.textContent()).not.toBe(old);
  await page.evaluate(async () => {
    const { model: m, hud } = window.__game;
    const { TROOP_KEYS, SPELL_KEYS } = await import('/src/game/data.ts');
    m.state.boosts = {};
    for (const k of TROOP_KEYS) m.state.troopLevels[k] = m.townHallTroopLevel(k);
    for (const k of SPELL_KEYS) m.state.spellLevels[k] = m.townHallSpellLevel(k);
    m.state.king = undefined;
    m.state.heroes = {};
    m.state.heroLineup = [];
    m.state.pets = { levels: {}, assigned: {} };
    m.state.magicItems['power-potion'] = 1;
    m.state.magicItems['hero-potion'] = 1;
    hud.render();
  });
  await expect(ctl(page, 'power-potion', 'item-potion:power-potion')).toBeDisabled();
  await expect(card(page, 'power-potion')).toContainText('Town Hall maximum');
  await expect(ctl(page, 'hero-potion', 'item-potion:hero-potion')).toBeDisabled();
  await expect(card(page, 'hero-potion')).toContainText('no hero');
});

test('Book targets, specific priority, fallback, stale selection and all job types', async ({
  page,
}) => {
  test.setTimeout(120000);
  await boot(page);
  await page.evaluate(async () => {
    const { model: m, hud } = window.__game;
    const { makeBuilding } = await import('/src/game/model.ts');
    m.state.magicItems = {
      'book-of-building': 8,
      'book-of-fighting': 1,
      'book-of-spells': 1,
      'book-of-heroes': 3,
      'book-of-everything': 1,
    };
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
    m.state.king.upgradeStart = m.clock;
    m.state.king.upgradeEnd = m.clock + 3600000;
    m.state.heroes.queen.upgradeStart = m.clock;
    m.state.heroes.queen.upgradeEnd = m.clock + 3600000;
    m.state.pets.research = { kind: 'lassi', start: m.clock, end: m.clock + 3600000 };
    m.state.research = { kind: 'archer', end: m.clock + 3600000 };
    hud.render();
  });
  const buildings = card(page, 'book-of-building');
  await expect(buildings.locator('[data-item-book-key]')).toHaveCount(8);
  await expect(buildings).toContainText('Tile 3, 8');
  await expect(buildings).toContainText('Tile 8, 8');
  await expect(buildings).toContainText('Hot Candle');
  await expect(card(page, 'book-of-everything')).toContainText('specific Book available first');
  for (let id = 1101; id <= 1108; id++) {
    await ctl(page, 'book-of-building', `book-building:${id}`).tap();
    expect(
      await page.evaluate(
        (id) => window.__game.model.state.buildings.find((b) => b.id === id).upgradeEnd,
        id,
      ),
    ).toBeUndefined();
  }
  await expect(card(page, 'book-of-fighting')).toContainText('Archer');
  await ctl(page, 'book-of-fighting', 'book-research').tap();
  expect(await page.evaluate(() => window.__game.model.state.research)).toBeUndefined();
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.research = { kind: 'lightning', end: m.clock + 3600000 };
    hud.render();
  });
  await expect(card(page, 'book-of-spells')).toContainText('Lightning');
  await ctl(page, 'book-of-spells', 'book-research').tap();
  for (const target of ['book-hero:king', 'book-hero:queen', 'book-pet'])
    await ctl(page, 'book-of-heroes', target).tap();
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.research = { kind: 'archer', end: m.clock + 3600000 };
    hud.render();
  });
  await expect(card(page, 'book-of-everything')).toContainText('Archer');
  await page.evaluate(() => {
    const { model: m } = window.__game;
    m.state.research = { kind: 'lightning', end: m.clock + 3600000 };
    document
      .querySelector('[data-item="book-of-everything"] [data-action="book-research"]')
      .click();
  });
  expect(await page.evaluate(() => window.__game.model.magicItemCount('book-of-everything'))).toBe(
    1,
  );
  await expect(card(page, 'book-of-everything')).toContainText('Lightning');
  await ctl(page, 'book-of-everything', 'book-research').tap();
  expect(await page.evaluate(() => window.__game.model.magicItemCount('book-of-everything'))).toBe(
    0,
  );
});

test('all contextual item routes and return controls', async ({ page }) => {
  await boot(page);
  await page.evaluate(async () => {
    const { model: m, hud } = window.__game;
    const { MAGIC_ITEM_KINDS } = await import('/src/game/magic-items.ts');
    m.state.magicItems = Object.fromEntries(MAGIC_ITEM_KINDS.map((k) => [k, 1]));
    hud.render();
  });
  for (const [kind, action, destination] of [
    ['hammer-of-building', 'buildings', 'buildings'],
    ['hammer-of-fighting', 'research', 'research'],
    ['hammer-of-spells', 'item-route:spells', 'research'],
    ['hammer-of-heroes', 'heroes', 'heroes'],
    ['hammer-of-heroes', 'pets', 'pets'],
    ['wall-ring', 'item-route:wall', 'buildings'],
  ]) {
    const link = ctl(page, kind, action);
    await link.tap();
    const dest = page.locator(`[data-panel="${destination}"]`);
    await expect(dest).toBeVisible();
    if (kind === 'wall-ring') await expect(dest.locator('#building-search')).toHaveValue('Wall');
    if (kind === 'hammer-of-spells')
      await expect(dest.locator('#research-family')).toHaveValue('spells');
    await dest.locator('[data-action="panel-back"]').tap();
    await expect(panel(page)).toBeVisible();
    await expect(link).toBeFocused();
  }
  await ctl(page, 'super-potion', 'item-route:super').tap();
  await expect(page.locator('[data-drawer="army"]')).toBeVisible();
  expect(await page.evaluate(() => window.__game.hud.armyFilter.family)).toBe('super');
  await page.locator('[data-action="close-drawer"]').tap();
  await expect(panel(page)).toBeVisible();
  await expect(ctl(page, 'super-potion', 'item-route:super')).toBeFocused();
  const locate = card(page, 'shovel-of-obstacles').locator('[data-action^="item-obstacle:"]');
  const id = Number((await locate.getAttribute('data-action')).split(':')[1]);
  await locate.tap();
  expect(await page.evaluate(() => window.__game.model.selected)).toBe(-id);
  await expect(page.locator(`[data-action="obstacle-shovel:${id}"]`)).toBeVisible();
});
