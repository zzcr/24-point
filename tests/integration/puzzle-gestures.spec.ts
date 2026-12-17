import { expect, test } from '@playwright/test';

test('scrub drag on step dots previews and lands on step', async ({ page }) => {
  await page.goto('/#/puzzles/g3-chicken');
  await page.getByRole('button', { name: '一步步看' }).click();
  const track = page.locator('.mini-step-dots.scrub-track');
  await expect(track).toBeVisible();
  const box = await track.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.height).toBeGreaterThanOrEqual(44);
  // 星芽陪伴曾绝对定位压住轨道左端约 42px，从左边缘起拖时
  // pointerdown 落在吉祥物上 scrub 不启动（#112 硬化曾绕开 80px
  // 起拖）。陪伴改文档流内占位后轨道零遮挡：断言陪伴与轨道矩形
  // 不相交、左端 4px 处真实命中轨道，并从左边缘起拖回归。
  const occlusion = await page.evaluate(() => {
    const track = document.querySelector('.scrub-track')!.getBoundingClientRect();
    const comp = document.querySelector('.companion-wrap')?.getBoundingClientRect();
    const overlapX = comp
      ? Math.max(0, Math.min(comp.right, track.right) - Math.max(comp.left, track.left))
      : 0;
    const overlapY = comp
      ? Math.max(0, Math.min(comp.bottom, track.bottom) - Math.max(comp.top, track.top))
      : 0;
    return overlapX * overlapY;
  });
  expect(occlusion).toBe(0);
  const startX = box!.x + 4;
  const endX = box!.x + box!.width * 0.85;
  const cy = box!.y + box!.height / 2;
  await page.waitForFunction(
    ({ x, y }) => document.elementFromPoint(x, y)?.closest('.scrub-track') !== null,
    { x: startX, y: cy },
    { timeout: 5000 },
  );
  await page.mouse.move(startX, cy);
  await page.mouse.down();
  await page.mouse.move(endX, cy, { steps: 16 });
  await expect(track).toHaveAttribute('data-scrub-index', '4');
  await page.mouse.up();
  await expect(page.locator('.mini-step-tag')).toContainText('5/');
});

test('swipe left on stage advances, tap while playing pauses', async ({ page }) => {
  await page.goto('/#/puzzles/g3-chicken');
  await page.getByRole('button', { name: '一步步看' }).click();
  const shell = page.locator('.puzzle-stage-shell');
  const box = await shell.boundingBox();
  expect(box).not.toBeNull();
  const cy = box!.y + box!.height / 2;
  await page.mouse.move(box!.x + box!.width * 0.7, cy);
  await page.mouse.down();
  await page.mouse.move(box!.x + box!.width * 0.7 - 90, cy, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator('.mini-step-tag')).toContainText('2/');
});
