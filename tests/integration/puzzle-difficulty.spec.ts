import { expect, test } from '@playwright/test';

/**
 * 难度分层与大厅推荐（第三批第 13 项）主路径：
 * 大厅按听完（seen）/掌握（mastery）记录推荐下一题；
 * 年级弹窗里每题带基础/进阶标识与知识点，专题内基础在前、进阶在后。
 */

test('lobby recommends by mastery: consolidate seen first, then challenge advanced', async ({ page }, testInfo) => {
  await page.addInitScript(() => {
    // 账号年级一年级（大厅默认推荐当前年级）；排队基础题已掌握，移多补少进阶题听过还没掌握。
    localStorage.setItem('starsprout.account.guest.v1', JSON.stringify({ profile: { id: 'guest-local', nickname: '小星芽', grade: 1, createdAt: '', updatedAt: '' }, signedIn: true }));
    localStorage.setItem(
      'starsprout.puzzle.seen.v1',
      JSON.stringify(['g1-queue-fb', 'g1-queue-fb-2', 'g1-balance-star']),
    );
    localStorage.setItem(
      'starsprout.puzzle.mastery.v1',
      JSON.stringify({
        version: 1,
        mastered: { 'g1-queue-fb': { masteredAt: 1 }, 'g1-queue-fb-2': { masteredAt: 2 } },
      }),
    );
  });
  await page.goto('/#/puzzles');

  const section = page.getByTestId('puzzle-continue');
  await expect(section).toBeVisible();
  await expect(section).toContainText('继续学习');
  // 听过没掌握的先巩固，继续学习置顶这一题。
  await expect(section).toContainText('进阶');
  await page.screenshot({ path: testInfo.outputPath('w13-recommendations.png'), animations: 'disabled' });
  await section.click();
  await expect(page).toHaveURL(/#\/puzzles\/g1-balance-star/);
});

test('family list shows difficulty and sorts basic before advanced within topic', async ({ page }, testInfo) => {
  await page.addInitScript(() => {
    localStorage.setItem('starsprout.account.guest.v1', JSON.stringify({ profile: { id: 'guest-local', nickname: '小星芽', grade: 1, createdAt: '', updatedAt: '' }, signedIn: true }));
  });
  await page.goto('/#/puzzles');
  await expect(page.getByTestId('puzzle-direct-list')).toBeVisible();
  // 展开全部家族后 22 题都在，每题带难度与知识点。
  while ((await page.locator('.puzzle-family-head[aria-expanded="false"]').count()) > 0) await page.locator('.puzzle-family-head[aria-expanded="false"]').first().click();
  await expect(page.locator('[data-puzzle-row]')).toHaveCount(22);
  await expect(page.locator('[data-puzzle-row][data-difficulty]')).toHaveCount(22);
  // 搜索排队问题：基础、基础、进阶、进阶。
  await page.locator('[data-puzzle-search]').fill('排队问题');
  await expect(page.locator('[data-puzzle-row]')).toHaveCount(4);
  const difficulties = await page
    .locator('[data-puzzle-row]')
    .evaluateAll((els) => els.map((el) => el.getAttribute('data-difficulty')));
  expect(difficulties).toEqual(['basic', 'basic', 'advanced', 'advanced']);

  await page.screenshot({ path: testInfo.outputPath('w13-difficulty-modal.png'), animations: 'disabled' });
});
