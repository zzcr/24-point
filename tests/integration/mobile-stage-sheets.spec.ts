import { expect, test } from '@playwright/test';

test.describe('mobile stage sheets', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test('when exploring mobile stages the guide sheet should span the full viewport width', async ({ page }) => {
    const cases = [
      { path: '/#/world', selector: '.world-mobile-sheet' },
      { path: '/#/science', selector: '.earth-mobile-guide' },
      { path: '/#/cosmos', selector: '.cosmos-mobile-sheet' },
    ];

    for (const { path, selector } of cases) {
      await page.goto(path);
      const sheet = page.locator(selector);
      await expect(sheet).toBeVisible();

      const box = await sheet.boundingBox();
      expect(box).not.toBeNull();
      if (!box) continue;

      expect(box.x).toBe(0);
      expect(box.width).toBe(375);
    }
  });
});
