import { expect, test } from '@playwright/test';

test('world images open the global viewer and support keyboard browsing', async ({ page }) => {
  await page.goto('/#/world');

  const image = page.locator('img.world-card-thumb').first();
  await expect(image).toBeVisible();
  await image.click();

  const viewer = page.getByRole('dialog', { name: '图片查看器' });
  await expect(viewer).toBeVisible();
  await expect(viewer.locator('.image-viewer-image')).toBeVisible();
  await expect(viewer.getByRole('button', { name: '关闭图片查看器' })).toBeFocused();

  const firstSrc = await viewer.locator('.image-viewer-image').getAttribute('src');
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => viewer.locator('.image-viewer-image').getAttribute('src')).not.toBe(firstSrc);

  await page.keyboard.press('Escape');
  await expect(viewer).toBeHidden();
  await expect(image).toBeFocused();
});

test.describe('mobile world guide', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test('mobile world photos open the global viewer', async ({ page }) => {
    await page.goto('/#/world');

    const image = page.locator('img.sheet-photo').first();
    await expect(image).toBeVisible();
    await image.click();

    const viewer = page.getByRole('dialog', { name: '图片查看器' });
    await expect(viewer).toBeVisible();
    await expect(viewer.locator('.image-viewer-image')).toBeVisible();

    await viewer.getByRole('button', { name: '关闭图片查看器' }).click();
    await expect(viewer).toBeHidden();
  });
});
