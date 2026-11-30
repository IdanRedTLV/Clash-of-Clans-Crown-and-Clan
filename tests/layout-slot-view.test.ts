import { describe, expect, test } from 'vitest';
import { GameModel, makeBuilding } from '../src/game/model';
import { encodeLayout } from '../src/game/layout-share';
import { layoutSlotView, sharedLayoutView } from '../src/ui/layout-slot-view';

describe('saved layout presentation', () => {
  test('all three slots distinguish empty, saved, overwritten, older and blocked states without mutation', () => {
    const model = new GameModel();
    const before = structuredClone(model.state);
    for (let i = 0; i < 3; i++) expect(layoutSlotView(model, i)).toMatchObject({ name: `Layout ${i + 1}`, status: 'Empty', stored: 0, canShare: false, undo: false });
    expect(model.state).toEqual(before);
    for (let i = 0; i < 3; i++) model.saveLayout(i);
    expect(layoutSlotView(model, 1)).toMatchObject({ status: 'Saved', stored: model.state.buildings.length, canShare: true, undo: false });
    model.saveLayout(1);
    expect(layoutSlotView(model, 1).undo).toBe(true);
    model.undoSlot('layout', 1);
    expect(layoutSlotView(model, 1).undo).toBe(false);
    model.state.obstacles = [];
    const cannon = model.state.buildings.find(b => b.kind === 'cannon')!;
    const original = { x: cannon.x, y: cannon.y };
    // Use the actual construction-compatible village footprint, placing a new building at the former Cannon site.
    const occupied = (x: number,y: number) => model.state.buildings.some(b => b.x < x+3 && b.x+5 > x && b.y < y+3 && b.y+5 > y);
    let spot: {x:number;y:number}|undefined;
    for(let x=2;x<40&&!spot;x++) for(let y=2;y<40&&!spot;y++) if(!occupied(x,y)&&!model.overlapsVillageObject(x,y,3)) spot={x,y};
    expect(spot).toBeTruthy();
    Object.assign(cannon, spot);
    model.state.buildings.push(makeBuilding(99999, 'cannon', original.x, original.y, 1));
    const snapshot = structuredClone(model.state);
    const view = layoutSlotView(model,0);
    expect(view).toMatchObject({ status: 'Needs attention', added: 1 });
    expect(view.detail).toContain('does not fit your village any more');
    model.loadLayout(0);
    expect(model.state).toEqual(snapshot);
    model.state.buildings.pop();
    model.state.buildings.splice(model.state.buildings.findIndex(b => b.id === cannon.id),1);
    const older = layoutSlotView(model,0);
    expect(older).toMatchObject({ status: 'Older layout', removed: 1, added: 0 });
    expect(older.detail).toContain('no longer exist');
  });

  test('shared link preview uses the actual mapped fit, copy is isolated until Restore, and slot overwrite can be undone', () => {
    const model = new GameModel();
    expect(sharedLayoutView(model,'')).toMatchObject({state:'empty',canCopy:false});
    expect(sharedLayoutView(model,'https://example.test/#layout=1.2.wall%ZZ')).toMatchObject({state:'invalid',canCopy:false});
    const code = model.layoutShareCode()!;
    expect(sharedLayoutView(model,code)).toMatchObject({state:'ready',canCopy:true});
    const partial = encodeLayout(18,[{kind:'wall',x:1,y:1}]);
    const view = sharedLayoutView(model,partial);
    expect(view).toMatchObject({state:'ready',canCopy:true,summary:'Town Hall 18 layout · 1 building'});
    expect(view.detail).toContain('will be placed in free tiles');
    expect(view.detail).toContain(`Your Town Hall is level ${model.townhallLevel}`);
    model.saveLayout(0);
    const before = structuredClone(model.state.buildings);
    const oldSlot = structuredClone(model.layouts[0]);
    const fit = model.importLayout(partial,0);
    expect(fit).not.toBe(false);
    expect(model.state.buildings).toEqual(before);
    expect(model.canUndoSlot('layout',0)).toBe(true);
    expect(model.undoSlot('layout',0)).toBe(true);
    expect(model.layouts[0]).toEqual(oldSlot);
    // Simulate fully obstructed buildable tiles; both preview and action reject it.
    model.overlapsVillageObject = () => true;
    expect(sharedLayoutView(model,code)).toMatchObject({state:'blocked',canCopy:false});
    expect(model.importLayout(code,1)).toBe(false);
    expect(model.layouts[1].slots).toHaveLength(0);
  });
});
