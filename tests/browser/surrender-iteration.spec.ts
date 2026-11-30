import { expect, test, type Page } from '@playwright/test';

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  reducedMotion: 'reduce',
});
const action = (page: Page, name: string) => page.locator(`[data-action="${name}"]`);
const review = (page: Page) => page.getByRole('dialog', { name: 'End this battle?' });

async function boot(page: Page) {
  await page.goto('/?lazyart');
  await page.waitForFunction(() => window.__game?.scene.artSettled);
  await expect(page.locator('#loading')).toBeHidden();
  if (await action(page, 'skip-tutorial').count()) await action(page, 'skip-tutorial').tap();
  await page.evaluate(async () => {
    const { model: m, hud, scene, game } = window.__game,
      { freshNativeCampaign } = await import('/src/game/native-campaign.ts'),
      { makeBuilding } = await import('/src/game/model.ts'),
      { emptyArmy, emptySpells } = await import('/src/game/army.ts');
    scene.paused = true;
    game.loop.sleep();
    m.townhall!.level = 18;
    m.state.nativeCampaign = freshNativeCampaign();
    m.state.nativeCampaign.stars.fill(1);
    m.state.army = { ...emptyArmy(), swordsman: 10, archer: 5, battleblimp: 1 };
    m.state.spells = { ...emptySpells(), lightning: 2 };
    m.state.king = { level: 20 };
    m.state.heroes = { queen: { level: 20 } };
    m.state.heroLineup = ['king', 'queen'];
    m.state.buildings.push(makeBuilding(900, 'herohall', 20, 20, m.maxLevel('herohall')));
    m.state.gold = m.resourceCap('gold');
    m.state.elixir = 0;
    m.state.dark = 0;
    m.changed();
    hud.render();
  });
}

test('all 154 mounted Surrender reviews show mode, exact settlement and all three actions', async ({
  page,
}) => {
  test.setTimeout(90000);
  await boot(page);
  const errors = await page.evaluate(async () => {
    const { model: m, hud } = window.__game,
      { NATIVE_CAMPAIGN } = await import('/src/game/native-campaign.ts'),
      { surrenderView } = await import('/src/ui/surrender-view.ts'),
      { isTrap } = await import('/src/game/data.ts');
    const failures: string[] = [];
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
      hud.action('surrender');
      const v = surrenderView(m)!,
        modal = document.querySelector<HTMLElement>('[data-panel="surrender"]')!,
        body = modal.querySelector<HTMLElement>('.surrender-body')!;
      if (
        body.dataset.surrenderMode !== v.mode ||
        body.querySelector('.surrender-match h2')?.textContent !== v.name ||
        body.querySelector('.surrender-match small')?.textContent !== v.modeLabel
      )
        failures.push(`${i}: mode`);
      const num = (el: Element | null) => Number(el?.textContent?.replace(/,/g, ''));
      for (const r of v.loot) {
        const row = modal.querySelector(`[data-surrender-loot="${r.kind}"]`)!;
        if (
          !row ||
          num(row.querySelector('[data-surrender-taken]')) !== Math.floor(r.taken) ||
          num(row.querySelector('[data-surrender-kept]')) !== Math.floor(r.keep) ||
          num(row.querySelector('[data-surrender-lost]')) !== Math.floor(r.lost)
        )
          failures.push(`${i}: ${r.kind}`);
      }
      if (
        body.querySelector('[data-surrender-destruction]')?.textContent !==
          `${b.destruction}% destruction` ||
        !body.querySelector('[data-surrender-time]')?.textContent?.includes('No time limit')
      )
        failures.push(`${i}: score / clock`);
      if (
        modal.querySelectorAll('button').length !== 3 ||
        !modal.querySelector('[data-surrender-keep]') ||
        !modal.querySelector('[data-action="end"]:enabled')
      )
        failures.push(`${i}: actions`);
      hud.closePanel();
      if (b.finished) failures.push(`${i}: close settled`);
    }
    return failures;
  });
  expect(errors).toEqual([]);
});

test('Keep fighting, Close and Escape preserve selection; live review updates in place and End settles once', async ({
  page,
}, info) => {
  await boot(page);
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.startCampaign(0, false);
    m.activeTroop = 'swordsman';
    if (!m.deploy(2, 2)) throw Error('fixture deploy failed');
    hud.render();
  });
  await action(page, 'spell:lightning').tap();
  const before = await page.evaluate(() => ({
    army: structuredClone(window.__game.model.state.army),
    spells: structuredClone(window.__game.model.state.spells),
    active: window.__game.model.activeSpell,
    raids: window.__game.model.state.stats.raids,
  }));
  expect(before.active).toBe('lightning');
  const open = () => action(page, 'surrender').tap();
  await open();
  await expect(review(page).getByRole('button', { name: 'Keep fighting' })).toBeFocused();
  await review(page).getByRole('button', { name: 'Keep fighting' }).tap();
  await expect(review(page)).toHaveCount(0);
  expect(await page.evaluate(() => window.__game.model.activeSpell)).toBe('lightning');
  await open();
  await review(page).getByRole('button', { name: 'Close dialog' }).tap();
  expect(await page.evaluate(() => window.__game.model.activeSpell)).toBe('lightning');
  await open();
  await page.keyboard.press('Escape');
  await expect(review(page)).toHaveCount(0);
  await expect(action(page, 'surrender')).toBeFocused();
  expect(await page.evaluate(() => window.__game.model.activeSpell)).toBe('lightning');
  await action(page, 'hero-select:king').tap();
  expect(await page.evaluate(() => window.__game.model.activeHeroKind)).toBe('king');
  await open();
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => window.__game.model.activeHeroKind)).toBe('king');
  expect(
    await page.evaluate(() => ({
      army: window.__game.model.state.army,
      spells: window.__game.model.state.spells,
      raids: window.__game.model.state.stats.raids,
    })),
  ).toEqual({ army: before.army, spells: before.spells, raids: before.raids });

  await open();
  const keep = review(page).getByRole('button', { name: 'Keep fighting' }),
    end = review(page).getByRole('button', { name: 'End battle' }),
    keepHandle = await keep.elementHandle(),
    endHandle = await end.elementHandle();
  const quoted = await page.evaluate(async () => {
    const { model: m, hud } = window.__game,
      { surrenderView } = await import('/src/ui/surrender-view.ts');
    for (const building of m.battle!.buildings) if (building.kind === 'townhall') building.hp = 0;
    m.refreshBattleScore();
    hud.render();
    hud.updateLive();
    return surrenderView(m)!.settlement;
  });
  await expect(review(page).locator('[data-surrender-destruction]')).toHaveText(
    `${quoted.destruction}% destruction`,
  );
  expect(await keepHandle!.evaluate((el) => el === document.activeElement)).toBe(true);
  expect(
    await endHandle!.evaluate((el) => el === document.querySelector('[data-action="end"]')),
  ).toBe(true);
  await page.screenshot({ path: info.outputPath('surrender-updated-review.png') });
  await end.tap();
  await expect(page.locator('#result-title')).toBeVisible();
  expect(await page.evaluate(() => window.__game.model.battle!.result)).toEqual(quoted);
  expect(await page.evaluate(() => window.__game.model.state.stats.raids)).toBe(before.raids + 1);
  await page.evaluate(() => window.__game.hud.action('end'));
  expect(await page.evaluate(() => window.__game.model.state.stats.raids)).toBe(before.raids + 1);
});

test('automatic finish replaces Surrender safely and an old End action cannot settle another attack', async ({
  page,
}) => {
  await boot(page);
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.startCampaign(0, false);
    m.battle!.started = true;
    hud.render();
    hud.action('end');
  });
  expect(await page.evaluate(() => window.__game.model.battle!.finished)).toBe(false);
  await action(page, 'surrender').tap();
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.finishBattle();
    hud.render();
  });
  await expect(review(page)).toHaveCount(0);
  await expect(page.locator('#result-title')).toBeFocused();
  const raids = await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.returnHome();
    m.startCampaign(0, false);
    m.battle!.started = true;
    hud.render();
    hud.action('end');
    return m.state.stats.raids;
  });
  expect(await page.evaluate(() => window.__game.model.battle!.finished)).toBe(false);
  await action(page, 'surrender').tap();
  // Replace the battle before its queued HUD render, as with an interrupted input.
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.battle = null;
    m.startCampaign(1, false);
    m.battle!.started = true;
    hud.action('end');
  });
  expect(
    await page.evaluate(() => ({
      finished: window.__game.model.battle!.finished,
      raids: window.__game.model.state.stats.raids,
    })),
  ).toEqual({ finished: false, raids });
  await expect(review(page)).toHaveCount(0);
});

test('Ladder stake and bonus, own-village practice and guided provided-army explain their distinct outcomes', async ({
  page,
}, info) => {
  await boot(page);
  const expected = await page.evaluate(async () => {
    const { model: m, hud } = window.__game,
      { surrenderView } = await import('/src/ui/surrender-view.ts'),
      { STAR_BONUS_STARS } = await import('/src/game/leagues.ts');
    m.state.trophies = 0;
    m.state.starBonus = { stars: STAR_BONUS_STARS - 1, readyAt: 0 };
    m.startLadder();
    m.battle!.started = true;
    m.refreshBattleScore();
    hud.render();
    return surrenderView(m)!.settlement;
  });
  await action(page, 'surrender').tap();
  await expect(review(page).locator('[data-surrender-trophy]')).toContainText('0');
  await expect(review(page).locator('[data-surrender-trophy-balance]')).toHaveText(
    '0 → 0 trophies',
  );
  await expect(review(page)).toContainText('No raid loot');
  const winning = await page.evaluate(async () => {
    const { model: m, hud } = window.__game,
      { surrenderView } = await import('/src/ui/surrender-view.ts');
    for (const b of m.battle!.buildings) if (b.kind === 'townhall') b.hp = 0;
    m.refreshBattleScore();
    hud.updateLive();
    return surrenderView(m)!;
  });
  expect(expected.trophies).toBe(0);
  expect(winning.bonus!.auto).toBe(true);
  await expect(review(page).locator('[data-surrender-bonus]')).toContainText(
    'A Star Bonus will pay',
  );
  await page.screenshot({ path: info.outputPath('surrender-ladder.png') });
  await review(page).getByRole('button', { name: 'End battle' }).tap();
  expect(await page.evaluate(() => window.__game.model.battle!.result)).toEqual(winning.settlement);
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.returnHome();
    m.startBattle(0, true);
    m.battle!.started = true;
    hud.render();
  });
  await action(page, 'surrender').tap();
  await expect(review(page)).toContainText('Practice does not spend your home army or resources.');
  await expect(review(page)).toContainText('No loot, trophies or Star Bonus progress');
  await review(page).getByRole('button', { name: 'Keep fighting' }).tap();
  const guide = await page.evaluate(async () => {
    const { model: m, hud } = window.__game,
      { NATIVE_CAMPAIGN } = await import('/src/game/native-campaign.ts');
    m.battle = null;
    const i = NATIVE_CAMPAIGN.findIndex((_, index) => {
      m.startCampaign(index, true);
      if (m.battle?.fixedArmy && m.practiceGuide) return true;
      m.battle = null;
      m.practiceGuide = null;
      return false;
    });
    if (i < 0) throw Error('No guided fixture');
    m.battle!.started = true;
    hud.render();
    return m.practiceGuide!.index;
  });
  await action(page, 'surrender').tap();
  await expect(review(page)).toContainText('This lesson supplies its own army.');
  await expect(review(page).locator('[data-surrender-guide]')).toBeVisible();
  await review(page).getByRole('button', { name: 'Keep fighting' }).tap();
  expect(await page.evaluate(() => window.__game.model.practiceGuide!.index)).toBe(guide);
});
