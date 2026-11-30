import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { useDevelopedVillage } from './developed-village';
import { uiActionContract } from '../fixtures/ui-action-contract';

const contract = uiActionContract();
const special = new Set([
  'shortfall',
  'treasure',
  'import-confirm',
  'recipe-confirm',
  'merge-confirm',
  'surrender',
]);
const ordinary = [...contract.panels].filter((panel) => !special.has(panel));

async function boot(page: Page) {
  await page.goto('/?lazyart');
  await page.waitForFunction(() => window.__game?.scene.artSettled);
  await expect(page.locator('#loading')).toBeHidden();
}

async function develop(page: Page) {
  await useDevelopedVillage(page);
  await page.evaluate(async () => {
    const { makeBuilding } = await import('/src/game/model.ts');
    const { model: m, hud, scene } = window.__game;
    m.townhall!.level = 18;
    m.state.king = { level: 20 };
    m.state.gems = 10_000;
    for (const [kind, x, y, level] of [
      ['herohall', 4, 4, 6],
      ['blacksmith', 8, 4, 4],
      ['pethouse', 28, 28, 6],
      ['clancastle', 32, 20, 9],
      ['helperhut', 24, 4, 1],
      ['workshop', 34, 30, 4],
      ['craftingstation', 24, 14, 1],
      ['darkbarracks', 34, 6, 10],
      ['darkspellfactory', 12, 30, 6],
      ['cannon', 32, 8, 21],
      ['cannon', 36, 8, 21],
    ] as const) {
      const b = makeBuilding(m.state.nextId++, kind, x, y, level);
      m.state.buildings.push(b);
      if (kind === 'craftingstation') hud.craftingStation = b.id;
    }
    m.state.army.wallwrecker = 1;
    m.addMagicItem('super-potion', 1);
    m.changed();
    scene.sync();
  });
}

async function inventory(page: Page, info: TestInfo, advancedOnly: boolean) {
  const records: { surface: string; controls: any[] }[] = [];
  const errors: string[] = [];
  const findings: string[] = [];
  const opened = new Set<string>();
  const captureAll = process.env.UI_AUDIT_CAPTURE_ALL === '1';
  const capture = async (name: string) => {
    if (captureAll) await page.screenshot({ path: info.outputPath('pages', `${name}.png`) });
  };
  page.on('pageerror', (error) => errors.push(error.message));
  const audit = async (surface: string, selector: string) => {
    const scope = page.locator(selector);
    const report = await scope.evaluate((element) => {
      const visible = (el: HTMLElement) =>
        el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
      const controls = [
        ...element.querySelectorAll<HTMLElement>(
          'button, a[href], input:not([type="hidden"]):not([type="file"]), select, [data-add], [data-drag], summary',
        ),
      ]
        .filter((el) => visible(el) && !el.closest('[inert]'))
        .map((el) => ({
          tag: el.tagName,
          action:
            el.dataset.action ??
            el.dataset.add ??
            (el.dataset.drag ? `build:${el.dataset.drag}` : null),
          label:
            el.getAttribute('aria-label') ??
            el.textContent?.trim().replace(/\s+/g, ' ').slice(0, 140),
          disabled: el.matches(':disabled'),
        }));
      const tabs = [...element.querySelectorAll('[role="tablist"]')]
        .filter((el) => visible(el as HTMLElement))
        .map((list) => {
          const children = [...list.querySelectorAll<HTMLElement>('[role="tab"]')];
          const selected = children.filter((tab) => tab.getAttribute('aria-selected') === 'true');
          return (
            children.length > 0 &&
            selected.length === 1 &&
            children.every((tab) => tab.tabIndex === (tab === selected[0] ? 0 : -1)) &&
            children.every((tab) => {
              const pane = document.getElementById(tab.getAttribute('aria-controls') ?? '');
              // Quick armies and Cookbook have separate mutually exclusive panels;
              // only the active one is mounted. Other groups share one panel.
              return (
                tab !== selected[0] ||
                (pane?.getAttribute('role') === 'tabpanel' &&
                  pane.getAttribute('aria-labelledby') === tab.id)
              );
            })
          );
        });
      const clipped = [
        ...element.querySelectorAll<HTMLElement>(
          '.merge-tile .shop-buy, .army-tile > .catalog-wrap',
        ),
      ]
        .filter((el) => visible(el) && el.scrollWidth > el.clientWidth + 3)
        .map((el) => el.dataset.action);
      const detachedPresetTitles = [...element.querySelectorAll('.preset-card')].filter((card) => {
        const title = card.querySelector('.preset-title');
        if (!title) return false;
        const header = title.getBoundingClientRect();
        const bounds = card.getBoundingClientRect();
        const next = title.nextElementSibling?.getBoundingClientRect();
        return (
          header.left < bounds.left ||
          header.right > bounds.right ||
          header.top < bounds.top ||
          header.bottom > bounds.bottom ||
          (!!next && header.bottom > next.top + 1)
        );
      }).length;
      return {
        controls,
        invalidTabGroup: tabs.some((valid) => !valid),
        clipped,
        detachedPresetTitles,
      };
    });
    const unnamed = await Promise.all(
      ['button', 'tab', 'switch', 'combobox', 'textbox', 'slider', 'link'].map(async (role) => ({
        role,
        count: await scope.getByRole(role as 'button', { name: '', exact: true }).count(),
      })),
    );
    if (unnamed.some(({ count }) => count))
      findings.push(`${surface}: unnamed ${JSON.stringify(unnamed.filter(({ count }) => count))}`);
    if (report.invalidTabGroup) findings.push(`${surface}: invalid tab group`);
    if (report.clipped.length)
      findings.push(`${surface}: clipped catalog controls ${report.clipped.join(', ')}`);
    if (report.detachedPresetTitles)
      findings.push(
        `${surface}: ${report.detachedPresetTitles} detached or overlapping army slot titles`,
      );
    for (const control of report.controls) {
      if (!control.action) continue;
      const verb = control.action.split(':')[0];
      if (!contract.handled.has(verb) && !contract.inputActions.has(verb))
        findings.push(`${surface}: no handler for ${control.action}`);
    }
    records.push({ surface, controls: report.controls });
  };
  const closePanel = () =>
    page.evaluate(() => {
      // This test inventories every window independently. Real return routes are
      // exercised by the navigation tests below, not by this fixture reset.
      const { hud, model } = window.__game;
      hud.panel = null;
      hud.panelTrail = [];
      hud.drawerBefore = null;
      model.shortfall = null;
      hud.render();
    });
  const visit = async (panel: string, profile: string) => {
    await page.evaluate((panel) => {
      const { model: m, hud } = window.__game;
      if (panel === 'info') m.selected = m.townhall!.id;
      if (panel === 'import-confirm') hud.pendingImport = structuredClone(m.state);
      if (panel === 'treasure') {
        const q = m.resourcePack('gold', 10);
        hud.treasureConfirm = { resource: 'gold', share: 10, reviewed: { amount: q.amount, gems: q.gems } };
      }
      if (panel === 'shortfall')
        m.shortfall = {
          resource: 'gold',
          cost: m.state.gold + 100,
          retry: () => {},
          recheck: () => null,
        };
      if (panel === 'merge-confirm') {
        const { inputs } = m.mergeCandidates('ricochetcannon');
        if (!inputs?.length) throw new Error('Missing merge fixture');
        hud.pendingMerge = {
          result: 'ricochetcannon',
          anchor: inputs[0].id,
          inputs: inputs.map((b) => b.id),
        };
      }
      if (panel === 'recipe-confirm' || panel === 'cookbook') {
        m.townhall!.level = 10;
        if (panel === 'recipe-confirm')
          hud.recipeConfirmation = { id: m.armyRecipes[0]?.id, scroll: 0 };
      }
      hud.show(panel);
    }, panel);
    const modal = page.locator(`[data-panel="${panel}"]`);
    await expect(modal, `${profile} ${panel}`).toBeVisible();
    await expect(modal.locator('#modal-title')).not.toBeEmpty();
    await audit(`${profile} ${panel}`, '.modal');
    opened.add(panel);
    if (profile === 'developed') await capture(panel);
    if (
      profile === 'developed' &&
      [
        'merge-details',
        'settings',
        'heroes',
        'blacksmith',
        'trader-equipment',
        'crafting',
      ].includes(panel)
    )
      await page.screenshot({ path: info.outputPath(`${panel}.png`) });
    await closePanel();
    if (profile === 'developed' && ['recipe-confirm', 'cookbook'].includes(panel))
      await page.evaluate(() => {
        window.__game.model.townhall!.level = 18;
        window.__game.hud.render();
      });
  };
  const drawers = async (profile: string) => {
    await page.locator('.shop-btn').tap();
    const tabs = await page
      .locator('.shop-tabs [data-action]')
      .evaluateAll((els) => els.map((el) => el.getAttribute('data-action')!));
    for (const tab of tabs) {
      await page.locator(`[data-action="${tab}"]`).tap();
      await audit(`${profile} ${tab}`, '.drawer-sheet');
      if (profile === 'developed') await capture(tab.replace(':', '-').toLowerCase());
    }
    await page.locator('[data-action="close-drawer"]').tap();
    await page.locator('.train-add').tap();
    await audit(`${profile} army`, '.drawer-sheet');
    if (profile === 'developed') await capture('army-drawer');
    await page.locator('[data-action="close-drawer"]').tap();
  };
  try {
    await boot(page);
    if (!advancedOnly) await audit('onboarding', '#ui');
    await page.locator('[data-action="skip-tutorial"]').tap();
    if (!advancedOnly) {
      await audit('starter village', '#ui');
      await drawers('starter');
      for (const panel of ordinary.filter((p) => p !== 'cookbook')) await visit(panel, 'starter');
    }
    await develop(page);
    await audit('developed village', '#ui');
    await capture('village');
    await drawers('developed');
    for (const panel of [...ordinary, ...special].filter((p) => p !== 'surrender'))
      await visit(panel, 'developed');
    // Show the contextual controls for every supported building kind, not only
    // the facilities present in a default village. The temporary selection is
    // a QA fixture; no player-owned save is used.
    const kinds = await page.evaluate(async () =>
      Object.keys((await import('/src/game/data.ts')).BUILDINGS),
    );
    for (const kind of kinds) {
      await page.evaluate(async (kind) => {
        const { makeBuilding } = await import('/src/game/model.ts');
        const { BUILDINGS } = await import('/src/game/data.ts');
        const { model: m, hud } = window.__game;
        const existing = m.state.buildings.find((b) => b.kind === kind);
        const b = existing ?? makeBuilding(999_999, kind, 20, 16, BUILDINGS[kind].maxLevel);
        if (!existing) m.state.buildings.push(b);
        m.selected = b.id;
        hud.render();
      }, kind);
      await expect(
        page.locator('#context .building-context, #context .wall-context'),
        kind,
      ).toHaveCount(1);
      await audit(`context ${kind}`, '#context');
      await page.evaluate(() => {
        const { model: m, hud } = window.__game;
        m.state.buildings = m.state.buildings.filter((b) => b.id !== 999_999);
        m.cancel();
        hud.render();
      });
    }
    await page.locator('[data-action="edit"]').tap();
    await expect(page.locator('#toast')).toContainText('Edit mode');
    await audit('village edit', '#ui');
    await capture('edit');
    await page.locator('[data-action="edit-done"]').tap();
    await expect(page.locator('#toast')).not.toHaveClass(/show/);
    await page.locator('.attack-btn').tap();
    await page.locator('[data-action="attack:0"]').tap();
    await page.waitForFunction(() => !window.__game.scene.battleArtPending());
    await audit('scouting', '#ui');
    await capture('battle-scouting');
    await page.evaluate(() => {
      const { model: m, scene, hud } = window.__game;
      scene.paused = true;
      m.deploy(8, 8);
      for (let i = 0; i < 40; i++) m.step(0.05);
      hud.render();
    });
    await audit('live battle', '#ui');
    await capture('live-battle');
    await page.locator('[data-action="surrender"]').tap();
    await audit('surrender', '.modal');
    await capture('surrender');
    opened.add('surrender');
    await page.locator('[data-action="end"]').tap();
    await expect(page.locator('.result-modal')).toBeVisible();
    await audit('battle results', '#modal-root');
    await capture('battle-results');
    await page.locator('[data-action="home"]').tap();
    await page.locator('[data-action="battle-log"]').tap();
    await audit('populated battle log', '.modal');
    await capture('populated-battle-log');
    const replay = page.locator('.modal [data-action^="replay:"]').first();
    await expect(replay).toBeVisible();
    await replay.tap();
    await audit('replay transport', '#ui');
    await capture('replay');
    await page.locator('[data-action="replay-exit"]').tap();
  } finally {
    await writeFile(
      info.outputPath('controls.json'),
      JSON.stringify(
        {
          viewport: page.viewportSize(),
          records,
          errors,
          findings,
          opened: [...opened],
          actionFamilies: [
            ...new Set(
              records.flatMap((r) =>
                r.controls.map((c) => c.action?.split(':')[0]).filter(Boolean),
              ),
            ),
          ],
        },
        null,
        2,
      ),
    );
  }
  expect(
    [...contract.panels].filter((p) => !opened.has(p)),
    'Every panel type must have a fixture',
  ).toEqual([]);
  expect(errors, 'Browser runtime errors').toEqual([]);
  expect(findings, 'Control audit findings').toEqual([]);
}

for (const [width, height] of [
  [390, 844],
  [568, 320],
]) {
  test(`all page and control families have named, dispatched controls at ${width}×${height}`, async ({
    page,
  }, info) => {
    test.setTimeout(240000);
    await page.setViewportSize({ width, height });
    await inventory(page, info, width === 568);
  });
}

test.use({ hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

// Actual inputs through the new late-game requirement and return paths.
test('merge Shop details show requirements, preserve category/scroll, and locate an eligible input', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await boot(page);
  await page.locator('[data-action="skip-tutorial"]').tap();
  await page.locator('.shop-btn').tap();
  await page.locator('[data-action="tab:Defenses"]').tap();
  const button = page.getByRole('button', {
    name: 'Merge details for Ricochet Cannon',
    exact: true,
  });
  await button.scrollIntoViewIfNeeded();
  const saved = await page.locator('.shop-strip').evaluate((el) => el.scrollLeft);
  await button.tap();
  const dialog = page.getByRole('dialog', { name: 'Defense merge' });
  await expect(dialog.locator('.merge-details-inputs li')).toHaveCount(2);
  await expect(dialog.locator('.merge-details-inputs')).toContainText('Level 21');
  await expect(dialog.getByRole('status')).toContainText('Requires Town Hall');
  await expect(dialog.getByRole('button', { name: 'Locate defense' })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Back to Shop' }).tap();
  await expect(page.locator('.shop-tabs [aria-selected="true"]')).toHaveText('Defenses');
  await expect(button).toBeFocused();
  expect(await page.locator('.shop-strip').evaluate((el) => el.scrollLeft)).toBeCloseTo(saved, 0);
  await page.locator('[data-action="close-drawer"]').tap();
  await develop(page);
  await page.locator('.shop-btn').tap();
  await page.locator('[data-action="tab:Defenses"]').tap();
  await button.tap();
  await expect(dialog.getByRole('status')).toHaveText('Both defenses are ready to merge.');
  await page.screenshot({ path: info.outputPath('merge-ready.png') });
  await dialog.getByRole('button', { name: 'Locate defense' }).tap();
  await expect(page.locator('.drawer-sheet')).toHaveCount(0);
  await expect(page.locator('.building-context')).toContainText('Cannon');
  await page.getByRole('button', { name: 'Merge into Ricochet Cannon' }).tap();
  await expect(page.getByRole('dialog', { name: 'Review defense merge' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel', exact: true }).tap();
  await expect(page.getByRole('button', { name: 'Merge into Ricochet Cannon' })).toBeFocused();
});

test('Shop, Quick Armies and Equipment tabs use the same keyboard selection and Epic details return to the originating hero', async ({
  page,
}) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await boot(page);
  await page.locator('[data-action="skip-tutorial"]').tap();
  await develop(page);
  await page.locator('.shop-btn').tap();
  const tabs = page.getByRole('tablist', { name: 'Building category' });
  await tabs.getByRole('tab', { name: 'All', exact: true }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(tabs.getByRole('tab', { name: 'Resources' })).toBeFocused();
  await expect(tabs.getByRole('tab', { name: 'Resources' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.keyboard.press('End');
  await expect(tabs.getByRole('tab', { name: 'Treasure' })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(tabs.getByRole('tab', { name: 'All', exact: true })).toBeFocused();
  await page.locator('[data-action="close-drawer"]').tap();
  await page.locator('.train-add').tap();
  await page.locator('[data-action="army-presets"]').tap();
  const quick = page.getByRole('tab', { name: 'Quick armies', exact: true });
  await quick.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Cookbook' })).toBeFocused();
  await page.keyboard.press('Home');
  await expect(quick).toBeFocused();
  await page.getByRole('button', { name: 'Close dialog' }).tap();
  await page.locator('[data-action="close-drawer"]').tap();
  // Weekly Deals are reached through the actual Town Hall inventory button.
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.selected = m.townhall!.id;
    hud.render();
  });
  await page.locator('.context-actions [data-action="magic-items"]').tap();
  await page.getByRole('button', { name: 'Weekly Deals', exact: true }).tap();
  await page.getByRole('button', { name: 'Epic Equipment', exact: true }).tap();
  const heroTabs = page.getByRole('tablist', { name: 'Epic equipment by hero' });
  const first = heroTabs.getByRole('tab').first();
  await first.focus();
  await page.keyboard.press('ArrowRight');
  const selected = heroTabs.locator('[aria-selected="true"]');
  await expect(selected).toBeFocused();
  const chosen = await selected.getAttribute('data-action');
  const detail = page.locator('.trader-epic [data-action^="native-item:"]').first();
  await detail.scrollIntoViewIfNeeded();
  const action = await detail.getAttribute('data-action');
  await detail.tap();
  await expect(page.locator('.equipment-detail h2')).toBeInViewport();
  await expect(
    page.getByRole('button', { name: 'Back to Epic Equipment', exact: true }),
  ).toBeVisible();
  const equipmentTabs = page.getByRole('tablist', { name: 'Hero equipment' });
  await equipmentTabs.locator('[aria-selected="true"]').focus();
  await page.keyboard.press('Home');
  await page.getByRole('button', { name: 'Back to Epic Equipment', exact: true }).tap();
  await expect(page.locator(`[data-action="${chosen}"]`)).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator(`[data-action="${action}"]`)).toBeFocused();
});

test('village launch buttons and facility context actions lead to their named pages', async ({
  page,
}, info) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 390, height: 844 });
  await boot(page);
  await page.locator('[data-action="skip-tutorial"]').tap();
  await develop(page);
  const visited: string[] = [];
  const open = async (selector: string, panel: string) => {
    await page.locator(selector).tap();
    const dialog = page.locator(`[data-panel="${panel}"]`);
    await expect(dialog, selector).toBeVisible();
    await expect(dialog.locator('#modal-title')).not.toBeEmpty();
    visited.push(`${selector} → ${panel}`);
    await dialog.getByRole('button', { name: 'Close dialog' }).tap();
  };
  for (const [selector, panel] of [
    ['.status-chips [data-action="builders"]', 'builders'],
    ['.status-chips [data-action="help"]', 'help'],
    ['.left-tools [data-action="campaign"]', 'campaign'],
    ['.attack-btn', 'campaign'],
    ['.left-tools [data-action="achievements"]', 'achievements'],
    ['.gems-earn', 'achievements'],
    ['.left-tools [data-action="battle-log"]', 'battle-log'],
    ['.right-tools [data-action="settings"]', 'settings'],
  ])
    await open(selector, panel);
  for (const resource of ['gold', 'elixir', 'dark']) {
    await page.locator(`[data-action="resource-shop:${resource}"]`).tap();
    await expect(page.locator('.shop-tabs [aria-selected="true"]')).toHaveText('Treasure');
    visited.push(`resource-shop:${resource} → Treasure`);
    await page.locator('[data-action="close-drawer"]').tap();
  }
  await page.locator('.train-add').tap();
  for (const [action, panel] of [
    ['heroes', 'heroes'],
    ['progression', 'progression'],
    ['army-presets', 'army-presets'],
    ['research', 'research'],
  ]) {
    await open(`.army-actions [data-action="${action}"]`, panel);
    await expect(page.locator('[data-drawer="army"]')).toBeVisible();
  }
  await page.locator('[data-action="close-drawer"]').tap();
  await page.locator('[data-action="edit"]').tap();
  await open('.edit-toolbar [data-action="layouts"]', 'layouts');
  await page.locator('[data-action="edit-done"]').tap();
  const select = async (kind: string) => {
    const id = await page.evaluate(
      (kind) => window.__game.model.state.buildings.find((b) => b.kind === kind)?.id,
      kind,
    );
    expect(id, kind).toBeTruthy();
    await page.keyboard.press('b');
    await expect(page.locator('[data-panel="buildings"]')).toBeVisible();
    await page.locator(`.building-list [data-action="select-building:${id}"]`).tap();
    await expect(page.locator('.building-context')).toHaveAttribute('data-anchor', String(id));
  };
  for (const [kind, action, panel] of [
    ['townhall', 'info', 'info'],
    ['townhall', 'magic-items', 'magic-items'],
    ['townhall', 'progression', 'progression'],
    ['herohall', 'heroes', 'heroes'],
    ['herohall', 'journey', 'journey'],
    ['laboratory', 'research', 'research'],
    ['blacksmith', 'blacksmith', 'blacksmith'],
    ['clancastle', 'treasury', 'treasury'],
    ['helperhut', 'helpers', 'helpers'],
    ['pethouse', 'pets', 'pets'],
    ['craftingstation', 'crafting', 'crafting'],
  ]) {
    await select(kind);
    const selector =
      panel === 'crafting'
        ? '.context-actions [data-action^="crafting:"]'
        : `.context-actions [data-action="${action}"]`;
    await open(selector, panel);
    if (await page.locator('.context-close').count()) await page.locator('.context-close').tap();
  }
  // The worker-list link should return to the very same in-progress Hero job.
  await page.evaluate(() => {
    const { model: m } = window.__game;
    m.state.king!.upgradeStart = m.clock;
    m.state.king!.upgradeEnd = m.clock + 3_600_000;
    m.changed();
  });
  await page.locator('.status-chips [data-action="builders"]').tap();
  const job = page.locator('[data-action="hero-builder-job:king"]');
  await job.tap();
  await expect(page.locator('[data-panel="heroes"]')).toBeVisible();
  await page.getByRole('button', { name: 'Back to Builders', exact: true }).tap();
  await expect(job).toBeFocused();
  visited.push('hero-builder-job:king → Hero Hall → Builders');
  await writeFile(info.outputPath('launcher-routes.json'), JSON.stringify(visited, null, 2));
});
