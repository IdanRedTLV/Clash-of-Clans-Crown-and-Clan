import { describe, expect, it } from 'vitest';
import { GameModel, makeBuilding } from '../src/game/model';
import { BUILDINGS, maxTroopLevel, TROOP_KEYS, type BuildingKind } from '../src/game/data';
import { mergeInputs } from '../src/game/native-merges';
import { resourceGems, type GemResource } from '../src/game/gem-costs';
import { reviewShortfall, shortfallReviewView, shortfallNumber } from '../src/ui/shortfall-review';

function village(th = 18) {
  const m = new GameModel();
  m.state.buildings = [makeBuilding(1, 'townhall', 20, 20, th), makeBuilding(2, 'builder', 2, 2)];
  m.state.nextId = 100;
  m.state.gold = m.state.elixir = m.state.dark = 0;
  m.state.gems = 100_000;
  m.state.king = undefined;
  m.state.heroes = {};
  m.state.heroLineup = [];
  m.state.pets = undefined;
  m.state.obstacles = [];
  m.state.decorations = [];
  const add = (kind: BuildingKind, level = 1) => {
    const b = makeBuilding(
      m.state.nextId++,
      kind,
      4 + (m.state.buildings.length % 8) * 4,
      28,
      level,
    );
    m.state.buildings.push(b);
    return b;
  };
  for (const kind of ['goldstorage', 'elixirstorage', 'darkstorage'] as const)
    for (let i = 0; i < m.maxCount(kind); i++) add(kind, m.maxLevel(kind));
  return { m, add };
}

type Route = {
  name: string;
  fixture: () => {
    m: GameModel;
    launch: () => unknown;
    invalidate: () => void;
    done: () => boolean;
    placement?: boolean;
  };
};
const routes: Route[] = [
  {
    name: 'building placement',
    fixture: () => {
      const { m, add } = village();
      return {
        m,
        launch: () => m.beginBuild('cannon'),
        invalidate: () => {
          add('cannon');
        },
        done: () => m.placement === 'cannon',
        placement: true,
      };
    },
  },
  {
    name: 'decoration placement',
    fixture: () => {
      const { m } = village();
      return {
        m,
        launch: () => m.beginDecoration('torch'),
        invalidate: () => {
          m.state.decorations = [1, 2, 3, 4].map((id) => ({ id, kind: 'torch', x: id * 2, y: 0 }));
        },
        done: () => m.decorationPlacement === 'torch',
        placement: true,
      };
    },
  },
  {
    name: 'obstacle clearing',
    fixture: () => {
      const { m } = village();
      const obstacle = { id: 500, kind: 'pine-tree', x: 2, y: 2 };
      m.state.obstacles = [obstacle];
      return {
        m,
        launch: () => m.removeObstacle(500),
        invalidate: () => {
          m.state.obstacles = [];
        },
        done: () => !!m.obstacles[0]?.removeEnd,
      };
    },
  },
  {
    name: 'building upgrade',
    fixture: () => {
      const { m, add } = village();
      const b = add('cannon');
      return {
        m,
        launch: () => m.upgrade(b.id),
        invalidate: () => {
          b.level++;
        },
        done: () => !!b.upgradeEnd,
      };
    },
  },
  {
    name: 'wall upgrade',
    fixture: () => {
      const { m, add } = village();
      const b = add('wall');
      return {
        m,
        launch: () => m.upgradeWalls([b.id], 'gold'),
        invalidate: () => {
          b.level++;
        },
        done: () => b.level === 2,
      };
    },
  },
  {
    name: 'gear-up',
    fixture: () => {
      const { m, add } = village(12);
      const b = add('cannon', 10);
      return {
        m,
        launch: () => m.gearUp(b.id),
        invalidate: () => {
          b.geared = true;
        },
        done: () => b.improving === 'gearup' && !!b.upgradeEnd,
      };
    },
  },
  {
    name: 'research',
    fixture: () => {
      const { m, add } = village();
      add('laboratory', m.maxLevel('laboratory'));
      add('barracks', m.maxLevel('barracks'));
      return {
        m,
        launch: () => m.research('swordsman'),
        invalidate: () => {
          m.state.research = { kind: 'archer', end: m.clock + 60000 };
        },
        done: () => m.state.research?.kind === 'swordsman',
      };
    },
  },
  {
    name: 'defense merge',
    fixture: () => {
      const { m, add } = village();
      const pair = mergeInputs('ricochetcannon').map((input) => {
        const b = add(input.kind, input.level);
        b.geared = input.geared || undefined;
        return b;
      });
      const ids = pair.map((b) => b.id);
      return {
        m,
        launch: () => m.merge('ricochetcannon', ids[0], ids),
        invalidate: () => {
          pair[1].upgradeEnd = m.clock + 60000;
        },
        done: () =>
          m.state.buildings.some((b) => b.kind === 'ricochetcannon' && b.constructing) &&
          !m.state.buildings.some((b) => ids.includes(b.id)),
      };
    },
  },
  {
    name: 'Crafted Defense module',
    fixture: () => {
      const { m, add } = village();
      const b = add('craftingstation');
      return {
        m,
        launch: () => m.upgradeCraftedModule(b.id, 'candle', 0),
        invalidate: () => {
          b.craftedModules = { candle: [2, 1, 1] };
        },
        done: () => b.moduleUpgrade?.kind === 'candle' && !!b.upgradeEnd,
      };
    },
  },
  {
    name: 'Guardian upgrade',
    fixture: () => {
      const { m } = village();
      const th = m.townhall!;
      return {
        m,
        launch: () => m.upgradeGuardian(),
        invalidate: () => {
          th.guardian = 'logger';
        },
        done: () => th.improving === 'guardian' && !!th.upgradeEnd,
      };
    },
  },
  {
    name: 'supercharge',
    fixture: () => {
      const { m, add } = village();
      const b = add('scattershot', BUILDINGS.scattershot.maxLevel);
      return {
        m,
        launch: () => m.supercharge(b.id),
        invalidate: () => {
          b.supercharge = 1;
        },
        done: () => b.improving === 'supercharge' && !!b.upgradeEnd,
      };
    },
  },
  {
    name: 'Town Hall weapon upgrade',
    fixture: () => {
      const { m } = village(17);
      const th = m.townhall!;
      return {
        m,
        launch: () => m.upgradeTownHallWeapon(th.id),
        invalidate: () => {
          th.weaponLevel = 2;
        },
        done: () => th.improving === 'weapon' && !!th.upgradeEnd,
      };
    },
  },
  {
    name: 'Super Troop boost',
    fixture: () => {
      const { m } = village();
      m.state.troopLevels = Object.fromEntries(
        TROOP_KEYS.map((k) => [k, maxTroopLevel(k)]),
      ) as typeof m.state.troopLevels;
      return {
        m,
        launch: () => m.boostSuperTroop('superbarbarian'),
        invalidate: () => {
          m.state.superBoosts = { superbarbarian: m.clock + 60000 };
        },
        done: () => !!m.state.superBoosts?.superbarbarian,
      };
    },
  },
  {
    name: 'hero upgrade',
    fixture: () => {
      const { m, add } = village();
      add('herohall', m.maxLevel('herohall'));
      m.state.heroes = { warden: { level: 1 } };
      return {
        m,
        launch: () => m.upgradeRosterHero('warden'),
        invalidate: () => {
          m.heroProgress('warden')!.level++;
        },
        done: () => !!m.heroProgress('warden')?.upgradeEnd,
      };
    },
  },
  {
    name: 'pet research',
    fixture: () => {
      const { m, add } = village();
      add('pethouse', m.maxLevel('pethouse'));
      m.state.pets = { levels: { lassi: 1 }, assigned: {} };
      return {
        m,
        launch: () => m.researchPet('lassi'),
        invalidate: () => {
          m.state.pets!.levels.lassi = 2;
        },
        done: () => m.petProgress.research?.kind === 'lassi',
      };
    },
  },
];

describe('every resource offer route preserves its action and payment', () => {
  for (const route of routes) {
    it(`${route.name}: review, decline, confirm once`, () => {
      const { m, launch, done, placement } = route.fixture();
      const before = structuredClone(m.state);
      launch();
      const review = reviewShortfall(m)!;
      expect(review?.request.subject).toBeTruthy();
      const view = shortfallReviewView(m, review)!;
      expect(view.state).toBe('ready');
      expect(view.offer.missing).toBe(review.request.cost);
      expect(view.offer.gems).toBe(resourceGems(view.request.resource, view.offer.missing));
      expect(done()).toBe(false);
      m.dismissShortfall();
      expect(m.state).toEqual(before);
      launch();
      const final = reviewShortfall(m)!;
      expect(m.buyShortfall(final)).toBe(true);
      expect(done()).toBe(true);
      expect(m.state.gems).toBe(before.gems - final.gems);
      expect(m.state[final.request.resource]).toBe(placement ? final.request.cost : 0);
      expect(m.shortfall).toBeNull();
      expect(m.buyShortfall(final)).toBe(false);
      expect(m.state.gems).toBe(before.gems - final.gems);
    });
    it(`${route.name}: changed action fails without any debit`, () => {
      const { m, launch, invalidate } = route.fixture();
      launch();
      const review = reviewShortfall(m)!;
      expect(review).not.toBeNull();
      invalidate();
      const before = structuredClone(m.state);
      expect(shortfallReviewView(m, review)?.state).toBe('invalid');
      expect(m.buyShortfall(review)).toBe(false);
      expect(m.state).toEqual(before);
    });
  }
});

describe('shortfall live quotes', () => {
  for (const resource of ['gold', 'elixir', 'dark'] as const) {
    for (const [amount, next] of [
      [1000, 999],
      [1000, 500],
      [500, 1000],
      [1000, 0],
      [1, 0.5],
    ]) {
      it(`${resource} ${amount} to ${next}: rejects changed amounts even at the same gem price`, () => {
        const { m } = village();
        const cost = 1000;
        m.state[resource] = cost - amount;
        let retried = 0;
        m.shortfall = {
          resource,
          cost,
          retry: () => {
            retried++;
            m.state[resource] -= cost;
          },
        };
        const reviewed = reviewShortfall(m)!;
        m.state[resource] = cost - next;
        const before = structuredClone(m.state);
        const view = shortfallReviewView(m, reviewed)!;
        expect(view).toMatchObject({
          state: 'changed',
          changed: true,
          offer: { missing: next, gems: resourceGems(resource, next) },
        });
        expect(m.buyShortfall(reviewed)).toBe(false);
        expect(m.state).toEqual(before);
        expect(retried).toBe(0);
        const updated = reviewShortfall(m)!;
        expect(shortfallReviewView(m, updated)?.state).toBe(next ? 'ready' : 'funded');
        expect(m.buyShortfall(updated)).toBe(true);
        expect(m.state.gems).toBe(before.gems - updated.gems);
        expect(retried).toBe(1);
        expect(m.state[resource]).toBe(0);
      });
    }
  }
  it('rejects the same-priced replacement request and any lost storage availability', () => {
    const { m } = village();
    const resource: GemResource = 'gold',
      cost = m.resourceCap(resource);
    m.shortfall = {
      resource,
      cost,
      retry: () => {
        throw Error('unexpected retry');
      },
    };
    const initial = reviewShortfall(m)!;
    m.shortfall = { ...initial.request };
    const before = structuredClone(m.state);
    expect(shortfallReviewView(m, initial)?.state).toBe('invalid');
    expect(m.buyShortfall(initial)).toBe(false);
    expect(m.state).toEqual(before);
    const next = reviewShortfall(m)!;
    m.state.buildings = m.state.buildings.filter((b) => b.kind !== 'goldstorage');
    expect(shortfallReviewView(m, next)?.issue).toContain('storages');
    expect(m.buyShortfall(next)).toBe(false);
    expect(m.state.gems).toBe(before.gems);
    expect(shortfallNumber(0.5)).toBe('0.5');
  });
  it('refuses an outstanding offer during a battle and represents an empty selection safely', () => {
    const { m, add } = village();
    const cannon = add('cannon');
    expect(reviewShortfall(m)).toBeNull();
    m.upgrade(cannon.id);
    const review = reviewShortfall(m)!;
    m.startBattle(0, true);
    expect(m.battle).not.toBeNull();
    const before = structuredClone(m.state);
    expect(shortfallReviewView(m, review)?.issue).toContain('Return to your village');
    expect(m.buyShortfall(review)).toBe(false);
    expect(m.state).toEqual(before);
    expect(cannon.upgradeEnd).toBeUndefined();
  });
  it('updates wallet eligibility, distinguishes exact gems from a shortage and keeps the review', () => {
    const { m } = village();
    m.shortfall = {
      resource: 'dark',
      cost: 100,
      retry: () => {
        m.state.dark -= 100;
      },
    };
    const review = reviewShortfall(m)!;
    m.state.gems = review.gems - 1;
    expect(shortfallReviewView(m, review)).toMatchObject({ state: 'gems', missingGems: 1 });
    expect(m.buyShortfall(review)).toBe(false);
    expect(m.shortfall).toBe(review.request);
    m.state.gems = review.gems;
    expect(shortfallReviewView(m, review)).toMatchObject({ state: 'ready', afterGems: 0 });
    expect(m.buyShortfall(review)).toBe(true);
    expect(m.state.gems).toBe(0);
  });
});
