import { expect, test, type Page } from '@playwright/test';

/**
 * 第二批第 11 项：死路识别。
 * 演示题 [8,8,4,4] 确定性复现：8+8=16 再 16−4=12 是死路（剩 12、4 无解），
 * 立即提示“这条路走不通，撤回一步试试”并把撤回按钮脉冲高亮一次；好路不误报。
 * 开局：先把引导置为已看过（新用户仍走 hero CTA 的演示题对局，但不再弹引导横幅）。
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

async function startTutorialPlay(page: Page): Promise<void> {
  await markGuideAsSeen(page);
  await page.locator('.portal-today-cta').click();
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

/** 按牌面数字找牌（演示题牌面无重值歧义时用 first，需要第二张同值牌时用 nth(1)）。 */
function cardByValue(page: Page, value: string, nth = 0) {
  return page.locator(`.num-card:has(.num-card-value:text-is("${value}"))`).nth(nth);
}

test.describe('24 点死路识别', () => {
  test('走进死路立即提醒 + 撤回按钮脉冲一次，撤回后提醒消失', async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await startTutorialPlay(page);
    const feedback = page.locator('.focus-math-feedback-text');
    const undoBtn = page.locator('.dock-action-btn', { hasText: '撤回' });

    // 8 + 8 = 16：在解路上，不提醒
    await cardByValue(page, '8', 0).click();
    await page.locator('.op-orb.op-add').click();
    await cardByValue(page, '8', 1).click();
    await expect(page.locator('.num-card')).toHaveCount(3);
    await expect(feedback).not.toContainText('走不通');
    await expect(undoBtn).not.toHaveClass(/undo-pulse/);

    // 16 − 4 = 12：剩 12、4，无解 → 立即提醒 + 撤回脉冲
    await page.locator('.op-orb.op-sub').click();
    await cardByValue(page, '4', 0).click();
    await expect(page.locator('.num-card')).toHaveCount(2);
    await expect(feedback).toContainText('这条路走不通，撤回一步试试');
    await expect(undoBtn).toHaveClass(/undo-pulse/);
    await page.screenshot({ path: testInfo.outputPath('dead-end-undo-pulse.png') });

    // 撤回一步回到 3 张牌，提醒消失
    await undoBtn.click();
    await expect(page.locator('.num-card')).toHaveCount(3);
    await expect(feedback).not.toContainText('走不通');
  });

  test('好路全程不误报：8+8、16+4、20+4 解出 24', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await startTutorialPlay(page);
    const feedback = page.locator('.focus-math-feedback-text');

    await cardByValue(page, '8', 0).click();
    await page.locator('.op-orb.op-add').click();
    await cardByValue(page, '8', 1).click();
    await expect(page.locator('.num-card')).toHaveCount(3);
    await expect(feedback).not.toContainText('走不通');

    await page.locator('.op-orb.op-add').click();
    await cardByValue(page, '4', 0).click();
    await expect(page.locator('.num-card')).toHaveCount(2);
    await expect(feedback).not.toContainText('走不通');

    await page.locator('.op-orb.op-add').click();
    await cardByValue(page, '4', 0).click();
    await expect(page.locator('.focus-feedback-title')).toContainText('破题成功');
  });
});
