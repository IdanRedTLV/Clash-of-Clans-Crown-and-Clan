import { expect, test, type Page } from '@playwright/test';
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });
const dialog = (page: Page) => page.locator('[data-panel="campaign"]');
const row = (page: Page, i: number) => dialog(page).locator(`#campaign-stage-${i}`);
async function boot(page: Page, th = 18, allOpen = false) {
  await page.goto('/?lazyart');
  await page.waitForFunction(() => window.__game?.scene.artSettled);
  await page.locator('#loading').waitFor({ state: 'detached' });
  if (await page.locator('[data-action="skip-tutorial"]').count())
    await page.locator('[data-action="skip-tutorial"]').tap();
  await page.evaluate(
    async ({ th, allOpen }) => {
      const { model: m, hud, scene, game } = window.__game;
      scene.paused = true;
      game.loop.sleep();
      const { freshNativeCampaign } = await import('/src/game/native-campaign.ts');
      m.townhall!.level = th;
      m.state.nativeCampaign = freshNativeCampaign();
      if (allOpen) m.state.nativeCampaign.stars.fill(1);
      hud.render();
    },
    { th, allOpen },
  );
  await page.locator('.attack-btn').tap();
  await expect(dialog(page)).toBeVisible();
}

test('all 154 direct village jumps, scout launches, row actions and exact return identities', async ({
  page,
}, info) => {
  test.setTimeout(90000);
  await boot(page, 18, true);
  const report = await page.evaluate(async () => {
    const { model: m } = window.__game;
    const { NATIVE_CAMPAIGN } = await import('/src/game/native-campaign.ts');
    const { campaignView } = await import('/src/ui/campaign-view.ts');
    const data = campaignView(m);
    const failures: string[] = [];
    let inspected = 0;
    for (const expected of data.rows) {
      const i = expected.index;
      const picker = document.querySelector<HTMLSelectElement>('#campaign-section')!;
      picker.value = String(i);
      picker.dispatchEvent(new Event('input', { bubbles: true }));
      const card = document.querySelector<HTMLElement>(`#campaign-stage-${i}`)!;
      if (!card) {
        failures.push(`${i} missing`);
        continue;
      }
      const attack = card.querySelector<HTMLButtonElement>(`[data-action="attack:${i}"]`),
        scout = card.querySelector<HTMLButtonElement>(`[data-action="campaign-scout:${i}"]`);
      if (
        !attack ||
        !scout ||
        attack.disabled === expected.gate.open ||
        card.dataset.campaignState !== expected.state ||
        card.dataset.campaignFamily !== expected.family
      ) {
        failures.push(`${i} state/actions`);
        continue;
      }
      if (document.activeElement !== (expected.gate.open ? attack : scout))
        failures.push(`${i} jump focus`);
      for (const key of ['gold', 'elixir', 'dark'] as const) {
        const value = expected.loot[key];
        const node = card.querySelector(`[data-campaign-loot="${key}"]`);
        if (
          value === undefined ? !!node : !node?.textContent?.includes(value.toLocaleString('en-US'))
        )
          failures.push(`${i} ${key} amount`);
      }
      if (expected.gate.pending) continue;
      scout.click();
      const name = document.querySelector('.campaign-scout h2')?.textContent;
      if (name !== NATIVE_CAMPAIGN[i].name) failures.push(`${i} scout identity`);
      const back = document.querySelector<HTMLButtonElement>(
        '.campaign-scout [data-action="campaign"]',
      );
      if (!back) {
        failures.push(`${i} return missing`);
        break;
      }
      back.click();
      inspected++;
      if (document.activeElement !== document.querySelector(`[data-action="campaign-scout:${i}"]`))
        failures.push(`${i} return focus`);
    }
    return { failures, inspected, total: data.rows.length };
  });
  expect(report).toEqual({ failures: [], inspected: 154, total: 154 });
  await dialog(page).locator('#campaign-section').selectOption('153');
  await expect(row(page, 153).locator('[data-action="attack:153"]')).toBeFocused();
  await page.screenshot({ path: info.outputPath('last-practice-level.png') });
});

test('filters, locked jumps and live card patching retain picker and unaffected map identities', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await boot(page, 2);
  const filter = dialog(page).locator('#campaign-filter'),
    picker = dialog(page).locator('#campaign-section'),
    list = dialog(page).locator('.campaign-list');
  const filterHandle = await filter.elementHandle(),
    pickerHandle = await picker.elementHandle();
  await filter.selectOption('done');
  await expect(dialog(page).locator('.campaign-card')).toHaveCount(0);
  await expect(dialog(page).locator('.campaign-empty')).toContainText('No three-star villages yet');
  await picker.selectOption('2');
  await expect(filter).toHaveValue('all');
  await expect(row(page, 2).locator('[data-action="campaign-scout:2"]')).toBeFocused();
  await expect(row(page, 2).locator('[data-action="attack:2"]')).toBeDisabled();
  expect(await filterHandle!.evaluate((el) => el.isConnected)).toBe(true);
  expect(await pickerHandle!.evaluate((el) => el.isConnected)).toBe(true);
  await picker.selectOption('150');
  await expect(row(page, 150).locator('[data-action="campaign-scout:150"]')).toBeFocused();
  await expect(row(page, 150)).toContainText('Opens at Town Hall');
  await picker.selectOption('0');
  const firstMap = row(page, 0).locator('img.campaign-map');
  await expect(firstMap).toHaveAttribute('src', /^(blob:|data:image)/);
  const imageSrc = await firstMap.getAttribute('src');
  const unaffected = await row(page, 2).elementHandle();
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.nativeCampaign!.stars[0] = 3;
    m.state.nativeCampaign!.remaining[0] = { gold: 100, elixir: 200, dark: 0 };
    hud.render();
  });
  await expect(row(page, 0)).toHaveAttribute('data-campaign-state', 'complete');
  await expect(firstMap).toHaveAttribute('src', imageSrc!);
  await expect(row(page, 0)).toContainText('Loot remains');
  expect(await unaffected!.evaluate((el) => el.isConnected)).toBe(true);
  await expect(filter.locator('option[value="done"]')).toContainText('1');
  await expect(dialog(page).locator('[data-action="campaign-continue"]')).toHaveAccessibleName(
    'Continue · Goblin Forest',
  );
  await filter.selectOption('done');
  await expect(dialog(page).locator('.campaign-card')).toHaveCount(1);
  await dialog(page).locator('[data-action="campaign-continue"]').tap();
  await expect(filter).toHaveValue('all');
  await expect(row(page, 1).locator('[data-action="attack:1"]')).toBeFocused();
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [568, 320],
    [844, 390],
    [1440, 960],
  ]) {
    await page.setViewportSize({ width, height });
    expect(await list.evaluate((el) => el.clientHeight)).toBeGreaterThanOrEqual(100);
    // clientHeight alone can be misleading when a minimum-height flex child
    // is clipped by the bottom of the window in a short viewport.
    const fit = await list.evaluate((el) => {
      const body = el.getBoundingClientRect();
      const frame = el.closest('.modal')!.getBoundingClientRect();
      return (
        body.top >= frame.top && body.bottom <= frame.bottom + 1 && body.bottom <= innerHeight + 1
      );
    });
    expect(fit, `${width}×${height} campaign list fully within the window`).toBe(true);
    await page.screenshot({ path: info.outputPath(`campaign-${width}x${height}.png`) });
  }
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.townhall!.level = 18;
    m.state.nativeCampaign!.stars.fill(3);
    hud.render();
  });
  await expect(dialog(page).locator('.campaign-complete-note')).toHaveText(
    'All villages have three stars.',
  );
  await filter.selectOption('stars');
  await expect(dialog(page).locator('.campaign-empty')).toContainText(
    'No open villages missing stars',
  );
});

test('mode actions keep the local Ladder offer exact and return from army and cargo preparation', async ({
  page,
}, info) => {
  await boot(page, 18);
  const army = dialog(page).locator('[data-action="campaign-army"]'),
    ladder = dialog(page).locator('[data-action="ladder"]'),
    practice = dialog(page).locator('[data-action="practice"]');
  await expect(army).toHaveAccessibleName('Manage army');
  await army.tap();
  await page.locator('[data-action="close-drawer"]').tap();
  await expect(army).toBeFocused();
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.clearArmy();
    m.state.king = undefined;
    m.state.heroes = {};
    m.state.heroLineup = [];
    hud.render();
  });
  await expect(army).toHaveAccessibleName('Prepare army');
  await expect(ladder).toBeDisabled();
  await expect(practice).toBeDisabled();
  await expect(row(page, 0).locator('[data-action="attack:0"]')).toHaveText('Scout');
  await expect(row(page, 90).locator('[data-action="attack:90"]')).toBeEnabled();
  await page.evaluate(async () => {
    const { model: m, hud } = window.__game;
    const { makeBuilding } = await import('/src/game/model.ts');
    m.state.army.wallwrecker = 1;
    m.state.buildings.push(makeBuilding(m.state.nextId++, 'clancastle', 22, 8, 5));
    hud.render();
  });
  const cargo = dialog(page).locator('[data-action="practice-cargo"]');
  await expect(cargo).toBeVisible();
  await cargo.tap();
  await expect(page.locator('[data-panel="practice-cargo"]')).toBeVisible();
  await page.locator('[data-action="practice-cargo-back"]').tap();
  await expect(cargo).toBeFocused();
  const original = await page.evaluate(() => window.__game.model.ladderPreview);
  await page.evaluate((original) => {
    const m = window.__game.model;
    m.state.ladderSeed = (m.state.ladderSeed ?? 0) + 1;
    while (
      m.ladderPreview.index === original.index &&
      JSON.stringify(m.ladderPreview.match) === JSON.stringify(original.match)
    )
      m.state.ladderSeed++;
    document.querySelector<HTMLButtonElement>('.campaign-summary [data-action="ladder"]')!.click();
  }, original);
  expect(await page.evaluate(() => window.__game.model.battle)).toBeNull();
  await expect(dialog(page)).toBeVisible();
  const current = await page.evaluate(() => window.__game.model.ladderPreview);
  await expect(ladder).toContainText(`+${current.match.win} / −${current.match.loss}`);
  await page.screenshot({ path: info.outputPath('mode-preview.png') });
  await ladder.tap();
  expect(
    await page.evaluate(() => ({
      index: window.__game.model.battle?.index,
      match: window.__game.model.battle?.ladder,
    })),
  ).toEqual({ index: current.index, match: current.match });
});
