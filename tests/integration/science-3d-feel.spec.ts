import { expect, test } from '@playwright/test';

test.describe('science 3d feel', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('stages pass vertical scroll through and expose canvas labels', async ({ page }) => {
    const cases = [
      { path: '/#/science', canvas: '#earth-lab-canvas' },
      { path: '/#/world', canvas: '#world-globe-canvas' },
      { path: '/#/cosmos', canvas: '#cosmos-solar-canvas' },
    ];
    for (const { path, canvas } of cases) {
      await page.goto(path);
      const el = page.locator(canvas);
      await expect(el).toBeVisible();
      await expect(el).toHaveAttribute('aria-label', /.+/);
      const touchAction = await el.evaluate((node) => {
        const wrap = node.parentElement as HTMLElement;
        return getComputedStyle(wrap).touchAction;
      });
      expect(touchAction).toBe('pan-y');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    }
  });

  test('world preset views are one tap away', async ({ page }) => {
    await page.goto('/#/world');
    await expect(page.getByRole('button', { name: /回中国/ })).toBeVisible();
    await page.getByRole('button', { name: /回中国/ }).click();
    await page.getByRole('button', { name: /看全景/ }).click();
    await expect(page.locator('#world-globe-canvas')).toBeVisible();
  });

  test('world depth tab follows the selected landmark', async ({ page }) => {
    await page.goto('/#/world');
    const sheet = page.locator('.world-mobile-sheet');
    await sheet.getByRole('button', { name: /图鉴/ }).click();
    await sheet.locator('.gallery-tile', { hasText: '马里亚纳海沟' }).click();
    // Selecting inside the gallery keeps the gallery context.
    await expect(sheet.locator('.gallery-panel')).toBeVisible();
    await sheet.getByRole('button', { name: /纵深/ }).click();
    await expect(sheet.locator('.depth-detail')).toContainText('马里亚纳海沟');
  });

  test('cosmos selecting a body auto-pauses the orrery', async ({ page }) => {
    await page.goto('/#/cosmos');
    const sheet = page.locator('.cosmos-mobile-sheet');
    await sheet.getByRole('button', { name: /图鉴/ }).click();
    await sheet.locator('.bodies-panel button', { hasText: '木星' }).first().click();
    // Stage control flips to 播放 because selection paused the motion.
    await expect(page.locator('.world-globe-controls').getByRole('button', { name: /播放/ })).toBeVisible();
  });
});
