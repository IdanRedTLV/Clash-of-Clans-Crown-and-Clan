import { expect, test, type Page } from '@playwright/test';
test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  reducedMotion: 'reduce',
});
const action = (page: Page, name: string) => page.locator(`[data-action="${name}"]`);
async function boot(page: Page, freeze = true) {
  await page.goto('/?lazyart');
  await page.waitForFunction(() => window.__game?.scene.artSettled);
  await expect(page.locator('#loading')).toBeHidden();
  if (await action(page, 'skip-tutorial').count()) await action(page, 'skip-tutorial').tap();
  await page.evaluate(async (freeze) => {
    const { model: m, hud, scene, game } = window.__game,
      { freshNativeCampaign } = await import('/src/game/native-campaign.ts'),
      { makeBuilding } = await import('/src/game/model.ts'),
      { emptyArmy, emptySpells } = await import('/src/game/army.ts');
    if (freeze) {
      scene.paused = true;
      game.loop.sleep();
    }
    m.townhall!.level = 18;
    m.state.nativeCampaign = freshNativeCampaign();
    m.state.nativeCampaign.stars.fill(1);
    m.state.army = { ...emptyArmy(), swordsman: 10, archer: 5, battleblimp: 1, battledrill: 1 };
    m.state.spells = { ...emptySpells(), lightning: 2, revive: 1 };
    m.state.king = { level: 20 };
    m.state.heroes = { queen: { level: 20 }, warden: { level: 20 }, champion: { level: 10 } };
    m.state.heroLineup = ['king', 'queen', 'warden', 'champion'];
    m.state.buildings.push(makeBuilding(900, 'herohall', 20, 20, m.maxLevel('herohall')));
    m.state.settings.manualHeroAbilities = true;
    m.state.gold = m.resourceCap('gold');
    m.state.elixir = 0;
    m.state.dark = 0;
    m.changed();
    hud.render();
  }, freeze);
}
test('every shipped live battle header keeps its mode, exact loot settlement columns and clock', async ({
  page,
}) => {
  test.setTimeout(90000);
  await boot(page);
  const errors = await page.evaluate(async () => {
    const { model: m, hud, scene } = window.__game,
      { NATIVE_CAMPAIGN } = await import('/src/game/native-campaign.ts'),
      { battleLiveView } = await import('/src/ui/battle-live-view.ts'),
      { isTrap } = await import('/src/game/data.ts');
    scene.scoutingArtNotice = () => null; // Geometry fixture; live art gating has its own browser coverage.
    const problems: string[] = [];
    for (let i = 0; i < NATIVE_CAMPAIGN.length; i++) {
      m.battle = null;
      m.practiceGuide = null;
      m.startCampaign(i, false);
      const b = m.battle!;
      b.started = true;
      b.elapsed = 25.2;
      for (const building of b.buildings)
        if (building.kind !== 'wall' && !isTrap(building.kind))
          building.hp = Math.floor(building.maxHp / 2);
      m.refreshBattleScore();
      hud.render();
      hud.updateLive();
      const view = battleLiveView(m)!,
        top = document.querySelector<HTMLElement>('.battle-live-top')!;
      if (
        top.dataset.liveMode !== view.mode ||
        top.querySelector('.battle-enemy h2')?.textContent !== view.name ||
        top.querySelector('.battle-enemy .eyebrow')?.textContent !== view.modeLabel
      )
        problems.push(`${i}: mode`);
      if (
        top.querySelector('#battle-timer')?.textContent !== '∞' ||
        top.querySelector('[data-live-clock-note]')?.textContent !== 'Elapsed 0:25'
      )
        problems.push(`${i}: clock`);
      for (const row of view.loot) {
        const el = top.querySelector<HTMLElement>(`.loot-row.${row.kind}`)!;
        if (
          Number(el.querySelector('[data-loot]')?.textContent?.replace(/,/g, '')) !==
            Math.floor(row.remaining) ||
          Number(el.querySelector('[data-live-loot-keep]')?.textContent?.replace(/,/g, '')) !==
            Math.floor(row.keep) ||
          Number(el.dataset.liveLootLost) !== row.lost
        )
          problems.push(`${i}: ${row.kind}`);
      }
      if (
        !document.querySelector('[data-action="surrender"]') ||
        document.querySelector('.scouting-hud-top')
      )
        problems.push(`${i}: phase`);
    }
    return problems;
  });
  expect(errors).toEqual([]);
});
test('hero badge follows H dispatch and a held Deploy card cannot activate an ability after changing state', async ({
  page,
}, info) => {
  await boot(page);
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.startBattle(0, true);
    m.battle!.started = true;
    hud.render();
  });
  const key = page.locator('.hero-card[aria-keyshortcuts="H"]');
  await expect(key).toHaveAttribute('data-action', 'hero-select:king');
  await page.keyboard.press('h');
  await expect(action(page, 'hero-select:king')).toHaveAttribute('aria-pressed', 'true');
  await expect(key).toHaveAttribute('data-action', 'hero-select:queen');
  await page.keyboard.press('h');
  await expect(action(page, 'hero-select:queen')).toHaveAttribute('aria-pressed', 'true');
  const queen = action(page, 'hero-select:queen');
  await queen.scrollIntoViewIfNeeded();
  const box = (await queen.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  const preserved = await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    const card = document.querySelector<HTMLElement>('[data-action="hero-select:queen"]');
    if (!m.deployNativeHero('queen', 2, 2)) throw Error('fixture deploy refused');
    hud.updateLive();
    return (
      card === document.querySelector('[data-action="hero-select:queen"]') &&
      card?.dataset.heroIntent === 'deploy'
    );
  });
  expect(preserved).toBe(true);
  await page.mouse.up();
  await expect(queen).toHaveAttribute('data-hero-intent', 'ability');
  expect(await page.evaluate(() => !!window.__game.model.battleHero('queen')?.abilityUsed)).toBe(
    false,
  );
  await expect(key).toHaveAttribute('data-action', 'hero-select:queen');
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    const h = m.battleHero('queen')!,
      u = m.battle!.units.find((u) => u.id === h.unitId)!;
    u.hp = u.maxHp / 2;
    hud.updateLive();
  });
  await expect(queen.locator('.hero-health')).toHaveAttribute('aria-valuenow', '50');
  await queen.tap();
  expect(await page.evaluate(() => !!window.__game.model.battleHero('queen')?.abilityUsed)).toBe(
    true,
  );
  await expect(queen).toBeDisabled();
  await expect(queen).toHaveAttribute('data-card-state', 'ability-used');
  await page.screenshot({ path: info.outputPath('hero-and-ability-cards.png') });
});
test('live siege action and disabled reserve share one current gate, and live loot remains mounted', async ({
  page,
}, info) => {
  await boot(page, false);
  await page.locator('.attack-btn').tap();
  await action(page, 'attack:0').tap();
  await page.waitForFunction(() => !window.__game.scene.scoutingArtNotice());
  await action(page, 'troop:battleblimp').tap();
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    if (!m.deploy(2, 2)) throw Error('fixture siege deploy refused');
    hud.render();
  });
  await expect(page.locator('.battle-live-top')).toBeVisible();
  await expect(action(page, 'siege-end')).toHaveAttribute('data-card-state', 'siege-active');
  const drill = action(page, 'troop:battledrill');
  await expect(drill).toBeDisabled();
  await page.evaluate(() => window.__game.hud.action('troop:battledrill'));
  expect(await page.evaluate(() => window.__game.model.activeTroop)).toBe('battleblimp');
  await action(page, 'siege-end').tap();
  await expect(action(page, 'siege-end')).toHaveCount(0);
  await expect(drill).toBeDisabled();
  const settlement = await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    const retained = document.querySelector('[data-live-loot-keep="gold"]');
    for (const b of m.battle!.buildings)
      if (b.kind !== 'wall') b.hp = Math.max(1, Math.floor(b.maxHp / 2));
    m.refreshBattleScore();
    hud.updateLive();
    return {
      same: retained === document.querySelector('[data-live-loot-keep="gold"]'),
      taken: m.battle!.lootTaken!.gold,
      keep: m.battle!.loot.gold,
    };
  });
  expect(settlement.same).toBe(true);
  expect(settlement.taken).toBeGreaterThan(0);
  expect(settlement.keep).toBe(0);
  await expect(page.locator('[data-live-loot-keep="gold"]')).toHaveText('0');
  await expect(page.locator('[data-live-overflow]')).toContainText('Excess loot lost');
  await action(page, 'spell:lightning').tap();
  const initial = await page.evaluate(() => window.__game.model.battle!.spells.lightning);
  await page.locator('.battle-clock').tap();
  expect(await page.evaluate(() => window.__game.model.battle!.spells.lightning)).toBe(initial);
  await page.screenshot({ path: info.outputPath('loaded-live-390.png') });
  await page.setViewportSize({ width: 568, height: 320 });
  await page.screenshot({ path: info.outputPath('loaded-live-568.png') });
  await action(page, 'surrender').tap();
  await expect(page.locator('[data-panel="surrender"]')).toBeVisible();
  expect(await page.evaluate(() => window.__game.model.battle?.finished)).toBe(false);
});
