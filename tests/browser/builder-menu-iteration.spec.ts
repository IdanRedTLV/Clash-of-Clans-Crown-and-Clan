import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

test.use({ reducedMotion: 'reduce' });
const evidence = 'output/ui-page-iterations/11-builders';
async function boot(page: Page) {
  await page.goto('/?lazyart');
  await page.waitForFunction(() => window.__game?.scene.artSettled);
  await expect(page.locator('#loading')).toBeHidden();
  if (await page.locator('[data-action="skip-tutorial"]').count())
    await page.locator('[data-action="skip-tutorial"]').click();
}

test('Builder jobs and options have readable full names, prices, states and reachable actions at five screen sizes', async ({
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
    const cases = await page.evaluate(async () => {
      const { BUILDINGS } = await import('/src/game/data.ts');
      const { makeBuilding } = await import('/src/game/model.ts');
      const { builderMenu } = await import('/src/game/builder-menu.ts');
      const { model: m, hud, scene } = window.__game;
      scene.paused = true;
      const base = structuredClone(m.state),
        samples = [];
      for (const tier of [1, 5, 9, 13, 17, 18])
        for (const profile of ['funded', 'short', 'busy', 'maximum']) {
          m.state = structuredClone(base);
          m.state.buildings = [makeBuilding(1000, 'townhall', 20, 20, tier)];
          m.state.king = undefined;
          m.state.heroes = {};
          m.state.obstacles = [];
          m.state.decorations = [];
          for (let i = 0; i < (profile === 'maximum' ? 5 : 2); i++)
            m.state.buildings.push(makeBuilding(1001 + i, 'builder', 2 + i * 2, 2, 1));
          let i = 0;
          for (const [kind, def] of Object.entries(BUILDINGS))
            if (
              kind !== 'townhall' &&
              kind !== 'builder' &&
              kind !== 'wall' &&
              m.maxCount(kind) > 0
            ) {
              const cap = m.maxLevel(kind);
              if (cap < 1) continue;
              const b = makeBuilding(
                1100 + i,
                kind,
                2 + (i % 10) * 4,
                6 + Math.floor(i / 10) * 4,
                profile === 'maximum' ? cap : profile === 'short' ? Math.max(1, cap - 1) : 1,
              );
              m.state.buildings.push(b);
              i++;
            }
          if (profile === 'busy')
            for (const b of m.state.buildings
              .filter((b) => b.kind === 'cannon' || b.kind === 'goldmine')
              .slice(0, 2)) {
              b.upgradeStart = m.clock - 345000;
              b.upgradeEnd = m.clock + 123400000;
            }
          m.state.gold = m.state.elixir = m.state.dark = profile === 'short' ? 0 : 1e9;
          m.state.gems = profile === 'short' ? 0 : 10000;
          hud.show('builders');
          hud.render();
          const modal = document.querySelector<HTMLElement>('[data-panel="builders"]')!,
            body = modal.querySelector<HTMLElement>('.builder-menu')!,
            controls = [];
          // Section headings sit directly on the dark body gradient, not on
          // the light job cards. Assess both ends of the gradient.
          const rgb = (value: string) => value.match(/\d+(?:\.\d+)?/g)!.map(Number);
          const luminance = (color: number[]) =>
            color.slice(0, 3).reduce((sum, channel, index) => {
              const s = channel / 255;
              return (
                sum +
                [0.2126, 0.7152, 0.0722][index] *
                  (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4)
              );
            }, 0);
          const modalColor = rgb(getComputedStyle(modal).backgroundColor);
          const backgrounds = (
            getComputedStyle(body).backgroundImage.match(/rgba?\([^)]*\)/g) ?? []
          ).map((stop) => {
            const value = rgb(stop);
            const alpha = value[3] ?? 1;
            return luminance(
              value
                .slice(0, 3)
                .map((channel, index) => channel * alpha + modalColor[index] * (1 - alpha)),
            );
          });
          const headingRatios = [...body.querySelectorAll('h3')].flatMap((heading) => {
            const foreground = luminance(rgb(getComputedStyle(heading).color));
            return backgrounds.map(
              (background) =>
                (Math.max(foreground, background) + 0.05) /
                (Math.min(foreground, background) + 0.05),
            );
          });
          const headingContrast = headingRatios.length ? Math.min(...headingRatios) : 0;
          const menu = builderMenu(m),
            expected = new Map(
              [...menu.suggested, ...menu.other].map((o) => [
                `builder-option:${o.kind},${o.level}`,
                o,
              ]),
            );
          for (const btn of Array.from(modal.querySelectorAll<HTMLButtonElement>('button'))) {
            btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            const r = btn.getBoundingClientRect(),
              box = modal.getBoundingClientRect();
            const name = btn.querySelector('b'),
              price = btn.querySelector('em'),
              option = expected.get(btn.dataset.action!);
            controls.push({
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
              nameClipped: !!name && name.scrollWidth > name.clientWidth + 2,
              overflow:
                btn.classList.contains('builder-option') &&
                (btn.scrollWidth > btn.clientWidth + 2 ||
                  (!!price && price.scrollWidth > price.clientWidth + 2)),
              correct:
                !option ||
                (btn.dataset.builderState === option.state &&
                  btn.innerText.includes(option.cost.toLocaleString('en-US')) &&
                  btn.innerText.includes(BUILDINGS[option.kind].name)),
              visibleLabel: btn.innerText,
            });
          }
          samples.push({
            tier,
            profile,
            controls,
            bodyOverflow: body.scrollWidth > body.clientWidth + 2,
            headingContrast,
            expected: expected.size,
            options: body.querySelectorAll('[data-builder-option]').length,
            jobs: menu.jobs.length,
            visibleJobs: body.querySelectorAll('[data-builder-job]').length,
            availability: body.querySelector('.builder-overview')?.textContent,
          });
          hud.closePanel();
        }
      m.state = base;
      scene.paused = false;
      return samples;
    });
    expect(cases).toHaveLength(24);
    expect(
      cases.filter(
        (c) =>
          c.bodyOverflow ||
          c.headingContrast < 4.5 ||
          c.expected !== c.options ||
          c.jobs !== c.visibleJobs ||
          c.controls.some(
            (b) =>
              !b.fit ||
              !b.hit ||
              b.nameClipped ||
              b.overflow ||
              !b.correct ||
              b.width < 44 ||
              b.height < 44,
          ),
      ),
    ).toEqual([]);
    audit.push({ width, height, cases });
  }
  mkdirSync(evidence, { recursive: true });
  writeFileSync(`${evidence}/verified-builders.json`, JSON.stringify(audit, null, 2));
});

test('each current upgrade and new building shortcut activates the matching map ID or Shop card', async ({
  page,
}) => {
  test.setTimeout(120000);
  await boot(page);
  const verified = await page.evaluate(async () => {
    const { BUILDINGS } = await import('/src/game/data.ts');
    const { makeBuilding } = await import('/src/game/model.ts');
    const { builderMenu } = await import('/src/game/builder-menu.ts');
    const { model: m, hud, scene } = window.__game;
    scene.paused = true;
    const base = structuredClone(m.state);
    const rows = [];
    m.state.buildings = [
      makeBuilding(1000, 'townhall', 20, 20, 18),
      makeBuilding(1001, 'builder', 2, 2, 1),
      makeBuilding(1002, 'builder', 4, 2, 1),
    ];
    m.state.king = undefined;
    m.state.heroes = {};
    m.state.gold = m.state.elixir = m.state.dark = 1e9;
    m.state.gems = 10000;
    m.state.obstacles = [];
    m.state.decorations = [];
    const newOptions = [...builderMenu(m).suggested, ...builderMenu(m).other].filter(
      (o) => !o.level,
    );
    const locateNew = (option: (typeof newOptions)[number]) => {
      hud.show('builders');
      hud.render();
      document
        .querySelector<HTMLButtonElement>(
          `[data-panel="builders"] [data-action="builder-option:${option.kind},0"]`,
        )!
        .click();
      const target = document.querySelector<HTMLButtonElement>(
        `.drawer-sheet [data-action="build:${option.kind}"]`,
      );
      const card = target?.closest('.shop-tile');
      const strip = target?.closest('.shop-strip')?.getBoundingClientRect(),
        rect = card?.getBoundingClientRect();
      rows.push({
        kind: option.kind,
        type: 'new',
        correct:
          !document.querySelector('[data-panel="builders"]') &&
          !!target &&
          document.querySelector('.shop-tabs .active')?.textContent ===
            BUILDINGS[option.kind].category &&
          !!rect &&
          !!strip &&
          rect.left >= strip.left - 2 &&
          rect.right <= strip.right + 2,
        focused: target?.disabled || document.activeElement === target,
      });
      document
        .querySelector<HTMLButtonElement>('.drawer-sheet [data-action="close-drawer"]')!
        .click();
    };
    for (const option of newOptions) locateNew(option);
    // Eagle Artillery is consumed by the TH17 merge, so its Shop row exists at an earlier tier.
    m.townhall!.level = 13;
    const eagleNew = [...builderMenu(m).suggested, ...builderMenu(m).other].find(
      (o) => o.kind === 'eagleartillery' && !o.level,
    )!;
    locateNew(eagleNew);
    m.townhall!.level = 18;
    let i = 0;
    for (const kind of Object.keys(BUILDINGS))
      if (
        kind !== 'townhall' &&
        kind !== 'builder' &&
        kind !== 'wall' &&
        m.maxCount(kind) > 0 &&
        m.maxLevel(kind) > 1
      )
        m.state.buildings.push(makeBuilding(1100 + i++, kind, 5, 5, 1));
    const options = [...builderMenu(m).suggested, ...builderMenu(m).other].filter(
      (o) => o.level > 0,
    );
    const locateUpgrade = (o: (typeof options)[number]) => {
      hud.show('builders');
      hud.render();
      document
        .querySelector<HTMLButtonElement>(
          `[data-panel="builders"] [data-action="builder-option:${o.kind},${o.level}"]`,
        )!
        .click();
      const card = document.querySelector<HTMLElement>('.building-context');
      rows.push({
        kind: o.kind,
        type: 'upgrade',
        correct:
          o.ids.includes(m.selected!) &&
          card?.dataset.anchor === String(m.selected) &&
          !document.querySelector('[data-panel="builders"]'),
        focused: document.activeElement?.getAttribute('data-action') === 'info',
      });
    };
    for (const option of options) locateUpgrade(option);
    m.townhall!.level = 13;
    m.state.buildings.push(makeBuilding(2999, 'eagleartillery', 10, 10, 1));
    locateUpgrade(
      [...builderMenu(m).suggested, ...builderMenu(m).other].find(
        (o) => o.kind === 'eagleartillery' && o.level === 1,
      )!,
    );
    m.state.buildings = m.state.buildings.filter(
      (b) => b.kind === 'townhall' || b.kind === 'builder',
    );
    m.townhall!.level = 1;
    locateUpgrade(
      [...builderMenu(m).suggested, ...builderMenu(m).other].find((o) => o.kind === 'townhall')!,
    );
    m.state = base;
    scene.paused = false;
    hud.render();
    scene.sync();
    return rows;
  });
  expect(verified.filter((r) => !r.correct || !r.focused)).toEqual([]);
  expect(verified.filter((r) => r.type === 'new').length).toBe(32);
  expect(verified.filter((r) => r.type === 'upgrade').length).toBe(47);
  mkdirSync(evidence, { recursive: true });
  writeFileSync(`${evidence}/verified-shortcuts.json`, JSON.stringify(verified, null, 2));
});

test('passive countdowns, builder availability and live recommendation changes preserve row identity', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await boot(page);
  await page.evaluate(async () => {
    const { makeBuilding } = await import('/src/game/model.ts');
    const { model: m, hud, scene } = window.__game;
    scene.paused = true;
    m.state.buildings = [
      makeBuilding(1000, 'townhall', 20, 20, 5),
      makeBuilding(1001, 'builder', 2, 2, 1),
      makeBuilding(1002, 'builder', 4, 2, 1),
      makeBuilding(1003, 'cannon', 6, 6, 1),
      makeBuilding(1004, 'goldmine', 8, 8, 1),
      makeBuilding(1005, 'goldstorage', 10, 10, 1),
    ];
    m.state.king = undefined;
    m.state.heroes = {};
    m.state.gold = m.state.elixir = 0;
    m.state.gems = 0;
    m.state.obstacles = [];
    for (const [i, b] of m.state.buildings.slice(4).entries()) {
      b.upgradeStart = m.clock - 60000;
      b.upgradeEnd = m.clock + 120000 + i * 60000;
    }
    hud.show('builders');
    hud.render();
  });
  const menu = page.locator('.builder-menu'),
    job = menu.locator('[data-builder-job="building:1004"]'),
    row = menu.locator('[data-action="builder-option:cannon,1"]');
  await expect(row).toHaveAttribute('data-builder-state', 'builders');
  await expect(row).toContainText('Waiting for a builder');
  await expect(row).toContainText('Need 1,000 Gold');
  await expect(menu.locator('.builder-overview')).toContainText('0 / 2');
  const timer = job.locator('[data-upgrade]'),
    first = await timer.textContent(),
    progress = await job.locator('progress').getAttribute('value'),
    retainedJob = await job.elementHandle(),
    retainedRow = await row.elementHandle();
  await row.focus();
  await page.evaluate(() => {
    const m = window.__game.model;
    m.clock += 10000;
    m.changed(true);
  });
  await expect(timer).not.toHaveText(first!);
  await expect(job.locator('progress')).not.toHaveAttribute('value', progress!);
  expect(await retainedJob!.evaluate((el) => el.isConnected)).toBe(true);
  await page.evaluate(() => {
    const m = window.__game.model;
    m.state.gold = 100000;
    m.changed(true);
  });
  await expect(row).toHaveAttribute('data-builder-state', 'builders');
  await expect(row).not.toContainText('Need 1,000 Gold');
  await expect(row).toBeFocused();
  expect(await retainedRow!.evaluate((el) => el.isConnected)).toBe(true);
  await page.evaluate(() => {
    const m = window.__game.model;
    m.state.buildings.find((b) => b.id === 1005)!.upgradeEnd = m.clock + 10000;
    m.changed(true);
  });
  await expect(menu.locator('[data-builder-job]').first()).toHaveAttribute(
    'data-builder-job',
    'building:1005',
  );
  await expect(row).toBeFocused();
  expect(await retainedJob!.evaluate((el) => el.isConnected)).toBe(true);
  await page.evaluate(() => {
    const m = window.__game.model;
    delete m.state.buildings.find((b) => b.id === 1005)!.upgradeEnd;
    m.changed(true);
  });
  await expect(row).toHaveAttribute('data-builder-state', 'ready');
  await expect(row).toBeFocused();
  await expect(menu.locator('.builder-overview')).toContainText('1 / 2');
  await job.focus();
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.tick(m.state.buildings.find((b) => b.id === 1004)!.upgradeEnd! + 1);
    hud.render();
  });
  await expect(job).toHaveCount(0);
  await expect(page.locator('.modal [data-action="close"]')).toBeFocused();
  await page.locator('.modal [data-action="close"]').click();
  await expect(menu).toHaveCount(0);
});

test('special building work and every hero job open their exact destinations with Back navigation', async ({
  page,
}) => {
  test.setTimeout(90000);
  await boot(page);
  const results = await page.evaluate(async () => {
    const { makeBuilding } = await import('/src/game/model.ts');
    const { HERO_KINDS } = await import('/src/game/native-hero-data.ts');
    const { model: m, hud, scene } = window.__game;
    scene.paused = true;
    const base = structuredClone(m.state);
    m.state.buildings = [
      makeBuilding(1000, 'townhall', 20, 20, 18),
      makeBuilding(1001, 'builder', 2, 2, 1),
      makeBuilding(1002, 'herohall', 5, 5, 12),
    ];
    m.state.obstacles = [];
    m.state.decorations = [];
    m.state.gems = 10000;
    const fields = [
      ['cannon', 7, { improving: 'gearup' }, 'Gear Up'],
      ['airdefense', 13, { improving: 'supercharge' }, 'Supercharge 1'],
      [
        'craftingstation',
        1,
        { improving: 'module', moduleUpgrade: { kind: 'candle', module: 1 } },
        'Damage level 2',
      ],
      ['goldmine', 1, { constructing: true }, 'Construction'],
    ];
    for (const [i, [kind, level, extra, label]] of fields.entries()) {
      const b = Object.assign(makeBuilding(1100 + i, kind, 10, 10, level), extra, {
        upgradeStart: m.clock - 1000,
        upgradeEnd: m.clock + 10000 + i * 10000,
      });
      m.state.buildings.push(b);
    }
    const th = m.townhall!;
    th.improving = 'guardian';
    th.guardian = 'logger';
    th.guardianLevel = 1;
    th.upgradeStart = m.clock - 1000;
    th.upgradeEnd = m.clock + 50000;
    for (const [i, hero] of HERO_KINDS.entries()) {
      const progress = {
        level: 1,
        upgradeStart: m.clock - 1000,
        upgradeEnd: m.clock + 60000 + i * 10000,
      };
      if (hero === 'king') m.state.king = progress;
      else (m.state.heroes ??= {})[hero] = progress;
    }
    const rows = [];
    for (const [i, [kind, level, extra, label]] of fields.entries()) {
      hud.show('builders');
      hud.render();
      const row = document.querySelector<HTMLButtonElement>(
        `[data-builder-job="building:${1100 + i}"]`,
      )!;
      const text = row.textContent;
      row.click();
      rows.push({
        kind,
        correct:
          text?.includes(label) &&
          m.selected === 1100 + i &&
          !!document.querySelector(`.building-context [data-action="finish:${1100 + i}"]`),
      });
    }
    hud.show('builders');
    hud.render();
    const guardian = document.querySelector<HTMLButtonElement>(
      '[data-builder-job="building:1000"]',
    )!;
    const label = guardian.textContent;
    guardian.click();
    rows.push({
      kind: 'guardian',
      correct: label?.includes('Guardian level 2') && m.selected === 1000,
    });
    th.level = 17;
    th.improving = 'weapon';
    th.weaponLevel = 1;
    hud.show('builders');
    hud.render();
    const weapon = document.querySelector<HTMLButtonElement>('[data-builder-job="building:1000"]')!;
    const weaponLabel = weapon.textContent;
    weapon.click();
    rows.push({
      kind: 'weapon',
      correct: weaponLabel?.includes('Weapon level 2') && m.selected === 1000,
    });
    th.level = 18;
    th.improving = 'guardian';
    for (const hero of HERO_KINDS) {
      hud.show('builders');
      hud.render();
      const row = document.querySelector<HTMLButtonElement>(`[data-builder-job="hero:${hero}"]`)!;
      row.click();
      const finish = document.querySelector<HTMLButtonElement>(
        `[data-panel="heroes"] [data-action="hero-finish:${hero}"]`,
      );
      const back = document.querySelector<HTMLButtonElement>(
        '[data-panel="heroes"] [data-action="panel-back"]',
      );
      const correct = !!finish && document.activeElement === finish && !!back;
      back?.click();
      rows.push({
        kind: hero,
        correct:
          correct &&
          !!document.querySelector('[data-panel="builders"]') &&
          document.activeElement?.getAttribute('data-action') === `hero-builder-job:${hero}`,
      });
    }
    m.state = base;
    scene.paused = false;
    hud.closePanel();
    hud.render();
    return rows;
  });
  expect(results.filter((r) => !r.correct)).toEqual([]);
});

test.describe('Builder menu touch navigation', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  test('maximum-hut and empty-work states, cutouts, directory Back and Shop close remain usable', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Safe-area simulation uses CDP.');
    const cdp = await page.context().newCDPSession(page);
    // The synthetic maximum-hut fixture deliberately stacks every building
    // at one location. Do not reload that invalid, possibly auto-saved layout
    // between the two responsive checks: recovery is tested separately.
    await boot(page);
    for (const { width, height, insets } of [
      { width: 390, height: 844, insets: { top: 59, left: 0, right: 0, bottom: 34 } },
      { width: 568, height: 320, insets: { top: 0, left: 59, right: 59, bottom: 21 } },
    ]) {
      await page.setViewportSize({ width, height });
      await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets } as never);
      await page.evaluate(async () => {
        const { BUILDINGS } = await import('/src/game/data.ts');
        const { makeBuilding } = await import('/src/game/model.ts');
        const { model: m, hud, scene } = window.__game;
        scene.paused = true;
        m.state.buildings = [makeBuilding(1000, 'townhall', 20, 20, 18)];
        m.state.king = undefined;
        m.state.heroes = {};
        m.state.obstacles = [];
        m.state.decorations = [];
        m.state.gold = m.state.elixir = m.state.dark = 1e9;
        m.state.gems = 10000;
        let id = 1001;
        for (const kind of Object.keys(BUILDINGS))
          if (kind !== 'townhall' && kind !== 'wall') {
            const count = m.maxCount(kind),
              level = m.maxLevel(kind);
            if (level)
              for (let i = 0; i < count; i++)
                m.state.buildings.push(makeBuilding(id++, kind, 10, 10, level));
          }
        hud.render();
      });
      const counter = page.locator('.status-chips [data-action="builders"]');
      await counter.tap();
      const menu = page.locator('.builder-menu');
      await expect(menu).toContainText('All builders are free.');
      await expect(menu).toContainText('No available building-level upgrades or construction.');
      await expect(menu).toContainText('No other building-level options.');
      await expect(menu.locator('[data-action="builder-hut"]')).toContainText('huts owned');
      const fit = await page.getByRole('dialog', { name: 'Builders' }).evaluate(
        (el, safe) =>
          Array.from(el.querySelectorAll<HTMLButtonElement>('button')).every((btn) => {
            btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            const r = btn.getBoundingClientRect();
            return (
              r.left >= safe.left - 1 &&
              r.right <= innerWidth - safe.right + 1 &&
              r.top >= safe.top - 1 &&
              r.bottom <= innerHeight - safe.bottom + 1 &&
              r.width >= 44 &&
              r.height >= 44 &&
              btn.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
            );
          }),
        insets,
      );
      expect(fit).toBe(true);
      await page.screenshot({ path: `${evidence}/notch-${width}x${height}.png` });
      const browse = menu.getByRole('button', { name: 'Browse all buildings' });
      await browse.tap();
      await page.getByRole('button', { name: 'Back to Builders' }).tap();
      await expect(browse).toBeFocused();
      await menu.locator('[data-action="builder-hut"]').tap();
      await expect(page.locator('.drawer-sheet [data-action="build:builder"]')).toBeDisabled();
      await page.locator('.drawer-sheet [data-action="close-drawer"]').tap();
      await expect(counter).toBeFocused();
    }
  });
});
