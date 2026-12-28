import { expect, test, type Page } from '@playwright/test';

/**
 * 错题间隔复习（第 12 项）：
 * 到期错题当天首页主推卡推“今日复习”，顶栏成长档案角标变红点；
 * 未到期错题不推复习，改推下一档；档案页显示每条错题的复习时间与今日复习入口。
 * 档案通过 IndexedDB 直接预置（与线上数据同库同表），再刷新页面读取。
 */

const DAY_MS = 24 * 60 * 60 * 1000;

function reviewRecord(overrides: Record<string, unknown>): Record<string, unknown> {
  const now = Date.now();
  return {
    key: '2-3-4-6',
    numbers: [2, 3, 4, 6],
    difficulty: 'starter',
    bestExpression: '(6-2)*3*2',
    requiresFraction: false,
    reason: 'skipped',
    attempts: 1,
    mastered: false,
    addedAt: now - 2 * DAY_MS,
    updatedAt: now - 2 * DAY_MS,
    nextReviewAt: now - 60 * 60 * 1000,
    correctReviews: 0,
    ...overrides,
  };
}

async function seedReviewBank(page: Page, records: Record<string, unknown>[]): Promise<void> {
  await page.evaluate(async (seeds) => {
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open('star24_cosmos_db', 4);
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction(['profile', 'review_bank'], 'readwrite');
        tx.objectStore('profile').put({
          id: 'default',
          nickname: '星际小船长',
          avatarId: 'astronaut',
          xp: 0,
          totalStars: 0,
          totalSolved: 10,
          totalMatches: 0,
          bestCombo: 0,
          fractionSolvedCount: 0,
          fastestSolveMs: null,
          lastActiveDate: null,
          streakDays: 0,
          dailyGoal: 5,
          todayDate: null,
          todaySolved: 0,
          makeupAvailable: false,
          streakBeforeBreak: 0,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });
        const store = tx.objectStore('review_bank');
        for (const seed of seeds) store.put(seed);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      };
      req.onerror = () => reject(req.error);
    });
  }, records);
}

/**
 * 等应用首屏 hydrate 完成再预置档案：goto 返回时 init() 可能还在跑，
 * 若 seed 落在它「读空档案 → 写默认档案」之间，默认档案会把 seed 覆盖掉。
 */
async function waitForAppHydrated(page: Page): Promise<void> {
  await page.waitForFunction(
    async () => {
      const exists = await new Promise<boolean>((resolve) => {
        const req = indexedDB.open('star24_cosmos_db', 4);
        req.onsuccess = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('profile')) {
            db.close();
            resolve(false);
            return;
          }
          const getReq = db.transaction('profile', 'readonly').objectStore('profile').get('default');
          getReq.onsuccess = () => {
            db.close();
            resolve(getReq.result !== undefined);
          };
          getReq.onerror = () => {
            db.close();
            resolve(false);
          };
        };
        req.onerror = () => resolve(false);
      });
      return exists;
    },
    undefined,
    { timeout: 15000 },
  );
}

test('due mistake shows 今日复习 on the home hero and a red dot on the archive nav', async ({
  page,
}, testInfo) => {
  await page.goto('/#/');
  await waitForAppHydrated(page);
  await seedReviewBank(page, [reviewRecord({})]);
  await page.reload();

  const hero = page.locator('.portal-today-hero');
  await expect(hero).toContainText('今日复习', { timeout: 15000 });
  await expect(hero).toContainText('复习 1 道到期错题');
  await expect(page.locator('.nav-review-dot:visible')).toBeVisible();

  await hero.screenshot({ path: testInfo.outputPath('mistake-review-due-hero.png') });

  // 点“开始复习”进入复习局（到期错题 [2,3,4,6] 单题开局）。
  await page.getByRole('button', { name: '开始复习' }).click();
  await expect(page).toHaveURL(/#\/math24\/play/);
  await expect(page.locator('.focus-arena-shell')).toBeVisible();
});

test('upcoming-only mistake does not trigger 今日复习 and shows no red dot', async ({ page }) => {
  await page.goto('/#/');
  await waitForAppHydrated(page);
  await seedReviewBank(page, [
    reviewRecord({
      addedAt: Date.now() - 60 * 60 * 1000,
      updatedAt: Date.now() - 60 * 60 * 1000,
      nextReviewAt: Date.now() + 2 * DAY_MS,
    }),
  ]);
  await page.reload();

  const hero = page.locator('.portal-today-hero');
  await expect(hero).toContainText('今日推荐', { timeout: 15000 });
  await expect(hero).not.toContainText('今日复习');
  await expect(page.locator('.nav-review-dot')).toHaveCount(0);
});

test('archive review tab shows the due label, the due banner and starts the review', async ({
  page,
}, testInfo) => {
  await page.goto('/#/archive?tab=review');
  await waitForAppHydrated(page);
  await seedReviewBank(page, [reviewRecord({})]);
  await page.reload();

  const panel = page.locator('.review-panel');
  await expect(panel).toBeVisible();
  await expect(page.locator('.review-due-banner')).toContainText('今日有 1 道错题到了复习时间');
  await expect(panel).toContainText('今天复习');

  await panel.screenshot({ path: testInfo.outputPath('mistake-review-archive-due.png') });

  await page.getByRole('button', { name: '开始今日复习' }).click();
  await expect(page).toHaveURL(/#\/math24\/play/);
  await expect(page.locator('.focus-arena-shell')).toBeVisible();
});
