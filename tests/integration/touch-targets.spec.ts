import { expect, test, type Locator, type Page } from '@playwright/test';

/**
 * 触摸目标统一到 44px（第一批第 6 项）：只在 ≤640px 内修四处——
 * 顶栏按钮、引导跳过、步骤 chip、底部坞按钮。
 * 360px 宽手机视口下逐项量取 boundingBox 断言。
 */
test.use({ viewport: { width: 360, height: 800 } });

async function expectMin44(locator: Locator, label: string) {
  const box = await locator.first().boundingBox();
  expect(box, `${label} 应可见可量`).not.toBeNull();
  // 四舍五入：44px 的按钮在缩放视口下量出来可能是 43.9999。
  expect(Math.round(box!.width), `${label} 宽度`).toBeGreaterThanOrEqual(44);
  expect(Math.round(box!.height), `${label} 高度`).toBeGreaterThanOrEqual(44);
}

async function startDailyPuzzle(page: Page) {
  await page.goto('/#/');
  await page.getByRole('button', { name: /每日一题/ }).click();
  await expect(page).toHaveURL(/#\/math24\/play$/);
  await expect(page.locator('.num-card').first()).toBeVisible();
}

test('topbar buttons and dock buttons are at least 44px on a 360px phone', async ({ page }) => {
  await startDailyPuzzle(page);

  // 顶栏：退出、暂停、首页、音效四个按钮。
  for (const name of ['退出并返回大厅', '暂停计时', '返回首页', '切换音效']) {
    await expectMin44(page.getByRole('button', { name }), `顶栏按钮「${name}」`);
  }

  // 底部坞：撤回、提示、跳过、更多四个主操作（第 7 项后收藏/重置收进“更多”菜单）。
  for (const name of ['撤回', '提示', '跳过', '更多']) {
    await expectMin44(page.locator('.dock-action-bar').getByRole('button', { name }), `底部坞按钮「${name}」`);
  }

  // “更多”菜单里的收藏、重置同样不小于 44px。
  await page.locator('.dock-action-bar').getByRole('button', { name: '更多' }).click();
  await expect(page.locator('.dock-more-popover')).toBeVisible();
  for (const name of ['收藏', '重置']) {
    await expectMin44(page.locator('.dock-more-popover').getByRole('menuitem', { name }), `更多菜单「${name}」`);
  }
  await page.keyboard.press('Escape');
  await expect(page.locator('.dock-more-popover')).toHaveCount(0);
});

test('step chips are at least 44px tall after a fusion', async ({ page }) => {
  await startDailyPuzzle(page);

  // 做一次融合，步骤轨迹出现 chip。
  await page.locator('.num-card').first().click();
  await page.getByRole('button', { name: '运算符 +' }).click();
  await page.locator('.num-card').nth(1).click();
  await expect(page.locator('.steps-trail')).toContainText('第1步');

  await expectMin44(page.locator('.steps-trail .step-chip'), '步骤 chip');
});

test('guide skip button has a 44px hit area without growing the banner', async ({ page }) => {
  await page.goto('/#/');
  await page.getByRole('button', { name: '开始今日首战' }).click();
  await expect(page).toHaveURL(/#\/math24\/play$/);
  const guide = page.locator('.guide-banner');
  await expect(guide).toBeVisible();

  const skip = page.getByRole('button', { name: '跳过引导' });
  const box = await skip.boundingBox();
  expect(box).not.toBeNull();

  // 跳过按钮视觉高度保持 < 44px（不撑高横幅），但在按钮上方 5px 处点按仍能命中（透明热区扩展）。
  expect(box!.height).toBeLessThan(44);
  await page.mouse.click(box!.x + box!.width / 2, box!.y - 5);
  await expect(guide).toHaveCount(0);
});
