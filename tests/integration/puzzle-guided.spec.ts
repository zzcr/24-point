import { expect, test } from '@playwright/test';

test('average puzzle reveals the total before the average', async ({ page }) => {
  await page.goto('/#/puzzles/g5-average-climb');

  await expect(page.getByRole('heading', { name: '四次攀岩得分' })).toBeVisible();
  await page.getByRole('button', { name: /开始分步引导/ }).click();

  const formula = page.locator('.iq-formula-box');
  await page.getByRole('button', { name: '下一步' }).click();
  await expect(formula).toContainText('88 + 96 + 92 + 84 = 360 分');
  await expect(formula).not.toContainText('360 ÷ 4');

  await page.getByRole('button', { name: '下一步' }).click();
  await expect(formula).toContainText('360 ÷ 4 = 90 分');
});

test('remainder puzzle adds bags one by one during guidance', async ({ page }) => {
  await page.goto('/#/puzzles/g2-remainder-candy');

  await expect(page.getByRole('heading', { name: '糖果装袋' })).toBeVisible();
  await page.getByRole('button', { name: /开始分步引导/ }).click();
  await page.getByRole('button', { name: '下一步' }).click();

  await expect(page.locator('.remainder-bag')).toHaveCount(1);
  await expect(page.locator('.remainder-bag.latest')).toHaveCount(1);

  await page.getByRole('button', { name: '下一步' }).click();
  await expect(page.locator('.remainder-bag')).toHaveCount(8);
});

test.describe('mobile puzzle stage', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test('guided stages stay inside the mobile viewport', async ({ page }) => {
    const cases = [
      'g6-combination-menu',
      'g6-substitution-energy',
      'g6-average-fundraising',
      'g6-area-park',
      'g6-remainder-boxes',
    ];

    for (const id of cases) {
      await page.goto(`/#/puzzles/${id}`);
      await page.getByRole('button', { name: /开始分步引导/ }).click();
      await page.locator('.mini-step-dot').last().click();

      await expect(page.locator('.iq-stage')).toBeVisible();
      const layout = await page.evaluate(() => {
        const paper = document.querySelector('.focus-puzzle-paper')?.getBoundingClientRect();
        const dock = document.querySelector('.focus-bottom-dock')?.getBoundingClientRect();
        return {
          scrollWidth: document.documentElement.scrollWidth,
          paperDockGap: paper && dock ? dock.top - paper.bottom : Number.NaN,
        };
      });
      await expect(layout.scrollWidth).toBeLessThanOrEqual(375);
      await expect(layout.paperDockGap).toBeGreaterThanOrEqual(8);
    }
  });
});
