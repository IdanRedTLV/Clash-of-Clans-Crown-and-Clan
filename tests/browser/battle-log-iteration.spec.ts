import { expect, test, type Page } from '@playwright/test';
test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  reducedMotion: 'reduce',
});
const action = (page: Page, name: string) => page.locator(`[data-action="${name}"]`);
const log = (page: Page) => page.locator('[data-panel="battle-log"]');
const record = (page: Page, id: number) => page.locator(`[data-raid-id="${id}"]`);

async function boot(page: Page) {
  await page.clock.setFixedTime(Date.now());
  await page.goto('/?lazyart');
  await page.waitForFunction(() => window.__game?.scene.artSettled);
  await expect(page.locator('#loading')).toBeHidden();
  if (await action(page, 'skip-tutorial').count()) await action(page, 'skip-tutorial').tap();
  await page.evaluate(async () => {
    const { model: m, hud, scene, game } = window.__game,
      { freshNativeCampaign } = await import('/src/game/native-campaign.ts'),
      { emptyArmy, emptySpells } = await import('/src/game/army.ts');
    scene.paused = true;
    game.loop.sleep();
    m.townhall!.level = 18;
    m.state.nativeCampaign = freshNativeCampaign();
    m.state.nativeCampaign.stars.fill(1);
    m.state.army = { ...emptyArmy(), swordsman: 20, archer: 10, battleblimp: 1 };
    m.state.spells = { ...emptySpells(), lightning: 2 };
    m.state.gold = m.resourceCap('gold');
    m.state.elixir = 0;
    m.state.dark = 0;
    m.state.king = undefined;
    m.state.heroes = {};
    m.state.heroLineup = [];
    m.changed();
    hud.render();
  });
}

test('all 154 mounted history rows report actual mode, score, loot loss, duration and current retry gate', async ({
  page,
}) => {
  test.setTimeout(90000);
  await boot(page);
  await action(page, 'battle-log').tap();
  const errors = await page.evaluate(async () => {
    const { model: m, hud } = window.__game,
      { NATIVE_CAMPAIGN } = await import('/src/game/native-campaign.ts'),
      { battleLogView } = await import('/src/ui/battle-log-view.ts'),
      { isTrap } = await import('/src/game/data.ts');
    const base = structuredClone(m.state),
      records = [],
      errors: string[] = [];
    for (let i = 0; i < NATIVE_CAMPAIGN.length; i++) {
      m.battle = null;
      m.practiceGuide = null;
      m.state = structuredClone(base);
      m.startCampaign(i, false);
      const b = m.battle!;
      b.started = true;
      b.elapsed = 245.25;
      m.discardRecording();
      for (const building of b.buildings)
        if (building.kind !== 'wall' && !isTrap(building.kind))
          building.hp = building.kind === 'townhall' ? 0 : Math.ceil(building.maxHp / 2);
      m.refreshBattleScore();
      m.finishBattle();
      records.push({ ...structuredClone(m.state.raidLog![0]), id: 10000 + i });
      m.returnHome();
    }
    m.state = structuredClone(base);
    m.state.nextId = 30000;
    for (let at = 0; at < records.length; at += 20) {
      m.state.raidLog = records.slice(at, at + 20);
      hud.render();
      const view = battleLogView(m);
      for (const row of view.rows) {
        const el = document.querySelector<HTMLElement>(`[data-raid-id="${row.record.id}"]`)!;
        if (
          !el ||
          el.dataset.logMode !== row.mode ||
          el.querySelector('h3')?.textContent !== row.name ||
          el.querySelector('.raid-score [role="img"]')?.getAttribute('aria-label') !==
            `${row.record.result.stars} of 3 stars` ||
          !el.querySelector('.raid-duration')?.textContent?.includes('4:05')
        )
          errors.push(`${row.record.id}: heading`);
        for (const l of row.loot) {
          const got = el.querySelector(`[data-log-loot="${l.kind}"] [data-log-received]`);
          if (
            !got ||
            Number(got.textContent?.replace(/,/g, '')) !== Math.floor(l.received) ||
            !!el.querySelector(`[data-log-lost="${l.kind}"]`) !== l.lost > 0
          )
            errors.push(`${row.record.id}: ${l.kind}`);
        }
        const retry = el.querySelector<HTMLButtonElement>(`#log-retry-${row.record.id}`);
        if (
          !retry ||
          retry.dataset.action !== row.retry?.action ||
          retry.disabled === row.retry?.enabled ||
          retry.textContent?.trim() !== row.retry?.label
        )
          errors.push(`${row.record.id}: retry`);
        if (
          el.querySelector('[data-action^="replay:"]') ||
          !el.querySelector('.replay-unavailable')
        )
          errors.push(`${row.record.id}: replay`);
      }
    }
    return errors;
  });
  expect(errors).toEqual([]);
});

test('an empty log can prepare an army, return to the same action, and start local practice', async ({
  page,
}) => {
  await boot(page);
  await page.evaluate(async () => {
    const { model: m, hud } = window.__game,
      { emptyArmy, emptySpells } = await import('/src/game/army.ts');
    m.state.army = emptyArmy();
    m.state.spells = emptySpells();
    m.state.raidLog = [];
    m.changed();
    hud.render();
  });
  await action(page, 'battle-log').tap();
  await expect(log(page).locator('#battle-log-heading')).toHaveText('0/20 attacks');
  await log(page).locator('#log-empty-action').tap();
  await expect(action(page, 'train:swordsman')).toBeVisible();
  await action(page, 'train:swordsman').tap();
  await action(page, 'close-drawer').tap();
  await expect(log(page).locator('#log-empty-action')).toHaveText('Practice your defense');
  await expect(log(page).locator('#log-empty-action')).toBeFocused();
  await log(page).locator('#log-empty-action').tap();
  await expect(log(page)).toHaveCount(0);
  expect(await page.evaluate(() => window.__game.model.battle?.practice)).toBe(true);
});

test('a held historical retry cannot start a newly locked or removed record, and its current gate is explained', async ({
  page,
}) => {
  await boot(page);
  const id = await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.startCampaign(2, false);
    m.battle!.started = true;
    m.finishBattle();
    m.returnHome();
    hud.render();
    return m.state.raidLog![0].id;
  });
  await action(page, 'battle-log').tap();
  const retry = record(page, id).locator(`#log-retry-${id}`);
  await expect(retry).toHaveText('Attack village');
  await retry.scrollIntoViewIfNeeded();
  const box = (await retry.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.nativeCampaign!.stars.fill(0);
    hud.render();
  });
  await page.mouse.up();
  expect(await page.evaluate(() => window.__game.model.battle)).toBeNull();
  await expect(retry).toBeDisabled();
  await expect(record(page, id).locator('[data-log-retry-note]')).toContainText('Earn a star');
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.nativeCampaign!.stars.fill(1);
    hud.render();
  });
  const watch = record(page, id).getByRole('button', { name: 'Watch replay' });
  await watch.scrollIntoViewIfNeeded();
  const second = (await watch.boundingBox())!;
  await page.mouse.move(second.x + second.width / 2, second.y + second.height / 2);
  await page.mouse.down();
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.raidLog = [];
    hud.render();
  });
  await page.mouse.up();
  await expect(log(page).locator('.empty-log')).toBeVisible();
  expect(await page.evaluate(() => window.__game.model.replay)).toBeNull();
});

test('archived siege cargo opens a current review, Back restores the exact scrolled record, and practice keeps the home army', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await boot(page);
  const fixture = await page.evaluate(async () => {
    const { model: m, hud } = window.__game,
      { makeBuilding } = await import('/src/game/model.ts');
    m.state.buildings.push(makeBuilding(m.state.nextId++, 'clancastle', 36, 32, 9));
    m.startBattle(0, true, 'valley-v1', undefined, [{ kind: 'archer', count: 2, level: 1 }]);
    m.activeTroop = 'battleblimp';
    if (!m.deploy(2, 2)) throw Error('could not deploy the cargo siege');
    m.discardRecording();
    m.finishBattle();
    m.returnHome();
    const id = m.state.raidLog![0].id;
    for (let i = 0; i < 6; i++) {
      m.startBattle(0, true);
      m.finishBattle();
      m.returnHome();
    }
    const { TROOP_KEYS } = await import('/src/game/data.ts');
    m.state.troopLevels = Object.fromEntries(TROOP_KEYS.map((k) => [k, k === 'archer' ? 2 : 1]));
    hud.render();
    return { id, army: structuredClone(m.state.army), level: m.troopLevel('archer') };
  });
  await action(page, 'battle-log').tap();
  const row = record(page, fixture.id),
    retry = row.locator(`#log-retry-${fixture.id}`);
  await expect(row).toHaveAttribute('data-log-mode', 'cargo');
  await expect(row.locator('[data-log-cargo-kind="archer"]')).toContainText('2 × Archer · Level 1');
  await expect(row.getByRole('button', { name: 'Watch replay' })).toHaveCount(0);
  await retry.scrollIntoViewIfNeeded();
  await retry.tap();
  const cargo = page.locator('[data-panel="practice-cargo"]');
  await expect(cargo.locator('.practice-cargo-capacity')).toContainText('2 /');
  await expect(cargo.getByRole('button', { name: 'Start practice' })).toBeEnabled();
  await cargo.getByRole('button', { name: 'Back' }).tap();
  await expect(retry).toBeFocused();
  await expect(retry).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: info.outputPath('archived-cargo-log.png') });
  const castle = await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    const index = m.state.buildings.findIndex((b) => b.kind === 'clancastle');
    const [building] = m.state.buildings.splice(index, 1);
    hud.render();
    return { index, building };
  });
  await retry.tap();
  await expect(cargo.locator('[data-cargo-status]')).toContainText(
    'A completed Clan Castle is required.',
  );
  await expect(cargo.getByRole('button', { name: 'Start practice' })).toBeDisabled();
  await cargo.getByRole('button', { name: 'Back' }).tap();
  await expect(retry).toBeFocused();
  await page.evaluate(({ index, building }) => {
    const { model: m, hud } = window.__game;
    m.state.buildings.splice(index, 0, building);
    hud.render();
  }, castle);
  await retry.tap();
  await cargo.getByRole('button', { name: 'Start practice' }).tap();
  const actual = await page.evaluate(() => {
    const { model: m } = window.__game;
    return { cargo: m.battle!.siegeCargo!.troops, army: m.state.army };
  });
  expect(actual.cargo).toEqual([{ kind: 'archer', count: 2, level: fixture.level }]);
  expect(actual.army).toEqual(fixture.army);
});

test('an empty-army Practice record returns to its exact retry after preparing, then starts a fresh practice', async ({
  page,
}) => {
  await boot(page);
  const id = await page.evaluate(async () => {
    const { model: m, hud } = window.__game,
      { emptyArmy, emptySpells } = await import('/src/game/army.ts');
    m.startBattle(0, true);
    m.battle!.started = true;
    m.finishBattle();
    m.returnHome();
    m.state.army = emptyArmy();
    m.state.spells = emptySpells();
    hud.render();
    return m.state.raidLog![0].id;
  });
  await action(page, 'battle-log').tap();
  const retry = record(page, id).locator(`#log-retry-${id}`);
  await expect(retry).toHaveText('Prepare army');
  await retry.tap();
  await action(page, 'train:swordsman').tap();
  await action(page, 'close-drawer').tap();
  await expect(retry).toHaveText('Practice again');
  await expect(retry).toBeFocused();
  await retry.tap();
  expect(await page.evaluate(() => window.__game.model.battle?.practice)).toBe(true);
});
