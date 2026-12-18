import { expect, test, type Page } from '@playwright/test';

/**
 * 移动端锁横移/禁缩放回归（2026-12-12 用户真机反馈）：
 * 页面整体能左右拖、刷新进来左右内容看不全、缩放易误触。
 * 实测 scale=1 时档案/报告无横向溢出，根因是 viewport 允许缩放 +
 * touch-action:auto，误触放大后可横向平移。修复为 viewport 禁缩放 +
 * html/body touch-action + overflow-x:clip。2026-12-16 真机反馈全站双击仍放大：
 * iOS 对 pan-y 约束有限，改 manipulation + 全站 zoomShield 多层屏蔽。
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
  expect(state.htmlTouchAction).toBe('manipulation');
  expect(state.bodyTouchAction).toBe('manipulation');
  expect(['hidden', 'clip']).toContain(state.htmlOverflowX);
  expect(['hidden', 'clip']).toContain(state.bodyOverflowX);
}

for (const viewport of [
  { width: 390, height: 844 },
  { width: 375, height: 667 },
]) {
  test(`me center cannot scroll or zoom horizontally at ${viewport.width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize(viewport);
    await page.goto('/#/me');
    await expect(page.getByTestId('me-center')).toBeVisible();

    const viewportMeta = await page.locator('meta[name="viewport"]').getAttribute('content');
    expect(viewportMeta).toContain('maximum-scale=1.0');
    expect(viewportMeta).toContain('user-scalable=no');

    const tabs = page.locator('.me-entry');
    await expect(tabs).toHaveCount(6);
    for (let i = 0; i < 5; i += 1) {
      await page.goto('/#/me');
      await tabs.nth(i).click();
      await page.waitForTimeout(200);
      await expectLocked(page);
    }
    await page.screenshot({ path: testInfo.outputPath(`archive-locked-${viewport.width}.png`) });
  });
}

test('double-tap zoom is shielded site-wide without swallowing taps or scroll', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ['/#/', '/#/puzzles', '/#/games']) {
    await page.goto(route);
    await page.waitForTimeout(400);
    const result = await page.evaluate(() => {
      const target = document.querySelector('h1, h2, p') ?? document.body;
      const mkTouch = () =>
        new Touch({ identifier: 1, target, clientX: 120, clientY: 300 });
      const fireTouchEnd = () => {
        const event = new TouchEvent('touchend', {
          bubbles: true,
          cancelable: true,
          touches: [],
          changedTouches: [mkTouch()],
        });
        target.dispatchEvent(event);
        return event.defaultPrevented;
      };
      const first = fireTouchEnd();
      const second = fireTouchEnd();
      const dbl = new MouseEvent('dblclick', { bubbles: true, cancelable: true });
      target.dispatchEvent(dbl);
      const gesture = new Event('gesturestart', { bubbles: true, cancelable: true });
      target.dispatchEvent(gesture);
      return {
        first,
        second,
        dblPrevented: dbl.defaultPrevented,
        gesturePrevented: gesture.defaultPrevented,
        scale: window.visualViewport?.scale ?? 1,
        scrollX: window.scrollX,
        appTouchAction: getComputedStyle(document.querySelector('#app')!).touchAction,
      };
    });
    expect(result.first, `${route} 首次点按不应被拦`).toBe(false);
    expect(result.second, `${route} 双击第二次 touchend 应被拦`).toBe(true);
    expect(result.dblPrevented, `${route} dblclick 应被拦`).toBe(true);
    expect(result.gesturePrevented, `${route} gesturestart 应被拦`).toBe(true);
    expect(result.scale).toBe(1);
    expect(result.scrollX).toBe(0);
    expect(result.appTouchAction).toBe('manipulation');
  }

  // 纵向滚动仍可用、按钮连点不吞：首页滚动后 scrollY 变化，连点按钮两次都收到 click。
  await page.goto('/#/');
  await page.waitForTimeout(400);
  const scrollY = await page.evaluate(async () => {
    window.scrollTo(0, 600);
    await new Promise((r) => setTimeout(r, 120));
    return window.scrollY;
  });
  expect(scrollY).toBeGreaterThan(0);
  const clicks = await page.evaluate(() => {
    const button = document.querySelector('button');
    if (!button) return -1;
    let count = 0;
    button.addEventListener('click', () => { count += 1; });
    const mk = () => new TouchEvent('touchend', {
      bubbles: true, cancelable: true, touches: [],
      changedTouches: [new Touch({ identifier: 2, target: button, clientX: 60, clientY: 60 })],
    });
    const a = mk(); button.dispatchEvent(a);
    const b = mk(); button.dispatchEvent(b);
    button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    return a.defaultPrevented || b.defaultPrevented ? -2 : count;
  });
  expect(clicks).toBe(2);
  await page.screenshot({ path: testInfo.outputPath('double-tap-shield-390.png') });
});
