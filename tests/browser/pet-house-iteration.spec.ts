import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import type { PetKind } from '../../src/game/native-hero-data';
test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  reducedMotion: 'reduce',
});
const evidence = 'output/ui-page-iterations/23-pet-house';
const heroes = ['king', 'queen', 'prince', 'warden', 'champion', 'duke'];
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
    const { HERO_KINDS, PET_KINDS, petUnlockHouse, petLevelCap } =
      await import('/src/game/native-hero-data.ts');
    const initial = structuredClone(m.state);
    window.__petHouseFixture = (houseLevel, profile = 'normal', open = true) => {
      const th =
        profile === 'locked'
          ? 13
          : houseLevel <= 4
            ? 14
            : houseLevel <= 8
              ? 15
              : houseLevel <= 10
                ? 16
                : houseLevel === 11
                  ? 17
                  : 18;
      m.state = structuredClone(initial);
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
      m.state.boosts = {};
      m.state.pets = { levels: {}, assigned: {} };
      m.state.dark = 1e7;
      m.state.gems = 1e6;
      m.state.buildings.push(makeBuilding(1004, 'herohall', 28, 20, m.maxLevel('herohall')));
      if (profile !== 'no-heroes')
        for (const k of HERO_KINDS.filter((k) => m.heroUnlocked(k)))
          if (k === 'king') m.state.king = { level: 1 };
          else m.state.heroes[k] = { level: 1 };
      if (!['missing', 'locked'].includes(profile)) {
        const b = makeBuilding(1005, 'pethouse', 28, 26, houseLevel);
        if (profile === 'building') {
          b.constructing = true;
          b.upgradeEnd = m.clock + 600000;
        }
        if (profile === 'house-upgrade') b.upgradeEnd = m.clock + 600000;
        m.state.buildings.push(b);
      }
      const unlocked = PET_KINDS.filter((k) => m.petHouse && petUnlockHouse(k) <= m.petHouse.level);
      if (profile !== 'joining')
        for (const k of unlocked)
          m.state.pets.levels[k] = profile === 'cap' ? petLevelCap(k, houseLevel) : 1;
      if (['working', 'finish-poor', 'boosted'].includes(profile) && unlocked.length) {
        const kind = unlocked.at(-1);
        m.state.pets.research = { kind, start: m.clock - 120000, end: m.clock + 3600000 };
        m.state.pets.assigned.king = kind;
        m.state.magicItems = { 'book-of-heroes': 1, 'hammer-of-heroes': 1 };
      } else m.state.magicItems = { 'hammer-of-heroes': 1 };
      if (['assigned', 'boosted'].includes(profile)) {
        const heroes = HERO_KINDS.filter((k) => m.heroProgress(k));
        unlocked.slice(0, heroes.length).forEach((k, i) => (m.state.pets.assigned[heroes[i]] = k));
        const p = m.heroProgress('queen');
        if (p) {
          p.upgradeStart = m.clock;
          p.upgradeEnd = m.clock + 600000;
        }
      }
      if (profile === 'short' || profile === 'offer') m.state.dark = 0;
      if (profile === 'offer')
        for (let i = 0; i < m.maxCount('darkstorage'); i++)
          m.state.buildings.push(
            makeBuilding(1030 + i, 'darkstorage', 4 + i * 4, 28, m.maxLevel('darkstorage')),
          );
      if (profile === 'finish-poor') m.state.gems = 0;
      if (profile === 'boosted')
        m.state.boosts = {
          heroes: { start: m.clock, end: m.clock + 3600000, applied: m.clock },
          pets: { start: m.clock, end: m.clock + 3600000, applied: m.clock },
        };
      if (profile === 'busy-builders')
        for (let i = 0; i < 2; i++) {
          const b = makeBuilding(1020 + i, 'goldmine', 6 + i * 3, 18, 1);
          b.upgradeEnd = m.clock + 600000;
          m.state.buildings.push(b);
        }
      m.selected = null;
      if (open) {
        hud.show('pets');
        hud.render();
      } else {
        scene.sync();
        hud.render();
      }
    };
  });
}
const setup = (page: Page, h: number, profile = 'normal', open = true) =>
  page.evaluate(({ h, profile, open }) => window.__petHouseFixture(h, profile, open), {
    h,
    profile,
    open,
  });
const house = (page: Page) => page.getByRole('dialog', { name: 'Pet House', exact: true });
async function jump(page: Page, kind: PetKind) {
  await house(page).getByRole('combobox', { name: 'Jump to pet' }).selectOption(kind);
  await house(page).getByRole('button', { name: 'View selected pet' }).tap();
  await expect(page.locator(`#pet-house-heading-${kind}`)).toBeFocused();
}

test('all twelve Pet House tiers and every pet state and control fit five viewports', async ({
  page,
}) => {
  test.setTimeout(150000);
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
        PET_KINDS,
        petUpgradeQuote,
        petLevelCap,
        petMaxLevel,
        PET_DISPLAY,
        HERO_KINDS,
        petUnlockHouse,
      } = await import('/src/game/native-hero-data.ts');
      const { petHouseView, petAttributes, petHouseState, petAssignmentView } =
        await import('/src/ui/pet-house.ts');
      const { formatTime } = await import('/src/game/model.ts');
      const out = [],
        cases = [];
      for (let h = 1; h <= 12; h++)
        for (const p of [
          'normal',
          'cap',
          'short',
          'working',
          'finish-poor',
          'assigned',
          'boosted',
          'busy-builders',
        ])
          cases.push([h, p]);
      cases.push(
        [1, 'locked'],
        [1, 'missing'],
        [12, 'missing'],
        [1, 'building'],
        [9, 'house-upgrade'],
        [12, 'joining'],
        [12, 'no-heroes'],
        [12, 'offer'],
      );
      for (const [h, profile] of cases) {
        window.__petHouseFixture(h, profile);
        const panel = document.querySelector<HTMLElement>('[data-panel="pets"]')!,
          body = panel.querySelector<HTMLElement>('.modal-body')!,
          controls = [],
          failures = [];
        const state = petHouseState(m);
        if (body.dataset.petHouseState !== state.state) failures.push('facility state');
        if (state.house) {
          const cards = [...body.querySelectorAll<HTMLElement>('[data-pet]')];
          if (cards.length !== 12) failures.push('pet count');
          for (const kind of PET_KINDS) {
            const card = body.querySelector<HTMLElement>(`[data-pet="${kind}"]`)!,
              view = petHouseView(m, kind);
            if (card.dataset.petState !== view.state) failures.push(`${kind} state`);
            if (!view.owned) {
              if (
                view.state === 'locked' &&
                !card.innerText.includes(`Requires Pet House ${petUnlockHouse(kind)}`)
              )
                failures.push(`${kind} locked`);
              continue;
            }
            const stats = [...card.querySelectorAll('.pet-stat-grid > div')].map((el) => [
              el.querySelector('small')?.textContent,
              el.querySelector('b')?.firstChild?.textContent?.trim(),
            ]);
            if (JSON.stringify(stats) !== JSON.stringify(petAttributes(kind, view.level)))
              failures.push(`${kind} stats`);
            const section = card.querySelector<HTMLElement>('[data-pet-research-state]')!;
            if (
              section.dataset.petResearchState !== view.state ||
              card.querySelector('[data-deployment]')?.getAttribute('data-deployment') !==
                view.deployment
            )
              failures.push(`${kind} research and deployment`);
            const direct = section.querySelector<HTMLButtonElement>(
              `[data-action="pet-research:${kind}"]`,
            );
            if (view.state === 'working') {
              const finish = section.querySelector<HTMLButtonElement>('[data-action="pet-finish"]');
              if (!finish || finish.disabled === view.canFinish)
                failures.push(`${kind} finish eligibility`);
            } else if (view.state === 'capped') {
              if (!section.innerText.includes(`Pet House to level ${view.nextGate}`))
                failures.push(`${kind} cap`);
            } else if (view.state === 'busy') {
              if (direct || !section.innerText.includes(PET_DISPLAY[view.research.kind]))
                failures.push(`${kind} busy`);
            } else if (view.quote && view.level < view.cap) {
              if (
                !direct ||
                direct.disabled === view.canResearch ||
                !section.innerText.includes(view.quote.cost.toLocaleString('en-US')) ||
                !section.innerText.includes(formatTime(view.quote.seconds))
              )
                failures.push(`${kind} quote`);
              if (
                !!section.querySelector(`[data-action="pet-resource-review:${kind}"]`) !==
                view.canReview
              )
                failures.push(`${kind} shortfall`);
            }
            for (const hero of HERO_KINDS.filter((h) => m.heroProgress(h))) {
              const assign = card.querySelector<HTMLButtonElement>(
                  `[data-action="pet-assign:${kind},${hero}"]`,
                ),
                target = petAssignmentView(m, kind, hero);
              if (
                !assign ||
                assign.disabled === target.canAssign ||
                (target.replaced && !assign.innerText.includes(target.replaced))
              )
                failures.push(`${kind} ${hero} assignment`);
            }
          }
        }
        if (
          body.scrollWidth > body.clientWidth + 2 ||
          /\b(?:NaN|undefined|Infinity)\b/.test(body.innerText)
        )
          failures.push('body overflow/value');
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
          h,
          profile,
          failures,
          controls,
          cards: body.querySelectorAll('[data-pet]').length,
        });
        hud.closePanel();
      }
      return out;
    });
    for (const s of samples)
      expect(s.failures, `${s.h} ${s.profile} ${width}×${height}`).toEqual([]);
    audit.push({ width, height, samples });
  }
  mkdirSync(evidence, { recursive: true });
  writeFileSync(`${evidence}/regression-audit.json`, JSON.stringify(audit, null, 2));
});

test('every pet jump, all hero assignments, research, gem finish, book and hammer target the named pet', async ({
  page,
}) => {
  test.setTimeout(180000);
  await boot(page);
  await setup(page, 12, 'busy-builders');
  const kinds = await page.evaluate(async () => {
    const { PET_KINDS } = await import('/src/game/native-hero-data.ts');
    return PET_KINDS;
  });
  for (const kind of kinds) {
    await jump(page, kind);
    const card = house(page).locator(`[data-pet="${kind}"]`);
    const other = kinds.find((k) => k !== kind);
    await page.evaluate((other) => {
      const { model: m, hud } = window.__game;
      m.assignPet('king', other);
      m.state.magicItems = { 'book-of-heroes': 1, 'hammer-of-heroes': 1 };
      m.state.dark = 1e7;
      hud.render();
    }, other);
    await expect(card.locator(`[data-action="pet-assign:${kind},king"]`)).toContainText('Replace');
    for (const hero of heroes) {
      await card.locator(`[data-action="pet-assign:${kind},${hero}"]`).tap();
      expect(
        await page.evaluate(
          ({ hero, kind }) => ({
            target: window.__game.model.petProgress.assigned[hero],
            matching: Object.values(window.__game.model.petProgress.assigned).filter(
              (p) => p === kind,
            ).length,
          }),
          { hero, kind },
        ),
      ).toEqual({ target: kind, matching: 1 });
      await expect(page.locator(`#pet-house-heading-${kind}`)).toBeFocused();
    }
    await card.locator(`[data-action="pet-assign:${kind},none"]`).tap();
    expect(
      await page.evaluate(
        (kind) => Object.values(window.__game.model.petProgress.assigned).includes(kind),
        kind,
      ),
    ).toBe(false);
    const q = await page.evaluate(async (kind) => {
      const { model: m } = window.__game;
      const { petUpgradeQuote } = await import('/src/game/native-hero-data.ts');
      return {
        quote: petUpgradeQuote(kind, m.petProgress.levels[kind]),
        dark: m.state.dark,
        busy: m.busy,
      };
    }, kind);
    const research = card.locator(`[data-action="pet-research:${kind}"]`);
    await research.tap();
    await expect(card.locator('[data-pet-timer]')).toBeVisible();
    expect(
      await page.evaluate(() => ({
        research: window.__game.model.petProgress.research?.kind,
        busy: window.__game.model.busy,
        dark: window.__game.model.state.dark,
      })),
    ).toEqual({ research: kind, busy: q.busy, dark: q.dark - q.quote.cost });
    await house(page).getByRole('button', { name: 'View research' }).tap();
    await expect(card.locator('[data-action="pet-finish"]')).toBeFocused();
    await card.locator('[data-action="pet-finish"]').tap();
    await expect(research).toBeFocused();
    await expect(card).toContainText('Level 2');
    await research.tap();
    await card.locator('[data-action="book-pet"]').tap();
    await expect(card).toContainText('Level 3');
    await card.locator(`[data-action="hammer-pet:${kind}"]`).tap();
    await expect(card).toContainText('Level 4');
  }
  await house(page).getByRole('button', { name: 'Close dialog' }).tap();
  await expect(house(page)).toHaveCount(0);
});

test('research offers update live, return after cancel or payment, and reject stale occupied slots', async ({
  page,
}) => {
  await boot(page);
  await setup(page, 12, 'offer');
  await jump(page, 'lassi');
  const card = house(page).locator('[data-pet="lassi"]'),
    direct = card.locator('[data-action="pet-research:lassi"]'),
    review = card.locator('[data-action="pet-resource-review:lassi"]'),
    offer = page.locator('[data-panel="shortfall"]');
  const q = await page.evaluate(async () => {
    const { petUpgradeQuote } = await import('/src/game/native-hero-data.ts');
    return { quote: petUpgradeQuote('lassi', 1), gems: window.__game.model.state.gems };
  });
  await expect(direct).toBeDisabled();
  await expect(review).toBeEnabled();
  const node = await direct.elementHandle();
  await page.evaluate((cost) => {
    const { model: m, hud } = window.__game;
    m.state.dark = cost;
    hud.updateLive();
  }, q.quote.cost);
  await expect(direct).toBeEnabled();
  await expect(review).toHaveCount(0);
  expect(await node!.evaluate((el) => el.isConnected)).toBe(true);
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.dark = 0;
    hud.updateLive();
  });
  await review.tap();
  await expect(offer).toBeVisible();
  await offer.getByRole('button', { name: 'Close dialog' }).tap();
  await expect(review).toBeFocused();
  await review.tap();
  await page.evaluate(() => {
    const { model: m } = window.__game;
    m.state.pets.research = { kind: 'owl', start: m.clock, end: m.clock + 600000 };
  });
  await offer.locator('[data-action="shortfall-buy"]').tap();
  await expect(house(page)).toBeVisible();
  expect(await page.evaluate(() => window.__game.model.state.gems)).toBe(q.gems);
  await expect(card).toContainText('Electro Owl is already researching');
  const hammer = card.locator('[data-action="hammer-pet:lassi"]');
  await hammer.tap();
  expect(
    await page.evaluate(() => ({
      level: window.__game.model.petProgress.levels.lassi,
      job: window.__game.model.petProgress.research?.kind,
    })),
  ).toEqual({ level: 2, job: 'owl' });
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    delete m.state.pets.research;
    m.state.pets.levels.lassi = 1;
    hud.render();
  });
  await review.tap();
  await offer.locator('[data-action="shortfall-buy"]').tap();
  await expect(card.locator('[data-pet-timer]')).toBeVisible();
  const finish = card.locator('[data-action="pet-finish"]');
  await expect(finish).toBeFocused();
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.gems = 0;
    hud.updateLive();
  });
  await expect(finish).toBeDisabled();
  await expect(page.locator('#pet-house-heading-lassi')).toBeFocused();
});

test('missing and constructing facilities, hero return path and safe-area roster controls work', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'CDP safe areas');
  const cdp = await page.context().newCDPSession(page);
  await boot(page);
  await setup(page, 1, 'missing');
  await house(page).getByRole('button', { name: 'Open the shop' }).tap();
  await expect(page.locator('.shop-strip')).toBeVisible();
  await page.locator('[data-action="close-drawer"]').tap();
  await setup(page, 1, 'building');
  await house(page).getByRole('button', { name: 'Locate Pet House' }).tap();
  expect(await page.evaluate(() => window.__game.model.selected)).toBe(1005);
  for (const { width, height, insets } of [
    { width: 320, height: 568, insets: { top: 44, left: 0, right: 0, bottom: 24 } },
    { width: 568, height: 320, insets: { top: 0, left: 44, right: 44, bottom: 21 } },
  ]) {
    await page.setViewportSize({ width, height });
    await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets } as never);
    await setup(page, 12, 'boosted');
    const dialog = house(page);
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
    await jump(page, 'crow');
    await dialog.getByRole('button', { name: 'Close dialog' }).tap();
    await expect(dialog).toHaveCount(0);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await setup(page, 12, 'normal', false);
  await page.evaluate(() => window.__game.hud.show('heroes'));
  const launcher = page.locator('[data-hero="duke"] [data-action="pets"]');
  await launcher.tap();
  await expect(house(page)).toBeVisible();
  await jump(page, 'phoenix');
  await house(page).getByRole('button', { name: 'Back to Hero Hall' }).tap();
  await expect(launcher).toBeFocused();
});
