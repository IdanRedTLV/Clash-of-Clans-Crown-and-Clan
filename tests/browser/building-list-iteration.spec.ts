import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

test.use({ reducedMotion: 'reduce' });
const evidence = 'output/ui-page-iterations/09-buildings';
const sizes = [
  [320, 568],
  [390, 844],
  [568, 320],
  [844, 390],
  [1440, 960],
];
async function boot(page: Page) {
  await page.goto('/?lazyart');
  await page.waitForFunction(() => window.__game?.scene.artSettled);
  await expect(page.locator('#loading')).toBeHidden();
  if (await page.locator('[data-action="skip-tutorial"]').count())
    await page.locator('[data-action="skip-tutorial"]').click();
}

test('all 50 building kinds, levels, job and blocker labels, and all directory controls fit five screen sizes', async ({
  page,
}) => {
  test.setTimeout(120000);
  await boot(page);
  const audit = [];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    const samples = await page.evaluate(async () => {
      const { BUILDINGS } = await import('/src/game/data.ts');
      const { makeBuilding } = await import('/src/game/model.ts');
      const { buildingStatusReader, buildingListTile, sortedVillageBuildings } =
        await import('/src/ui/building-list.ts');
      const { model: m, hud, scene } = window.__game;
      scene.paused = true;
      const base = structuredClone(m.state);
      const results = [];
      for (const profile of ['funded', 'maximum', 'running', 'short', 'gated']) {
        m.state = structuredClone(base);
        m.state.buildings = Object.keys(BUILDINGS).map((kind, i) => {
          const level =
            kind === 'townhall'
              ? profile === 'gated'
                ? 2
                : 18
              : profile === 'maximum'
                ? BUILDINGS[kind].maxLevel
                : 1;
          const b = makeBuilding(
            1000 + i,
            kind,
            2 + (i % 10) * 4,
            2 + Math.floor(i / 10) * 4,
            level,
          );
          if (profile === 'running' && kind !== 'wall') {
            b.upgradeStart = m.clock;
            b.upgradeEnd = m.clock + 1234000;
            b.constructing = i % 2 === 0;
          }
          return b;
        });
        m.state.obstacles = [];
        m.state.decorations = [];
        m.state.gold = m.state.elixir = m.state.dark = profile === 'short' ? 0 : 1_000_000_000;
        m.state.gems = 10000;
        hud.show('buildings');
        hud.render();
        const modal = document.querySelector<HTMLElement>('[data-panel="buildings"]')!,
          body = modal.querySelector<HTMLElement>('.building-list-body')!;
        const fixed = Array.from(
          modal.querySelectorAll<HTMLElement>(
            '.modal-header button,.building-list-controls input,.building-list-controls select,.building-list-controls button',
          ),
        ).map((el) => {
          const r = el.getBoundingClientRect(),
            p = modal.getBoundingClientRect();
          return {
            id: el.id || el.dataset.action,
            width: r.width,
            height: r.height,
            fit: r.left >= p.left && r.right <= p.right && r.top >= p.top && r.bottom <= p.bottom,
            hit: el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)),
          };
        });
        const read = buildingStatusReader(m),
          ordered = sortedVillageBuildings(m.state.buildings),
          found = [];
        let order = 0;
        for (const row of Array.from(
          body.querySelectorAll<HTMLButtonElement>('.building-list-item'),
        )) {
          row.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          const r = row.getBoundingClientRect(),
            p = body.getBoundingClientRect(),
            b = ordered[order++],
            view = read(b),
            art = row.querySelector<HTMLImageElement>('img')!;
          found.push({
            id: row.dataset.buildingListId,
            expectedId: String(b.id),
            name: row.querySelector('b')?.textContent,
            expectedName: BUILDINGS[b.kind].name,
            meta: row.querySelector('small')?.textContent,
            expectedMeta: `Level ${b.level} · ${buildingListTile(b)}`,
            state: row.dataset.buildingListState,
            expectedState: view.state,
            label: row.querySelector('[data-building-list-status]')?.textContent,
            expectedLabel: view.label,
            description: row.getAttribute('aria-description'),
            expectedDescription: view.detail,
            aria: row.getAttribute('aria-label'),
            hit: row.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)),
            physical: r.height >= 44 && r.width >= 44,
            fit:
              r.left >= p.left - 1 &&
              r.right <= p.right + 1 &&
              r.top >= p.top - 1 &&
              r.bottom <= p.bottom + 1 &&
              row.scrollWidth <= row.clientWidth + 2,
            art: !!art.getAttribute('src') && art.width === 46 && art.height === 46,
          });
        }
        results.push({
          profile,
          found,
          fixed,
          groups: Array.from(body.querySelectorAll('[data-building-group]')).map((el) => ({
            name: el.getAttribute('data-building-group'),
            count: Number(el.querySelector('[data-building-group-count]')?.textContent),
            rows: el.querySelectorAll('.building-list-item').length,
          })),
          overflow: body.scrollWidth > body.clientWidth + 2,
          visible: modal.querySelector('[data-building-list-count]')?.textContent,
        });
        hud.closePanel();
      }
      m.state = base;
      scene.paused = false;
      hud.render();
      scene.sync();
      return results;
    });
    audit.push({ width, height, samples });
    for (const sample of samples) {
      expect(sample.visible).toBe('Showing 50 of 50 buildings');
      expect(sample.groups.every((g) => g.count === g.rows)).toBe(true);
      expect(sample.overflow).toBe(false);
      expect(
        sample.fixed.filter((c) => !c.fit || !c.hit || c.width < 44 || c.height < 44),
        `${width}x${height} ${sample.profile} filters and Close`,
      ).toEqual([]);
      expect(
        sample.found.filter(
          (r) =>
            r.id !== r.expectedId ||
            r.name !== r.expectedName ||
            r.meta !== r.expectedMeta ||
            r.state !== r.expectedState ||
            r.label !== r.expectedLabel ||
            r.description !== r.expectedDescription ||
            !r.aria?.includes(r.expectedLabel) ||
            !r.hit ||
            !r.physical ||
            !r.fit ||
            !r.art,
        ),
        `${width}x${height} ${sample.profile} every row`,
      ).toEqual([]);
    }
  }
  mkdirSync(evidence, { recursive: true });
  writeFileSync(`${evidence}/verified-buildings.json`, JSON.stringify(audit, null, 2));
});

test('every building type row activates its own ID and selects its actual contextual card', async ({
  page,
}) => {
  test.setTimeout(90000);
  await boot(page);
  const result = await page.evaluate(async () => {
    const { BUILDINGS } = await import('/src/game/data.ts');
    const { makeBuilding } = await import('/src/game/model.ts');
    const { model: m, hud, scene } = window.__game;
    const base = structuredClone(m.state);
    scene.paused = true;
    m.state.buildings = Object.keys(BUILDINGS).map((kind, i) =>
      makeBuilding(
        6000 + i,
        kind,
        3 + (i % 8) * 5,
        3 + Math.floor(i / 8) * 5,
        kind === 'townhall' ? 18 : 1,
      ),
    );
    m.state.obstacles = [];
    m.state.decorations = [];
    const rows = [];
    for (const b of m.state.buildings) {
      hud.show('buildings');
      hud.render();
      const row = document.querySelector<HTMLButtonElement>(
        `.building-list-item[data-building-list-id="${b.id}"]`,
      )!;
      row.click();
      const card = document.querySelector<HTMLElement>('.building-context');
      rows.push({
        kind: b.kind,
        id: b.id,
        selected: m.selected,
        anchor: card?.dataset.anchor,
        name: card?.querySelector('h2')?.textContent,
        expectedName: BUILDINGS[b.kind].name,
        closed: !document.querySelector('[data-panel="buildings"]'),
        focus: document.activeElement?.getAttribute('data-action'),
      });
    }
    m.cancel();
    m.state = base;
    scene.paused = false;
    hud.render();
    scene.sync();
    return rows;
  });
  expect(result).toHaveLength(50);
  expect(
    result.filter(
      (r) =>
        r.id !== r.selected ||
        String(r.id) !== r.anchor ||
        r.name !== r.expectedName ||
        !r.closed ||
        r.focus !== 'info',
    ),
  ).toEqual([]);
});

test('a large village can find exact levels and duplicate wall tiles with mounted filters and a stable scrolling list', async ({
  page,
}) => {
  await boot(page);
  const total = await page.evaluate(async () => {
    const { makeBuilding } = await import('/src/game/model.ts');
    const { model: m, scene } = window.__game;
    scene.paused = true;
    m.state.buildings = [
      makeBuilding(1, 'townhall', 35, 35, 18),
      makeBuilding(2, 'builder', 44, 44),
      makeBuilding(3, 'goldmine', 35, 30),
      makeBuilding(4, 'cannon', 40, 30),
    ];
    for (let i = 0; i < 350; i++)
      m.state.buildings.push(
        makeBuilding(1000 + i, 'wall', 2 + (i % 44), 2 + Math.floor(i / 44), i % 2 === 0 ? 4 : 12),
      );
    m.state.obstacles = [];
    m.state.gold = m.state.elixir = 1_000_000_000;
    m.changed();
    return m.state.buildings.length;
  });
  await page.locator('#game').focus();
  await page.keyboard.press('b');
  const search = page.locator('#building-search'),
    category = page.locator('#building-category'),
    count = page.locator('[data-building-list-count]');
  await expect(search).toBeFocused();
  await expect(count).toHaveText(`Showing ${total} of ${total} buildings`);
  await search.evaluate((el) => (el.dataset.stable = 'yes'));
  await category.evaluate((el) => (el.dataset.stable = 'yes'));
  await search.pressSequentially('wall level 4', { delay: 15 });
  await expect(count).toHaveText(`Showing 175 of ${total} buildings`);
  await expect(search).toHaveAttribute('data-stable', 'yes');
  await category.selectOption('Resources');
  await expect(count).toHaveText(`Showing 0 of ${total} buildings`);
  await expect(page.locator('.building-list-empty')).toBeVisible();
  await expect(category).toHaveAttribute('data-stable', 'yes');
  await page.getByRole('button', { name: 'Reset building filters' }).click();
  await expect(search).toBeFocused();
  await expect(count).toHaveText(`Showing ${total} of ${total} buildings`);
  const target = await page.evaluate(() => {
    const b = window.__game.model.state.buildings.find((b) => b.id === 1170)!;
    return { id: b.id, query: `wall tile ${b.x + 1},${b.y + 1}` };
  });
  await search.fill(target.query);
  await expect(count).toHaveText(`Showing 1 of ${total} buildings`);
  await expect(
    page.locator(`.building-list-item[data-building-list-id="${target.id}"]`),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Reset building filters' }).click();
  const row = page.locator('.building-list-item[data-building-list-id="1300"]');
  await row.scrollIntoViewIfNeeded();
  await row.focus();
  await row.evaluate((el) => (el.dataset.stable = 'yes'));
  const before = await page.locator('.building-list-body').evaluate((el) => el.scrollTop);
  expect(before).toBeGreaterThan(1000);
  await page.evaluate(() => {
    const m = window.__game.model;
    m.state.gold = m.state.elixir = 0;
    m.changed(true);
  });
  await expect(row).toHaveAttribute('data-stable', 'yes');
  await expect(row).toBeFocused();
  expect(await page.locator('.building-list-body').evaluate((el) => el.scrollTop)).toBe(before);
  await page.screenshot({ path: `${evidence}/large-list-scrolled.png` });
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-panel="buildings"]')).toHaveCount(0);
  await expect(page.locator('#game')).toBeFocused();
});

test('job time and collectible quantities update in place; close retains selection and map cursor follows selected row', async ({
  page,
}) => {
  await boot(page);
  const ids = await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    const mine = m.state.buildings.find((b) => b.kind === 'goldmine')!,
      cannon = m.state.buildings.find((b) => b.kind === 'cannon')!;
    mine.stored = 100;
    m.state.gold = m.resourceCap('gold') - 35;
    cannon.improving = 'gearup';
    cannon.upgradeStart = m.clock;
    cannon.upgradeEnd = m.clock + 120_000;
    m.selected = mine.id;
    m.changed();
    hud.render();
    return { mine: mine.id, cannon: cannon.id, x: cannon.x, y: cannon.y };
  });
  await page.locator('.building-context [data-action="info"]').focus();
  await page.keyboard.press('b');
  await expect(page.locator('#building-search')).toBeFocused();
  const mine = page.locator(`[data-building-list-id="${ids.mine}"]`),
    cannon = page.locator(`[data-building-list-id="${ids.cannon}"]`);
  await expect(mine).toContainText('35 Gold ready');
  await expect(mine).toHaveAttribute('aria-description', '65 Gold will remain stored.');
  await expect(cannon).toContainText('Gear Up');
  await cannon.evaluate((el) => (el.dataset.stable = 'yes'));
  await mine.evaluate((el) => (el.dataset.stable = 'yes'));
  await page.evaluate(() => {
    const m = window.__game.model;
    m.state.gold = m.resourceCap('gold');
    m.changed(true);
    m.tick(m.clock + 10_000);
  });
  await expect(mine).toContainText('Storage full');
  await expect(cannon).toContainText(/Gear Up · 1m [0-9]+s left/);
  await expect(cannon).toHaveAttribute('data-stable', 'yes');
  await expect(mine).toHaveAttribute('data-stable', 'yes');
  await page.keyboard.press('Escape');
  await expect(page.locator('.building-context')).toHaveAttribute('data-anchor', String(ids.mine));
  await expect(page.locator('.building-context [data-action="info"]')).toBeFocused();
  await page.keyboard.press('m');
  await page.keyboard.press('b');
  await page.locator('#building-search').fill('Cannon');
  await cannon.click();
  await expect(page.locator('.building-context')).toHaveAttribute(
    'data-anchor',
    String(ids.cannon),
  );
  expect(await page.evaluate(() => window.__game.scene.keyCursor)).toEqual({ x: ids.x, y: ids.y });
  await expect(page.locator('.building-context [data-action="info"]')).toBeFocused();
});

test.describe('touch building directory', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  test('Builders opens the list, Back restores its launcher, and notch sizes keep all controls reachable', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Safe-area simulation uses CDP.');
    const cdp = await page.context().newCDPSession(page);
    for (const { width, height, insets } of [
      { width: 390, height: 844, insets: { top: 59, left: 0, right: 0, bottom: 34 } },
      { width: 568, height: 320, insets: { top: 0, left: 59, right: 59, bottom: 21 } },
    ]) {
      await page.setViewportSize({ width, height });
      await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets } as never);
      await boot(page);
      await page.locator('[data-action="builders"]').tap();
      const browse = page.getByRole('button', { name: 'Browse all buildings' });
      await expect(browse).toBeVisible();
      await browse.tap();
      const modal = page.getByRole('dialog', { name: 'Buildings' });
      await expect(modal).toBeVisible();
      await expect(modal.getByRole('button', { name: 'Back to Builders' })).toBeVisible();
      const check = await modal.evaluate((el, insets) => {
        const controls = [
          ...el.querySelectorAll<HTMLElement>(
            '.modal-header button,.building-list-controls input,.building-list-controls select,.building-list-controls button',
          ),
        ];
        return controls.every((c) => {
          const r = c.getBoundingClientRect();
          return (
            r.left >= insets.left - 1 &&
            r.right <= innerWidth - insets.right + 1 &&
            r.top >= insets.top - 1 &&
            r.bottom <= innerHeight - insets.bottom + 1 &&
            r.width >= 44 &&
            r.height >= 44 &&
            c.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
          );
        });
      }, insets);
      expect(check).toBe(true);
      await page.screenshot({ path: `${evidence}/notch-${width}x${height}.png` });
      await modal.getByRole('button', { name: 'Back to Builders' }).tap();
      await expect(browse).toBeFocused();
      await browse.tap();
      await modal.getByRole('button', { name: 'Close dialog' }).tap();
      await expect(page.locator('[data-action="builders"]')).toBeFocused();
      await page.locator('[data-action="edit"]').tap();
      await page.keyboard.press('b');
      await page.locator('#building-search').fill('Town Hall');
      await page.getByRole('button', { name: /Locate Town Hall/ }).tap();
      await expect(page.locator('.editor-building h2')).toHaveText('Town Hall');
      await expect(page.getByRole('button', { name: 'Move Town Hall' })).toBeFocused();
      await page.locator('[data-action="edit-done"]').tap();
    }
  });
});
