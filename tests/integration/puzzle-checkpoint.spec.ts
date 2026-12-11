import { expect, test, type Page } from '@playwright/test';

/**
 * 第二批第 7 项：讲中检查点「你来做一步」。
 * - 连续播放进入关键揭晓步之前停下提问，画面/字幕停在前一步不泄露答案；
 * - 答错摇一摇温和退回（减弱动效改淡入），无红叉；2 次后给提示；
 * - 答对短暂表扬后自动继续；「先看讲解」跳过兜底；
 * - 手动下一步/点圆点不拦截。
 * 载体题 g1-queue-fb：前面 3 人、后面 4 人，正确 8 人，易错项 7 人（忘了加自己）。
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

/** 连续播放到检查点出现（揭晓步 adjust 之前，停在第 2 步 mark）。 */
async function playUntilCheckpoint(page: Page): Promise<void> {
  await page.goto('/#/puzzles/g1-queue-fb');
  await expect(page.getByRole('heading', { name: '前面 3 人，后面 4 人' })).toBeVisible();
  await page.getByRole('button', { name: /开始分步引导/ }).click();
  await expect(page.locator('[data-checkpoint]')).toBeVisible({ timeout: 30_000 });
}

test('检查点在揭晓步前停下，答错温和退回，2 次后提示，答对继续', async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  await patchSettings(page, { narrationEnabled: false, soundEnabled: true, reducedMotion: false });
  await playUntilCheckpoint(page);

  const card = page.locator('[data-checkpoint]');
  const tag = page.locator('.mini-step-tag');
  // 停在揭晓步前一步：字幕仍是第 2 步，算式黑板还没揭晓。
  await expect(tag).toContainText('2/5');
  await expect(page.locator('.iq-formula-box')).toHaveCount(0);
  await expect(card).toContainText('你来做一步');
  await expect(card).toContainText('这一排一共有几人');
  await expect(card.getByRole('button', { name: '8 人' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('w7-checkpoint-open.png') });

  // 答错（忘了加自己）：温和退回、无红叉、仍停在第 2 步。
  await card.getByRole('button', { name: '7 人' }).click();
  await expect(card.locator('.puzzle-checkpoint-feedback')).toContainText('再想想');
  await expect(card).not.toContainText('✗');
  await expect(card).not.toContainText('×');
  await expect(tag).toContainText('2/5');
  await expect(card).toHaveAttribute('data-attempts', '1');

  // 再答错一次：出现方法提示。
  await card.getByRole('button', { name: '9 人' }).click();
  await expect(card.locator('.puzzle-checkpoint-hint')).toBeVisible();
  await expect(card.locator('.puzzle-checkpoint-hint')).toContainText('别漏掉小星自己');
  await page.screenshot({ path: testInfo.outputPath('w7-checkpoint-wrong-hint.png') });

  // 答对：短暂表扬后自动进入揭晓步，算式出现。
  await card.getByRole('button', { name: '8 人' }).click();
  await expect(card.locator('.puzzle-checkpoint-feedback')).toContainText('答对啦');
  await page.screenshot({ path: testInfo.outputPath('w7-checkpoint-praise.png') });
  await expect(tag).toContainText('3/5', { timeout: 10_000 });
  await expect(page.locator('[data-checkpoint]')).toHaveCount(0);
  await expect(page.locator('.iq-formula-box')).toBeVisible();
});

test('先看讲解跳过兜底；减弱动效下答错改淡入不摇晃', async ({ page }) => {
  test.setTimeout(90_000);
  await patchSettings(page, { narrationEnabled: false, soundEnabled: true, reducedMotion: true });
  await playUntilCheckpoint(page);

  const card = page.locator('[data-checkpoint]');
  const wrong = card.getByRole('button', { name: '7 人' });
  await wrong.click();
  await expect(card.locator('.puzzle-checkpoint-feedback')).toContainText('再想想');
  await expect(wrong).toHaveClass(/is-fading-[ab]/);
  await expect(wrong).not.toHaveClass(/is-shaking/);

  await card.getByRole('button', { name: '先看讲解' }).click();
  await expect(page.locator('.mini-step-tag')).toContainText('3/5', { timeout: 10_000 });
  await expect(page.locator('[data-checkpoint]')).toHaveCount(0);
  await expect(page.locator('.iq-formula-box')).toBeVisible();
});

test('手动下一步与点圆点不被检查点拦截', async ({ page }) => {
  await patchSettings(page, { narrationEnabled: false, soundEnabled: true, reducedMotion: false });
  await page.goto('/#/puzzles/g1-queue-fb');
  await page.getByRole('button', { name: '一步步看' }).click();

  await page.getByRole('button', { name: '下一步' }).click();
  await page.getByRole('button', { name: '下一步' }).click();
  await expect(page.locator('.mini-step-tag')).toContainText('3/5');
  await expect(page.locator('[data-checkpoint]')).toHaveCount(0);
  await expect(page.locator('.iq-formula-box')).toBeVisible();

  await page.locator('.mini-step-dot').last().click();
  await expect(page.locator('.mini-step-tag')).toContainText('5/5');
  await expect(page.locator('[data-checkpoint]')).toHaveCount(0);
});
