import { expect, test } from '@playwright/test';

// 音量钮换整体设置：专注页顶栏设置钮打开设置弹窗且暂停计时，
// 全站顶栏只留设置钮不再有独立音效钮。
test.describe('header settings entry', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('home header has settings but no standalone sound button', async ({ page }) => {
    await page.goto('/#/');
    await expect(page.locator('.top-header')).toBeVisible();
    await expect(page.getByRole('button', { name: '切换音效' })).toHaveCount(0);
    // 设置收进菜单：顶栏只剩品牌/我的/菜单，展开菜单后进设置。
    await expect(page.locator('.mobile-top-right').getByRole('button', { name: '系统设置' })).toHaveCount(0);
    await page.getByRole('button', { name: '展开或折叠导航菜单' }).click();
    const settings = page.locator('.header-utility-row').getByRole('button', { name: '系统设置' });
    await expect(settings).toBeVisible();
    const box = await settings.boundingBox();
    expect(Math.round(box!.width)).toBeGreaterThanOrEqual(44);
    expect(Math.round(box!.height)).toBe(44);
    await settings.click();
    const dialog = page.getByRole('dialog', { name: '系统设置' });
    await expect(dialog).toBeVisible();
    // 弹窗关闭钮与开关钮 44 高
    const closeBox = await dialog.getByRole('button', { name: '关闭', exact: true }).boundingBox();
    expect(Math.round(closeBox!.height)).toBe(44);
    const toggleBox = await dialog
      .locator('.toggle-row')
      .nth(1)
      .getByRole('button')
      .boundingBox();
    expect(Math.round(toggleBox!.height)).toBeGreaterThanOrEqual(44);
    await dialog.getByRole('button', { name: '关闭', exact: true }).click();
    await expect(dialog).toBeHidden();
  });

  test('game settings pauses timer and resumes on close', async ({ page }) => {
    await page.goto('/#/games/2048');
    await expect(page.locator('.focus-topbar')).toBeVisible();
    const skip = page.getByRole('button', { name: '跳过' });
    if (await skip.isVisible().catch(() => false)) await skip.click();
    await expect(page.getByRole('button', { name: '切换音效' })).toHaveCount(0);
    // 走一步让计时启动
    await page.keyboard.press('ArrowLeft');
    const timerChip = page.locator('.game-hud-chip').nth(2);
    await expect(timerChip).toContainText(/0:0[1-9]/, { timeout: 5000 });
    await page.getByRole('button', { name: '更多操作' }).click();
    await page.getByRole('menuitem', { name: '系统设置' }).click();
    const dialog = page.getByRole('dialog', { name: '系统设置' });
    await expect(dialog).toBeVisible();
    const pausedText = (await timerChip.textContent())?.trim();
    await page.waitForTimeout(2200);
    expect((await timerChip.textContent())?.trim()).toBe(pausedText);
    await dialog.getByRole('button', { name: '关闭', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect
      .poll(async () => (await timerChip.textContent())?.trim(), { timeout: 4000 })
      .not.toBe(pausedText);
  });
});
