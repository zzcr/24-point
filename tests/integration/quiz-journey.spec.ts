import { expect, test, type Page } from '@playwright/test';

/**
 * 答题旅程统一（第一批 PR D）：
 * 难度+模式一屏入口（模块页 ≤2 击开始）、零状态引导文案、
 * 结算庆祝分档、本局错题一键重练（只练本局错题）。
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

const QUESTIONS = [
  {
    id: 'eq_s1',
    tier: 'starter',
    kind: 'daynight',
    prompt: '地球上每天都会交替出现白天和黑夜，根本原因是？',
    options: ['太阳每天晚上会熄灭休息', '地球自己绕着地轴不停地自转', '月亮每天晚上把太阳遮住了', '乌云把太阳藏起来了'],
    correctIndex: 1,
    hint: '地球本身不发光，像大陀螺一样转动！',
    explanation: '地球绕地轴自转，向阳面是白天、背阳面是黑夜。',
    demoPreset: { mode: 'daynight', cityId: 'shenzhen', hour: 8.5 },
  },
  {
    id: 'eq_s2',
    tier: 'starter',
    kind: 'daynight',
    prompt: '地球绕着自己的地轴自转一圈，大约需要多长时间？',
    options: ['12 小时', '24 小时（一天）', '30 天（一个月）', '365 天（一年）'],
    correctIndex: 1,
    hint: '和速算 24 点里的 24 一样！',
    explanation: '地球自转一圈约 24 小时。',
    demoPreset: { mode: 'daynight', cityId: 'shenzhen', hour: 12 },
  },
];

/** 预置已结算会话：correctFlags 决定每题对错，另塞一道历史错题验证不混入本局重练 */
async function seedSummarySession(page: Page, correctFlags: boolean[]): Promise<void> {
  await page.evaluate(
    async ({ questions, flags }) => {
      const results = questions.map((q, i) => ({
        questionId: q.id,
        selectedIndex: flags[i] ? q.correctIndex : 0,
        isCorrect: flags[i],
        elapsedMs: 3000,
        pointsEarned: flags[i] ? 100 : 0,
      }));
      const session = {
        mode: 'training',
        tier: 'starter',
        isReviewRound: false,
        questions,
        currentIndex: questions.length - 1,
        selectedOption: results[results.length - 1]?.selectedIndex ?? null,
        showHint: false,
        score: results.reduce((sum, r) => sum + r.pointsEarned, 0),
        combo: 0,
        maxCombo: 1,
        totalElapsedMs: 6000,
        questionElapsedMs: 3000,
        timeLimitMs: null,
        status: 'summary',
        results,
      };
      const stats = {
        id: 'earth_science',
        totalCorrect: flags.filter(Boolean).length,
        totalAnswered: questions.length,
        bestScores: { starter: session.score, medium: 0, master: 0 },
        bestRanks: { starter: null, medium: null, master: null },
        // 历史错题 eq_s3 不在本局，结算重练不应把它带进来
        wrongQuestionIds: ['eq_s3', ...results.filter((r) => !r.isCorrect).map((r) => r.questionId)],
        activeSession: session,
        updatedAt: Date.now(),
      };
      await new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('star24_cosmos_db', 4);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction('world_quiz', 'readwrite');
          tx.objectStore('world_quiz').put(stats);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
        req.onerror = () => reject(req.error);
      });
    },
    { questions: QUESTIONS, flags: correctFlags },
  );
}

test('zero state guidance and start within two clicks from module page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/science');
  await waitForAppHydrated(page);

  // 第 1 击：进赛题集（移动端实验室工具条入口）
  await page.getByRole('button', { name: '进入天文赛题' }).click();
  // 零状态引导文案，不摆三连零统计
  await expect(page.locator('.quiz-zero-state')).toContainText('第一次来');
  await expect(page.locator('.stats-cards-grid')).toHaveCount(0);
  // 难度与模式同屏可见
  await expect(page.locator('.quiz-tier-chip')).toHaveCount(3);
  await expect(page.locator('.quiz-mode-grid .mode-card')).toHaveCount(2);
  // 无横向溢出
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);

  // 第 2 击：开始答题
  await page.locator('.quiz-start-btn').click();
  await expect(page).toHaveURL(/#\/science\/quiz/);
  await expect(page.locator('.focus-prompt')).toBeVisible();
});

test('low score summary is gentle and session wrong questions replay alone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/');
  await waitForAppHydrated(page);
  await seedSummarySession(page, [false, false]);
  await page.reload();
  await waitForAppHydrated(page);

  await page.goto('/#/science/quiz');
  await expect(page.locator('.focus-summary-shell')).toBeVisible();
  // 低分档温和鼓励
  await expect(page.locator('.summary-tier-title')).toHaveAttribute('data-summary-tier', 'low');
  await expect(page.locator('.summary-tier-title')).toContainText('很好的尝试');
  // 返回赛题大厅只剩顶栏一颗，不再重复
  await expect(page.getByRole('button', { name: /返回赛题大厅/ })).toHaveCount(1);

  // 本局错题重练：只练本局 2 道错题（历史错题 eq_s3 不混入）
  await page.getByRole('button', { name: /本局错题重练（2 题）/ }).click();
  await expect(page.locator('.focus-tier-badge')).toContainText('错题专攻');
  await expect(page.locator('.focus-progress-meta')).toContainText('/ 2 题');
});

test('high score summary gets full celebration tier', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/');
  await waitForAppHydrated(page);
  await seedSummarySession(page, [true, true]);
  await page.reload();
  await waitForAppHydrated(page);

  await page.goto('/#/science/quiz');
  await expect(page.locator('.summary-tier-title')).toHaveAttribute('data-summary-tier', 'high');
  await expect(page.locator('.summary-tier-title')).toContainText('太棒啦');
  // 全对没有错题重练按钮
  await expect(page.getByRole('button', { name: /本局错题重练/ })).toHaveCount(0);
});
