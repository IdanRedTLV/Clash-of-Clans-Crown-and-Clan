import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { openShopWithClearGround } from './shop-fixture';

const evidence = 'output/ui-page-iterations/07-placement';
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

test('every single-object placement banner has a reachable Cancel, correct quote and footprint feedback', async ({
  page,
}) => {
  test.setTimeout(120000);
  await boot(page);
  const observations = [];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    const result = await page.evaluate(async () => {
      const { BUILDINGS, buildPrice, needsBuilder } = await import('/src/game/data.ts');
      const { makeBuilding } = await import('/src/game/model.ts');
      const { DECORATIONS } = await import('/src/game/decorations.ts');
      const { OBSTACLES } = await import('/src/game/obstacles.ts');
      const { GEM_TEXTS } = await import('/src/game/gem-costs.ts');
      const { isMergedKind } = await import('/src/game/native-merges.ts');
      const { model: m, scene, hud } = window.__game;
      const original = structuredClone(m.state);
      scene.paused = true;
      const cases = [];
      const format = (v: number) => v.toLocaleString('en-US');
      for (const [category, keys, modes] of [
        ['building', Object.keys(BUILDINGS), ['buy', 'move']],
        ['decoration', Object.keys(DECORATIONS), ['buy', 'stash', 'move']],
        ['obstacle', Object.keys(OBSTACLES), ['move']],
      ] as const) {
        for (const kind of keys)
          for (const mode of modes) {
            m.cancel();
            m.state = structuredClone(original);
            m.state.buildings = [
              makeBuilding(1, 'townhall', 20, 20, 18),
              makeBuilding(2, 'builder', 27, 27),
            ];
            m.state.obstacles = [];
            m.state.decorations = [];
            m.state.stashedDecorations = {};
            m.state.gold = m.state.elixir = m.state.dark = m.state.gems = 1_000_000_000;
            m.state.xp = 100_000_000;
            let name: string, size: number, price: { resource: string; cost: number } | undefined;
            let canPlace: (x: number, y: number) => boolean;
            let ready = true;
            if (category === 'building') {
              const d = BUILDINGS[kind];
              name = d.name;
              size = d.size;
              m.placement = kind;
              if (mode === 'move') {
                if (kind === 'townhall') m.state.buildings[0].x = m.state.buildings[0].y = 12;
                else m.state.buildings.push(makeBuilding(9000, kind, 12, 12));
                m.moving = kind === 'townhall' ? 1 : 9000;
              } else {
                price = buildPrice(kind, m.countOf(kind));
                ready =
                  !isMergedKind(kind) &&
                  m.countOf(kind) < m.maxCount(kind) &&
                  (!needsBuilder(kind) || m.busy < m.builders);
              }
              canPlace = (x, y) => m.canPlace(kind, x, y, m.moving ?? undefined);
            } else if (category === 'decoration') {
              const d = DECORATIONS[kind];
              name = d.name;
              size = d.size;
              m.decorationPlacement = kind;
              if (mode === 'move') {
                m.state.decorations = [{ id: 9000, kind, x: 12, y: 12 }];
                m.movingDecoration = 9000;
              } else if (mode === 'stash') m.state.stashedDecorations = { [kind]: 1 };
              else price = d;
              canPlace = (x, y) =>
                m.canPlaceDecoration(kind, x, y, m.movingDecoration ?? undefined);
            } else {
              const d = OBSTACLES[kind];
              name = d.name;
              size = d.size;
              m.state.obstacles = [{ id: 9000, kind, x: 12, y: 12, movable: true }];
              m.movingObstacle = 9000;
              canPlace = (x, y) => m.canPlaceObstacle(9000, x, y);
            }
            const quote =
              mode === 'move'
                ? 'Free move'
                : mode === 'stash'
                  ? 'Free from stash'
                  : `${format(price!.cost)} ${price!.resource === 'gems' ? 'Gems' : GEM_TEXTS[price!.resource]}${kind === 'wall' ? ' each' : ' on placement'}`;
            for (const [status, x, y] of [
              ['clear', 7, 7],
              ['occupied', 27, 27],
              ['edge', -1, 1],
            ] as const) {
              scene.keyCursor = { x, y };
              hud.render();
              const card = document.querySelector<HTMLElement>('.placement-banner')!;
              const button = card.querySelector('button')!;
              const label = card.querySelector<HTMLElement>('.placement-status')!;
              const r = card.getBoundingClientRect(),
                b = button.getBoundingClientRect();
              const overlaps = Array.from(document.querySelectorAll('#hud button'))
                .filter((el) => {
                  const a = el.getBoundingClientRect();
                  return (
                    a.width &&
                    a.height &&
                    r.left < a.right - 0.5 &&
                    r.right > a.left + 0.5 &&
                    r.top < a.bottom - 0.5 &&
                    r.bottom > a.top + 0.5
                  );
                })
                .map((el) => el.getAttribute('data-action'));
              const target = scene.placementTarget()!;
              cases.push({
                category,
                kind,
                mode,
                status,
                model: canPlace(x, y),
                valid: target.valid,
                issue: target.issue,
                size: target.size,
                expectedSize: size,
                modeLabel: card.dataset.placementMode,
                title: card.querySelector('b')!.textContent,
                expectedTitle: `${mode === 'move' ? 'Move' : 'Place'} ${name}`,
                quote: card.querySelector('.placement-quote')!.textContent,
                expectedQuote: `${size}×${size} ${size === 1 ? 'tile' : 'tiles'} · ${quote}`,
                ready,
                state: label.dataset.placementState,
                message: label.textContent,
                fit:
                  r.left >= 0 &&
                  r.right <= innerWidth &&
                  r.top >= 0 &&
                  r.bottom <= innerHeight &&
                  card.scrollWidth <= card.clientWidth + 2 &&
                  card.scrollHeight <= card.clientHeight + 2 &&
                  b.left >= r.left &&
                  b.right <= r.right,
                touch: b.width >= 44 && b.height >= 44,
                hit: button.contains(
                  document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2),
                ),
                overlaps,
              });
            }
          }
      }
      m.cancel();
      m.state = original;
      scene.keyCursor = null;
      scene.paused = false;
      hud.render();
      return cases;
    });
    observations.push({ width, height, cases: result });
    const bad = result.filter(
      (row) =>
        !row.fit ||
        !row.touch ||
        !row.hit ||
        row.overlaps.length ||
        row.valid !== row.model ||
        row.size !== row.expectedSize ||
        row.title !== row.expectedTitle ||
        row.quote !== row.expectedQuote ||
        row.modeLabel !== row.mode ||
        (row.status === 'edge'
          ? row.issue !== 'edge' || !row.message?.startsWith('Outside')
          : row.status === 'occupied'
            ? row.issue !== 'occupied' || !row.message?.startsWith('Space blocked')
            : row.issue !== null ||
              (row.ready
                ? row.state !== 'clear' || !row.message?.includes('Enter to place')
                : row.state !== 'blocked')),
    );
    expect(
      bad,
      `${width}×${height}: every placement control fits and agrees with the model`,
    ).toEqual([]);
  }
  mkdirSync(evidence, { recursive: true });
  writeFileSync(`${evidence}/verified-placement.json`, JSON.stringify(observations, null, 2));
});

async function mapPoint(page: Page, valid: boolean) {
  const point = await page.evaluate((valid) => {
    const { model: m, scene } = window.__game;
    for (let y = 130; y < innerHeight - 110; y += 8)
      for (let x = 120; x < innerWidth - 120; x += 8) {
        if (document.elementFromPoint(x, y) !== scene.game.canvas) continue;
        const g = scene.gridAtScreen(x, y),
          tx = Math.floor(g.x),
          ty = Math.floor(g.y);
        if (
          m.canPlace(m.placement!, tx, ty, m.moving ?? undefined) === valid &&
          tx >= 2 &&
          ty >= 2 &&
          tx + 3 <= 46 &&
          ty + 3 <= 46
        )
          return { x, y };
      }
  }, valid);
  expect(point).toBeDefined();
  return point!;
}

test('Shop pickup shows invalid, clear and live purchase feedback and charges only on a successful drop', async ({
  page,
}) => {
  await openShopWithClearGround(page);
  await page.locator('[data-action="build:goldmine"]').click();
  const banner = page.locator('.placement-banner');
  await expect(banner).toContainText('3×3 tiles · 150 Elixir on placement');
  const status = banner.locator('.placement-status');
  await status.evaluate((el) => (el.dataset.testLive = 'yes'));
  const occupied = await mapPoint(page, false);
  await page.mouse.move(occupied.x, occupied.y);
  await expect(status).toContainText('Space blocked');
  await page.mouse.click(occupied.x, occupied.y);
  await expect(page.locator('#toast')).toContainText('Choose a clear space');
  await expect
    .poll(() =>
      page.evaluate(() => {
        const toast = document.querySelector('#toast')!.getBoundingClientRect();
        const banner = document.querySelector('.placement-banner')!.getBoundingClientRect();
        return (
          toast.right <= banner.left ||
          toast.left >= banner.right ||
          toast.bottom <= banner.top ||
          toast.top >= banner.bottom
        );
      }),
    )
    .toBe(true);
  expect(await page.evaluate(() => window.__game.model.state.elixir)).toBe(500000);
  const clear = await mapPoint(page, true);
  await page.mouse.move(clear.x, clear.y);
  await expect(status).toHaveAttribute('data-placement-state', 'clear');
  await expect(status).toHaveAttribute('data-test-live', 'yes');
  await page.evaluate(() => {
    const m = window.__game.model;
    m.state.elixir = 0;
    m.changed(true);
  });
  await expect(status).toContainText('Need Elixir to build');
  await page.mouse.click(clear.x, clear.y);
  await expect(banner).toBeVisible();
  expect(await page.evaluate(() => window.__game.model.state.buildings.length)).toBe(2);
  await page.evaluate(() => {
    const m = window.__game.model;
    m.state.elixir = 500000;
    m.changed(true);
  });
  await expect(status).toHaveAttribute('data-placement-state', 'clear');
  await page.screenshot({ path: `${evidence}/funded-placement.png` });
  await page.mouse.click(clear.x, clear.y);
  await expect(banner).toHaveCount(0);
  expect(
    await page.evaluate(() => ({
      elixir: window.__game.model.state.elixir,
      count: window.__game.model.state.buildings.length,
    })),
  ).toEqual({ elixir: 499850, count: 3 });
});

test('floating placement confirmation uses the ghost tile, respects live funds, and becomes inert when dismissed', async ({
  page,
}, info) => {
  await openShopWithClearGround(page);
  await page.locator('[data-action="build:goldmine"]').click();
  const floating = page.locator('#canvas-place-actions');
  const confirm = floating.getByRole('button', { name: 'Place here' });
  const discard = floating.getByRole('button', { name: 'Discard placement' });
  const occupied = await mapPoint(page, false);
  await page.mouse.move(occupied.x, occupied.y);
  await expect(confirm).toBeVisible();
  await expect(confirm).toBeDisabled();
  const clear = await mapPoint(page, true);
  await page.mouse.move(clear.x, clear.y);
  await expect(confirm).toBeEnabled();
  const tile = await page.evaluate(() => {
    const { x, y } = window.__game.scene.placementTarget()!;
    return { x, y };
  });
  await page.evaluate(() => {
    const m = window.__game.model;
    m.state.elixir = 0;
    m.changed(true);
  });
  await expect(confirm).toBeDisabled();
  expect(await page.evaluate(() => window.__game.model.state.buildings.length)).toBe(2);
  await page.evaluate(() => {
    const m = window.__game.model;
    m.state.elixir = 500000;
    m.changed(true);
  });
  await expect(confirm).toBeEnabled();
  await expect(confirm).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: info.outputPath('floating-confirm.png') });
  await confirm.click();
  await expect(floating).toBeHidden();
  const committed = await page.evaluate(() => {
    const { model: m } = window.__game;
    const b = m.state.buildings.find((b) => b.kind === 'goldmine')!;
    return { x: b.x, y: b.y, elixir: m.state.elixir, count: m.state.buildings.length };
  });
  expect(committed).toEqual({ ...tile, elixir: 499850, count: 3 });

  // Move the new mine for free, then discard rather than committing its ghost.
  await page.locator('.selected-building [data-action^="move:"]').click();
  const next = await mapPoint(page, true);
  await page.mouse.move(next.x, next.y);
  await expect(discard).toBeVisible();
  await discard.click();
  await expect(floating).toBeHidden();
  await page.evaluate(() =>
    document.querySelector<HTMLButtonElement>('#canvas-place-actions .confirm')!.click(),
  );
  expect(
    await page.evaluate(() => {
      const m = window.__game.model;
      const b = m.state.buildings.find((b) => b.kind === 'goldmine')!;
      return { x: b.x, y: b.y, elixir: m.state.elixir, count: m.state.buildings.length };
    }),
  ).toEqual(committed);
});

test('floating placement actions never cover the instruction or fixed controls across five screen sizes', async ({
  page,
}, info) => {
  await openShopWithClearGround(page);
  await page.locator('[data-action="build:goldmine"]').click();
  const samples = [];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    const rows = await page.evaluate(() => {
      const { model: m, scene } = window.__game;
      const candidates = [];
      for (let x = 2; x < 44; x++)
        for (let y = 2; y < 44; y++) {
          if (!m.canPlace('goldmine', x, y)) continue;
          const p = scene.screenFor(x + 3, y + 3);
          if (p.x > 0 && p.x < innerWidth && p.y > 0 && p.y < innerHeight)
            candidates.push({ x, y, p });
        }
      const rows = [],
        visited = new Set<string>();
      for (const x of [0.2, 0.5, 0.8])
        for (const y of [0.22, 0.5, 0.8]) {
          const aim = candidates.reduce((best, candidate) => {
            const distance = (p: { x: number; y: number }) =>
              Math.hypot(p.x - innerWidth * x, p.y - innerHeight * y);
            return !best || distance(candidate.p) < distance(best.p) ? candidate : best;
          }, undefined);
          if (!aim || visited.has(`${aim.x}:${aim.y}`)) continue;
          visited.add(`${aim.x}:${aim.y}`);
          scene.keyCursor = { x: aim.x, y: aim.y };
          scene.drawOverlay(performance.now());
          const floating = document.querySelector<HTMLElement>('#canvas-place-actions')!;
          const box = floating.getBoundingClientRect();
          const blockers = [...document.querySelectorAll('#hud button, .placement-banner')].flatMap(
            (el) => {
              const r = el.getBoundingClientRect();
              if (!r.width || !r.height) return [];
              return box.left < r.right &&
                box.right > r.left &&
                box.top < r.bottom &&
                box.bottom > r.top
                ? [el.getAttribute('data-action') ?? el.className]
                : [];
            },
          );
          const usable = [...floating.querySelectorAll('button')].every((el) => {
            const r = el.getBoundingClientRect();
            return (
              r.width >= 44 &&
              r.height >= 44 &&
              el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
            );
          });
          rows.push({
            aim: { x: aim.x, y: aim.y },
            visible: !floating.hidden,
            blockers,
            usable,
            fit:
              box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight,
          });
        }
      return rows;
    });
    expect(rows.length).toBeGreaterThan(0);
    expect(
      rows.filter((row) => !row.visible || !row.usable || !row.fit || row.blockers.length),
      `${width}×${height} floating actions`,
    ).toEqual([]);
    samples.push({ width, height, rows });
    await page.screenshot({ path: info.outputPath(`placement-${width}x${height}.png`) });
  }
  writeFileSync(info.outputPath('floating-geometry.json'), JSON.stringify(samples, null, 2));
});

test('keyboard movement evaluates its whole footprint for all three world-object types, with cancel and free placement', async ({
  page,
}) => {
  await boot(page);
  const setup = await page.evaluate(async () => {
    const { makeBuilding } = await import('/src/game/model.ts');
    const { model: m, scene } = window.__game;
    m.state.buildings = [
      makeBuilding(1, 'townhall', 20, 20, 18),
      makeBuilding(2, 'goldmine', 12, 12),
      makeBuilding(3, 'builder', 27, 27),
    ];
    m.state.obstacles = [{ id: 90, kind: 'pine-tree', x: 7, y: 7, movable: true }];
    m.state.decorations = [{ id: 91, kind: 'torch', x: 9, y: 9 }];
    m.state.gold = m.state.elixir = 100000;
    m.state.gems = 100;
    m.selected = 2;
    m.changed();
    scene.sync();
    return { gold: m.state.gold, elixir: m.state.elixir, gems: m.state.gems };
  });
  await page.locator('[data-action="move:2"]').click();
  await page.keyboard.press('m');
  await page.evaluate(() => {
    const s = window.__game.scene;
    s.keyCursor = { x: 11, y: 12 };
  });
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#map-announcer')).toContainText('clear ground');
  await expect(page.locator('.placement-status')).toContainText('Enter to place');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(page.locator('.placement-banner')).toHaveCount(0);
  expect(
    await page.evaluate(() => window.__game.model.state.buildings.find((b) => b.id === 2)!.x),
  ).toBe(12);
  for (const [category, id, x, y] of [
    ['obstacle', 90, 7, 7],
    ['decoration', 91, 9, 9],
  ] as const) {
    await page.evaluate(
      ({ category, id }) => {
        const m = window.__game.model;
        if (category === 'obstacle') m.selected = -id;
        else m.selectDecoration(id);
        m.changed();
      },
      { category, id },
    );
    await page.locator(`[data-action="${category}-move:${id}"]`).click();
    await expect(page.locator('.placement-quote')).toContainText('Free move');
    await page.keyboard.press('m');
    await page.evaluate(
      ({ x, y }) => {
        window.__game.scene.keyCursor = { x: x - 1, y };
      },
      { x, y },
    );
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#map-announcer')).toContainText('clear ground');
    await expect(page.locator('.placement-status')).toContainText('Enter to place');
    const destinationX = category === 'obstacle' ? 5 : 10;
    await page.evaluate((x) => {
      window.__game.scene.keyCursor = { x: x - 1, y: 3 };
    }, destinationX);
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#map-announcer')).toContainText('clear ground');
    await page.keyboard.press('Enter');
    await expect(page.locator('.placement-banner')).toHaveCount(0);
    const moved = await page.evaluate(
      ({ category, id }) => {
        const m = window.__game.model;
        const item = (category === 'obstacle' ? m.obstacles : m.decorations).find(
          (o) => o.id === id,
        )!;
        return {
          x: item.x,
          y: item.y,
          gold: m.state.gold,
          elixir: m.state.elixir,
          gems: m.state.gems,
        };
      },
      { category, id },
    );
    expect(moved).toEqual({ x: destinationX, y: 3, ...setup });
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
  }
  // Cancelling the picked-up object in Edit must not exit the editor.
  await page.evaluate(() => {
    const m = window.__game.model;
    m.beginEdit();
    m.move(2);
  });
  await expect(page.locator('.placement-in-editor')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.placement-banner')).toHaveCount(0);
  expect(await page.evaluate(() => window.__game.model.editing)).toBe(true);
  await expect(page.locator('.edit-toolbar')).toBeVisible();
});

test('Escape during a Shop drag cancels the ghost and prevents its later release from spending', async ({
  page,
}) => {
  await openShopWithClearGround(page);
  await page.locator('[data-drag="goldmine"] .shop-tile-art').hover();
  await page.mouse.down();
  await expect.poll(() => page.evaluate(() => window.__game.model.placement)).toBe('goldmine');
  await page.keyboard.press('Escape');
  await expect(page.locator('.placement-banner')).toHaveCount(0);
  const drop = await page.evaluate(() => window.__game.scene.screenFor(6.2, 10.2));
  await page.mouse.move(drop.x, drop.y, { steps: 5 });
  await page.mouse.up();
  expect(
    await page.evaluate(() => ({
      placement: window.__game.model.placement,
      elixir: window.__game.model.state.elixir,
      count: window.__game.model.state.buildings.length,
    })),
  ).toEqual({ placement: null, elixir: 500000, count: 2 });
  await expect(page.locator('.shop-btn')).toBeFocused();
});

test.describe('compact placement gestures', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  test('a map press that releases just over a HUD control does not purchase the held building', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Native touch injection uses CDP.');
    await openShopWithClearGround(page);
    await page.locator('[data-action="build:goldmine"]').tap();
    const point = await page.evaluate(() => {
      const { model: m, scene } = window.__game;
      const valid = (x: number, y: number) => {
        const g = scene.gridAtScreen(x, y);
        return m.canPlace('goldmine', Math.floor(g.x), Math.floor(g.y));
      };
      for (const el of document.querySelectorAll<HTMLElement>('#hud button,.placement-banner')) {
        const b = el.getBoundingClientRect();
        const pairs = [];
        for (let x = b.left + 5; x < b.right - 5; x += 8) {
          pairs.push(
            [
              { x, y: b.top - 2 },
              { x, y: b.top + 2 },
            ],
            [
              { x, y: b.bottom + 2 },
              { x, y: b.bottom - 2 },
            ],
          );
        }
        for (let y = b.top + 5; y < b.bottom - 5; y += 8) {
          pairs.push(
            [
              { x: b.left - 2, y },
              { x: b.left + 2, y },
            ],
            [
              { x: b.right + 2, y },
              { x: b.right - 2, y },
            ],
          );
        }
        for (const [from, to] of pairs)
          if (
            document.elementFromPoint(from.x, from.y) === scene.game.canvas &&
            document.elementFromPoint(to.x, to.y)?.closest('#hud button,.placement-banner') &&
            valid(from.x, from.y) &&
            valid(to.x, to.y)
          )
            return { from, to };
      }
    });
    expect(point).toBeDefined();
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ ...point!.from, id: 1 }],
    });
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ ...point!.to, id: 1 }],
    });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(page.locator('.placement-banner')).toBeVisible();
    expect(
      await page.evaluate(() => ({
        elixir: window.__game.model.state.elixir,
        count: window.__game.model.state.buildings.length,
      })),
    ).toEqual({ elixir: 500000, count: 2 });
    await page.getByRole('button', { name: 'Cancel placement' }).tap();
    await expect(page.locator('.placement-banner')).toHaveCount(0);
    await expect(page.locator('.shop-btn')).toBeFocused();
  });
  test('notched portrait and landscape placement keep the full banner and Cancel in the safe area', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Safe areas use CDP.');
    const cdp = await page.context().newCDPSession(page);
    for (const { width, height, insets } of [
      { width: 390, height: 844, insets: { top: 59, left: 0, right: 0, bottom: 34 } },
      { width: 568, height: 320, insets: { top: 0, left: 59, right: 59, bottom: 21 } },
    ]) {
      await page.setViewportSize({ width, height });
      await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets } as never);
      await boot(page);
      await page.evaluate(() => {
        const { model: m } = window.__game;
        m.state.stashedDecorations = { 'pekka-statue': 1 };
        m.beginDecoration('pekka-statue');
      });
      const banner = page.locator('.placement-banner');
      await expect(banner).toBeVisible();
      const result = await banner.evaluate((el, insets) => {
        const b = el.getBoundingClientRect(),
          btn = el.querySelector('button')!,
          r = btn.getBoundingClientRect();
        return {
          safe:
            b.left >= insets.left - 1 &&
            b.right <= innerWidth - insets.right + 1 &&
            b.top >= insets.top - 1 &&
            b.bottom <= innerHeight - insets.bottom + 1,
          fit: el.scrollWidth <= el.clientWidth + 2 && el.scrollHeight <= el.clientHeight + 2,
          hit: btn.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)),
        };
      }, insets);
      expect(result).toEqual({ safe: true, fit: true, hit: true });
      await page.screenshot({ path: `${evidence}/notch-${width}x${height}.png` });
      await page.getByRole('button', { name: 'Cancel placement' }).tap();
      expect(
        await page.evaluate(() => window.__game.model.stashedDecorations['pekka-statue']),
      ).toBe(1);
    }
    await cdp.detach();
  });
});
