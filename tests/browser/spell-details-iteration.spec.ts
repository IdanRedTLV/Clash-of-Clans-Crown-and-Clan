import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

test.use({ reducedMotion: 'reduce' });
const evidence = 'output/ui-page-iterations/15-spell-details';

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
    const { SPELL_KEYS } = await import('/src/game/data.ts');
    const { model: m, scene, game } = window.__game;
    scene.paused = true;
    game.loop.sleep();
    m.state.buildings = [makeBuilding(1001, 'townhall', 20, 20, 18)];
    for (const [i, k] of ['spellfactory', 'darkspellfactory', 'laboratory'].entries())
      m.state.buildings.push(makeBuilding(1010 + i, k, 10, 10, m.maxLevel(k)));
    m.state.spells = Object.fromEntries(SPELL_KEYS.map((k) => [k, 0]));
    m.state.spellLevels = Object.fromEntries(SPELL_KEYS.map((k) => [k, 1]));
    m.state.elixir = m.state.dark = 10000000;
    m.state.boosts = {};
    m.state.research = undefined;
    m.state.obstacles = [];
    m.state.decorations = [];
  });
}

test('all eighteen spells show correct preparation, source effects and permanent research at five screen sizes', async ({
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
    const cases = await page.evaluate(async () => {
      const { SPELL_KEYS, SPELLS } = await import('/src/game/data.ts');
      const { maxSpellLevelFor } = await import('/src/game/spell-progression.ts');
      const { spellCombatGuide } = await import('/src/ui/spell-combat-guide.ts');
      const { makeBuilding } = await import('/src/game/model.ts');
      const { model: m, hud } = window.__game;
      const base = structuredClone(m.state),
        samples = [];
      for (const profile of ['starter', 'funded', 'maximum', 'potion', 'full']) {
        m.state = structuredClone(base);
        if (profile === 'starter') m.state.buildings = [makeBuilding(1001, 'townhall', 20, 20, 1)];
        if (profile === 'maximum')
          m.state.spellLevels = Object.fromEntries(SPELL_KEYS.map((k) => [k, maxSpellLevelFor(k)]));
        if (profile === 'potion') m.state.boosts = { army: { end: m.clock + 3600000 } };
        if (profile === 'full') m.state.spells.lightning = m.spellCapacity;
        for (const kind of SPELL_KEYS) {
          hud.inspectedSpell = kind;
          hud.show('spell-info');
          hud.render();
          const dialog = document.querySelector<HTMLElement>('[data-panel="spell-info"]')!;
          const body = dialog.querySelector<HTMLElement>('.spell-info-body')!,
            scroll = body.querySelector<HTMLElement>('.troop-info-scroll')!,
            hero = body.querySelector<HTMLElement>('.troop-info-hero')!;
          const status = body.querySelector<HTMLElement>('[data-spell-availability]')!,
            research = body.querySelector<HTMLElement>('[data-spell-research-kind]')!;
          const level = m.armySpellLevel(kind),
            permanent = m.spellLevel(kind),
            maximum = maxSpellLevelFor(kind),
            stats = m.spellStats(kind, level),
            issue = m.spellTrainingIssue(kind),
            room = m.spellRoom(kind);
          const rows = Array.from(body.querySelectorAll<HTMLElement>('.troop-stats > div')).map(
            (el) => ({
              label: el.querySelector('dt')!.textContent!,
              value: el.querySelector('dd')!.textContent!,
              overflow:
                el.scrollWidth > el.clientWidth + 1 ||
                el.querySelector('dd')!.scrollWidth > el.querySelector('dd')!.clientWidth + 1,
            }),
          );
          const row = (label: string) => rows.find((r) => r.label === label)?.value;
          const guide = spellCombatGuide(kind, level);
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
          const checks = {
            name: hero.querySelector('h2')!.textContent === SPELLS[kind].name,
            level: hero.querySelector('.eyebrow')!.textContent!.includes(`LEVEL ${level}`),
            housing: row('Housing space') === String(stats.space),
            radius: row('Effect radius') === `${stats.radius} tiles`,
            guide:
              !guide ||
              (row('Targets') === guide.targets &&
                guide.facts.every(([label, value]) => row(label) === value)),
            unique: new Set(rows.map((r) => r.label)).size === rows.length,
            availability:
              status.dataset.spellAvailability === (issue ? 'locked' : room ? 'ready' : 'full') &&
              (issue
                ? status.textContent!.includes(issue.message)
                : room
                  ? status.textContent!.includes(`Room for ${room} more`)
                  : true),
            prepared: status.textContent!.includes(
              `${(m.state.spells[kind] ?? 0).toLocaleString('en-US')} prepared`,
            ),
            research:
              research.dataset.spellResearchKind === kind &&
              research.textContent!.includes(
                `Level ${permanent}${permanent >= maximum ? ' · Max' : ` → ${permanent + 1}`}`,
              ) &&
              (permanent >= maximum ||
                (research.textContent!.includes(m.researchCost(kind).toLocaleString('en-US')) &&
                  research.textContent!.includes(
                    m.researchResource(kind) === 'dark' ? 'Dark elixir' : 'Elixir',
                  ))),
            valid: !/NaN|undefined|Infinity/.test(body.innerText),
            fit: [body, scroll, hero, status, research].every(
              (el) => el.scrollWidth <= el.clientWidth + 1,
            ),
          };
          samples.push({ profile, kind, rows, controls, checks });
        }
        hud.closePanel();
      }
      return samples;
    });
    expect(cases).toHaveLength(90);
    expect(
      cases
        .filter((s) => Object.values(s.checks).some((ok) => !ok))
        .map((s) => ({ kind: s.kind, profile: s.profile, checks: s.checks })),
    ).toEqual([]);
    expect(cases.flatMap((c) => c.rows).filter((r) => r.overflow)).toEqual([]);
    expect(
      cases
        .flatMap((c) => c.controls)
        .filter((c) => !c.fit || !c.hit || c.width < 44 || c.height < 44),
    ).toEqual([]);
    audit.push({ width, height, cases });
  }
  mkdirSync(evidence, { recursive: true });
  writeFileSync(`${evidence}/regression-audit.json`, JSON.stringify(audit, null, 2));
});

test('every spell Info, Research, Back, Brew and Close navigation returns the exact spell', async ({
  page,
}) => {
  test.setTimeout(120000);
  await boot(page);
  await prepare(page);
  const result = await page.evaluate(async () => {
    const { SPELL_KEYS } = await import('/src/game/data.ts');
    const { hud } = window.__game;
    hud.showDrawer('army');
    const q = (selector: string) => document.querySelector<HTMLElement>(selector);
    const results = [];
    for (const kind of SPELL_KEYS) {
      const selector = `[data-action="spell-info:${kind}"]`;
      q(selector)!.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      q(selector)!.click();
      const info = q('[data-panel="spell-info"]')!,
        correct = info.querySelector<HTMLElement>('[data-spell-kind]')?.dataset.spellKind === kind;
      const content = q('#spell-details-scroll')!;
      content.scrollTop = 90;
      const previous = content.scrollTop;
      q(`[data-panel="spell-info"] [data-action="research-view:${kind}"]`)!.click();
      const research = q(`[data-research-kind="${kind}"] h3`) === document.activeElement;
      q('[data-panel="research"] [data-action="panel-back"]')!.click();
      const back =
        q('[data-spell-kind]')?.dataset.spellKind === kind &&
        q('#spell-details-scroll')?.scrollTop === previous &&
        document.activeElement?.getAttribute('data-action') === `research-view:${kind}`;
      q('[data-panel="spell-info"] [data-action="army"]')!.click();
      const brew = q(selector) === document.activeElement && !q('[data-panel="spell-info"]');
      q(selector)!.click();
      q('[data-panel="spell-info"] [data-action="close"]')!.click();
      const close = q(selector) === document.activeElement && !q('[data-panel="spell-info"]');
      results.push({ kind, correct, research, back, brew, close });
    }
    return results;
  });
  expect(result).toHaveLength(18);
  expect(result.filter(({ kind, ...checks }) => Object.values(checks).some((ok) => !ok))).toEqual(
    [],
  );
  mkdirSync(evidence, { recursive: true });
  writeFileSync(`${evidence}/action-audit.json`, JSON.stringify(result, null, 2));
});

test('spell filter return, Laboratory gate and fixed controls fit portrait and landscape cutouts', async ({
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
  await page.locator('#army-family').selectOption('spells');
  await page.locator('#army-search').fill('Poison');
  const opener = page.getByRole('button', { name: 'About Poison Spell', exact: true });
  await opener.click();
  const detail = page.locator('[data-panel="spell-info"]');
  const brew = detail.getByRole('button', { name: 'Brew spells', exact: true }),
    research = detail.getByRole('button', { name: 'Research spell', exact: true });
  for (const action of [brew, research, detail.getByRole('button', { name: 'Close dialog' })])
    await expect(action).toBeInViewport({ ratio: 1 });
  await research.click();
  await expect(page.locator('[data-research-kind="poison"] h3')).toBeFocused();
  await page.locator('[data-panel="research"] [data-action="panel-back"]').click();
  await expect(research).toBeFocused();
  await brew.click();
  await expect(opener).toBeFocused();
  await expect(page.locator('#army-search')).toHaveValue('Poison');
  await expect(page.locator('#army-family')).toHaveValue('spells');
  await opener.click();
  await page.setViewportSize({ width: 568, height: 320 });
  await cdp.send(
    'Emulation.setSafeAreaInsetsOverride' as never,
    { insets: { top: 0, bottom: 21, left: 44, right: 44 } } as never,
  );
  for (const action of [brew, research, detail.getByRole('button', { name: 'Close dialog' })]) {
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
  await expect(research).toBeFocused();
});

test('live research timer and Power Potion preview are separate and keep details focus', async ({
  page,
}) => {
  await boot(page);
  await prepare(page);
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.research = { kind: 'poison', end: m.clock + 120_000 };
    m.state.boosts = { army: { end: m.clock + 3600_000 } };
    hud.inspectedSpell = 'poison';
    hud.show('spell-info');
    hud.render();
  });
  const detail = page.locator('[data-panel="spell-info"]'),
    timer = detail.locator('[data-research]'),
    scroll = detail.locator('#spell-details-scroll');
  await expect(detail.locator('.potion-level')).toContainText('Researched level 1');
  await expect(detail.locator('.troop-detail-research')).toContainText('Research in progress');
  await expect(timer).toHaveText('2m');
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
