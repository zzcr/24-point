import { expect, test } from '@playwright/test';

// 数字等宽：根部声明 tabular-nums 继承全站，分数/步数/计时/统计宽度不跳动。
test.use({ viewport: { width: 390, height: 844 } });

async function numericProbe(page: import('@playwright/test').Page, selector: string) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const cs = getComputedStyle(el);
    // 用同字体探针量测窄数字与宽数字的宽度：等宽时应基本一致
    const probe = document.createElement('span');
    probe.style.cssText = `position:absolute;visibility:hidden;font:${cs.font};font-variant-numeric:${cs.fontVariantNumeric};white-space:nowrap;`;
    document.body.appendChild(probe);
    probe.textContent = '1111';
    const narrow = probe.getBoundingClientRect().width;
    probe.textContent = '8888';
    const wide = probe.getBoundingClientRect().width;
    probe.remove();
    return {
      variant: cs.fontVariantNumeric,
      narrow,
      wide,
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
      scrollX: window.scrollX,
    };
  }, selector);
}

test('game hud chips use tabular nums and digit widths match', async ({ page }) => {
  await page.goto('/#/games/2048');
  await expect(page.locator('.game-hud-chip').first()).toBeVisible();
  const m = await numericProbe(page, '.game-hud-chip');
  expect(m).not.toBeNull();
  expect(m!.variant).toContain('tabular-nums');
  expect(Math.abs(m!.narrow - m!.wide)).toBeLessThanOrEqual(1);
  expect(m!.scrollW).toBeLessThanOrEqual(m!.innerW);
  expect(m!.scrollX).toBe(0);
});

test('archive stat values use tabular nums', async ({ page }) => {
  await page.goto('/#/archive');
  await expect(page.locator('.stat-box-val').first()).toBeVisible();
  const m = await numericProbe(page, '.stat-box-val');
  expect(m).not.toBeNull();
  expect(m!.variant).toContain('tabular-nums');
  expect(Math.abs(m!.narrow - m!.wide)).toBeLessThanOrEqual(1);
  expect(m!.scrollW).toBeLessThanOrEqual(m!.innerW);
  expect(m!.scrollX).toBe(0);
});

test('home inherits tabular nums at root', async ({ page }) => {
  await page.goto('/#/');
  await expect(page.locator('.top-header')).toBeVisible();
  const m = await numericProbe(page, 'body');
  expect(m).not.toBeNull();
  expect(m!.variant).toContain('tabular-nums');
  expect(m!.scrollW).toBeLessThanOrEqual(m!.innerW);
});
