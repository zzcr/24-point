import { expect, test, type Page } from '@playwright/test';

/**
 * 每日目标 + 连续打卡：
 * 新用户首页见打卡条（火焰 + 0 天 + 今日 0/5 进度环）；
 * 预置断签档案可补签恢复连续天数；做满 5 题显示“今日目标完成”。
 * 档案通过 IndexedDB 直接预置（与线上数据同库同表），再刷新页面读取。
 */

function localDateString(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function baseProfile(): Record<string, unknown> {
  const now = Date.now();
  return {
    id: 'default',
    nickname: '星际小船长',
    avatarId: 'astronaut',
    xp: 0,
    totalStars: 0,
    totalSolved: 0,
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
    createdAt: now,
    updatedAt: now,
  };
}

async function seedProfile(page: Page, profile: Record<string, unknown>): Promise<void> {
  await page.evaluate(async (seed) => {
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open('star24_cosmos_db', 4);
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction('profile', 'readwrite');
        tx.objectStore('profile').put(seed);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      };
      req.onerror = () => reject(req.error);
    });
  }, profile);
}

/**
 * 等应用首屏 hydrate 完成再预置档案：goto 返回时 init() 可能还在跑，
 * 若 seed 落在它「读空档案 → 写默认档案」之间，默认档案会把 seed 覆盖掉
 *（CI 慢机器上可复现）。等默认档案已落库，init 不会再写档案，即可安全覆盖。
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

test('new user sees the daily goal streak strip on home', async ({ page }, testInfo) => {
  await page.goto('/#/');

  const streak = page.locator('.portal-today-streak');
  await expect(streak).toBeVisible();
  await expect(streak).toContainText('天连续打卡');
  await expect(streak).toContainText('0/5');
  await expect(streak).toContainText('今日目标 5 题');
  // 火焰未点亮（连续 0 天），无补签按钮。
  await expect(page.getByRole('button', { name: '补签恢复连续' })).toHaveCount(0);

  await page.locator('.portal-today-hero').screenshot({
    path: testInfo.outputPath('daily-goal-new-user.png'),
  });
});

test('makeup restores the streak after a broken day', async ({ page }, testInfo) => {
  await page.goto('/#/');
  const today = localDateString(new Date());
  await waitForAppHydrated(page);
  await seedProfile(page, {
    ...baseProfile(),
    lastActiveDate: today,
    streakDays: 1,
    todayDate: today,
    todaySolved: 2,
    makeupAvailable: true,
    streakBeforeBreak: 4,
  });
  await page.reload();

  const streak = page.locator('.portal-today-streak');
  await expect(streak).toBeVisible();
  await expect(streak).toContainText('2/5');
  await expect(page.getByRole('button', { name: '补签恢复连续' })).toBeVisible();

  await page.locator('.portal-today-hero').screenshot({
    path: testInfo.outputPath('daily-goal-makeup-before.png'),
  });

  await page.getByRole('button', { name: '补签恢复连续' }).click();
  await expect(page.locator('.toast-float')).toContainText('补签成功！连续打卡恢复到 5 天');
  await expect(streak).toContainText('5');
  await expect(streak).toContainText('天连续打卡');
  await expect(page.getByRole('button', { name: '补签恢复连续' })).toHaveCount(0);

  await page.locator('.portal-today-hero').screenshot({
    path: testInfo.outputPath('daily-goal-makeup-after.png'),
  });
});

test('goal reached today shows the completion state', async ({ page }) => {
  await page.goto('/#/');
  const today = localDateString(new Date());
  await waitForAppHydrated(page);
  await seedProfile(page, {
    ...baseProfile(),
    lastActiveDate: today,
    streakDays: 3,
    todayDate: today,
    todaySolved: 5,
  });
  await page.reload();

  const streak = page.locator('.portal-today-streak');
  await expect(streak).toBeVisible();
  await expect(streak).toContainText('5/5');
  await expect(streak).toContainText('今日目标完成');
});
