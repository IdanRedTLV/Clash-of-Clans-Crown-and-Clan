import { expect, test, type Page } from '@playwright/test';

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  reducedMotion: 'reduce',
});
const panel = (page: Page) => page.locator('[data-panel="practice-cargo"]');
const campaign = (page: Page) => page.locator('[data-panel="campaign"]');
const action = (page: Page, name: string) => page.locator(`[data-action="${name}"]`);

async function boot(page: Page, level = 14, early = false) {
  await page.goto('/?lazyart');
  await page.waitForFunction(() => window.__game?.scene.artSettled);
  await expect(page.locator('#loading')).toBeHidden();
  if (await action(page, 'skip-tutorial').count()) await action(page, 'skip-tutorial').tap();
  await page.evaluate(
    async ({ level, early }) => {
      const { model: m, scene, game, hud } = window.__game;
      const { makeBuilding } = await import('/src/game/model.ts');
      const { emptyArmy, emptySpells } = await import('/src/game/army.ts');
      scene.paused = true;
      game.loop.sleep();
      m.state.obstacles = [];
      m.townhall!.level = 18;
      m.state.buildings = [
        makeBuilding(1, 'townhall', 24, 18, 18),
        makeBuilding(2, 'clancastle', 36, 32, level),
        makeBuilding(3, 'cannon', 34, 18, 1),
        makeBuilding(4, 'workshop', 30, 32, 7),
        makeBuilding(5, 'barracks', 32, 22, early ? 4 : m.maxLevel('barracks')),
        ...(early ? [] : [makeBuilding(6, 'darkbarracks', 16, 22, m.maxLevel('darkbarracks'))]),
      ];
      m.state.nextId = 100;
      m.state.army = { ...emptyArmy(), battledrill: 1, battleblimp: 2 };
      m.state.spells = emptySpells();
      m.changed();
      hud.render();
    },
    { level, early },
  );
  await page.locator('.attack-btn').tap();
  await expect(campaign(page)).toBeVisible();
}
async function open(page: Page) {
  await campaign(page).locator('[data-action="practice-cargo"]').tap();
  await expect(panel(page)).toBeVisible();
}

// Real dispatched clicks for every eligible row, including disabled Add at each capacity.
test('all 14 cargo levels and every regular troop row agree with their actions', async ({
  page,
}) => {
  test.setTimeout(90000);
  await boot(page);
  await open(page);
  const result = await page.evaluate(async () => {
    const { model: m, hud } = window.__game;
    const { practiceCargoView } = await import('/src/ui/practice-cargo-view.ts');
    const errors: string[] = [];
    let clicked = 0;
    const original = structuredClone(m.state.army);
    const get = (action: string) =>
      document.querySelector<HTMLButtonElement>(`[data-action="${action}"]`)!;
    for (let level = 1; level <= 14; level++) {
      m.clanCastle!.level = level;
      hud.practiceCargo = [];
      hud.render();
      const view = practiceCargoView(m, []);
      if (
        document.querySelector('.practice-cargo-capacity')?.textContent !==
        `0 / ${view.capacity} troop housing`
      )
        errors.push(`${level}: capacity`);
      const actual = document.querySelectorAll('[data-cargo-row]');
      if (actual.length !== view.rows.length) errors.push(`${level}: roster size`);
      for (const row of view.rows) {
        const el = document.querySelector<HTMLElement>(`[data-cargo-row="${row.kind}"]`)!;
        const add = get(`practice-cargo-add:${row.kind}`),
          remove = get(`practice-cargo-remove:${row.kind}`);
        if (
          el.querySelector('b')?.textContent !== row.name ||
          add.getAttribute('aria-label') !== `Add ${row.name}` ||
          remove.getAttribute('aria-label') !== `Remove ${row.name}` ||
          add.disabled === row.canAdd ||
          !remove.disabled
        )
          errors.push(`${level}: ${row.kind} row gate/copy`);
        if (!row.canAdd) {
          add.click();
          if (hud.practiceCargo.length) errors.push(`${level}: ${row.kind} blocked add`);
          continue;
        }
        add.click();
        clicked++;
        if (
          get(`practice-cargo-add:${row.kind}`) !== add ||
          get(`practice-cargo-remove:${row.kind}`) !== remove ||
          el.querySelector('[data-cargo-count]')?.textContent !== '1' ||
          get('practice-cargo-start').disabled
        )
          errors.push(`${level}: ${row.kind} mounted add`);
        remove.click();
        clicked++;
        if (
          el.querySelector('[data-cargo-count]')?.textContent !== '0' ||
          !get('practice-cargo-start').disabled ||
          hud.practiceCargo.length
        )
          errors.push(`${level}: ${row.kind} mounted remove`);
      }
    }
    if (JSON.stringify(original) !== JSON.stringify(m.state.army)) errors.push('home army changed');
    return { errors, clicked };
  });
  expect(result.errors).toEqual([]);
  expect(result.clicked).toBe(794);
});

test('touch cargo controls fill, clear, discard and restore Campaign at compact sizes', async ({
  page,
}) => {
  await boot(page, 1, true);
  await page.setViewportSize({ width: 320, height: 480 });
  const launcher = campaign(page).locator('[data-action="practice-cargo"]');
  const list = campaign(page).locator('.campaign-list');
  const filter = campaign(page).locator('#campaign-filter');
  await filter.selectOption('all');
  await list.evaluate((e) => (e.scrollTop = 600));
  const initial = await list.evaluate((e) => e.scrollTop);
  await open(page);
  const cargo = panel(page),
    capacity = cargo.locator('.practice-cargo-capacity');
  const start = action(page, 'practice-cargo-start'),
    clear = action(page, 'practice-cargo-clear');
  await expect(start).toBeDisabled();
  await expect(clear).toBeDisabled();
  await action(page, 'practice-cargo-add:giant').tap();
  for (let n = 0; n < 5; n++) await action(page, 'practice-cargo-add:archer').tap();
  await expect(capacity).toHaveText('10 / 10 troop housing');
  await expect(cargo.locator('[data-cargo-room]')).toHaveText('6 troops · 0 housing free');
  await expect(action(page, 'practice-cargo-add:swordsman')).toBeDisabled();
  await expect(start).toBeEnabled();
  await action(page, 'practice-cargo-remove:archer').tap();
  await expect(capacity).toHaveText('9 / 10 troop housing');
  await expect(action(page, 'practice-cargo-add:swordsman')).toBeEnabled();
  await clear.tap();
  await expect(capacity).toHaveText('0 / 10 troop housing');
  await expect(clear).toBeDisabled();
  await expect(start).toBeDisabled();
  await action(page, 'practice-cargo-add:giant').tap();
  await action(page, 'practice-cargo-back').tap();
  await expect(launcher).toBeFocused();
  expect(await list.evaluate((e) => e.scrollTop)).toBe(initial);
  await open(page);
  await expect(capacity).toHaveText('0 / 10 troop housing');
  await page.setViewportSize({ width: 568, height: 320 });
  await action(page, 'practice-cargo-add:archer').tap();
  await expect(capacity).toBeInViewport();
  await expect(start).toBeInViewport();
  await expect(clear).toBeInViewport();
  await page.keyboard.press('Escape');
  await expect(launcher).toBeFocused();
  await open(page);
  await expect(capacity).toHaveText('0 / 10 troop housing');
  await action(page, 'practice-cargo-add:archer').tap();
  await cargo.locator('[data-action="close"]').tap();
  await expect(cargo).toHaveCount(0);
  await expect(campaign(page)).toHaveCount(0);
  await page.locator('.attack-btn').tap();
  await open(page);
  await expect(capacity).toHaveText('0 / 10 troop housing');
});

test('live cargo invalidation keeps selected unavailable troops removable and rejects stale Start', async ({
  page,
}) => {
  await boot(page);
  await open(page);
  const cargo = panel(page),
    start = action(page, 'practice-cargo-start'),
    status = cargo.locator('[data-cargo-status]');
  await action(page, 'practice-cargo-add:rootrider').tap();
  await expect(start).toBeEnabled();
  await page.evaluate(() => {
    const { model: m } = window.__game;
    m.state.buildings = m.state.buildings.filter((b) => b.kind !== 'barracks');
    document.querySelector<HTMLButtonElement>('[data-action="practice-cargo-start"]')!.click();
  });
  expect(await page.evaluate(() => window.__game.model.battle)).toBeNull();
  await expect(start).toBeDisabled();
  await expect(status).toContainText('no longer available');
  await expect(cargo.locator('[data-cargo-row="rootrider"] [data-cargo-count]')).toHaveText('1');
  await expect(action(page, 'practice-cargo-add:rootrider')).toBeDisabled();
  await expect(action(page, 'practice-cargo-remove:rootrider')).toBeEnabled();
  await action(page, 'practice-cargo-remove:rootrider').tap();
  await expect(cargo.locator('[data-cargo-row="rootrider"]')).toHaveCount(0);
  await page.evaluate(async () => {
    const { model: m, hud } = window.__game;
    const { makeBuilding } = await import('/src/game/model.ts');
    m.state.buildings.push(makeBuilding(101, 'barracks', 32, 22, m.maxLevel('barracks')));
    hud.updateLive();
  });
  await action(page, 'practice-cargo-add:dragon').tap();
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.clanCastle!.level = 1;
    hud.updateLive();
  });
  await expect(status).toContainText('10 housing over capacity');
  await expect(start).toBeDisabled();
  await action(page, 'practice-cargo-clear').tap();
  await action(page, 'practice-cargo-add:swordsman').tap();
  const stable = await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    const el = document.querySelector('[data-cargo-row="swordsman"]');
    m.state.troopLevels = { ...m.state.troopLevels, swordsman: 4 };
    hud.updateLive();
    return el === document.querySelector('[data-cargo-row="swordsman"]');
  });
  expect(stable).toBe(true);
  await expect(cargo.locator('[data-cargo-row="swordsman"] [data-cargo-level]')).toContainText(
    'Level 4',
  );
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.army.battledrill = 0;
    m.state.army.battleblimp = 0;
    hud.updateLive();
  });
  await expect(start).toBeDisabled();
  await expect(status).toContainText('Prepare a Siege Machine');
  await expect(action(page, 'practice-cargo-clear')).toBeEnabled();
  await action(page, 'practice-cargo-back').tap();
  await expect(campaign(page).locator('[data-action="practice-cargo"]')).toHaveCount(0);
  await expect(campaign(page).locator('[data-action="campaign-army"]')).toBeFocused();
});

test('Start practice snapshots the displayed troop levels and cargo without spending the village army', async ({
  page,
}) => {
  await boot(page, 1, true);
  await open(page);
  await action(page, 'practice-cargo-add:giant').tap();
  await action(page, 'practice-cargo-add:swordsman').tap();
  await action(page, 'practice-cargo-add:archer').tap();
  const before = await page.evaluate(() => {
    const s = window.__game.model.state;
    return {
      army: s.army,
      spells: s.spells,
      gold: s.gold,
      elixir: s.elixir,
      dark: s.dark,
      trophies: s.trophies,
    };
  });
  await expect(panel(page).locator('.practice-cargo-capacity')).toHaveText('7 / 10 troop housing');
  await expect(panel(page).locator('[data-cargo-sieges]')).toContainText('2 × Battle Blimp');
  await action(page, 'practice-cargo-start').tap();
  await expect(page.locator('.prep-banner')).toBeVisible();
  const after = await page.evaluate(() => {
    const { model: m } = window.__game;
    const s = m.state,
      b = m.battle!;
    return {
      home: {
        army: s.army,
        spells: s.spells,
        gold: s.gold,
        elixir: s.elixir,
        dark: s.dark,
        trophies: s.trophies,
      },
      practice: b.practice,
      cargo: b.siegeCargo?.troops,
      remaining: b.remaining,
    };
  });
  expect(after.home).toEqual(before);
  expect(after.practice).toBe(true);
  expect(after.cargo).toEqual([
    { kind: 'swordsman', level: 1, count: 1 },
    { kind: 'archer', level: 1, count: 1 },
    { kind: 'giant', level: 1, count: 1 },
  ]);
  expect(after.remaining.giant).toBe(0);
  expect(after.remaining.battledrill).toBe(1);
  await action(page, 'home').first().tap();
  expect(await page.evaluate(() => window.__game.model.battle)).toBeNull();
  await page.locator('.attack-btn').tap();
  await open(page);
  await expect(panel(page).locator('.practice-cargo-capacity')).toHaveText('0 / 10 troop housing');
});
