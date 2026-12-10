import { expect, test } from '@playwright/test';

/**
 * 显式暂停按钮（第一批第 2 项）：
 * 计时器旁的暂停按钮 → 遮罩（继续 / 重开本局 / 退出，写明进度已保存）；
 * 暂停期间计时冻结，恢复时 300ms 淡出后再走表；引导期间暂停按钮禁用。
 * 用每日一题开局（无新手引导），全新上下文即新用户状态。
 */

async function startDailyPuzzle(page: import('@playwright/test').Page) {
  await page.goto('/#/');
  await expect(page.locator('.portal-today-hero')).toBeVisible();
  await page.getByRole('button', { name: /每日一题/ }).click();
  await expect(page).toHaveURL(/#\/math24\/play$/);
  await expect(page.getByRole('button', { name: '暂停计时' })).toBeVisible();
}

test('pause freezes the timer and resume restarts it after a fade', async ({ page }) => {
  await startDailyPuzzle(page);

  const timer = page.locator('.focus-timer-pill');
  await expect(timer).toBeVisible();

  await page.getByRole('button', { name: '暂停计时' }).click();
  const overlay = page.locator('.pause-overlay');
  await expect(overlay).toBeVisible();
  await expect(overlay).toContainText('进度已保存');
  await expect(page.getByRole('button', { name: '继续' })).toBeVisible();
  await expect(page.getByRole('button', { name: '重开本局' })).toBeVisible();
  await expect(page.getByRole('button', { name: '退出到大厅' })).toBeVisible();

  // 暂停期间计时冻结：等 1.5 秒，表盘读数不变。
  const frozen = (await timer.textContent()) ?? '';
  await page.waitForTimeout(1500);
  expect(await timer.textContent()).toBe(frozen);

  // 恢复：300ms 淡出后走表，等 2.5 秒读数前进。
  await page.getByRole('button', { name: '继续' }).click();
  await expect(overlay).toHaveCount(0);
  await page.waitForTimeout(2500);
  expect(await timer.textContent()).not.toBe(frozen);
});

test('pause then restart resets the current question', async ({ page }) => {
  await startDailyPuzzle(page);

  // 先做一次融合（选卡 → + → 再选一张卡），步骤轨迹出现“第1步”。
  await page.locator('.num-card').first().click();
  await page.getByRole('button', { name: '运算符 +' }).click();
  await page.locator('.num-card').nth(1).click();
  await expect(page.locator('.steps-trail')).toContainText('第1步');

  await page.getByRole('button', { name: '暂停计时' }).click();
  await expect(page.locator('.pause-overlay')).toBeVisible();
  await page.getByRole('button', { name: '重开本局' }).click();
  await expect(page.locator('.pause-overlay')).toHaveCount(0);
  await expect(page.locator('.steps-trail')).toContainText('选两张数字卡');
});

test('pause then exit returns to the lobby', async ({ page }) => {
  await startDailyPuzzle(page);

  await page.getByRole('button', { name: '暂停计时' }).click();
  await expect(page.locator('.pause-overlay')).toBeVisible();
  await page.getByRole('button', { name: '退出到大厅' }).click();
  await expect(page).toHaveURL(/#\/math24$/);
});

test('pause button is disabled while the guide is active', async ({ page }) => {
  await page.goto('/#/');
  await page.getByRole('button', { name: '开始今日首战' }).click();
  await expect(page).toHaveURL(/#\/math24\/play$/);
  await expect(page.locator('.guide-banner')).toBeVisible();
  await expect(page.getByRole('button', { name: '暂停计时' })).toBeDisabled();
});
