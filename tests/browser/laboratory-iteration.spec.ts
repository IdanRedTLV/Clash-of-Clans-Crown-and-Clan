import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

test.use({ reducedMotion: 'reduce' });
const evidence = 'output/ui-page-iterations/13-laboratory';

async function boot(page: Page) {
  await page.goto('/?lazyart');
  await page.waitForFunction(() => window.__game?.scene.artSettled);
  await expect(page.locator('#loading')).toBeHidden();
  if (await page.locator('[data-action="skip-tutorial"]').count())
    await page.locator('[data-action="skip-tutorial"]').click();
}

async function prepare(page: Page) {
  await page.evaluate(async () => {
    const { makeBuilding } = await import('/src/game/model.ts');
    const { model: m, scene, hud } = window.__game;
    scene.paused = true;
    m.state.buildings = [makeBuilding(1001, 'townhall', 20, 20, 18)];
    let id = 1010;
    for (const kind of [
      'laboratory',
      'barracks',
      'darkbarracks',
      'spellfactory',
      'darkspellfactory',
      'workshop',
      'elixirstorage',
      'darkstorage',
    ])
      m.state.buildings.push(makeBuilding(id++, kind, 10, 10, m.maxLevel(kind)));
    m.state.elixir = m.state.dark = 1e9;
    m.state.gems = 0;
    m.state.obstacles = [];
    m.state.decorations = [];
    m.state.magicItems = {};
    m.state.research = undefined;
    hud.show('research');
    hud.render();
  });
}

test('every research and hammer action charges the actual resource, advances the right item and respects derived troops', async ({
  page,
}) => {
  test.setTimeout(120000);
  await boot(page);
  await prepare(page);
  const result = await page.evaluate(async () => {
    const { isSpellKind } = await import('/src/game/data.ts');
    const { model: m, hud } = window.__game;
    const initial = structuredClone(m.state);
    const direct = Array.from(
      document.querySelectorAll<HTMLElement>('[data-research-state="ready"]'),
    ).map((el) => el.dataset.researchKind!);
    const derived = Array.from(document.querySelectorAll('[data-research-state="derived"]'));
    const invalidDerived = derived.filter(
      (el) => el.querySelector('button') || !el.textContent?.includes('Boost requires level'),
    ).length;
    const results = [];
    for (const kind of direct) {
      m.state = structuredClone(initial);
      const cost = m.researchCost(kind),
        currency = m.researchResource(kind),
        seconds = m.researchSeconds(kind);
      const before = m.state[currency],
        level = m.researchLevel(kind);
      const hammer = isSpellKind(kind) ? 'hammer-of-spells' : 'hammer-of-fighting';
      const book = isSpellKind(kind) ? 'book-of-spells' : 'book-of-fighting';
      m.state.magicItems = { [hammer]: 1, [book]: 1 };
      hud.render();
      const card = document.querySelector<HTMLElement>(`[data-research-kind="${kind}"]`)!;
      const action = card.querySelector<HTMLButtonElement>(
        `[data-action="research-start:${kind}"]`,
      )!;
      const priceOk =
        action.textContent!.includes(cost.toLocaleString('en-US')) &&
        action.getAttribute('aria-label')!.includes(currency === 'dark' ? 'Dark elixir' : 'Elixir');
      const statsOk =
        !!card.querySelector('.research-stats') && !/NaN|undefined|Infinity/.test(card.innerText);
      action.click();
      const started =
        m.state.research?.kind === kind &&
        m.state.research.end === m.clock + seconds * 1000 &&
        m.state[currency] === before - cost;
      hud.render();
      const active = document.querySelector<HTMLElement>(`[data-research-kind="${kind}"]`)!;
      const activeOk =
        active.dataset.researchState === 'active' &&
        !active.querySelector('[data-action^="hammer-research:"]') &&
        document.querySelector<HTMLButtonElement>('[data-action="research-finish"]')!.disabled;
      const complete = document.querySelector<HTMLButtonElement>('[data-action="book-research"]')!;
      const bookLabel = complete.textContent!.includes(
        isSpellKind(kind) ? 'Book of Spells' : 'Book of Fighting',
      );
      complete.click();
      const booked =
        !m.state.research && m.researchLevel(kind) === level + 1 && m.magicItemCount(book) === 0;
      m.state = structuredClone(initial);
      m.state.magicItems = { [hammer]: 1 };
      // A different active job must not prevent an eligible Hammer upgrade.
      m.state.research = { kind: kind === 'giant' ? 'archer' : 'giant', end: m.clock + 12340000 };
      const other = m.state.research.kind;
      hud.render();
      document.querySelector<HTMLButtonElement>(`[data-action="hammer-research:${kind}"]`)!.click();
      const hammered =
        m.researchLevel(kind) === level + 1 &&
        m.magicItemCount(hammer) === 0 &&
        m.state[currency] === before &&
        m.state.research?.kind === other;
      results.push({ kind, priceOk, statsOk, started, activeOk, bookLabel, booked, hammered });
    }
    return { results, invalidDerived, derivedCount: derived.length };
  });
  expect(result.derivedCount).toBe(17);
  expect(result.invalidDerived).toBe(0);
  expect(result.results).toHaveLength(58);
  expect(
    result.results.filter(({ kind, ...checks }) => Object.values(checks).some((ok) => !ok)),
  ).toEqual([]);
  mkdirSync(evidence, { recursive: true });
  writeFileSync(`${evidence}/action-audit.json`, JSON.stringify(result, null, 2));
});

test('filter, search, empty state, reset, passive quotes and Finish remain actionable without losing the catalog', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await boot(page);
  await prepare(page);
  const dialog = page.locator('[data-panel="research"]');
  const filter = dialog.getByRole('button', { name: 'Filter research' });
  await filter.click();
  const search = dialog.locator('#research-search');
  const family = dialog.locator('#research-family');
  await expect(search).toBeFocused();
  for (const value of ['elixir', 'dark', 'siege', 'super', 'spells']) {
    await family.selectOption(value);
    const cards = dialog.locator('[data-research-kind]:visible');
    expect(await cards.count()).toBeGreaterThan(0);
    expect(
      await cards.evaluateAll((els) =>
        els.every(
          (el) =>
            (el as HTMLElement).dataset.researchFamily ===
            document.querySelector<HTMLSelectElement>('#research-family')!.value,
        ),
      ),
    ).toBe(true);
  }
  await search.fill('Poison');
  await expect(dialog.locator('[data-research-kind]:visible')).toHaveCount(1);
  await expect(dialog.locator('[data-research-count]')).toContainText('Showing 1 of 75');
  await search.fill('no matching research');
  await expect(dialog.locator('.research-empty')).toBeVisible();
  await dialog.getByRole('button', { name: 'Reset research filters' }).click();
  await expect(dialog.locator('[data-research-kind]:visible')).toHaveCount(75);
  await search.fill('Barbarian');
  const start = dialog.locator('[data-action="research-start:swordsman"]');
  await expect(start).toBeEnabled();
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.elixir = 0;
    hud.updateLive();
  });
  await expect(start).toHaveClass(/stone/);
  await expect(start).toHaveAttribute('aria-description', 'Need 10,000 more Elixir');
  await expect(search).toHaveValue('Barbarian');
  await expect(dialog.locator('.research-wallet [data-resource="elixir"]')).toHaveText('0');
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.elixir = 10000;
    hud.updateLive();
  });
  await expect(start).toHaveClass(/green/);
  await start.click();
  const finish = dialog.locator('[data-action="research-finish"]');
  await expect(finish).toBeDisabled();
  await expect(dialog.locator('[data-research-finish-note]')).toContainText('Need');
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.gems = 100;
    hud.updateLive();
  });
  await expect(finish).toBeEnabled();
  await expect(dialog.locator('.research-wallet [data-resource="gems"]')).toHaveText('100');
  await finish.click();
  await expect(dialog.locator('[data-action="research-finish"]')).toHaveCount(0);
  expect(await page.evaluate(() => window.__game.model.researchLevel('swordsman'))).toBe(2);
  await expect(search).toHaveValue('Barbarian');
  await filter.click();
  await expect(search).toHaveCount(0);
  await expect(dialog.locator('[data-research-kind]:visible')).toHaveCount(75);
  await dialog.getByRole('button', { name: 'Close dialog' }).click();
  await expect(dialog).toHaveCount(0);
});

test('all research cards and controls fit six village states at five screen sizes', async ({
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
    await prepare(page);
    const samples = await page.evaluate(async () => {
      const { TROOP_KEYS, SPELL_KEYS, maxTroopLevel } = await import('/src/game/data.ts');
      const { maxSpellLevelFor } = await import('/src/game/spell-progression.ts');
      const { model: m, hud } = window.__game;
      const base = structuredClone(m.state);
      const data = [];
      for (const profile of ['funded', 'short', 'gated', 'items', 'storage', 'maximum']) {
        m.state = structuredClone(base);
        if (profile === 'gated') {
          m.townhall!.level = 3;
          m.state.buildings.filter((b) => b.kind !== 'townhall').forEach((b) => (b.level = 1));
        }
        if (profile === 'short' || profile === 'storage') m.state.elixir = m.state.dark = 0;
        if (profile === 'storage')
          m.state.buildings = m.state.buildings.filter((b) => !b.kind.endsWith('storage'));
        if (profile === 'storage' || profile === 'maximum') {
          m.state.troopLevels = Object.fromEntries(
            TROOP_KEYS.map((k) => [
              k,
              Math.max(1, maxTroopLevel(k) - Number(profile === 'storage')),
            ]),
          );
          m.state.spellLevels = Object.fromEntries(
            SPELL_KEYS.map((k) => [
              k,
              Math.max(1, maxSpellLevelFor(k) - Number(profile === 'storage')),
            ]),
          );
        }
        if (profile === 'items') {
          m.state.magicItems = {
            'hammer-of-fighting': 1,
            'hammer-of-spells': 1,
            'book-of-fighting': 1,
            'book-of-spells': 1,
          };
          m.state.research = { kind: 'giant', end: m.clock + 12340000 };
        }
        hud.show('research');
        hud.render();
        const panel = document.querySelector<HTMLElement>('[data-panel="research"]')!;
        const body = panel.querySelector<HTMLElement>('.research-body')!;
        const cards = Array.from(body.querySelectorAll<HTMLElement>('[data-research-kind]')).map(
          (card) => {
            const bounds = Array.from(card.querySelectorAll('button')).map((b) =>
              b.getBoundingClientRect(),
            );
            return {
              kind: card.dataset.researchKind,
              state: card.dataset.researchState,
              overflow: card.scrollWidth > card.clientWidth + 2,
              overlap: bounds.some((r, i) =>
                bounds
                  .slice(i + 1)
                  .some(
                    (s) =>
                      Math.min(r.right, s.right) - Math.max(r.left, s.left) > 1 &&
                      Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top) > 1,
                  ),
              ),
            };
          },
        );
        const controls = Array.from(panel.querySelectorAll<HTMLButtonElement>('button')).map(
          (el) => {
            el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            const r = el.getBoundingClientRect(),
              p = panel.getBoundingClientRect();
            return {
              action: el.dataset.action,
              width: r.width,
              height: r.height,
              fit:
                r.left >= p.left - 1 &&
                r.right <= p.right + 1 &&
                r.top >= p.top - 1 &&
                r.bottom <= p.bottom + 1,
              hit:
                el.disabled ||
                el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)),
            };
          },
        );
        data.push({ profile, cards, controls, overflow: body.scrollWidth > body.clientWidth + 2 });
        hud.closePanel();
      }
      return data;
    });
    for (const sample of samples) {
      expect(sample.cards).toHaveLength(75);
      expect(sample.cards.filter((c) => c.overflow || c.overlap)).toEqual([]);
      expect(
        sample.controls.filter((c) => c.width < 44 || c.height < 44 || !c.fit || !c.hit),
      ).toEqual([]);
      expect(sample.overflow).toBe(false);
      expect(sample.cards.filter((c) => c.state === 'derived')).toHaveLength(17);
    }
    audit.push({ width, height, samples });
  }
  mkdirSync(evidence, { recursive: true });
  writeFileSync(`${evidence}/regression-audit.json`, JSON.stringify(audit, null, 2));
});

test('spell research jumps to the intended item and Back and Filter remain reachable with a cutout', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Safe-area override requires Chromium');
  const session = await page.context().newCDPSession(page);
  await boot(page);
  await prepare(page);
  await page.evaluate(() => {
    const { hud } = window.__game;
    hud.closePanel();
    hud.inspectedSpell = 'poison';
    hud.show('spell-info');
    hud.render();
  });
  await page.setViewportSize({ width: 320, height: 568 });
  await session.send(
    'Emulation.setSafeAreaInsetsOverride' as never,
    {
      insets: { top: 59, bottom: 34, left: 0, right: 0 },
    } as never,
  );
  await page.locator('[data-action="research-view:poison"]').click();
  const dialog = page.locator('[data-panel="research"]');
  const heading = dialog.locator('[data-research-kind="poison"] h3');
  await expect(heading).toBeFocused();
  await expect(heading).toBeInViewport();
  const title = dialog.locator('#modal-title');
  const titleLines = await title.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getClientRects().length;
  });
  expect(titleLines).toBe(1);
  for (const action of ['panel-back', 'research-filter', 'close']) {
    const button = dialog.locator(`[data-action="${action}"]`);
    await expect(button).toBeInViewport({ ratio: 1 });
    const bounds = await button.boundingBox();
    expect(bounds!.width).toBeGreaterThanOrEqual(44);
    expect(bounds!.height).toBeGreaterThanOrEqual(44);
  }
  await dialog.locator('[data-action="research-filter"]').click();
  await expect(dialog.locator('#research-search')).toBeFocused();
  await dialog.locator('[data-action="panel-back"]').click();
  await expect(page.locator('[data-panel="spell-info"]')).toBeVisible();
  await expect(page.locator('[data-action="research-view:poison"]')).toBeFocused();
});
