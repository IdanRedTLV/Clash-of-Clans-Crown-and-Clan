/** Presentation state only: never use these helpers to accept or reject a game action. */
export type CapacityState = 'unavailable' | 'empty' | 'partial' | 'full' | 'over-capacity';

export function capacityPresentation(used: number, capacity: number) {
  const amount = Math.max(0, Math.floor(used));
  const limit = Math.max(0, Math.floor(capacity));
  const state: CapacityState =
    amount > limit
      ? 'over-capacity'
      : limit === 0
        ? 'unavailable'
        : amount === 0
          ? 'empty'
          : amount === limit
            ? 'full'
            : 'partial';
  return {
    amount,
    limit,
    state,
    percent: limit ? Math.min(100, (amount / limit) * 100) : 0,
    meterValue: Math.min(amount, limit),
  };
}

/** Collect preview mirrors the storage limit without spending or changing anything. */
export function collectionPresentation(
  stored: Record<'gold' | 'elixir' | 'dark', number>,
  balances: Record<'gold' | 'elixir' | 'dark', number>,
  capacities: Record<'gold' | 'elixir' | 'dark', number>,
) {
  const amounts = { gold: 0, elixir: 0, dark: 0 };
  let blocked = false;
  for (const kind of ['gold', 'elixir', 'dark'] as const) {
    // The collection command skips an upgrading producer and never collects
    // more than the storage can hold; callers aggregate eligible producers.
    amounts[kind] = Math.max(0, Math.min(stored[kind], capacities[kind] - balances[kind]));
    blocked ||= stored[kind] > amounts[kind];
  }
  return {
    amounts,
    blocked,
    state:
      amounts.gold + amounts.elixir + amounts.dark > 0 ? 'ready' : blocked ? 'blocked' : 'waiting',
  } as const;
}

export type DeploymentCardState = 'ready' | 'selected' | 'depleted' | 'restricted';

export function deploymentCardState(
  remaining: number,
  restricted: boolean,
  selected: boolean,
): DeploymentCardState {
  return remaining <= 0 ? 'depleted' : restricted ? 'restricted' : selected ? 'selected' : 'ready';
}

/** The Shop's permanent eligibility determines ordering. Wallet and builder
 * changes must not move the tiles out from under a pointer or keyboard focus. */
export function shopOrder(limit: number, count: number, mergeOnly: boolean) {
  return limit <= 0 ? 3 : count >= limit ? 1 : mergeOnly ? 2 : 0;
}

/** Distinguish an actionable resource quote from a building that can be picked
 * up immediately. Gem and storage restrictions have no shortfall purchase. */
export function shopPurchasePresentation(input: {
  locked?: boolean;
  full?: boolean;
  busy?: boolean;
  resource: 'gold' | 'elixir' | 'dark' | 'gems';
  balance: number;
  cost: number;
  capacity: number;
}) {
  const { locked, full, busy, resource, balance, cost, capacity } = input;
  const state = locked
    ? 'locked'
    : full
      ? 'limit'
      : busy
        ? 'busy'
        : balance >= cost
          ? 'ready'
          : resource !== 'gems' && cost > capacity
            ? 'storage'
            : 'short';
  return {
    state,
    canPurchase: state === 'ready' || (state === 'short' && resource !== 'gems'),
    canDrag: state === 'ready',
  } as const;
}
