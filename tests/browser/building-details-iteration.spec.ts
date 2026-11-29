import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

test.use({ reducedMotion: 'reduce' });
const evidence = 'output/ui-page-iterations/10-details';
async function boot(page: Page) {
  await page.goto('/?lazyart');
  await page.waitForFunction(() => window.__game?.scene.artSettled);
  await expect(page.locator('#loading')).toBeHidden();
  if (await page.locator('[data-action="skip-tutorial"]').count())
    await page.locator('[data-action="skip-tutorial"]').click();
}

test('each building level has coherent stats and every detail control fits five viewports', async ({
  page,
}) => {
  test.setTimeout(180000);
  await boot(page);
  const stats = await page.evaluate(async () => {
    const { BUILDINGS } = await import('/src/game/data.ts');
    const { makeBuilding } = await import('/src/game/model.ts');
    const { buildingMaxHp } = await import('/src/game/native-supercharge.ts');
    const { statRows } = await import('/src/ui/hud.ts');
    const rows = [];
    for (const [kind, def] of Object.entries(BUILDINGS)) {
      for (let level = 1; level <= def.maxLevel; level++) {
        const b = makeBuilding(1000, kind, 10, 10, level),
          values = statRows(b, level, 18);
        const labels = values.map((row) => row[1]);
        rows.push({
          kind,
          level,
          valid: values.every((row) => row[2] && !/undefined|NaN|Infinity/.test(row[2])),
          unique: labels.length === new Set(labels).size,
          hp:
            def.trap ||
            values.find((row) => row[1] === 'Hitpoints')?.[2] ===
              Math.floor(buildingMaxHp(b)).toLocaleString('en-US'),
        });
      }
    }
    return rows;
  });
  expect(stats.filter((r) => !r.valid || !r.unique || !r.hp)).toEqual([]);
  expect(new Set(stats.map((r) => r.kind)).size).toBe(50);
  const special = await page.evaluate(async () => {
    const { makeBuilding } = await import('/src/game/model.ts');
    const { statRows } = await import('/src/ui/hud.ts');
    const { BUILDINGS } = await import('/src/game/data.ts');
    const { superchargeBonus, buildingMaxHp } = await import('/src/game/native-supercharge.ts');
    const { defenseDps } = await import('/src/game/data.ts');
    const get = (kind, level, extra = {}) =>
      Object.fromEntries(
        statRows(Object.assign(makeBuilding(1000, kind, 10, 10, level), extra), level, 18).map(
          ([, label, value]) => [label, value],
        ),
      );
    const charged = makeBuilding(1000, 'airdefense', 10, 10, BUILDINGS.airdefense.maxLevel);
    charged.supercharge = 1;
    return {
      eagle: get('eagleartillery', 1),
      giga: get('gigabomb', 1),
      tornado: get('tornadotrap', 3),
      hut: get('builder', 2),
      charged: get(charged.kind, charged.level, { supercharge: 1 }),
      hp: Math.floor(buildingMaxHp(charged)).toLocaleString('en-US'),
      dps: (
        defenseDps(charged.kind, charged.level) + superchargeBonus(charged.kind, 1).dps
      ).toLocaleString('en-US', { maximumFractionDigits: 2 }),
    };
  });
  expect(special.eagle).toMatchObject({
    'Damage per hit': '225',
    'Shockwave damage': '20',
    Ammunition: '30 volleys',
  });
  expect(special.giga).toMatchObject({
    Damage: '1,100',
    Targets: 'Ground & air',
    'Trigger housing': '18 spaces',
  });
  expect(special.tornado).toMatchObject({
    Duration: '7s',
    'Vortex radius': '4 tiles',
    Pulses: '55',
    Targets: 'Ground & air',
  });
  expect(special.hut).toMatchObject({ 'Repair per second': '50', Range: '7 tiles' });
  expect(special.charged).toMatchObject({
    Hitpoints: special.hp,
    'Damage per second': special.dps,
  });
  const audited = [];
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [568, 320],
    [844, 390],
    [1440, 960],
  ]) {
    await page.setViewportSize({ width, height });
    const sheets = await page.evaluate(async () => {
      const { BUILDINGS } = await import('/src/game/data.ts');
      const { makeBuilding } = await import('/src/game/model.ts');
      const { model: m, hud, scene } = window.__game;
      scene.paused = true;
      const base = structuredClone(m.state),
        results = [];
      for (const profile of ['funded', 'maximum', 'running', 'short', 'gated']) {
        for (const [kind, def] of Object.entries(BUILDINGS)) {
          m.state = structuredClone(base);
          const b = makeBuilding(
            1001,
            kind,
            10,
            10,
            profile === 'maximum' ? def.maxLevel : kind === 'wall' && profile !== 'gated' ? 4 : 1,
          );
          m.state.buildings =
            kind === 'townhall'
              ? [b, makeBuilding(1003, 'builder', 4, 4, 1)]
              : [
                  makeBuilding(1002, 'townhall', 20, 20, profile === 'gated' ? 1 : 18),
                  b,
                  makeBuilding(1003, 'builder', 4, 4, 1),
                ];
          if (profile === 'running' && kind !== 'wall') {
            b.upgradeStart = m.clock;
            b.upgradeEnd = m.clock + 1234000;
            b.constructing = kind !== 'townhall' && Object.keys(BUILDINGS).indexOf(kind) % 2 === 0;
          }
          m.state.obstacles = [];
          m.state.decorations = [];
          m.state.gold = m.state.elixir = m.state.dark = profile === 'short' ? 0 : 1e9;
          m.state.gems = profile === 'running' ? 0 : 10000;
          m.selected = b.id;
          hud.show('info');
          hud.render();
          const panel = document.querySelector<HTMLElement>('[data-panel="info"]')!,
            body = panel.querySelector<HTMLElement>('.info-body')!;
          const controls = [...panel.querySelectorAll<HTMLButtonElement>('button')].map((btn) => {
            btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            const r = btn.getBoundingClientRect(),
              box = panel.getBoundingClientRect();
            return {
              action: btn.dataset.action,
              width: r.width,
              height: r.height,
              fit:
                r.left >= box.left - 1 &&
                r.right <= box.right + 1 &&
                r.top >= box.top - 1 &&
                r.bottom <= box.bottom + 1,
              hit:
                btn.disabled ||
                btn.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)),
            };
          });
          const overflow = [
            ...body.querySelectorAll<HTMLElement>(
              '.info-hero,.info-levels,.info-table,.info-cost,.info-upgrade',
            ),
          ]
            .filter((el) => el.scrollWidth > el.clientWidth + 2)
            .map((el) => el.className);
          const name = body.querySelector('h2')?.textContent;
          results.push({
            profile,
            kind,
            name,
            expected: def.name,
            controls,
            overflow,
            bodyOverflow: body.scrollWidth > body.clientWidth + 2,
          });
          hud.closePanel();
        }
      }
      m.state = base;
      scene.paused = false;
      return results;
    });
    expect(sheets).toHaveLength(250);
    expect(
      sheets.filter(
        (s) =>
          s.name !== s.expected ||
          s.overflow.length ||
          s.bodyOverflow ||
          s.controls.some((c) => c.width < 44 || c.height < 44 || !c.fit || !c.hit),
      ),
    ).toEqual([]);
    audited.push({ width, height, sheets });
  }
  mkdirSync(evidence, { recursive: true });
  writeFileSync(`${evidence}/verified-details.json`, JSON.stringify({ stats, audited }, null, 2));
});

test('upgrade eligibility and Finish price update in place; the selected job finishes once', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await boot(page);
  await page.evaluate(async () => {
    const { makeBuilding } = await import('/src/game/model.ts');
    const { model: m, scene, hud } = window.__game;
    scene.paused = true;
    m.state.buildings = [
      makeBuilding(1001, 'laboratory', 10, 10, 1),
      makeBuilding(1002, 'townhall', 20, 20, 8),
      makeBuilding(1003, 'builder', 5, 5, 1),
    ];
    m.state.gold = m.state.elixir = m.state.gems = 0;
    m.state.obstacles = [];
    m.selected = 1001;
    hud.show('info');
    hud.render();
  });
  const upgrade = page.locator('.info-upgrade [data-action="upgrade:1001"]'),
    note = page.locator('#info-upgrade-note');
  await expect(upgrade).toBeEnabled();
  await expect(note).toContainText('Need 25,000 more elixir');
  await page.evaluate(() => {
    const { model: m } = window.__game;
    m.state.buildings.find((b) => b.id === 1003).upgradeEnd = m.clock + 90000;
    m.changed(true);
  });
  await expect(upgrade).toBeDisabled();
  await expect(note).toContainText('builders are busy');
  await page.evaluate(() => {
    const { model: m } = window.__game;
    delete m.state.buildings.find((b) => b.id === 1003).upgradeEnd;
    m.state.elixir = 100000;
    m.changed(true);
  });
  await expect(upgrade).toBeEnabled();
  await expect(upgrade).toHaveClass(/green/);
  await upgrade.click();
  const finish = page.locator('.info-upgrade [data-action="finish:1001"]');
  await expect(finish).toBeDisabled();
  await expect(page.locator('[data-info-finish-note]')).toContainText('more gems');
  const retained = await finish.elementHandle();
  await page.evaluate(() => {
    const { model: m } = window.__game;
    m.state.gems = 10000;
    m.changed(true);
  });
  await expect(finish).toBeEnabled();
  expect(await retained.evaluate((el) => el.isConnected)).toBe(true);
  await expect(page.locator('[data-info-job]')).toBeVisible();
  const price = Number(await finish.locator('[data-finish]').textContent());
  await finish.click();
  await expect(finish).toHaveCount(0);
  await expect(page.locator('.info-hero .eyebrow')).toContainText('LEVEL 2');
  expect(
    await page.evaluate(() => ({
      level: window.__game.model.state.buildings[0].level,
      gems: window.__game.model.state.gems,
    })),
  ).toEqual({ level: 2, gems: 10000 - price });
  await page.getByRole('button', { name: 'Close dialog' }).click();
  await expect(page.locator('[data-panel="info"]')).toHaveCount(0);
});

test('wall detail Gold, Elixir and Ring controls change only the displayed wall', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await boot(page);
  await page.evaluate(async () => {
    const { makeBuilding } = await import('/src/game/model.ts');
    const { model: m, scene, hud } = window.__game;
    scene.paused = true;
    m.state.buildings = [
      makeBuilding(1001, 'wall', 10, 10, 4),
      makeBuilding(1002, 'wall', 11, 10, 4),
      makeBuilding(1003, 'townhall', 20, 20, 18),
      makeBuilding(1004, 'builder', 5, 5, 1),
    ];
    m.state.gold = m.state.elixir = 1e9;
    m.state.magicItems = { 'wall-ring': 10 };
    m.state.obstacles = [];
    m.selected = 1001;
    hud.show('info');
    hud.render();
  });
  const levels = () =>
    page.evaluate(() => window.__game.model.state.buildings.slice(0, 2).map((v) => v.level));
  await page.locator('[data-action="wall-info-elixir:1001"]').click();
  expect(await levels()).toEqual([5, 4]);
  await page.locator('[data-action="wall-info-upgrade:1001"]').click();
  expect(await levels()).toEqual([6, 4]);
  await page.locator('.info-upgrade [data-action="wall-ring:1001"]').click();
  expect(await levels()).toEqual([7, 4]);
});

test('mode controls and special-job comparisons reflect the active configured weapon', async ({
  page,
}) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await boot(page);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.evaluate(async () => {
    const { makeBuilding } = await import('/src/game/model.ts');
    const { model: m, scene, hud } = window.__game;
    scene.paused = true;
    m.state.buildings = [
      makeBuilding(1001, 'xbow', 10, 10, 4),
      makeBuilding(1002, 'townhall', 20, 20, 18),
      makeBuilding(1003, 'builder', 5, 5, 1),
    ];
    m.state.obstacles = [];
    m.selected = 1001;
    hud.show('info');
    hud.render();
  });
  const both = page.locator('[data-action="xbow-mode:both"]'),
    ground = page.locator('[data-action="xbow-mode:ground"]');
  await both.click();
  await expect(both).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.info-table')).toContainText('11.5 tiles');
  await ground.click();
  await expect(ground).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.info-table')).toContainText('14 tiles');
  const examples = await page.evaluate(async () => {
    const { makeBuilding } = await import('/src/game/model.ts');
    const { BUILDINGS } = await import('/src/game/data.ts');
    const { model: m, hud } = window.__game;
    const cases = [
      { kind: 'airdefense', level: BUILDINGS.airdefense.maxLevel, improving: 'supercharge' },
      { kind: 'cannon', level: 8, improving: 'gearup' },
      { kind: 'townhall', level: 17, improving: 'weapon', weaponLevel: 1 },
      { kind: 'townhall', level: 18, improving: 'guardian', guardian: 'logger', guardianLevel: 1 },
      {
        kind: 'craftingstation',
        level: 1,
        improving: 'module',
        crafted: 'candle',
        moduleUpgrade: { kind: 'candle', module: 0 },
      },
    ];
    return cases.map(({ kind, level, ...rest }) => {
      const b = Object.assign(makeBuilding(1001, kind, 10, 10, level), rest, {
        upgradeEnd: m.clock + 60000,
        upgradeStart: m.clock,
      });
      m.state.buildings[0] = b;
      m.selected = b.id;
      hud.render();
      return {
        job: rest.improving,
        heading: document.querySelector('.info-table thead').textContent,
        changes: [
          ...document.querySelectorAll(
            '.info-table td.better,.info-table td.changed,.info-table td.lower',
          ),
        ].map((el) => el.textContent),
        quote: document.querySelector('.info-upgrade').textContent,
      };
    });
  });
  expect(
    examples.every(
      (e) => e.heading.includes('After job') && e.changes.length && e.quote.includes('Finish'),
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});

test.describe('touch building details', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  test('all detail controls avoid simulated portrait and landscape cutouts', async ({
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
      await page.evaluate(async () => {
        const { makeBuilding } = await import('/src/game/model.ts');
        const { model: m, scene, hud } = window.__game;
        scene.paused = true;
        m.state.buildings = [
          makeBuilding(1001, 'xbow', 10, 10, 4),
          makeBuilding(1002, 'townhall', 20, 20, 18),
          makeBuilding(1003, 'builder', 5, 5, 1),
        ];
        m.state.gold = 1e9;
        m.state.obstacles = [];
        m.selected = 1001;
        hud.show('info');
        hud.render();
      });
      const modal = page.getByRole('dialog', { name: 'Building details' });
      const fit = await modal.evaluate(
        (el, safe) =>
          [...el.querySelectorAll<HTMLButtonElement>('button')].every((btn) => {
            btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            const r = btn.getBoundingClientRect();
            return (
              r.left >= safe.left - 1 &&
              r.right <= innerWidth - safe.right + 1 &&
              r.top >= safe.top - 1 &&
              r.bottom <= innerHeight - safe.bottom + 1 &&
              r.width >= 44 &&
              r.height >= 44 &&
              (btn.disabled ||
                btn.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)))
            );
          }),
        insets,
      );
      expect(fit).toBe(true);
      await page.screenshot({ path: `${evidence}/notch-${width}x${height}.png` });
      await modal.getByRole('button', { name: 'Close dialog' }).tap();
      await expect(modal).toHaveCount(0);
    }
  });
});
