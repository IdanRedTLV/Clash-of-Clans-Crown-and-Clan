import { test, expect } from '@playwright/test';

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1440, height: 960 },
]) {
  test(`Army previews follow the Power Potion and return to research stats at ${viewport.width}`, async ({
    page,
  }) => {
    test.setTimeout(180000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.setViewportSize(viewport);
    await page.goto('/?lazyart');
    await page.waitForFunction(() => window.__game?.scene.artSettled);
    await page.locator('[data-action="skip-tutorial"]').click();
    await page.evaluate(() => {
      const m = window.__game.model;
      m.townhall.level = 18;
      m.state.troopLevels = {
        ...m.state.troopLevels,
        yeti: 1,
        giant: 5,
        hogrider: 1,
        dragon: 1,
        trooplauncher: 1,
        flameflinger: 1,
      };
      m.state.spellLevels = { ...m.state.spellLevels, clone: 1, freeze: 1, heal: 1 };
      m.addMagicItem('power-potion');
      m.tick(m.clock);
      m.changed();
    });
    await page.locator('.train-add').click();
    // Only DOM previews are under test; real combat retains separate potion checks.
    await page.evaluate(() => window.__game.game.loop.sleep());
    const tile = (name: string) =>
      page
        .locator('.army-tile')
        .filter({ has: page.getByRole('button', { name: `About ${name}`, exact: true }) });
    await expect(tile('Yeti').locator('h3')).toHaveText('Yeti ★1');
    await expect(tile('Clone Spell').locator('h3')).toHaveText('Clone ★1');
    expect(await page.evaluate(() => window.__game.model.usePotion('power-potion'))).toBe(true);
    await expect(tile('Yeti').locator('h3')).toHaveText('Yeti ★8');
    await expect(tile('Troop Launcher').locator('.shop-count')).toContainText('7 barrels');
    await expect(tile('Flame Flinger').locator('.shop-count')).toContainText('325.8');
    await expect(tile('Yeti').locator('.shop-count')).toContainText('4650');
    await expect(tile('Super Giant').locator('h3')).toHaveText('Super Giant ★14');
    await expect(
      tile('Super Hog Rider').locator('[data-action="boost-super:superhogrider"]'),
    ).toBeDisabled();
    await expect(tile('Clone Spell').locator('h3')).toHaveText('Clone ★9');
    await expect(tile('Clone Spell').locator('.shop-count')).toHaveText('48 housing copied');
    const preparation = page.locator('.drawer-foot .army-footer-status:has([data-boost-end])');
    const preparationBefore = (await preparation.textContent())!;
    await page.evaluate(() => {
      const m = window.__game.model;
      m.tick(m.clock + 2_000);
    });
    await expect(preparation).not.toHaveText(preparationBefore);
    const row = (label: string) =>
      page
        .locator('.troop-stats > div')
        .filter({ has: page.getByText(label, { exact: true }) })
        .locator('dd');
    for (const profile of [
      {
        name: 'Yeti',
        level: 8,
        research: 'Researched level 1',
        facts: { Hitpoints: '4,650', 'Yetimite stock': '14', 'Yetimite damage per hit': '92' },
      },
      {
        name: 'Super Giant',
        level: 14,
        research: 'Researched Giant level 5',
        facts: { Hitpoints: '5,600', 'Damage per hit vs walls': '2,050' },
      },
      {
        name: 'Super Hog Rider',
        level: 15,
        research: 'Researched Hog Rider level 1',
        facts: { Hitpoints: '2,350' },
      },
      {
        name: 'Super Dragon',
        level: 13,
        research: 'Researched Dragon level 1',
        facts: {
          'Damage per second': '537',
          'Damage per flame': '192.46',
          'Flames per burst': 'Up to 10',
        },
      },
      {
        name: 'Flame Flinger',
        level: 5,
        research: 'Researched level 1',
        facts: {
          'Damage per projectile': '325.8',
          'Direct damage per second': '184',
          'Shots per burst': '3',
          'Maximum sustained burn DPS': '130',
        },
      },
      {
        name: 'Troop Launcher',
        level: 4,
        research: 'Researched level 1',
        facts: {
          'Barrel stock': '7',
          'Payload troop levels': '12',
          'Archers per barrel': '4',
          'Wall Breakers per barrel': '2',
          'Healing per barrel': '6',
        },
      },
      {
        name: 'Clone Spell',
        level: 9,
        research: 'Researched level 1',
        facts: { 'Housing copied': '48' },
      },
      {
        name: 'Freeze Spell',
        level: 8,
        research: 'Researched level 1',
        facts: { 'Freeze duration': '6s' },
      },
      {
        name: 'Healing Spell',
        level: 12,
        research: 'Researched level 1',
        facts: { 'Total troop healing': '3,075', 'Total hero healing': '1,691.25' },
      },
    ]) {
      await page.getByRole('button', { name: `About ${profile.name}`, exact: true }).click();
      await expect(page.locator('.troop-info-hero .eyebrow')).toContainText(
        `LEVEL ${profile.level}`,
      );
      await expect(page.locator('.troop-info-body .potion-level')).toContainText(profile.research);
      for (const [label, value] of Object.entries(profile.facts))
        await expect(row(label)).toHaveText(value);
      const note = page.locator('.troop-info-body .potion-level');
      await note.evaluate((el) => el.setAttribute('data-countdown-check', 'mounted'));
      const before = (await note.textContent())!;
      await page.evaluate(() => {
        const m = window.__game.model;
        m.tick(m.clock + 2_000);
      });
      await expect(note).not.toHaveText(before);
      await expect(note).toHaveAttribute('data-countdown-check', 'mounted');
      expect(
        await page
          .locator('.troop-info-body')
          .evaluate((body) =>
            [...body.querySelectorAll('.troop-stats > div')].every(
              (cell) => cell.scrollWidth <= cell.clientWidth,
            ),
          ),
      ).toBe(true);
      await page.screenshot({
        path: `output/playtest/power-potion-${profile.name.replaceAll(' ', '-').toLowerCase()}-${viewport.width}.png`,
        animations: 'disabled',
      });
      await page.getByRole('button', { name: 'Close dialog', exact: true }).click();
    }
    // Expiry changes previews without consuming research levels or another item.
    const expired = await page.evaluate(() => {
      const m = window.__game.model;
      m.tick(m.clock + 3_600_001);
      return {
        clock: m.clock,
        boostEnd: m.state.boosts?.army?.end ?? null,
        remaining: m.boostLeft('army'),
        yetiLevel: m.armyLevel('yeti'),
      };
    });
    expect(expired, 'the Power Potion expires in the model before the card refresh').toMatchObject({
      boostEnd: null,
      remaining: 0,
      yetiLevel: 1,
    });
    await expect(tile('Yeti').locator('h3')).toHaveText('Yeti ★1');
    await expect(tile('Clone Spell').locator('h3')).toHaveText('Clone ★1');
    await expect(tile('Troop Launcher').locator('.shop-count')).toContainText('5 barrels');
    await expect(tile('Flame Flinger').locator('.shop-count')).toContainText('224.87');
    await page.getByRole('button', { name: 'About Yeti', exact: true }).click();
    await expect(row('Yetimite stock')).toHaveText('8');
    await expect(page.locator('.troop-info-body .potion-level')).toHaveCount(0);
    await page.getByRole('button', { name: 'Close dialog', exact: true }).click();
    expect(
      await page.evaluate(() => {
        const m = window.__game.model;
        return [
          m.troopLevel('yeti'),
          m.troopLevel('giant'),
          m.troopLevel('hogrider'),
          m.troopLevel('dragon'),
          m.troopLevel('trooplauncher'),
          m.spellLevel('clone'),
          m.magicItemCount('power-potion'),
        ];
      }),
    ).toEqual([1, 5, 1, 1, 1, 1, 0]);
    expect(
      await page.evaluate(async () => {
        const { makeBuilding } = await import('/src/game/model.ts');
        const m = window.__game.model;
        m.state.king = { level: 5 };
        m.state.buildings.push(makeBuilding(m.state.nextId++, 'herohall', 4, 30, 2));
        // Finish ordinary Hall unlocks before measuring a timer-only update.
        m.tick(m.clock);
        m.addMagicItem('hero-potion');
        return m.usePotion('hero-potion');
      }),
    ).toBe(true);
    await page.getByRole('button', { name: 'Heroes', exact: true }).click();
    const heroNote = page.locator('.hero-body .potion-level');
    await heroNote.evaluate((el) => el.setAttribute('data-countdown-check', 'mounted'));
    const heroBefore = (await heroNote.textContent())!;
    await page.evaluate(() => {
      const m = window.__game.model;
      m.tick(m.clock + 2_000);
    });
    await expect(heroNote).not.toHaveText(heroBefore);
    await expect(heroNote).toHaveAttribute('data-countdown-check', 'mounted');
    await page.evaluate(() => {
      const m = window.__game.model;
      m.tick(m.clock + 3_600_001);
    });
    await expect(heroNote).toHaveCount(0);
    expect(await page.evaluate(() => window.__game.model.state.king.level)).toBe(5);
    expect(errors).toEqual([]);
  });
}

for (const viewport of [{ width: 390, height: 844 }, { width: 568, height: 320 }]) {
  test(`the Your Army tray reflects effective troop and spell tiers at ${viewport.width}×${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/?lazyart');
    await page.locator('[data-action="skip-tutorial"]').click();
    const home = page.locator('.bottom-center .army-tray');
    const levels = () => home.locator('.troop-level').allTextContents();
    await page.evaluate(() => {
      const m = window.__game.model;
      m.townhall.level = 8;
      m.state.buildings.find((b) => b.kind === 'barracks').level = 8;
      m.state.army.goblin = 1;
      m.state.army.healer = 1;
      m.state.spells.lightning = 1;
      m.state.army.swordsman = m.state.army.archer = 0;
      m.addMagicItem('power-potion');
      m.changed();
    });
    await expect.poll(levels).toEqual(['★ 1', '★ 1', '★ 1']);
    expect(await page.evaluate(() => window.__game.model.usePotion('power-potion'))).toBe(true);
    await expect.poll(levels).toEqual(['★ 5', '★ 3', '★ 5']);
    await expect(home.getByRole('button', { name: 'Goblin, 1 available' }))
      .toHaveAccessibleDescription('Level 5 with Power Potion');
    await page.locator('.attack-btn').click();
    await page.locator('[data-action="attack:0"]').click();
    const battle = page.locator('.deploy-tray .army-tray');
    await expect(battle.locator('[data-action="troop:goblin"] .troop-level')).toHaveText('★ 5');
    await expect(battle.locator('[data-action="troop:healer"] .troop-level')).toHaveText('★ 3');
    await expect(battle.locator('[data-action="spell:lightning"] .troop-level')).toHaveText('★ 5');
    await page.evaluate(() => {
      const m = window.__game.model;
      m.tick(m.clock + 3_601_000);
    });
    await expect(battle.locator('[data-action="troop:goblin"] .troop-level')).toHaveText('★ 5');
    await expect(battle.locator('[data-action="spell:lightning"] .troop-level')).toHaveText('★ 5');
    await page.locator('[data-action="home"]').click();
    await expect.poll(levels).toEqual(['★ 1', '★ 1', '★ 1']);
  });
}
