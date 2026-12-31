import { expect, test } from '@playwright/test';

test.describe('xingya four states', () => {
  test('mobile 390: 化学待机→倒试剂庆祝具体表扬，选项不被遮挡', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/subjects/chemistry');
    await page.getByRole('button', { name: /开始本轮练习/ }).click();
    const companion = page.locator('.scene-mission .xingya-companion');
    await expect(companion).toHaveAttribute('data-xingya-mood', 'idle');
    await page.getByRole('button', { name: '把蓝色试剂倒进烧杯' }).click();
    await expect(companion).toHaveAttribute('data-xingya-mood', 'celebrate');
    await expect(companion.locator('.xingya-line')).toContainText('倒进烧杯');
    await expect(companion.locator('[data-mascot-mood="celebrate"]')).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    // 星芽行点击穿透：选项仍可点
    await page.locator('.arena-option-btn').first().click();
    await expect(page.locator('.arena-feedback')).toBeVisible();
    await expect(companion).toHaveAttribute('data-xingya-mood', /celebrate|encourage/);
  });

  test('mobile 390: 历史看提示进入思考态', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/subjects/history');
    await page.getByRole('button', { name: /开始本轮练习/ }).click();
    await page.getByRole('button', { name: '需要一点提示' }).click();
    await expect(page.locator('.scene-stage .scene-companion')).toHaveAttribute(
      'data-xingya-mood',
      'thinking',
    );
    await expect(page.locator('.scene-bubble')).toContainText('我陪你想');
  });

  test('mobile 390: 生活小剧场选不太合适进入鼓励态可重选', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/subjects/chinese/life');
    await page.locator('.life-card', { hasText: '早上打招呼' }).click();
    const companion = page.locator('.life-stage .xingya-companion');
    await expect(companion).toHaveAttribute('data-xingya-mood', 'idle');
    await page.locator('.life-choice', { hasText: '低着头快步走过去' }).click();
    await expect(companion).toHaveAttribute('data-xingya-mood', 'encourage');
    await expect(companion.locator('.xingya-line')).toContainText('再选一次');
    await page.locator('.life-choice', { hasText: '李老师早上好' }).click();
    await expect(companion).toHaveAttribute('data-xingya-mood', 'celebrate');
    await expect(companion.locator('.xingya-line')).toContainText('接住了对方');
  });
});
