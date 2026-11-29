import { GEM_TEXTS, resourceGems } from '../game/gem-costs';
import type { GameModel, ShortfallReviewed } from '../game/model';

/** Capture the identity and exact terms of the refused action shown to the player. */
export function reviewShortfall(model: GameModel): ShortfallReviewed | null {
  const request = model.shortfall,
    offer = model.shortfallOffer;
  return request && offer ? { request, missing: offer.missing, gems: offer.gems } : null;
}

/** The current terms, retained review and live eligibility share the model's price and guard. */
export function shortfallReviewView(model: GameModel, reviewed: ShortfallReviewed) {
  const { request } = reviewed;
  const current = model.shortfallOffer;
  if (!current) return null;
  const replaced = request !== model.shortfall;
  const missing = Math.max(0, request.cost - model.state[request.resource]);
  const offer = replaced
    ? {
        resource: request.resource,
        cost: request.cost,
        missing,
        gems: resourceGems(request.resource, missing),
      }
    : current;
  const issue = replaced
    ? 'The original request has changed. Return to review it again.'
    : model.shortfallIssue;
  const changed = reviewed.missing !== offer.missing || reviewed.gems !== offer.gems;
  const wallet = model.state.gems;
  const state = issue
    ? 'invalid'
    : wallet < offer.gems
      ? 'gems'
      : changed
        ? 'changed'
        : offer.missing
          ? 'ready'
          : 'funded';
  return {
    request,
    offer,
    reviewed,
    replaced,
    changed,
    issue,
    state,
    name: GEM_TEXTS[request.resource],
    subject: request.subject ?? 'Continue the requested action',
    held: model.state[request.resource],
    capacity: model.resourceCap(request.resource),
    wallet,
    afterGems: wallet - offer.gems,
    missingGems: Math.max(0, offer.gems - wallet),
    canReview: state === 'changed',
    canContinue: state === 'ready' || state === 'funded',
  };
}

/** Ordinary resources are integral; retain the actual fraction in legacy/fractional balances. */
export function shortfallNumber(amount: number) {
  return amount.toLocaleString('en-US', { maximumFractionDigits: 8 });
}
