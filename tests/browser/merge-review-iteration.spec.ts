import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import type { MergedKind } from '../../src/game/native-merges';
test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  reducedMotion: 'reduce',
});
const evidence = 'output/ui-page-iterations/20-merge-review';
const kinds: MergedKind[] = [
  'ricochetcannon',
  'multiarchertower',
  'multigeartower',
  'superwizardtower',
];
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
    await page.locator('[data-action="skip-tutorial"]').tap();
  await page.evaluate(async () => {
    const { model: m, hud, scene, game } = window.__game;
    scene.paused = true;
    game.loop.sleep();
    const { makeBuilding } = await import('/src/game/model.ts');
    const { mergeInputs, mergeQuote } = await import('/src/game/native-merges.ts');
    const { createMergeReview } = await import('/src/ui/merge-review.ts');
    const initial = structuredClone(m.state);
    window.__mergeReviewFixture = (kind, anchorIndex, profile = 'funded', open = true) => {
      m.state = structuredClone(initial);
      const q = mergeQuote(kind),
        req = mergeInputs(kind);
      m.state.buildings = [
        makeBuilding(1001, 'townhall', 20, 20, q.townhall),
        makeBuilding(1002, 'builder', 3, 3, 1),
        makeBuilding(1003, 'builder', 6, 3, 1),
      ];
      m.state.obstacles = [];
      m.state.decorations = [];
      m.state.king = undefined;
      m.state.heroes = {};
      m.state.nextId = 2000;
      let id = 1010;
      const pair = req.map((input, i) => {
        const b = makeBuilding(id++, input.kind, 10 + i * 4, 10, input.level);
        b.geared = input.geared ? true : undefined;
        return b;
      });
      m.state.buildings.push(...pair);
      const anchor = pair[anchorIndex].id,
        other = pair[1 - anchorIndex],
        pending = createMergeReview(m, kind, anchor)!;
      if (profile === 'missing-anchor')
        m.state.buildings = m.state.buildings.filter((b) => b.id !== anchor);
      if (profile === 'missing-partner')
        m.state.buildings = m.state.buildings.filter((b) => b.id !== other.id);
      if (profile === 'level') other.level--;
      if (profile === 'gear') other.geared = other.geared ? undefined : true;
      if (profile === 'working') other.upgradeEnd = m.clock + 600000;
      if (profile === 'constructing') {
        other.constructing = true;
        other.upgradeEnd = m.clock + 600000;
      }
      if (profile === 'gate') m.townhall!.level = q.townhall - 1;
      if (profile === 'busy')
        for (let i = 0; i < 2; i++) {
          const b = makeBuilding(id++, 'goldmine', 6 + i * 3, 18, 1);
          b.upgradeEnd = m.clock + 600000;
          m.state.buildings.push(b);
        }
      if (profile === 'limit')
        for (let i = 0; i < m.maxCount(kind); i++)
          m.state.buildings.push(makeBuilding(id++, kind, 4 + i * 4, 36, 1));
      if (['alternate', 'stale-alternate'].includes(profile)) {
        const extra = makeBuilding(1009, other.kind, 10, 15, other.level);
        extra.geared = other.geared;
        m.state.buildings.push(extra);
        if (profile === 'stale-alternate')
          m.state.buildings = m.state.buildings.filter((b) => b.id !== other.id);
      }
      if (profile !== 'storage')
        for (let i = 0; i < 4; i++)
          m.state.buildings.push(
            makeBuilding(id++, 'goldstorage', 4 + i * 3, 28, m.maxLevel('goldstorage')),
          );
      m.state[q.resource] =
        profile === 'short' ? q.cost - 1000 : profile === 'storage' ? 0 : q.cost;
      m.state.gems = 1e6;
      m.selected = anchor;
      if (open) {
        hud.pendingMerge = pending;
        hud.show('merge-confirm');
        hud.render();
      } else {
        scene.sync();
        hud.render();
      }
      return {
        pending,
        anchor,
        partner: other.id,
        quote: q,
        balance: m.state[q.resource],
        gems: m.state.gems,
      };
    };
  });
}
const setup = (
  page: Page,
  kind: MergedKind,
  anchorIndex: number,
  profile = 'funded',
  open = false,
) =>
  page.evaluate(
    ({ kind, anchorIndex, profile, open }) =>
      window.__mergeReviewFixture(kind, anchorIndex, profile, open),
    { kind, anchorIndex, profile, open },
  );
const dialog = (page: Page) =>
  page.getByRole('dialog', { name: 'Review defense merge', exact: true });

test('all merge reviews preserve their exact pair, quote, site, state and control geometry', async ({
  page,
}) => {
  test.setTimeout(120000);
  await boot(page);
  const audit = [];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    const samples = await page.evaluate(async () => {
      const { model: m, hud } = window.__game;
      const { MERGED_KINDS, mergeQuote } = await import('/src/game/native-merges.ts');
      const { resourceGems } = await import('/src/game/gem-costs.ts');
      const { formatTime } = await import('/src/game/model.ts');
      const out = [];
      for (const kind of MERGED_KINDS)
        for (const anchorIndex of [0, 1])
          for (const profile of [
            'funded',
            'short',
            'storage',
            'busy',
            'gate',
            'limit',
            'missing-anchor',
            'missing-partner',
            'level',
            'gear',
            'working',
            'constructing',
            'alternate',
            'stale-alternate',
          ]) {
            const { pending } = window.__mergeReviewFixture(kind, anchorIndex, profile, true),
              q = mergeQuote(kind),
              candidate = m.mergeCandidates(kind, pending.anchor, pending.inputs),
              balance = m.state[q.resource],
              capacity = m.resourceCap(q.resource),
              funding = balance >= q.cost ? 'ready' : capacity < q.cost ? 'storage' : 'short',
              state =
                candidate.issue || m.busy >= m.builders || funding === 'storage'
                  ? 'blocked'
                  : funding === 'short'
                    ? 'short'
                    : 'ready';
            const panel = document.querySelector<HTMLElement>('[data-panel="merge-confirm"]')!,
              body = panel.querySelector<HTMLElement>('.merge-review-body')!,
              controls = [],
              failures = [];
            const rows = [...body.querySelectorAll<HTMLElement>('.merge-components li')];
            if (
              JSON.stringify(rows.map((el) => Number(el.dataset.mergeReviewInput))) !==
              JSON.stringify(pending.inputs)
            )
              failures.push('exact pair');
            for (let i = 0; i < rows.length; i++) {
              const row = rows[i],
                original = pending.original[i],
                current = m.state.buildings.find((b) => b.id === original.id),
                b = current ?? original;
              if (
                !row.innerText.includes(`Level ${b.level}`) ||
                !row.innerText.includes(`Tile ${b.x}, ${b.y}`) ||
                !row.innerText.includes(
                  b.id === pending.anchor ? 'Selected defense' : 'Partner defense',
                ) ||
                !row.innerText.includes(b.geared ? 'Geared-up' : 'Standard (not geared-up)') ||
                row.innerText.includes('Result site') !== (i === 0)
              )
                failures.push(`row ${i}`);
              if (!current && !row.innerText.includes('No longer in your village'))
                failures.push('missing row');
            }
            if (
              !body
                .querySelector('[data-merge-review-site]')
                ?.textContent?.includes(`tile ${pending.original[0].x}, ${pending.original[0].y}`)
            )
              failures.push('site');
            const quote = body.querySelector<HTMLElement>('.merge-quote-grid')!,
              card = body.querySelector<HTMLElement>('[data-merge-review-funding]')!;
            if (
              !quote.innerText.includes(q.cost.toLocaleString('en-US')) ||
              !quote.innerText.includes(formatTime(q.seconds)) ||
              !quote.innerText.includes(`${Math.max(0, m.builders - m.busy)} of ${m.builders} free`)
            )
              failures.push('quote');
            if (
              card.dataset.mergeFunding !== funding ||
              !card.innerText.includes(balance.toLocaleString('en-US')) ||
              !card.innerText.includes(capacity.toLocaleString('en-US')) ||
              (funding === 'short' &&
                !card.innerText.includes(
                  resourceGems(q.resource, q.cost - balance).toLocaleString('en-US'),
                ))
            )
              failures.push('funding');
            const status = panel.querySelector<HTMLElement>('[data-merge-review-state]')!,
              action = panel.querySelector<HTMLButtonElement>('[data-action="merge-confirm"]')!;
            if (
              status.dataset.mergeReviewState !== state ||
              action.disabled !== (state === 'blocked') ||
              action.innerText !==
                (state === 'short' ? 'Review missing resources' : 'Start merge') ||
              (candidate.issue && !status.innerText.includes(candidate.issue))
            )
              failures.push('decision state');
            if (
              !body.innerText.includes('cannot be undone') ||
              body.scrollWidth > body.clientWidth + 2 ||
              /\b(?:undefined|NaN)\b/.test(body.innerText)
            )
              failures.push('warning or overflow');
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
                (el.disabled ||
                  el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)));
              controls.push({ action: el.dataset.action, good, disabled: el.disabled });
              if (!good) failures.push(`control ${el.dataset.action}`);
            }
            out.push({ kind, anchorIndex, profile, state, failures, controls, rows: rows.length });
            hud.closePanel();
          }
      return out;
    });
    for (const s of samples)
      expect(
        s.failures,
        `${s.kind} anchor ${s.anchorIndex} ${s.profile} ${width}×${height}`,
      ).toEqual([]);
    audit.push({ width, height, samples });
  }
  mkdirSync(evidence, { recursive: true });
  writeFileSync(`${evidence}/regression-audit.json`, JSON.stringify(audit, null, 2));
});

test('every family and selected input supports Cancel, Close, Escape and exact paid construction', async ({
  page,
}) => {
  test.setTimeout(120000);
  await boot(page);
  for (const kind of kinds)
    for (const anchorIndex of [0, 1]) {
      const f = await setup(page, kind, anchorIndex);
      const launch = page.locator(`[data-action="merge:${kind}.${f.anchor}"]`),
        review = dialog(page);
      const open = async () => {
        await launch.tap();
        await expect(review).toBeVisible();
        await expect(review.locator('[data-merge-review-site]')).toContainText(
          `tile ${f.pending.original[0].x}, ${f.pending.original[0].y}`,
        );
      };
      await open();
      await review.getByRole('button', { name: 'Cancel', exact: true }).tap();
      await expect(launch).toBeFocused();
      await open();
      await review.getByRole('button', { name: 'Close dialog' }).tap();
      await expect(launch).toBeFocused();
      await open();
      await page.keyboard.press('Escape');
      await expect(launch).toBeFocused();
      expect(
        await page.evaluate(
          ({ ids, resource }) => ({
            ids: window.__game.model.state.buildings
              .filter((b) => ids.includes(b.id))
              .map((b) => b.id)
              .sort(),
            balance: window.__game.model.state[resource],
          }),
          { ids: f.pending.inputs, resource: f.quote.resource },
        ),
      ).toEqual({ ids: [...f.pending.inputs].sort(), balance: f.balance });
      await open();
      await review.getByRole('button', { name: 'Start merge', exact: true }).tap();
      await expect(review).toHaveCount(0);
      const result = await page.evaluate(
        ({ ids, resource }) => {
          const m = window.__game.model,
            b = m.state.buildings.find((b) => b.id === m.selected);
          return {
            kind: b?.kind,
            x: b?.x,
            y: b?.y,
            level: b?.level,
            constructing: b?.constructing,
            duration: (b?.upgradeEnd ?? 0) - m.clock,
            balance: m.state[resource],
            consumed: !m.state.buildings.some((b) => ids.includes(b.id)),
          };
        },
        { ids: f.pending.inputs, resource: f.quote.resource },
      );
      expect(result).toEqual({
        kind,
        x: f.pending.original[0].x,
        y: f.pending.original[0].y,
        level: 1,
        constructing: true,
        duration: f.quote.seconds * 1000,
        balance: 0,
        consumed: true,
      });
      await expect(page.locator('.selected-building [data-action="info"]')).toBeFocused();
    }
});

test('gem offer returns to review, rejects stale sources without charge, and succeeds only for exact pair', async ({
  page,
}) => {
  test.setTimeout(90000);
  await boot(page);
  for (const kind of kinds) {
    const f = await setup(page, kind, 1, 'short');
    const launch = page.locator(`[data-action="merge:${kind}.${f.anchor}"]`),
      review = dialog(page),
      offer = page.locator('[data-panel="shortfall"]'),
      pay = review.getByRole('button', { name: 'Review missing resources', exact: true });
    await launch.tap();
    await pay.tap();
    await expect(offer).toBeVisible();
    await offer.getByRole('button', { name: 'Close dialog' }).tap();
    await expect(review).toBeVisible();
    await expect(pay).toBeFocused();
    await pay.tap();
    await expect(offer).toBeVisible();
    await page.evaluate((id) => {
      const { model: m, hud } = window.__game;
      m.state.buildings.find((b) => b.id === id)!.upgradeEnd = m.clock + 600000;
      hud.render();
    }, f.partner);
    await offer.locator('[data-action="shortfall-buy"]').tap();
    await expect(review).toBeVisible();
    await expect(review.locator('[data-action="merge-confirm"]')).toBeDisabled();
    await expect(review.getByRole('button', { name: 'Cancel', exact: true })).toBeFocused();
    expect(
      await page.evaluate(
        (resource) => ({
          gems: window.__game.model.state.gems,
          balance: window.__game.model.state[resource],
        }),
        f.quote.resource,
      ),
    ).toEqual({ gems: f.gems, balance: f.balance });
    await page.evaluate((id) => {
      const { model: m, hud } = window.__game;
      delete m.state.buildings.find((b) => b.id === id)!.upgradeEnd;
      hud.render();
    }, f.partner);
    await pay.tap();
    await offer.locator('[data-action="shortfall-buy"]').tap();
    await expect(review).toHaveCount(0);
    await expect(offer).toHaveCount(0);
    expect(
      await page.evaluate(
        async ({ kind, ids, resource, gems }) => {
          const { model: m } = window.__game;
          const { resourceGems } = await import('/src/game/gem-costs.ts');
          return {
            selected: m.state.buildings.find((b) => b.id === m.selected)?.kind === kind,
            consumed: !m.state.buildings.some((b) => ids.includes(b.id)),
            charged: m.state.gems === gems - resourceGems(resource, 1000),
            balance: m.state[resource],
          };
        },
        { kind, ids: f.pending.inputs, resource: f.quote.resource, gems: f.gems },
      ),
    ).toEqual({ selected: true, consumed: true, charged: true, balance: 0 });
  }
});

test('live resource changes preserve the review and shift focus off unavailable confirmation', async ({
  page,
}) => {
  await boot(page);
  const f = await setup(page, 'ricochetcannon', 0, 'short');
  const launch = page.locator(`[data-action="merge:ricochetcannon.${f.anchor}"]`);
  await launch.tap();
  const review = dialog(page),
    action = review.locator('[data-action="merge-confirm"]');
  await action.focus();
  const node = await action.elementHandle();
  await page.evaluate((cost) => {
    const { model: m, hud } = window.__game;
    m.state.gold = cost;
    hud.updateLive();
  }, f.quote.cost);
  await expect(action).toHaveText('Start merge');
  await expect(action).toBeFocused();
  expect(await node!.evaluate((el) => el.isConnected)).toBe(true);
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.gold = 0;
    m.state.buildings = m.state.buildings.filter((b) => b.kind !== 'goldstorage');
    hud.updateLive();
  });
  await expect(action).toBeDisabled();
  await expect(review.getByRole('button', { name: 'Cancel', exact: true })).toBeFocused();
  await page.evaluate((id) => {
    const { model: m, hud } = window.__game;
    m.state.buildings = m.state.buildings.filter((b) => b.id !== id);
    hud.render();
  }, f.anchor);
  await review.getByRole('button', { name: 'Cancel', exact: true }).tap();
  await expect(page.locator('#game')).toBeFocused();
});

test('portrait and landscape cutouts leave every review control reachable', async ({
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
    await setup(page, 'multigeartower', 1, 'short', true);
    const review = dialog(page);
    const failures = await review.evaluate(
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
    await page.screenshot({ path: `${evidence}/notch-${width}x${height}.png` });
    await review.getByRole('button', { name: 'Cancel', exact: true }).tap();
    await expect(review).toHaveCount(0);
  }
});
