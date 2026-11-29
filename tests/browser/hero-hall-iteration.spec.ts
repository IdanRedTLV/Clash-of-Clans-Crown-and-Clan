import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import type { HeroKind } from '../../src/game/native-hero-data';
test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  reducedMotion: 'reduce',
});
const evidence = 'output/ui-page-iterations/21-hero-hall';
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
    const { HERO_KINDS } = await import('/src/game/native-hero-data.ts');
    const initial = structuredClone(m.state);
    window.__heroHallFixture = (th, profile = 'normal', open = true) => {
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
      m.state.pets = { levels: {}, assigned: {} };
      m.state.magicItems = {};
      m.state.boosts = {};
      m.state.wardenMode = 'ground';
      m.state.gold = m.state.elixir = 1e9;
      m.state.dark = 1e7;
      m.state.gems = 1e6;
      const max = m.maxLevel('herohall');
      if (max && profile !== 'missing') {
        const hall = makeBuilding(1004, 'herohall', 28, 20, profile === 'hall-low' ? 1 : max);
        if (profile === 'constructing') {
          hall.level = 1;
          hall.constructing = true;
          hall.upgradeEnd = m.clock + 600000;
        }
        if (profile === 'hall-upgrade' && max > 1) {
          hall.level = max - 1;
          hall.upgradeEnd = m.clock + 600000;
        }
        m.state.buildings.push(hall);
      }
      if (m.heroHall && profile !== 'joining')
        for (const kind of HERO_KINDS.filter((k) => m.heroUnlocked(k))) {
          const p = {
            level:
              profile === 'cap' ? (kind === 'king' ? m.heroMaxLevel : m.heroLevelMax(kind)) : 1,
          };
          if (kind === 'king') m.state.king = p;
          else m.state.heroes[kind] = p;
          if (
            ['working', 'finish-short', 'cancel'].includes(profile) &&
            (kind === 'king' ? m.heroMaxLevel : m.heroLevelMax(kind)) > 1
          ) {
            p.upgradeStart = m.clock;
            p.upgradeEnd = m.clock + 3600000;
          }
        }
      if (['short', 'offer'].includes(profile)) m.state.gold = m.state.elixir = m.state.dark = 0;
      if (profile === 'offer')
        for (const kind of ['goldstorage', 'elixirstorage', 'darkstorage'])
          for (let i = 0; i < m.maxCount(kind); i++)
            m.state.buildings.push(
              makeBuilding(1100 + m.state.buildings.length, kind, 4 + i * 4, 28, m.maxLevel(kind)),
            );
      if (profile === 'busy')
        for (let i = 0; i < 2; i++) {
          const b = makeBuilding(1020 + i, 'goldmine', 6 + i * 3, 18, 1);
          b.upgradeEnd = m.clock + 600000;
          m.state.buildings.push(b);
        }
      if (profile === 'finish-short') m.state.gems = 0;
      m.state.magicItems = ['working', 'finish-short', 'cancel'].includes(profile)
        ? { 'book-of-heroes': 1 }
        : { 'hammer-of-heroes': 1 };
      if (profile === 'boosted') {
        m.state.boosts = { heroes: { start: m.clock, end: m.clock + 3600000, applied: m.clock } };
        m.state.wardenMode = 'air';
        if (m.maxLevel('pethouse')) {
          m.state.buildings.push(makeBuilding(1005, 'pethouse', 32, 20, m.maxLevel('pethouse')));
          m.state.pets = { levels: { lassi: 1 }, assigned: { king: 'lassi' } };
        }
      }
      m.selected = null;
      if (open) {
        hud.show('heroes');
        hud.heroCancelConfirm = profile === 'cancel' ? 'king' : null;
        hud.render();
      } else {
        scene.sync();
        hud.render();
      }
    };
  });
}
const setup = (page: Page, th: number, profile = 'normal', open = true) =>
  page.evaluate(({ th, profile, open }) => window.__heroHallFixture(th, profile, open), {
    th,
    profile,
    open,
  });
const hall = (page: Page) => page.getByRole('dialog', { name: 'Hero Hall', exact: true });
async function jump(page: Page, kind: HeroKind) {
  await hall(page).getByRole('combobox', { name: 'Jump to hero' }).selectOption(kind);
  await hall(page).getByRole('button', { name: 'View selected hero' }).tap();
  await expect(page.locator(`#hero-hall-heading-${kind}`)).toBeFocused();
}

test('all Town Hall tiers, roster states, quotes and Hero Hall controls fit five viewports', async ({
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
      const { HERO_KINDS, heroUnlockHall, heroUnlockTownHall } =
        await import('/src/game/native-hero-data.ts');
      const { heroHallState, heroHallUpgradeView } = await import('/src/ui/hero-hall.ts');
      const { formatTime } = await import('/src/game/model.ts');
      const out = [],
        cases = [];
      for (let th = 1; th <= 18; th++) {
        cases.push([th, 'normal']);
        if (th >= 4)
          for (const p of ['cap', 'short', 'busy', 'working', 'finish-short', 'boosted', 'cancel'])
            cases.push([th, p]);
      }
      cases.push(
        [4, 'missing'],
        [18, 'missing'],
        [4, 'constructing'],
        [18, 'hall-low'],
        [18, 'hall-upgrade'],
        [18, 'joining'],
        [18, 'offer'],
      );
      for (const [th, profile] of cases) {
        window.__heroHallFixture(th, profile);
        const panel = document.querySelector<HTMLElement>('[data-panel="heroes"]')!,
          body = panel.querySelector<HTMLElement>('.modal-body')!,
          controls = [],
          failures = [];
        const state = heroHallState(m);
        if (body.dataset.hallState !== state.state) failures.push('Hall state');
        if (state.hall) {
          const cards = [...body.querySelectorAll<HTMLElement>('[data-hero]')];
          if (cards.length !== 6) failures.push('roster count');
          const ready = m.heroSetups();
          if (
            body.querySelectorAll('[data-hero-hall-slot]').length !== m.heroSlotCount ||
            body.querySelectorAll('[data-slot-state="ready"]').length !== ready.length
          )
            failures.push('slot readiness');
          for (const kind of HERO_KINDS) {
            const card = body.querySelector<HTMLElement>(`[data-hero="${kind}"]`)!,
              view = heroHallUpgradeView(m, kind);
            if (!m.heroUnlocked(kind)) {
              if (
                card.dataset.heroRosterState !== 'locked' ||
                !card.innerText.includes(
                  `Town Hall ${heroUnlockTownHall(kind)} and Hero Hall ${heroUnlockHall(kind)}`,
                )
              )
                failures.push(`${kind} gate`);
              continue;
            }
            if (!view) {
              if (card.dataset.heroRosterState !== 'joining') failures.push(`${kind} joining`);
              continue;
            }
            const upgrade = card.querySelector<HTMLElement>('[data-hero-upgrade-state]')!;
            if (upgrade.dataset.heroUpgradeState !== view.state) failures.push(`${kind} state`);
            if (
              view.state === 'capped' &&
              view.missingGates.some((g) => !upgrade.innerText.includes(g)) &&
              !(kind === 'king' && m.townhallLevel < 7)
            )
              failures.push(`${kind} cap`);
            if (view.state === 'working') {
              const btn = upgrade.querySelector<HTMLButtonElement>(
                `[data-action="hero-finish:${kind}"]`,
              );
              if (
                !btn ||
                btn.disabled === view.canFinish ||
                !btn.innerText.includes(String(view.finishCost))
              )
                failures.push(`${kind} finish`);
            } else if (!view.capped && view.quote) {
              const btn = upgrade.querySelector<HTMLButtonElement>(
                `[data-action="hero-upgrade:${kind}"]`,
              );
              if (
                !btn ||
                btn.disabled === view.canUpgrade ||
                !upgrade.innerText.includes(view.quote.cost.toLocaleString('en-US')) ||
                !upgrade.innerText.includes(formatTime(view.quote.seconds))
              )
                failures.push(`${kind} quote`);
            }
          }
        }
        if (body.scrollWidth > body.clientWidth + 2) failures.push('body overflow');
        for (const el of panel.querySelectorAll<HTMLButtonElement | HTMLSelectElement>(
          'button,select',
        )) {
          el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          const r = el.getBoundingClientRect(),
            p = panel.getBoundingClientRect();
          const good =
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
          th,
          profile,
          failures,
          controls,
          cards: body.querySelectorAll('[data-hero]').length,
        });
        hud.closePanel();
      }
      return out;
    });
    for (const s of samples)
      expect(s.failures, `${s.th} ${s.profile} ${width}×${height}`).toEqual([]);
    audit.push({ width, height, samples });
  }
  mkdirSync(evidence, { recursive: true });
  writeFileSync(`${evidence}/regression-audit.json`, JSON.stringify(audit, null, 2));
});

test('every hero jump, upgrade, cancellation, book, gem finish, hammer and equipment link operates on the named hero', async ({
  page,
}) => {
  test.setTimeout(150000);
  await boot(page);
  await setup(page, 18);
  for (const kind of kinds) {
    await jump(page, kind);
    const card = hall(page).locator(`[data-hero="${kind}"]`);
    const quote = await page.evaluate(async (kind) => {
      const { model: m } = window.__game;
      const { heroHallUpgradeView } = await import('/src/ui/hero-hall.ts');
      const v = heroHallUpgradeView(m, kind)!;
      m.state.magicItems = { 'book-of-heroes': 1, 'hammer-of-heroes': 1 };
      window.__game.hud.render();
      return { quote: v.quote, balance: v.balance, level: v.hero.level };
    }, kind);
    const upgrade = card.locator(`[data-action="hero-upgrade:${kind}"]`);
    await upgrade.tap();
    await expect(card.locator(`[data-hero-timer="${kind}"]`)).toBeVisible();
    expect(await page.evaluate((r) => window.__game.model.state[r], quote.quote.resource)).toBe(
      quote.balance - quote.quote.cost,
    );
    await card.getByRole('button', { name: 'Cancel upgrade', exact: true }).tap();
    await card.getByRole('button', { name: 'Keep upgrading', exact: true }).tap();
    await expect(card.getByRole('button', { name: 'Cancel upgrade', exact: true })).toBeFocused();
    await card.getByRole('button', { name: 'Cancel upgrade', exact: true }).tap();
    await card.getByRole('button', { name: 'Confirm cancellation', exact: true }).tap();
    await expect(upgrade).toBeFocused();
    await upgrade.tap();
    await card.locator(`[data-action="book-hero:${kind}"]`).tap();
    await expect(card).toContainText(`Level ${quote.level + 1}`);
    await upgrade.tap();
    await card.locator(`[data-action="hero-finish:${kind}"]`).tap();
    await expect(card).toContainText(`Level ${quote.level + 2}`);
    await card.locator(`[data-action="hammer-hero:${kind}"]`).tap();
    await expect(card).toContainText(`Level ${quote.level + 3}`);
    const equipment = card.getByRole('button', { name: 'View equipment', exact: true });
    for (let i = 0; i < (await equipment.count()); i++) {
      await equipment.nth(i).tap();
      await expect(page.locator('[data-panel="blacksmith"]')).toBeVisible();
      await page.getByRole('button', { name: 'Back to Hero Hall', exact: true }).tap();
      await expect(equipment.nth(i)).toBeFocused();
    }
    const pet = card.getByRole('button', { name: 'Manage pets', exact: true });
    await pet.tap();
    await expect(page.locator('[data-panel="pets"]')).toBeVisible();
    await page.getByRole('button', { name: 'Back to Hero Hall', exact: true }).tap();
    await expect(pet).toBeFocused();
  }
});

test('live quote and gem offer preserve hero identity and reject a stale payment', async ({
  page,
}) => {
  await boot(page);
  await setup(page, 18, 'offer');
  await jump(page, 'warden');
  const card = hall(page).locator('[data-hero="warden"]'),
    upgrade = card.locator('[data-action="hero-upgrade:warden"]');
  await expect(upgrade).toContainText('Review missing resources');
  const quote = await page.evaluate(async () => {
    const { model: m } = window.__game;
    const { heroUpgradeQuote } = await import('/src/game/native-hero-data.ts');
    return { q: heroUpgradeQuote('warden', 1), gems: m.state.gems };
  });
  await upgrade.focus();
  const node = await upgrade.elementHandle();
  await page.evaluate((cost) => {
    const { model: m, hud } = window.__game;
    m.state.elixir = cost;
    hud.updateLive();
  }, quote.q.cost);
  await expect(upgrade).toContainText('Upgrade to 2');
  expect(await node!.evaluate((el) => el.isConnected)).toBe(true);
  await expect(upgrade).toBeFocused();
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.state.elixir = 0;
    hud.updateLive();
  });
  await upgrade.tap();
  const offer = page.locator('[data-panel="shortfall"]');
  await expect(offer).toBeVisible();
  await offer.getByRole('button', { name: 'Close dialog' }).tap();
  await expect(upgrade).toBeFocused();
  await upgrade.tap();
  await page.evaluate(() => {
    const { model: m } = window.__game;
    m.heroProgress('warden').level = 2;
  });
  await offer.locator('[data-action="shortfall-buy"]').tap();
  await expect(hall(page)).toBeVisible();
  expect(await page.evaluate(() => window.__game.model.state.gems)).toBe(quote.gems);
  expect(
    await page.evaluate(() => window.__game.model.heroProgress('warden').upgradeEnd),
  ).toBeUndefined();
  await page.evaluate(() => {
    const { model: m, hud } = window.__game;
    m.heroProgress('warden').level = 1;
    hud.render();
  });
  await upgrade.tap();
  await offer.locator('[data-action="shortfall-buy"]').tap();
  await expect(hall(page)).toBeVisible();
  await expect(card.locator('[data-hero-timer="warden"]')).toBeVisible();
  await expect(card.locator('[data-action="hero-finish:warden"]')).toBeFocused();
  expect(await page.evaluate(() => window.__game.model.state.elixir)).toBe(0);
});

test('every hero swap uses the named slot and practice deploys the selected ready lineup', async ({
  page,
}) => {
  await boot(page);
  await setup(page, 18);
  for (const kind of kinds) {
    const previous = kinds.filter((k) => k !== kind).slice(0, 4);
    await page.evaluate((lineup) => {
      const { model: m, hud } = window.__game;
      m.setHeroLineup(lineup);
      hud.render();
    }, previous);
    await jump(page, kind);
    await hall(page).locator(`[data-action="hero-lineup:${kind}"]`).tap();
    expect(await page.evaluate(() => window.__game.model.heroLineup)).toEqual([
      ...previous.slice(0, 3),
      kind,
    ]);
    await expect(page.locator(`#hero-hall-heading-${kind}`)).toBeFocused();
  }
  const lineup = await page.evaluate(async () => {
    const { model: m, hud } = window.__game;
    const { emptyArmy, emptySpells } = await import('/src/game/army.ts');
    m.state.army = emptyArmy();
    m.state.spells = emptySpells();
    m.state.queue = [];
    m.state.spellQueue = [];
    hud.render();
    return m.heroSetups().map((h) => h.kind);
  });
  await hall(page).getByRole('button', { name: 'Practice with this army' }).tap();
  await expect(hall(page)).toHaveCount(0);
  expect(
    await page.evaluate(() => ({
      practice: window.__game.model.battle?.practice,
      lineup: window.__game.model.battle?.nativeHeroes?.map((h) => h.kind),
    })),
  ).toEqual({ practice: true, lineup });
});

test('missing and under-construction Hall actions and safe-area roster navigation are reachable', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'CDP safe area simulation');
  const cdp = await page.context().newCDPSession(page);
  await boot(page);
  await setup(page, 4, 'missing');
  await hall(page).getByRole('button', { name: 'Open the shop' }).tap();
  await expect(page.locator('.shop-strip')).toBeVisible();
  await page.locator('[data-action="close-drawer"]').tap();
  await setup(page, 4, 'constructing');
  await hall(page).getByRole('button', { name: 'Locate Hero Hall' }).tap();
  expect(await page.evaluate(() => window.__game.model.selected)).toBe(1004);
  for (const { width, height, insets } of [
    { width: 320, height: 568, insets: { top: 44, left: 0, right: 0, bottom: 24 } },
    { width: 568, height: 320, insets: { top: 0, left: 44, right: 44, bottom: 21 } },
  ]) {
    await page.setViewportSize({ width, height });
    await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets } as never);
    await setup(page, 18, 'boosted');
    const dialog = hall(page);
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
    await jump(page, 'duke');
    await dialog.getByRole('button', { name: 'Close dialog' }).tap();
    await expect(dialog).toHaveCount(0);
  }
});
