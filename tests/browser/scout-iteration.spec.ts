import { test, expect, type Page } from '@playwright/test';

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  reducedMotion: 'reduce',
});

async function boot(page: Page) {
  await page.goto('/?lazyart');
  await page.waitForFunction(() => window.__game?.scene.artSettled);
  await page.locator('[data-action="skip-tutorial"]').tap();
  await page.evaluate(async () => {
    const { model: m, scene, game } = window.__game;
    const { freshNativeCampaign } = await import('/src/game/native-campaign.ts');
    scene.paused = true;
    game.loop.sleep();
    m.townhall!.level = 18;
    m.state.nativeCampaign = freshNativeCampaign();
    m.state.nativeCampaign.stars.fill(1);
    m.clearArmy();
    m.state.gold = m.state.elixir = m.state.dark = 0;
    m.changed();
  });
}

test('all 154 scout panels render the actual stage and applicable controls', async ({ page }) => {
  await boot(page);
  const problems = await page.evaluate(async () => {
    const { model: m, hud } = window.__game;
    const { scoutView } = await import('/src/ui/scout-view.ts');
    const { NATIVE_CAMPAIGN } = await import('/src/game/native-campaign.ts');
    const errors: string[] = [];
    m.state.army.swordsman = 1;
    for (let i = 0; i < NATIVE_CAMPAIGN.length; i++) {
      const view = scoutView(m, i)!;
      hud.scoutedStage = i;
      hud.show('campaign-scout');
      hud.render();
      const panel = document.querySelector('.campaign-scout')!;
      const actual = Array.from(panel.querySelectorAll('[data-scout-defense-heading]')).map((e) =>
        e.textContent?.trim(),
      );
      const expected = view.defenses.map((d) => `${d.count}× ${d.name}`);
      if (JSON.stringify(actual) !== JSON.stringify(expected)) errors.push(`${i}: defenses`);
      if (panel.querySelector('h2')?.textContent !== view.row.stage.name) errors.push(`${i}: name`);
      if (
        panel.querySelector('[data-scout-state]')?.getAttribute('data-scout-state') !== view.state
      )
        errors.push(`${i}: state`);
      const primary = panel.querySelector<HTMLButtonElement>('[data-scout-primary]')!;
      if (primary.disabled === (view.canAttack || view.state === 'prepare'))
        errors.push(`${i}: primary gate`);
      if (!!panel.querySelector(`[data-action="attack-guided:${i}"]`) !== view.canGuide)
        errors.push(`${i}: guide gate`);
      if (panel.querySelectorAll('[data-scout-reward]').length !== view.rewards.length)
        errors.push(`${i}: resources`);
      for (const r of view.rewards) {
        const row = panel.querySelector(`[data-scout-reward="${r.kind}"]`)!;
        if (
          Number(row.querySelector('[data-scout-fits]')?.textContent?.replace(/[^0-9]/g, '')) !==
          r.fits
        )
          errors.push(`${i}: ${r.kind} payout`);
      }
    }
    return errors;
  });
  expect(problems).toEqual([]);
});

test('Scout live loot, stale preparation and exact return action', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.gold = m.resourceCap('gold') - 100;
    m.state.elixir = m.resourceCap('elixir');
    hud.scoutedStage = 0;
    hud.show('campaign-scout');
    hud.render();
  });
  const scout = page.locator('.campaign-scout');
  const primary = scout.locator('[data-scout-primary]');
  const fits = scout.locator('[data-scout-reward="gold"] [data-scout-fits]');
  await expect(primary).toHaveText('Prepare army');
  await expect(fits).toHaveText('100');
  const preserved = await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    const mounted = document.querySelector('[data-scout-reward="gold"] [data-scout-fits]');
    m.state.gold = m.resourceCap('gold') - 0.5;
    hud.updateLive();
    return mounted === document.querySelector('[data-scout-reward="gold"] [data-scout-fits]');
  });
  expect(preserved).toBe(true);
  await expect(fits).toHaveText('0');
  await page.evaluate(() => {
    const { model: m } = window.__game;
    m.state.army.swordsman = 1;
    const el = document.querySelector<HTMLButtonElement>('[data-scout-primary]')!;
    el.focus();
    el.click();
  });
  await expect(page.locator('.drawer-sheet')).toBeVisible();
  expect(await page.evaluate(() => window.__game.model.battle)).toBeNull();
  await page.locator('[data-action="close-drawer"]').tap();
  await expect(primary).toHaveAccessibleName('Attack');
  await expect(primary).toBeFocused();
  const manage = scout.getByRole('button', { name: 'Manage army', exact: true });
  await manage.tap();
  await expect(page.locator('.drawer-sheet')).toBeVisible();
  await page.locator('[data-action="close-drawer"]').tap();
  await expect(manage).toBeFocused();
  await page.evaluate(() => window.__game.hud.action('attack:1'));
  expect(await page.evaluate(() => window.__game.model.battle)).toBeNull();
  await primary.tap();
  expect(
    await page.evaluate(() => ({
      index: window.__game.model.battle?.index,
      gold: window.__game.model.battle?.lootRoom?.gold,
    })),
  ).toEqual({ index: 0, gold: 0 });
});

test('scout guide replay is stage-specific and uses the supplied army', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => {
    const { hud } = window.__game;
    hud.scoutedStage = 90;
    hud.show('campaign-scout');
    hud.render();
  });
  const scout = page.locator('.campaign-scout');
  await expect(scout).toContainText('Army provided');
  const guided = scout.locator('[data-action="attack-guided:90"]');
  await expect(guided).toBeEnabled();
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [568, 320],
    [844, 390],
    [1440, 960],
  ]) {
    await page.setViewportSize({ width, height });
    const sizes = await scout
      .locator('.campaign-scout-actions button')
      .evaluateAll((els) =>
        els.map((e) => [e.getBoundingClientRect().width, e.getBoundingClientRect().height]),
      );
    expect(sizes.every(([w, h]) => w >= 44 && h >= 44)).toBe(true);
  }
  await page.evaluate(() => window.__game.hud.action('attack-guided:91'));
  expect(await page.evaluate(() => window.__game.model.battle)).toBeNull();
  await guided.tap();
  expect(
    await page.evaluate(() => ({
      index: window.__game.model.battle?.index,
      fixed: window.__game.model.battle?.fixedArmy,
      guided: !!window.__game.model.practiceGuide,
      home: window.__game.model.state.army.giant,
    })),
  ).toEqual({ index: 90, fixed: true, guided: true, home: 0 });
});

test('scout Close dismisses the preview while Back restores the campaign row', async ({ page }) => {
  await boot(page);
  await page.locator('.attack-btn').tap();
  const thumbnail = page.locator('[data-action="campaign-scout:1"]');
  await thumbnail.tap();
  await page.locator('.modal[data-panel="campaign-scout"] [data-action="close"]').tap();
  await expect(page.locator('.modal[data-panel="campaign-scout"]')).toHaveCount(0);
  await expect(page.locator('.modal[data-panel="campaign"]')).toHaveCount(0);
  await page.locator('.attack-btn').tap();
  await thumbnail.tap();
  await page.locator('.campaign-scout').getByRole('button', { name: 'Back to campaign' }).tap();
  await expect(thumbnail).toBeFocused();
});
