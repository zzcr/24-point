import { expect, test, type Page } from '@playwright/test';

/**
 * 底部操作坞精简（第一批第 7 项）：
 * 主操作只留撤回、提示、跳过、更多（答完后反馈坞有“下一题”）；
 * 收藏与重置收到“更多”菜单（无限/冲刺模式另有“结算”）；按钮间距 12px，图标 + 文字标签保留。
 */

async function startDailyPuzzle(page: Page) {
  await page.goto('/#/');
  await page.getByRole('button', { name: /每日一题/ }).click();
  await expect(page).toHaveURL(/#\/math24\/play$/);
  await expect(page.locator('.num-card').first()).toBeVisible();
}

test('dock shows four main actions with a 12px gap', async ({ page }) => {
  await startDailyPuzzle(page);

  const bar = page.locator('.dock-action-bar');
  await expect(bar.getByRole('button', { name: '撤回' })).toBeVisible();
  await expect(bar.getByRole('button', { name: '提示' })).toBeVisible();
  await expect(bar.getByRole('button', { name: '跳过' })).toBeVisible();
  await expect(bar.getByRole('button', { name: '更多' })).toBeVisible();
  await expect(bar.getByRole('button', { name: '收藏' })).toHaveCount(0);
  await expect(bar.getByRole('button', { name: '重置' })).toHaveCount(0);
  await expect(bar.getByRole('button', { name: '结算' })).toHaveCount(0);

  // 图标 + 文字标签保留。
  await expect(bar.getByRole('button', { name: '更多' })).toContainText('更多');
  await expect(bar.getByRole('button', { name: '跳过' })).toContainText('跳过');

  const gap = await bar.evaluate((el) => getComputedStyle(el).gap);
  expect(gap).toBe('12px');
});

test('more menu holds bookmark and reset, and closes on Escape', async ({ page }) => {
  await startDailyPuzzle(page);

  await page.locator('.dock-action-bar').getByRole('button', { name: '更多' }).click();
  const menu = page.locator('.dock-more-popover');
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: '收藏' })).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: '重置' })).toBeVisible();
  // 训练单题局没有结算项。
  await expect(menu.getByRole('menuitem', { name: '结算' })).toHaveCount(0);

  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);

  // 点遮罩外区域也能关闭。
  await page.locator('.dock-action-bar').getByRole('button', { name: '更多' }).click();
  await expect(menu).toBeVisible();
  await page.mouse.click(180, 200);
  await expect(menu).toHaveCount(0);
});

test('bookmark and reset work from the more menu', async ({ page }) => {
  await startDailyPuzzle(page);

  // 先做一次融合，再从菜单里重置。
  await page.locator('.num-card').first().click();
  await page.getByRole('button', { name: '运算符 +' }).click();
  await page.locator('.num-card').nth(1).click();
  await expect(page.locator('.steps-trail')).toContainText('第1步');

  await page.locator('.dock-action-bar').getByRole('button', { name: '更多' }).click();
  await page.locator('.dock-more-popover').getByRole('menuitem', { name: '重置' }).click();
  await expect(page.locator('.dock-more-popover')).toHaveCount(0);
  await expect(page.locator('.steps-trail')).toContainText('选两张数字卡');

  // 收藏：点一次变“已收藏”。
  await page.locator('.dock-action-bar').getByRole('button', { name: '更多' }).click();
  await page.locator('.dock-more-popover').getByRole('menuitem', { name: '收藏' }).click();
  await page.locator('.dock-action-bar').getByRole('button', { name: '更多' }).click();
  await expect(page.locator('.dock-more-popover').getByRole('menuitem', { name: '已收藏' })).toBeVisible();
});

test('skipping a question still offers the next question', async ({ page }) => {
  // 每日一题是单题局，跳过即结算；用新手引导局（多题）验证跳过后出现“下一题”。
  await page.goto('/#/');
  await page.getByRole('button', { name: '开始今日首战' }).click();
  await expect(page).toHaveURL(/#\/math24\/play$/);
  await expect(page.locator('.guide-banner')).toBeVisible();
  await page.locator('.num-card').first().click();
  await page.getByRole('button', { name: '运算符 +' }).click();
  await page.locator('.num-card').nth(1).click();
  await expect(page.locator('.guide-banner')).toHaveCount(0);

  await page.locator('.dock-action-bar').getByRole('button', { name: '跳过' }).click();
  await expect(page.getByRole('button', { name: '下一题' })).toBeVisible();
});
