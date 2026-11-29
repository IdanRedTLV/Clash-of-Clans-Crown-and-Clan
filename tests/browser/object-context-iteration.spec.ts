import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  reducedMotion: 'reduce',
});
const evidence = 'output/ui-page-iterations/06-objects';
const sizes = [
  [390, 844],
  [320, 568],
  [568, 320],
  [844, 390],
  [1440, 960],
];
async function boot(page: Page) {
  await page.goto('/?lazyart');
  await page.waitForFunction(() => window.__game?.scene.artSettled);
  await expect(page.locator('#loading')).toBeHidden();
  if (await page.locator('[data-action="skip-tutorial"]').count())
    await page.locator('[data-action="skip-tutorial"]').tap();
}
test('all obstacle and decoration states fit and expose the correct actions at five viewport sizes', async ({
  page,
}) => {
  test.setTimeout(120000);
  await boot(page);
  const observations = [];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    const samples = await page.evaluate(async () => {
      const { OBSTACLES } = await import('/src/game/obstacles.ts');
      const { DECORATIONS } = await import('/src/game/decorations.ts');
      const { model: m, hud, scene } = window.__game;
      scene.paused = true;
      const original = structuredClone(m.state),
        base = structuredClone(m.state),
        center = { x: m.townhall!.x + 4, y: m.townhall!.y + 4 };
      const results = [];
      let id = 9000;
      for (const [type, kinds, states] of [
        [
          'obstacle',
          Object.keys(OBSTACLES),
          ['fixed', 'shovel', 'movable', 'short', 'storage', 'clearing', 'clearing-short'],
        ],
        ['decoration', Object.keys(DECORATIONS), ['placed', 'confirm']],
      ] as const) {
        for (const kind of kinds)
          for (const state of states) {
            m.cancel();
            m.state = structuredClone(base);
            m.townhall!.level = state === 'storage' ? 2 : 18;
            m.state.gold =
              m.state.elixir =
              m.state.dark =
                state === 'short' || state === 'storage' ? 0 : 1000000;
            m.state.gems = state === 'clearing-short' ? 0 : 250;
            const object = { id: id++, kind, ...center };
            if (type === 'obstacle') {
              const d = OBSTACLES[kind];
              const o = {
                ...object,
                ...(state === 'movable' || state.startsWith('clearing')
                  ? { movable: true as const }
                  : {}),
                ...(state.startsWith('clearing')
                  ? { removeStart: m.clock - d.seconds * 250, removeEnd: m.clock + d.seconds * 750 }
                  : {}),
              };
              if (state === 'shovel' || state.startsWith('clearing'))
                m.addMagicItem('shovel-of-obstacles', 2);
              m.state.obstacles = [o];
              m.selected = -o.id;
              hud.render();
            } else {
              m.state.decorations = [object];
              if (DECORATIONS[kind].max > 1) m.state.stashedDecorations = { [kind]: 1 };
              m.selectDecoration(object.id);
              hud.render();
              if (state === 'confirm') hud.action('decoration-stash:' + object.id);
            }
            const card = document.querySelector<HTMLElement>('.world-object-context')!;
            const box = card.getBoundingClientRect();
            const issues: string[] = [];
            const text = card.textContent!;
            const controls = [...card.querySelectorAll<HTMLButtonElement>('button')].map((b) => {
              const initial = b.getBoundingClientRect();
              if (initial.bottom > box.bottom || initial.top < box.top)
                b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
              const r = b.getBoundingClientRect(),
                hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
              if (
                r.width < 43.5 ||
                r.height < 43.5 ||
                r.left < box.left - 1 ||
                r.right > box.right + 1 ||
                r.top < box.top - 1 ||
                r.bottom > box.bottom + 1 ||
                b.scrollWidth > b.clientWidth + 1 ||
                (!b.disabled && !b.contains(hit))
              )
                issues.push('unreachable ' + b.dataset.action);
              return {
                action: b.dataset.action,
                enabled: !b.disabled,
                width: r.width,
                height: r.height,
                hit: b.contains(hit),
                text: b.innerText,
              };
            });
            card.scrollTop = 0;
            if (
              box.left < 0 ||
              box.right > innerWidth + 1 ||
              box.top < 0 ||
              box.bottom > innerHeight + 1 ||
              card.scrollWidth > card.clientWidth + 1
            )
              issues.push('card overflow');
            for (const el of card.querySelectorAll<HTMLElement>(
              '.context-info,.object-confirmation-copy',
            )) {
              const r = el.getBoundingClientRect();
              if (
                r.left < box.left - 1 ||
                r.right > box.right + 1 ||
                el.scrollWidth > el.clientWidth + 1
              )
                issues.push('copy overflow');
            }
            if (type === 'obstacle') {
              const d = OBSTACLES[kind],
                o = m.selectedObstacle!;
              const remove = card.querySelector<HTMLButtonElement>(
                '[data-action^="obstacle-remove:"]',
              );
              const finish = card.querySelector<HTMLButtonElement>('[data-obstacle-finish]');
              const cancel = card.querySelector<HTMLButtonElement>(
                '[data-action^="obstacle-cancel:"]',
              );
              const shovel = card.querySelector<HTMLButtonElement>(
                '[data-action^="obstacle-shovel:"]',
              );
              const move = card.querySelector<HTMLButtonElement>('[data-action^="obstacle-move:"]');
              if (
                !text.includes(d.name) ||
                !text.includes('No builder needed') ||
                !text.includes(`${d.size}×${d.size}`)
              )
                issues.push('object information');
              const reward =
                d.loot === 'gems'
                  ? d.lootCount === undefined
                    ? 'Possible gem reward'
                    : `${d.lootCount} gems when cleared`
                  : 'No gem reward';
              if (!text.includes(reward)) issues.push('reward');
              if (o.removeEnd) {
                const cost = m.finishCost({ upgradeEnd: o.removeEnd });
                if (
                  !finish ||
                  finish.disabled !== m.state.gems < cost ||
                  !cancel ||
                  !cancel.innerText.includes(d.cost.toLocaleString('en-US')) ||
                  move ||
                  shovel ||
                  remove ||
                  !card.querySelector('[data-obstacle-progress]')
                )
                  issues.push('clearing controls');
              } else {
                const afford = m.state[d.resource] >= d.cost,
                  storage = !afford && d.cost > m.resourceCap(d.resource);
                const expected = afford ? 'ready' : storage ? 'storage' : 'short';
                if (
                  !remove ||
                  remove.disabled !== storage ||
                  remove.dataset.quoteState !== expected ||
                  !remove.innerText.includes(d.cost.toLocaleString('en-US'))
                )
                  issues.push('removal quote');
                if (
                  !!move !== !!o.movable ||
                  !!shovel !== (!o.movable && m.magicItemCount('shovel-of-obstacles') > 0) ||
                  finish ||
                  cancel
                )
                  issues.push('movement or shovel state');
              }
            } else {
              const d = DECORATIONS[kind];
              if (!text.includes(d.name)) issues.push('decoration name');
              if (state === 'confirm') {
                if (
                  !card.querySelector('.object-confirmation-copy') ||
                  !text.includes('placed again at no cost') ||
                  !card.querySelector('[data-action^="decoration-stash-confirm:"]') ||
                  card.querySelector('[data-action^="decoration-move:"]')
                )
                  issues.push('stash review');
              } else if (
                !text.includes(`Owned ${m.decorationCount(kind)}/${d.max}`) ||
                !card.querySelector('[data-action^="decoration-move:"]') ||
                !card.querySelector('[data-action^="decoration-stash:"]')
              )
                issues.push('decoration actions');
            }
            results.push({ type, kind, state, issues, controls });
          }
      }
      m.state = original;
      m.cancel();
      hud.render();
      return results;
    });
    expect(samples).toHaveLength(185);
    expect(
      samples.filter((s) => s.issues.length),
      `${width}×${height}`,
    ).toEqual([]);
    observations.push({ width, height, samples });
  }
  mkdirSync(evidence, { recursive: true });
  writeFileSync(`${evidence}/verified-objects.json`, JSON.stringify(observations, null, 2));
});

test('obstacle offers return to the selection, cancel refunds, and an unavailable shovel becomes an actual move', async ({
  page,
}) => {
  await page.clock.setFixedTime(Date.now());
  await boot(page);
  const setup = await page.evaluate(async () => {
    const { OBSTACLES } = await import('/src/game/obstacles.ts');
    const { model: m, hud } = window.__game;
    const o = m.obstacles.find((x) => OBSTACLES[x.kind].resource === 'elixir')!;
    m.state.elixir = 0;
    m.state.gems = 500;
    m.state.buildings
      .filter((b) => b.kind !== 'builder' && b.kind !== 'wall')
      .slice(0, m.builders)
      .forEach((b) => {
        b.upgradeStart = m.clock;
        b.upgradeEnd = m.clock + 3600000;
      });
    m.selected = -o.id;
    hud.render();
    return { id: o.id, cost: OBSTACLES[o.kind].cost, busy: m.busy };
  });
  const card = page.locator('.world-object-context');
  const remove = card.locator(`[data-action="obstacle-remove:${setup.id}"]`);
  await expect(remove).toHaveAttribute('data-quote-state', 'short');
  await expect(remove).toBeEnabled();
  await remove.tap();
  await expect(page.locator('.shortfall-body')).toBeVisible();
  await page.locator('.shortfall-body [data-action="close"]').tap();
  await expect(card).toHaveAttribute('data-anchor', String(-setup.id));
  await remove.tap();
  await page.locator('[data-action="shortfall-buy"]').tap();
  await expect(card).toHaveAttribute('data-object-state', 'clearing');
  expect(await page.evaluate(() => window.__game.model.busy)).toBe(setup.busy);
  await expect(card.locator(`[data-action="obstacle-cancel:${setup.id}"]`)).toContainText(`Refund`);
  await card.locator(`[data-action="obstacle-cancel:${setup.id}"]`).tap();
  expect(await page.evaluate(() => window.__game.model.state.elixir)).toBe(setup.cost);
  await expect(card).toHaveAttribute('data-object-state', 'fixed');
  await expect(card).toContainText('Shovel needed to move');
  await page.evaluate(() => {
    const m = window.__game.model;
    m.addMagicItem('shovel-of-obstacles', 1);
    m.changed();
  });
  await card.locator(`[data-action="obstacle-shovel:${setup.id}"]`).tap();
  await expect(card).toHaveAttribute('data-object-state', 'movable');
  await expect(card.locator(`[data-action="obstacle-move:${setup.id}"]`)).toBeFocused();
  expect(await page.evaluate(() => window.__game.model.magicItemCount('shovel-of-obstacles'))).toBe(
    0,
  );
  await card.locator(`[data-action="obstacle-move:${setup.id}"]`).tap();
  await expect(page.locator('.placement-banner')).toContainText('Move');
  await page.getByRole('button', { name: 'Cancel moving' }).tap();
  expect(
    await page.evaluate(
      (id) => window.__game.model.obstacles.find((o) => o.id === id)!.movable,
      setup.id,
    ),
  ).toBe(true);
});

test('live clearing finish quote follows progress and gem availability without rebuilding the card', async ({
  page,
}) => {
  await page.clock.setFixedTime(Date.now());
  await boot(page);
  const id = await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    // Older imported timers are allowed to outlast the short current clearing quotes.
    // Use one to exercise changing gem prices as a real elapsed timer advances.
    const o = {
      id: 98765,
      kind: 'bonus-gembox',
      x: 0,
      y: 20,
      removeStart: m.clock,
      removeEnd: m.clock + 7200000,
    };
    m.state.obstacles = [o];
    m.state.gems = 0;
    m.selected = -o.id;
    hud.render();
    return o.id;
  });
  const finish = page.locator(`[data-action="obstacle-finish:${id}"]`);
  const card = page.locator('.world-object-context');
  const priceBefore = Number(await finish.locator('[data-obstacle-finish-price]').innerText());
  await expect(finish).toBeDisabled();
  await expect(finish).toContainText('Need gems');
  await expect(card).toContainText('25 gems when cleared');
  await finish.evaluate((el) => el.setAttribute('data-kept', 'true'));
  const price = await page.evaluate((id) => {
    const { model: m, hud } = window.__game;
    const o = m.obstacles.find((x) => x.id === id)!;
    // Advance the model clock within this running job; the job remains active.
    m.tick(o.removeStart! + 3600000);
    const cost = m.finishCost({ upgradeEnd: o.removeEnd });
    m.state.gems = cost;
    hud.updateLive();
    return cost;
  }, id);
  expect(price).toBeLessThan(priceBefore);
  await expect(finish).toHaveAttribute('data-kept', 'true');
  await expect(finish.locator('[data-obstacle-finish-price]')).toHaveText(String(price));
  await expect(card.locator('progress')).toHaveAttribute('value', '50');
  await expect(finish).toBeEnabled();
  await finish.tap();
  await expect(card).toHaveCount(0);
  expect(
    await page.evaluate(
      (id) => ({
        exists: window.__game.model.obstacles.some((o) => o.id === id),
        gems: window.__game.model.state.gems,
      }),
      id,
    ),
  ).toEqual({ exists: false, gems: 25 });
});

test('stash confirmation wraps, cancels with Escape or Close, and never spends or stashes the wrong decoration', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await boot(page);
  const before = await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.decorations = [
      { id: 9901, kind: 'pekka-statue', x: 0, y: 20 },
      { id: 9902, kind: 'torch', x: 0, y: 23 },
    ];
    m.selectDecoration(9901);
    hud.render();
    return { gold: m.state.gold, elixir: m.state.elixir, gems: m.state.gems };
  });
  const card = page.locator('.decoration-context');
  const stash = card.locator('[data-action="decoration-stash:9901"]');
  await stash.tap();
  await expect(card).toHaveAttribute('data-object-state', 'confirm-stash');
  await expect(card.locator('.object-confirmation-copy')).toContainText('Statue of P.E.K.K.A');
  await expect(card.locator('[data-action="decoration-stash-cancel"]')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(card).toHaveAttribute('data-object-state', 'placed');
  await expect(stash).toBeFocused();
  await stash.tap();
  await card.getByRole('button', { name: 'Close decoration' }).tap();
  await expect(card).toHaveCount(0);
  await page.evaluate(() => window.__game.model.selectDecoration(9901));
  await expect(card).toHaveAttribute('data-object-state', 'placed');
  await stash.tap();
  await page.evaluate(() => window.__game.model.selectDecoration(9902));
  await expect(card).toHaveAttribute('data-object-state', 'placed');
  await page.evaluate(() => window.__game.model.selectDecoration(9901));
  await expect(card).toHaveAttribute('data-object-state', 'placed');
  await stash.tap();
  await card.locator('[data-action="decoration-stash-confirm:9901"]').tap();
  await expect(card).toHaveCount(0);
  expect(
    await page.evaluate(() => {
      const m = window.__game.model;
      return {
        gold: m.state.gold,
        elixir: m.state.elixir,
        gems: m.state.gems,
        stored: m.stashedDecorations,
        placed: m.decorations.map((d) => d.id),
        owned: m.decorationCount('pekka-statue'),
      };
    }),
  ).toEqual({ ...before, stored: { 'pekka-statue': 1 }, placed: [9902], owned: 1 });
});

test('long confirmation and obstacle clearing stay inside simulated safe areas', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Safe-area emulation uses Chromium CDP.');
  for (const { width, height, insets } of [
    { width: 390, height: 844, insets: { top: 59, left: 0, right: 0, bottom: 34 } },
    { width: 568, height: 320, insets: { top: 0, left: 59, right: 59, bottom: 21 } },
  ]) {
    await page.setViewportSize({ width, height });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets } as never);
    await boot(page);
    await page.evaluate(() => {
      const { model: m, hud } = window.__game;
      m.state.decorations = [{ id: 9901, kind: 'pekka-statue', x: 0, y: 20 }];
      m.selectDecoration(9901);
      hud.render();
    });
    const card = page.locator('.world-object-context');
    await card.locator('[data-action="decoration-stash:9901"]').tap();
    const safe = () =>
      card.evaluate((el, insets) => {
        const r = el.getBoundingClientRect();
        return (
          r.left >= insets.left - 1 &&
          r.right <= innerWidth - insets.right + 1 &&
          r.top >= insets.top - 1 &&
          r.bottom <= innerHeight - insets.bottom + 1
        );
      }, insets);
    expect(await safe()).toBe(true);
    await card.locator('[data-action="cancel"]').tap();
    await page.evaluate(() => {
      const { model: m, hud } = window.__game;
      const o = {
        id: 98765,
        kind: 'bonus-gembox',
        x: 0,
        y: 23,
        removeStart: m.clock,
        removeEnd: m.clock + 30000,
      };
      m.state.obstacles = [o];
      m.selected = -o.id;
      hud.render();
    });
    expect(await safe()).toBe(true);
    await card.locator('[data-action="cancel"]').tap();
    await cdp.detach();
  }
});
