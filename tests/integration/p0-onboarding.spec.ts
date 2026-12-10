import { expect, test } from '@playwright/test';

/**
 * P0 冒烟：新用户首页见今日主推卡 → 点“开始今日首战” →
 * 对局出现 3 步引导横幅 → 点卡、+、卡完成第一次融合后横幅消失。
 * 全新浏览器上下文自带空 IndexedDB，即新用户状态。
 */
test('new user sees the today hero and completes the 3-step guide', async ({ page }) => {
  await page.goto('/#/');

  await expect(page.locator('.portal-today-hero')).toBeVisible();
  await expect(page.getByRole('button', { name: '开始今日首战' })).toBeVisible();

  await page.getByRole('button', { name: '开始今日首战' }).click();

  await expect(page).toHaveURL(/#\/math24\/play$/);
  const guide = page.locator('.guide-banner');
  await expect(guide).toBeVisible();
  await expect(guide).toContainText('计时已暂停');
  await expect(guide).toContainText('第 1 步');

  // 第 1 步：点一张数字卡
  await page.locator('.num-card').first().click();
  await expect(guide).toContainText('第 2 步');

  // 第 2 步：点 + 号（引导期间其他运算符被禁用）
  await expect(page.getByRole('button', { name: '运算符 +' })).toBeEnabled();
  // 减号按钮的无障碍名用的是全角减号 '−'（formatOperatorSymbol），不是 ASCII '-'。
  await expect(page.getByRole('button', { name: '运算符 −' })).toBeDisabled();
  await page.getByRole('button', { name: '运算符 +' }).click();
  await expect(guide).toContainText('第 3 步');

  // 第 3 步：再点一张不同的卡，完成第一次融合后引导横幅消失
  await page.locator('.num-card').nth(1).click();
  await expect(guide).toHaveCount(0);
  await expect(page.locator('.steps-trail')).toContainText('第1步');
});

test('today hero shows the daily puzzle entry', async ({ page }) => {
  await page.goto('/#/');

  await expect(page.locator('.portal-today-hero')).toBeVisible();
  await expect(page.getByRole('button', { name: /每日一题/ })).toBeVisible();

  await page.getByRole('button', { name: /每日一题/ }).click();
  await expect(page).toHaveURL(/#\/math24\/play$/);
  await expect(page.locator('.focus-progress-meta')).toContainText('第 1 / 1 题');
});
