import { expect, test, type Page } from '@playwright/test';

/**
 * 题库引擎洗选项去重（第 0 批 PR B）：
 * 旧版本存下的 activeSession（选项未洗牌的旧格式）恢复后不白屏、
 * 选项顺序原样保留、按原 correctIndex 判定正确、能正常走到结算。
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

/** 预置一份旧格式地球答题会话：选项未洗牌，正确答案都在 B（旧题库偏 B 的典型形态） */
async function seedLegacyEarthSession(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const legacySession = {
      mode: 'training',
      tier: 'starter',
      isReviewRound: false,
      questions: [
        {
          id: 'eq_s1',
          tier: 'starter',
          kind: 'daynight',
          prompt: '地球上每天都会交替出现白天和黑夜，根本原因是？',
          options: [
            '太阳每天晚上会熄灭休息',
            '地球自己绕着地轴不停地自转',
            '月亮每天晚上把太阳遮住了',
            '乌云把太阳藏起来了',
          ],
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
      ],
      currentIndex: 0,
      selectedOption: null,
      showHint: false,
      score: 0,
      combo: 0,
      maxCombo: 0,
      totalElapsedMs: 0,
      questionElapsedMs: 0,
      timeLimitMs: null,
      status: 'playing',
      results: [],
    };
    const stats = {
      id: 'earth_science',
      totalCorrect: 0,
      totalAnswered: 0,
      bestScores: { starter: 0, medium: 0, master: 0 },
      bestRanks: { starter: null, medium: null, master: null },
      wrongQuestionIds: [],
      activeSession: legacySession,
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
  });
}

test('legacy unshuffled quiz session restores and judges correctly', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/');
  await waitForAppHydrated(page);
  await seedLegacyEarthSession(page);
  await page.reload();
  await waitForAppHydrated(page);

  await page.goto('/#/science/quiz');
  await expect(page.locator('.focus-prompt')).toContainText('白天和黑夜');

  // 旧会话选项顺序原样保留（未被新引擎重洗）
  const optionTexts = page.locator('.wq-option-btn .wq-opt-text');
  await expect(optionTexts).toHaveText([
    '太阳每天晚上会熄灭休息',
    '地球自己绕着地轴不停地自转',
    '月亮每天晚上把太阳遮住了',
    '乌云把太阳藏起来了',
  ]);

  // 按旧 correctIndex（B）作答，判定正确
  await page.locator('.wq-option-btn').nth(1).click();
  await expect(page.locator('.focus-feedback-title')).toContainText('回答正确');

  await page.locator('.focus-next-btn').click();
  await expect(page.locator('.focus-prompt')).toContainText('自转一圈');
  await page.locator('.wq-option-btn').nth(1).click();
  await expect(page.locator('.focus-feedback-title')).toContainText('回答正确');

  await page.locator('.focus-next-btn').click();
  await expect(page.locator('.focus-summary-shell')).toBeVisible();
  await expect(page.locator('.focus-summary-shell')).toContainText('2/2');
});
