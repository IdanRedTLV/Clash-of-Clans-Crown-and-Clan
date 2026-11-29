import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });
const panel = (page: Page) => page.locator('[data-panel="achievements"]');
const bonus = (page: Page) => panel(page).locator('.star-bonus');
const collect = (page: Page) => bonus(page).locator('[data-action="star-bonus"]');
async function boot(page: Page, castle = true) {
  await page.goto('/?lazyart');
  await page.waitForFunction(() => window.__game?.scene.artSettled);
  await page.locator('#loading').waitFor({ state: 'detached' });
  if (await page.locator('[data-action="skip-tutorial"]').count())
    await page.locator('[data-action="skip-tutorial"]').tap();
  await page.evaluate(async (castle) => {
    const { model: m, hud, scene, game } = window.__game;
    scene.paused = true;
    game.loop.sleep();
    const { makeBuilding } = await import('/src/game/model.ts');
    m.state.buildings = [makeBuilding(1, 'townhall', 20, 20, 18), makeBuilding(2, 'builder', 2, 2)];
    m.state.nextId = 100;
    if (castle)
      m.state.buildings.push(
        makeBuilding(m.state.nextId++, 'clancastle', 26, 20, m.maxLevel('clancastle')),
      );
    m.state.buildings.push(
      makeBuilding(m.state.nextId++, 'barracks', 25, 28, m.maxLevel('barracks')),
    );
    for (const k of ['goldstorage', 'elixirstorage', 'darkstorage'] as const)
      for (let i = 0; i < m.maxCount(k); i++)
        m.state.buildings.push(makeBuilding(m.state.nextId++, k, 4 + i * 4, 28, m.maxLevel(k)));
    m.state.king = undefined;
    m.state.heroes = {};
    m.state.heroLineup = [];
    m.state.obstacles = [];
    m.state.decorations = [];
    m.state.trophies = 5000;
    m.state.gems = 100000;
    m.state.xp = 1850;
    m.state.gold = m.state.elixir = m.state.dark = 0;
    m.state.ores = { shiny: 0, glowy: 0, starry: 0 };
    m.state.treasury = { gold: 0, elixir: 0, dark: 0 };
    hud.render();
  }, castle);
}

test('all supported achievement tiers display and claim the exact reward once, then focus the same card', async ({
  page,
}, info) => {
  await boot(page);
  const total = await page.evaluate(async () => {
    const { model: m, hud } = window.__game;
    const { ACHIEVEMENTS } = await import('/src/game/achievements.ts');
    const { NATIVE_CAMPAIGN, freshNativeCampaign } = await import('/src/game/native-campaign.ts');
    m.state.nativeCampaign = freshNativeCampaign();
    m.state.nativeCampaign.stars = NATIVE_CAMPAIGN.map(() => 3);
    m.state.achievements = {
      counts: Object.fromEntries(ACHIEVEMENTS.map((d) => [d.id, d.tiers.at(-1)!.count])),
      claimed: {},
    };
    hud.render();
    return ACHIEVEMENTS.reduce((sum, d) => sum + d.tiers.length, 0);
  });
  const awards = page.locator('.left-tools [data-action="achievements"]');
  await expect(awards.locator('.notification')).toHaveText('36');
  await awards.tap();
  await panel(page).locator('[data-action="achievement-jump:awards"]').tap();
  await expect(panel(page).locator('.achievement-heading')).toBeFocused();
  await page.screenshot({ path: info.outputPath('ready-achievements.png') });
  const checked = await page.evaluate(async () => {
    const { model: m, hud } = window.__game;
    const { ACHIEVEMENTS } = await import('/src/game/achievements.ts');
    const failures: string[] = [];
    let claimed = 0;
    for (const def of ACHIEVEMENTS)
      for (const [i, tier] of def.tiers.entries()) {
        const button = document.querySelector<HTMLButtonElement>(
          `[data-action="claim:${def.id},${i}"]`,
        );
        if (!button || button.disabled) {
          failures.push(`${def.id}/${i}: action unavailable`);
          continue;
        }
        if (
          !button
            .getAttribute('aria-label')
            ?.includes(
              `${tier.gems.toLocaleString('en-US')} gems and ${tier.xp.toLocaleString('en-US')} XP`,
            )
        )
          failures.push(`${def.id}/${i}: price label`);
        const before = { gems: m.state.gems, xp: m.state.xp };
        button.click();
        claimed++;
        const card = document.querySelector<HTMLElement>(`[data-achievement="${def.id}"]`)!;
        if (
          m.state.gems !== before.gems + tier.gems ||
          m.state.xp !== before.xp + tier.xp ||
          m.state.achievements?.claimed[def.id] !== i + 1
        )
          failures.push(`${def.id}/${i}: reward`);
        if (
          card.querySelector('h3') !== document.activeElement ||
          card.querySelectorAll('.achievement-stars .won').length !== i + 1
        )
          failures.push(`${def.id}/${i}: focus/stars`);
        // An obsolete tier action must not take the next tier even when already earned.
        hud.action(`claim:${def.id},${i}`);
        if (m.state.gems !== before.gems + tier.gems || m.state.xp !== before.xp + tier.xp)
          failures.push(`${def.id}/${i}: stale claim`);
      }
    return {
      claimed,
      failures,
      ready: m.achievementsReady,
      complete: document.querySelectorAll('[data-achievement-state="complete"]').length,
    };
  });
  expect(checked).toEqual({ claimed: total, failures: [], ready: 0, complete: 36 });
  await expect(panel(page).locator('.achievement-summary')).toContainText(
    `${total} of ${total} reward tiers claimed`,
  );
  await expect(panel(page).locator('.quest-claim')).toHaveCount(0);
  await expect(panel(page).locator('.achievement-note')).toContainText('15 more achievements');
  await page.screenshot({ path: info.outputPath('all-claimed.png') });
  await page.keyboard.press('Escape');
  await expect(awards).toBeFocused();
  await expect(awards.locator('.notification')).toHaveCount(0);
});

test('Star Bonus patches both gates, boost, room and receipt, rejecting a stale displayed payout', async ({
  page,
}, info) => {
  await boot(page, false);
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.starBonus = { stars: 4, readyAt: m.clock + 1000, boostUntil: m.clock + 60000 };
    m.state.gold = m.resourceCap('gold') - 123;
    m.state.elixir = m.resourceCap('elixir') - 456;
    m.state.ores = { ...m.oreCapacity };
    hud.show('achievements');
  });
  await panel(page).locator('[data-action="achievement-jump:bonus"]').tap();
  await expect(bonus(page).locator('.star-bonus-head')).toBeFocused();
  await expect(bonus(page).locator('[data-star-bonus-status]')).toContainText(
    '1 more star · Cooldown ends in',
  );
  await expect(collect(page)).toBeDisabled();
  const handle = await collect(page).elementHandle();
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.clock = m.starBonus.readyAt;
    m.state.lastTick = m.clock;
    hud.updateLive();
  });
  await expect(bonus(page).locator('[data-star-bonus-status]')).toHaveText(
    '4/5 stars · 1 more star',
  );
  await expect(collect(page)).toBeDisabled();
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.starBonus!.stars = 7;
    hud.updateLive();
  });
  await expect(collect(page)).toBeEnabled();
  await expect(bonus(page).locator('[data-bonus-carried]')).toHaveText(
    '2 extra stars carried forward.',
  );
  expect(await handle!.evaluate((el) => el.isConnected)).toBe(true);
  await expect(bonus(page).locator('[data-bonus-boost]')).toBeVisible();
  await expect(
    bonus(page).locator('[data-bonus-resource="gold"] [data-star-bonus-fits]'),
  ).toHaveText('123');
  // Expire the boost in the model without refreshing the displayed quote; old click must not consume stars.
  await page.evaluate(() => {
    const { model: m } = window.__game;
    m.clock = m.starBonus.boostUntil!;
    m.state.lastTick = m.clock;
    document.querySelector<HTMLButtonElement>('[data-action="star-bonus"]')!.click();
  });
  expect(await page.evaluate(() => window.__game.model.starBonus.stars)).toBe(7);
  await expect(bonus(page).locator('[data-bonus-boost]')).toBeHidden();
  await expect(
    bonus(page).locator('[data-bonus-resource="gold"] [data-star-bonus-reward]'),
  ).toHaveText('1,100,000');
  const quote = await page.evaluate(() => window.__game.model.starBonusReview);
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [568, 320],
    [844, 390],
    [1440, 960],
  ]) {
    await page.setViewportSize({ width, height });
    await bonus(page).locator('.star-bonus-head').scrollIntoViewIfNeeded();
    const caption = await bonus(page).locator('caption').boundingBox();
    expect(caption!.height).toBeLessThan(60);
    await page.screenshot({ path: info.outputPath(`bonus-${width}x${height}.png`) });
  }
  await collect(page).tap();
  await expect(bonus(page).locator('#star-bonus-receipt')).toBeFocused();
  for (const [k, amount] of Object.entries(quote.deposit.taken))
    if (quote.deposit.reward[k as keyof typeof quote.deposit.reward] > 0) {
      const row = bonus(page).locator(`[data-bonus-receipt="${k}"]`);
      await expect(row.locator('[data-bonus-received]')).toHaveText(amount.toLocaleString('en-US'));
    }
  expect(await page.evaluate(() => window.__game.model.starBonus.stars)).toBe(2);
  await expect(collect(page)).toBeDisabled();
  await expect(bonus(page).locator('[data-star-bonus-status]')).toContainText(
    '3 more stars · Cooldown ends in',
  );
  await page.screenshot({ path: info.outputPath('bonus-receipt.png') });
});

test('Treasury route, return focus and stacked collection obey actual capacity even when full', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await boot(page, true);
  await page.evaluate(async () => {
    const { model: m, hud } = window.__game;
    const { STAR_BONUS_COOLDOWN } = await import('/src/game/leagues.ts');
    m.state.starBonus = { stars: 15, readyAt: m.clock - STAR_BONUS_COOLDOWN };
    m.state.treasury = { ...m.treasuryCapacity };
    m.state.ores = { ...m.oreCapacity };
    hud.show('achievements');
  });
  const route = bonus(page).locator('[data-action="bonus-treasury"]');
  await route.tap();
  await expect(page.locator('[data-panel="treasury"]')).toBeVisible();
  await page.locator('[data-panel="treasury"] [data-action="panel-back"]').tap();
  await expect(route).toBeFocused();
  await expect(bonus(page).locator('[data-star-bonus-status]')).toContainText('Next bonus stacked');
  await expect(bonus(page).locator('[data-bonus-note]')).toContainText('even if nothing fits');
  const before = await page.evaluate(() => ({
    bank: window.__game.model.treasury,
    ore: window.__game.model.ores,
  }));
  await collect(page).tap();
  await expect(bonus(page).locator('#star-bonus-receipt')).toBeFocused();
  expect(await page.evaluate(() => window.__game.model.starBonus.stars)).toBe(10);
  await expect(collect(page)).toBeEnabled();
  await collect(page).tap();
  expect(await page.evaluate(() => window.__game.model.starBonus.stars)).toBe(5);
  await expect(collect(page)).toBeDisabled();
  expect(
    await page.evaluate(() => ({
      bank: window.__game.model.treasury,
      ore: window.__game.model.ores,
    })),
  ).toEqual(before);
  await expect(bonus(page).locator('[data-bonus-receipt="gold"] [data-bonus-received]')).toHaveText(
    '0',
  );
});
