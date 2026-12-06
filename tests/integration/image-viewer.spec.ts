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

  test('mobile viewer supports pinch zoom, panning and reset', async ({ page }) => {
    await page.goto('/#/world');

    const image = page.locator('img.sheet-photo').first();
    await expect(image).toBeVisible();
    await image.click();

    const viewer = page.getByRole('dialog', { name: '图片查看器' });
    const viewerImage = viewer.locator('.image-viewer-image');
    await expect(viewerImage).toBeVisible();

    const readTransform = async () => {
      const raw = await viewerImage.evaluate((element) => element.style.transform);
      const translate = /translate3d\(([^,]+), ([^,]+),/.exec(raw);
      const scale = /scale\(([^)]+)\)/.exec(raw);
      const rawTranslateX = translate?.[1] ?? '0px';
      const rawScale = scale?.[1] ?? '1';

      return {
        translateX: Number(rawTranslateX.replace('px', '')),
        scale: Number(rawScale),
      };
    };

    const scrollBefore = await page.evaluate(() => window.scrollY);
    const client = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: Array<{ x: number; y: number }>) =>
      client.send('Input.dispatchTouchEvent', { type, touchPoints });

    await touch('touchStart', [
      { x: 120, y: 330 },
      { x: 240, y: 330 },
    ]);
    await touch('touchMove', [
      { x: 60, y: 330 },
      { x: 300, y: 330 },
    ]);
    await touch('touchEnd', []);

    await expect.poll(async () => (await readTransform()).scale).toBeCloseTo(2);
    const translateAfterPinch = await readTransform();
    await expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore);

    await touch('touchStart', [{ x: 180, y: 330 }]);
    await touch('touchMove', [{ x: 240, y: 330 }]);
    await touch('touchEnd', []);

    await expect.poll(async () => (await readTransform()).translateX).toBeCloseTo(translateAfterPinch.translateX + 60);

    await viewer.getByRole('button', { name: '恢复原始大小' }).click();
    await expect.poll(async () => (await readTransform()).scale).toBeCloseTo(1);

    await touch('touchStart', [
      { x: 120, y: 330 },
      { x: 240, y: 330 },
    ]);
    await touch('touchMove', [
      { x: 60, y: 330 },
      { x: 300, y: 330 },
    ]);
    await touch('touchEnd', []);
    await expect.poll(async () => (await readTransform()).scale).toBeCloseTo(2);

    await viewer.getByRole('button', { name: '查看下一张图片' }).click();
    await expect.poll(async () => (await readTransform()).scale).toBeCloseTo(1);
  });
});
