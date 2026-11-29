import { BUILDINGS } from '../game/data';
import { resourceGems } from '../game/gem-costs';
import type { Building, GameModel } from '../game/model';
import { mergeInputs, mergeQuote, type MergedKind } from '../game/native-merges';
import { mergeFundingView } from './merge-details';

export type ReviewedDefense = Pick<Building, 'id' | 'kind' | 'level' | 'x' | 'y'> & {
  geared: boolean;
};
export interface PendingMergeReview {
  result: MergedKind;
  anchor: number;
  inputs: number[];
  original?: ReviewedDefense[];
}
const snapshot = (b: Building): ReviewedDefense => ({
  id: b.id,
  kind: b.kind,
  level: b.level,
  x: b.x,
  y: b.y,
  geared: !!b.geared,
});

export function createMergeReview(
  model: GameModel,
  result: MergedKind,
  anchor: number,
): PendingMergeReview | undefined {
  const { inputs } = model.mergeCandidates(result, anchor);
  if (!inputs?.some((b) => b.id === anchor)) return;
  return { result, anchor, inputs: inputs.map((b) => b.id), original: inputs.map(snapshot) };
}

/** The exact reviewed pair, not a newly selected replacement. */
export function mergeReviewView(model: GameModel, pending: PendingMergeReview) {
  const { result, anchor, inputs, original } = pending;
  const candidates = model.mergeCandidates(result, anchor, inputs);
  const quote = mergeQuote(result);
  const funding = mergeFundingView(model, result);
  const freeBuilders = Math.max(0, model.builders - model.busy);
  const structuralIssue = model.battle
    ? 'Return to the village before merging.'
    : (candidates.issue ?? (!freeBuilders ? 'All builders are busy.' : null));
  const storageIssue =
    funding.state === 'storage'
      ? `Upgrade ${funding.currency} storage before starting this merge.`
      : null;
  const issue = structuralIssue ?? storageIssue;
  const state = issue ? 'blocked' : funding.state === 'short' ? 'short' : 'ready';
  const rows = mergeInputs(result).map((requirement, index) => {
    const id = inputs[index];
    const current = model.state.buildings.find((b) => b.id === id);
    const reviewed = original?.find((b) => b.id === id);
    const display = current ? snapshot(current) : reviewed;
    const notes: string[] = [];
    if (!current) notes.push('No longer in your village');
    else {
      if (current.kind !== requirement.kind)
        notes.push(`Requires ${BUILDINGS[requirement.kind].name}`);
      if (current.constructing) notes.push('Under construction');
      else if (current.upgradeEnd) notes.push('Upgrade or gear-up in progress');
      if (current.level < requirement.level) notes.push(`Requires level ${requirement.level}`);
      if (!!current.geared !== requirement.geared)
        notes.push(requirement.geared ? 'Gear-up required' : 'Requires a non-geared defense');
    }
    const eligible = notes.length === 0;
    if (eligible) notes.push('Eligible to merge');
    if (reviewed && current && (reviewed.x !== current.x || reviewed.y !== current.y))
      notes.push(`Moved from tile ${reviewed.x}, ${reviewed.y}`);
    return {
      id,
      requirement,
      display,
      reviewed,
      current,
      selected: id === anchor,
      site: index === 0,
      eligible,
      notes,
    };
  });
  const resultCount = model.countOf(result),
    limit = model.maxCount(result);
  return {
    candidates,
    quote,
    funding,
    freeBuilders,
    structuralIssue,
    storageIssue,
    issue,
    state,
    rows,
    site: candidates.inputs?.[0],
    previousSite: rows[0]?.display,
    resultCount,
    limit,
    gems: resourceGems(quote.resource, funding.missing),
    gemsAvailable: model.state.gems,
    action: state === 'short' ? 'Review missing resources' : 'Start merge',
  };
}
