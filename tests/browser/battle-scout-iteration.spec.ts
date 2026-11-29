import { expect, test, type Page } from '@playwright/test';

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  reducedMotion: 'reduce',
});
const control = (page: Page, action: string) => page.locator(`[data-action="${action}"]`);
const scout = (page: Page) => page.locator('.scouting-hud-top');

async function boot(page: Page, freeze = true) {
  await page.goto('/?lazyart');
  await page.waitForFunction(() => window.__game?.scene.artSettled);
  await expect(page.locator('#loading')).toBeHidden();
  if (await control(page, 'skip-tutorial').count()) await control(page, 'skip-tutorial').tap();
  await page.evaluate(async (freeze) => {
    const { model: m, scene, game, hud } = window.__game;
    const { freshNativeCampaign } = await import('/src/game/native-campaign.ts');
    const { emptyArmy, emptySpells } = await import('/src/game/army.ts');
    if (freeze) {
      scene.paused = true;
      game.loop.sleep();
    }
    m.townhall!.level = 18;
    m.state.nativeCampaign = freshNativeCampaign();
    m.state.nativeCampaign.stars.fill(1);
    m.state.army = { ...emptyArmy(), swordsman: 10, archer: 5, giant: 2 };
    m.state.spells = { ...emptySpells(), lightning: 2 };
    m.state.king = undefined;
    m.state.heroes = {};
    m.state.heroLineup = [];
    m.state.gold = m.resourceCap('gold');
    m.state.elixir = 0;
    m.state.dark = 0;
    m.changed();
    hud.render();
  }, freeze);
}

test('all 154 mounted battle scouting headers report the exact mode, opponent and snapshotted loot', async ({
  page,
}) => {
  test.setTimeout(90000);
  await boot(page);
  const failures = await page.evaluate(async () => {
    const { model: m, hud, scene } = window.__game;
    const { NATIVE_CAMPAIGN } = await import('/src/game/native-campaign.ts');
    const { battleScoutView } = await import('/src/ui/battle-scout-view.ts');
    const errors: string[] = [];
    scene.scoutingArtNotice = () => null;
    for (let i = 0; i < NATIVE_CAMPAIGN.length; i++) {
      m.battle = null;
      m.practiceGuide = null;
      m.startCampaign(i, false);
      hud.render();
      hud.updateLive();
      const expected = battleScoutView(m)!,
        panel = document.querySelector<HTMLElement>('.scouting-hud-top')!;
      if (
        panel.dataset.scoutMode !== expected.mode ||
        panel.querySelector('.battle-enemy h2')?.textContent !== expected.name ||
        panel.querySelector('.battle-enemy .eyebrow')?.textContent !== expected.modeLabel
      )
        errors.push(`${i}: mode/name`);
      if (panel.querySelector('#battle-timer')?.textContent !== '∞') errors.push(`${i}: clock`);
      for (const r of expected.loot) {
        const row = panel.querySelector<HTMLElement>(`.loot-row.${r.kind}`)!;
        if (
          Number(row.dataset.scoutLootFit) !== r.maxFits ||
          Number(row.querySelector('[data-loot]')?.textContent?.replace(/,/g, '')) !== r.available
        )
          errors.push(`${i}: ${r.kind} quote`);
      }
      if (!panel.querySelector('[data-action="scout-inspect"]'))
        errors.push(`${i}: inspect control`);
      if (document.querySelector('[data-action="surrender"]'))
        errors.push(`${i}: premature surrender`);
    }
    return errors;
  });
  expect(failures).toEqual([]);
});

test('Inspect clears spell selection, lets touch and keyboard inspect defenses, and Return home costs nothing', async ({
  page,
}, info) => {
  await boot(page, false);
  const before = await page.evaluate(() => ({
    army: window.__game.model.state.army,
    spells: window.__game.model.state.spells,
    raids: window.__game.model.state.raidLog?.length ?? 0,
  }));
  await page.locator('.attack-btn').tap();
  await control(page, 'attack:0').tap();
  await expect(scout(page)).toBeVisible();
  await page.waitForFunction(() => !window.__game.scene.scoutingArtNotice());
  const inspect = control(page, 'scout-inspect'),
    hint = page.locator('.prep-banner [role="status"]');
  await expect(inspect).toHaveAttribute('aria-pressed', 'true');
  await control(page, 'spell:lightning').tap();
  await expect(hint).toContainText('Lightning Spell selected');
  await expect(inspect).toHaveAttribute('aria-pressed', 'false');
  await page.locator('.battle-clock').tap();
  expect(await page.evaluate(() => window.__game.model.battle?.started)).toBe(false);
  await inspect.tap();
  await expect(inspect).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => window.__game.model.deploymentSelected)).toBe(false);
  const target = await page.evaluate(() => {
    const { model: m, scene, game } = window.__game;
    const building = m.battle!.buildings.find((b) => b.kind === 'cannon')!;
    scene.focusBuilding(building.id);
    scene.cameras.main.preRender();
    const point = scene.screenFor(building.x + 1.5, building.y + 1.5);
    if (document.elementFromPoint(point.x, point.y) !== game.canvas)
      throw Error('Defense tap is covered');
    return { x: point.x, y: point.y, id: building.id, tile: { x: building.x, y: building.y } };
  });
  await page.touchscreen.tap(target.x, target.y);
  await expect(page.locator('[data-scout-defense]')).toContainText('Cannon');
  await expect(page.locator('[data-scout-defense]')).toContainText('Range');
  expect(await page.evaluate(() => window.__game.model.selected)).toBe(target.id);
  await page.evaluate(({ tile }) => {
    const { model: m, scene } = window.__game;
    m.selected = null;
    scene.toggleKeyCursor(true);
    scene.keyCursor = tile;
    document.getElementById('game')?.focus();
  }, target);
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-scout-defense]')).toContainText('Cannon');
  expect(await page.evaluate(() => window.__game.model.selected)).toBe(target.id);
  await page.screenshot({ path: info.outputPath('scouting-real-cannon-390.png') });
  await page.setViewportSize({ width: 568, height: 320 });
  await page.screenshot({ path: info.outputPath('scouting-real-cannon-568.png') });
  await control(page, 'home').tap();
  expect(
    await page.evaluate(() => ({
      army: window.__game.model.state.army,
      spells: window.__game.model.state.spells,
      raids: window.__game.model.state.raidLog?.length ?? 0,
    })),
  ).toEqual(before);
  expect(await page.evaluate(() => window.__game.model.battle)).toBeNull();
});

test('timed scouting exposes battle pace separately and replaces Return home atomically when countdown ends', async ({
  page,
}) => {
  await boot(page);
  await page.evaluate(() => {
    const { model: m, hud, scene } = window.__game;
    scene.scoutingArtNotice = () => null; // This frozen fixture verifies the phase transition, not asset loading.
    m.startBattle(0, true);
    hud.render();
  });
  await expect(scout(page)).toHaveAttribute('data-scout-mode', 'own');
  await expect(page.locator('#battle-timer')).toHaveText('0:30');
  await expect(page.locator('[data-scout-clock-note]')).toHaveText('Scouting · 1×');
  await control(page, 'battle-speed').tap();
  await expect(control(page, 'battle-speed')).toContainText('2×');
  await expect(control(page, 'battle-speed')).toHaveAttribute(
    'aria-description',
    /Scouting stays at 1×/,
  );
  await control(page, 'scout-inspect').tap();
  await expect(control(page, 'scout-inspect')).toHaveAttribute('aria-pressed', 'true');
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.battle!.prep = 0.1;
    m.step(0.1);
    hud.render();
  });
  await expect(scout(page)).toHaveCount(0);
  await expect(control(page, 'surrender')).toBeVisible();
  await page.evaluate(() => window.__game.hud.action('home'));
  expect(await page.evaluate(() => window.__game.model.battle?.finished)).toBe(false);
  await expect(page.locator('[data-panel="surrender"]')).toBeVisible();
});

test('guided Practice shows art readiness without changing the step, and Skip exposes Inspect', async ({
  page,
}, info) => {
  await boot(page);
  await page.evaluate(() => {
    const { model: m, hud, scene } = window.__game;
    scene.scoutingArtNotice = () => 'Loading village art…';
    m.startCampaign(90, true);
    hud.render();
    hud.updateLive();
  });
  await expect(scout(page)).toHaveAttribute('data-scout-mode', 'provided');
  await expect(page.locator('.practice-guide [data-guide-art]')).toHaveText('Loading village art…');
  await expect(control(page, 'scout-inspect')).toHaveCount(0);
  await expect(page.locator('.practice-guide')).toContainText('Giant');
  await control(page, 'guide-skip').tap();
  await expect(page.locator('.prep-banner [role="status"]')).toHaveText('Loading village art…');
  await expect(control(page, 'scout-inspect')).toBeVisible();
  await page.evaluate(() => {
    const { scene, hud } = window.__game;
    scene.scoutingArtNotice = () => null;
    hud.updateLive();
  });
  await control(page, 'scout-inspect').tap();
  await expect(page.locator('.prep-banner [role="status"]')).toContainText(
    'Select a card to deploy',
  );
  expect(await page.evaluate(() => window.__game.model.battle?.started)).toBe(false);
});
