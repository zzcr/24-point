import { expect, test } from '@playwright/test';

/**
 * 讲后理解检验（第二批第 8 项）主路径：
 * 播完出现 3 道检查题 → 首答全对标「已掌握」→ 大厅徽章可查；
 * 答错无惩罚、无红叉，可请求拆小步支架，本轮不标掌握。
 * g3-chicken 检查题答案：换数字 6 只、换情境 5 只、换问法 3 只。
 */

async function openMasteryPanel(page: import('@playwright/test').Page): Promise<void> {
  await page.goto('/#/puzzles/g3-chicken');
  await expect(page.getByRole('heading', { name: '小鸡和小兔' })).toBeVisible();
  await page.getByRole('button', { name: '一步步看' }).click();
  await page.locator('.mini-step-dot').last().click();
  await expect(page.locator('.mastery-panel')).toBeVisible();
  await page.locator('.mastery-panel').scrollIntoViewIfNeeded();
}

test('mastery check appears after the lesson and first-try all correct marks mastered', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await openMasteryPanel(page);
  await page.getByRole('button', { name: '开始小检验' }).click();

  await expect(page.locator('.mastery-question')).toContainText('第 1 / 3 题 · 换个数字');
  await page.screenshot({ path: testInfo.outputPath('w8-mastery-check.png'), animations: 'disabled' });

  await page.locator('[data-mastery-option="6"]').click();
  await expect(page.locator('.mastery-question')).toContainText('第 2 / 3 题 · 换个情境');
  await page.locator('[data-mastery-option="5"]').click();
  await expect(page.locator('.mastery-question')).toContainText('第 3 / 3 题 · 换个问法');
  await page.locator('[data-mastery-option="3"]').click();

  await expect(page.locator('.mastery-result-good')).toContainText('首答全对');
  await expect(page.locator('[data-mastered-badge]').first()).toBeVisible();

  // 掌握与听完分开记录：mastery 键有这道题，seen 键是另一个键。
  const storage = await page.evaluate(() => ({
    mastery: localStorage.getItem('starsprout.puzzle.mastery.v1'),
    seen: localStorage.getItem('starsprout.puzzle.seen.v1'),
  }));
  expect(storage.mastery).toContain('g3-chicken');
  expect(storage.seen ?? '').not.toContain('mastery');

  // 大厅可查：年级弹窗里这道题带「已掌握」徽章，头部计数同步。
  await page.goto('/#/puzzles');
  await expect(page.locator('.puzzle-progress')).toContainText('1 题已掌握');
  await page.locator('.grade-planet-card').first().click();
  const badge = page.locator('.grade-modal-list [data-mastered-badge]').first();
  await expect(badge).toBeVisible();
  await expect(badge).toContainText('已掌握');
  await badge.scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath('w8-mastered-badge.png'), animations: 'disabled' });
});

test('wrong answer has no penalty or red cross and can request the scaffold', async ({ page }) => {
  await openMasteryPanel(page);
  await page.getByRole('button', { name: '开始小检验' }).click();

  await page.locator('[data-mastery-option="7"]').click();
  await expect(page.locator('.mastery-feedback')).toContainText('差一点点');
  await expect(page.locator('.mastery-panel')).not.toContainText('✕');
  await expect(page.locator('.mastery-panel')).not.toContainText('答错');

  // 预留的拆解支架入口：点击后面板确认拆小步（支架本身是第 9 项）。
  await page.getByRole('button', { name: '拆小步帮帮我' }).click();
  await expect(page.locator('.mastery-panel')).toContainText('拆成小步');

  // 继续答对也能走完，但首答不全对，本轮不标掌握，可再检验一次。
  await page.locator('[data-mastery-option="6"]').click();
  await page.locator('[data-mastery-option="5"]').click();
  await page.locator('[data-mastery-option="3"]').click();
  await expect(page.locator('.mastery-result')).toContainText('再检验一次');
  await expect(page.locator('[data-mastered-badge]')).toHaveCount(0);
  const mastery = await page.evaluate(() => localStorage.getItem('starsprout.puzzle.mastery.v1'));
  expect(mastery ?? '').not.toContain('g3-chicken');
});
