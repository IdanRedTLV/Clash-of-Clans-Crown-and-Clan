import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import type { HeroKind } from '../../src/game/native-hero-data';
test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  reducedMotion: 'reduce',
});
const evidence = 'output/ui-page-iterations/22-blacksmith';
const kinds: HeroKind[] = ['king', 'queen', 'prince', 'warden', 'champion', 'duke'];
async function boot(page: Page) {
  await page.goto('/?lazyart');
  await page.waitForFunction(() => window.__game?.scene.artSettled);
  await expect(page.locator('#loading')).toBeHidden();
  if (await page.locator('[data-action="skip-tutorial"]').count())
    await page.locator('[data-action="skip-tutorial"]').tap();
  await page.evaluate(async () => {
    const { model: m, hud, scene, game } = window.__game;
    scene.paused = true;
    game.loop.sleep();
    const { makeBuilding } = await import('/src/game/model.ts');
    const {
      HERO_KINDS,
      heroItems,
      itemRarity,
      itemLevelCap,
      itemMaxLevel,
      itemUnlockBlacksmith,
      itemUpgradeCost,
      heroDefaultItems,
    } = await import('/src/game/native-hero-data.ts');
    const { ORE_KEYS, ORES } = await import('/src/game/equipment.ts');
    const initial = structuredClone(m.state);
    window.__blacksmithFixture = (hero, slug, profile = 'ready', open = true) => {
      m.state = structuredClone(initial);
      m.state.buildings = [
        makeBuilding(1001, 'townhall', 20, 20, 18),
        makeBuilding(1002, 'builder', 3, 3, 1),
        makeBuilding(1003, 'herohall', 28, 20, 12),
      ];
      m.state.obstacles = [];
      m.state.decorations = [];
      m.state.king = { level: 1 };
      m.state.heroes = Object.fromEntries(
        HERO_KINDS.filter((k) => k !== 'king').map((k) => [k, { level: 1 }]),
      );
      m.state.heroLineup = [];
      m.state.gear = {
        levels: Object.fromEntries(
          HERO_KINDS.flatMap((k) => heroDefaultItems(k).map((s) => [s, 1])),
        ),
        loadouts: Object.fromEntries(HERO_KINDS.map((k) => [k, heroDefaultItems(k)])),
      };
      delete m.state.equipment;
      m.state.gems = profile === 'review-poor' || profile === 'default-poor' ? 0 : 1e6;
      m.state.ores = { shiny: 0, glowy: 0, starry: 0 };
      const smith =
        profile === 'preview'
          ? 0
          : profile.startsWith('default')
            ? 1
            : profile === 'cap'
              ? Math.max(1, itemRarity(slug) === 'COMMON' ? itemUnlockBlacksmith(slug) : 1)
              : m.maxLevel('blacksmith');
      if (smith) {
        const b = makeBuilding(1004, 'blacksmith', 28, 26, smith);
        if (profile === 'building') {
          b.constructing = true;
          b.level = 1;
          b.upgradeEnd = m.clock + 600000;
        }
        m.state.buildings.push(b);
      }
      const gear = m.gear;
      if (['ready', 'cap', 'max', 'short', 'review', 'review-poor'].includes(profile)) {
        gear.levels[slug] =
          profile === 'cap'
            ? Math.max(1, itemLevelCap(slug, smith))
            : profile === 'max'
              ? itemMaxLevel(slug)
              : 8;
        m.state.gear = gear;
      }
      if (['ready', 'cap', 'max', 'actions'].includes(profile)) m.state.ores = { ...m.oreCapacity };
      hud.inspectedSmithHero = hero;
      hud.inspectedNativeItem = slug;
      hud.nativeOrePurchase = null;
      if (profile.startsWith('review')) {
        const cost = itemUpgradeCost(slug, gear.levels[slug]),
          gems = ORE_KEYS.reduce((sum, k) => sum + cost[k] * ORES[k].gems, 0);
        hud.nativeOrePurchase = { slug, level: gear.levels[slug], gems };
      }
      m.selected = null;
      if (open) {
        hud.show('blacksmith');
        hud.render();
      } else {
        scene.sync();
        hud.render();
      }
    };
  });
}
const setup = (page: Page, hero: HeroKind, slug: string, profile = 'ready', open = true) =>
  page.evaluate(
    ({ hero, slug, profile, open }) => window.__blacksmithFixture(hero, slug, profile, open),
    { hero, slug, profile, open },
  );
const forge = (page: Page) => page.getByRole('dialog', { name: 'Hero Equipment', exact: true });

test('all 42 items and nine ownership, quote and payment states fit five viewports', async ({
  page,
}) => {
  test.setTimeout(180000);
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
    const samples = await page.evaluate(async () => {
      const { model: m, hud } = window.__game;
      const {
        HERO_KINDS,
        heroItems,
        itemLevelCap,
        itemMaxLevel,
        itemRarity,
        itemUpgradeCost,
        itemName,
      } = await import('/src/game/native-hero-data.ts');
      const { ORE_KEYS, ORES } = await import('/src/game/equipment.ts');
      const { equipmentAttributes } = await import('/src/ui/equipment-attributes.ts');
      const out = [];
      for (const hero of HERO_KINDS)
        for (const slug of heroItems(hero))
          for (const profile of [
            'preview',
            'default',
            'default-poor',
            'ready',
            'cap',
            'max',
            'short',
            'review',
            'review-poor',
          ]) {
            window.__blacksmithFixture(hero, slug, profile);
            const panel = document.querySelector<HTMLElement>('[data-panel="blacksmith"]')!,
              body = panel.querySelector<HTMLElement>('.blacksmith-body')!,
              detail = body.querySelector<HTMLElement>('.equipment-detail')!,
              controls = [],
              failures = [];
            hud.toast('');
            const level = m.gear.levels[slug],
              owned = level !== undefined,
              cap = itemLevelCap(slug, m.blacksmithLevel),
              max = itemMaxLevel(slug),
              cost = owned ? itemUpgradeCost(slug, level) : null,
              review = profile.startsWith('review'),
              eligible = owned && !!m.blacksmith && level < cap && level < max;
            if (
              detail.dataset.equipmentSlug !== slug ||
              detail.querySelector('h2')?.textContent !== itemName(slug)
            )
              failures.push('item identity');
            const actual = [...detail.querySelectorAll('tbody tr')].map((row) => [
              row.cells[0].textContent,
              row.cells[1].textContent,
            ]);
            if (JSON.stringify(actual) !== JSON.stringify(equipmentAttributes(slug, level ?? 1)))
              failures.push('attributes');
            if (cost) {
              const next = equipmentAttributes(slug, level + 1),
                rows = [...detail.querySelectorAll('tbody tr')];
              if (rows.some((r, i) => r.cells[2]?.textContent !== next[i][1]))
                failures.push('next level');
              const action = detail.querySelector<HTMLButtonElement>(
                `[data-action="native-upgrade:${slug},${level}"]`,
              );
              if (!action || action.disabled !== (!eligible || review))
                failures.push('upgrade gate');
              for (const k of ORE_KEYS.filter((k) => cost[k])) {
                const el = detail.querySelector<HTMLElement>(`[data-cost-ore="${k}"]`)!;
                if (
                  !el.innerText.includes(cost[k].toLocaleString('en-US')) ||
                  el.querySelector('[data-cost-missing]')?.textContent !==
                    Math.max(0, cost[k] - m.ores[k]).toLocaleString('en-US')
                )
                  failures.push(`cost ${k}`);
              }
            }
            if (owned && level === max && !detail.innerText.includes('Maximum item level'))
              failures.push('maximum');
            if (
              owned &&
              level >= cap &&
              level < max &&
              m.blacksmith &&
              !detail.innerText.includes('Requires Blacksmith level')
            )
              failures.push('cap notice');
            if (!owned && itemRarity(slug) === 'EPIC') {
              const buy = detail.querySelector<HTMLButtonElement>(
                `[data-action="epic-buy:${slug}"]`,
              );
              if (!buy || buy.disabled !== (!m.blacksmith || m.state.gems < 1500))
                failures.push('epic gate');
            }
            if (review) {
              const gems = ORE_KEYS.reduce(
                (sum, k) => sum + Math.max(0, cost[k] - m.ores[k]) * ORES[k].gems,
                0,
              );
              const buy = detail.querySelector<HTMLButtonElement>(
                '[data-action="native-ore-buy"]',
              )!;
              if (
                buy.disabled !== gems > m.state.gems ||
                detail.querySelector('[data-review-gems]')?.textContent !==
                  gems.toLocaleString('en-US')
              )
                failures.push('review price');
            }
            for (const k of ORE_KEYS)
              if (
                panel.querySelector(`[data-ore-held="${k}"]`)?.textContent !==
                  m.ores[k].toLocaleString('en-US') ||
                panel.querySelector(`[data-ore-cap="${k}"]`)?.textContent !==
                  m.oreCapacity[k].toLocaleString('en-US')
              )
                failures.push(`wallet ${k}`);
            if (body.scrollWidth > body.clientWidth + 2) failures.push('body overflow');
            if (/\b(?:NaN|undefined|Infinity)\b/.test(detail.innerText))
              failures.push('invalid display value');
            for (const el of panel.querySelectorAll<HTMLButtonElement>('button')) {
              el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
              const r = el.getBoundingClientRect(),
                p = panel.getBoundingClientRect(),
                good =
                  r.width >= 44 &&
                  r.height >= 44 &&
                  r.left >= p.left - 1 &&
                  r.right <= p.right + 1 &&
                  r.top >= p.top - 1 &&
                  r.bottom <= p.bottom + 1 &&
                  (el.disabled ||
                    el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)));
              controls.push({ action: el.dataset.action, good });
              if (!good) failures.push(`control ${el.dataset.action}`);
            }
            out.push({ hero, slug, profile, failures, controls, rows: actual.length });
            hud.closePanel();
          }
      return out;
    });
    for (const s of samples)
      expect(s.failures, `${s.slug} ${s.profile} ${width}×${height}`).toEqual([]);
    audit.push({ width, height, samples });
  }
  mkdirSync(evidence, { recursive: true });
  writeFileSync(`${evidence}/regression-audit.json`, JSON.stringify(audit, null, 2));
});

test('every hero tab, equipment slot and item operates on its named equipment', async ({
  page,
}) => {
  test.setTimeout(240000);
  await boot(page);
  await setup(page, 'king', 'barbarian-puppet', 'actions');
  const dialog = forge(page);
  const catalog = await page.evaluate(async () => {
    const { HERO_KINDS, heroItems, itemRarity } = await import('/src/game/native-hero-data.ts');
    return Object.fromEntries(
      HERO_KINDS.map((h) => [h, heroItems(h).map((slug) => ({ slug, rarity: itemRarity(slug) }))]),
    );
  });
  for (const hero of kinds) {
    const tab = dialog.locator(`[data-action="blacksmith-hero:${hero}"]`);
    await tab.tap();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
    for (let slot = 0; slot < 2; slot++) {
      const button = dialog.locator('.equipment-slots button').nth(slot);
      await button.tap();
      await expect(dialog.locator('#blacksmith-item-heading')).toBeFocused();
      await dialog.getByRole('button', { name: 'Back to equipment catalog' }).tap();
    }
    for (const { slug, rarity } of catalog[hero]) {
      const tile = dialog.locator(`[data-action="native-item:${slug}"]`);
      await tile.tap();
      await expect(dialog.locator('.equipment-detail')).toHaveAttribute(
        'data-equipment-slug',
        slug,
      );
      await expect(dialog.locator('#blacksmith-item-heading')).toBeFocused();
      if (rarity === 'EPIC') {
        const balance = await page.evaluate(() => window.__game.model.state.gems);
        await dialog.locator(`[data-action="epic-buy:${slug}"]`).tap();
        expect(
          await page.evaluate(
            (s) => ({
              level: window.__game.model.gear.levels[s],
              gems: window.__game.model.state.gems,
            }),
            slug,
          ),
        ).toEqual({ level: 1, gems: balance - 1500 });
      }
      // The model swaps the two slots if an already-equipped item moves.
      const slot0 = dialog.locator(`[data-action="native-equip:${slug},0"]`);
      if (await slot0.count()) await slot0.tap();
      const slot1 = dialog.locator(`[data-action="native-equip:${slug},1"]`);
      await slot1.tap();
      expect(
        await page.evaluate(
          ({ hero, slug }) => window.__game.model.gear.loadouts[hero][1] === slug,
          { hero, slug },
        ),
      ).toBe(true);
      await dialog.locator(`[data-action="native-equip:${slug},0"]`).tap();
      expect(
        await page.evaluate(
          ({ hero, slug }) => window.__game.model.gear.loadouts[hero][0] === slug,
          { hero, slug },
        ),
      ).toBe(true);
      const q = await page.evaluate(async (slug) => {
        const { model: m, hud } = window.__game;
        const { itemUpgradeCost } = await import('/src/game/native-hero-data.ts');
        m.state.ores = { ...m.oreCapacity };
        hud.updateLive();
        return {
          level: m.gear.levels[slug],
          cost: itemUpgradeCost(slug, m.gear.levels[slug]),
          ores: m.ores,
        };
      }, slug);
      await dialog.locator(`[data-action="native-upgrade:${slug},${q.level}"]`).tap();
      expect(await page.evaluate((s) => window.__game.model.gear.levels[s], slug)).toBe(
        q.level + 1,
      );
      await page.evaluate(() => {
        const { model: m, hud } = window.__game;
        m.state.ores = { shiny: 0, glowy: 0, starry: 0 };
        hud.updateLive();
      });
      const upgrade = dialog.locator(`[data-action="native-upgrade:${slug},${q.level + 1}"]`);
      await upgrade.tap();
      const review = dialog.locator('.ore-confirm-body');
      await expect(review).toBeVisible();
      const before = await page.evaluate(() => window.__game.model.state.gems);
      await review.getByRole('button', { name: 'Cancel', exact: true }).tap();
      await expect(upgrade).toBeFocused();
      expect(await page.evaluate(() => window.__game.model.state.gems)).toBe(before);
      await upgrade.tap();
      const price = Number(
        (await review.locator('[data-review-gems]').textContent()).replaceAll(',', ''),
      );
      await review.locator('[data-action="native-ore-buy"]').tap();
      expect(
        await page.evaluate(
          (s) => ({
            level: window.__game.model.gear.levels[s],
            gems: window.__game.model.state.gems,
          }),
          slug,
        ),
      ).toEqual({ level: q.level + 2, gems: before - price });
      await dialog.getByRole('button', { name: 'Back to equipment catalog' }).tap();
      await expect(tile).toBeFocused();
    }
  }
  await dialog.getByRole('button', { name: 'Close dialog' }).tap();
  await expect(dialog).toHaveCount(0);
});

test('ore review reprices downward without remounting and blocks increased or stale quotes', async ({
  page,
}) => {
  await boot(page);
  await setup(page, 'king', 'barbarian-puppet', 'short');
  const dialog = forge(page),
    upgrade = dialog.locator('[data-action="native-upgrade:barbarian-puppet,8"]');
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.ores.shiny = 500;
    hud.updateLive();
  });
  await upgrade.tap();
  const review = dialog.locator('.ore-confirm-body'),
    buy = review.locator('[data-action="native-ore-buy"]');
  await buy.focus();
  const node = await buy.elementHandle();
  const initial = Number(
    (await review.locator('[data-review-gems]').textContent()).replaceAll(',', ''),
  );
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.ores.shiny = 600;
    hud.updateLive();
  });
  await expect(review.locator('[data-review-gems]')).toHaveText(
    (initial - 100).toLocaleString('en-US'),
  );
  expect(await node!.evaluate((el) => el.isConnected)).toBe(true);
  await expect(buy).toBeFocused();
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.ores.shiny = 0;
    hud.updateLive();
  });
  await expect(buy).toBeDisabled();
  await expect(review.locator('[data-ore-review-note]')).toContainText('price increased');
  await expect(review.getByRole('button', { name: 'Cancel', exact: true })).toBeFocused();
  await review.getByRole('button', { name: 'Cancel', exact: true }).tap();
  await upgrade.tap();
  const wallet = await page.evaluate(() => window.__game.model.state.gems);
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.gear.levels['barbarian-puppet'] = 9;
    hud.render();
  });
  await expect(buy).toBeDisabled();
  await expect(review.locator('[data-ore-review-note]')).toContainText('level has changed');
  expect(await page.evaluate(() => window.__game.model.state.gems)).toBe(wallet);
  await review.getByRole('button', { name: 'Cancel', exact: true }).tap();
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.gear.levels['barbarian-puppet'] = 8;
    m.state.ores = { shiny: 0, glowy: 0, starry: 0 };
    hud.render();
  });
  await upgrade.tap();
  await page.evaluate(async () => {
    const { model: m, hud } = window.__game;
    const { itemUpgradeCost } = await import('/src/game/native-hero-data.ts');
    m.state.ores = { ...itemUpgradeCost('barbarian-puppet', 8) };
    hud.updateLive();
  });
  await expect(buy).toContainText('Upgrade with stored ore');
  await buy.tap();
  expect(
    await page.evaluate(() => ({
      level: window.__game.model.gear.levels['barbarian-puppet'],
      gems: window.__game.model.state.gems,
    })),
  ).toEqual({ level: 9, gems: wallet });
});

test('preview and construction routes, keyboard tabs and safe-area catalog controls work', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'CDP safe area simulation');
  const cdp = await page.context().newCDPSession(page);
  await boot(page);
  await setup(page, 'king', 'barbarian-puppet', 'preview');
  await forge(page).getByRole('button', { name: 'Shop', exact: true }).tap();
  await expect(page.locator('.shop-strip')).toBeVisible();
  await page.locator('[data-action="close-drawer"]').tap();
  await setup(page, 'king', 'barbarian-puppet', 'building');
  await forge(page).getByRole('button', { name: 'Locate Blacksmith' }).tap();
  expect(await page.evaluate(() => window.__game.model.selected)).toBe(1004);
  for (const { width, height, insets } of [
    { width: 320, height: 568, insets: { top: 44, left: 0, right: 0, bottom: 24 } },
    { width: 568, height: 320, insets: { top: 0, left: 44, right: 44, bottom: 21 } },
  ]) {
    await page.setViewportSize({ width, height });
    await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets } as never);
    await setup(page, 'warden', 'fireball', 'review');
    const dialog = forge(page);
    const failures = await dialog.evaluate(
      (el, safe) =>
        Array.from(el.querySelectorAll<HTMLButtonElement>('button'))
          .filter((btn) => {
            btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            const r = btn.getBoundingClientRect();
            return (
              r.left < safe.left - 1 ||
              r.right > innerWidth - safe.right + 1 ||
              r.top < safe.top - 1 ||
              r.bottom > innerHeight - safe.bottom + 1 ||
              r.width < 44 ||
              r.height < 44 ||
              (!btn.disabled &&
                !btn.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)))
            );
          })
          .map((btn) => btn.dataset.action),
      insets,
    );
    expect(failures).toEqual([]);
    await dialog.getByRole('tab', { name: 'Grand Warden' }).focus();
    await page.keyboard.press('End');
    await expect(dialog.getByRole('tab', { name: 'Dragon Duke' })).toBeFocused();
    await page.keyboard.press('Home');
    await expect(dialog.getByRole('tab', { name: 'King' })).toBeFocused();
    await dialog.getByRole('button', { name: 'Close dialog' }).tap();
  }
});
