import { expect, test, type Page } from '@playwright/test';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
test.use({ reducedMotion: 'reduce' });
const evidence = 'output/ui-page-iterations/12-progression';
async function boot(page: Page) {
  await page.goto('/?lazyart');
  await page.waitForFunction(() => window.__game?.scene.artSettled);
  await expect(page.locator('#loading')).toBeHidden();
  if (await page.locator('[data-action="skip-tutorial"]').count())
    await page.locator('[data-action="skip-tutorial"]').click();
}

test('all eighteen tier cards, unlocks, allowances and controls fit five screens', async ({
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
      const { BUILDINGS, TROOPS, SPELLS } = await import('/src/game/data.ts');
      const { townHallLadder } = await import('/src/ui/townhall-progression.ts');
      const { model: m, hud, scene } = window.__game;
      scene.paused = true;
      const base = structuredClone(m.state),
        samples = [];
      const ladder = townHallLadder(m);
      for (const current of [2, 9, 18]) {
        m.state = structuredClone(base);
        m.townhall!.level = current;
        hud.show('progression');
        hud.render();
        const panel = document.querySelector<HTMLElement>('[data-panel="progression"]')!,
          body = panel.querySelector<HTMLElement>('.progression-body')!;
        const cards = Array.from(body.querySelectorAll<HTMLElement>('.progression-tier')).map(
          (card, i) => {
            const tier = ladder[i],
              bounds = card.getBoundingClientRect();
            const rows = Array.from(card.querySelectorAll<HTMLElement>('.progression-unlock')).map(
              (row) => {
                const r = row.getBoundingClientRect(),
                  inner = row.querySelector('span');
                const a = inner?.getBoundingClientRect();
                const expected = row.dataset.progressionKind
                  ? tier.buildings.find((v) => v.kind === row.dataset.progressionKind)
                  : null;
                return {
                  text: row.innerText,
                  kind: row.dataset.progressionKind,
                  family: row.dataset.progressionFamily,
                  entity: row.dataset.progressionEntity,
                  overflow:
                    row.scrollWidth > row.clientWidth + 2 ||
                    (!!inner && inner.scrollWidth > inner.clientWidth + 2) ||
                    (!!a && a.right > r.right + 1) ||
                    r.right > bounds.right + 1,
                  correct:
                    !expected ||
                    (Number(row.dataset.entryCount) === expected.after.count &&
                      Number(row.dataset.levelCap) === expected.after.level &&
                      Number(row.dataset.baseCount) === expected.after.baseCount &&
                      row.innerText.includes(BUILDINGS[expected.kind].name)),
                };
              },
            );
            const entities = (family: string) =>
              rows.filter((r) => r.family === family).map((r) => r.entity);
            const correct =
              card.dataset.tier === String(tier.level) &&
              card.dataset.tierState ===
                (tier.level === current
                  ? 'current'
                  : tier.level < current
                    ? 'reached'
                    : tier.level === current + 1
                      ? 'next'
                      : 'future') &&
              rows.filter((r) => r.kind).length === tier.buildings.length &&
              JSON.stringify(entities('troop')) ===
                JSON.stringify(tier.troops.filter((t) => !t.original).map((t) => t.kind)) &&
              JSON.stringify(entities('super')) ===
                JSON.stringify(tier.troops.filter((t) => t.original).map((t) => t.kind)) &&
              JSON.stringify(entities('spell')) ===
                JSON.stringify(tier.spells.map((t) => t.kind)) &&
              JSON.stringify(entities('hero')) === JSON.stringify(tier.heroes.map((t) => t.kind)) &&
              JSON.stringify(entities('pet')) === JSON.stringify(tier.pets.map((t) => t.kind));
            return {
              tier: tier.level,
              correct,
              rows,
              overflow: card.scrollWidth > card.clientWidth + 2,
            };
          },
        );
        const controls = Array.from(panel.querySelectorAll<HTMLElement>('button,select')).map(
          (el) => {
            el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            const r = el.getBoundingClientRect(),
              p = panel.getBoundingClientRect();
            return {
              action: el.dataset.action || el.id,
              width: r.width,
              height: r.height,
              fit:
                r.left >= p.left - 1 &&
                r.right <= p.right + 1 &&
                r.top >= p.top - 1 &&
                r.bottom <= p.bottom + 1,
              hit:
                (el as HTMLButtonElement).disabled ||
                el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)),
            };
          },
        );
        samples.push({
          current,
          cards,
          controls,
          bodyOverflow: body.scrollWidth > body.clientWidth + 2,
          images: Array.from(panel.querySelectorAll('img')).map((img) => img.getAttribute('src')!),
        });
        hud.closePanel();
      }
      m.state = base;
      scene.paused = false;
      return samples;
    });
    expect(cases).toHaveLength(3);
    expect(
      cases.filter(
        (c) =>
          c.cards.length !== 18 ||
          c.bodyOverflow ||
          c.controls.some((b) => !b.fit || !b.hit || b.width < 44 || b.height < 44) ||
          c.cards.some(
            (t) => !t.correct || t.overflow || t.rows.some((r) => r.overflow || !r.correct),
          ),
      ),
    ).toEqual([]);
    audit.push({ width, height, cases });
  }
  const images = [...new Set(audit.flatMap((v) => v.cases.flatMap((c) => c.images)))];
  expect(
    images.filter((src) => !src?.startsWith('/assets/') || !existsSync(`public${src}`)),
  ).toEqual([]);
  mkdirSync(evidence, { recursive: true });
  writeFileSync(`${evidence}/verified-progression.json`, JSON.stringify(audit, null, 2));
});

test('every tier selector destination, Current, Next, Locate and Close work on a compact phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await boot(page);
  const id = await page.evaluate(() => {
    const { model: m, hud, scene } = window.__game;
    scene.paused = true;
    m.townhall!.level = 9;
    hud.show('progression');
    hud.render();
    return m.townhall!.id;
  });
  const jump = page.locator('#progression-jump'),
    body = page.locator('.progression-body');
  await expect(jump).toHaveValue('0');
  expect(await body.evaluate((el) => el.scrollTop)).toBe(0);
  for (let tier = 1; tier <= 18; tier++) {
    await jump.selectOption(String(tier));
    const heading = page.locator(`#progression-heading-${tier}`);
    await expect(heading).toBeFocused();
    await expect(jump).toHaveValue(String(tier));
    expect(
      await heading.evaluate((el) => {
        const r = el.getBoundingClientRect(),
          b = el.closest('.progression-body')!.getBoundingClientRect();
        return r.top >= b.top - 1 && r.bottom <= b.bottom + 1;
      }),
    ).toBe(true);
  }
  await jump.selectOption('0');
  await expect(page.locator('#progression-overview-heading')).toBeFocused();
  expect(await body.evaluate((el) => el.scrollTop)).toBe(0);
  await page.locator('[data-action="progression-current"]').click();
  await expect(page.locator('#progression-heading-9')).toBeFocused();
  await expect(jump).toHaveValue('9');
  await page.locator('[data-action="progression-next"]').click();
  await expect(page.locator('#progression-heading-10')).toBeFocused();
  await expect(jump).toHaveValue('10');
  await jump.selectOption('17');
  await page.screenshot({ path: `${evidence}/tier17-320x568.png` });
  await page.getByRole('button', { name: 'Locate your Town Hall in the village' }).click();
  await expect(page.locator('[data-panel="progression"]')).toHaveCount(0);
  await expect(page.locator('.building-context')).toHaveAttribute('data-anchor', String(id));
  await expect(page.locator('.building-context [data-action="info"]')).toBeFocused();
  const launcher = page
    .locator('.building-context')
    .getByRole('button', { name: 'Progression', exact: true });
  await launcher.click();
  await expect(jump).toHaveValue('0');
  await page.getByRole('button', { name: 'Close dialog' }).click();
  await expect(launcher).toBeFocused();
  const requirement = page
    .locator('.building-context')
    .getByRole('button', { name: 'See requirements', exact: true });
  await requirement.click();
  await expect(page.getByRole('dialog', { name: 'Town Hall progression' })).toBeVisible();
  await page.getByRole('button', { name: 'Close dialog' }).click();
  await expect(requirement).toBeFocused();
});

test('current overview follows the actual funding, builder, prerequisite, running and maximum states', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await boot(page);
  await page.evaluate(async () => {
    const { makeBuilding } = await import('/src/game/model.ts');
    const { model: m, hud, scene } = window.__game;
    scene.paused = true;
    m.state.buildings = [
      makeBuilding(1001, 'townhall', 20, 20, 3),
      makeBuilding(1002, 'builder', 5, 5, 1),
      makeBuilding(1003, 'goldstorage', 10, 10, 3),
    ];
    m.state.king = undefined;
    m.state.heroes = {};
    m.state.gold = 1e9;
    m.state.gems = 10000;
    m.state.obstacles = [];
    hud.show('progression');
    hud.render();
  });
  const overview = page.locator('.progression-overview'),
    status = overview.locator('.progression-status');
  await expect(status).toHaveAttribute('data-progression-state', 'ready');
  const quote = await page.evaluate(() =>
    window.__game.model.upgradeCost(window.__game.model.townhall!),
  );
  await expect(overview.locator('.progression-quote')).toContainText(quote.toLocaleString('en-US'));
  await page.evaluate(() => {
    const m = window.__game.model;
    m.state.buildings.find((b) => b.id === 1002)!.upgradeEnd = m.clock + 100000;
    m.changed(true);
  });
  await expect(status).toContainText('builders are busy');
  await page.evaluate(() => {
    const m = window.__game.model;
    m.state.gold = 0;
    m.changed(true);
  });
  await expect(status).toContainText(/Gold|gold storage/);
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    delete m.state.buildings.find((b) => b.id === 1002)!.upgradeEnd;
    m.townhall!.level = 4;
    m.state.gold = 1e9;
    m.changed();
    hud.render();
  });
  await expect(status).toContainText('Hero Hall');
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.townhall!.level = 16;
    m.state.buildings.find((b) => b.id === 1002)!.upgradeEnd = m.clock + 100000;
    m.changed();
    hud.render();
  });
  await expect(status).toContainText('merge');
  await expect(status).toContainText('builders are busy');
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.townhall!.level = 3;
    delete m.state.buildings.find((b) => b.id === 1002)!.upgradeEnd;
    m.upgrade(m.townhall!.id);
    hud.render();
  });
  await expect(status).toHaveAttribute('data-progression-state', 'running');
  await expect(status).toContainText('Upgrading to Town Hall 4');
  await expect(page.locator('#progression-tier-4')).toContainText('Upgrade in progress');
  const picker = page.locator('#progression-jump'),
    node = await picker.elementHandle(),
    timer = status.locator('[data-upgrade]'),
    before = await timer.textContent();
  await page.evaluate(() => {
    const m = window.__game.model;
    m.clock += 70000;
    m.changed(true);
  });
  await expect(timer).not.toHaveText(before!);
  expect(await node!.evaluate((el) => el.isConnected)).toBe(true);
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.tick(m.townhall!.upgradeEnd! + 1);
    hud.render();
  });
  await expect(overview.locator('h2')).toHaveText('Current Town Hall 4');
  await expect(page.locator('#progression-tier-4')).toHaveAttribute('data-tier-state', 'current');
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.townhall!.level = 18;
    m.townhall!.improving = 'guardian';
    m.townhall!.guardianLevel = 1;
    m.townhall!.upgradeStart = m.clock;
    m.townhall!.upgradeEnd = m.clock + 60000;
    m.changed();
    hud.render();
  });
  await expect(overview).toContainText('Maximum Town Hall tier reached');
  await expect(status).toContainText('Guardian level 2');
  await expect(page.locator('[data-action="progression-next"]')).toBeDisabled();
  await page.locator('[data-action="progression-current"]').click();
  await expect(page.locator('#progression-heading-18')).toBeFocused();
});

test.describe('progression touch navigation', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  test('the tier toolbar, Back and Close avoid portrait and landscape cutouts', async ({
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
      await page.evaluate(() => {
        const { model: m, hud } = window.__game;
        m.townhall!.level = 2;
        m.state.buildings = m.state.buildings.filter((b) => b.kind !== 'laboratory');
        hud.show('research');
        hud.render();
      });
      const launcher = page.getByRole('button', { name: 'View Town Hall progression' });
      await launcher.tap();
      const dialog = page.getByRole('dialog', { name: 'Town Hall progression' });
      await expect(dialog).toBeVisible();
      await expect(page.locator('.progression-body')).toBeVisible();
      const fit = await dialog.evaluate(
        (el, safe) =>
          Array.from(el.querySelectorAll<HTMLElement>('button,select')).every((btn) => {
            btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            const r = btn.getBoundingClientRect();
            return (
              r.left >= safe.left - 1 &&
              r.right <= innerWidth - safe.right + 1 &&
              r.top >= safe.top - 1 &&
              r.bottom <= innerHeight - safe.bottom + 1 &&
              r.width >= 44 &&
              r.height >= 44 &&
              ((btn as HTMLButtonElement).disabled ||
                btn.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)))
            );
          }),
        insets,
      );
      expect(fit).toBe(true);
      await dialog.locator('[data-action="progression-current"]').tap();
      await expect(page.locator('#progression-heading-2')).toBeFocused();
      await page.screenshot({ path: `${evidence}/notch-${width}x${height}.png` });
      await dialog.getByRole('button', { name: 'Back to Laboratory' }).tap();
      await expect(launcher).toBeFocused();
      await page.getByRole('button', { name: 'Close dialog' }).tap();
    }
  });
});
