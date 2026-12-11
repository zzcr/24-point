import { expect, test } from '@playwright/test';

/** 题目扩充（第三批第 12 项）：96 → 122 道，数三角形图集 4 → 8 张。 */

test('lobby shows 122 problems and per-grade counts', async ({ page }, testInfo) => {
  await page.goto('/#/puzzles');
  await expect(page.locator('.puzzle-kicker')).toContainText('122 道互动动画题');
  await expect(page.locator('.puzzle-progress')).toContainText('共 122 题');
  // 一、二年级各 21 道，三至六年级各 20 道。
  const counts = page.locator('.grade-planet-count');
  await expect(counts).toHaveCount(6);
  await expect(counts.nth(0)).toContainText('/21');
  await expect(counts.nth(1)).toContainText('/21');
  for (let index = 2; index < 6; index += 1) {
    await expect(counts.nth(index)).toContainText('/20');
  }
  await page.screenshot({ path: testInfo.outputPath('expansion-lobby-122.png'), fullPage: true });
});

test('new tri-grid figure renders and guides to 13 triangles', async ({ page }, testInfo) => {
  await page.goto('/#/puzzles/g6-triangles-grid');
  await expect(page.locator('.tri-svg')).toBeVisible();
  await page.getByRole('button', { name: /一步步看/ }).click();
  await expect(page.locator('.attention-frame')).toHaveAttribute('data-attention-active', 'true');
  await page.screenshot({ path: testInfo.outputPath('expansion-tri-grid-3.png'), fullPage: true });
});

test('new fan-three figure opens on the triangle stage', async ({ page }, testInfo) => {
  await page.goto('/#/puzzles/g4-triangles-fan-three');
  await expect(page.locator('.tri-svg')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('expansion-fan-three.png'), fullPage: true });
});

test('new trikes problem opens on the chicken stage', async ({ page }, testInfo) => {
  await page.goto('/#/puzzles/g6-assumption-trikes');
  await expect(page.getByText(/三轮车和四轮汽车共 15 辆/)).toBeVisible();
  await expect(page.getByRole('button', { name: /一步步看/ })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('expansion-trikes.png'), fullPage: true });
});
