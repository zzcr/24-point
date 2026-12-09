import { expect, test } from '@playwright/test';

test('home renders and opens a learning module', async ({ page }) => {
  await page.goto('/#/');

  await expect(page.getByRole('button', { name: '速算 24 点' })).toBeVisible();
  await page.getByRole('button', { name: '速算 24 点' }).click();

  await expect(page).toHaveURL(/#\/math24/);
  await expect(page.getByRole('heading', { name: '选择难度星球 · 点击即刻出征' })).toBeVisible();
});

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
