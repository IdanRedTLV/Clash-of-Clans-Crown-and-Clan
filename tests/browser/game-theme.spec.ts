import { expect, test } from '@playwright/test';
import { useDevelopedVillage } from './developed-village';

const destinations = {
  'magic-items': 'Village · Inventory',
  trader: 'Village · Market',
  'trader-equipment': 'Village · Market',
  builders: 'Village · Builders',
  treasury: 'Village · Resources',
  starter: 'Progress · Rewards',
  blacksmith: 'Army · Equipment',
  heroes: 'Army · Heroes',
  journey: 'Progress · Heroes',
  crafting: 'Village · Defenses',
  helpers: 'Village · Builders',
  pets: 'Army · Companions',
  progression: 'Progress · Town Hall',
  research: 'Army · Research',
  campaign: 'Attack · Campaign',
  'campaign-scout': 'Attack · Scout',
  'practice-cargo': 'Attack · Practice',
  settings: 'Options',
  buildings: 'Village · Buildings',
  achievements: 'Progress · Achievements',
  help: 'Village · Guide',
  info: 'Village · Buildings',
  layouts: 'Village · Layout editor',
  'troop-info': 'Army · Troops',
  'spell-info': 'Army · Spells',
  'army-presets': 'Army · Quick armies',
  cookbook: 'Army · Quick armies',
  'battle-log': 'Attack · Battle log',
  'merge-details': 'Village · Defenses',
} as const;

for (const [width, height] of [
  [1200, 800],
  [390, 844],
  [320, 568],
  [568, 320],
  [844, 390],
]) {
  test(`game destinations share a navigable window frame at ${width}×${height}`, async ({
    page,
  }, info) => {
    test.setTimeout(180000);
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/?lazyart');
    await page.waitForFunction(() => window.__game?.scene.artSettled);
    await page.locator('[data-action="skip-tutorial"]').click();
    await useDevelopedVillage(page);
    await page.evaluate(async () => {
      const { makeBuilding } = await import('/src/game/model.ts');
      const { model: m, hud } = window.__game;
      m.townhall!.level = 18;
      m.state.king = { level: 20 };
      const station = makeBuilding(m.state.nextId++, 'craftingstation', 24, 14);
      m.state.buildings.push(
        makeBuilding(m.state.nextId++, 'herohall', 4, 4, 6),
        makeBuilding(m.state.nextId++, 'blacksmith', 8, 4, 4),
        makeBuilding(m.state.nextId++, 'pethouse', 28, 28, 6),
        makeBuilding(m.state.nextId++, 'clancastle', 32, 20, 9),
        makeBuilding(m.state.nextId++, 'helperhut', 24, 4),
        makeBuilding(m.state.nextId++, 'workshop', 34, 30, 4),
        station,
      );
      m.state.army.wallwrecker = 1;
      // Direct open is the existing QA hook; set the same station context
      // that the building's Crafting button would supply.
      hud.craftingStation = station.id;
      m.changed();
    });

    await page.locator('.shop-btn').click();
    const drawer = page.locator('[data-drawer="shop"]');
    await expect(drawer).toBeVisible();
    const header = await drawer
      .locator('.drawer-head')
      .evaluate((el) => getComputedStyle(el).backgroundImage);
    expect(header).toContain('linear-gradient');
    await expect(drawer.locator('.tab[aria-selected="true"]')).toHaveText('All');
    await drawer.locator('[data-action="tab:Resources"]').click();
    await expect(drawer.locator('.tab[aria-selected="true"]')).toHaveText('Resources');
    await drawer.locator('[data-action="close-drawer"]').click();

    await page.locator('.train-add').scrollIntoViewIfNeeded();
    await page.locator('.train-add').click();
    const army = page.locator('[data-drawer="army"]');
    await expect(army.locator('.drawer-head')).toHaveCSS('background-image', header);
    const armyShortcuts = army.locator('.army-action-compact');
    await expect(armyShortcuts).toHaveCount(7);
    if (width <= 700) {
      // Iteration 04 retains captions on narrow landscape and smaller phones,
      // not just tall portrait phones. Check every label, not just the first.
      for (const shortcut of await armyShortcuts.all()) await expect(shortcut).toBeVisible();
      await expect(army.getByRole('button', { name: 'Quick armies', exact: true })).toBeVisible();
    } else {
      await expect(armyShortcuts.first()).toBeHidden();
    }
    await army.locator('[data-action="close-drawer"]').click();

    for (const [panel, section] of Object.entries(destinations)) {
      // Most facilities are unlocked in the fixture. The generic direct-open hook
      // exercises the common dialog shell without depending on dozens of gameplay actions.
      await page.evaluate((panel) => {
        const { model, hud } = window.__game;
        if (panel === 'info') model.selected = model.townhall!.id;
        hud.show(panel);
      }, panel);
      const modal = page.locator(`[data-panel="${panel}"]`);
      await expect(modal, panel).toBeVisible();
      await expect(modal.locator('.modal-header')).toHaveCSS('background-image', header);
      await expect(modal.locator('.window-location')).toHaveText(section);
      await expect(modal.locator('#modal-title')).not.toBeEmpty();
      const close = modal.getByRole('button', { name: 'Close dialog' });
      await expect(close, panel).toBeInViewport({ ratio: 1 });
      const layout = await modal.evaluate((element) => {
        const box = element.getBoundingClientRect();
        const bodyElement = element.querySelector('.modal-body');
        const body = bodyElement?.getBoundingClientRect();
        const footer = element.querySelector('.modal-footer');
        const close = element.querySelector('.close-btn')!.getBoundingClientRect();
        const hit = document.elementFromPoint(
          close.x + close.width / 2,
          close.y + close.height / 2,
        );
        return {
          onScreen:
            box.left >= -1 &&
            box.right <= innerWidth + 1 &&
            box.top >= -1 &&
            box.bottom <= innerHeight + 1,
          bodyVisible: !body || body.height > 0,
          bodyOverflow: Math.max(
            0,
            (bodyElement?.scrollWidth ?? 0) - (bodyElement?.clientWidth ?? 0),
          ),
          footerOverflow: Math.max(0, (footer?.scrollWidth ?? 0) - (footer?.clientWidth ?? 0)),
          closeUsable: !!hit?.closest('.close-btn'),
        };
      });
      expect(layout, `${panel} at ${width}×${height}`).toEqual({
        onScreen: true,
        bodyVisible: true,
        bodyOverflow: 0,
        footerOverflow: 0,
        closeUsable: true,
      });
      if (panel === 'research') {
        expect(
          await modal
            .locator('.research-body')
            .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
          'Research cards must be fully visible across the grid',
        ).toBe(true);
      }
      if (panel === 'campaign' && width === 390) {
        const [filter, section] = await Promise.all([
          page.locator('#campaign-filter').boundingBox(),
          page.locator('#campaign-section').boundingBox(),
        ]);
        expect(filter!.y).toBeCloseTo(section!.y, 0);
        expect(filter!.x + filter!.width).toBeLessThan(section!.x);
        await page.screenshot({ path: info.outputPath('campaign.png') });
      }
      if (['blacksmith', 'research', 'settings'].includes(panel)) {
        await page.screenshot({ path: info.outputPath(`${panel}.png`) });
      }
      await close.click();
    }
    expect(errors).toEqual([]);
  });
}
