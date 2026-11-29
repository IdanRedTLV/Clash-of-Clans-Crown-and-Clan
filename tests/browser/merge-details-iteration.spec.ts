import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import type { MergedKind } from '../../src/game/native-merges';

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  reducedMotion: 'reduce',
});
const evidence = 'output/ui-page-iterations/19-merge-details';
const kinds: MergedKind[] = [
  'ricochetcannon',
  'multiarchertower',
  'multigeartower',
  'superwizardtower',
];
const screens = [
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
    await page.locator('[data-action="skip-tutorial"]').tap();
  await page.evaluate(() => {
    window.__game.scene.paused = true;
    window.__game.game.loop.sleep();
  });
}
async function setup(page: Page, kind: MergedKind, profile = 'funded') {
  return page.evaluate(
    async ({ kind, profile }) => {
      const { model: m, hud, scene } = window.__game;
      const { makeBuilding } = await import('/src/game/model.ts');
      const { mergeInputs, mergeQuote } = await import('/src/game/native-merges.ts');
      const q = mergeQuote(kind),
        requirements = mergeInputs(kind);
      m.state.buildings = [
        makeBuilding(1001, 'townhall', 20, 20, profile === 'gate' ? q.townhall - 1 : q.townhall),
        makeBuilding(1002, 'builder', 3, 3, 1),
        makeBuilding(1003, 'builder', 6, 3, 1),
      ];
      m.state.obstacles = [];
      m.state.decorations = [];
      m.state.king = undefined;
      m.state.heroes = {};
      let id = 1010;
      if (profile !== 'missing')
        for (let i = 0; i < (profile === 'partial' ? 1 : requirements.length); i++) {
          const input = requirements[i],
            b = makeBuilding(
              id++,
              input.kind,
              10 + i * 4,
              10,
              profile === 'level' && !i ? input.level - 1 : input.level,
            );
          b.geared = profile === 'gear' && !i ? !input.geared : input.geared;
          if (!i && ['working', 'constructing'].includes(profile)) {
            b.upgradeEnd = m.clock + 600000;
            b.constructing = profile === 'constructing';
          }
          m.state.buildings.push(b);
        }
      if (profile === 'busy')
        for (let i = 0; i < 2; i++) {
          const b = makeBuilding(id++, 'goldmine', 6 + i * 3, 18, 1);
          b.upgradeEnd = m.clock + 600000;
          m.state.buildings.push(b);
        }
      if (profile !== 'storage')
        for (let i = 0; i < 4; i++)
          m.state.buildings.push(
            makeBuilding(id++, 'goldstorage', 4 + i * 3, 28, m.maxLevel('goldstorage')),
          );
      if (['limit', 'result-building'].includes(profile))
        for (let i = 0; i < m.maxCount(kind); i++) {
          const b = makeBuilding(id++, kind, 4 + i * 4, 36, 1);
          if (profile === 'result-building' && !i) {
            b.constructing = true;
            b.upgradeEnd = m.clock + 600000;
          }
          m.state.buildings.push(b);
        }
      m.state[q.resource] = ['short', 'storage'].includes(profile) ? 0 : q.cost;
      m.selected = null;
      hud.inspectedMerge = kind;
      // Sync only the actual navigation fixtures; geometry fixtures use the same HUD model without rebuilding the scene.
      if (profile === 'funded') scene.sync();
      hud.render();
      return { ids: m.mergeCandidates(kind).inputs?.map((b) => b.id), cost: q.cost };
    },
    { kind, profile },
  );
}

test('every merge detail family, requirement state, quote and control fits five screens', async ({
  page,
}) => {
  test.setTimeout(150000);
  await boot(page);
  const audit = [];
  for (const [width, height] of screens) {
    await page.setViewportSize({ width, height });
    const samples = [];
    for (const kind of kinds)
      for (const profile of [
        'gate',
        'missing',
        'partial',
        'level',
        'gear',
        'working',
        'constructing',
        'busy',
        'short',
        'storage',
        'funded',
        'limit',
        'result-building',
      ]) {
        await setup(page, kind, profile);
        const sample = await page.evaluate(
          async ({ kind, profile }) => {
            const { model: m, hud } = window.__game;
            const { mergeInputs, mergeQuote } = await import('/src/game/native-merges.ts');
            const { makeBuilding } = await import('/src/game/model.ts');
            const { statRows } = await import('/src/ui/hud.ts');
            const q = mergeQuote(kind),
              requirements = mergeInputs(kind),
              candidate = m.mergeCandidates(kind);
            hud.show('merge-details');
            hud.render();
            const panel = document.querySelector<HTMLElement>('[data-panel="merge-details"]')!,
              body = panel.querySelector<HTMLElement>('.merge-details-body')!;
            const failures: string[] = [],
              controls = [];
            const ids: number[] = [];
            const rows = [...body.querySelectorAll<HTMLElement>('.merge-details-inputs li')];
            if (rows.length !== requirements.length) failures.push('slot count');
            for (let i = 0; i < rows.length; i++) {
              const r = rows[i],
                req = requirements[i],
                id = Number(r.dataset.inputId),
                b = m.state.buildings.find((b) => b.id === id);
              if (
                !r.innerText.includes(`Level ${req.level}`) ||
                !r.innerText.includes(req.geared ? 'Geared-up' : 'Standard (not geared-up)')
              )
                failures.push(`requirement ${i}`);
              if (b) {
                ids.push(id);
                const eligible =
                  b.kind === req.kind &&
                  b.level >= req.level &&
                  !!b.geared === req.geared &&
                  !b.constructing &&
                  !b.upgradeEnd;
                if (
                  (r.dataset.inputState === 'ready') !== eligible ||
                  !r.querySelector(`[data-action="select-building:${id}"]`)
                )
                  failures.push(`candidate ${i}`);
              } else if (r.dataset.inputState !== 'missing' || r.querySelector('button'))
                failures.push(`missing ${i}`);
            }
            if (
              new Set(ids).size !== ids.length ||
              (candidate.inputs && String(ids) !== String(candidate.inputs.map((b) => b.id)))
            )
              failures.push('distinct matching candidates');
            const status = body.querySelector<HTMLElement>('.merge-details-status')!;
            if (
              candidate.issue
                ? status.innerText !== candidate.issue
                : status.dataset.mergeReadiness !== (m.busy >= m.builders ? 'busy' : 'ready')
            )
              failures.push('structural readiness');
            const funding = body.querySelector<HTMLElement>('[data-merge-funding]')!;
            const balance = m.state[q.resource],
              capacity = m.resourceCap(q.resource),
              expected = balance >= q.cost ? 'ready' : capacity < q.cost ? 'storage' : 'short';
            if (
              funding.dataset.mergeFunding !== expected ||
              !funding.innerText.includes(balance.toLocaleString('en-US')) ||
              !funding.innerText.includes(capacity.toLocaleString('en-US'))
            )
              failures.push('funding');
            const quote = body.querySelector<HTMLElement>('.merge-quote-grid')!;
            if (
              !quote.innerText.includes(q.cost.toLocaleString('en-US')) ||
              !quote.innerText.includes(`${Math.max(0, m.builders - m.busy)} of ${m.builders} free`)
            )
              failures.push('quote');
            const actual = [...body.querySelectorAll('.merge-result-stats > div')].map((el) => [
              el.querySelector('dt')!.textContent!.trim(),
              el.querySelector('dd')!.textContent!.trim(),
            ]);
            const stats = statRows(
              makeBuilding(0, kind, 0, 0, 1),
              1,
              Math.max(m.townhallLevel, q.townhall),
            ).map(([, label, val]) => [label, String(val)]);
            if (JSON.stringify(actual) !== JSON.stringify(stats)) failures.push('result stats');
            if (
              body.scrollWidth > body.clientWidth + 2 ||
              /\b(?:NaN|undefined)\b/.test(body.innerText)
            )
              failures.push('body overflow/value');
            for (const el of panel.querySelectorAll<HTMLButtonElement>('button')) {
              el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
              const r = el.getBoundingClientRect(),
                p = panel.getBoundingClientRect();
              const good =
                r.width >= 44 &&
                r.height >= 44 &&
                r.left >= p.left - 1 &&
                r.right <= p.right + 1 &&
                r.top >= p.top - 1 &&
                r.bottom <= p.bottom + 1 &&
                el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
              controls.push({ action: el.dataset.action, good });
              if (!good) failures.push(`control ${el.dataset.action}`);
            }
            hud.closePanel();
            return { kind, profile, failures, controls, rows: rows.length };
          },
          { kind, profile },
        );
        samples.push(sample);
        expect(sample.failures, `${kind} ${profile} ${width}×${height}`).toEqual([]);
      }
    audit.push({ width, height, samples });
  }
  mkdirSync(evidence, { recursive: true });
  writeFileSync(`${evidence}/regression-audit.json`, JSON.stringify(audit, null, 2));
});

test('every merge Shop destination, return control and owned input locates the exact defense', async ({
  page,
}) => {
  test.setTimeout(120000);
  await boot(page);
  for (const kind of kinds) {
    const fixture = await setup(page, kind);
    const dialog = page.getByRole('dialog', { name: 'Defense merge', exact: true });
    async function open() {
      await page.locator('.shop-btn').tap();
      await page.locator('[data-action="tab:Defenses"]').tap();
      const button = page.locator(`[data-action="merge-details:${kind}"]`);
      await button.scrollIntoViewIfNeeded();
      const scroll = await page.locator('.shop-strip').evaluate((el) => el.scrollLeft);
      await button.tap();
      await expect(dialog).toBeVisible();
      return { button, scroll };
    }
    const { button, scroll } = await open();
    await dialog.getByRole('button', { name: 'Back to Shop', exact: true }).tap();
    await expect(button).toBeFocused();
    expect(await page.locator('.shop-strip').evaluate((el) => el.scrollLeft)).toBeCloseTo(
      scroll,
      0,
    );
    await button.tap();
    await dialog.locator('[data-action="close"]').first().tap();
    await expect(button).toBeFocused();
    await page.locator('[data-action="close-drawer"]').tap();
    for (const [i, id] of [fixture.ids![0], ...fixture.ids!].entries()) {
      await open();
      const locate =
        i === 0
          ? dialog.getByRole('button', { name: 'Locate defense', exact: true })
          : dialog.locator(`[data-action="select-building:${id}"]`).first();
      await locate.tap();
      await expect(dialog).toHaveCount(0);
      expect(await page.evaluate(() => window.__game.model.selected)).toBe(id);
      const merge = page.locator(`[data-action="merge:${kind}.${id}"]`);
      await expect(merge).toBeVisible();
      await merge.tap();
      const review = page.getByRole('dialog', { name: 'Review defense merge' });
      await expect(review).toBeVisible();
      await review.getByRole('button', { name: 'Cancel', exact: true }).tap();
      await expect(merge).toBeFocused();
    }
  }
});

test('funding changes in place and progression returns to the originating details control', async ({
  page,
}) => {
  await boot(page);
  await setup(page, 'ricochetcannon', 'short');
  await page.locator('.shop-btn').tap();
  await page.locator('[data-action="tab:Defenses"]').tap();
  const open = page.locator('[data-action="merge-details:ricochetcannon"]');
  await open.tap();
  const dialog = page.getByRole('dialog', { name: 'Defense merge', exact: true }),
    card = dialog.locator('[data-merge-funding]');
  await expect(card).toHaveAttribute('data-merge-funding', 'short');
  const node = await card.elementHandle();
  await page.evaluate(async () => {
    const { model: m, hud } = window.__game;
    const { mergeQuote } = await import('/src/game/native-merges.ts');
    m.state.gold = mergeQuote('ricochetcannon').cost;
    hud.updateLive();
  });
  await expect(card).toHaveAttribute('data-merge-funding', 'ready');
  expect(await node!.evaluate((el) => el.isConnected)).toBe(true);
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.gold = 0;
    m.state.buildings = m.state.buildings.filter((b) => b.kind !== 'goldstorage');
    hud.updateLive();
  });
  await expect(card).toHaveAttribute('data-merge-funding', 'storage');
  expect(await node!.evaluate((el) => el.isConnected)).toBe(true);
  await setup(page, 'ricochetcannon', 'missing');
  const progression = dialog.getByRole('button', { name: 'Town Hall progression' });
  await progression.tap();
  await expect(page.locator('[data-panel="progression"]')).toBeVisible();
  await page.locator('[data-panel="progression"] [data-action="panel-back"]').tap();
  await expect(dialog).toBeVisible();
  await expect(progression).toBeFocused();
  await dialog.getByRole('button', { name: 'Back to Shop', exact: true }).tap();
  await expect(open).toBeFocused();
});

test('merge details controls remain reachable inside portrait and landscape safe areas', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Safe area simulation uses CDP.');
  const cdp = await page.context().newCDPSession(page);
  for (const { width, height, insets } of [
    { width: 320, height: 568, insets: { top: 44, left: 0, right: 0, bottom: 24 } },
    { width: 568, height: 320, insets: { top: 0, left: 44, right: 44, bottom: 21 } },
  ]) {
    await page.setViewportSize({ width, height });
    await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets } as never);
    await boot(page);
    await setup(page, 'multigeartower');
    await page.evaluate(() => {
      const { hud } = window.__game;
      hud.show('merge-details');
      hud.render();
    });
    const dialog = page.getByRole('dialog', { name: 'Defense merge', exact: true });
    const failures = await dialog.evaluate(
      (el, safe) =>
        Array.from(el.querySelectorAll<HTMLButtonElement>('button'))
          .filter((btn) => {
            btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            const r = btn.getBoundingClientRect();
            return (
              r.left < safe.left - 1 ||
              r.right > innerWidth - safe.right + 1 ||
              r.top < safe.top - 1 ||
              r.bottom > innerHeight - safe.bottom + 1 ||
              r.width < 44 ||
              r.height < 44 ||
              !btn.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
            );
          })
          .map((btn) => btn.dataset.action),
      insets,
    );
    expect(failures).toEqual([]);
    await dialog.locator('.merge-details-body').evaluate((el) => (el.scrollTop = 0));
    await page.screenshot({ path: `${evidence}/notch-${width}x${height}.png` });
    await dialog.locator('[data-action="close"]').first().tap();
    await expect(dialog).toHaveCount(0);
  }
});
