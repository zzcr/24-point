import { expect, test, type Page } from '@playwright/test';

const DISMISSED_KEY = 'starsprout.landscape-hint.dismissed.v1';

// 提示不常现、可关闭、自动关闭、不遮操作区域（用户 2026-12-13 原则）。
// 横屏提示只在全屏竖屏出现；headless 常拒绝原生全屏，桩掉
// requestFullscreen 让全屏态成立（方向锁定失败已被产品代码吞掉）。
async function stubFullscreen(page: Page): Promise<void> {
  await page.addInitScript(() => {
    Element.prototype.requestFullscreen = () => Promise.resolve();
  });
}

async function enterFullscreen(page: Page): Promise<void> {
  await page.getByRole('button', { name: /全屏观看/ }).first().click();
  await expect(page.locator('.earth-canvas-wrap.is-fullscreen')).toBeVisible();
}

test.describe('横屏提示不常现', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('可手动关闭，刷新后不再出现，且不遮舞台中心', async ({ page }) => {
    await stubFullscreen(page);
    await page.goto('/#/science');
    await page.evaluate((key) => window.localStorage.removeItem(key), DISMISSED_KEY);
    await page.reload();
    await enterFullscreen(page);

    const hint = page.locator('.stage-landscape-hint');
    await expect(hint).toBeVisible();
    await expect(hint).toContainText('横屏观看，信息更多');

    const layout = await page.evaluate(() => {
      const hintEl = document.querySelector('.stage-landscape-hint');
      const stageEl = document.querySelector('.earth-canvas-wrap.is-fullscreen');
      const closeEl = document.querySelector('.stage-landscape-hint-close');
      if (!hintEl || !stageEl || !closeEl) return null;
      const hintBox = hintEl.getBoundingClientRect();
      const stageBox = stageEl.getBoundingClientRect();
      const closeBox = closeEl.getBoundingClientRect();
      return {
        hintCenterY: hintBox.top + hintBox.height / 2,
        stageCenterY: stageBox.top + stageBox.height / 2,
        hintPointerEvents: getComputedStyle(hintEl).pointerEvents,
        closeWidth: closeBox.width,
        closeHeight: closeBox.height,
        scrollWidth: document.documentElement.scrollWidth,
        scrollX: window.scrollX,
      };
    });
    expect(layout).not.toBeNull();
    // 不居中遮舞台：提示在下半区，容器点击穿透，关闭钮 ≥44px
    expect(layout!.hintCenterY).toBeGreaterThan(layout!.stageCenterY);
    expect(layout!.hintPointerEvents).toBe('none');
    expect(layout!.closeWidth).toBeGreaterThanOrEqual(44);
    expect(layout!.closeHeight).toBeGreaterThanOrEqual(44);
    expect(layout!.scrollWidth).toBeLessThanOrEqual(390);
    expect(layout!.scrollX).toBe(0);

    await page.getByRole('button', { name: '关闭横屏提示' }).click();
    await expect(hint).toBeHidden();
    expect(await page.evaluate((key) => window.localStorage.getItem(key), DISMISSED_KEY)).toBe('1');

    await page.getByRole('button', { name: '退出全屏' }).click();
    await page.reload();
    await enterFullscreen(page);
    await expect(page.locator('.stage-landscape-hint')).toBeHidden();
  });

  test('5 秒自动消失并记住已读', async ({ page }) => {
    await stubFullscreen(page);
    await page.goto('/#/science');
    await page.evaluate((key) => window.localStorage.removeItem(key), DISMISSED_KEY);
    await page.reload();
    await enterFullscreen(page);

    const hint = page.locator('.stage-landscape-hint');
    await expect(hint).toBeVisible();
    await expect(hint).toBeHidden({ timeout: 8000 });
    expect(await page.evaluate((key) => window.localStorage.getItem(key), DISMISSED_KEY)).toBe('1');
  });
});
