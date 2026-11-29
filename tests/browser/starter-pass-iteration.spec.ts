import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });
const panel = (page: Page) => page.locator('[data-panel="starter"]');
const tile = (page: Page, index: number) => panel(page).locator(`[data-tier="${index}"]`);
async function boot(page: Page, th = 6, complete = true) {
  await page.goto('/?lazyart');
  await page.waitForFunction(() => window.__game?.scene.artSettled);
  await page.locator('#loading').waitFor({ state: 'detached' });
  if (await page.locator('[data-action="skip-tutorial"]').count())
    await page.locator('[data-action="skip-tutorial"]').tap();
  await page.evaluate(
    async ({ th, complete }) => {
      const { model: m, hud, scene, game } = window.__game;
      scene.paused = true;
      game.loop.sleep();
      const { makeBuilding } = await import('/src/game/model.ts');
      const { STARTER_CHALLENGES, challengeBuilding, challengeUnavailable } =
        await import('/src/game/starter-challenges.ts');
      const { ACHIEVEMENTS } = await import('/src/game/achievements.ts');
      const { NATIVE_CAMPAIGN, freshNativeCampaign } = await import('/src/game/native-campaign.ts');
      m.state.buildings = [makeBuilding(1, 'townhall', 20, 20, th)];
      m.state.nextId = 100;
      m.state.obstacles = [];
      m.state.decorations = [];
      m.state.king = undefined;
      m.state.heroes = {};
      m.state.heroLineup = [];
      m.state.gold = m.state.elixir = m.state.dark = 0;
      m.state.gems = 500;
      m.state.magicItems = {};
      m.state.starter = { counts: {}, claimed: [] };
      m.state.achievements = { counts: {}, claimed: {} };
      m.state.nativeCampaign = freshNativeCampaign();
      for (const kind of ['goldstorage', 'elixirstorage'] as const)
        for (let i = 0; i < m.maxCount(kind); i++)
          m.state.buildings.push(
            makeBuilding(m.state.nextId++, kind, 4 + i * 4, 28, m.maxLevel(kind)),
          );
      if (complete) {
        for (const c of STARTER_CHALLENGES.filter(
          (c) => c.townhall <= th && !challengeUnavailable(c),
        )) {
          m.state.starter.counts[c.id] = c.quantity;
          if (c.type === 'UpgradeBuilding' || c.type === 'RepairBuilding') {
            const k = challengeBuilding(c)!;
            for (
              let i = m.state.buildings.filter(
                (b) => b.kind === k && b.level >= (c.quantity2 ?? 1),
              ).length;
              i < c.quantity;
              i++
            )
              m.state.buildings.push(
                makeBuilding(m.state.nextId++, k, 2 + i * 2, 10, c.quantity2 ?? 1),
              );
          }
        }
        m.state.achievements.claimed = Object.fromEntries(
          ACHIEVEMENTS.map((d) => [d.id, d.tiers.length]),
        );
        m.state.nativeCampaign.stars = NATIVE_CAMPAIGN.map(() => 3);
      }
      hud.render();
    },
    { th, complete },
  );
}
async function open(page: Page) {
  await page.locator('.left-tools [data-action="achievements"]').tap();
  await page.locator('.starter-card [data-action="starter"]').tap();
  await expect(panel(page)).toBeVisible();
}

test('all 26 reward track destinations and claims work with exact payout, receipt and focus', async ({
  page,
}, info) => {
  await boot(page);
  await open(page);
  await expect(panel(page).locator('[data-starter-points]')).toHaveText('5,125');
  await expect(panel(page).locator('[data-starter-reward-summary]')).toContainText('26 ready');
  await panel(page).locator('[data-action="starter-next-ready"]').tap();
  await expect(tile(page, 0).locator('[data-starter-tier-heading]')).toBeFocused();
  await panel(page).locator('#starter-reward-jump').selectOption('25');
  await expect(tile(page, 25).locator('[data-starter-tier-heading]')).toBeFocused();
  await page.screenshot({ path: info.outputPath('last-reward-tile.png') });
  const result = await page.evaluate(async () => {
    const { model: m, hud } = window.__game;
    const { STARTER_TIERS } = await import('/src/game/starter-challenges.ts');
    const { MAGIC_ITEMS, MAGIC_ITEM_KINDS } = await import('/src/game/magic-items.ts');
    const failures: string[] = [];
    let claimed = 0;
    for (const [i, tier] of STARTER_TIERS.entries()) {
      if (tier.reward.kind === 'gold' || tier.reward.kind === 'elixir')
        m.state[tier.reward.kind] = 0;
      if (tier.reward.kind === 'item') {
        const k = MAGIC_ITEM_KINDS.find((k) => MAGIC_ITEMS[k].name === tier.reward.item)!;
        m.state.magicItems![k] = Math.max(0, MAGIC_ITEMS[k].max - 1);
      }
      hud.updateLive();
      const select = document.querySelector<HTMLSelectElement>('#starter-reward-jump')!;
      select.value = String(i);
      select.dispatchEvent(new Event('change', { bubbles: true }));
      const card = document.querySelector<HTMLElement>(`[data-tier="${i}"]`)!;
      const heading = card.querySelector('[data-starter-tier-heading]');
      const claim = card.querySelector<HTMLButtonElement>('[data-starter-claim]')!;
      if (document.activeElement !== heading) failures.push(`${i}: jump focus`);
      const box = claim.getBoundingClientRect(),
        track = card.closest('.starter-track')!.getBoundingClientRect();
      if (box.left < track.left - 1 || box.right > track.right + 1)
        failures.push(`${i}: horizontal reach`);
      if (claim.disabled || claim.hidden) {
        failures.push(`${i}: ready claim unavailable`);
        continue;
      }
      const q = m.starterRewardGrant(i)!,
        before = { gold: m.state.gold, elixir: m.state.elixir, gems: m.state.gems };
      claim.click();
      claimed++;
      const next = document.querySelector<HTMLElement>(`[data-tier="${i}"]`)!;
      if (
        next.dataset.starterTierState !== 'claimed' ||
        document.activeElement !== next.querySelector('[data-starter-tier-heading]') ||
        !next.querySelector('.starter-tier-receipt')
      )
        failures.push(`${i}: claim receipt/focus`);
      if (
        m.state.gems !== before.gems + q.gems ||
        m.state.gold !== before.gold + (q.reward.kind === 'gold' ? q.kept : 0) ||
        m.state.elixir !== before.elixir + (q.reward.kind === 'elixir' ? q.kept : 0)
      )
        failures.push(`${i}: payout`);
      hud.action(`starter-claim:${i}`);
      if (m.state.gems !== before.gems + q.gems) failures.push(`${i}: duplicate dispatch`);
    }
    return { failures, claimed, model: m.state.starter?.claimed.length, ready: m.starterClaimable };
  });
  expect(result).toEqual({ failures: [], claimed: 26, model: 26, ready: 0 });
  await expect(panel(page).locator('[data-starter-reward-summary]')).toContainText(
    '26 / 26 rewards claimed',
  );
  await expect(panel(page).locator('[data-starter-claim]:visible')).toHaveCount(0);
  await expect(panel(page).locator('[data-action="starter-next-ready"]')).toBeDisabled();
  await panel(page).locator('[data-action="panel-back"]').tap();
  await expect(page.locator('.starter-card [data-action="starter"]')).toBeFocused();
});

test('live storage and item conversion recheck mounted controls and reject stale claims', async ({
  page,
}, info) => {
  await boot(page);
  await page.evaluate(() => {
    const m = window.__game.model;
    m.state.elixir = m.resourceCap('elixir') - 1999;
  });
  await open(page);
  const first = tile(page, 0),
    control = first.locator('[data-starter-claim]');
  await expect(first).toHaveAttribute('data-starter-tier-state', 'storage');
  await expect(first.locator('[data-starter-tier-status]')).toContainText('Need 1 more room');
  await expect(control).toBeDisabled();
  const mounted = await control.elementHandle();
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.elixir = m.resourceCap('elixir') - 2000;
    hud.updateLive();
  });
  await expect(control).toBeEnabled();
  expect(await mounted!.evaluate((el) => el.isConnected)).toBe(true);
  await page.evaluate(() => {
    const m = window.__game.model;
    m.state.elixir++;
    document.querySelector<HTMLButtonElement>('[data-action="starter-claim:0"]')!.click();
  });
  await expect(first).toHaveAttribute('data-starter-tier-state', 'storage');
  expect(await page.evaluate(() => window.__game.model.state.starter?.claimed)).toEqual([]);
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.elixir--;
    hud.updateLive();
  });
  await control.tap();
  await expect(first.locator('.starter-tier-receipt')).toContainText('2,000 Elixir received');
  const item = 17;
  await page.evaluate(async () => {
    const { model: m, hud } = window.__game;
    const { MAGIC_ITEMS } = await import('/src/game/magic-items.ts');
    m.state.magicItems!['resource-potion'] = MAGIC_ITEMS['resource-potion'].max - 1;
    hud.updateLive();
  });
  await panel(page).locator('#starter-reward-jump').selectOption(String(item));
  await expect(tile(page, item).locator('[data-starter-tier-note]')).toContainText(
    '1 kept, 1 converted',
  );
  await page.evaluate(async () => {
    const { model: m } = window.__game;
    const { MAGIC_ITEMS } = await import('/src/game/magic-items.ts');
    m.state.magicItems!['resource-potion'] = MAGIC_ITEMS['resource-potion'].max;
    document.querySelector<HTMLButtonElement>('[data-action="starter-claim:17"]')!.click();
  });
  await expect(tile(page, item)).toHaveAttribute('data-starter-tier-state', 'ready');
  await expect(tile(page, item).locator('[data-starter-tier-note]')).toContainText(
    '0 kept, 2 converted',
  );
  const before = await page.evaluate(() => ({
    gems: window.__game.model.state.gems,
    grant: window.__game.model.starterRewardGrant(17)!,
  }));
  await tile(page, item).locator('[data-starter-claim]').tap();
  await expect(tile(page, item).locator('.starter-tier-receipt')).toContainText('2 sold');
  expect(await page.evaluate(() => window.__game.model.state.gems)).toBe(
    before.gems + before.grant.gems,
  );
  await page.screenshot({ path: info.outputPath('item-sale-receipt.png') });
});

test('every revealed Town Hall group, challenge and navigation control remains reachable', async ({
  page,
}, info) => {
  await boot(page, 2, false);
  await open(page);
  for (let th = 2; th <= 6; th++) {
    const expected = await page.evaluate(async (th) => {
      const { model: m, hud } = window.__game;
      const { STARTER_CHALLENGES } = await import('/src/game/starter-challenges.ts');
      m.townhall!.level = th;
      hud.render();
      return STARTER_CHALLENGES.filter((c) => c.townhall <= th).map((c) => c.id);
    }, th);
    const rows = await panel(page)
      .locator('[data-challenge]')
      .evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.challenge).sort());
    expect(rows).toEqual(expected.sort());
    await panel(page).locator('#starter-group-jump').selectOption(String(th));
    await expect(panel(page).locator(`[data-starter-group="${th}"]`)).toBeFocused();
  }
  await expect(panel(page).locator('[data-starter-challenge-state="unavailable"]')).toHaveCount(5);
  await expect(panel(page).locator('[data-challenge="TH5_Win_GoldTarget"]')).toContainText(
    'Needs multiplayer raid loot',
  );
  const c = panel(page).locator('[data-challenge="TH2_Battle_LootGold"]');
  await expect(c.locator('[data-starter-challenge-progress]')).toContainText('0 / 4,000');
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.starter!.counts.TH2_Battle_LootGold = 4000;
    hud.updateLive();
  });
  await expect(c).toHaveAttribute('data-starter-challenge-state', 'done');
  await expect(c).toContainText('Campaign loot counts');
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [568, 320],
    [844, 390],
    [1440, 960],
  ]) {
    await page.setViewportSize({ width, height });
    await panel(page).locator('#starter-reward-jump').selectOption('25');
    const box = await tile(page, 25).locator('[data-starter-claim]').boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);
    await page.screenshot({ path: info.outputPath(`starter-${width}x${height}.png`) });
  }
});

test('Town Hall 7 completion grants remaining rewards and leaves a truthful final receipt and return path', async ({
  page,
}, info) => {
  await boot(page);
  await open(page);
  await tile(page, 0).locator('[data-starter-claim]').tap();
  const receipt = await page.evaluate(async () => {
    const { model: m, hud } = window.__game;
    const { MAGIC_ITEMS } = await import('/src/game/magic-items.ts');
    m.state.gold = m.resourceCap('gold') - 0.5;
    m.state.elixir = m.resourceCap('elixir') + 10000;
    m.state.magicItems!['resource-potion'] = MAGIC_ITEMS['resource-potion'].max;
    const th = m.townhall!;
    th.upgradeStart = m.clock;
    th.upgradeEnd = m.clock + 1000;
    m.tick(th.upgradeEnd);
    hud.render();
    return m.starterFinalGrants!;
  });
  await expect(panel(page).locator('.starter-body')).toHaveAttribute('data-starter-state', 'ended');
  await expect(panel(page).locator('#starter-final-heading')).toBeFocused();
  await expect(panel(page).locator('#starter-final-heading')).toContainText('25 remaining tiers');
  await expect(panel(page).locator('[data-starter-reward-summary]')).toContainText(
    '26 / 26 rewards claimed',
  );
  await expect(panel(page).locator('[data-starter-claim]:visible')).toHaveCount(0);
  for (const kind of ['gold', 'elixir'] as const)
    await expect(panel(page).locator(`[data-final-kept="${kind}"]`)).toHaveText(
      receipt
        .filter((g) => g.reward.kind === kind)
        .reduce((sum, g) => sum + g.kept, 0)
        .toLocaleString('en-US'),
    );
  await expect(panel(page).locator('[data-final-item="17"]')).toContainText('2 sold');
  await page.screenshot({ path: info.outputPath('final-grant.png') });
  await panel(page).locator('[data-action="panel-back"]').tap();
  await expect(page.locator('.starter-card')).toHaveCount(0);
  await expect(page.locator('[data-action="achievement-jump:awards"]')).toBeFocused();
});
