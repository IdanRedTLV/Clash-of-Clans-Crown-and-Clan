import { expect, test } from '@playwright/test';

test.use({ viewport:{width:320,height:480},isMobile:true,hasTouch:true,reducedMotion:'reduce' });
async function open(page: import('@playwright/test').Page) {
  await page.clock.setFixedTime(Date.now());
  await page.goto('/?lazyart');
  await page.waitForFunction(()=>window.__game?.scene.artSettled);
  await page.locator('#loading').waitFor({state:'detached'});
  await page.locator('[data-action="skip-tutorial"]').tap();
  await page.getByRole('button',{name:'Settings',exact:true}).tap();
}

test('settings switches pair accessible states, visible labels and reachable targets; stale intent is rejected',async({page})=>{
  await open(page);
  const dialog=page.getByRole('dialog',{name:'Settings'});
  await expect(dialog.getByRole('heading',{name:'Audio',exact:true})).toBeVisible();
  for(const key of ['sound','music','hero-ability-auto','haptics','motion','battery']) {
    const toggle=dialog.locator(`[data-action="${key}"]`);
    await toggle.scrollIntoViewIfNeeded();
    const before=await toggle.getAttribute('aria-checked');
    expect((await toggle.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await expect(toggle.locator('b')).toHaveText(before==='true'?'On':'Off');
    await toggle.tap();
    await expect(toggle).toHaveAttribute('aria-checked',String(before!=='true'));
    await expect(toggle.locator('b')).toHaveText(before==='true'?'Off':'On');
  }
  const motion=dialog.locator('[data-action="motion"]');
  await motion.scrollIntoViewIfNeeded();
  const box=(await motion.boundingBox())!;
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
  await page.mouse.down();
  const effective=await page.evaluate(()=>{const m=window.__game.model;m.toggleReducedMotion();return m.reducedMotion;});
  await page.mouse.up();
  await expect(motion).toHaveAttribute('aria-checked',String(effective));
  expect(await page.evaluate(()=>window.__game.model.reducedMotion)).toBe(effective);
  await page.setViewportSize({width:568,height:320});
  for(const control of await dialog.locator('button,input[type="range"]').all()) {
    await control.scrollIntoViewIfNeeded();
    const r=(await control.boundingBox())!;
    expect(r.width).toBeGreaterThanOrEqual(44);
    expect(r.height).toBeGreaterThanOrEqual(44);
    expect(r.x).toBeGreaterThanOrEqual(0);
    expect(r.x+r.width).toBeLessThanOrEqual(568.1);
  }
});

test('save failures, rollback details and actual worker offline states have distinct feedback; retry is actionable',async({page})=>{
  await open(page);
  await page.evaluate(()=>window.__game.hud.setSaveState(false));
  await expect(page.locator('[data-settings-save-state]')).toHaveAttribute('data-settings-save-state','failed');
  await expect(page.locator('[data-settings-save-state]')).toContainText('Export your village now');
  await page.evaluate(()=>window.__game.hud.setSaveState(true));
  await expect(page.locator('[data-settings-save-state]')).toContainText('last save succeeded');
  await page.evaluate(async()=>{
    const {model:m,hud}=window.__game,{keepReplacedVillage}=await import('/src/game/save.ts');
    const prior=structuredClone(m.state);prior.gold=12345;
    await keepReplacedVillage(prior);hud.render();
  });
  await expect(page.locator('.settings-rollback')).toContainText('changes made since the import will be replaced');
  await expect(page.getByRole('button',{name:'Undo import'})).toBeEnabled();
  const offline=page.locator('[data-settings-offline]');
  await expect(offline).toHaveAttribute('data-settings-offline','unsupported');
  await page.evaluate(async()=> {
    const worker={postMessage:(message:unknown)=>{(window as any).settingsWarm=message;}};
    const container=Object.assign(new EventTarget(),{controller:worker,register:async()=>Object.assign(new EventTarget(),{installing:null,waiting:null})});
    Object.defineProperty(navigator,'serviceWorker',{configurable:true,value:container});
    (window as any).setWarm=(failed:boolean)=>container.dispatchEvent(new MessageEvent('message',{data:{type:'warmed',failed}}));
    const source = await (await fetch('/src/ui/hud.ts')).text();
    const loaded = source.match(/from "(\/src\/offline\.ts[^" ]*)"/)?.[1] ?? '/src/offline.ts';
    (await import(loaded)).registerOfflineSupport();
  });
  await expect(offline).toHaveAttribute('data-settings-offline','preparing');
  await page.evaluate(()=> (window as any).setWarm(true));
  await expect(offline).toHaveAttribute('data-settings-offline','partial');
  const retry=page.getByRole('button',{name:'Retry offline storage'});
  await expect(retry).toBeEnabled();
  await retry.tap();
  await expect(offline).toHaveAttribute('data-settings-offline','preparing');
  expect(await page.evaluate(()=> (window as any).settingsWarm.type)).toBe('warm');
  await page.evaluate(()=> (window as any).setWarm(false));
  await expect(offline).toHaveAttribute('data-settings-offline','ready');
  await expect(retry).toHaveCount(0);
});
