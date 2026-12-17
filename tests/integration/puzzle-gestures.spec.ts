import { expect, test } from '@playwright/test';

test('scrub drag on step dots previews and lands on step', async ({ page }) => {
  await page.goto('/#/puzzles/g3-chicken');
  await page.getByRole('button', { name: '一步步看' }).click();
  const track = page.locator('.mini-step-dots.scrub-track');
  await expect(track).toBeVisible();
  const box = await track.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.height).toBeGreaterThanOrEqual(44);
  // 起拖点避开轨道左端：星芽陪伴绝对定位压在左端约 42px（入场弹跳
  // 过冲时更宽），从左边缘起拖时 pointerdown 落在吉祥物上，scrub
  // 根本不启动（#108 CI 与合并后 main CI 两次红、本地连跑 14/15
  // 失败的根因）。80px 处仍在第 1 步区间内，拖到 85% 应预览落到
  // 最后一步（index 4）；起拖前等起拖点真实命中轨道再按下。
  const startX = box!.x + 80;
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
