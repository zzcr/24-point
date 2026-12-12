import { expect, test, type Page } from '@playwright/test';

/**
 * 字号三档 + 页面禁缩放（2026-12-12 用户决定：移动端缩放易误触、
 * 放大后横向平移看不全内容，改由字号三档承担可读性调节）：
 * 设置里切档后根字号与 token 整套变化、
 * 刷新后仍保持，且首页/对局页/结算页在三档下均无横向溢出。
 * 全新浏览器上下文自带空 IndexedDB，即新用户状态（默认中档）。
 *
 * 截图只写进 Playwright 的 testInfo 输出目录（CI 上自动创建），
 * 不能写绝对路径：此前写死 /home/hatch/... 在 CI 机器上不存在，
 * page.screenshot 会 ENOENT，导致两条溢出用例在 CI 上失败。
 */

async function openSettings(page: Page): Promise<void> {
  // 顶栏有桌面/移动两套设置按钮，CSS 按断点隐藏其中一套，只点可见的那颗
  await page.locator('button[aria-label="系统设置"]:visible').click();
  await expect(page.getByRole('dialog', { name: '系统设置' })).toBeVisible();
  // 弹窗有 0.2s 上滑入场动画，等它落稳再点，避免慢机器上点击命中抖动
  await page.waitForTimeout(350);
}

async function closeSettings(page: Page): Promise<void> {
  await page.getByRole('button', { name: '关闭' }).first().click();
  await expect(page.getByRole('dialog', { name: '系统设置' })).toHaveCount(0);
}

async function selectFontSize(page: Page, size: 'small' | 'medium' | 'large'): Promise<void> {
  await openSettings(page);
  await page.locator(`[data-font-size-option="${size}"]`).click();
  await expect(page.locator(`[data-font-size-option="${size}"]`)).toHaveAttribute('aria-checked', 'true');
  await closeSettings(page);
}

async function expectFontSizeApplied(page: Page, size: 'small' | 'medium' | 'large'): Promise<void> {
  const rootPx = size === 'small' ? '14px' : size === 'large' ? '18px' : '16px';
  const baseToken = size === 'small' ? '12px' : size === 'large' ? '16px' : '14px';
  await expect(page.locator('html')).toHaveAttribute('data-font-size', size);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe(rootPx);
  expect(
    await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--ss-font-size-base').trim()),
  ).toBe(baseToken);
}

async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement;
    return {
      docScroll: doc.scrollWidth,
      bodyScroll: document.body.scrollWidth,
      innerWidth: window.innerWidth,
      offenders: [...document.querySelectorAll('*')]
        .filter((el) => {
          const rect = el.getBoundingClientRect();
          return rect.width > 0 && (rect.right > window.innerWidth + 1 || rect.left < -1);
        })
        .slice(0, 5)
        .map((el) => `${el.tagName}.${String(el.className).slice(0, 60)} right=${Math.round(el.getBoundingClientRect().right)}`),
    };
  });
  expect(
    overflow.docScroll,
    `横向溢出：doc scrollWidth=${overflow.docScroll} > innerWidth=${overflow.innerWidth}，越界元素：${overflow.offenders.join(' | ')}`,
  ).toBeLessThanOrEqual(overflow.innerWidth + 1);
  expect(overflow.bodyScroll).toBeLessThanOrEqual(overflow.innerWidth + 1);
}

test('viewport locks zoom and font size defaults to medium', async ({ page }) => {
  await page.goto('/#/');

  const viewport = await page.locator('meta[name="viewport"]').getAttribute('content');
  expect(viewport).toContain('maximum-scale=1.0');
  expect(viewport).toContain('user-scalable=no');
  expect(viewport).toContain('width=device-width');

  await expectFontSizeApplied(page, 'medium');
});

test('font size switch applies immediately and persists after reload', async ({ page }) => {
  await page.goto('/#/');
  await expect(page.locator('.portal-today-hero')).toBeVisible();

  await selectFontSize(page, 'large');
  await expectFontSizeApplied(page, 'large');

  await page.reload();
  await expect(page.locator('.portal-today-hero')).toBeVisible();
  await expectFontSizeApplied(page, 'large');

  await selectFontSize(page, 'small');
  await expectFontSizeApplied(page, 'small');
});

test('home has no horizontal overflow at all three font sizes', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  for (const size of ['small', 'medium', 'large'] as const) {
    await page.goto('/#/');
    await expect(page.locator('.portal-today-hero')).toBeVisible();
    await selectFontSize(page, size);
    await expectNoHorizontalOverflow(page);
    await page.screenshot({ path: testInfo.outputPath(`home-${size}.png`) });

    // 移动端 390px：档位已通过设置持久化并生效，只换视口复查，不再反复开关弹窗
    await page.setViewportSize({ width: 390, height: 844 });
    await expectNoHorizontalOverflow(page);
    if (size === 'large') {
      await page.screenshot({ path: testInfo.outputPath('home-large-mobile.png') });
    }
    await page.setViewportSize({ width: 1280, height: 800 });
  }
});

test('play and summary pages have no horizontal overflow at large font size', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await page.goto('/#/');
  await expect(page.locator('.portal-today-hero')).toBeVisible();
  await selectFontSize(page, 'large');

  // 对局页：今日首战进带引导的演示题
  await page.getByRole('button', { name: '开始今日首战' }).click();
  await expect(page).toHaveURL(/#\/math24\/play$/);
  await expect(page.locator('.guide-banner')).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: testInfo.outputPath('play-large.png') });

  // 结算页：跳过引导后回首页，改走每日一题（单题），跳过即结算
  await page.locator('.guide-skip-btn').click();
  await expect(page.locator('.guide-banner')).toHaveCount(0);
  await page.getByRole('button', { name: '返回首页' }).click();
  await expect(page).toHaveURL(/#\/$/);
  await page.getByRole('button', { name: /每日一题/ }).click();
  await expect(page).toHaveURL(/#\/math24\/play$/);
  await expect(page.locator('.focus-progress-meta')).toContainText('第 1 / 1 题');
  await page.getByRole('button', { name: '跳过', exact: true }).click();
  // 跳过后出反馈区，单题局点“完成并查看战绩”才进结算页
  await page.getByRole('button', { name: '完成并查看战绩' }).click();
  await expect(page).toHaveURL(/#\/math24\/summary$/, { timeout: 15_000 });
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: testInfo.outputPath('summary-large.png') });
});
