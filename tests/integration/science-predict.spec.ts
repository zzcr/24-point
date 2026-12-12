import { expect, test } from '@playwright/test';

test('predict experiment: guess, reveal conclusion, reset, switch experiment', async ({ page }) => {
  await page.goto('/#/science');
  const panel = page.locator('.predict-panel');
  await panel.scrollIntoViewIfNeeded();
  await expect(panel.getByText('先猜后看 · 变量实验')).toBeVisible();
  await expect(panel.getByText(/地轴不再倾斜/)).toBeVisible();

  // 猜错不惩罚：揭晓结论并鼓励
  await panel.getByRole('button', { name: /白天会消失/ }).click();
  await expect(panel.getByText('很好的猜想')).toBeVisible();
  await expect(panel.locator('.predict-conclusion')).toContainText('四季来自地轴倾斜');
  await expect(panel.locator('.predict-scene')).toBeVisible();

  // 再猜一次后猜对
  await panel.getByRole('button', { name: '再猜一次' }).click();
  await panel.getByRole('button', { name: /没有明显的四季变化/ }).click();
  await expect(panel.getByText('猜对啦', { exact: true })).toBeVisible();

  // 切换到实验二
  await panel.getByRole('tab', { name: /地球不自转了/ }).click();
  await expect(panel.getByText(/停止自转/)).toBeVisible();
  await panel.getByRole('button', { name: /一半地球永远白天/ }).click();
  await expect(panel.locator('.predict-conclusion')).toContainText('昼夜交替来自地球自转');

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBe(0);
});
