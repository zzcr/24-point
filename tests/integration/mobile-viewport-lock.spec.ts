import { expect, test, type Page } from '@playwright/test';

/**
 * 移动端锁横移/禁缩放回归（2026-12-12 用户真机反馈）：
 * 页面整体能左右拖、刷新进来左右内容看不全、缩放易误触。
 * 实测 scale=1 时档案/报告无横向溢出，根因是 viewport 允许缩放 +
 * touch-action:auto，误触放大后可横向平移。修复为 viewport 禁缩放 +
 * html/body touch-action:pan-y + overflow-x:clip。
 * 本用例锁住：meta、计算样式、5 个 tab 无溢出且 scrollX 恒为 0。
 */

async function expectLocked(page: Page): Promise<void> {
  const state = await page.evaluate(() => {
    window.scrollTo(100, window.scrollY);
    const html = getComputedStyle(document.documentElement);
    const body = getComputedStyle(document.body);
    return {
      innerWidth: window.innerWidth,
      docScrollWidth: document.documentElement.scrollWidth,
      bodyScrollWidth: document.body.scrollWidth,
      scrollX: window.scrollX,
      scale: window.visualViewport?.scale ?? 1,
      htmlTouchAction: html.touchAction,
      bodyTouchAction: body.touchAction,
      htmlOverflowX: html.overflowX,
      bodyOverflowX: body.overflowX,
      offenders: [...document.querySelectorAll('*')]
        .filter((el) => {
          const rect = el.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0 && (rect.right > window.innerWidth + 1 || rect.left < -1);
        })
        .slice(0, 5)
        .map((el) => `${el.tagName}.${String(el.className).slice(0, 60)}`),
    };
  });
  expect(state.docScrollWidth, `越界元素：${state.offenders.join(' | ')}`).toBe(state.innerWidth);
  expect(state.bodyScrollWidth).toBe(state.innerWidth);
  expect(state.offenders).toEqual([]);
  expect(state.scrollX).toBe(0);
  expect(state.scale).toBe(1);
  expect(state.htmlTouchAction).toBe('pan-y');
  expect(state.bodyTouchAction).toBe('pan-y');
  expect(['hidden', 'clip']).toContain(state.htmlOverflowX);
  expect(['hidden', 'clip']).toContain(state.bodyOverflowX);
}

for (const viewport of [
  { width: 390, height: 844 },
  { width: 375, height: 667 },
]) {
  test(`archive tabs cannot scroll or zoom horizontally at ${viewport.width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize(viewport);
    await page.goto('/#/archive');
    await expect(page.locator('.tab-bar')).toBeVisible();

    const viewportMeta = await page.locator('meta[name="viewport"]').getAttribute('content');
    expect(viewportMeta).toContain('maximum-scale=1.0');
    expect(viewportMeta).toContain('user-scalable=no');

    const tabs = page.locator('.tab-bar button');
    await expect(tabs).toHaveCount(5);
    for (let i = 0; i < 5; i += 1) {
      await tabs.nth(i).click();
      await page.waitForTimeout(200);
      await expectLocked(page);
    }
    await page.screenshot({ path: testInfo.outputPath(`archive-locked-${viewport.width}.png`) });
  });
}
