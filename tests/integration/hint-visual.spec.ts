import { expect, test, type Page } from '@playwright/test';

/**
 * 第二批第 10 项：提示可视化。
 * 1 级高亮解法第一步的两张卡；2 级加序号徽标；3 级给第一步算式 + 高亮；
 * 提示结束（融合/撤回/下一题）高亮消失。
 * 开局复用 math24-stage-stability.spec.ts 的做法：先把引导置为已看过，
 * 再进大厅点第一个难度星球开局。
 */
async function markGuideAsSeen(page: Page): Promise<void> {
  await page.goto('/#/');
  await expect(page.locator('.portal-today-hero')).toBeVisible();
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
          record.hasSeenMath24Guide = true;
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
  await expect(page.locator('.portal-today-hero')).toBeVisible();
}

async function startMath24Play(page: Page): Promise<void> {
  await markGuideAsSeen(page);
  await page.goto('/#/math24');
  const firstPlanet = page.locator('.planet-card').first();
  await expect(firstPlanet).toBeVisible();
  await firstPlanet.click();
  const startBtn = page.locator('.launch-start-btn');
  await expect(startBtn).toBeVisible();
  await startBtn.click();
  await expect(page.locator('.cards-stage')).toBeVisible();
  await expect(page.locator('.num-card')).toHaveCount(4);
  await page.waitForFunction(
    () => {
      const el = document.querySelector('.page-view');
      if (!el) return false;
      const style = getComputedStyle(el);
      return style.opacity === '1' && (style.transform === 'none' || style.transform === 'matrix(1, 0, 0, 1, 0, 0)');
    },
    { polling: 100 },
  );
}

test.describe('24 点提示可视化', () => {
  test('1 级亮两张牌、2 级加序号徽标、3 级给第一步算式', async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await startMath24Play(page);
    const hintBtn = page.locator('.dock-action-btn', { hasText: '提示' });

    // 1 级：只亮牌，不给算式
    await hintBtn.click();
    await expect(page.locator('.num-card.hint-highlight')).toHaveCount(2);
    await expect(page.locator('.hint-step-badge')).toHaveCount(0);
    await expect(page.locator('.hint-banner-msg')).toContainText('先算这两张亮起的牌');
    await page
      .locator('.cards-stage')
      .screenshot({ path: testInfo.outputPath('hint-visual-level1.png') });

    // 2 级：两张牌加 ①② 序号徽标（徽标在 DOM 中按槽位顺序出现，不按先算/后算排）
    await hintBtn.click();
    await expect(page.locator('.num-card.hint-highlight')).toHaveCount(2);
    await expect(page.locator('.hint-step-badge')).toHaveCount(2);
    await expect(page.locator('.hint-step-badge', { hasText: '①' })).toHaveCount(1);
    await expect(page.locator('.hint-step-badge', { hasText: '②' })).toHaveCount(1);
    await page
      .locator('.cards-stage')
      .screenshot({ path: testInfo.outputPath('hint-visual-level2.png') });

    // 3 级：第一步算式 + 高亮仍在
    await hintBtn.click();
    await expect(page.locator('.num-card.hint-highlight')).toHaveCount(2);
    await expect(page.locator('.hint-banner-msg')).toContainText('先算：');
    await expect(page.locator('.hint-banner-msg')).toContainText('=');
  });

  test('融合后提示高亮消失', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await startMath24Play(page);
    const hintBtn = page.locator('.dock-action-btn', { hasText: '提示' });
    await hintBtn.click();
    await expect(page.locator('.num-card.hint-highlight')).toHaveCount(2);
    // 任意融合一次（不一定是提示的那一步），高亮即消失
    const cards = page.locator('.num-card');
    await cards.nth(0).click();
    await page.locator('.op-orb.op-add').click();
    await cards.nth(1).click();
    await expect(page.locator('.num-card')).toHaveCount(3);
    await expect(page.locator('.num-card.hint-highlight')).toHaveCount(0);
  });
});
