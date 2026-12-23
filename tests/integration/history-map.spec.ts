import { expect, test } from '@playwright/test';

test.describe('history map', () => {
  test('mobile 390: timeline switching, disclaimer, no overflow', async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/subjects/history');
    await page.getByRole('button', { name: /历史地图/ }).click();
    await expect(page).toHaveURL(/#\/subjects\/history\/map/);
    await expect(page.getByRole('heading', { name: /朝代疆域/ })).toBeVisible();
    await expect(page.getByText(/教学简化示意，不作为精确边界/)).toBeVisible();
    await expect(page.locator('nav[aria-label="朝代时间轴"] .hm-chip')).toHaveCount(10);

    const chip = page.getByRole('button', { name: '唐', exact: false }).first();
    await page.getByRole('button', { name: '隋唐' }).click();
    await expect(page.locator('.hm-detail h2')).toContainText('隋唐');
    await expect(page.locator('.hm-events li')).toHaveCount(3);
    void chip;

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    const chipHeight = await page
      .locator('.hm-chip')
      .first()
      .evaluate((el) => el.getBoundingClientRect().height);
    expect(chipHeight).toBeGreaterThanOrEqual(44);
    await page.screenshot({ path: testInfo.outputPath('history-map-390.png'), fullPage: true });
  });

  test('mobile 390: compare overlay and quiz closed loop', async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/subjects/history/map');
    await expect(page.getByRole('heading', { name: /朝代疆域/ })).toBeVisible();
    await page.getByRole('button', { name: '双朝代对比' }).click();
    await expect(page.locator('.history-map-canvas')).toBeVisible();
    await expect(page.locator('.hm-verdict')).toContainText('疆域');
    await page.getByRole('button', { name: '元', exact: true }).last().click();
    await expect(page.locator('.hm-verdict')).toContainText('元');
    await page.screenshot({ path: testInfo.outputPath('history-map-compare-390.png'), fullPage: true });

    await expect(page.locator('.hm-quiz-prompt')).toBeVisible();
    await page.locator('.hm-quiz-option').first().click();
    await expect(page.locator('.hm-quiz-feedback')).toBeVisible();
    await page.getByRole('button', { name: '换一题' }).click();
    await expect(page.locator('.hm-quiz-feedback')).toHaveCount(0);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test('mobile 390: drag zoom inside map only, page stays unzoomed', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/subjects/history/map');
    const canvas = page.locator('.history-map-canvas');
    await expect(canvas).toBeVisible();
    await page.waitForTimeout(800);
    expect(await canvas.getAttribute('data-scale')).toBe('1.00');
    await page.getByRole('button', { name: '放大地图' }).click();
    await expect(canvas).toHaveAttribute('data-scale', '1.50');
    const box = await canvas.boundingBox();
    await page.mouse.move(box!.x + 180, box!.y + 120);
    await page.mouse.down();
    await page.mouse.move(box!.x + 110, box!.y + 90, { steps: 8 });
    await page.mouse.up();
    await page.getByRole('button', { name: '复位地图' }).click();
    await expect(canvas).toHaveAttribute('data-scale', '1.00');
    const state = await page.evaluate(() => ({
      scrollX: window.scrollX,
      scale: window.visualViewport?.scale ?? 1,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    }));
    expect(state.scrollX).toBe(0);
    expect(state.scale).toBe(1);
    expect(state.overflow).toBeLessThanOrEqual(1);
    await page.getByRole('button', { name: '播放朝代巡游' }).click();
    await expect(page.getByRole('button', { name: '暂停巡游' })).toBeVisible();
    await page.getByRole('button', { name: '暂停巡游' }).click();
  });

  test('mobile 390: world civilizations tab', async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/subjects/history/map');
    await page.getByRole('tab', { name: '世界文明' }).click();
    await expect(page.getByRole('button', { name: '古埃及' })).toBeVisible();
    await page.getByRole('button', { name: '罗马帝国' }).click();
    await expect(page.locator('.hm-detail h2')).toContainText('罗马帝国');
    await expect(page.locator('.history-map-canvas')).toBeVisible();
    await page.getByRole('button', { name: '放大地图' }).click();
    await expect(page.locator('.history-map-canvas')).toHaveAttribute('data-scale', '1.50');
    await expect(page.getByText(/教学简化示意/)).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    await page.screenshot({ path: testInfo.outputPath('history-map-world-390.png'), fullPage: true });
  });
});
