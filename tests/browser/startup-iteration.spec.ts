import { expect, test, type Page } from '@playwright/test';
import { initialSave } from '../../src/game/model';
import { readFile } from 'node:fs/promises';
test.use({viewport:{width:320,height:480},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
const saveKey='crown-clan-save-v1';
async function broken(page:Page) {
  await page.addInitScript(()=>{if(!sessionStorage.getItem('recovery-seeded')){localStorage.setItem('crown-clan-save-v1','{broken copy');sessionStorage.setItem('recovery-seeded','yes');}});
  await page.goto('/?lazyart');
  await expect(page.locator('#loading')).toHaveAttribute('data-startup-state','recovery');
}
async function selectBackup(page:Page,gold:number) {
  const save=initialSave();save.tutorial=true;save.gold=gold;
  await page.locator('#recovery-import-file').setInputFiles({name:'good-village.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(save))});
}

test('two damaged copies must both be kept before recovery when storage preservation fails',async({page})=>{
  await broken(page);
  await page.evaluate(async()=>{const req=indexedDB.open('crown-and-clan',1);await new Promise<void>((resolve,reject)=>{req.onsuccess=()=>{const tx=req.result.transaction('saves','readwrite');tx.objectStore('saves').put({version:4,broken:true},'village');tx.oncomplete=()=>{req.result.close();resolve();};tx.onerror=reject;};req.onerror=reject;});});
  await page.reload();
  const backup=page.getByRole('button',{name:'Download backup',exact:true}),primary=page.getByRole('button',{name:'Download primary',exact:true});
  await expect(primary).toBeVisible();
  await expect(page.locator('.recovery-copy')).toHaveCount(2);
  await page.setViewportSize({width:568,height:320});
  for(const action of [backup,primary,page.getByRole('button',{name:'Import backup'}),page.getByRole('button',{name:'Try again'})]) {
    await action.scrollIntoViewIfNeeded();const box=(await action.boundingBox())!;expect(box.height).toBeGreaterThanOrEqual(44);await expect(action).toBeInViewport({ratio:1});
  }
  await page.evaluate(()=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key.endsWith('-damaged'))throw new DOMException('Quota exceeded','QuotaExceededError');set.call(this,key,value);};const put=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(value,key){if(key==='damaged')throw new DOMException('Quota exceeded','QuotaExceededError');return put.call(this,value,key);};});
  const first=page.waitForEvent('download');await backup.tap();expect(await readFile((await (await first).path())!,'utf8')).toBe('{broken copy');
  await expect(page.locator('.recovery-copy').first()).toContainText('Download requested');
  await selectBackup(page,777);
  await expect(page.locator('#load-label')).toContainText('Download every listed copy');
  expect(await page.evaluate(key=>localStorage.getItem(key),saveKey)).toBe('{broken copy');
  expect(await page.evaluate(()=>!!window.__game)).toBe(false);
  await expect(primary).toBeEnabled();
  const second=page.waitForEvent('download');await primary.tap();expect(await readFile((await (await second).path())!,'utf8')).toContain('"broken": true');
  await selectBackup(page,777);
  await page.waitForFunction(()=>window.__game?.scene.artSettled);
  await expect(page.locator('#loading')).toHaveCount(0);
  expect(await page.evaluate(()=>window.__game.model.state.gold)).toBe(777);
});

test('recovery rechecks the saved data under the village lock instead of overwriting a healthy replacement',async({page})=>{
  await broken(page);
  const healthy=initialSave();healthy.tutorial=true;healthy.gold=333;
  await page.evaluate(({key,text})=>localStorage.setItem(key,text),{key:saveKey,text:JSON.stringify(healthy)});
  await selectBackup(page,999);
  await expect(page.locator('#load-label')).toContainText('saved data has changed');
  expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)!).gold,saveKey)).toBe(333);
  await page.getByRole('button',{name:'Try again'}).tap();
  await page.waitForFunction(()=>window.__game?.scene.artSettled);
  expect(await page.evaluate(()=>window.__game.model.state.gold)).toBe(333);
});

test('blocked browser startup explains next steps and offers a large real retry',async({page})=>{
  await page.addInitScript(()=>Object.defineProperty(navigator,'locks',{configurable:true,value:undefined}));
  await page.goto('/?lazyart');
  await expect(page.locator('#loading')).toHaveAttribute('data-startup-state','session-error');
  await expect(page.locator('#load-label')).toContainText('HTTPS');
  await expect(page.locator('.load-progress-row')).toBeHidden();
  await page.setViewportSize({width:568,height:320});
  const retry=page.getByRole('button',{name:'Try again'});await expect(retry).toBeInViewport({ratio:1});expect((await retry.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  const reload=page.waitForEvent('framenavigated',{predicate:frame=>frame===page.mainFrame()});await retry.tap();await reload;
  await expect(page.locator('#load-label')).toContainText('HTTPS');
});

test('actual waiting-update control never covers the tray or interrupts edit, placement or an active battle',async({page})=>{
  await page.goto('/?lazyart');await page.waitForFunction(()=>window.__game?.scene.artSettled);await page.locator('#loading').waitFor({state:'detached'});await page.locator('[data-action="skip-tutorial"]').tap();
  await page.evaluate(async()=>{
    const messages:unknown[]=[];(window as any).updateMessages=messages;
    const current={postMessage:()=>{}},waiting={state:'installed',postMessage:(message:unknown)=>messages.push(message)};
    const registration=Object.assign(new EventTarget(),{installing:null,waiting});
    const container=Object.assign(new EventTarget(),{controller:current,register:async()=>registration});
    Object.defineProperty(navigator,'serviceWorker',{configurable:true,value:container});
    const source=await(await fetch('/src/ui/hud.ts')).text(),url=source.match(/from "(\/src\/offline\.ts[^" ]*)"/)?.[1]??'/src/offline.ts';
    (await import(url)).registerOfflineSupport();
  });
  const prompt=page.locator('#update-ready');await expect(prompt).toBeVisible({timeout:15000});
  for(const[width,height]of[[320,480],[320,568],[320,740],[390,844],[568,320],[650,390],[701,390],[844,390],[1440,960]]){
    await page.setViewportSize({width,height});
    const data=await prompt.evaluate(el=>{const r=el.getBoundingClientRect();const overlaps=[...document.querySelectorAll('#ui button,.army-tray')].some(e=>{const t=e.getBoundingClientRect();return t.width>0&&t.height>0&&Math.min(r.right,t.right)-Math.max(r.left,t.left)>1&&Math.min(r.bottom,t.bottom)-Math.max(r.top,t.top)>1;});return{w:r.width,h:r.height,overlaps,hit:el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};});
    expect(data.h).toBeGreaterThanOrEqual(44);expect(data.w).toBeGreaterThanOrEqual(44);expect(data.overlaps).toBe(false);expect(data.hit).toBe(true);
  }
  await page.getByRole('button',{name:'Edit village layout'}).tap();await expect(prompt).toBeHidden();
  await prompt.evaluate((el:HTMLButtonElement)=>el.click());expect(await page.evaluate(()=> (window as any).updateMessages)).toEqual([]);
  await page.getByRole('button',{name:'Done',exact:true}).tap();await expect(prompt).toBeVisible();
  await page.evaluate(()=>{const {model:m,hud}=window.__game;m.townhall!.level=18;m.state.gold=1000000;m.beginBuild('cannon');if(!m.placement)throw Error('Placement did not start');hud.render();});await expect(prompt).toBeHidden();
  await page.evaluate(()=>{const {model:m,hud}=window.__game;m.cancel();m.startCampaign(0);hud.render();});await expect(prompt).toBeHidden();
  await page.evaluate(()=>{const {model:m,hud}=window.__game;m.returnHome();hud.render();});await expect(prompt).toBeVisible();
  await prompt.tap();await expect(prompt).toBeDisabled();await expect(prompt).toHaveText('Reloading…');expect(await page.evaluate(()=> (window as any).updateMessages)).toEqual([{type:'activate-update'}]);
});
