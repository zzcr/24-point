import { expect, test } from '@playwright/test';

/**
 * 回归：直链对局页空白（2026-12-10 线上实测）。
 * 无对局状态直接进 /#/math24/play，应回到大厅而不是永久空白；
 * 结算页直链同理。全新浏览器上下文自带空 IndexedDB，即无对局状态。
 */
test('deep link to the play page without a session lands on the lobby', async ({ page }) => {
  await page.goto('/#/math24/play');

  // 守卫在 store 初始化完成后把无对局的访问拦回大厅
  await expect(page).toHaveURL(/#\/math24$/, { timeout: 15_000 });
  // 大厅正常渲染：5 颗难度星球可见，主舞台不再空白
  await expect(page.getByLabel('选择 5 个难度星球')).toBeVisible();
  await expect(page.locator('.planet-grid')).toBeVisible();
  await expect(page.locator('main')).not.toBeEmpty();
});

test('deep link to the summary page without a completed session lands on the lobby', async ({ page }) => {
  await page.goto('/#/math24/summary');

  await expect(page).toHaveURL(/#\/math24$/, { timeout: 15_000 });
  await expect(page.getByLabel('选择 5 个难度星球')).toBeVisible();
  await expect(page.locator('main')).not.toBeEmpty();
});

test('deep link to a quiz page without an active quiz lands on its module page', async ({ page }) => {
  await page.goto('/#/science/quiz');

  await expect(page).toHaveURL(/#\/science$/, { timeout: 15_000 });
  await expect(page.locator('main')).not.toBeEmpty();
});
