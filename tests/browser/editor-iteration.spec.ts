import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

const evidence = 'output/ui-page-iterations/08-editor';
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

test('every editor building, row and preview control fits and follows its model state at five sizes', async ({
  page,
}) => {
  test.setTimeout(120000);
  await boot(page);
  const observations = [];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    const samples = await page.evaluate(async () => {
      const { BUILDINGS } = await import('/src/game/data.ts');
      const { OBSTACLES } = await import('/src/game/obstacles.ts');
      const { DECORATIONS } = await import('/src/game/decorations.ts');
      const { makeBuilding } = await import('/src/game/model.ts');
      const { spellTowerModes } = await import('/src/game/native-defense-stats.ts');
      const { model: m, scene, hud } = window.__game;
      scene.paused = true;
      const baseline = structuredClone(m.state),
        samples = [];
      const modes: Record<string, string> = {
        inferno: 'inferno-mode',
        airsweeper: 'sweeper-rotate',
        firespitter: 'sweeper-rotate',
        skeletontrap: 'skeleton-mode',
        xbow: 'xbow-mode',
        spelltower: 'spelltower-mode',
        multigeartower: 'gear-mode',
      };
      const reset = (edit = true) => {
        m.cancel();
        if (m.editing) m.endEdit();
        m.state = structuredClone(baseline);
        m.state.buildings = [
          makeBuilding(1, 'townhall', 20, 20, 18),
          makeBuilding(2, 'builder', 26, 26),
        ];
        m.state.obstacles = [];
        m.state.decorations = [];
        m.state.gold = m.state.elixir = 10_000_000;
        if (edit) m.beginEdit();
      };
      const measure = (name: string, expected: string[], issue?: string | null) => {
        hud.render();
        hud.positionContext();
        const panels = Array.from(
          document.querySelectorAll<HTMLElement>(
            '.editor-heading,.editor-camera,.edit-toolbar,.building-context,.wall-move-toolbar',
          ),
        );
        const controls = panels.flatMap((el) =>
          Array.from(el.querySelectorAll('button')).map((b) => {
            // A constrained selection card scrolls vertically, but every button must be reachable.
            if (el.scrollHeight > el.clientHeight + 2)
              b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            const r = el.getBoundingClientRect(),
              a = b.getBoundingClientRect();
            const hit = b.contains(
              document.elementFromPoint(a.x + a.width / 2, a.y + a.height / 2),
            );
            return {
              action: b.dataset.action,
              disabled: b.disabled,
              physical: a.width >= 44 && a.height >= 44,
              fit:
                a.left >= r.left - 1 &&
                a.right <= r.right + 1 &&
                a.top >= r.top - 1 &&
                a.bottom <= r.bottom + 1,
              hit,
            };
          }),
        );
        const boxes = panels.map((el) => {
          const r = el.getBoundingClientRect();
          return {
            name: el.className,
            x: r.x,
            y: r.y,
            right: r.right,
            bottom: r.bottom,
            fit:
              r.left >= -1 &&
              r.top >= -1 &&
              r.right <= innerWidth + 1 &&
              r.bottom <= innerHeight + 1 &&
              el.scrollWidth <= el.clientWidth + 2,
          };
        });
        const overlap = [];
        for (let i = 0; i < boxes.length; i++)
          for (let j = i + 1; j < boxes.length; j++) {
            const a = boxes[i],
              b = boxes[j];
            if (a.x < b.right - 1 && a.right > b.x + 1 && a.y < b.bottom - 1 && a.bottom > b.y + 1)
              overlap.push([a.name, b.name]);
          }
        const card = document.querySelector('.building-context,.wall-move-toolbar');
        const actions = Array.from(card?.querySelectorAll('button') ?? []).map(
          (b) => b.dataset.action,
        );
        const place = card?.querySelector<HTMLButtonElement>('[data-action="wall-place"]');
        samples.push({
          name,
          controls,
          boxes,
          overlap,
          expected,
          actions,
          status: card?.querySelector('.wall-move-status')?.textContent,
          issue,
          placeDisabled: place?.disabled,
          rotation: card?.querySelector('[data-wall-turn]')?.textContent,
          expectedRotation: m.wallMove ? `${m.wallMove.turns * 90}° rotation` : undefined,
        });
      };
      reset();
      measure('idle', []);
      for (const kind of Object.keys(BUILDINGS))
        for (const state of ['ready', 'constructing']) {
          reset();
          let b =
            kind === 'townhall'
              ? m.townhall!
              : makeBuilding(99, kind, 16, 16, kind === 'spelltower' ? 3 : 1);
          if (kind !== 'townhall') m.state.buildings.push(b);
          if (state === 'constructing') {
            b.constructing = true;
            b.upgradeStart = m.clock;
            b.upgradeEnd = m.clock + 60000;
          }
          m.selected = b.id;
          const expected =
            kind === 'wall' && state === 'ready'
              ? ['info', `move:${b.id}`, 'wall-row', 'cancel']
              : [
                  `move:${b.id}`,
                  ...(state === 'ready' && modes[kind] ? [modes[kind]] : []),
                  'cancel',
                ];
          measure(`${kind}-${state}`, expected);
          if (kind === 'spelltower' && state === 'ready' && spellTowerModes(b.level).length < 2)
            throw Error('Test needs an unlocked tower');
        }
      // These retain their existing object actions, but must also remain reachable
      // within the editor's smaller selection-card region.
      for (const kind of Object.keys(OBSTACLES))
        for (const state of ['movable', 'shovel', 'clearing']) {
          reset();
          const o = {
            id: 900,
            kind,
            x: 16,
            y: 16,
            movable: state !== 'shovel',
            ...(state === 'clearing' ? { removeStart: m.clock, removeEnd: m.clock + 60_000 } : {}),
          };
          m.state.obstacles = [o];
          if (state === 'shovel') m.addMagicItem('shovel-of-obstacles', 1);
          m.selected = -o.id;
          measure(
            `${kind}-editor-${state}`,
            state === 'clearing'
              ? ['obstacle-finish:900', 'obstacle-cancel:900', 'cancel']
              : [
                  'obstacle-remove:900',
                  state === 'shovel' ? 'obstacle-shovel:900' : 'obstacle-move:900',
                  'cancel',
                ],
          );
        }
      for (const kind of Object.keys(DECORATIONS)) {
        reset();
        m.state.decorations = [{ id: 901, kind, x: 16, y: 16 }];
        m.selectDecoration(901);
        measure(`${kind}-editor-placed`, ['decoration-move:901', 'decoration-stash:901', 'cancel']);
        hud.action('decoration-stash:901');
        measure(`${kind}-editor-confirm`, [
          'decoration-stash-cancel',
          'decoration-stash-confirm:901',
          'cancel',
        ]);
        hud.action('decoration-stash-cancel');
      }
      for (const editing of [true, false]) {
        reset(editing);
        const row = [10, 11, 12, 13, 14].map((x, i) => makeBuilding(100 + i, 'wall', x, 15, 4));
        m.state.buildings.push(
          ...row,
          makeBuilding(200, 'wall', 12, 14, 3),
          makeBuilding(201, 'wall', 12, 16, 5),
        );
        m.selected = 102;
        m.selectWallRow();
        const rowActions = [
          'info',
          'wall-single',
          'wall-row',
          'wall-move',
          ...(editing ? [] : ['wall-single', 'wall-upgrade:gold', 'wall-upgrade:elixir']),
          'cancel',
        ];
        measure(`${editing ? 'edit' : 'home'}-row-x`, rowActions);
        m.selectWallRow();
        measure(
          `${editing ? 'edit' : 'home'}-row-y`,
          rowActions.filter((action) => action !== 'wall-upgrade:elixir'),
        );
        m.selectWallRow();
        m.beginWallMove();
        m.state.obstacles = [{ id: 900, kind: 'pine-tree', x: 30, y: 30 }];
        m.state.decorations = [{ id: 901, kind: 'torch', x: 34, y: 34 }];
        for (const [state, x, y, turns] of [
          ['original', 12, 15, 0],
          ['rotated', 10, 10, 1],
          ['edge', 2, 2, 0],
          ['building', 20, 20, 0],
          ['obstacle', 30, 30, 0],
          ['decoration', 34, 34, 0],
          ['turned', 10, 10, 3],
        ] as const) {
          Object.assign(m.wallMove!, { x, y, turns });
          measure(
            `${editing ? 'edit' : 'home'}-preview-${state}`,
            ['cancel', 'wall-rotate', 'wall-place'],
            m.wallPlacementIssue,
          );
        }
        row[0].x = 9;
        measure(
          `${editing ? 'edit' : 'home'}-preview-stale`,
          ['cancel', 'wall-rotate', 'wall-place'],
          m.wallPlacementIssue,
        );
      }
      m.cancel();
      m.endEdit();
      m.state = baseline;
      scene.paused = false;
      hud.render();
      scene.sync();
      return samples;
    });
    observations.push({ width, height, samples });
    const problems = samples.filter(
      (s) =>
        s.boxes.some((b) => !b.fit) ||
        s.overlap.length ||
        s.controls.some((c) => !c.physical || !c.fit || (!c.disabled && !c.hit)) ||
        JSON.stringify(s.actions) !== JSON.stringify(s.expected) ||
        (s.issue !== undefined &&
          (s.placeDisabled !== !!s.issue ||
            s.status !== (s.issue ?? 'Clear ground · Ready to place') ||
            s.rotation !== s.expectedRotation)),
    );
    expect(problems, `${width}×${height} editor selection and row controls`).toEqual([]);
  }
  mkdirSync(evidence, { recursive: true });
  writeFileSync(`${evidence}/verified-editor.json`, JSON.stringify(observations, null, 2));
});

async function fixture(page: Page) {
  await boot(page);
  await page.evaluate(async () => {
    const { makeBuilding } = await import('/src/game/model.ts');
    const { model: m, scene } = window.__game;
    m.state.buildings = [
      makeBuilding(1, 'townhall', 20, 20, 18),
      makeBuilding(2, 'goldmine', 12, 12),
      makeBuilding(3, 'builder', 28, 28),
      ...[10, 11, 12, 13, 14].map((x, i) => makeBuilding(100 + i, 'wall', x, 19, 4)),
      makeBuilding(200, 'wall', 12, 18, 3),
      makeBuilding(201, 'wall', 12, 20, 5),
    ];
    m.state.obstacles = [];
    m.state.decorations = [];
    m.state.settings.reducedMotion = true;
    m.changed();
    scene.sync();
    scene.cameras.main.centerOn(896, 112 + 32 * 16);
  });
  await page.getByRole('button', { name: 'Edit village layout' }).click();
  await expect(page.locator('#editor-heading')).toBeFocused();
}

test('drag feedback follows blocked and clear footprints; Escape restores the origin and history is one step', async ({
  page,
}) => {
  await fixture(page);
  const points = await page.evaluate(async () => {
    const { scene } = window.__game;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    return {
      from: scene.screenFor(13.5, 13.5),
      valid: scene.screenFor(16.5, 13.5),
      blocked: scene.screenFor(21.5, 21.5),
    };
  });
  const position = () =>
    page.evaluate(() => {
      const m = window.__game.model,
        b = m.state.buildings.find((b) => b.id === 2)!;
      return { x: b.x, y: b.y, history: m.editHistory, editing: m.editing };
    });
  const status = page.locator('[data-editor-status]');
  await page.mouse.move(points.from.x, points.from.y);
  await page.mouse.down();
  await page.mouse.move(points.valid.x, points.valid.y, { steps: 6 });
  await expect(status).toContainText('Clear tile');
  await page.mouse.move(points.blocked.x, points.blocked.y, { steps: 6 });
  await expect(status).toContainText('Blocked ground');
  expect(await page.evaluate(() => window.__game.model.editDragPreview?.issue)).toBe('occupied');
  await page.screenshot({ path: `${evidence}/blocked-edit-drag.png` });
  await page.mouse.up();
  await expect(page.locator('#toast')).toContainText('building was returned');
  expect(await position()).toEqual({ x: 12, y: 12, history: { undo: 0, redo: 0 }, editing: true });
  await page.mouse.move(points.from.x, points.from.y);
  await page.mouse.down();
  await page.mouse.move(points.valid.x, points.valid.y, { steps: 6 });
  await expect(status).toContainText('Clear tile');
  await page.keyboard.press('Escape');
  await page.mouse.up();
  expect(await position()).toEqual({ x: 12, y: 12, history: { undo: 0, redo: 0 }, editing: true });
  await page.mouse.move(points.from.x, points.from.y);
  await page.mouse.down();
  await page.mouse.move(points.valid.x, points.valid.y, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator('[data-action="undo"]')).toBeEnabled();
  expect(await position()).toEqual({ x: 15, y: 12, history: { undo: 1, redo: 0 }, editing: true });
  await page.locator('[data-action="undo"]').click();
  expect(await position()).toEqual({ x: 12, y: 12, history: { undo: 0, redo: 1 }, editing: true });
  await expect(page.locator('[data-action="redo"]')).toBeFocused();
  await page.locator('[data-action="redo"]').click();
  expect(await position()).toEqual({ x: 15, y: 12, history: { undo: 1, redo: 0 }, editing: true });
  await page.locator('[data-action="layouts"]').click();
  await expect(page.locator('#modal-title')).toHaveText('Saved layouts');
  await page.locator('[data-action="close"]').click();
  await expect(page.locator('[data-action="layouts"]')).toBeFocused();
  await page.locator('[data-action="edit-done"]').click();
  await expect(page.getByRole('button', { name: 'Edit village layout' })).toBeFocused();
  expect(await position()).toEqual({ x: 15, y: 12, history: { undo: 0, redo: 0 }, editing: false });
});

test('all seven editor mode controls undo and redo their actual modes, with keyboard-accessible Move', async ({
  page,
}) => {
  await fixture(page);
  const cases = await page.evaluate(async () => {
    const { makeBuilding } = await import('/src/game/model.ts');
    const { model: m, hud, scene } = window.__game;
    const defs = [
      ['inferno', 'inferno-mode', 'infernoMode', 'single'],
      ['airsweeper', 'sweeper-rotate', 'direction', 0],
      ['firespitter', 'sweeper-rotate', 'direction', 0],
      ['skeletontrap', 'skeleton-mode', 'skeletonMode', 'ground'],
      ['xbow', 'xbow-mode', 'xbowMode', 'ground'],
      ['spelltower', 'spelltower-mode', 'spellMode', 'rage'],
      ['multigeartower', 'gear-mode', 'gearMode', 'long'],
    ] as const;
    const cases = defs.map(([kind, action, field, original], i) => {
      const b = makeBuilding(1000 + i, kind, 3 + i * 5, 3, kind === 'spelltower' ? 3 : 1);
      Object.assign(b, { [field]: original });
      m.state.buildings.push(b);
      return { id: b.id, action, field, original };
    });
    m.changed();
    hud.render();
    scene.sync();
    return cases;
  });
  for (const c of cases) {
    await page.evaluate((id) => {
      const m = window.__game.model;
      m.selected = id;
      m.changed();
    }, c.id);
    await page.locator(`.editor-building [data-action="${c.action}"]`).click();
    expect(
      await page.evaluate(
        (c) => window.__game.model.state.buildings.find((b) => b.id === c.id)![c.field],
        c,
      ),
    ).not.toBe(c.original);
  }
  const changed = await page.evaluate(
    (cases) =>
      cases.map((c) => window.__game.model.state.buildings.find((b) => b.id === c.id)![c.field]),
    cases,
  );
  await expect(page.locator('[data-action="undo"]')).toHaveAttribute(
    'aria-description',
    '7 steps available',
  );
  for (let i = 0; i < 7; i++) await page.keyboard.press('Control+z');
  expect(
    await page.evaluate(
      (cases) =>
        cases.map((c) => window.__game.model.state.buildings.find((b) => b.id === c.id)![c.field]),
      cases,
    ),
  ).toEqual(cases.map((c) => c.original));
  for (let i = 0; i < 7; i++) await page.keyboard.press('Control+Shift+z');
  expect(
    await page.evaluate(
      (cases) =>
        cases.map((c) => window.__game.model.state.buildings.find((b) => b.id === c.id)![c.field]),
      cases,
    ),
  ).toEqual(changed);
  await page.evaluate(() => {
    const m = window.__game.model;
    m.selected = 2;
    m.changed();
  });
  const move = page.getByRole('button', { name: 'Move Gold Mine' });
  await move.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.placement-in-editor')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.edit-toolbar')).toBeVisible();
  await expect(page.locator('.placement-banner')).toHaveCount(0);
});

test('wall rows keep camera, preview nodes and keyboard placement; Cancel discards the preview', async ({
  page,
}) => {
  await fixture(page);
  await page.evaluate(() => {
    const m = window.__game.model;
    m.selected = 102;
    m.changed();
  });
  await page.locator('[data-action="wall-row"]').click();
  await expect(page.locator('.wall-context h2')).toHaveText('5 Walls');
  await page.locator('[data-action="wall-row"]').click();
  await expect(page.locator('.wall-context h2')).toHaveText('3 Walls');
  await page.locator('[data-action="wall-row"]').click();
  await page.locator('[data-action="wall-move"]').click();
  const toolbar = page.getByRole('region', { name: 'Move wall row' });
  const source = await page.evaluate(() => window.__game.model.wallMove!.source);
  await toolbar
    .locator('[data-action="wall-rotate"]')
    .evaluate((el) => (el.dataset.stable = 'yes'));
  const beforeZoom = await page.evaluate(() => window.__game.scene.viewZoom);
  await page.getByRole('button', { name: 'Zoom in' }).click();
  expect(await page.evaluate(() => window.__game.scene.viewZoom)).toBeGreaterThan(beforeZoom);
  await page.getByRole('button', { name: 'Center village' }).click();
  await page.keyboard.press('m');
  await page.keyboard.press('ArrowRight');
  expect(await page.evaluate(() => window.__game.model.wallMove!.x)).toBe(13);
  await page.keyboard.press('r');
  await expect(toolbar.locator('[data-wall-turn]')).toHaveText('90° rotation');
  await expect(toolbar.locator('[data-action="wall-rotate"]')).toHaveAttribute(
    'data-stable',
    'yes',
  );
  await page.evaluate(() => {
    window.__game.scene.keyCursor = { x: 1, y: 2 };
  });
  await page.keyboard.press('ArrowLeft');
  await expect(toolbar.locator('[data-action="wall-place"]')).toBeDisabled();
  await expect(toolbar.locator('.wall-move-status')).toContainText('inside the village');
  await page.keyboard.press('Enter');
  expect(await page.evaluate(() => window.__game.model.wallMove)).not.toBeNull();
  await page.keyboard.press('Escape');
  await expect(toolbar).toHaveCount(0);
  await expect(page.locator('#game')).toBeFocused();
  expect(
    await page.evaluate(() => ({
      selected: window.__game.model.selectedWalls.length,
      history: window.__game.model.editHistory.undo,
    })),
  ).toEqual({ selected: 0, history: 0 });
  await page.evaluate(() => {
    const m = window.__game.model;
    m.selected = 102;
    m.changed();
  });
  await page.locator('[data-action="wall-row"]').click();
  await page.locator('[data-action="wall-move"]').click();
  await page.keyboard.press('m');
  await page.evaluate(() => {
    window.__game.scene.keyCursor = { x: 15, y: 16 };
  });
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('r');
  await expect(toolbar.locator('[data-action="wall-place"]')).toBeEnabled();
  const dest = await page.evaluate(() => window.__game.model.wallPreview);
  await page.keyboard.press('Enter');
  await expect(toolbar).toHaveCount(0);
  const positions = () =>
    page.evaluate(
      (ids) =>
        window.__game.model.state.buildings
          .filter((b) => ids.includes(b.id))
          .map(({ x, y, id }) => ({ x, y, id })),
      source.map((b) => b.id),
    );
  expect(await positions()).toEqual(dest.map(({ x, y, id }) => ({ x, y, id })));
  await page.locator('[data-action="undo"]').click();
  expect(await positions()).toEqual(source.map(({ x, y, id }) => ({ x, y, id })));
  await page.locator('[data-action="redo"]').click();
  expect(await positions()).toEqual(dest.map(({ x, y, id }) => ({ x, y, id })));
});

test.describe('editor safe areas', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  test('editor and row controls stay clear of simulated phone cutouts and home row close returns navigation', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Notch emulation uses CDP.');
    const cdp = await page.context().newCDPSession(page);
    for (const { width, height, insets } of [
      { width: 390, height: 844, insets: { top: 59, left: 0, right: 0, bottom: 34 } },
      { width: 568, height: 320, insets: { top: 0, left: 59, right: 59, bottom: 21 } },
    ]) {
      await page.setViewportSize({ width, height });
      await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets } as never);
      await fixture(page);
      const safe = async () =>
        page.evaluate(
          (insets) =>
            Array.from(
              document.querySelectorAll(
                '.editor-heading,.editor-camera,.edit-toolbar,.building-context,.wall-move-toolbar',
              ),
            ).every((el) => {
              const r = el.getBoundingClientRect();
              return (
                r.left >= insets.left - 1 &&
                r.right <= innerWidth - insets.right + 1 &&
                r.top >= insets.top - 1 &&
                r.bottom <= innerHeight - insets.bottom + 1
              );
            }),
          insets,
        );
      expect(await safe()).toBe(true);
      await page.evaluate(() => {
        const m = window.__game.model;
        m.selected = 102;
        m.selectWallRow();
        m.changed();
      });
      await expect(page.locator('.wall-context')).toBeVisible();
      expect(await safe()).toBe(true);
      await page.locator('[data-action="wall-move"]').tap();
      await expect(page.locator('.wall-move-toolbar')).toBeVisible();
      expect(await safe()).toBe(true);
      await page.screenshot({ path: `${evidence}/notch-wall-${width}x${height}.png` });
      await page.locator('.wall-move-toolbar [data-action="cancel"]').tap();
      await page.locator('[data-action="edit-done"]').tap();
      await page.evaluate(() => {
        const m = window.__game.model;
        m.selected = 102;
        m.selectWallRow();
        m.changed();
      });
      await expect(page.locator('#editor-heading')).toContainText('Wall row selected');
      expect(await safe()).toBe(true);
      await page.locator('.wall-context [data-action="cancel"]').tap();
      await expect(page.locator('.shop-btn')).toBeVisible();
    }
  });
});
