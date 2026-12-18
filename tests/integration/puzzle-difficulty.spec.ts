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

  const section = page.locator('[data-recommendations]');
  await expect(section).toBeVisible();
  await expect(section).toContainText('为你推荐');

  const cards = page.locator('[data-recommendation]');
  await expect(cards).toHaveCount(3);
  // 听过没掌握的先巩固。
  await expect(cards.first()).toHaveAttribute('data-problem-id', 'g1-balance-star');
  await expect(cards.first()).toHaveAttribute('data-reason', 'consolidate');
  await expect(cards.first()).toContainText('进阶');
  // 排队基础已掌握 → 同专题进阶题以 challenge 推荐，已掌握的不再出现。
  const challenge = page.locator('[data-recommendation][data-problem-id="g1-queue-rb"]');
  await expect(challenge).toHaveAttribute('data-reason', 'challenge');
  await expect(page.locator('[data-recommendation][data-problem-id="g1-queue-fb"]')).toHaveCount(0);

  await section.scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath('w13-recommendations.png'), animations: 'disabled' });

  // 点推荐卡进入题目。
  await cards.first().click();
  await expect(page).toHaveURL(/#\/puzzles\/g1-balance-star/);
});

test('grade modal shows difficulty pills and sorts basic before advanced within topic', async ({ page }, testInfo) => {
  await page.addInitScript(() => {
    localStorage.setItem('starsprout.account.guest.v1', JSON.stringify({ profile: { id: 'guest-local', nickname: '小星芽', grade: 1, createdAt: '', updatedAt: '' }, signedIn: true }));
  });
  await page.goto('/#/puzzles');
  await page.locator('.grade-planet-card').first().click();
  await expect(page.locator('.grade-modal-list')).toBeVisible();

  // 每题都有难度标识与知识点。
  const items = page.locator('.grade-modal-item');
  await expect(items).toHaveCount(22);
  await expect(page.locator('.grade-modal-list [data-difficulty]')).toHaveCount(22);
  await expect(page.locator('.grade-modal-list .puzzle-knowledge-points').first()).not.toBeEmpty();

  // 筛到排队问题：基础、基础、进阶、进阶（第 12 项扩充后一年级 22 题、排队 4 题）。
  await page.locator('.puzzle-topic-pills .nav-pill', { hasText: '排队问题' }).click();
  const queueItems = page.locator('.grade-modal-item');
  await expect(queueItems).toHaveCount(4);
  const difficulties = await page
    .locator('.grade-modal-list [data-difficulty]')
    .evaluateAll((els) => els.map((el) => el.getAttribute('data-difficulty')));
  expect(difficulties).toEqual(['basic', 'basic', 'advanced', 'advanced']);

  await page.screenshot({ path: testInfo.outputPath('w13-difficulty-modal.png'), animations: 'disabled' });
});
