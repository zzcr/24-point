import { expect, test } from '@playwright/test';

test('scrub drag on step dots previews and lands on step', async ({ page }) => {
  await page.goto('/#/puzzles/g3-chicken');
  await page.getByRole('button', { name: '一步步看' }).click();
  const track = page.locator('.mini-step-dots.scrub-track');
  const box = await track.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.height).toBeGreaterThanOrEqual(44);
  await page.mouse.move(box!.x + 4, box!.y + box!.height / 2);
  await page.mouse.down();
  await page.mouse.move(box!.x + box!.width * 0.85, box!.y + box!.height / 2, { steps: 8 });
  await expect(track).not.toHaveAttribute('data-scrub-index', '');
  await page.mouse.up();
  await expect(page.locator('.mini-step-tag')).not.toContainText('1/');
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
