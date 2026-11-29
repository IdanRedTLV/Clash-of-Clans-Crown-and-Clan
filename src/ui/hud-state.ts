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
