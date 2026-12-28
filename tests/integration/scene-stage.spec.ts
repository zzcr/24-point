import { expect, test } from '@playwright/test';

test.describe('scene stage', () => {
  test('mobile 390: 学科场景舞台渲染、道具可点有反应、无横向溢出', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/subjects/chemistry');
    const stage = page.locator('.scene-stage[data-scene="chemistry-lab"]');
    await expect(stage).toBeVisible();
    await expect(stage.locator('.scene-name')).toContainText('化学实验室');
    await expect(stage.locator('.scene-prop-btn')).toHaveCount(3);
    const box = await stage.locator('.scene-prop-btn').first().boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    await stage.locator('.scene-prop-btn', { hasText: '烧杯' }).click();
    await expect(stage.locator('.scene-bubble')).toContainText('反应开始');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test('mobile 390: 游戏馆广场场景与小剧场场景接入', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/games');
    await expect(page.locator('.scene-stage[data-scene="arcade-plaza"]')).toBeVisible();
    await page.goto('/#/subjects/chinese/life');
    await expect(page.locator('.scene-stage[data-scene="chinese-study"]')).toBeVisible();
  });
});
