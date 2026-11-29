import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
test.use({ reducedMotion: 'reduce' });
const evidence = 'output/ui-page-iterations/16-quick-armies';
async function boot(page: Page) {
  await page.goto('/?lazyart');
  await page.waitForFunction(() => window.__game?.scene.artSettled);
  await expect(page.locator('#loading')).toBeHidden();
  if (await page.locator('[data-action="skip-tutorial"]').count())
    await page.locator('[data-action="skip-tutorial"]').click();
}
async function prepare(page: Page) {
  await page.evaluate(async () => {
    const { makeBuilding } = await import('/src/game/model.ts');
    const { emptyArmy, emptySpells } = await import('/src/game/army.ts');
    const { model: m, scene, game, hud } = window.__game;
    scene.paused = true;
    game.loop.sleep();
    m.state.buildings = [makeBuilding(1001, 'townhall', 20, 20, 18)];
    for (const [i, k] of [
      'camp',
      'barracks',
      'darkbarracks',
      'spellfactory',
      'darkspellfactory',
      'workshop',
      'laboratory',
    ].entries())
      m.state.buildings.push(makeBuilding(1010 + i, k, 10, 10, m.maxLevel(k)));
    m.state.army = emptyArmy();
    m.state.spells = emptySpells();
    m.state.armyPresets = [null, null, null];
    m.state.queue = [];
    m.state.spellQueue = [];
    m.state.obstacles = [];
    m.state.decorations = [];
    hud.presetNames.clear();
    m.overwritten.presets.clear();
    hud.sharedArmyCode = '';
    hud.sharedArmyCopy = false;
    hud.quickArmyOpenCurrent = false;
  });
}

test('all slots, composition names, capacity states and controls fit six Quick army states at five sizes', async ({
  page,
}) => {
  test.setTimeout(120000);
  await boot(page);
  const audit = [];
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [568, 320],
    [844, 390],
    [1440, 960],
  ]) {
    await page.setViewportSize({ width, height });
    await prepare(page);
    const samples = await page.evaluate(async () => {
      const { TROOP_KEYS, TROOPS, SPELL_KEYS, SPELLS, maxTroopLevel } =
        await import('/src/game/data.ts');
      const { emptyArmy, emptySpells, armySpace, spellSpace } = await import('/src/game/army.ts');
      const { makeBuilding } = await import('/src/game/model.ts');
      const { isSiege } = await import('/src/game/special-troops.ts');
      const { encodeArmy } = await import('/src/game/army-share.ts');
      const { model: m, hud } = window.__game;
      const initial = structuredClone(m.state),
        out = [];
      const preset = (
        name: string,
        army: Record<string, number>,
        spells: Record<string, number> = {},
      ) => ({ name, army: { ...emptyArmy(), ...army }, spells: { ...emptySpells(), ...spells } });
      for (const profile of ['empty', 'draft', 'saved', 'blocked', 'undo', 'dense']) {
        m.state = structuredClone(initial);
        m.overwritten.presets.clear();
        hud.presetNames.clear();
        hud.sharedArmyCode = '';
        hud.quickArmyOpenCurrent = false;
        if (profile === 'blocked') {
          m.state.buildings = [
            makeBuilding(1001, 'townhall', 20, 20, 5),
            makeBuilding(1002, 'camp', 10, 10, 1),
            makeBuilding(1003, 'barracks', 10, 10, 1),
            makeBuilding(1004, 'spellfactory', 10, 10, 1),
          ];
        }
        if (profile !== 'empty') {
          m.state.army.swordsman = 4;
          m.state.spells.lightning = 1;
          if (profile !== 'blocked') m.state.army.wallwrecker = 1;
        }
        if (profile === 'draft') {
          hud.presetNames.set(0, { name: 'Draft <army> 🐲', preset: null });
          hud.sharedArmyCode = 'bad armylink';
        }
        if (['saved', 'blocked', 'undo', 'dense'].includes(profile)) {
          m.state.armyPresets = [
            preset('First <army>', { swordsman: 4 }, { lightning: 1 }),
            preset('Second army', { giant: 2, archer: 5 }, { heal: 1 }),
            preset('Third army', { dragon: 1 }, { rage: 1 }),
          ];
          hud.sharedArmyCode = encodeArmy(m.state.armyPresets[0]);
        }
        if (profile === 'blocked') {
          m.state.armyPresets = [
            preset('Capacity blocked', { swordsman: 1000 }, { heal: 20 }),
            preset('Facility blocked', { rootrider: 1 }),
            preset('Boost locked', { superbarbarian: 1 }),
          ];
          hud.sharedArmyCode = encodeArmy(m.state.armyPresets[0]);
        }
        if (profile === 'undo') {
          m.saveArmyPreset(0, 'Replacement');
          m.saveArmyPreset(1, 'Another replacement');
          hud.sharedArmyCode = 'h2m1i1x0d1x1u4x0';
        }
        if (profile === 'dense') {
          const army = Object.fromEntries(TROOP_KEYS.filter((k) => !isSiege(k)).map((k) => [k, 1]));
          army.wallwrecker = army.flameflinger = army.trooplauncher = 1;
          const spells = Object.fromEntries(SPELL_KEYS.map((k) => [k, 1]));
          m.state.armyPresets[0] = preset('Dense full roster', army, spells);
          hud.sharedArmyCode = encodeArmy(m.state.armyPresets[0]);
        }
        hud.show('army-presets');
        hud.render();
        const modal = document.querySelector<HTMLElement>('[data-panel="army-presets"]')!;
        for (const disclosure of Array.from(modal.querySelectorAll('details')))
          disclosure.open = true;
        const capacities = (
          root: HTMLElement,
          army: Record<string, number>,
          spells: Record<string, number>,
        ) => {
          const values = Array.from(
            root.querySelectorAll<HTMLElement>('[data-quick-capacity]'),
          ).slice(0, 3);
          return (
            JSON.stringify(
              values.map((el) => [
                el.dataset.quickCapacity,
                Number(el.dataset.amount),
                Number(el.dataset.limit),
              ]),
            ) ===
            JSON.stringify([
              ['troops', armySpace(army), m.capacity],
              ['spells', spellSpace(spells), m.spellCapacity],
              [
                'siege',
                TROOP_KEYS.filter(isSiege).reduce((sum, k) => sum + (army[k] ?? 0), 0),
                m.siegeCapacity,
              ],
            ])
          );
        };
        const slotChecks = Array.from(
          modal.querySelectorAll<HTMLElement>('[data-preset-slot]'),
        ).map((card) => {
          const slot = Number(card.dataset.presetSlot),
            p = m.state.armyPresets[slot],
            issue = p ? m.armyPreparationIssue(p.army, p.spells) : null;
          const matching =
            p &&
            TROOP_KEYS.every((k) => (p.army[k] ?? 0) === (m.state.army[k] ?? 0)) &&
            SPELL_KEYS.every((k) => (p.spells[k] ?? 0) === (m.state.spells[k] ?? 0));
          const save = card.querySelector<HTMLButtonElement>('[data-action^="preset-save:"]')!,
            load = card.querySelector<HTMLButtonElement>('[data-action^="preset-load:"]')!,
            share = card.querySelector<HTMLButtonElement>('[data-action^="army-share:"]')!;
          const tiles = Array.from(card.querySelectorAll<HTMLElement>('[data-composition-kind]'));
          return {
            slot,
            state:
              card.dataset.presetState ===
              (!p ? 'empty' : issue ? 'blocked' : matching ? 'matching' : 'ready'),
            capacity: !p || capacities(card, p.army, p.spells),
            issue: !issue || card.textContent!.includes(issue),
            actions:
              save.disabled === !m.canSaveArmyPreset &&
              load.disabled === (!p || !!issue) &&
              share.disabled === !m.armyShareCode(slot) &&
              !!card.querySelector('[data-action^="preset-undo:"]') ===
                m.canUndoSlot('preset', slot),
            names: tiles.every(
              (el) =>
                el.querySelector('small')!.textContent ===
                  (el
                    .closest('[data-composition-family]')
                    ?.getAttribute('data-composition-family') === 'spells'
                    ? SPELLS[el.dataset.compositionKind!]?.name
                    : TROOPS[el.dataset.compositionKind!]?.name) &&
                el.scrollWidth <= el.clientWidth + 1,
            ),
            count:
              tiles.length ===
              (p
                ? TROOP_KEYS.filter((k) => p.army[k]).length +
                  SPELL_KEYS.filter((k) => p.spells[k]).length
                : 0),
            overflow: card.scrollWidth <= card.clientWidth + 2,
          };
        });
        const controls = Array.from(
          modal.querySelectorAll<HTMLElement>('button,input,summary'),
        ).map((el) => {
          el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          const r = el.getBoundingClientRect(),
            p = modal.getBoundingClientRect();
          return {
            action: el.dataset.action || el.id,
            width: r.width,
            height: r.height,
            fit:
              r.left >= p.left - 1 &&
              r.right <= p.right + 1 &&
              r.top >= p.top - 1 &&
              r.bottom <= p.bottom + 1,
            hit:
              (el as HTMLButtonElement).disabled ||
              el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)),
          };
        });
        const current = capacities(
          modal.querySelector<HTMLElement>('#quick-current')!,
          m.state.army,
          m.state.spells,
        );
        const body = modal.querySelector<HTMLElement>('.preset-body')!;
        out.push({
          profile,
          slotChecks,
          controls,
          current,
          overflow: body.scrollWidth > body.clientWidth + 2,
        });
        hud.closePanel();
      }
      return out;
    });
    expect(samples).toHaveLength(6);
    for (const sample of samples) {
      expect(sample.slotChecks).toHaveLength(3);
      expect(
        sample.slotChecks.filter(({ slot, ...checks }) => Object.values(checks).some((ok) => !ok)),
      ).toEqual([]);
      expect(sample.current).toBe(true);
      expect(sample.overflow).toBe(false);
      expect(
        sample.controls.filter((c) => c.width < 44 || c.height < 44 || !c.fit || !c.hit),
      ).toEqual([]);
    }
    audit.push({ width, height, samples });
  }
  mkdirSync(evidence, { recursive: true });
  writeFileSync(`${evidence}/regression-audit.json`, JSON.stringify(audit, null, 2));
});

test('save, overwrite, undo, load and share each of three slots without losing other drafts', async ({
  page,
}) => {
  await boot(page);
  await prepare(page);
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.army.swordsman = 4;
    hud.show('army-presets');
    hud.render();
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (text: string) => {
          window.__copied = text;
        },
      },
      configurable: true,
    });
  });
  const dialog = page.locator('[data-panel="army-presets"]');
  for (let slot = 0; slot < 3; slot++) {
    const jump = dialog.getByRole('button', { name: `Go to army slot ${slot + 1}` });
    await jump.click();
    await expect(dialog.locator(`#quick-slot-heading-${slot}`)).toBeFocused();
    const name = dialog.locator(`#preset-name-${slot}`);
    await name.fill(`Saved ${slot + 1} <army>`);
    await expect(dialog.locator(`#preset-name-note-${slot}`)).toContainText('Name draft');
    await page.evaluate((count) => {
      const { model: m, hud } = window.__game;
      m.state.army.swordsman = count;
      hud.render();
    }, slot + 4);
    await dialog.locator(`[data-action="preset-save:${slot}"]`).click();
    await expect(dialog.locator(`[data-preset-slot="${slot}"]`)).toHaveAttribute(
      'data-preset-state',
      'matching',
    );
    await name.fill('Replacement');
    await dialog.locator(`[data-action="preset-save:${slot}"]`).click();
    await dialog.locator(`[data-action="preset-undo:${slot}"]`).click();
    await expect(name).toHaveValue(`Saved ${slot + 1} <army>`);
  }
  for (let slot = 0; slot < 3; slot++) {
    await dialog.locator(`[data-action="preset-load:${slot}"]`).click();
    expect(await page.evaluate(() => window.__game.model.state.army.swordsman)).toBe(slot + 4);
    await dialog.locator(`[data-action="army-share:${slot}"]`).click();
    const decoded = await page.evaluate(async () => {
      const { decodeArmy } = await import('/src/game/army-share.ts');
      return decodeArmy(new URL(window.__copied).hash.slice('#army='.length));
    });
    expect(decoded?.name).toBe(`Saved ${slot + 1} <army>`);
    expect(decoded?.army.swordsman).toBe(slot + 4);
  }
  await dialog.getByRole('button', { name: 'Go to current army' }).click();
  await expect(dialog.locator('#quick-current-heading')).toBeFocused();
  await dialog.locator('#quick-current-composition-summary').click();
  await expect(dialog.locator('#quick-current [data-composition-kind="swordsman"]')).toBeVisible();
});

test('fixed navigation, clear link, and draft preview preserve the Army return through safe areas', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Safe-area override requires Chromium');
  await boot(page);
  await prepare(page);
  await page.evaluate(() => {
    const { model: m } = window.__game;
    m.state.army.swordsman = 4;
  });
  await page.setViewportSize({ width: 320, height: 568 });
  const client = await page.context().newCDPSession(page);
  await client.send(
    'Emulation.setSafeAreaInsetsOverride' as never,
    { insets: { top: 59, bottom: 34, left: 0, right: 0 } } as never,
  );
  await page.locator('.train-add').click();
  await page.locator('#army-search').fill('Barbarian');
  const opener = page.locator('#drawer [data-action="army-presets"]').first();
  await opener.click();
  const dialog = page.locator('[data-panel="army-presets"]');
  const link = dialog.getByRole('button', { name: 'Go to shared army link' });
  await link.click();
  await expect(dialog.locator('#quick-shared-heading')).toBeFocused();
  const field = dialog.locator('#army-code'),
    clear = dialog.locator('[data-action="army-code-clear"]');
  await expect(clear).toBeDisabled();
  await field.fill('bad link');
  await expect(clear).toBeEnabled();
  await expect(dialog.locator('[data-army-import-state]')).toHaveAttribute(
    'data-army-import-state',
    'invalid',
  );
  await clear.click();
  await expect(field).toBeFocused();
  await expect(field).toHaveValue('');
  await field.fill('u5x0');
  await expect(dialog.locator('[data-army-import-state]')).toHaveAttribute(
    'data-army-import-state',
    'ready',
  );
  expect(await page.evaluate(() => window.__game.model.state.army.swordsman)).toBe(4);
  await dialog.locator('[data-action="army-import"]').click();
  await expect(field).toHaveValue('');
  expect(await page.evaluate(() => window.__game.model.state.army.swordsman)).toBe(5);
  await page.setViewportSize({ width: 568, height: 320 });
  await client.send(
    'Emulation.setSafeAreaInsetsOverride' as never,
    { insets: { top: 0, bottom: 21, left: 44, right: 44 } } as never,
  );
  for (const el of await dialog.locator('.quick-army-nav button,.modal-header .close-btn').all()) {
    await expect(el).toBeInViewport({ ratio: 1 });
    const box = await el.boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }
  await dialog.getByRole('button', { name: 'Go to current army' }).click();
  await dialog.getByRole('button', { name: 'Edit current army' }).click();
  await expect(page.locator('#army-search')).toHaveValue('Barbarian');
  await expect(opener).toBeFocused();
});
