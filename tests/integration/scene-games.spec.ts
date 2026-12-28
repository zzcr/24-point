import { expect, test } from '@playwright/test';

test.describe('scene games alignment', () => {
  test('mobile 390: 游戏馆按场景分组，消消乐进化学实验室', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/games');
    await expect(page.locator('.game-scene-group')).toHaveCount(7);
    await expect(page.locator('.game-scene-name', { hasText: '化学实验室' })).toBeVisible();
    await expect(page.locator('.game-card')).toHaveCount(12);
    await page.goto('/#/games/match3');
    await expect(page.locator('.game-scene-strip[data-scene="chemistry-lab"]')).toBeVisible();
    await expect(page.locator('.game-scene-strip')).toContainText('连出反应链');
  });

  test('mobile 390: 星块下落进数学星轨站', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/games/falling');
    await expect(page.locator('.game-scene-strip[data-scene="math-orbit"]')).toBeVisible();
  });
});
