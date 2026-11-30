import { test, expect } from '@playwright/test';
test.use({ viewport:{width:320,height:480},isMobile:true,hasTouch:true,reducedMotion:'reduce' });
async function open(page:import('@playwright/test').Page) {
  await page.clock.setFixedTime(Date.now());
  await page.goto('/?lazyart');
  await page.waitForFunction(()=>window.__game?.scene.artSettled);
  await page.locator('#loading').waitFor({state:'detached'});
  await page.locator('[data-action="skip-tutorial"]').tap();
  await page.getByRole('button',{name:'Settings',exact:true}).tap();
}
async function loadBackup(page:import('@playwright/test').Page,name:string,gold:number) {
  const data=await page.evaluate(gold=>{const s=structuredClone(window.__game.model.state);s.gold=gold;s.lastTick-=86400000;s.settings.sound=false;return JSON.stringify(s);},gold);
  await page.locator('#import-file').setInputFiles({name,mimeType:'application/json',buffer:Buffer.from(data)});
}

test('backup comparison names both villages, sticks to current review and shows atomic busy state before saving',async({page})=>{
  await open(page);
  const initial=await page.evaluate(()=>window.__game.model.state.gold);
  await loadBackup(page,'older-village-backup.json',1234);
  const review=page.getByRole('dialog',{name:'Replace this village?'});
  await expect(review).toBeVisible();
  await expect(review.locator('.backup-file-summary')).toContainText('older-village-backup.json');
  await expect(review.locator('.backup-file-summary')).toContainText('Earlier than the current village');
  const gold=review.locator('[data-backup-row="gold"]');
  await expect(gold.locator('td').nth(0)).toHaveText(initial.toLocaleString('en-US'));
  await expect(gold.locator('td').nth(1)).toContainText('1,234');
  await expect(review.locator('.backup-warning')).toContainText('Undo may not be available');
  await expect(review.locator('[data-backup-row]')).toHaveCount(12);
  expect(await page.evaluate(()=>window.__game.model.state.gold)).toBe(initial);
  await page.setViewportSize({width:568,height:320});
  const replace=review.getByRole('button',{name:'Replace village'});
  await expect(replace).toBeInViewport({ratio:1});
  await expect(review.getByRole('button',{name:'Cancel',exact:true})).toBeInViewport({ratio:1});
  // The synchronous click must enter the busy view before its async storage work.
  const busy=await page.evaluate(()=>{
    const button=document.querySelector<HTMLButtonElement>('[data-action="import-confirm"]')!;button.click();
    const state=document.querySelector<HTMLElement>('[data-backup-state]')?.dataset.backupState;
    const disabled=document.querySelector<HTMLButtonElement>('.modal [data-action="close"]')?.disabled;
    window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    return {state,disabled,gold:window.__game.model.state.gold,stillOpen:!!document.querySelector('[data-backup-state="applying"]')};
  });
  expect(busy).toEqual({state:'applying',disabled:true,gold:initial,stillOpen:true});
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('#toast')).toContainText('Undo it from Settings');
  expect(await page.evaluate(()=>window.__game.model.state.gold)).toBe(1234);
  await page.getByRole('button',{name:'Settings',exact:true}).tap();
  await page.getByRole('button',{name:'Undo import'}).tap();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('#toast')).toContainText('previous village is back');
  expect(await page.evaluate(()=>window.__game.model.state.gold)).toBe(initial);
});

test('slow earlier file selection cannot reopen or replace a newer backup: held Replace is identity-bound',async({page})=>{
  await open(page);
  await page.evaluate(()=>{
    const original=File.prototype.text;
    File.prototype.text=function(){if(this.name!=='slow.json')return original.call(this);return new Promise<string>(resolve=>{(window as any).finishSlow=()=>original.call(this).then(resolve);});};
  });
  await loadBackup(page,'slow.json',1111);
  await page.waitForFunction(()=>(window as any).finishSlow);
  await loadBackup(page,'newest.json',2222);
  await expect(page.locator('.backup-file-name')).toHaveText('newest.json');
  await page.evaluate(()=>(window as any).finishSlow());
  await expect(page.locator('.backup-file-name')).toHaveText('newest.json');
  await expect(page.locator('[data-backup-row="gold"] td').last()).toContainText('2,222');
  const replace=page.locator('[data-action="import-confirm"]');
  const box=(await replace.boundingBox())!;
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
  await page.mouse.down();
  const initial=await page.evaluate(()=>{const{model,hud}=window.__game;const backup=structuredClone(model.state);backup.gold=3333;hud.pendingImport=backup;hud.render();return model.state.gold;});
  await page.mouse.up();
  expect(await page.evaluate(()=>window.__game.model.state.gold)).toBe(initial);
  await expect(page.locator('[data-backup-row="gold"] td').last()).toContainText('3,333');
  await page.getByRole('button',{name:'Cancel',exact:true}).tap();
  await expect(page.getByRole('button',{name:'Import backup'})).toBeFocused();
  expect(await page.evaluate(()=>window.__game.model.state.gold)).toBe(initial);
});
