import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

test.use({ reducedMotion: 'reduce' });
const evidence = 'output/ui-page-iterations/14-troop-details';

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
    const { TROOP_KEYS } = await import('/src/game/data.ts');
    const { model: m, scene, game } = window.__game;
    scene.paused = true;
    game.loop.sleep();
    m.state.buildings = [makeBuilding(1001, 'townhall', 20, 20, 18)];
    let id = 1010;
    for (const kind of ['barracks', 'darkbarracks', 'workshop', 'laboratory', 'camp']) {
      m.state.buildings.push(makeBuilding(id++, kind, 10, 10, m.maxLevel(kind)));
    }
    m.state.troopLevels = Object.fromEntries(TROOP_KEYS.map((k) => [k, 1]));
    m.state.elixir = m.state.dark = 10000000;
    m.state.boosts = {};
    m.state.superBoosts = {};
    m.state.obstacles = [];
    m.state.decorations = [];
    m.state.research = undefined;
  });
}

test('every troop presentation shows source-based availability, levels, research and readable controls at five viewports', async ({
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
      const { TROOP_KEYS, TROOPS, maxTroopLevel } = await import('/src/game/data.ts');
      const { makeBuilding } = await import('/src/game/model.ts');
      const { superOriginal, isSiege } = await import('/src/game/special-troops.ts');
      const { model: m, hud } = window.__game;
      const base = structuredClone(m.state);
      const out = [];
      for (const profile of ['starter', 'funded', 'maximum', 'potion', 'full']) {
        m.state = structuredClone(base);
        if (profile === 'starter') {
          m.state.buildings = [
            makeBuilding(1001, 'townhall', 20, 20, 1),
            makeBuilding(1002, 'barracks', 10, 10, 1),
            makeBuilding(1003, 'camp', 10, 10, 1),
          ];
        }
        if (profile === 'maximum')
          m.state.troopLevels = Object.fromEntries(TROOP_KEYS.map((k) => [k, maxTroopLevel(k)]));
        if (profile === 'potion') m.state.boosts = { army: { end: m.clock + 3600000 } };
        if (profile === 'full') {
          m.state.army.swordsman = m.capacity;
          m.state.army.wallwrecker = m.siegeCapacity;
        }
        for (const kind of TROOP_KEYS) {
          const original = superOriginal(kind);
          if (profile === 'maximum')
            m.state.superBoosts = original ? { [kind]: m.clock + 86400000 } : {};
          hud.inspectedTroop = kind;
          hud.show('troop-info');
          hud.render();
          const dialog = document.querySelector<HTMLElement>('[data-panel="troop-info"]')!;
          const body = dialog.querySelector<HTMLElement>('.troop-info-body')!;
          const scroll = body.querySelector<HTMLElement>('.troop-info-scroll')!;
          const hero = body.querySelector<HTMLElement>('.troop-info-hero')!;
          const status = body.querySelector<HTMLElement>('[data-troop-availability]')!;
          const research = body.querySelector<HTMLElement>('[data-troop-research-kind]')!;
          const issue = m.troopTrainingIssue(kind),
            room = m.troopRoom(kind);
          const level = m.armyLevel(kind),
            shown = m.troopDisplayLevel(kind) + level - m.troopLevel(kind);
          const stats = m.troopStats(kind, level);
          const baseKind = original ?? kind,
            current = m.troopLevel(baseKind),
            maximum = maxTroopLevel(baseKind);
          const rows = Array.from(body.querySelectorAll<HTMLElement>('.troop-stats > div')).map(
            (el) => ({
              label: el.querySelector('dt')!.textContent!,
              value: el.querySelector('dd')!.textContent!,
              group: el.dataset.troopStatGroup,
              overflow:
                el.scrollWidth > el.clientWidth + 1 ||
                el.querySelector('dd')!.scrollWidth > el.querySelector('dd')!.clientWidth + 1,
            }),
          );
          const find = (label: string) => rows.find((r) => r.label === label)?.value;
          const controls = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button')).map(
            (el) => {
              const r = el.getBoundingClientRect(),
                p = dialog.getBoundingClientRect();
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
          const quote = research.querySelector('.troop-research-quote');
          const checks = {
            title: hero.querySelector('h2')!.textContent === TROOPS[kind].name,
            level: hero.querySelector('.eyebrow')!.textContent!.includes(`LEVEL ${shown}`),
            hitpoints: find('Hitpoints') === stats.hp.toLocaleString('en-US'),
            space:
              find(isSiege(kind) ? 'Siege reserve space' : 'Housing space') === String(stats.space),
            coreFirst:
              rows.findIndex((r) => r.label === 'Hitpoints') <= 3 &&
              rows.every(
                (r, i) =>
                  r.group !== 'ability' || rows.slice(i).every((x) => x.group === 'ability'),
              ),
            unique: new Set(rows.map((r) => r.label)).size === rows.length,
            status:
              status.dataset.troopAvailability === (issue ? 'locked' : room ? 'ready' : 'full') &&
              (issue
                ? status.textContent!.includes(issue.message)
                : room
                  ? status.textContent!.includes(`Room for ${room} more`)
                  : true),
            prepared: status.textContent!.includes(
              `${(m.state.army[kind] ?? 0).toLocaleString('en-US')} prepared`,
            ),
            boost: !original || profile !== 'maximum' || !!status.querySelector('[data-boost-end]'),
            research:
              research.dataset.troopResearchKind === baseKind &&
              research.textContent!.includes(
                `Level ${current}${current >= maximum ? ' · Max' : ` → ${current + 1}`}`,
              ) &&
              (current >= maximum ||
                quote?.textContent?.includes(m.researchCost(baseKind).toLocaleString('en-US'))),
            description: !hero
              .querySelector('p')!
              .textContent!.match(/ · (Barracks|Dark Barracks|Siege Workshop) level \d+\./),
            noInvalidNumbers: !/NaN|undefined|Infinity/.test(body.innerText),
            fit: [body, scroll, hero, status, research].every(
              (el) => el.scrollWidth <= el.clientWidth + 1,
            ),
          };
          out.push({ profile, kind, rows, controls, checks });
        }
        hud.closePanel();
      }
      return out;
    });
    expect(samples).toHaveLength(57 * 5);
    expect(
      samples
        .filter((s) => Object.values(s.checks).some((ok) => !ok))
        .map((s) => ({ kind: s.kind, profile: s.profile, checks: s.checks })),
    ).toEqual([]);
    expect(samples.flatMap((s) => s.rows).filter((r) => r.overflow)).toEqual([]);
    expect(
      samples
        .flatMap((s) => s.controls)
        .filter((c) => !c.fit || !c.hit || c.width < 44 || c.height < 44),
    ).toEqual([]);
    audit.push({ width, height, samples });
  }
  mkdirSync(evidence, { recursive: true });
  writeFileSync(`${evidence}/regression-audit.json`, JSON.stringify(audit, null, 2));
});

test('every troop Info, Train, Research, Back and Close action targets the intended troop', async ({
  page,
}) => {
  test.setTimeout(120000);
  await boot(page);
  await prepare(page);
  const results = await page.evaluate(async () => {
    const { TROOP_KEYS } = await import('/src/game/data.ts');
    const { superOriginal } = await import('/src/game/special-troops.ts');
    const { hud } = window.__game;
    hud.showDrawer('army');
    const results = [];
    const query = (selector: string) => document.querySelector<HTMLElement>(selector);
    for (const kind of TROOP_KEYS) {
      const selector = `[data-action="troop-info:${kind}"]`;
      const base = superOriginal(kind) ?? kind;
      const opener = query(selector)!;
      opener.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      opener.click();
      const info = query('[data-panel="troop-info"]')!;
      const correct =
        info.querySelector<HTMLElement>('[data-troop-kind]')?.dataset.troopKind === kind;
      const content = info.querySelector<HTMLElement>('.troop-info-scroll')!;
      content.scrollTop = 92;
      const previousScroll = content.scrollTop;
      info.querySelector<HTMLButtonElement>(`[data-action="research-view:${base}"]`)!.click();
      const target = query(`[data-research-kind="${base}"] h3`);
      const research = !!target && target === document.activeElement;
      query('[data-panel="research"] [data-action="panel-back"]')!.click();
      const back =
        query('[data-panel="troop-info"] [data-troop-kind]')?.dataset.troopKind === kind &&
        query('.troop-info-scroll')?.scrollTop === previousScroll &&
        document.activeElement?.getAttribute('data-action') === `research-view:${base}`;
      query('[data-panel="troop-info"] [data-action="army"]')!.click();
      const train =
        !!query(selector) &&
        query(selector) === document.activeElement &&
        !query('[data-panel="troop-info"]');
      query(selector)!.click();
      query('[data-panel="troop-info"] [data-action="close"]')!.click();
      const close =
        query(selector) === document.activeElement && !query('[data-panel="troop-info"]');
      results.push({ kind, correct, research, back, train, close });
    }
    return results;
  });
  expect(results).toHaveLength(57);
  expect(results.filter(({ kind, ...checks }) => Object.values(checks).some((ok) => !ok))).toEqual(
    [],
  );
  mkdirSync(evidence, { recursive: true });
  writeFileSync(`${evidence}/action-audit.json`, JSON.stringify(results, null, 2));
});

test('compact filtered Army return, early Laboratory gate and notched landscape actions stay reachable', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Safe-area override requires Chromium');
  await boot(page);
  await prepare(page);
  await page.setViewportSize({ width: 320, height: 568 });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send(
    'Emulation.setSafeAreaInsetsOverride' as never,
    { insets: { top: 59, bottom: 34, left: 0, right: 0 } } as never,
  );
  await page.locator('.train-add').click();
  await page.locator('#army-family').selectOption('super');
  await page.locator('#army-search').fill('Super Miner');
  const opener = page.getByRole('button', { name: 'About Super Miner', exact: true });
  await opener.click();
  const detail = page.locator('[data-panel="troop-info"]');
  await expect(detail.locator('[data-troop-availability]')).toContainText('Miner level');
  const train = detail.getByRole('button', { name: 'Train troops', exact: true });
  const research = detail.getByRole('button', { name: 'Research base troop: Miner', exact: true });
  for (const action of [train, research, detail.getByRole('button', { name: 'Close dialog' })])
    await expect(action).toBeInViewport({ ratio: 1 });
  await research.click();
  await expect(page.locator('[data-research-kind="miner"] h3')).toBeFocused();
  await page.locator('[data-panel="research"] [data-action="panel-back"]').click();
  await expect(research).toBeFocused();
  await train.click();
  await expect(opener).toBeFocused();
  await expect(page.locator('#army-search')).toHaveValue('Super Miner');
  await expect(page.locator('#army-family')).toHaveValue('super');
  await opener.click();
  await page.setViewportSize({ width: 568, height: 320 });
  await cdp.send(
    'Emulation.setSafeAreaInsetsOverride' as never,
    { insets: { top: 0, bottom: 21, left: 44, right: 44 } } as never,
  );
  for (const action of [train, research, detail.getByRole('button', { name: 'Close dialog' })]) {
    await expect(action).toBeInViewport({ ratio: 1 });
    const box = await action.boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.townhall!.level = 1;
    m.state.buildings = m.state.buildings.filter((b) => b.kind !== 'laboratory');
    hud.render();
  });
  await research.click();
  await expect(
    page.getByRole('heading', { name: 'Research unlocks at Town Hall 3' }),
  ).toBeVisible();
  await page.locator('[data-panel="research"] [data-action="panel-back"]').click();
  await expect(detail).toBeVisible();
  await expect(research).toBeFocused();
});

test('details distinguish a permanent research timer, live boost preview, and the next upgrade', async ({
  page,
}) => {
  await boot(page);
  await prepare(page);
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.research = { kind: 'swordsman', end: m.clock + 120_000 };
    m.state.boosts = { army: { end: m.clock + 3600_000 } };
    hud.inspectedTroop = 'swordsman';
    hud.show('troop-info');
    hud.render();
  });
  const detail = page.locator('[data-panel="troop-info"]');
  await expect(detail.locator('.potion-level')).toContainText('Researched level 1');
  await expect(detail.locator('.troop-detail-research')).toContainText('Research in progress');
  const timer = detail.locator('[data-research]');
  await expect(timer).toHaveText('2m');
  const scroll = detail.locator('#troop-details-scroll');
  await scroll.focus();
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.clock += 61_000;
    hud.updateLive();
  });
  await expect(timer).toHaveText('59s');
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.tick(m.state.research.end);
    hud.render();
  });
  await expect(timer).toHaveCount(0);
  await expect(detail.locator('.troop-detail-research')).toContainText('Level 2 → 3');
  await expect(scroll).toBeFocused();
});
