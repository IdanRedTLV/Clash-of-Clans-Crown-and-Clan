import { test, expect } from '@playwright/test';
test.use({viewport:{width:320,height:480},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
test('all guide topics navigate to readable headings and return to the launcher on phone and landscape',async({page})=>{
  await page.goto('/?lazyart');
  await page.waitForFunction(()=>window.__game?.scene.artSettled);
  await page.locator('#loading').waitFor({state:'detached'});
  await page.locator('[data-action="skip-tutorial"]').tap();
  const launcher=page.getByRole('button',{name:'How to play'});
  await launcher.tap();
  const dialog=page.getByRole('dialog',{name:'How to play'});
  for(const [width,height] of [[320,480],[568,320],[1440,960]]){
    await page.setViewportSize({width,height});
    for(const topic of ['village','battle','controls','progress']) {
      const action=dialog.locator(`[data-action="help-jump:${topic}"]`);
      await action.scrollIntoViewIfNeeded();
      expect((await action.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await action.tap();
      const heading=dialog.locator(`#help-${topic}`);
      await expect(heading).toBeFocused();
      await expect(heading).toBeInViewport({ratio:0.9});
    }
    await expect(dialog.getByRole('button',{name:'Return to village'})).toBeInViewport({ratio:1});
    expect(await dialog.locator('.help-body').evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  }
  await expect(dialog.locator('[data-guide-mode="guided"]')).toContainText('No time limit');
  await expect(dialog.locator('[data-guide-mode="home"]')).toContainText('30s scouting · 3 min battle');
  await expect(dialog.locator('[data-guide-mode="ladder"]')).toContainText('not online multiplayer');
  await expect(dialog).toContainText('until its own capacity is full');
  await expect(dialog).not.toContainText('8 hours');
  await dialog.getByRole('button',{name:'Return to village'}).tap();
  await expect(dialog).toHaveCount(0);
  await expect(launcher).toBeFocused();
  await launcher.tap();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(launcher).toBeFocused();
});
