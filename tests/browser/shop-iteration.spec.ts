import { expect, test, type Page } from '@playwright/test';
import { useDevelopedVillage } from './developed-village';
import { writeFileSync, mkdirSync } from 'node:fs';
import type { BuildingKind } from '../../src/game/data';
import type { GemResource, TreasurePack } from '../../src/game/gem-costs';

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  reducedMotion: 'reduce',
});
const tabs = ['All', 'Resources', 'Army', 'Defenses', 'Traps', 'Decorations', 'Treasure'];
const sizes = [
  [390, 844],
  [568, 320],
  [320, 568],
  [844, 390],
  [1440, 960],
];
const evidence = 'output/ui-page-iterations/03-shop';

async function boot(page: Page) {
  await page.goto('/?lazyart');
  await page.waitForFunction(() => window.__game?.scene.artSettled);
  await expect(page.locator('#loading')).toBeHidden();
  await page.locator('[data-action="skip-tutorial"]').tap();
}

for (const profile of ['starter', 'late'] as const) {
  test(`every Shop tile and category fits across all viewports: ${profile}`, async ({ page }) => {
    test.setTimeout(120000);
    await boot(page);
    if (profile === 'late') {
      await useDevelopedVillage(page);
      await page.evaluate(() => {
        const m = window.__game.model;
        m.townhall!.level = 18;
        m.state.gold = m.state.elixir = m.state.dark = m.state.gems = 0;
        m.changed();
      });
    }
    await page.locator('.shop-btn').tap();
    const samples = [];
    mkdirSync(evidence, { recursive: true });
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      for (const tab of tabs) {
        const control = page.getByRole('tab', { name: tab, exact: true });
        await control.tap();
        await expect(control).toHaveAttribute('aria-selected', 'true');
        const view = await page.locator('.shop-strip').evaluate((strip) => {
          const box = strip.getBoundingClientRect();
          const cards = [...strip.querySelectorAll<HTMLElement>('.shop-tile')].map((tile) => {
            const btn = tile.querySelector<HTMLButtonElement>('.shop-buy')!;
            const rect = btn.getBoundingClientRect();
            const tileRect = tile.getBoundingClientRect();
            return {
              action: btn.dataset.action,
              state: tile.dataset.shopState,
              enabled: !btn.disabled,
              drag: tile.hasAttribute('data-drag'),
              title: tile.querySelector('h3')?.textContent,
              count: tile.querySelector('.shop-count')?.innerText,
              label: btn.getAttribute('aria-label'),
              price: btn.innerText,
              bottom: rect.bottom,
              overflow: btn.scrollWidth - btn.clientWidth,
              hidden:
                rect.top < box.top - 1 ||
                rect.bottom > box.bottom + 1 ||
                rect.bottom > tileRect.bottom + 1,
            };
          });
          return { cards, scrolls: strip.scrollHeight > strip.clientHeight + 1 };
        });
        samples.push({ profile, width, height, tab, ...view });
        const context = `${profile} ${width}×${height} ${tab}`;
        expect(view.cards.length, context).toBeGreaterThan(0);
        expect(
          view.cards.filter((c) => c.hidden || c.overflow > 1 || !c.label || !c.title),
          context,
        ).toEqual([]);
        expect(view.scrolls, context).toBe(false);
        const positions = view.cards.map((c) => c.bottom);
        expect(Math.max(...positions) - Math.min(...positions), context).toBeLessThanOrEqual(1);
        expect(
          view.cards.filter((c) => c.drag && (!c.enabled || c.state !== 'ready')),
          context,
        ).toEqual([]);
        // Source-of-truth audit: verify each distinct action's quote and restriction
        // against the actual model and catalog once per village profile.
        if (width === 390) {
          const differences = await page.locator('.shop-strip').evaluate(async (strip) => {
            const { BUILDINGS, buildPrice, unlockTownHall, needsBuilder } =
              await import('/src/game/data.ts');
            const { DECORATIONS } = await import('/src/game/decorations.ts');
            const { GEM_TEXTS, TREASURE_PACKS } = await import('/src/game/gem-costs.ts');
            const m = window.__game.model;
            const differences: string[] = [];
            const fmt = (amount: number) => amount.toLocaleString('en-US');
            for (const tile of strip.querySelectorAll<HTMLElement>('.shop-tile')) {
              const btn = tile.querySelector<HTMLButtonElement>('.shop-buy')!;
              const [action, arg] = btn.dataset.action!.split(':');
              const body = tile.querySelector('.shop-count')!.textContent!;
              const title = tile.querySelector('h3')!.textContent;
              const fail = (reason: string) => differences.push(`${btn.dataset.action}: ${reason}`);
              if (action === 'build' || action === 'merge-details') {
                const kind = arg as BuildingKind;
                const count = m.countOf(kind),
                  limit = m.maxCount(kind);
                if (title !== BUILDINGS[kind].name) fail('name');
                if (
                  !body.includes(
                    limit
                      ? `${count}/${limit}`
                      : m.townhallLevel >= unlockTownHall(kind)
                        ? `${count} placed`
                        : `Town Hall ${unlockTownHall(kind)}`,
                  )
                )
                  fail('count or unlock');
                if (action === 'merge-details') {
                  if (btn.disabled || tile.hasAttribute('data-drag')) fail('merge review');
                  continue;
                }
                const price = buildPrice(kind, count);
                if (
                  limit &&
                  count < limit &&
                  !btn.innerText.includes(price.cost ? fmt(price.cost) : 'Free')
                )
                  fail('price');
                const ready =
                  !!limit && count < limit && !(needsBuilder(kind) && m.busy >= m.builders);
                const afford = m.state[price.resource] >= price.cost;
                const offer =
                  price.resource !== 'gems' && price.cost <= m.resourceCap(price.resource);
                if (btn.disabled === (ready && (afford || offer))) fail('purchase eligibility');
                if (tile.hasAttribute('data-drag') !== (ready && afford))
                  fail('pickup eligibility');
              } else if (action === 'decoration') {
                const d = DECORATIONS[arg];
                const owned = m.decorationCount(arg),
                  stashed = m.stashedDecorations[arg] ?? 0;
                if (title !== d.name || !body.includes(`${owned}/${d.max}`)) fail('name or count');
                const eligible = m.chiefLevel >= d.chiefLevel && owned < d.max;
                const offer = d.resource !== 'gems' && d.cost <= m.resourceCap(d.resource);
                if (
                  btn.disabled ===
                  (!!stashed || (eligible && (m.state[d.resource] >= d.cost || offer)))
                )
                  fail('purchase eligibility');
                if (
                  stashed
                    ? !btn.innerText.includes('free')
                    : eligible && !btn.innerText.includes(fmt(d.cost))
                )
                  fail('price');
              } else if (action === 'treasure-pack') {
                const [kind, share] = arg.split(',') as [GemResource, string];
                const pack = m.resourcePack(kind, Number(share) as TreasurePack['share']);
                const definition = TREASURE_PACKS.find(
                  (p) => p.resource === kind && p.share === Number(share),
                );
                if (title !== definition?.name || !body.includes(GEM_TEXTS[kind]))
                  fail('name or resource');
                if (btn.disabled !== !pack.amount) fail('storage eligibility');
                if (
                  pack.amount &&
                  (!body.includes('+' + fmt(pack.amount)) ||
                    !btn.innerText.includes(fmt(pack.gems)))
                )
                  fail('resource amount or gem price');
              } else fail('unknown shop action');
            }
            return differences;
          });
          expect(differences, context).toEqual([]);
        }
        if (width === 390 || width === 568) {
          await page.locator('.shop-strip').evaluate((el) => {
            el.scrollLeft = 0;
          });
          await page.screenshot({
            path: `${evidence}/after-${profile}-${width}x${height}-${tab.toLowerCase()}.png`,
          });
        }
      }
    }
    writeFileSync(`${evidence}/after-${profile}-cards.json`, JSON.stringify(samples, null, 2));
  });
}

test('category scrolling, direct resource shortcuts and actual purchase states', async ({
  page,
}) => {
  await boot(page);
  await page.locator('.shop-btn').tap();
  const strip = page.locator('.shop-strip');
  const scroll = () => strip.evaluate((el) => el.scrollLeft);
  await strip.evaluate((el) => {
    el.scrollLeft = 480;
  });
  expect(await scroll()).toBeGreaterThan(400);
  await page.getByRole('tab', { name: 'Resources' }).tap();
  expect(await scroll()).toBe(0);
  await strip.evaluate((el) => {
    el.scrollLeft = 180;
  });
  await page.getByRole('tab', { name: 'All', exact: true }).tap();
  expect(await scroll()).toBe(480);
  await page.getByRole('tab', { name: 'Resources' }).tap();
  expect(await scroll()).toBe(180);
  await page.locator('[data-action="close-drawer"]').tap();
  await page.locator('.shop-btn').tap();
  expect(await scroll()).toBe(0);

  await page.evaluate(() => {
    const m = window.__game.model;
    m.townhall!.level = 18;
    m.state.gold = m.state.elixir = m.state.dark = m.state.gems = 0;
    m.changed();
  });
  // An older save can still hold a defense that the current progression no
  // longer sells. Do not incorrectly ask the player to reach an earlier TH.
  await page.evaluate(async () => {
    const { makeBuilding } = await import('/src/game/model.ts');
    const m = window.__game.model;
    m.state.buildings.push(makeBuilding(9999, 'eagleartillery', 31, 31));
    m.changed();
  });
  const retired = strip
    .locator('.shop-tile')
    .filter({ has: page.locator('[data-action="build:eagleartillery"]') });
  await expect(retired).toHaveAttribute('data-shop-state', 'limit');
  await expect(retired.locator('.shop-count')).toHaveText('1 placed');
  await expect(retired.locator('button')).toBeDisabled();

  const storage = strip.locator('[data-shop-state="storage"]').first();
  await expect(storage).toBeAttached();
  await expect(storage.locator('button')).toBeDisabled();
  await expect(storage.locator('.shop-count')).toContainText('Upgrade storage');
  await expect(storage).not.toHaveAttribute('data-drag');
  const hut = strip
    .locator('.shop-tile')
    .filter({ has: page.locator('[data-action="build:builder"]') });
  await expect(hut).toHaveAttribute('data-shop-state', 'short');
  await expect(hut.locator('button')).toBeDisabled();
  await expect(hut.locator('.shop-count')).toContainText('Need gems');
  const mine = strip
    .locator('.shop-tile')
    .filter({ has: page.locator('[data-action="build:goldmine"]') });
  await expect(mine).toHaveAttribute('data-shop-state', 'short');
  await expect(mine).not.toHaveAttribute('data-drag');
  await mine.locator('button').tap();
  await expect(page.locator('.shortfall-body')).toBeVisible();
  await expect(page.locator('[data-action="shortfall-buy"]')).toBeDisabled();
  await page.locator('.shortfall-body [data-action="close"]').tap();
  await expect(mine.locator('button')).toBeEnabled();
  await page.locator('[data-action="close-drawer"]').tap();
  for (const kind of ['gold', 'elixir', 'dark']) {
    await page.locator(`[data-action="resource-shop:${kind}"]`).tap();
    const pack = strip.locator(`[data-pack="${kind}-10"]`);
    await expect(pack).toBeInViewport({ ratio: 0.8 });
    await expect(pack.locator('.shop-price-note')).toHaveText('Need gems');
    await expect(pack.locator('button')).toBeEnabled();
    await page.locator('[data-action="close-drawer"]').tap();
  }
});
