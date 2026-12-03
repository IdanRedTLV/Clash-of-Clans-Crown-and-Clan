import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  // Isolate the keyboard helper from the canvas and game state.
  await page.route('**/keyboard-fixture', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><button id="outside">Outside</button>
      <section role="dialog" tabindex="-1" aria-label="Preferences">
        <button id="first">First</button>
        <details><summary>More options</summary><button id="inside">Inside details</button></details>
        <div id="editor" contenteditable="true">Edit</div>
        <button id="disabled" disabled>Disabled</button>
        <button id="hidden" hidden>Hidden</button>
      </section>
      <script type="module">
        import { trapDialogTab } from '/src/ui/keyboard.ts';
        window.addEventListener('keydown', event => trapDialogTab(event, document.querySelector('[role="dialog"]')));
        document.documentElement.dataset.ready = 'true';
      </script>`,
    }),
  );
  await page.goto('/keyboard-fixture');
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
});

test('Tab wraps through disclosure summaries and editable controls', async ({ page }) => {
  const first = page.locator('#first');
  const editor = page.locator('#editor');
  const summary = page.locator('summary');
  await first.focus();
  await page.keyboard.press('Shift+Tab');
  await expect(editor).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(first).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(summary).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(editor).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(summary).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(page.locator('#inside')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(editor).toBeFocused();
});

test('closed disclosure body is excluded from the last reachable control', async ({ page }) => {
  await page.locator('#editor').evaluate((element) => element.remove());
  await page.locator('#first').focus();
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator('summary')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('#first')).toBeFocused();
});

test('an empty dialog holds focus until a control becomes available', async ({ page }) => {
  const dialog = page.getByRole('dialog');
  await dialog.evaluate((element) => {
    element.innerHTML = '<p>Loading preferences…</p>';
  });
  await page.locator('#outside').focus();
  await page.keyboard.press('Tab');
  await expect(dialog).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(dialog).toBeFocused();
  await dialog.evaluate((element) => {
    element.innerHTML = '<button>Done</button>';
  });
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Done' })).toBeFocused();
});

test('modified Tab combinations remain available to the browser', async ({ page }) => {
  const editor = page.locator('#editor');
  await editor.focus();
  const accepted = await editor.evaluate((element) =>
    ['ctrlKey', 'metaKey', 'altKey'].map((modifier) =>
      element.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Tab',
          bubbles: true,
          cancelable: true,
          [modifier]: true,
        }),
      ),
    ),
  );
  expect(accepted).toEqual([true, true, true]);
  await expect(editor).toBeFocused();
});
