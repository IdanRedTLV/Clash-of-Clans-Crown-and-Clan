import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 320, height: 480 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
const slot = (i:number) => `[data-layout-slot="${i}"]`;

async function open(page: import('@playwright/test').Page) {
  await page.clock.setFixedTime(Date.now());
  await page.goto('/?lazyart');
  await page.waitForFunction(() => window.__game?.scene.artSettled);
  await page.locator('[data-action="skip-tutorial"]').tap();
  await page.getByRole('button',{name:'Edit village layout'}).tap();
  await page.locator('[data-action="layouts"]').tap();
}

test('all slots and link actions explain what they change; touch restore and undo preserve positions', async ({page}) => {
  await open(page);
  const close = page.getByRole('button',{name:'Close dialog'});
  expect((await close.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  const initial = await page.evaluate(() => JSON.stringify(window.__game.model.state.buildings));
  const body = page.locator('.layouts-body');
  await expect(body).toContainText('0 / 3 saved');
  for(let i=0;i<3;i++) {
    const card=page.locator(slot(i));
    await expect(card).toHaveAttribute('data-layout-state','empty');
    await expect(card.getByRole('button',{name:`Share Layout ${i+1}`})).toBeDisabled();
    await expect(card.getByRole('button',{name:`Restore Layout ${i+1}`})).toBeDisabled();
    await card.getByRole('button',{name:`Save current village to Layout ${i+1}`}).tap();
    await expect(card).toHaveAttribute('data-layout-state','saved');
    await expect(card.getByRole('button',{name:`Overwrite Layout ${i+1} with current village`})).toBeEnabled();
  }
  await expect(body).toContainText('3 / 3 saved');
  const second = page.locator(slot(1));
  await second.getByRole('button',{name:'Overwrite Layout 2 with current village'}).tap();
  await expect(second.getByRole('button',{name:'Undo last overwrite of Layout 2'})).toBeEnabled();
  await second.getByRole('button',{name:'Undo last overwrite of Layout 2'}).tap();
  await expect(second.getByRole('button',{name:'Undo last overwrite of Layout 2'})).toHaveCount(0);
  const field=page.locator('#layout-code');
  await field.fill('invalid');
  await expect(field).toHaveAttribute('aria-invalid','true');
  for(let i=0;i<3;i++) await expect(page.locator(`[data-action="layout-import:${i}"]`)).toBeDisabled();
  const code = await page.evaluate(async () => (await import('/src/game/layout-share.ts')).encodeLayout(18,[{kind:'wall',x:1,y:1}]));
  await field.fill(code);
  await expect(field).toHaveAttribute('aria-invalid','false');
  await expect(page.locator('#layout-import-detail')).toContainText('will be placed in free tiles');
  await expect(field).toBeFocused();
  await page.locator('[data-action="layout-import:2"]').tap();
  await expect(field).toHaveValue('');
  await expect(page.locator('[data-action="layout-load:2"]')).toBeFocused();
  expect(await page.evaluate(() => JSON.stringify(window.__game.model.state.buildings))).toBe(initial);
  await page.locator('[data-action="layout-load:2"]').tap();
  expect(await page.evaluate(() => JSON.stringify(window.__game.model.state.buildings))).not.toBe(initial);
  await close.tap();
  await page.getByRole('button',{name:'Undo',exact:true}).tap();
  expect(await page.evaluate(() => JSON.stringify(window.__game.model.state.buildings))).toBe(initial);
});

test('held slot actions cannot overwrite a changed slot; delayed rejected sharing cannot replace a newer pasted link', async ({page}) => {
  await open(page);
  await page.locator('[data-action="layout-save:0"]').tap();
  const button=page.locator('[data-action="layout-save:0"]');
  await button.scrollIntoViewIfNeeded();
  // Hold an actual pointer before the slot changes behind the visible quote.
  const box=(await button.boundingBox())!;
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
  await page.mouse.down();
  await page.evaluate(() => { const m=window.__game.model; m.layouts[0].name='Changed externally';m.changed(); });
  await page.mouse.up();
  await expect(page.locator(slot(0))).toContainText('Changed externally');
  expect(await page.evaluate(() => window.__game.model.canUndoSlot('layout',0))).toBe(false);
  await page.evaluate(() => {
    Object.defineProperty(navigator,'share',{configurable:true,value:()=>new Promise((_,reject) => { (window as any).denyLayoutShare=reject; })});
  });
  await page.locator('[data-action="layout-share:0"]').tap();
  await page.waitForFunction(() => (window as any).denyLayoutShare);
  const field=page.locator('#layout-code');
  await field.fill('new input');
  await page.evaluate(() => (window as any).denyLayoutShare(new DOMException('Denied','NotAllowedError')));
  await expect(field).toHaveValue('new input');
  await expect(page.locator('#layout-import-summary')).toHaveText('This layout link is damaged.');
});
