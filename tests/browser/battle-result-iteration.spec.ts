import { expect, test, type Page } from '@playwright/test';
test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  reducedMotion: 'reduce',
});
const action = (page: Page, name: string) => page.locator(`[data-action="${name}"]`);
const result = (page: Page) => page.locator('.result-modal');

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

test('all 154 mounted result receipts show exact score, loot, mode, saved record and appropriate actions', async ({
  page,
}) => {
  test.setTimeout(90000);
  await boot(page);
  const errors = await page.evaluate(async () => {
    const { model: m, hud } = window.__game,
      { NATIVE_CAMPAIGN } = await import('/src/game/native-campaign.ts'),
      { battleResultView } = await import('/src/ui/battle-result-view.ts'),
      { isTrap } = await import('/src/game/data.ts');
    const initial = structuredClone(m.state),
      errors: string[] = [];
    for (let i = 0; i < NATIVE_CAMPAIGN.length; i++) {
      m.battle = null;
      m.practiceGuide = null;
      m.state = structuredClone(initial);
      m.startCampaign(i, false);
      const b = m.battle!;
      b.started = true;
      b.elapsed = 25.2;
      m.discardRecording();
      for (const building of b.buildings)
        if (building.kind !== 'wall' && !isTrap(building.kind))
          building.hp = building.kind === 'townhall' ? 0 : Math.floor(building.maxHp / 2);
      m.refreshBattleScore();
      m.finishBattle();
      hud.render();
      const v = battleResultView(m)!,
        panel = document.querySelector<HTMLElement>('.result-modal')!;
      if (
        panel.dataset.resultMode !== v.mode ||
        Number(panel.dataset.resultRecord) !== v.recordId ||
        panel.querySelector('#result-title')?.textContent !== v.title ||
        !panel.querySelector('.result-opponent')?.textContent?.includes(v.name) ||
        panel.querySelector('.result-time')?.textContent !== 'Elapsed 0:25' ||
        panel.querySelector('.result-stars')?.getAttribute('aria-label') !==
          `${v.result.stars} of 3 stars`
      )
        errors.push(`${i}: title/score/mode`);
      for (const row of v.loot) {
        const el = panel.querySelector<HTMLElement>(`[data-result-loot="${row.kind}"] b`);
        if (
          !el ||
          Number(el.dataset.count) !== row.received ||
          Number(el.textContent?.replace(/,/g, '')) !== Math.floor(row.received)
        )
          errors.push(`${i}: ${row.kind}`);
      }
      if (
        !!panel.querySelector('.loot-overflow-note') !== v.lost ||
        panel.querySelector('[data-result-best]')?.textContent !==
          `Best stars: ${v.campaign!.bestBefore} → ${v.campaign!.bestAfter} of 3`
      )
        errors.push(`${i}: overflow/record`);
      if (
        panel.querySelector('[data-action^="replay:"]') ||
        !panel.querySelector('[data-result-replay-reason]') ||
        !!panel.querySelector('[data-action="raid-again-guided"]') !== v.guided ||
        panel.querySelector('[data-action="raid-again"]')?.textContent?.trim() !== v.repeatLabel ||
        !panel.querySelector('[data-action="home"]')
      )
        errors.push(`${i}: actions`);
    }
    return errors;
  });
  expect(errors).toEqual([]);
});

test('Watch replay belongs to the finished battle, not an unrelated history row, with no duplicate settlement', async ({
  page,
}) => {
  await boot(page);
  const fixture = await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.startCampaign(0, false);
    m.activeTroop = 'swordsman';
    if (!m.deploy(2, 2)) throw Error('could not deploy');
    for (let i = 0; i < 8; i++) m.step(0.05);
    m.finishBattle();
    hud.render();
    const record = m.state.raidLog![0],
      other = { ...structuredClone(record), id: record.id + 999 };
    if (!record.replay) throw Error('no recording');
    m.state.raidLog!.unshift(other);
    hud.render();
    hud.action(`replay:${other.id}`);
    if (m.replay) throw Error('wrong recording started');
    return {
      id: record.id,
      result: record.result,
      home: structuredClone(
        Object.fromEntries(Object.entries(m.state).filter(([k]) => k !== 'saveRevision')),
      ),
    };
  });
  await expect(result(page).getByRole('button', { name: 'Watch replay' })).toHaveAttribute(
    'data-action',
    `replay:${fixture.id}`,
  );
  await expect(result(page).locator('[data-result-usage]')).toHaveText(
    '1 troop · 0 siege machines · 0 spells',
  );
  const version = await page.evaluate((id) => {
    const { model: m, hud } = window.__game;
    const replay = m.state.raidLog!.find((r) => r.id === id)!.replay!;
    const version = replay.version;
    replay.version = 1;
    hud.render();
    return version;
  }, fixture.id);
  await expect(result(page).getByRole('button', { name: 'Watch replay' })).toHaveCount(0);
  await expect(result(page).locator('[data-result-replay-reason]')).toContainText('incompatible');
  await page.evaluate(
    ({ id, version }) => {
      const { model: m, hud } = window.__game;
      m.state.raidLog!.find((r) => r.id === id)!.replay!.version = version;
      hud.render();
    },
    { id: fixture.id, version },
  );
  await result(page).getByRole('button', { name: 'Watch replay' }).tap();
  await expect(result(page)).toHaveCount(0);
  await page.getByRole('slider', { name: 'Replay position' }).press('End');
  const replay = await page.evaluate(() => {
    const { model: m } = window.__game;
    while (m.replay!.seeking) m.step(0.05);
    return m.battle!.result;
  });
  expect(replay).toEqual(fixture.result);
  await action(page, 'replay-exit').tap();
  expect(
    await page.evaluate(() =>
      Object.fromEntries(
        Object.entries(window.__game.model.state).filter(([k]) => k !== 'saveRevision'),
      ),
    ),
  ).toEqual(fixture.home);
});

test('result changes keep exact credited values, focus, and scroll after the initial animation', async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 320, height: 480 });
  await boot(page);
  const fixture = await page.evaluate(async () => {
    const { model: m, hud } = window.__game;
    m.state.nativeCampaign!.stars.fill(0);
    m.startCampaign(1, false);
    m.discardRecording();
    const b = m.battle!;
    b.started = true;
    for (const building of b.buildings) if (building.kind !== 'wall') building.hp = 0;
    m.refreshBattleScore();
    m.finishBattle();
    hud.render();
    return { gold: b.result!.gold, elixir: b.result!.elixir };
  });
  const loot = result(page).locator('[data-result-loot="elixir"] b');
  expect(fixture.elixir).toBeGreaterThan(0);
  await expect(loot).toHaveText(fixture.elixir.toLocaleString('en-US'));
  await expect(result(page).getByRole('button', { name: 'Scout Goblin Outpost' })).toBeVisible();
  const home = result(page).getByRole('button', { name: 'Return to village' });
  await home.focus();
  const initialScroll = await result(page)
    .locator('#result-details')
    .evaluate((el) => {
      el.scrollTop = 50;
      return el.scrollTop;
    });
  expect(initialScroll).toBeGreaterThan(0);
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.nativeCampaign!.stars[2] = 1;
    hud.render();
  });
  await expect(loot).toHaveText(fixture.elixir.toLocaleString('en-US'));
  await expect(home).toBeFocused();
  expect(
    await result(page)
      .locator('#result-details')
      .evaluate((el) => el.scrollTop),
  ).toBe(initialScroll);
  await expect(result(page).getByRole('button', { name: 'Scout Goblin Outpost' })).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('settled-result.png') });
  await home.tap();
  await expect(result(page)).toHaveCount(0);
});

test('a pressed old result action cannot rematch a replacement result; current rematch routes to Army when needed', async ({
  page,
}) => {
  await boot(page);
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.startCampaign(0, false);
    m.battle!.started = true;
    m.finishBattle();
    hud.render();
  });
  const retry = result(page).getByRole('button', { name: 'Prepare & attack again' });
  const box = (await retry.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  const record = await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.returnHome();
    m.startCampaign(1, false);
    m.battle!.started = true;
    m.finishBattle();
    hud.render();
    return m.battleReceipt!.recordId;
  });
  await page.mouse.up();
  await expect(result(page)).toHaveAttribute('data-result-record', String(record));
  expect(await page.evaluate(() => window.__game.model.battle!.finished)).toBe(true);
  await retry.tap();
  // A rematch of this fixture cannot restore the oversized/siege army into the starter capacities.
  await expect(
    page.locator('.drawer[data-panel="army"], .drawer-sheet:has(.army-ready-label)'),
  ).toBeVisible();
  expect(await page.evaluate(() => window.__game.model.battle)).toBeNull();
});

test('Ladder result shows the actual post-promotion payout and overflow, a stable trophy receipt, and Return home', async ({
  page,
}, info) => {
  await boot(page);
  const receipt = await page.evaluate(async () => {
    const { model: m, hud } = window.__game,
      { makeBuilding } = await import('/src/game/model.ts'),
      { STAR_BONUS_STARS } = await import('/src/game/leagues.ts'),
      { battleResultView } = await import('/src/ui/battle-result-view.ts');
    m.state.trophies = 1399;
    m.state.starBonus = { stars: STAR_BONUS_STARS - 1, readyAt: 0 };
    m.state.buildings.push(makeBuilding(991, 'clancastle', 23, 23, 1));
    m.state.treasury = { gold: m.treasuryCapacity.gold, elixir: 0, dark: 0 };
    m.startLadder();
    m.battle!.started = true;
    m.discardRecording();
    for (const building of m.battle!.buildings) if (building.kind === 'townhall') building.hp = 0;
    m.refreshBattleScore();
    m.finishBattle();
    hud.render();
    return battleResultView(m)!;
  });
  await expect(result(page)).toHaveAttribute('data-result-mode', 'ladder');
  await expect(result(page).locator('.ladder-result')).toContainText(
    `now ${receipt.ladder!.after.toLocaleString('en-US')}`,
  );
  await expect(result(page).locator('.result-loot')).toHaveCount(0);
  await expect(result(page).locator('.result-bonus')).toContainText('Star Bonus collected');
  await expect(result(page).locator('.result-bonus')).toContainText('the Treasury');
  for (const row of receipt.bonus!.rows) {
    const el = result(page).locator(`[data-result-bonus="${row.kind}"]`);
    await expect(el.locator('[data-result-bonus-received]')).toHaveText(
      row.received.toLocaleString('en-US'),
    );
    await expect(el.locator('[data-result-bonus-lost]')).toHaveText(
      row.lost.toLocaleString('en-US'),
    );
  }
  await page.screenshot({ path: info.outputPath('ladder-payout.png') });
  const before = await page.evaluate(() =>
    structuredClone(
      Object.fromEntries(
        Object.entries(window.__game.model.state).filter(([k]) => k !== 'saveRevision'),
      ),
    ),
  );
  await result(page).getByRole('button', { name: 'Return to village' }).tap();
  await expect(result(page)).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      Object.fromEntries(
        Object.entries(window.__game.model.state).filter(([k]) => k !== 'saveRevision'),
      ),
    ),
  ).toEqual(before);
});

test('cargo Practice again preserves the local garrison and explains an unavailable recording', async ({
  page,
}) => {
  await boot(page);
  const fixture = await page.evaluate(async () => {
    const { model: m, hud } = window.__game,
      { makeBuilding } = await import('/src/game/model.ts');
    m.state.buildings.push(makeBuilding(991, 'clancastle', 23, 23, 14));
    const cargo = [{ kind: 'archer' as const, count: 2, level: 1 }];
    const army = structuredClone(m.state.army);
    m.startBattle(0, true, 'valley-v1', undefined, cargo);
    m.battle!.started = true;
    m.discardRecording();
    m.finishBattle();
    hud.render();
    return { cargo: m.battle!.siegeCargo!.troops, army };
  });
  await expect(result(page)).toHaveAttribute('data-result-mode', 'cargo');
  await expect(result(page)).toContainText('same local siege cargo');
  await expect(result(page).locator('.result-loot')).toHaveCount(0);
  await result(page).getByRole('button', { name: 'Practice again' }).tap();
  const repeated = await page.evaluate(() => {
    const { model: m } = window.__game;
    return {
      cargo: m.battle!.siegeCargo!.troops,
      army: m.state.army,
      finished: m.battle!.finished,
    };
  });
  expect(repeated).toEqual({ ...fixture, finished: false });
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.battle!.started = true;
    m.discardRecording();
    m.recordingLimitReached = true;
    m.finishBattle();
    hud.render();
  });
  await expect(result(page).locator('[data-result-replay-reason]')).toContainText(
    'exceeded the recording limit',
  );
  await expect(result(page).getByRole('button', { name: 'Watch replay' })).toHaveCount(0);
  await result(page).getByRole('button', { name: 'Return to village' }).tap();
  expect(await page.evaluate(() => window.__game.model.state.army)).toEqual(fixture.army);
});
