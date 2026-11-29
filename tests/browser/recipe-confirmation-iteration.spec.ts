import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
test.use({ reducedMotion: 'reduce' });
const evidence = 'output/ui-page-iterations/18-recipe-confirmation';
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

test('all 37 recipe reviews, four states and stale recipe fit every screen with accurate comparison data', async ({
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
      const { ARMY_RECIPES } = await import('/src/game/army-recipes.ts');
      const { TROOP_KEYS, TROOPS, SPELLS, SPELL_KEYS, maxTroopLevel } =
        await import('/src/game/data.ts');
      const { emptyArmy, emptySpells } = await import('/src/game/army.ts');
      const { recipeReviewView } = await import('/src/ui/recipe-review.ts');
      const initial = structuredClone(m.state),
        out = [];
      const setup = (recipe, profile: string) => {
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
          const level = m.maxLevel(kind);
          if (level)
            for (
              let i = 0;
              i < (kind === 'camp' && profile !== 'blocked' ? m.maxCount(kind) : 1);
              i++
            )
              m.state.buildings.push(
                makeBuilding(id++, kind, 10, 10, profile === 'blocked' ? 1 : level),
              );
        }
        m.state.army = { ...emptyArmy(), swordsman: 12, archer: 5, giant: 1 };
        m.state.spells = { ...emptySpells(), lightning: 1 };
        m.state.troopLevels = Object.fromEntries(TROOP_KEYS.map((k) => [k, maxTroopLevel(k)]));
        m.state.king = undefined;
        m.state.heroes = {};
        m.state.heroLineup = [];
        m.state.pets = { levels: {}, assigned: {} };
        m.state.superBoosts = {};
        m.state.queue = [{ kind: 'giant', end: m.clock + 10000 }];
        m.state.spellQueue = [{ kind: 'heal', end: m.clock + 10000 }];
        m.state.obstacles = [];
        m.state.decorations = [];
        if (profile === 'mixed' || profile === 'equipped') {
          m.state.king = { level: 1 };
          m.state.gear = structuredClone(m.gear);
          for (const hero of recipe.heroes) {
            if (hero.kind !== 'king') m.state.heroes[hero.kind] = { level: 1 };
            if (profile === 'equipped') {
              for (const item of hero.items) m.state.gear.levels[item] = 1;
              if (hero.pet) m.state.pets.levels[hero.pet] = 1;
            }
          }
          if (profile === 'mixed') m.state.king.upgradeEnd = m.clock + 120000;
        }
        hud.recipeConfirmation = { id: recipe.id, scroll: 0 };
      };
      const read = (recipe, profile: string) => {
        hud.show('recipe-confirm');
        hud.render();
        const panel = document.querySelector<HTMLElement>('[data-panel="recipe-confirm"]')!,
          body = panel.querySelector<HTMLElement>('.recipe-review-body')!;
        const stale = profile === 'stale',
          view = !stale ? recipeReviewView(m, recipe) : null;
        for (const details of Array.from(body.querySelectorAll('details'))) details.open = true;
        const controls = Array.from(panel.querySelectorAll<HTMLElement>('button,summary')).map(
          (el) => {
            // The footer decisions must already be visible; only the optional Castle disclosure scrolls.
            if (el.tagName === 'SUMMARY')
              el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            const r = el.getBoundingClientRect(),
              p = panel.getBoundingClientRect();
            return {
              action: el.dataset.action || el.id,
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
          },
        );
        const readHeroes = (key: string) =>
          Array.from(
            body.querySelectorAll<HTMLElement>(`[data-review-lineup="${key}"] [data-review-hero]`),
          ).map((el) => ({
            kind: el.dataset.reviewHero,
            items: el.dataset.reviewItems?.split(',').filter(Boolean) ?? [],
            ...(el.dataset.reviewPet ? { pet: el.dataset.reviewPet } : {}),
            ...(el.dataset.reviewMode ? { wardenMode: el.dataset.reviewMode } : {}),
          }));
        const rows = Array.from(body.querySelectorAll<HTMLElement>('[data-review-unit]'));
        const capacities = Array.from(body.querySelectorAll<HTMLElement>('[data-review-capacity]'));
        const notes = Array.from(body.querySelectorAll('[data-review-note]')).map(
          (el) => el.textContent,
        );
        const eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
        const use = panel.querySelector<HTMLButtonElement>('[data-action="recipe-confirm-use"]')!;
        const checks = stale
          ? {
              state: body.dataset.reviewState === 'stale',
              disabled: use.disabled,
              correct: !body.querySelector('[data-recipe-comparison]'),
              noOverflow: body.scrollWidth <= body.clientWidth + 2,
            }
          : {
              state:
                body.dataset.reviewState ===
                (view!.issue ? 'blocked' : view!.notes.length ? 'review' : 'ready'),
              disabled: use.disabled === !!view!.issue,
              correct: body.querySelector('h2')?.textContent === recipe.name,
              issue: !view!.issue || body.textContent!.includes(view!.issue),
              unitCount: rows.length === view!.units.length,
              units: rows.every((el) => {
                const row = view!.units.find(
                  (r) => r.kind === el.dataset.reviewUnit && r.family === el.dataset.reviewFamily,
                );
                return (
                  !!row &&
                  Number(el.dataset.before) === row.before &&
                  Number(el.dataset.after) === row.after &&
                  el.querySelector('strong')!.textContent ===
                    (row.family === 'spells' ? SPELLS[row.kind]?.name : TROOPS[row.kind]?.name) &&
                  el.scrollWidth <= el.clientWidth + 2
                );
              }),
              capacities:
                capacities.length === 3 &&
                capacities.every(
                  (el, i) =>
                    Number(el.dataset.before) === view!.capacities[i].before &&
                    Number(el.dataset.after) === view!.capacities[i].amount &&
                    Number(el.dataset.limit) === view!.capacities[i].limit,
                ),
              current: eq(readHeroes('current'), view!.currentHeroes),
              after: eq(readHeroes('after'), view!.afterHeroes),
              notes: eq(notes, view!.notes),
              queue: body
                .querySelector('[data-review-queue]')
                ?.textContent?.includes(
                  `${view!.queuedTroops} troop spaces · ${view!.queuedSpells} spell spaces`,
                ),
              castle:
                body.querySelectorAll('.recipe-castle [data-composition-kind]').length ===
                recipe.castle.troops.length + recipe.castle.spells.length,
              noOverflow:
                body.scrollWidth <= body.clientWidth + 2 &&
                Array.from(
                  body.querySelectorAll<HTMLElement>(
                    '.recipe-review-hero,.recipe-review-capacities,.recipe-review-notes',
                  ),
                ).every((el) => el.scrollWidth <= el.clientWidth + 2),
            };
        out.push({
          recipe: recipe.id,
          profile,
          checks,
          controls,
          units: rows.length,
          heroes: readHeroes('current').length + readHeroes('after').length,
        });
        hud.closePanel();
        hud.closePanel();
      };
      for (const recipe of ARMY_RECIPES)
        for (const profile of ['missing', 'mixed', 'blocked', 'equipped']) {
          setup(recipe, profile);
          read(recipe, profile);
        }
      const last = ARMY_RECIPES.at(-1)!;
      setup(last, 'mixed');
      m.townhall!.level = 18;
      read(last, 'stale');
      return out;
    });
    expect(samples).toHaveLength(149);
    expect(
      samples
        .filter((s) => Object.values(s.checks).some((ok) => !ok))
        .map((s) => ({ recipe: s.recipe, profile: s.profile, checks: s.checks })),
    ).toEqual([]);
    expect(
      samples
        .flatMap((s) => s.controls)
        .filter((c) => c.width < 44 || c.height < 44 || !c.fit || !c.hit),
    ).toEqual([]);
    audit.push({ width, height, samples });
  }
  mkdirSync(evidence, { recursive: true });
  writeFileSync(`${evidence}/regression-audit.json`, JSON.stringify(audit, null, 2));
});

test('eligible confirmation actions apply only the displayed hero and army changes and Cancel preserves everything', async ({
  page,
}) => {
  test.setTimeout(120000);
  await boot(page);
  const results = await page.evaluate(async () => {
    const { model: m, hud } = window.__game;
    const { ARMY_RECIPES } = await import('/src/game/army-recipes.ts');
    const { makeBuilding } = await import('/src/game/model.ts');
    const { TROOP_KEYS, maxTroopLevel } = await import('/src/game/data.ts');
    const { superOriginal } = await import('/src/game/special-troops.ts');
    const { emptyArmy, emptySpells } = await import('/src/game/army.ts');
    const { recipeReviewView } = await import('/src/ui/recipe-review.ts');
    const initial = structuredClone(m.state),
      results = [];
    const eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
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
        const level = m.maxLevel(kind);
        if (level)
          for (let i = 0; i < (kind === 'camp' ? m.maxCount(kind) : 1); i++)
            m.state.buildings.push(makeBuilding(id++, kind, 10, 10, level));
      }
      m.state.army = { ...emptyArmy(), swordsman: 3 };
      m.state.spells = { ...emptySpells(), lightning: 1 };
      m.state.queue = [{ kind: 'giant', end: m.clock + 10000 }];
      m.state.spellQueue = [{ kind: 'heal', end: m.clock + 10000 }];
      m.state.troopLevels = Object.fromEntries(TROOP_KEYS.map((k) => [k, maxTroopLevel(k)]));
      m.state.superBoosts = {};
      for (const kind of TROOP_KEYS)
        if (recipe.army[kind] && superOriginal(kind))
          m.state.superBoosts[kind] = m.clock + 86400000;
      m.state.king = undefined;
      m.state.heroes = {};
      m.state.heroLineup = [];
      m.state.pets = { levels: {}, assigned: {} };
      hud.show('cookbook');
      hud.render();
      const review = recipeReviewView(m, recipe);
      const read = () => ({
        snapshot: m.currentArmyComposition('Current army'),
        queue: structuredClone(m.state.queue),
        spellQueue: structuredClone(m.state.spellQueue),
        gold: m.state.gold,
        elixir: m.state.elixir,
        dark: m.state.dark,
        gems: m.state.gems,
      });
      const before = read();
      const action = () =>
        document.querySelector<HTMLButtonElement>(`[data-action="recipe-use:${recipe.id}"]`)!;
      if (review.issue) {
        results.push({
          id: recipe.id,
          blocked: true,
          cancel: action().disabled,
          applied: eq(before, read()),
        });
        hud.closePanel();
        continue;
      }
      action().click();
      hud.render();
      const reviewOpened =
        !!document.querySelector('[data-panel="recipe-confirm"]') && eq(before, read());
      document.querySelector<HTMLButtonElement>('[data-action="recipe-confirm-cancel"]')!.click();
      hud.render();
      const cancelled = reviewOpened && eq(before, read()) && action() === document.activeElement;
      action().click();
      hud.render();
      document.querySelector<HTMLButtonElement>('[data-action="recipe-confirm-use"]')!.click();
      hud.render();
      const after = read();
      results.push({
        id: recipe.id,
        blocked: false,
        cancel: cancelled,
        applied:
          eq(m.state.army, recipe.army) &&
          eq(m.state.spells, recipe.spells) &&
          eq(after.snapshot.heroes ?? [], review.afterHeroes) &&
          !m.state.queue.length &&
          !m.state.spellQueue.length &&
          before.gold === after.gold &&
          before.elixir === after.elixir &&
          before.dark === after.dark &&
          before.gems === after.gems,
      });
      hud.closePanel();
    }
    return results;
  });
  expect(results).toHaveLength(37);
  expect(results.filter((r) => !r.cancel || !r.applied)).toEqual([]);
  mkdirSync(evidence, { recursive: true });
  writeFileSync(`${evidence}/action-audit.json`, JSON.stringify(results, null, 2));
});

test('live blocked and stale reviews cancel safely, and fixed actions fit notched portrait and landscape', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Safe-area override requires Chromium');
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
    ]) {
      const level = m.maxLevel(kind);
      if (level)
        for (let i = 0; i < (kind === 'camp' ? m.maxCount(kind) : 1); i++)
          m.state.buildings.push(makeBuilding(id++, kind, 10, 10, level));
    }
    m.state.army = { ...emptyArmy(), swordsman: 3 };
    m.state.spells = emptySpells();
    m.state.king = undefined;
    m.state.heroes = {};
    hud.show('cookbook');
    hud.render();
  });
  await page.setViewportSize({ width: 320, height: 568 });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send(
    'Emulation.setSafeAreaInsetsOverride' as never,
    { insets: { top: 59, bottom: 34, left: 0, right: 0 } } as never,
  );
  const useRecipe = page.locator('[data-action="recipe-use:EV_TH10_HotHogSummer"]');
  await useRecipe.click();
  const dialog = page.locator('[data-panel="recipe-confirm"]'),
    use = dialog.getByRole('button', { name: 'Use army', exact: true }),
    cancel = dialog.getByRole('button', { name: 'Cancel', exact: true }),
    close = dialog.getByRole('button', { name: 'Close dialog' });
  for (const control of [use, cancel, close]) await expect(control).toBeInViewport({ ratio: 1 });
  const before = await page.evaluate(() => structuredClone(window.__game.model.state.army));
  const castle = dialog.locator('.recipe-castle');
  await castle.locator('summary').click();
  await expect(castle).toHaveAttribute('open', '');
  for (const control of [use, cancel, close]) await expect(control).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Escape');
  await expect(useRecipe).toBeFocused();
  await useRecipe.click();
  await page.setViewportSize({ width: 568, height: 320 });
  await cdp.send(
    'Emulation.setSafeAreaInsetsOverride' as never,
    { insets: { top: 0, bottom: 21, left: 44, right: 44 } } as never,
  );
  for (const control of [use, cancel, close]) {
    await expect(control).toBeInViewport({ ratio: 1 });
    const box = await control.boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    for (const b of m.state.buildings) if (b.kind === 'camp') b.level = 1;
    hud.render();
  });
  await expect(use).toBeDisabled();
  await expect(dialog.locator('[data-review-state]')).toHaveAttribute(
    'data-review-state',
    'blocked',
  );
  await expect(dialog.locator('.recipe-review-blocked')).toContainText('Troops need 240 spaces');
  await cancel.click();
  await expect(page.locator('#recipe-heading-EV_TH10_HotHogSummer')).toBeFocused();
  expect(await page.evaluate(() => window.__game.model.state.army)).toEqual(before);
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    for (const b of m.state.buildings) if (b.kind === 'camp') b.level = m.maxLevel('camp');
    hud.render();
  });
  await useRecipe.click();
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.townhall!.level = 18;
    hud.render();
  });
  await expect(dialog.locator('[data-review-state]')).toHaveAttribute('data-review-state', 'stale');
  await expect(use).toBeDisabled();
  await expect(dialog.getByRole('heading', { name: 'Recipe no longer available' })).toBeVisible();
  await close.click();
  await expect(page.getByRole('tab', { name: 'Cookbook' })).toBeFocused();
  expect(await page.evaluate(() => window.__game.model.state.army)).toEqual(before);
});
