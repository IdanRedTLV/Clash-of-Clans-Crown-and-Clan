import type { GameModel } from '../game/model';
import { decodeLayout, layoutFromLink } from '../game/layout-share';

export function layoutSlotView(model: GameModel, index: number) {
  const layout = model.layouts[index];
  const stored = layout?.slots.length ?? 0;
  const buildings = new Map(model.state.buildings.map(b => [b.id, b]));
  const present = layout?.slots.filter(s => buildings.has(s.id)) ?? [];
  const currentCount = buildings.size;
  const kept = present.length;
  const removed = stored - kept;
  const added = currentCount - kept;
  const issue = stored ? model.layoutRestoreIssue(index) : null;
  const code = stored ? model.layoutShareCode(index) : null;
  const canShare = !!code && !!decodeLayout(code);
  const undo = model.canUndoSlot('layout', index);
  const name = layout?.name ?? `Layout ${index + 1}`;
  const status = !stored ? 'Empty' : issue ? 'Needs attention' : added || removed ? 'Older layout' : 'Saved';
  const detail = !stored ? 'Save the current village or copy a shared link into this slot.' : issue ??
    (added || removed ? `${added ? `${added} newer building${added === 1 ? '' : 's'} stay in place. ` : ''}${removed ? `${removed} stored building${removed === 1 ? '' : 's'} no longer exist. ` : ''}Restore moves the remaining buildings.` : 'Restore these positions and saved defense settings.');
  return { index, name, stored, status, detail, issue, canShare, undo, added, removed };
}

export function sharedLayoutView(model: GameModel, input: string) {
  const code = layoutFromLink(input) ?? input.trim();
  const shared = code ? decodeLayout(code) : null;
  if (!code) return { code, state: 'empty', summary: 'Paste a layout link or code to preview it.', detail: 'Copying changes only the selected slot.', canCopy: false } as const;
  if (!shared) return { code, state: 'invalid', summary: 'This layout link is damaged.', detail: 'Check that the complete link or code was copied.', canCopy: false } as const;
  const count = Object.values(shared.positions).reduce((total, list) => total + (list?.length ?? 0), 0);
  const summary = `Town Hall ${shared.townhall} layout · ${count.toLocaleString('en-US')} building${count === 1 ? '' : 's'}`;
  const fit = model.layoutImportFit(shared);
  if (!fit) return { code, state: 'blocked', summary, detail: 'This layout has no room for every building of your village.', canCopy: false } as const;
  const total = fit.slots.length;
  const detail = `${total} of your buildings fit. ${fit.setAside ? `${fit.setAside} building${fit.setAside === 1 ? '' : 's'} will be placed in free tiles. ` : ''}${shared.townhall !== model.townhallLevel ? `Your Town Hall is level ${model.townhallLevel}. ` : ''}Copy to a slot, then Restore to use it.`;
  return { code, state: 'ready', summary, detail, canCopy: !model.battle } as const;
}
