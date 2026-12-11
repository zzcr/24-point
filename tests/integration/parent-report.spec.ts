import { expect, test, type Page } from '@playwright/test';

/**
 * 家长报告页（第 ② 项）：档案页第 5 个 tab（?tab=report）。
 * 数据通过 IndexedDB 直接预置（与线上数据同库同表），再刷新页面读取；
 * 页面只调用第 ① 项的 buildParentReport 聚合，数字须与预置数据逐项对上。
 */

const DAY_MS = 24 * 60 * 60 * 1000;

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
          const getReq = db
            .transaction('profile', 'readonly')
            .objectStore('profile')
            .get('default');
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

/**
 * 预置一套可验算的档案：
 * - profile：累计 12 题、连续打卡 3 天（含今天）、今日 2/5、有补签机会；
 * - history：本周 1 局（5 题 / 120 分 / 连击 4）+ 10 天前 1 局（999 分，不进本周）；
 * - review_bank：已掌握错题 1 道 + 待复习到期错题 1 道（容易）+ 收藏 1 道（不计入错题）；
 * - world_quiz：地球 6 / 世界 10 / 宇宙 4 题；arcade：2048 玩 5 局 + 数独 3 局；
 * - achievements：连击流星（最近）+ 初次升空。
 * 各模块累计：24 点 12 + 地球 6 + 世界 10 + 宇宙 4 + 街机 8 = 40。
 */
async function seedReportData(page: Page): Promise<void> {
  await page.evaluate(async (dayMs) => {
    const now = Date.now();
    const today = new Date();
    const dateString = (date: Date): string => {
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, '0');
      const d = String(date.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    };
    const todayStr = dateString(today);
    const yesterdayStr = dateString(new Date(now - dayMs));
    const twoDaysAgoStr = dateString(new Date(now - 2 * dayMs));

    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('star24_cosmos_db', 4);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(
          ['profile', 'session_history', 'review_bank', 'world_quiz', 'arcade_stats', 'achievements'],
          'readwrite',
        );
        const profileStore = tx.objectStore('profile');
        const getProfile = profileStore.get('default');
        getProfile.onsuccess = () => {
          const record = (getProfile.result ?? { id: 'default' }) as Record<string, unknown>;
          profileStore.put({
            ...record,
            nickname: '星际小船长',
            totalSolved: 12,
            totalMatches: 2,
            bestCombo: 4,
            streakDays: 3,
            lastActiveDate: todayStr,
            dailyGoal: 5,
            todayDate: todayStr,
            todaySolved: 2,
            makeupAvailable: true,
            streakBeforeBreak: 3,
            activeDates: [twoDaysAgoStr, yesterdayStr, todayStr],
          });
        };

        const historyStore = tx.objectStore('session_history');
        historyStore.put({
          sessionId: 'week-session',
          mode: 'training',
          variant: 'mission',
          difficulty: 'easy',
          completedAt: now - 60 * 60 * 1000,
          totalQuestions: 5,
          solvedCount: 5,
          skippedCount: 0,
          score: 120,
          maxCombo: 4,
          totalElapsedMs: 60000,
          starsEarned: 3,
          rank: 'S',
          hintsUsedTotal: 0,
          results: [],
        });
        historyStore.put({
          sessionId: 'old-session',
          mode: 'training',
          variant: 'mission',
          difficulty: 'easy',
          completedAt: now - 10 * dayMs,
          totalQuestions: 10,
          solvedCount: 9,
          skippedCount: 1,
          score: 999,
          maxCombo: 9,
          totalElapsedMs: 120000,
          starsEarned: 3,
          rank: 'S',
          hintsUsedTotal: 0,
          results: [],
        });

        const reviewStore = tx.objectStore('review_bank');
        reviewStore.put({
          key: '2-3-4-6',
          numbers: [2, 3, 4, 6],
          difficulty: 'starter',
          bestExpression: '(6-2)*3*2',
          requiresFraction: false,
          reason: 'skipped',
          attempts: 2,
          mastered: true,
          addedAt: now - 5 * dayMs,
          updatedAt: now - dayMs,
          nextReviewAt: null,
          correctReviews: 2,
        });
        reviewStore.put({
          key: '1-2-3-4',
          numbers: [1, 2, 3, 4],
          difficulty: 'easy',
          bestExpression: '(1+2+3)*4',
          requiresFraction: false,
          reason: 'timeout',
          attempts: 1,
          mastered: false,
          addedAt: now - 2 * dayMs,
          updatedAt: now - 2 * dayMs,
          nextReviewAt: now - 60 * 60 * 1000,
          correctReviews: 1,
        });
        reviewStore.put({
          key: '5-5-5-5',
          numbers: [5, 5, 5, 5],
          difficulty: 'medium',
          bestExpression: '(5-5/5)*5',
          requiresFraction: false,
          reason: 'bookmark',
          attempts: 1,
          mastered: false,
          addedAt: now - dayMs,
          updatedAt: now - dayMs,
          nextReviewAt: null,
          correctReviews: 0,
        });

        const quizStore = tx.objectStore('world_quiz');
        for (const [key, answered, correct] of [
          ['earth_science', 6, 5],
          ['default', 10, 8],
          ['cosmos_extremes', 4, 3],
        ] as const) {
          const get = quizStore.get(key);
          get.onsuccess = () => {
            const record = (get.result ?? { id: key }) as Record<string, unknown>;
            quizStore.put({ ...record, totalAnswered: answered, totalCorrect: correct });
          };
        }

        const arcadeStore = tx.objectStore('arcade_stats');
        const getArcade = arcadeStore.get('default');
        getArcade.onsuccess = () => {
          const record = (getArcade.result ?? { id: 'default', games: {} }) as {
            games: Record<string, Record<string, unknown>>;
          };
          const games = { ...record.games };
          games['2048'] = { ...(games['2048'] ?? {}), plays: 5, wins: 2, bestScore: 512 };
          games['sudoku'] = { ...(games['sudoku'] ?? {}), plays: 3, wins: 1, bestScore: 0 };
          arcadeStore.put({ ...record, games });
        };

        const achievementsStore = tx.objectStore('achievements');
        achievementsStore.put({ id: 'first_launch', unlockedAt: now - 3 * dayMs });
        achievementsStore.put({ id: 'combo_5', unlockedAt: now - dayMs });

        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  }, DAY_MS);
}

test('有数据时 5 块齐全，数字与预置档案逐项对上（深色）', async ({ page }, testInfo) => {
  await page.goto('/#/');
  await waitForAppHydrated(page);
  await seedReportData(page);
  await page.reload();
  await page.goto('/#/archive?tab=report');

  const panel = page.getByTestId('parent-report-panel');
  await expect(panel).toBeVisible();
  await expect(page.locator('.nav-pill.active', { hasText: '家长报告' })).toBeVisible();

  // 1. 打卡与目标：连续 3 天、本周打卡 3 天、今日 2/5、有补签提示。
  const checkin = page.getByTestId('report-checkin');
  await expect(checkin).toContainText('连续打卡天数');
  await expect(checkin.locator('.report-big-num')).toHaveText('3');
  await expect(checkin).toContainText('本周打卡 3 天');
  await expect(checkin).toContainText('2/5');
  await expect(page.getByTestId('report-makeup')).toBeVisible();
  await expect(checkin).toContainText('打卡 = 当天至少做对 1 道 24 点题');

  // 2. 错题掌握：总数 2（收藏不计）/ 已掌握 1 / 待复习 1 / 今日到期 1，掌握率 50%。
  const review = page.getByTestId('report-review');
  await expect(review).toContainText('错题总数');
  await expect(review).toContainText('50%');
  await expect(review.locator('.report-diff-row', { hasText: '容易' })).toContainText('1 道待复习');
  await expect(review.locator('.report-diff-row', { hasText: '上手' })).toContainText('0 道待复习');
  await expect(review).toContainText('收藏题不算错题');

  // 3. 各模块游玩分布：累计 40，24 点 12 题 30%、街机 8 局 20%，思维动画馆暂无统计。
  const modules = page.getByTestId('report-modules');
  await expect(modules.locator('.report-module-row', { hasText: '24 点' })).toContainText('12 题');
  await expect(modules.locator('.report-module-row', { hasText: '24 点' })).toContainText('30%');
  await expect(modules.locator('.report-module-row', { hasText: '世界之最' })).toContainText('10 题');
  await expect(modules.locator('.report-module-row', { hasText: '益智游戏馆' })).toContainText('8 局');
  await expect(modules.locator('.report-module-row', { hasText: '思维动画馆' })).toContainText('暂无统计');

  // 4. 成就：2/8，最近解锁是连击流星。
  const achievements = page.getByTestId('report-achievements');
  await expect(achievements).toContainText('2/8');
  await expect(page.getByTestId('report-latest-achievement')).toContainText('连击流星');

  // 5. 本周小结：只算本周 1 局（5 题 / 120 分 / 连击 4），10 天前的 999 分不进。
  const week = page.getByTestId('report-week');
  await expect(week).toContainText('本周局数');
  await expect(week).toContainText('120');
  await expect(week).not.toContainText('999');

  // 隐私文案固定在底部。
  await expect(page.getByTestId('report-privacy')).toContainText(
    '全部数据只保存在这台设备的浏览器里（IndexedDB），不注册、不登录、不上传',
  );

  await panel.screenshot({ path: testInfo.outputPath('parent-report-dark.png') });
});

test('全新档案显示空态，各块按 0 渲染', async ({ page }) => {
  await page.goto('/#/archive?tab=report');

  const panel = page.getByTestId('parent-report-panel');
  await expect(panel).toBeVisible();
  await expect(page.getByTestId('report-empty')).toContainText('还没有可以汇总的学习记录');

  await expect(page.getByTestId('report-checkin')).toContainText('本周打卡 0 天');
  await expect(page.getByTestId('report-review')).toContainText('暂无错题');
  await expect(page.getByTestId('report-achievements')).toContainText('0/8');
  await expect(page.getByTestId('report-week')).toContainText('本周局数');
  await expect(page.getByTestId('report-privacy')).toContainText('不注册、不登录、不上传');
});

test('?tab=report 直达家长报告，护眼主题下正常渲染', async ({ page }, testInfo) => {
  await page.goto('/#/archive?tab=report');
  await expect(page).toHaveURL(/#\/archive\?tab=report$/);
  await expect(page.locator('.nav-pill.active', { hasText: '家长报告' })).toBeVisible();
  await expect(page.getByTestId('parent-report-panel')).toBeVisible();

  // 切到护眼主题再截一张。
  await page.evaluate(async () => {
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
          record.themeId = 'eye-care';
          record.eyeCareMode = true;
          store.put(record);
        };
        get.onerror = () => reject(get.error);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  });
  await page.reload();
  const panel = page.getByTestId('parent-report-panel');
  await expect(panel).toBeVisible();
  await expect(page.locator('.nav-pill.active', { hasText: '家长报告' })).toBeVisible();
  await panel.screenshot({ path: testInfo.outputPath('parent-report-eye-care.png') });
});

/**
 * 家长报告页（第 ③ 项）：首页成长档案区「家长报告」入口 + 浏览器前进/后退。
 * 入口复用第 17 项的 openArchiveTab('report')，经 router.push 跳 /archive?tab=report；
 * tab 状态由 ArchiveView 的 watch(route.query) 驱动，进退由路由历史保证。
 */
test('首页家长报告入口点进报告 tab', async ({ page }, testInfo) => {
  await page.goto('/#/');
  await waitForAppHydrated(page);

  const entry = page.getByTitle('查看家长报告');
  await expect(entry).toBeVisible();
  await expect(entry).toContainText('家长报告');
  await entry.screenshot({ path: testInfo.outputPath('parent-report-home-entry.png') });

  await entry.click();
  await expect(page).toHaveURL(/#\/archive\?tab=report$/);
  await expect(page.locator('.nav-pill.active', { hasText: '家长报告' })).toBeVisible();
  const panel = page.getByTestId('parent-report-panel');
  await expect(panel).toBeVisible();
  await panel.screenshot({ path: testInfo.outputPath('parent-report-tab-from-home.png') });
});

test('浏览器前进/后退保持报告 tab 状态', async ({ page }) => {
  await page.goto('/#/');
  await waitForAppHydrated(page);

  await page.getByTitle('查看家长报告').click();
  await expect(page).toHaveURL(/#\/archive\?tab=report$/);
  await expect(page.getByTestId('parent-report-panel')).toBeVisible();

  // 后退回首页：报告面板消失，首页入口仍在。
  await page.goBack();
  await expect(page).toHaveURL(/#\/$/);
  await expect(page.getByTestId('parent-report-panel')).toHaveCount(0);
  await expect(page.getByTitle('查看家长报告')).toBeVisible();

  // 前进回报告 tab：面板与激活态恢复。
  await page.goForward();
  await expect(page).toHaveURL(/#\/archive\?tab=report$/);
  await expect(page.getByTestId('parent-report-panel')).toBeVisible();
  await expect(page.locator('.nav-pill.active', { hasText: '家长报告' })).toBeVisible();
});
