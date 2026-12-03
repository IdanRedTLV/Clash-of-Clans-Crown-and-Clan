import { expect, test, type Page } from '@playwright/test';
import type { BuildingKind, TroopKind, SpellKind } from '../../src/game/data';
import { mkdirSync, writeFileSync } from 'node:fs';

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  reducedMotion: 'reduce',
});
const families = ['all', 'elixir', 'dark', 'super', 'siege', 'spells'];
const sizes = [
  [390, 844],
  [568, 320],
  [320, 568],
  [844, 390],
  [1440, 960],
];
const evidence = 'output/ui-page-iterations/04-army';

async function boot(page: Page) {
  await page.goto('/?lazyart');
  await page.waitForFunction(() => window.__game?.scene.artSettled);
  await expect(page.locator('#loading')).toBeHidden();
  await page.locator('[data-action="skip-tutorial"]').tap();
}
async function lateVillage(page: Page) {
  await page.evaluate(async () => {
    const m = window.__game.model;
    const { makeBuilding } = await import('/src/game/model.ts');
    const { maxLevelFor, TROOP_KEYS, maxTroopLevel } = await import('/src/game/data.ts');
    m.townhall!.level = 18;
    for (const kind of [
      'barracks',
      'darkbarracks',
      'spellfactory',
      'darkspellfactory',
      'workshop',
      'laboratory',
      'camp',
      'darkstorage',
    ] as BuildingKind[]) {
      const level = maxLevelFor(kind, 18);
      const b = m.state.buildings.find((b) => b.kind === kind);
      if (b) b.level = level;
      else m.state.buildings.push(makeBuilding(m.state.nextId++, kind, 32, 32, level));
    }
    for (let i = 0; i < 3; i++)
      m.state.buildings.push(
        makeBuilding(m.state.nextId++, 'camp', 30 - i * 5, 30, maxLevelFor('camp', 18)),
      );
    m.state.troopLevels ??= {};
    for (const k of TROOP_KEYS) m.state.troopLevels[k] = maxTroopLevel(k);
    m.state.dark = 0;
    m.state.superBoosts = { superbarbarian: m.clock + 3600000 };
    m.state.army.superbarbarian = 1;
    m.state.spells.lightning = 1;
    m.addMagicItem('super-potion', 1);
    m.changed();
  });
}
for (const profile of ['starter', 'late'] as const) {
  test(`all Army families, every tile and its real preparation controls: ${profile}`, async ({
    page,
  }) => {
    test.setTimeout(120000);
    await boot(page);
    if (profile === 'late') await lateVillage(page);
    await page.locator('.train-add').tap();
    const observations = [];
    mkdirSync(evidence, { recursive: true });
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      for (const family of families) {
        await page.locator('#army-family').selectOption(family);
        const context = `${profile} ${width}×${height} ${family}`;
        const view = await page.locator('.army-strip').evaluate(async (strip) => {
          const { TROOPS, SPELLS } = await import('/src/game/data.ts');
          const m = window.__game.model;
          const box = strip.getBoundingClientRect();
          const header = document.querySelector('.army-head')!;
          const headerBox = header.getBoundingClientRect();
          const problems: string[] = [];
          const cards = [...strip.querySelectorAll<HTMLElement>('.army-tile')].map((tile) => {
            const tileBox = tile.getBoundingClientRect();
            const prepared = tile.querySelector<HTMLElement>('[data-army-count]')!;
            const [type, key] = prepared.dataset.armyCount!.split(':');
            const troop = type === 'troop';
            const kind = key as TroopKind;
            const spell = key as SpellKind;
            const def = troop ? TROOPS[kind] : SPELLS[spell];
            const count = troop ? m.state.army[kind] : m.state.spells[spell];
            const room = troop ? m.troopRoom(kind) : m.spellRoom(spell);
            const issue = troop ? m.troopTrainingIssue(kind) : m.spellTrainingIssue(spell);
            const add = tile.querySelector<HTMLButtonElement>(
              `[data-action="${troop ? 'train' : 'brew'}:${key}"]`,
            )!;
            const fill = tile.querySelector<HTMLButtonElement>('[data-army-fill]')!;
            const remove = tile.querySelector<HTMLButtonElement>(
              `[data-action="remove-${type}:${key}"]`,
            )!;
            const removeAll = tile.querySelector<HTMLButtonElement>(
              `[data-action="remove-all-${type}:${key}"]`,
            )!;
            const info = tile.querySelector<HTMLButtonElement>('.troop-info-button')!;
            const description = (message: string) => problems.push(`${key}: ${message}`);
            if (
              !tile
                .querySelector('h3')!
                .textContent!.includes(troop ? def.name : def.name.replace(' Spell', ''))
            )
              description('name');
            if (
              prepared.textContent !== String(count) ||
              tile.dataset.armyPrepared !== String(count > 0)
            )
              description('prepared count');
            if (
              add.disabled !== !room ||
              tile.querySelector('.shop-tile-art')!.hasAttribute('data-add') !== !!room
            )
              description('add eligibility');
            if (issue && (add.textContent!.trim() !== issue.label || add.title !== issue.message))
              description('unlock reason');
            if (
              fill.disabled !== !room ||
              fill.textContent!.trim() !== (room ? `Fill +${room}` : 'Fill')
            )
              description('fill quote');
            if (remove.disabled !== !count || removeAll.disabled !== !(count > 1))
              description('remove eligibility');
            if (info.disabled || info.getAttribute('aria-label') !== `About ${def.name}`)
              description('info action');
            if (troop) {
              const five = tile.querySelector<HTMLButtonElement>(
                `[data-action="train-five:${key}"]`,
              )!;
              if (five.disabled !== room < 5) description('five eligibility');
            }
            const controls = [...tile.querySelectorAll<HTMLButtonElement>('button')].map((b) => {
              const r = b.getBoundingClientRect();
              return {
                action: b.dataset.action,
                text: b.innerText,
                enabled: !b.disabled,
                overflow: b.scrollWidth - b.clientWidth,
                clipped:
                  r.left < tileBox.left - 1 ||
                  r.right > tileBox.right + 1 ||
                  r.bottom > tileBox.bottom + 1,
                below: r.bottom > box.bottom + 1,
              };
            });
            if (controls.some((c) => c.clipped || c.overflow > 1)) description('clipped control');
            return { key, type, count, room, locked: !!issue, controls };
          });
          const headerProblems = [...header.querySelectorAll<HTMLElement>('button,input,select')]
            .filter((el) => {
              const r = el.getBoundingClientRect();
              return r.left < headerBox.left - 1 || r.right > headerBox.right + 1;
            })
            .map((el) => el.id || el.dataset.action);
          const tools = [...strip.querySelectorAll<HTMLButtonElement>('.army-actions button')].map(
            (el) => ({
              action: el.dataset.action,
              visible: el.getBoundingClientRect().bottom <= box.bottom + 1,
              written: !!el.getAttribute('aria-label'),
            }),
          );
          return {
            cards,
            problems,
            headerProblems,
            tools,
            stripHeight: strip.clientHeight,
            stripScroll: strip.scrollHeight,
          };
        });
        expect(view.cards.length, context).toBeGreaterThan(0);
        expect(view.problems, context).toEqual([]);
        expect(view.headerProblems, context).toEqual([]);
        expect(
          view.tools.filter((x) => !x.visible || !x.written),
          context,
        ).toEqual([]);
        observations.push({ profile, width, height, family, ...view });
        if (width === 390 && family === 'all') expect(view.cards.length).toBe(75);
      }
    }
    writeFileSync(`${evidence}/verified-${profile}.json`, JSON.stringify(observations, null, 2));
  });
}

test('filters and shortcuts reset both axes; compact touch can reach Super Troop options', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Native touch injection uses CDP.');
  await page.setViewportSize({ width: 568, height: 320 });
  await boot(page);
  await lateVillage(page);
  await page.locator('.train-add').tap();
  const strip = page.locator('.army-strip');
  await strip.evaluate((el) => {
    el.scrollLeft = el.scrollWidth;
    el.scrollTop = el.scrollHeight;
  });
  expect(await strip.evaluate((el) => el.scrollLeft)).toBeGreaterThan(100);
  await page.locator('#army-family').selectOption('super');
  expect(await strip.evaluate((el) => [el.scrollLeft, el.scrollTop])).toEqual([0, 0]);
  const tile = strip.locator('.army-tile').first();
  const rect = (await tile.boundingBox())!;
  const box = (await strip.boundingBox())!;
  const session = await page.context().newCDPSession(page);
  const x = rect.x + 20;
  const y = box.y + box.height - 17;
  await session.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x, y, id: 1 }],
  });
  for (let step = 1; step <= 7; step++) {
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x, y: y - step * 13, id: 1 }],
    });
  }
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(() => strip.evaluate((el) => el.scrollTop)).toBeGreaterThan(20);
  // Chromium may consume the first tap during a kinetic fling to stop it.
  // Let the real touch scroll settle before activating a separate header control.
  await expect
    .poll(async () => {
      const position = await strip.evaluate((el) => el.scrollTop);
      await page.waitForTimeout(250);
      return (await strip.evaluate((el) => el.scrollTop)) === position;
    })
    .toBe(true);
  await page.locator('[data-action="army-jump:troops"]').tap();
  await expect.poll(() => strip.evaluate((el) => [el.scrollLeft, el.scrollTop])).toEqual([0, 0]);
  await expect(strip.locator('[data-action="clear-army"]')).toBeInViewport({ ratio: 1 });
  await page.locator('#army-search').fill('no match');
  await expect(strip.locator('.army-empty')).toBeVisible();
  await strip.locator('[data-action="army-filter-clear"]').tap();
  await expect(page.locator('#army-search')).toHaveValue('');
  await expect(page.locator('#army-family')).toHaveValue('all');
  await page.locator('[data-action="army-jump:spells"]').tap();
  await expect(strip.locator('[data-action="brew:lightning"]')).toBeInViewport({ ratio: 0.8 });
  await page.locator('[data-action="army-jump:troops"]').tap();
  await expect(strip.locator('[data-action="heroes"]')).toBeInViewport({ ratio: 1 });
  await session.detach();
});

test('held preparation updates housing live, stops at capacity and retains unavailable prepared units', async ({
  page,
}) => {
  await boot(page);
  await page.locator('.train-add').tap();
  const header = page.locator('[data-action="army-jump:troops"]');
  const add = page.locator('[data-action="train:swordsman"]');
  await add.hover();
  await page.mouse.down();
  await expect(header).toHaveAttribute('data-capacity-state', 'full');
  await expect(header).toHaveAttribute('aria-description', 'Housing full');
  await page.waitForTimeout(350);
  expect(await page.evaluate(() => window.__game.model.armySize)).toBe(
    await page.evaluate(() => window.__game.model.capacity),
  );
  await page.mouse.up();
  await expect(add).toBeDisabled();
  const tile = page.locator('.army-tile').filter({ has: add });
  await expect(tile.locator('.army-prepared-count')).toContainText('ready');
  await expect(tile).toHaveAttribute('data-army-prepared', 'true');
  await tile.locator('[data-action="remove-troop:swordsman"]').tap();
  await expect(add).toBeEnabled();
  await tile.locator('[data-action="remove-all-troop:swordsman"]').tap();
  await expect(tile).toHaveAttribute('data-army-prepared', 'false');

  await page.evaluate(() => {
    const m = window.__game.model;
    m.state.army.wizard = 2;
    m.state.spells.rage = 1;
    m.changed();
  });
  await page.locator('#army-show').selectOption('ready');
  const wizard = page
    .locator('.army-tile')
    .filter({ has: page.locator('[data-action="train:wizard"]') });
  await expect(wizard).toHaveAttribute('data-army-state', 'locked');
  await expect(wizard).toHaveAttribute('data-army-prepared', 'true');
  await expect(wizard.locator('.army-prepared-count')).toHaveText('2 ready');
  await expect(wizard.locator('[data-action="remove-all-troop:wizard"]')).toBeEnabled();
  await expect(page.locator('[data-action="brew:rage"]')).toBeDisabled();
  await expect(page.locator('[data-action="army-jump:spells"]')).toHaveAttribute(
    'data-capacity-state',
    'over-capacity',
  );
  await expect(page.locator('.army-over-capacity')).toContainText('Deploy or remove spells');
});

test('compact Army pickers fit their longest labels without shrinking the search prompt', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await boot(page);
  await page.locator('.train-add').tap();
  await page.getByLabel('Army availability').selectOption('unlocked');
  const search = page.getByRole('searchbox', { name: 'Search troops and spells' });
  expect(
    await search.evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
  ).toBeGreaterThanOrEqual(16);
  const clipped = await page.locator('.army-filters').evaluate(async (filters) => {
    await document.fonts.ready;
    const context = document.createElement('canvas').getContext('2d')!;
    return [...filters.querySelectorAll<HTMLInputElement | HTMLSelectElement>('select,input')]
      .filter((control) => {
        const style = getComputedStyle(control);
        const usableWidth =
          control.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
        context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        const labels =
          control instanceof HTMLSelectElement
            ? [...control.options].map((option) => option.label)
            : [control.placeholder];
        return labels.some((label) => context.measureText(label).width > usableWidth + 1);
      })
      .map((control) => control.id);
  });
  expect(clipped).toEqual([]);
  await expect(page.getByLabel('Army family')).toHaveCSS('background-image', /url\(/);
  await page.getByLabel('Army family').selectOption('elixir');
  await expect(page.locator('.army-tile[data-army-prepared="true"]').first()).toBeVisible();
});

test('transient notices stay clear of Shop tabs and Army actions in compact landscape', async ({
  page,
}) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await boot(page);
  for (const [launcher, drawer] of [
    ['.shop-btn', 'shop'],
    ['.train-add', 'army'],
  ]) {
    await page.evaluate(() => window.__game.hud.toast('Diggy is ready at the Pet House!'));
    await page.locator(launcher).tap();
    const toast = page.locator('#toast');
    await expect(toast).toHaveClass('show');
    await expect
      .poll(() =>
        toast.evaluate((el) => {
          const message = el.getBoundingClientRect();
          const sheet = document.querySelector('.drawer-sheet')!.getBoundingClientRect();
          return message.bottom <= sheet.top && message.top >= 0;
        }),
      )
      .toBe(true);
    if (drawer === 'shop') {
      await page.getByRole('tab', { name: 'Resources' }).tap();
      await expect(page.getByRole('tab', { name: 'Resources' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
    } else {
      const remove = page.locator('[data-action="remove-troop:swordsman"]');
      const count = page.locator('[data-army-count="troop:swordsman"]');
      const before = Number(await count.textContent());
      await expect(remove).toBeInViewport({ ratio: 1 });
      await remove.tap();
      await expect(count).toHaveText(String(before - 1));
    }
    await page.locator('[data-action="close-drawer"]').tap();
  }
});

test('every Super Troop quote, availability filter, cancellation and potion action agrees with the model', async ({
  page,
}) => {
  await boot(page);
  await lateVillage(page);
  await page.locator('.train-add').tap();
  await page.locator('#army-show').selectOption('unlocked');
  const unlocked = await page.evaluate(async () => {
    const { TROOP_KEYS, SPELL_KEYS } = await import('/src/game/data.ts');
    const m = window.__game.model;
    return (
      TROOP_KEYS.filter((k) => m.troopUnlocked(k)).length +
      SPELL_KEYS.filter((k) => m.spellUnlocked(k)).length
    );
  });
  await expect(page.locator('.army-tile')).toHaveCount(unlocked);
  await page.locator('#army-show').selectOption('all');
  await page.locator('#army-family').selectOption('super');
  await expect(page.locator('.army-tile')).toHaveCount(17);
  const mismatches = await page.locator('.army-tile').evaluateAll(async (tiles) => {
    const { superOriginal, superLicence, superMinimum } =
      await import('/src/game/special-troops.ts');
    const m = window.__game.model;
    const problems: string[] = [];
    for (const tile of tiles) {
      const kind = tile
        .querySelector<HTMLElement>('[data-army-count]')!
        .dataset.armyCount!.split(':')[1] as TroopKind;
      const original = superOriginal(kind)!;
      const cost = Number(superLicence(kind)?.ResourceCost);
      const active = (m.state.superBoosts?.[kind] ?? 0) > m.clock;
      const boost = tile.querySelector<HTMLButtonElement>('[data-action^="boost-super:"]');
      const potion = tile.querySelector<HTMLButtonElement>('[data-action^="super-potion:"]');
      const cancel = tile.querySelector<HTMLButtonElement>(
        '[data-action^="super-cancel-request:"]',
      );
      const eligible =
        m.townhallLevel >= m.superMinimumTownHall(kind) &&
        m.troopLevel(original) >= superMinimum(kind) &&
        !m.superBoostCapacityIssue(kind);
      if (active) {
        if (boost || potion || !cancel || cancel.disabled) problems.push(kind + ': active actions');
      } else {
        if (!boost || !potion || cancel) problems.push(kind + ': inactive actions');
        else {
          if (!boost.innerText.includes(cost.toLocaleString('en-US')))
            problems.push(kind + ': boost price');
          const currencyPossible = m.state.dark >= cost || m.resourceCap('dark') >= cost;
          if (boost.disabled !== !(eligible && currencyPossible) || potion.disabled !== !eligible)
            problems.push(kind + ': boost eligibility');
          if (
            eligible &&
            currencyPossible &&
            !boost.getAttribute('aria-description')?.includes('Need Dark Elixir')
          )
            problems.push(kind + ': wallet explanation');
        }
      }
    }
    return problems;
  });
  expect(mismatches).toEqual([]);
  await page.locator('#army-search').fill('Super Barbarian');
  const tile = page.locator('.army-tile').first();
  await tile.locator('[data-action="super-cancel-request:superbarbarian"]').tap();
  await expect(tile).toContainText('without a refund');
  await tile.locator('[data-action="super-cancel-keep"]').tap();
  await expect(tile.locator('[data-army-count="troop:superbarbarian"]')).toHaveText('1');
  await tile.locator('[data-action="super-cancel-request:superbarbarian"]').tap();
  await tile.locator('[data-action="super-cancel-confirm:superbarbarian"]').tap();
  await expect(tile.locator('[data-army-count="troop:superbarbarian"]')).toHaveText('0');
  await expect(tile.locator('[data-action="train:superbarbarian"]')).toBeDisabled();
  await tile.locator('[data-action="super-potion:superbarbarian"]').tap();
  await expect(tile.locator('[data-action="train:superbarbarian"]')).toBeEnabled();
  expect(await page.evaluate(() => window.__game.model.magicItemCount('super-potion'))).toBe(0);
  await page.locator('#army-search').fill('Super Minion');
  await page.locator('[data-action="boost-super:superminion"]').tap();
  await expect(page.locator('.shortfall-body')).toBeVisible();
  await page.locator('.shortfall-body [data-action="close"]').tap();
  await expect(page.locator('#army-search')).toHaveValue('Super Minion');
  await page.evaluate(() => {
    const m = window.__game.model;
    m.state.army.swordsman = m.capacity + 1;
    m.addMagicItem('power-potion', 1);
    m.usePotion('power-potion');
    m.changed();
  });
  await expect(page.locator('.army-over-capacity')).toContainText('Your troops are kept');
  await expect(page.locator('.army-over-capacity')).toContainText('Power Potion');
  await expect(page.locator('[data-siege-reserve]')).toBeVisible();
});
