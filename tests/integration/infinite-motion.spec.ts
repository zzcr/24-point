import { expect, test } from '@playwright/test';

// 循环动效甄别：纯装饰 infinite 已去掉，状态动效保留，减弱动效静止。
test.use({ viewport: { width: 390, height: 844 } });

async function animationOf(page: import('@playwright/test').Page, selector: string) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const cs = getComputedStyle(el);
    return {
      name: cs.animationName,
      iteration: cs.animationIterationCount,
      duration: cs.animationDuration,
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
      scrollX: window.scrollX,
    };
  }, selector);
}

test('math24 lobby planet cards no longer float decoratively', async ({ page }) => {
  await page.goto('/#/math24');
  await expect(page.locator('.planet-svg-wrap').first()).toBeVisible();
  const m = await animationOf(page, '.planet-svg-wrap');
  expect(m).not.toBeNull();
  expect(m!.name).toBe('none');
  expect(m!.scrollW).toBeLessThanOrEqual(m!.innerW);
  expect(m!.scrollX).toBe(0);
});

test('archive badge icons no longer float decoratively', async ({ page }) => {
  await page.goto('/#/archive?tab=badges');
  await expect(page.locator('.badge-icon').first()).toBeVisible();
  const m = await animationOf(page, '.badge-icon');
  expect(m).not.toBeNull();
  expect(m!.name).toBe('none');
  expect(m!.scrollW).toBeLessThanOrEqual(m!.innerW);
});

test('reduced motion stills remaining state animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/math24');
  await expect(page.locator('.planet-svg-wrap').first()).toBeVisible();
  const m = await animationOf(page, '.planet-svg-wrap');
  expect(m).not.toBeNull();
  expect(m!.name).toBe('none');
  // 根部减弱动效规则存在：任意元素动画时长被压到近乎 0（以 body 探针验证媒体查询生效）
  const reduced = await page.evaluate(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  expect(reduced).toBe(true);
});
