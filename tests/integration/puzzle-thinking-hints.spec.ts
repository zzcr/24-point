import { expect, test } from '@playwright/test';

/**
 * 思考态脚手架（第二批第 10 项）：14 类都有渐进提示入口，
 * 一次给一点（方向 → 关键关系 → 接近答案），并联动注意力高亮。
 */

test('balance thinking hints reveal progressively with attention highlight', async ({ page }, testInfo) => {
  await page.goto('/#/puzzles/g1-balance-apple');

  const panel = page.locator('[data-thinking-hint]');
  await expect(panel).toBeVisible();
  await expect(panel).toHaveAttribute('data-hint-level', '0');
  // 还没求助时思考态全亮，不打扰孩子自己动手。
  await expect(page.locator('.attention-frame')).toHaveAttribute('data-attention-active', 'false');
  await expect(page.locator('.attention-dim')).toHaveCount(0);

  await page.getByRole('button', { name: '给我一点提示' }).click();
  await expect(panel).toHaveAttribute('data-hint-level', '1');
  await expect(panel.locator('.thinking-hint-item')).toHaveCount(1);
  await expect(panel).toContainText('先看方向');
  await expect(page.locator('.attention-frame')).toHaveAttribute('data-attention-active', 'true');
  await expect(page.locator('.attention-frame')).toHaveAttribute('data-attention-focus', 'row-a row-b');

  await page.getByRole('button', { name: '再给一点提示' }).click();
  await expect(panel).toHaveAttribute('data-hint-level', '2');
  await expect(panel.locator('.thinking-hint-item')).toHaveCount(2);
  await expect(panel).toContainText('多 6 个');
  // 高亮收窄到多的一排，并贴「差」标记；少的一排变淡但仍可操作。
  await expect(page.locator('.attention-frame')).toHaveAttribute('data-attention-focus', 'row-a');
  await expect(page.locator('.attention-badge')).toContainText('差');
  await expect(page.locator('[data-attention~="row-b"].attention-dim').first()).toBeVisible();

  await page.screenshot({ path: testInfo.outputPath('thinking-hints-balance.png'), fullPage: true });

  // 第三级接近答案但不求值：只说移一半，不直接报移动个数。
  await page.getByRole('button', { name: '再给一点提示' }).click();
  await expect(panel.locator('.thinking-hint-item')).toHaveCount(3);
  await expect(panel).toContainText('6 的一半');
  await expect(panel).not.toContainText('移 3');
  await expect(page.getByRole('button', { name: '提示已经全部展开' })).toBeDisabled();

  // 收起提示回到全亮思考态。
  await page.getByRole('button', { name: '收起提示' }).click();
  await expect(panel).toHaveAttribute('data-hint-level', '0');
  await expect(page.locator('.attention-frame')).toHaveAttribute('data-attention-active', 'false');
  await expect(page.locator('.attention-dim')).toHaveCount(0);
});

test('chicken thinking hints guide the assumption method without the answer', async ({ page }, testInfo) => {
  await page.goto('/#/puzzles/g3-chicken');

  const panel = page.locator('[data-thinking-hint]');
  await expect(panel).toBeVisible();

  await page.getByRole('button', { name: '给我一点提示' }).click();
  await expect(panel).toContainText('先假装全是鸡');
  await expect(page.locator('.attention-frame')).toHaveAttribute('data-attention-focus', 'meter');

  await page.getByRole('button', { name: '再给一点提示' }).click();
  await expect(panel).toContainText('16 条腿');
  await expect(page.locator('.attention-frame')).toHaveAttribute('data-attention-focus', 'animal-a');

  await page.getByRole('button', { name: '再给一点提示' }).click();
  await expect(panel.locator('.thinking-hint-item')).toHaveCount(3);
  await expect(panel).toContainText('几个 2');
  // 不直接泄露兔的只数。
  await expect(panel).not.toContainText('5 只');
  await expect(page.locator('.attention-badge')).toContainText('差');

  await page.screenshot({ path: testInfo.outputPath('thinking-hints-chicken.png'), fullPage: true });

  // 进入引导后提示面板收起，舞台信号改由讲解步驱动。
  await page.getByRole('button', { name: /一步步看/ }).click();
  await expect(panel).toHaveCount(0);
  await expect(page.locator('.attention-frame')).toHaveAttribute('data-attention-active', 'true');
});

test('shape keeps its find-next helper alongside the unified hint entry', async ({ page }) => {
  await page.goto('/#/puzzles/g1-grid22');

  await expect(page.locator('[data-thinking-hint]')).toBeVisible();
  await expect(page.getByRole('button', { name: /帮我找下一个/ })).toBeVisible();

  await page.getByRole('button', { name: '给我一点提示' }).click();
  await expect(page.locator('[data-thinking-hint]')).toContainText('按大小分类');
  await expect(page.locator('.attention-frame')).toHaveAttribute('data-attention-focus', 'cell');
});
