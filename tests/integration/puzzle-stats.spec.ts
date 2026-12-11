import { expect, test, type Page } from '@playwright/test';

/**
 * 第三批第 15 项：思维动画馆学习统计。
 * - 连续播放完整听完一题 → localStorage starsprout.puzzle.stats.v1 记 1 次
 *   听讲 + 实际播放时长，年级/专题分布同步累加；
 * - 手动点圆点翻到最后一步只标听完（seen），不计听讲次数；
 * - 家长报告能看到真实统计（模块分布次数 + 思维动画馆学习块）。
 * 载体题 g1-queue-fb（1 年级 · 排队问题，5 步，讲中有检查点）。
 */

async function patchSettings(page: Page, patch: Record<string, unknown>): Promise<void> {
  await page.goto('/#/');
  await expect(page.locator('.portal-today-hero')).toBeVisible();
  await page.evaluate(async (fields) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('star24_cosmos_db', 4);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction('settings', 'readwrite');
        const store = tx.objectStore('settings');
        const get = store.get('default');
        get.onsuccess = () => {
          const record = (get.result ?? { id: 'default' }) as Record<string, unknown>;
          Object.assign(record, fields);
          store.put(record);
        };
        get.onerror = () => reject(get.error);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  }, patch);
  await page.reload();
  await expect(page.locator('.portal-today-hero')).toBeVisible();
}

test('完整听完一题记 1 次听讲，家长报告看得到', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await patchSettings(page, { narrationEnabled: false, soundEnabled: false, reducedMotion: true });

  await page.goto('/#/puzzles/g1-queue-fb');
  await expect(page.getByRole('heading', { name: '前面 3 人，后面 4 人' })).toBeVisible();
  await page.getByRole('button', { name: /开始分步引导/ }).click();

  // 讲中检查点停下时点「先看讲解」继续，讲解播到结束。
  const skip = page.locator('[data-checkpoint]').getByRole('button', { name: '先看讲解' });
  await expect(skip).toBeVisible({ timeout: 30_000 });
  await skip.click();

  // 播完后统计落盘：1 次、时长 > 0、1 年级与排队问题各 1 次。
  await page.waitForFunction(
    () => {
      const raw = localStorage.getItem('starsprout.puzzle.stats.v1');
      if (!raw) return false;
      const stats = JSON.parse(raw) as { totalListens?: number };
      return stats.totalListens === 1;
    },
    undefined,
    { timeout: 60_000 },
  );
  const stats = await page.evaluate(() => JSON.parse(localStorage.getItem('starsprout.puzzle.stats.v1') ?? '{}'));
  expect(stats.totalDurationMs).toBeGreaterThan(0);
  expect(stats.byGrade['1'].listens).toBe(1);
  expect(stats.byGrade['1'].durationMs).toBeGreaterThan(0);
  expect(stats.byTopic['排队问题'].listens).toBe(1);
  // 听完（seen）与听讲统计是两个键，seen 里有这道题。
  const seen = await page.evaluate(() => JSON.parse(localStorage.getItem('starsprout.puzzle.seen.v1') ?? '[]'));
  expect(seen).toContain('g1-queue-fb');

  // 家长报告：模块分布思维动画馆 1 次，学习块有年级/专题分布。
  await page.goto('/#/archive?tab=report');
  const puzzles = page.getByTestId('report-puzzles');
  await expect(puzzles).toBeVisible();
  await expect(puzzles).toContainText('听讲次数');
  await expect(
    page.getByTestId('report-modules').locator('.report-module-row', { hasText: '思维动画馆' }),
  ).toContainText('1 次');
  await expect(
    page.getByTestId('report-puzzles-by-grade').locator('.report-diff-row', { hasText: '1 年级' }),
  ).toContainText('1 次');
  await expect(
    page.getByTestId('report-puzzles-by-topic').locator('.report-diff-row', { hasText: '排队问题' }),
  ).toContainText('1 次');
  await puzzles.screenshot({ path: testInfo.outputPath('w15-puzzle-stats-report.png') });
});

test('手动翻到最后一步只标听完，不计听讲次数', async ({ page }) => {
  await patchSettings(page, { narrationEnabled: false, soundEnabled: false, reducedMotion: true });

  await page.goto('/#/puzzles/g1-queue-fb');
  await expect(page.getByRole('heading', { name: '前面 3 人，后面 4 人' })).toBeVisible();
  await page.getByRole('button', { name: '一步步看' }).click();
  await page.locator('.mini-step-dot').last().click();
  await expect(page.locator('.puzzle-takeaway-card')).toBeVisible();

  // seen 标了听完，但听讲统计没有记录（或次数为 0）。
  await page.waitForFunction(
    () => {
      const seen = JSON.parse(localStorage.getItem('starsprout.puzzle.seen.v1') ?? '[]') as string[];
      return seen.includes('g1-queue-fb');
    },
    undefined,
    { timeout: 10_000 },
  );
  const totalListens = await page.evaluate(() => {
    const raw = localStorage.getItem('starsprout.puzzle.stats.v1');
    return raw ? (JSON.parse(raw) as { totalListens?: number }).totalListens : 0;
  });
  expect(totalListens ?? 0).toBe(0);
});
