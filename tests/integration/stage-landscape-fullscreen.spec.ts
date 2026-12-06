import { expect, test } from '@playwright/test';

test.describe('3D stage native fullscreen', () => {
  const stages = [
    { path: '/#/science', name: '地球课堂' },
    { path: '/#/cosmos', name: '宇宙科普' },
    { path: '/#/world', name: '世界之最' },
  ];

  test.describe('portrait', () => {
    test.use({ viewport: { width: 375, height: 667 } });

    test('fullscreen keeps the landscape hint available', async ({ page }) => {
      for (const stage of stages) {
        await page.goto(stage.path);
        await page
          .getByRole('button', { name: /全屏观看/ })
          .first()
          .click();

        await expect(page.locator('.earth-canvas-wrap.is-fullscreen')).toBeVisible();
        await expect(page.getByText('横屏观看，信息更多')).toBeVisible();

        await page.getByRole('button', { name: '退出全屏' }).click();
        await expect(page.locator('.earth-canvas-wrap.is-fullscreen')).toBeHidden();
      }
    });
  });

  test.describe('landscape', () => {
    test.use({ viewport: { width: 667, height: 375 } });

    test('fullscreen hides the hint and keeps HUD inside the viewport', async ({ page }) => {
      for (const stage of stages) {
        await page.goto(stage.path);
        await page
          .getByRole('button', { name: /全屏观看/ })
          .first()
          .click();

        await expect(page.locator('.earth-canvas-wrap.is-fullscreen')).toBeVisible();
        await expect(page.getByText('横屏观看，信息更多')).toBeHidden();

        const layout = await page.evaluate(() => {
          const stageBox = document.querySelector('.earth-canvas-wrap.is-fullscreen')?.getBoundingClientRect();
          const topBox = document.querySelector('.fs-top-hud')?.getBoundingClientRect();
          const bottomBox = (
            document.querySelector('.fs-bottom-hud') ?? document.querySelector('.world-fs-photo-card')
          )?.getBoundingClientRect();
          return {
            scrollWidth: document.documentElement.scrollWidth,
            stageHeight: stageBox?.height ?? 0,
            topBottomGap: topBox && bottomBox ? bottomBox.top - topBox.bottom : Number.NaN,
          };
        });

        expect(layout.scrollWidth).toBeLessThanOrEqual(667);
        expect(layout.stageHeight).toBeLessThanOrEqual(375);
        expect(layout.topBottomGap).toBeGreaterThanOrEqual(0);

        await page.getByRole('button', { name: '退出全屏' }).click();
        await expect(page.locator('.earth-canvas-wrap.is-fullscreen')).toBeHidden();
      }
    });
  });
});
