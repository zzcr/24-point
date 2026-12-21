import { expect, test } from '@playwright/test';

test('home renders and opens a learning module', async ({ page }) => {
  await page.goto('/#/');

  await expect(page.locator('.portal-tile', { hasText: '数学' })).toBeVisible();
  await page.locator('.portal-tile', { hasText: '数学' }).click();

  await expect(page).toHaveURL(/#\/subjects\/math/);
  await page.locator('.subject-module-card', { hasText: '速算 24 点' }).click();

  await expect(page).toHaveURL(/#\/math24/);
  await expect(page.getByRole('heading', { name: '选择难度星球 · 点击即刻出征' })).toBeVisible();
});

for (const width of [1280, 1024] as const) {
  test.describe(`desktop header layout ${width}px`, () => {
    test.use({ viewport: { width, height: 800 } });

    test('当 PC 顶栏展示全部模块时导航不应超出玻璃面板', async ({ page }) => {
      await page.goto('/#/');

      const header = page.locator('.top-header');
      await expect(header).toBeVisible();
      await expect(page.locator('.header-nav-tabs .nav-pill')).toHaveCount(9);

      const layout = await header.evaluate((element) => {
        const bounds = element.getBoundingClientRect();
        const items = Array.from(
          element.querySelectorAll(
            '.brand-btn, .header-nav-tabs .nav-pill, .desktop-util-group .menu-toggle-btn, .desktop-util-group .icon-btn, .desktop-only-profile',
          ),
        );
        return {
          headerWidth: bounds.width,
          overflows: items
            .map((item) => {
              const rect = item.getBoundingClientRect();
              return {
                label: (item.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 24),
                right: rect.right - bounds.right,
                left: bounds.left - rect.left,
                bottom: rect.bottom - bounds.bottom,
                top: bounds.top - rect.top,
              };
            })
            .filter((item) => item.right > 1 || item.left > 1 || item.bottom > 1 || item.top > 1),
        };
      });

      expect(layout.headerWidth).toBeGreaterThan(900);
      expect(layout.overflows).toEqual([]);
    });
  });
}

test.describe('mobile home resume card', () => {
  test.use({ viewport: { width: 375, height: 740 } });

  test('shows the resume entry on the today hero instead of a duplicate resume row', async ({ page }) => {
    await page.goto('/#/math24');
    await page.locator('.planet-card').first().click();
    await page.locator('.launch-mode-card').first().click();
    await page.locator('.launch-start-btn').click();
    await page.waitForURL(/#\/math24\/play/);

    // 用对局页真实的“返回首页”按钮回首页，不要用 page.goto('/#/')：
    // 在 CI 的 /24-point/ base 下 goto 会整页重载，重载后 App 启动时的
    // 自动续玩又把路由推回 /math24/play，30 秒也等不到首页。
    await page.getByRole('button', { name: '返回首页' }).click();
    // 从对局回首页的导航在 CI 全量并行满载下曾 5 秒内没完成（URL 还停在
    // /math24/play），给它 30 秒；CI 里 preview 带 /24-point/ base 前缀，
    // 正则显式兼容该前缀。
    await expect(page).toHaveURL(/(?:\/24-point)?#\/$/, { timeout: 30000 });
    // P0：主推卡为“继续上次”时，math24 的续玩行会被过滤掉，避免两个“继续”
    // 入口；续玩入口只剩主推卡上的“继续上次进度”按钮。
    const hero = page.locator('.portal-today-hero');
    // 全量并行跑时首屏加载可能变慢，给主推卡更长的出现时间（默认 5 秒
    // 在 CI 上曾一次超时，本地复现不到）。
    await expect(hero).toBeVisible({ timeout: 15000 });
    await expect(hero.locator('.portal-today-badge')).toContainText('继续上次');
    await expect(page.locator('.portal-resume-row')).toHaveCount(0);

    const cta = hero.getByRole('button', { name: '继续上次进度' });
    await expect(cta).toBeVisible();
    const ctaBox = await cta.boundingBox();
    expect(ctaBox).not.toBeNull();
    // 单手操作：主推卡在手机端是信息在上、操作整行在下的布局，旧的“动作在
    // 信息右侧”断言不适用于主推卡；此处保留触控目标高度要求，并验证点它
    // 能真正续玩。
    expect(ctaBox!.height).toBeGreaterThanOrEqual(38);

    await cta.click();
    await expect(page).toHaveURL(/#\/math24\/play/);
  });
});

test.describe('mobile home module launcher', () => {
  test.use({ viewport: { width: 375, height: 740 } });

  test('当首页有七个模块时应该保持等宽双列', async ({ page }) => {
    await page.goto('/#/');

    const tiles = page.locator('.portal-launcher-grid .portal-tile');
    await expect(tiles).toHaveCount(7);

    const widths = await tiles.evaluateAll((elements) =>
      elements.map((element) => Math.round(element.getBoundingClientRect().width)),
    );
    const minWidth = Math.min(...widths);
    const maxWidth = Math.max(...widths);

    expect(maxWidth - minWidth).toBeLessThanOrEqual(2);
  });
});
