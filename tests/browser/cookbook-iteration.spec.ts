import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
test.use({ reducedMotion: 'reduce' });
const evidence = 'output/ui-page-iterations/17-cookbook';

async function boot(page: Page) {
  await page.goto('/?lazyart');
  await page.waitForFunction(() => window.__game?.scene.artSettled);
  await expect(page.locator('#loading')).toBeHidden();
  if (await page.locator('[data-action="skip-tutorial"]').count())
    await page.locator('[data-action="skip-tutorial"]').click();
  await page.evaluate(() => {
    window.__game.scene.paused = true;
    window.__game.game.loop.sleep();
  });
}

test('every Cookbook tier, card, named preview and control fits five sizes in all village states', async ({
  page,
}) => {
  test.setTimeout(120000);
  await boot(page);
  const audit = [];
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [568, 320],
    [844, 390],
    [1440, 960],
  ]) {
    await page.setViewportSize({ width, height });
    const samples = await page.evaluate(async () => {
      const { model: m, hud } = window.__game;
      const { makeBuilding } = await import('/src/game/model.ts');
      const { TROOP_KEYS, TROOPS, SPELL_KEYS, SPELLS, maxTroopLevel } =
        await import('/src/game/data.ts');
      const { emptyArmy, emptySpells, armySpace, spellSpace } = await import('/src/game/army.ts');
      const { isSiege } = await import('/src/game/special-troops.ts');
      const initial = structuredClone(m.state),
        out = [];
      for (const tier of [1, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18])
        for (const profile of tier < 10 || tier > 17
          ? ['empty']
          : ['open', 'full', 'blocked', 'equipped']) {
          m.state = structuredClone(initial);
          m.state.buildings = [makeBuilding(1001, 'townhall', 20, 20, tier)];
          let id = 1010;
          for (const kind of [
            'camp',
            'barracks',
            'darkbarracks',
            'spellfactory',
            'darkspellfactory',
            'workshop',
            'laboratory',
            'herohall',
            'blacksmith',
            'pethouse',
          ]) {
            const max = m.maxLevel(kind);
            if (max) {
              const count = kind === 'camp' && profile !== 'blocked' ? m.maxCount(kind) : 1;
              for (let i = 0; i < count; i++)
                m.state.buildings.push(
                  makeBuilding(id++, kind, 10, 10, profile === 'blocked' ? 1 : max),
                );
            }
          }
          m.state.army = { ...emptyArmy(), swordsman: 3 };
          m.state.spells = emptySpells();
          m.state.armyPresets = [null, null, null];
          m.state.troopLevels = Object.fromEntries(TROOP_KEYS.map((k) => [k, maxTroopLevel(k)]));
          m.state.superBoosts = {};
          m.state.king = undefined;
          m.state.heroes = {};
          m.state.obstacles = [];
          m.state.decorations = [];
          m.state.queue = [];
          m.state.spellQueue = [];
          if (profile === 'full')
            m.state.armyPresets = [0, 1, 2].map((i) => ({
              name: 'Existing slot ' + (i + 1) + ' <army> 🐲',
              army: { ...emptyArmy(), swordsman: i + 1 },
              spells: emptySpells(),
            }));
          if (profile === 'equipped') {
            m.state.king = { level: 1 };
            m.state.heroes = {};
            m.state.gear = structuredClone(m.gear);
            m.state.pets = { levels: {}, assigned: {} };
            for (const recipe of m.armyRecipes)
              for (const hero of recipe.heroes) {
                if (hero.kind !== 'king') m.state.heroes[hero.kind] = { level: 1 };
                for (const item of hero.items) m.state.gear.levels[item] = 1;
                if (hero.pet) m.state.pets.levels[hero.pet] = 1;
              }
          }
          hud.show('cookbook');
          hud.render();
          const panel = document.querySelector<HTMLElement>('[data-panel="cookbook"]')!,
            body = panel.querySelector<HTMLElement>('.cookbook-body')!;
          for (const d of Array.from(panel.querySelectorAll('details'))) d.open = true;
          const recipes = m.armyRecipes;
          const cards = Array.from(body.querySelectorAll<HTMLElement>('.recipe-card')).map(
            (card, i) => {
              const recipe = recipes[i],
                issue = m.armyPreparationIssue(recipe.army, recipe.spells),
                notes = m.presetHeroPlan(recipe).changes;
              const caps = Array.from(
                card.querySelectorAll<HTMLElement>('[data-quick-capacity]'),
              ).map((el) => [
                el.dataset.quickCapacity,
                Number(el.dataset.amount),
                Number(el.dataset.limit),
              ]);
              const tiles = Array.from(
                card.querySelectorAll<HTMLElement>('[data-composition-kind]'),
              );
              const main = tiles.filter((el) => !el.closest('.recipe-castle'));
              const guide = card.querySelector<HTMLAnchorElement>('a[href]');
              return {
                id: card.dataset.recipe,
                correctId: card.dataset.recipe === recipe.id,
                state:
                  card.dataset.recipeState ===
                  (issue ? 'blocked' : notes.length ? 'review' : 'ready'),
                issue: !issue || card.innerText.includes(issue),
                use:
                  card.querySelector<HTMLButtonElement>('[data-action^="recipe-use:"]')!
                    .disabled === !!issue,
                caps:
                  JSON.stringify(caps) ===
                  JSON.stringify([
                    ['troops', armySpace(recipe.army), m.capacity],
                    ['spells', spellSpace(recipe.spells), m.spellCapacity],
                    [
                      'siege',
                      TROOP_KEYS.filter(isSiege).reduce((sum, k) => sum + recipe.army[k], 0),
                      m.siegeCapacity,
                    ],
                  ]),
                counts:
                  main.length ===
                  TROOP_KEYS.filter((k) => recipe.army[k]).length +
                    SPELL_KEYS.filter((k) => recipe.spells[k]).length,
                names: tiles.every(
                  (el) =>
                    el.querySelector('small')!.textContent ===
                      (el
                        .closest('[data-composition-family]')
                        ?.getAttribute('data-composition-family') === 'spells'
                        ? SPELLS[el.dataset.compositionKind!]?.name
                        : TROOPS[el.dataset.compositionKind!]?.name) &&
                    el.scrollWidth <= el.clientWidth + 1,
                ),
                castle:
                  tiles.length - main.length ===
                  recipe.castle.troops.length + recipe.castle.spells.length,
                saves:
                  card.querySelectorAll('[data-action^="recipe-save:"]').length ===
                  (profile === 'full' ? 3 : 1),
                guide: recipe.guide
                  ? guide?.getAttribute('href') === recipe.guide &&
                    guide.target === '_blank' &&
                    guide.rel.includes('noopener')
                  : !guide,
                fit: card.scrollWidth <= card.clientWidth + 2,
                tiles: tiles.length,
              };
            },
          );
          const controls = Array.from(
            panel.querySelectorAll<HTMLElement>('button,select,summary,a[href]'),
          )
            .filter((el) => !el.closest('[hidden]'))
            .map((el) => {
              el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
              const r = el.getBoundingClientRect(),
                p = panel.getBoundingClientRect();
              return {
                action: el.dataset.action || el.id || el.tagName,
                width: r.width,
                height: r.height,
                fit:
                  r.left >= p.left - 1 &&
                  r.right <= p.right + 1 &&
                  r.top >= p.top - 1 &&
                  r.bottom <= p.bottom + 1,
                hit:
                  (el as HTMLButtonElement).disabled ||
                  el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)),
              };
            });
          out.push({
            tier,
            profile,
            cards,
            controls,
            expected: recipes.length,
            overflow: body.scrollWidth > body.clientWidth + 2,
          });
          hud.closePanel();
        }
      return out;
    });
    for (const sample of samples) {
      expect(sample.cards).toHaveLength(sample.expected);
      expect(
        sample.cards.filter(({ id, tiles, ...checks }) => Object.values(checks).some((ok) => !ok)),
      ).toEqual([]);
      expect(sample.overflow).toBe(false);
      expect(
        sample.controls.filter((c) => c.width < 44 || c.height < 44 || !c.fit || !c.hit),
      ).toEqual([]);
    }
    audit.push({ width, height, samples });
  }
  mkdirSync(evidence, { recursive: true });
  writeFileSync(`${evidence}/regression-audit.json`, JSON.stringify(audit, null, 2));
});

test('every source recipe saves and overwrites all three slots, and eligible Use routes apply the intended composition', async ({
  page,
}) => {
  test.setTimeout(120000);
  await boot(page);
  const result = await page.evaluate(async () => {
    const { model: m, hud } = window.__game;
    const { ARMY_RECIPES } = await import('/src/game/army-recipes.ts');
    const { makeBuilding } = await import('/src/game/model.ts');
    const { emptyArmy, emptySpells } = await import('/src/game/army.ts');
    const { TROOP_KEYS, maxTroopLevel } = await import('/src/game/data.ts');
    const initial = structuredClone(m.state),
      out = [];
    const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
    for (const recipe of ARMY_RECIPES) {
      m.state = structuredClone(initial);
      m.state.buildings = [makeBuilding(1001, 'townhall', 20, 20, recipe.townHall[0])];
      let id = 1010;
      for (const kind of [
        'camp',
        'barracks',
        'darkbarracks',
        'spellfactory',
        'darkspellfactory',
        'workshop',
        'laboratory',
        'herohall',
        'blacksmith',
        'pethouse',
      ]) {
        const max = m.maxLevel(kind);
        if (max) {
          for (let i = 0; i < (kind === 'camp' ? m.maxCount(kind) : 1); i++)
            m.state.buildings.push(makeBuilding(id++, kind, 10, 10, max));
        }
      }
      m.state.army = { ...emptyArmy(), swordsman: 3 };
      m.state.spells = emptySpells();
      m.state.armyPresets = [null, null, null];
      m.state.queue = [];
      m.state.spellQueue = [];
      m.state.troopLevels = Object.fromEntries(TROOP_KEYS.map((k) => [k, maxTroopLevel(k)]));
      m.state.king = undefined;
      m.state.heroes = {};
      m.state.superBoosts = {};
      m.overwritten.presets.clear();
      hud.show('cookbook');
      hud.render();
      const card = () => document.querySelector<HTMLElement>(`[data-recipe="${recipe.id}"]`)!;
      const click = (action: string) =>
        document.querySelector<HTMLButtonElement>(`[data-action="${action}"]`)!.click();
      const saved = (slot: number) =>
        m.state.armyPresets[slot]?.name === recipe.name.slice(0, 32) &&
        equal(m.state.armyPresets[slot].army, recipe.army) &&
        equal(m.state.armyPresets[slot].spells, recipe.spells);
      const oldArmy = structuredClone(m.state.army),
        oldSpells = structuredClone(m.state.spells);
      click(`recipe-save:${recipe.id}`);
      hud.render();
      const first =
        saved(0) && card().textContent!.includes('Saved in slot 1') && equal(m.state.army, oldArmy);
      // Fill all slots with distinct prior snapshots, then exercise all visible overwrite choices.
      m.state.armyPresets = [0, 1, 2].map((i) => ({
        name: 'Prior ' + i,
        army: { ...emptyArmy(), swordsman: i + 1 },
        spells: emptySpells(),
      }));
      hud.render();
      const overwritten = [];
      for (let slot = 0; slot < 3; slot++) {
        click(`recipe-save:${recipe.id},${slot}`);
        hud.render();
        overwritten.push(
          saved(slot) && m.canUndoSlot('preset', slot) && equal(m.state.army, oldArmy),
        );
        m.undoSlot('preset', slot);
        hud.render();
        overwritten.push(m.state.armyPresets[slot].name === 'Prior ' + slot);
      }
      const issue = m.armyPreparationIssue(recipe.army, recipe.spells),
        use = card().querySelector<HTMLButtonElement>('[data-action^="recipe-use:"]')!;
      let route = false,
        applied = false;
      if (issue) {
        route = use.disabled && m.useArmyRecipe(recipe.id) === false;
        applied = equal(m.state.army, oldArmy) && equal(m.state.spells, oldSpells);
      } else {
        use.click();
        hud.render();
        if (m.presetHeroPlan(recipe).changes.length) {
          route =
            !!document.querySelector('[data-panel="recipe-confirm"]') &&
            equal(m.state.army, oldArmy);
          click('recipe-confirm-cancel');
          hud.render();
          route = route && !!card();
          card().querySelector<HTMLButtonElement>('[data-action^="recipe-use:"]')!.click();
          hud.render();
          click('recipe-confirm-use');
          hud.render();
        } else route = !!document.querySelector('[data-panel="cookbook"]');
        applied = equal(m.state.army, recipe.army) && equal(m.state.spells, recipe.spells);
      }
      out.push({
        id: recipe.id,
        first,
        overwritten: overwritten.every(Boolean),
        route,
        applied,
        blocked: !!issue,
      });
      hud.closePanel();
    }
    return out;
  });
  expect(result).toHaveLength(37);
  expect(
    result.filter(({ id, blocked, ...checks }) => Object.values(checks).some((ok) => !ok)),
  ).toEqual([]);
  mkdirSync(evidence, { recursive: true });
  writeFileSync(`${evidence}/action-audit.json`, JSON.stringify(result, null, 2));
});

test('filter states, reset, Castle disclosure, guide link and review return stay reachable at compact safe areas', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Safe-area override requires Chromium');
  await boot(page);
  await page.evaluate(async () => {
    const { model: m, hud } = window.__game;
    const { makeBuilding } = await import('/src/game/model.ts');
    m.state.buildings = [makeBuilding(1001, 'townhall', 20, 20, 10)];
    let id = 1010;
    for (const kind of [
      'camp',
      'barracks',
      'darkbarracks',
      'spellfactory',
      'darkspellfactory',
      'workshop',
    ])
      for (let i = 0; i < (kind === 'camp' ? m.maxCount(kind) : 1); i++)
        m.state.buildings.push(makeBuilding(id++, kind, 10, 10, m.maxLevel(kind)));
    hud.show('cookbook');
    hud.render();
  });
  await page.setViewportSize({ width: 320, height: 568 });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send(
    'Emulation.setSafeAreaInsetsOverride' as never,
    { insets: { top: 59, bottom: 34, left: 0, right: 0 } } as never,
  );
  const dialog = page.locator('[data-panel="cookbook"]'),
    filter = dialog.locator('#cookbook-filter');
  for (const value of ['ready', 'review', 'blocked', 'guide', 'all']) {
    await filter.selectOption(value);
    const visible = dialog.locator('.recipe-card:visible');
    const count = await visible.count();
    await expect(dialog.locator('[data-cookbook-count]')).toContainText(`Showing ${count} of 4`);
    expect(
      await visible.evaluateAll(
        (cards, value) =>
          cards.every(
            (el) =>
              value === 'all' ||
              (value === 'guide'
                ? (el as HTMLElement).dataset.recipeGuide === 'true'
                : (el as HTMLElement).dataset.recipeState === value),
          ),
        value,
      ),
    ).toBe(true);
    if (count === 0) {
      await dialog.getByRole('button', { name: 'Show all recipes' }).click();
      await expect(filter).toHaveValue('all');
      await expect(filter).toBeFocused();
    }
  }
  await filter.selectOption('review');
  const hogs = dialog.locator('[data-recipe="EV_TH10_HotHogSummer"]');
  const castle = hogs.locator('.recipe-castle');
  await castle.locator('summary').click();
  await expect(castle).toHaveAttribute('open', '');
  const use = hogs.locator('[data-action^="recipe-use:"]');
  await use.click();
  await expect(page.locator('[data-panel="recipe-confirm"]')).toBeVisible();
  await page.locator('[data-action="recipe-confirm-cancel"]').click();
  await expect(filter).toHaveValue('review');
  await expect(use).toBeFocused();
  await expect(castle).toHaveAttribute('open', '');
  await filter.selectOption('guide');
  const guide = dialog.locator('.recipe-card:visible a').first();
  const href = await guide.getAttribute('href');
  await page
    .context()
    .route('**/*youtube.com/**', (route) => route.fulfill({ body: 'Guide preview test' }));
  const popupPromise = page.waitForEvent('popup');
  await guide.click();
  const popup = await popupPromise;
  await popup.waitForLoadState();
  expect(popup.url()).toBe(href);
  await popup.close();
  await page.setViewportSize({ width: 568, height: 320 });
  await cdp.send(
    'Emulation.setSafeAreaInsetsOverride' as never,
    { insets: { top: 0, bottom: 21, left: 44, right: 44 } } as never,
  );
  for (const el of await dialog
    .locator('.cookbook-nav button,.cookbook-nav select,.modal-header .close-btn')
    .all()) {
    await expect(el).toBeInViewport({ ratio: 1 });
    const box = await el.boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }
});

test('a ready recipe applies without review and the third Save focuses its new overwrite target', async ({
  page,
}) => {
  await boot(page);
  await page.evaluate(async () => {
    const { model: m, hud } = window.__game;
    const { makeBuilding } = await import('/src/game/model.ts');
    const { emptyArmy, emptySpells } = await import('/src/game/army.ts');
    m.state.buildings = [makeBuilding(1001, 'townhall', 20, 20, 10)];
    let id = 1010;
    for (const kind of [
      'camp',
      'barracks',
      'darkbarracks',
      'spellfactory',
      'darkspellfactory',
      'workshop',
      'herohall',
      'blacksmith',
    ]) {
      const level = m.maxLevel(kind);
      if (level)
        for (let i = 0; i < (kind === 'camp' ? m.maxCount(kind) : 1); i++)
          m.state.buildings.push(makeBuilding(id++, kind, 10, 10, level));
    }
    m.state.army = emptyArmy();
    m.state.army.swordsman = 3;
    m.state.spells = emptySpells();
    m.state.armyPresets = [null, null, null];
    m.state.king = { level: 1 };
    m.state.heroes = { queen: { level: 1 } };
    m.state.gear = structuredClone(m.gear);
    const recipe = m.armyRecipes.find((r) => r.id === 'EV_TH10_HotHogSummer')!;
    for (const hero of recipe.heroes) for (const item of hero.items) m.state.gear.levels[item] = 1;
    hud.show('cookbook');
    hud.render();
  });
  const dialog = page.locator('[data-panel="cookbook"]');
  const ready = dialog.locator('[data-recipe="EV_TH10_HotHogSummer"]');
  await expect(ready).toHaveAttribute('data-recipe-state', 'ready');
  await ready.locator('[data-action^="recipe-use:"]').click();
  await expect(dialog).toBeVisible();
  await expect(page.locator('[data-panel="recipe-confirm"]')).toHaveCount(0);
  expect(await page.evaluate(() => window.__game.model.state.army.hogrider)).toBe(16);
  for (const id of ['EV_TH10_HotHogSummer', 'EV_TH10_June2025', 'EV_TH10_ClasheramaMassMiners'])
    await dialog.locator(`[data-action="recipe-save:${id}"]`).click();
  await expect(
    dialog.locator('[data-action="recipe-save:EV_TH10_ClasheramaMassMiners,2"]'),
  ).toBeFocused();
  await expect(
    dialog.locator('[data-recipe="EV_TH10_ClasheramaMassMiners"] .recipe-saved-note'),
  ).toHaveText('Saved in slot 3');
});
