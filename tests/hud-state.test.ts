import { expect, it } from 'vitest';
import {
  capacityPresentation,
  collectionPresentation,
  deploymentCardState,
  shopOrder,
  shopPurchasePresentation,
} from '../src/ui/hud-state';

it('uses the actual capacity and preserves over-capacity imported balances', () => {
  expect(capacityPresentation(0, 0)).toMatchObject({ state: 'unavailable', percent: 0 });
  expect(capacityPresentation(0, 100)).toMatchObject({ state: 'empty', percent: 0 });
  expect(capacityPresentation(25, 100)).toMatchObject({
    state: 'partial',
    percent: 25,
    meterValue: 25,
  });
  expect(capacityPresentation(100, 100)).toMatchObject({ state: 'full', percent: 100 });
  expect(capacityPresentation(130, 100)).toMatchObject({
    amount: 130,
    limit: 100,
    state: 'over-capacity',
    percent: 100,
    meterValue: 100,
  });
});

it('distinguishes selected, exhausted, restricted and ready deployment cards', () => {
  expect(deploymentCardState(3, false, false)).toBe('ready');
  expect(deploymentCardState(3, false, true)).toBe('selected');
  expect(deploymentCardState(3, true, true)).toBe('restricted');
  expect(deploymentCardState(0, false, true)).toBe('depleted');
});

it('sorts placeable buildings ahead of permanent restrictions without considering the wallet', () => {
  expect(shopOrder(3, 2, false)).toBe(0);
  expect(shopOrder(3, 3, false)).toBe(1);
  expect(shopOrder(3, 3, true)).toBe(1);
  expect(shopOrder(3, 1, true)).toBe(2);
  expect(shopOrder(0, 0, false)).toBe(3);
});

it('previews only resources that fit, including partial and missing storage', () => {
  const stored = { gold: 300, elixir: 450, dark: 50 };
  expect(
    collectionPresentation(
      stored,
      { gold: 900, elixir: 0, dark: 0 },
      { gold: 1000, elixir: 500, dark: 0 },
    ),
  ).toEqual({
    amounts: { gold: 100, elixir: 450, dark: 0 },
    blocked: true,
    state: 'ready',
  });
  expect(
    collectionPresentation(
      stored,
      { gold: 1100, elixir: 500, dark: 0 },
      { gold: 1000, elixir: 500, dark: 0 },
    ),
  ).toMatchObject({ state: 'blocked', blocked: true, amounts: { gold: 0, elixir: 0, dark: 0 } });
  expect(
    collectionPresentation(
      { gold: 0, elixir: 0, dark: 0 },
      { gold: 0, elixir: 0, dark: 0 },
      { gold: 1000, elixir: 500, dark: 0 },
    ),
  ).toMatchObject({ state: 'waiting', blocked: false });
});

it('offers only possible resource shortfalls and enables pickup only for ready buildings', () => {
  const quote = { resource: 'elixir' as const, balance: 0, cost: 250, capacity: 1000 };
  expect(shopPurchasePresentation(quote)).toEqual({
    state: 'short',
    canPurchase: true,
    canDrag: false,
  });
  expect(shopPurchasePresentation({ ...quote, resource: 'gems' })).toEqual({
    state: 'short',
    canPurchase: false,
    canDrag: false,
  });
  expect(shopPurchasePresentation({ ...quote, capacity: 100 })).toEqual({
    state: 'storage',
    canPurchase: false,
    canDrag: false,
  });
  expect(shopPurchasePresentation({ ...quote, capacity: 100, balance: 250 })).toEqual({
    state: 'ready',
    canPurchase: true,
    canDrag: true,
  });
  expect(shopPurchasePresentation({ ...quote, busy: true, balance: 500 })).toMatchObject({
    state: 'busy',
    canPurchase: false,
  });
  expect(shopPurchasePresentation({ ...quote, full: true, busy: true })).toMatchObject({
    state: 'limit',
    canPurchase: false,
  });
  expect(shopPurchasePresentation({ ...quote, locked: true, full: true })).toMatchObject({
    state: 'locked',
    canPurchase: false,
  });
});
