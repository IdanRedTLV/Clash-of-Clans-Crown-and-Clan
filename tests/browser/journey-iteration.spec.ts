import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  reducedMotion: 'reduce',
});
const evidence = 'output/ui-page-iterations/24-hero-journey';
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
    const { HERO_KINDS, heroMaxLevel, heroDefaultItems } =
      await import('/src/game/native-hero-data.ts');
    const { JOURNEY_TIERS, JOURNEY_EPICS, JOURNEY_QUEST_MS, questTarget } =
      await import('/src/game/heroes-journey.ts');
    const { MAGIC_ITEM_KINDS, MAGIC_ITEMS } = await import('/src/game/magic-items.ts');
    const initial = structuredClone(m.state);
    const firstQuest = JOURNEY_TIERS.findIndex((t) => t.reward.type === 'quest' && t.reward.hero),
      itemQuest = JOURNEY_TIERS.findIndex((t) => t.reward.type === 'quest' && t.reward.equipment);
    window.__journeyFixture = (points, profile = 'normal', open = true) => {
      m.state = structuredClone(initial);
      const th =
        profile === 'locked' ? 6 : profile === 'missing' || profile === 'building' ? 7 : 18;
      m.state.buildings = [
        makeBuilding(1001, 'townhall', 20, 20, th),
        makeBuilding(1002, 'builder', 3, 3, 1),
        makeBuilding(1003, 'builder', 6, 3, 1),
      ];
      m.state.obstacles = [];
      m.state.decorations = [];
      m.state.king = undefined;
      m.state.heroes = {};
      m.state.heroLineup = [];
      m.state.magicItems = {};
      m.state.ores = { shiny: 0, glowy: 0, starry: 0 };
      m.state.gems = 250;
      m.state.journey = { claimed: [] };
      m.state.gold = m.state.elixir = m.state.dark = 0;
      m.state.gear = {
        levels: Object.fromEntries(
          HERO_KINDS.flatMap((k) => heroDefaultItems(k).map((s) => [s, 1])),
        ),
        loadouts: Object.fromEntries(HERO_KINDS.map((k) => [k, heroDefaultItems(k)])),
      };
      delete m.state.equipment;
      if (profile !== 'missing') {
        const h = makeBuilding(
          1004,
          'herohall',
          28,
          20,
          profile === 'locked' || profile === 'building' ? 1 : 12,
        );
        if (profile === 'building') {
          h.constructing = true;
          h.upgradeEnd = m.clock + 600000;
        }
        m.state.buildings.push(h);
      }
      if (th === 18) {
        m.state.buildings.push(makeBuilding(1005, 'blacksmith', 28, 26, m.maxLevel('blacksmith')));
        for (const kind of ['elixirstorage', 'darkstorage'])
          for (let i = 0; i < m.maxCount(kind); i++)
            m.state.buildings.push(
              makeBuilding(1030 + m.state.buildings.length, kind, 4 + i * 4, 28, m.maxLevel(kind)),
            );
      }
      let left = points;
      for (const kind of HERO_KINDS) {
        if (left <= 0) break;
        const level = Math.min(heroMaxLevel(kind), left);
        if (kind === 'king') m.state.king = { level };
        else m.state.heroes[kind] = { level };
        left -= level;
      }
      if (profile === 'full-storage') {
        m.state.elixir = m.resourceCap('elixir');
        m.state.dark = m.resourceCap('dark');
        m.state.ores = { ...m.oreCapacity };
      }
      if (profile === 'partial-storage') {
        m.state.elixir = m.resourceCap('elixir') - 100;
        m.state.dark = m.resourceCap('dark') - 100;
        m.state.ores = Object.fromEntries(
          Object.entries(m.oreCapacity).map(([k, v]) => [k, Math.max(0, v - 2)]),
        );
      }
      if (profile === 'full-items' || profile === 'inventory')
        m.state.magicItems = Object.fromEntries(
          MAGIC_ITEM_KINDS.map((k) => [k, MAGIC_ITEMS[k].max]),
        );
      if (profile === 'inventory')
        for (const k of HERO_KINDS) {
          const h = m.heroProgress(k);
          if (h) {
            h.upgradeStart = m.clock;
            h.upgradeEnd = m.clock + 600000;
          }
        }
      if (profile === 'all-owned')
        for (const slugs of Object.values(JOURNEY_EPICS))
          for (const s of slugs) m.gear.levels[s] = 1;
      if (profile === 'mixed-claimed')
        m.state.journey = {
          claimed: JOURNEY_TIERS.flatMap((t, i) => (i % 2 === 0 ? [i] : [])),
          completed: JOURNEY_TIERS.flatMap((t, i) =>
            i % 4 === 0 && t.reward.type === 'quest' ? [i] : [],
          ),
        };
      if (profile === 'all-claimed')
        m.state.journey = {
          claimed: JOURNEY_TIERS.map((_, i) => i),
          completed: JOURNEY_TIERS.flatMap((t, i) => (t.reward.type === 'quest' ? [i] : [])),
        };
      if (profile.startsWith('active-')) {
        const tier = profile.startsWith('active-item') ? itemQuest : firstQuest,
          target = questTarget(tier);
        m.state.journey = {
          claimed: [tier],
          quest: { tier, ...target, stars: 7, ends: m.clock + JOURNEY_QUEST_MS / 2 },
        };
        if (profile === 'active-item-owned' || profile === 'active-item-equipped') {
          m.gear.levels[target.item] = 1;
          if (profile === 'active-item-equipped')
            m.gear.loadouts[target.hero] = [target.item, heroDefaultItems(target.hero)[0]];
        }
        if (profile === 'active-hero-upgrading')
          m.heroProgress(target.hero).upgradeEnd = m.clock + 600000;
        if (profile === 'active-hero-benched')
          m.state.heroLineup = HERO_KINDS.filter((h) => h !== target.hero).slice(0, 4);
        if (profile === 'active-hero-missing') {
          if (target.hero === 'king') m.state.king = undefined;
          else delete m.state.heroes[target.hero];
        }
      }
      if (profile === 'expired') m.state.journey = { claimed: [firstQuest] };
      if (profile === 'completed')
        m.state.journey = { claimed: [firstQuest], completed: [firstQuest] };
      m.selected = null;
      hud.journeyJump = -1;
      if (open) {
        hud.show('journey');
        hud.render();
      } else {
        scene.sync();
        hud.render();
      }
    };
  });
}
const setup = (page: Page, p: number, profile = 'normal', open = true) =>
  page.evaluate(({ p, profile, open }) => window.__journeyFixture(p, profile, open), {
    p,
    profile,
    open,
  });
const journey = (page: Page) => page.getByRole('dialog', { name: 'Hero’s Journey', exact: true });
async function jump(page: Page, index: number) {
  await journey(page)
    .getByRole('combobox', { name: 'Jump to reward tier' })
    .selectOption(String(index));
  await journey(page).getByRole('button', { name: 'View selected reward tier' }).tap();
  await expect(
    page.locator(index === -1 ? '#journey-overview-heading' : `#journey-tier-${index}`),
  ).toBeFocused();
}

test('all 113 milestones, quest and reward states fit five viewports with exact data', async ({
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
    const samples = await page.evaluate(async () => {
      const { model: m, hud } = window.__game;
      const { JOURNEY_TIERS, JOURNEY_QUEST_STARS } = await import('/src/game/heroes-journey.ts');
      const { journeyView } = await import('/src/ui/journey-view.ts');
      const out = [],
        cases = [0, 1, 2, 5, 10, 20, 40, 80, 120, 240, 360, 479, 480].map((p) => [p, 'normal']);
      for (const p of [
        'full-storage',
        'partial-storage',
        'full-items',
        'all-owned',
        'mixed-claimed',
        'all-claimed',
        'active-hero',
        'active-item-unowned',
        'active-item-owned',
        'active-item-equipped',
        'active-hero-upgrading',
        'active-hero-benched',
        'active-hero-missing',
        'expired',
        'completed',
        'inventory',
      ])
        cases.push([480, p]);
      cases.push([1, 'locked'], [0, 'missing'], [0, 'building']);
      for (const [points, profile] of cases) {
        window.__journeyFixture(points, profile);
        const panel = document.querySelector<HTMLElement>('[data-panel="journey"]')!,
          body = panel.querySelector<HTMLElement>('.modal-body')!,
          controls = [],
          failures = [],
          view = journeyView(m);
        hud.toast('');
        if (view.open) {
          const rows = [...body.querySelectorAll<HTMLElement>('.journey-tier')];
          if (rows.length !== 113) failures.push('tier count');
          if (
            panel.querySelector('.journey-progress b')?.textContent !==
            view.points.toLocaleString('en-US')
          )
            failures.push('points');
          const bar = panel.querySelector('[aria-label="Total Hero Journey levels"]');
          if (bar?.getAttribute('aria-valuenow') !== String(Math.min(view.points, view.last)))
            failures.push('track progress');
          for (const row of view.rows) {
            const el = body.querySelector<HTMLElement>(`#journey-tier-${row.index}`)!;
            if (el.dataset.journeyTierState !== row.state || !el.innerText.includes(row.title))
              failures.push(`tier ${row.index}`);
            if (
              !!el.querySelector(`[data-action="journey-claim:${row.index}"]`) !==
              view.claimable.includes(row.index)
            )
              failures.push(`action ${row.index}`);
            if (
              row.preview &&
              el.querySelector('[data-journey-preview]')?.textContent !== row.preview.note
            )
              failures.push(`preview ${row.index}`);
          }
          if (view.active) {
            const active = body.querySelector<HTMLElement>('.journey-quest')!,
              play = active.querySelector<HTMLButtonElement>('[data-action="ladder"]')!;
            if (
              active
                .querySelector('[data-quest-readiness]')
                ?.getAttribute('data-quest-readiness') !== view.active.issue ||
              play.disabled === view.active.canPlay ||
              active.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow') !==
                String(view.active.stars)
            )
              failures.push('active quest');
            if (view.active.fallback && !active.innerText.includes('qualifies instead'))
              failures.push('fallback');
          }
        } else if (body.dataset.journeyGate !== view.gate) failures.push('gate');
        if (
          body.scrollWidth > body.clientWidth + 2 ||
          /\b(?:NaN|undefined|Infinity)\b/.test(body.innerText)
        )
          failures.push('overflow/value');
        for (const el of panel.querySelectorAll<HTMLButtonElement | HTMLSelectElement>(
          'button,select',
        )) {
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
          controls.push({ action: el.dataset.action || el.id, good });
          if (!good) failures.push(`control ${el.dataset.action || el.id}`);
        }
        out.push({
          points,
          profile,
          failures,
          controls,
          tiers: body.querySelectorAll('.journey-tier').length,
        });
        hud.closePanel();
      }
      return out;
    });
    for (const s of samples)
      expect(s.failures, `${s.points} ${s.profile} ${width}×${height}`).toEqual([]);
    audit.push({ width, height, samples });
  }
  mkdirSync(evidence, { recursive: true });
  writeFileSync(`${evidence}/regression-audit.json`, JSON.stringify(audit, null, 2));
});

test('every milestone jump and all 113 claim or start actions use the exact tier', async ({
  page,
}) => {
  test.setTimeout(180000);
  await boot(page);
  await setup(page, 10);
  const next = await page.evaluate(async () => {
    const { JOURNEY_TIERS } = await import('/src/game/heroes-journey.ts');
    return JOURNEY_TIERS.findIndex((t) => t.level > window.__game.model.journeyPoints);
  });
  await journey(page).getByRole('button', { name: 'Next milestone' }).tap();
  await expect(page.locator(`#journey-tier-${next}`)).toBeFocused();
  await setup(page, 480);
  await journey(page).locator('[data-action="journey-ready"]').tap();
  await expect(page.locator('#journey-tier-0')).toBeFocused();
  const total = await page.evaluate(async () => {
    const { JOURNEY_TIERS } = await import('/src/game/heroes-journey.ts');
    return JOURNEY_TIERS.map((t) => t.reward.type);
  });
  for (let i = 0; i < total.length; i++) {
    await jump(page, i);
    const row = journey(page).locator(`#journey-tier-${i}`);
    await row.locator(`[data-action="journey-claim:${i}"]`).tap();
    expect(await page.evaluate((i) => window.__game.model.journey.claimed.includes(i), i)).toBe(
      true,
    );
    if (total[i] === 'quest') {
      await expect(page.locator('#journey-quest-heading')).toBeFocused();
      expect(await page.evaluate(() => window.__game.model.journey.quest?.tier)).toBe(i);
      await page.evaluate(() => {
        const { model: m, hud } = window.__game;
        m.state.journey.quest.ends = m.clock - 1;
        m.tick(m.clock);
        hud.render();
      });
      await expect(row).toHaveAttribute('data-journey-tier-state', 'quest-ended');
    } else {
      await expect(row).toHaveAttribute('data-journey-tier-state', 'claimed');
      await expect(row).toBeFocused();
    }
    await expect(row.locator(`[data-action="journey-claim:${i}"]`)).toHaveCount(0);
  }
  await jump(page, -1);
  await expect(journey(page).locator('[data-action="journey-ready"]')).toBeDisabled();
  await expect(journey(page).locator('[data-action="journey-next"]')).toBeDisabled();
  expect(await page.evaluate(() => window.__game.model.journey.claimed.length)).toBe(113);
});

test('live reward preview and countdown, exact equipment fallback and quest preparation paths', async ({
  page,
}) => {
  await boot(page);
  await setup(page, 480, 'active-item-unowned');
  const dialog = journey(page),
    quest = dialog.locator('.journey-quest'),
    timer = quest.locator('[data-journey-quest]'),
    preview = dialog.locator('[data-journey-preview="0"]');
  await expect(quest).toContainText('Barbarian Puppet');
  await expect(quest).toContainText('qualifies instead');
  await expect(quest.getByRole('button', { name: 'Play ladder match' })).toBeEnabled();
  const node = await preview.elementHandle(),
    clockNode = await timer.elementHandle(),
    oldTime = await timer.textContent();
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.dark = m.resourceCap('dark');
    m.state.journey.quest.ends -= 86400000;
    hud.updateLive();
  });
  await expect(preview).toContainText('will not fit and will be lost');
  expect(await node!.evaluate((el) => el.isConnected)).toBe(true);
  expect(await clockNode!.evaluate((el) => el.isConnected)).toBe(true);
  expect(await timer.textContent()).not.toBe(oldTime);
  await setup(page, 480, 'active-item-owned');
  const equipment = dialog.getByRole('button', { name: 'Manage quest equipment' });
  await equipment.tap();
  await expect(page.locator('#blacksmith-item-heading')).toHaveText('Giant Gauntlet');
  await page.locator('[data-panel="blacksmith"] [data-action="panel-back"]').tap();
  await expect(equipment).toBeFocused();
  await setup(page, 480, 'active-hero-benched');
  const hero = dialog.getByRole('button', { name: 'Prepare quest hero' });
  await hero.tap();
  await expect(page.locator('#hero-hall-heading-king')).toBeFocused();
  await page.locator('[data-panel="heroes"] [data-action="panel-back"]').tap();
  await expect(hero).toBeFocused();
  await setup(page, 480, 'active-item-unowned');
  await page.evaluate(async () => {
    const { model: m, hud } = window.__game;
    const { emptyArmy, emptySpells } = await import('/src/game/army.ts');
    m.state.army = emptyArmy();
    m.state.spells = emptySpells();
    m.state.queue = [];
    m.state.spellQueue = [];
    hud.render();
  });
  await dialog.getByRole('button', { name: 'Play ladder match' }).tap();
  await expect(dialog).toHaveCount(0);
  expect(
    await page.evaluate(() => ({
      ladder: !!window.__game.model.battle?.ladder,
      qualifies: window.__game.model.battle?.nativeHeroes
        ?.find((h) => h.kind === 'king')
        ?.items.some((i) => i.slug === 'barbarian-puppet'),
    })),
  ).toEqual({ ladder: true, qualifies: true });
});

test('book inventory, locked routes, Hero Hall return and safe-area controls', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'CDP safe areas');
  const cdp = await page.context().newCDPSession(page);
  await boot(page);
  await setup(page, 480, 'normal');
  await page.evaluate(async () => {
    const { model: m, hud } = window.__game;
    const { HERO_KINDS } = await import('/src/game/native-hero-data.ts');
    for (const h of HERO_KINDS) {
      const hero = m.heroProgress(h);
      hero.level = 1;
      hero.upgradeStart = m.clock;
      hero.upgradeEnd = m.clock + 600000;
    }
    m.state.magicItems = { 'book-of-heroes': 6 };
    hud.render();
  });
  for (const h of ['king', 'queen', 'prince', 'warden', 'champion', 'duke']) {
    await journey(page).locator(`[data-action="book-of-heroes:${h}"]`).tap();
    expect(await page.evaluate((h) => window.__game.model.heroProgress(h).level, h)).toBe(2);
  }
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.king.upgradeStart = m.clock;
    m.state.king.upgradeEnd = m.clock + 600000;
    m.state.magicItems = { 'book-of-everything': 1 };
    hud.render();
  });
  await journey(page)
    .locator('[data-journey-item="book-of-everything"] [data-action="book-of-heroes:king"]')
    .tap();
  expect(await page.evaluate(() => window.__game.model.heroProgress('king').level)).toBe(3);
  const openHall = journey(page).getByRole('button', { name: 'Open Hero Hall' });
  await openHall.tap();
  await expect(page.locator('[data-panel="heroes"]')).toBeVisible();
  await page.locator('[data-panel="heroes"] [data-action="panel-back"]').tap();
  await expect(openHall).toBeFocused();
  const items = journey(page).getByRole('button', { name: 'Manage magic items' });
  await items.tap();
  await expect(page.locator('[data-panel="magic-items"]')).toBeVisible();
  await page.locator('[data-panel="magic-items"] [data-action="panel-back"]').tap();
  await expect(items).toBeFocused();
  await setup(page, 1, 'locked');
  await journey(page).getByRole('button', { name: 'Town Hall progression' }).tap();
  await expect(page.locator('[data-panel="progression"]')).toBeVisible();
  await page.locator('[data-panel="progression"] [data-action="panel-back"]').tap();
  await expect(journey(page)).toBeVisible();
  await journey(page).getByRole('button', { name: 'Close dialog' }).tap();
  await setup(page, 0, 'missing');
  await journey(page).getByRole('button', { name: 'Open the shop' }).tap();
  await expect(page.locator('.shop-strip')).toBeVisible();
  await page.locator('[data-action="close-drawer"]').tap();
  await setup(page, 0, 'building');
  await journey(page).getByRole('button', { name: 'Locate Hero Hall' }).tap();
  expect(await page.evaluate(() => window.__game.model.selected)).toBe(1004);
  for (const { width, height, insets } of [
    { width: 320, height: 568, insets: { top: 44, left: 0, right: 0, bottom: 24 } },
    { width: 568, height: 320, insets: { top: 0, left: 44, right: 44, bottom: 21 } },
  ]) {
    await page.setViewportSize({ width, height });
    await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets } as never);
    await setup(page, 480, 'active-item-unowned');
    const dialog = journey(page);
    const failures = await dialog.evaluate(
      (el, safe) =>
        Array.from(el.querySelectorAll<HTMLButtonElement | HTMLSelectElement>('button,select'))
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
          .map((btn) => btn.dataset.action || btn.id),
      insets,
    );
    expect(failures).toEqual([]);
    await jump(page, 112);
    await dialog.getByRole('button', { name: 'Close dialog' }).tap();
    await expect(dialog).toHaveCount(0);
  }
});
