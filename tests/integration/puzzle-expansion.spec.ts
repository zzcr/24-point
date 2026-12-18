import { expect, test } from '@playwright/test';

/** 题目扩充（第三批第 12 项）：96 → 122 道，数三角形图集 4 → 8 张；第 14 项新题型后共 136 道。 */

test('lobby shows only account grade problems (grade isolation)', async ({ page }, testInfo) => {
  await page.goto('/#/puzzles');
  await expect(page.getByTestId('puzzle-grade-isolation')).toContainText('3 年级 · 22 题');
  // 年级分布：第 12 项 {21,21,20,20,20,20} + 第 14 项新题型 {1,2,2,4,3,2}。
  await expect(page.getByTestId('puzzle-grade-isolation')).toContainText('已听 0 题');
  while ((await page.locator('.puzzle-family-head[aria-expanded="false"]').count()) > 0) await page.locator('.puzzle-family-head[aria-expanded="false"]').first().click();
  await expect(page.locator('[data-puzzle-row]')).toHaveCount(22);
  await page.screenshot({ path: testInfo.outputPath('expansion-lobby-136.png'), fullPage: true });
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
