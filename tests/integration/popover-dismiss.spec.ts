import { expect, test } from '@playwright/test';

/**
 * 全站 popover / 下拉菜单点击空白处与 Esc 关闭回归测试：
 * - 益智游戏右上角「···」菜单点击空白处关闭、不误触底下按钮、支持 Esc 关闭
 * - 思维动画馆底栏「更多设置」与「举一反三」气泡点击空白处关闭、相邻切换与 Esc 不误退
 * - 移动端顶栏展开菜单点击页面空白处自动收起
 */

test('当益智游戏右上角更多菜单打开时点击空白处或按 Esc 应该关闭且不误触底下元素', async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('starsprout.arcade.guideSeen.v1', JSON.stringify(['2048']));
  });
  await page.goto('/#/games/2048');
  await expect(page.locator('.game-play-topbar')).toBeVisible();

  const moreBtn = page.getByRole('button', { name: '更多操作' });
  const menu = page.locator('.game-more-menu');

  // 打开菜单后点击页面空白处（左上角返回按钮上不会触发跳转）
  await moreBtn.click();
  await expect(menu).toBeVisible();

  // 点击顶部返回游戏馆按钮（位于菜单外），应只关闭菜单、不触发路由跳转。
  await page.getByRole('button', { name: '返回益智游戏馆' }).click();
  await expect(menu).toHaveCount(0);
  await expect(page).toHaveURL(/#\/games\/2048$/);

  // 再次打开后按 Esc 关闭
  await moreBtn.click();
  await expect(menu).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
});

test('当思维动画馆底栏气泡打开时点击空白处或按 Esc 应该关闭且不误退回题库', async ({ page }) => {
  await page.goto('/#/puzzles/g3-chicken');
  await expect(page).toHaveURL(/#\/puzzles\/g3-chicken$/);

  // 1. 思考态打开「举一反三」气泡，点击舞台空白处关闭
  const variantBtn = page.getByRole('button', { name: /举一反三/ });
  const variantPopover = page.locator('.puzzle-variant-popover');
  await variantBtn.click();
  await expect(variantPopover).toBeVisible();

  await page.mouse.click(240, 220);
  await expect(variantPopover).toHaveCount(0);

  // 2. 进入引导态，打开「更多设置」气泡
  await page.getByRole('button', { name: '一步步看' }).click();
  const moreBtn = page.getByRole('button', { name: '更多设置' });
  const morePopover = page.locator('.mini-more-wrap .mini-more-popover');
  await moreBtn.click();
  await expect(morePopover).toBeVisible();

  // 一键切到相邻的「举一反三」气泡
  await page.getByRole('button', { name: /举一反三/ }).click();
  await expect(morePopover).toHaveCount(0);
  await expect(variantPopover).toBeVisible();

  // 按 Esc 应仅关闭气泡，停留在播放页不退回题库列表
  await page.keyboard.press('Escape');
  await expect(variantPopover).toHaveCount(0);
  await expect(page).toHaveURL(/#\/puzzles\/g3-chicken$/);
});

test('当移动端顶栏菜单展开时点击下方内容空白处应该自动收起', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/');

  const header = page.locator('.top-header');
  const toggleBtn = page.locator('.mobile-menu-toggle');
  await expect(toggleBtn).toBeVisible();

  await toggleBtn.click();
  await expect(header).toHaveClass(/mobile-menu-open/);

  // 点击页面下方空白处，菜单应收起
  await page.mouse.click(195, 760);
  await expect(header).not.toHaveClass(/mobile-menu-open/);
});
