import { expect, test } from '@playwright/test';

test('home renders and opens a learning module', async ({ page }) => {
  await page.goto('/#/');

  await expect(page.getByRole('button', { name: '速算 24 点' })).toBeVisible();
  await page.getByRole('button', { name: '速算 24 点' }).click();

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
      await expect(page.locator('.header-nav-tabs .nav-pill')).toHaveCount(8);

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

  test('keeps resume actions on the right for one-handed use', async ({ page }) => {
    await page.goto('/#/math24');
    await page.locator('.planet-card').first().click();
    await page.locator('.launch-mode-card').first().click();
    await page.locator('.launch-start-btn').click();
    await page.waitForURL(/#\/math24\/play/);

    await page.goto('/#/');
    const row = page.locator('.portal-resume-row').first();
    await expect(row).toBeVisible();

    const layout = await row.evaluate((element) => {
      const rect = (selector: string) => {
        const box = element.querySelector(selector)?.getBoundingClientRect();
        return box ? { left: box.left, right: box.right, height: box.height } : null;
      };
      return {
        info: rect('.portal-resume-info'),
        buttons: rect('.portal-resume-btns'),
        resume: rect('.portal-resume-cta'),
        discard: rect('.portal-resume-discard'),
      };
    });

    expect(layout.buttons?.left).toBeGreaterThan(layout.info?.right ?? 0);
    expect(layout.resume?.left).toBeGreaterThan(layout.discard?.right ?? 0);
    expect(layout.resume?.height).toBeGreaterThanOrEqual(38);
  });
});

test.describe('mobile home module launcher', () => {
  test.use({ viewport: { width: 375, height: 740 } });

  test('当首页有六个模块时应该保持等宽双列', async ({ page }) => {
    await page.goto('/#/');

    const tiles = page.locator('.portal-launcher-grid .portal-tile');
    await expect(tiles).toHaveCount(6);

    const widths = await tiles.evaluateAll((elements) =>
      elements.map((element) => Math.round(element.getBoundingClientRect().width)),
    );
    const minWidth = Math.min(...widths);
    const maxWidth = Math.max(...widths);

    expect(maxWidth - minWidth).toBeLessThanOrEqual(2);
  });
});
