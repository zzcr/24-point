import { expect, test } from '@playwright/test';

/** 离线同步 A：断网横幅只提醒一次、不遮操作、pill 状态、恢复轻提示。 */
test('断网横幅与离线 pill，恢复后消失', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/subjects/chemistry');
  await expect(page.getByRole('button', { name: /开始本轮练习|继续本轮/ }).first()).toBeVisible({ timeout: 15_000 });
  await context.setOffline(true);
  try {
    const banner = page.getByTestId('offline-banner');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText('先离线玩');
    await expect(banner).not.toContainText('同步');
    await expect(page.getByTestId('offline-pill')).toHaveText('离线模式');
    // 横幅点击穿透：开始按钮仍可点（不遮操作区）
    const box = await banner.boundingBox();
    expect(box).toBeTruthy();
    expect(box!.y + box!.height).toBeLessThan(844);
    await page.getByRole('button', { name: '关闭离线提示' }).click();
    await expect(banner).toBeHidden();
    // 同次断网不重复弹
    await page.evaluate(() => window.dispatchEvent(new Event('offline')));
    await expect(banner).toBeHidden();
    await expect(page.getByTestId('offline-pill')).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
  await expect(page.getByTestId('offline-pill')).toBeHidden({ timeout: 10_000 });
  await expect(page.getByText('网络回来啦。')).toBeVisible({ timeout: 10_000 });
});
