import { expect, test, type Page } from '@playwright/test';

/**
 * 第二批第 9 项：拖拽合并。
 * 保留点击，叠加拖拽：按住已选中的牌拖到另一张牌上松手即融合；
 * 未选运算符时拖拽无效，原地轻抖、棋盘不变；点选路径不受影响。
 * 开局复用 math24-stage-stability.spec.ts 的做法：先把引导置为已看过，
 * 再进大厅点第一个难度星球开局。任意两张牌用 + 融合都合法，题面随机也可测。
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

/** 用鼠标把源牌中心拖到目标牌中心，分步移动以触发 pointermove。 */
async function dragCardOnto(page: Page, fromIndex: number, toIndex: number): Promise<void> {
  const cards = page.locator('.num-card');
  const fromBox = await cards.nth(fromIndex).boundingBox();
  const toBox = await cards.nth(toIndex).boundingBox();
  expect(fromBox).not.toBeNull();
  expect(toBox).not.toBeNull();
  const from = { x: fromBox!.x + fromBox!.width / 2, y: fromBox!.y + fromBox!.height / 2 };
  const to = { x: toBox!.x + toBox!.width / 2, y: toBox!.y + toBox!.height / 2 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  const steps = 12;
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps);
    await page.waitForTimeout(16);
  }
  await page.mouse.up();
}

test.describe('24 点拖拽合并', () => {
  test('选中牌 + 运算符后，拖到另一张牌上松手即融合', async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await startMath24Play(page);
    const cards = page.locator('.num-card');
    await cards.nth(0).click();
    await page.locator('.op-orb.op-add').click();
    await expect(page.locator('.num-card.ready-target')).toHaveCount(3);
    // 拖到一半截图：幽灵牌跟随 + 目标卡高亮
    const fromBox = await cards.nth(0).boundingBox();
    const toBox = await cards.nth(1).boundingBox();
    expect(fromBox).not.toBeNull();
    expect(toBox).not.toBeNull();
    const from = { x: fromBox!.x + fromBox!.width / 2, y: fromBox!.y + fromBox!.height / 2 };
    const to = { x: toBox!.x + toBox!.width / 2, y: toBox!.y + toBox!.height / 2 };
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    for (let i = 1; i <= 10; i++) {
      await page.mouse.move(from.x + ((to.x - from.x) * i) / 10, from.y + ((to.y - from.y) * i) / 10);
      await page.waitForTimeout(16);
    }
    await expect(page.locator('.num-card.drag-target')).toHaveCount(1);
    await expect(page.locator('.drag-ghost')).toHaveCount(1);
    await page.locator('.cards-stage').screenshot({ path: testInfo.outputPath('drag-merge-target-highlight.png') });
    await page.mouse.up();
    await expect(page.locator('.num-card')).toHaveCount(3);
    await expect(page.locator('.step-chip', { hasText: '第1步' }).first()).toBeVisible();
  });

  test('未选运算符时拖拽无效：棋盘不变，点选仍可继续', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await startMath24Play(page);
    const cards = page.locator('.num-card');
    await dragCardOnto(page, 0, 1);
    await expect(page.locator('.num-card')).toHaveCount(4);
    // 点选路径不受影响：点卡、选 +、点卡仍能融合
    await cards.nth(0).click();
    await page.locator('.op-orb.op-add').click();
    await cards.nth(1).click();
    await expect(page.locator('.num-card')).toHaveCount(3);
  });

  test('拖拽融合后撤回可撤销', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await startMath24Play(page);
    const cards = page.locator('.num-card');
    await cards.nth(0).click();
    await page.locator('.op-orb.op-add').click();
    await dragCardOnto(page, 0, 1);
    await expect(page.locator('.num-card')).toHaveCount(3);
    await page.locator('.dock-action-btn', { hasText: '撤回' }).click();
    await expect(page.locator('.num-card')).toHaveCount(4);
  });
});
