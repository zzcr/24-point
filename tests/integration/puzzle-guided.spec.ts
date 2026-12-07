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

test('puzzle lobby opens fixed and random variants', async ({ page }) => {
  await page.goto('/#/puzzles');
  await page.locator('.grade-planet-card').first().click();
  await page.getByRole('button', { name: '变式 1' }).first().click();

  await expect(page).toHaveURL(/~v1$/);
  await expect(page.locator('.puzzle-q')).toContainText('变式一');

  await page.goto('/#/puzzles');
  await page.locator('.grade-planet-card').first().click();
  await page.getByRole('button', { name: '随机一题' }).click();

  await expect(page).toHaveURL(/~r\d+$/);
  await expect(page.locator('.puzzle-q')).toContainText('随机变式');
});

test('focus view switches to another variant from the practice menu', async ({ page }) => {
  await page.goto('/#/puzzles/g3-chicken');

  await page.getByRole('button', { name: /举一反三/ }).click();
  await page.getByRole('button', { name: '变式 2' }).click();

  await expect(page).toHaveURL(/~v2$/);
  await expect(page.locator('.puzzle-q')).toContainText('变式二');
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
      'g6-remainder-boxes~v1',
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
