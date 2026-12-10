import { expect, test, type Page } from '@playwright/test';

/**
 * P0 新手引导只对“新用户 + 没看过引导”弹出，引导横幅出现又消失会推动
 * 运算符行上下移动。本文件测的是合并时舞台本身的稳定性，不测引导，
 * 所以进对局前先把存档里的 hasSeenMath24Guide 置为 true，重载后应用
 * 重新读取存档，进对局不再出现引导横幅。1.5px 的阈值保持不变。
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
  // 点击第一个难度星球卡片打开模式选择抽屉
  const firstPlanet = page.locator('.planet-card').first();
  await expect(firstPlanet).toBeVisible();
  await firstPlanet.click();

  // 点击抽屉中的开始按钮进入 /math24/play
  const startBtn = page.locator('.launch-start-btn');
  await expect(startBtn).toBeVisible();
  await startBtn.click();

  await expect(page.locator('.cards-stage')).toBeVisible();
  await expect(page.locator('.num-card')).toHaveCount(4);

  // 路由进入过渡（淡入 200ms + 上移 8px）会让整个舞台在切页后短暂位移；
  // 基线坐标必须等过渡播完再取，否则基线本身就带 8px 偏移，合并后一比就“跳动”。
  // 用最终态轮询而不用固定等待：无头环境 rAF 节流时过渡墙钟时间会被拉长。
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

async function mergeFirstTwoCards(page: Page): Promise<void> {
  const cards = page.locator('.num-card');
  await cards.nth(0).click();
  await page.locator('.op-orb.op-add').click();
  await page.waitForTimeout(250);
  const readyCardBoxBefore = await cards.nth(1).boundingBox();
  await page.waitForTimeout(400);
  const readyCardBoxAfter = await cards.nth(1).boundingBox();
  expect(readyCardBoxBefore).not.toBeNull();
  expect(readyCardBoxAfter).not.toBeNull();
  expect(
    Math.max(
      Math.abs(readyCardBoxAfter!.x - readyCardBoxBefore!.x),
      Math.abs(readyCardBoxAfter!.y - readyCardBoxBefore!.y),
      Math.abs(readyCardBoxAfter!.width - readyCardBoxBefore!.width),
      Math.abs(readyCardBoxAfter!.height - readyCardBoxBefore!.height),
    ),
  ).toBeLessThanOrEqual(0.5);
  await cards.nth(1).click();
  // 等待融合动画结束并变成 3 张卡
  await expect(page.locator('.num-card')).toHaveCount(3);
}

test.describe('24 点计算舞台稳定性与固定槽位交互', () => {
  test('当手机端 4 张数字卡合并为 3 张或 2 张时，舞台高度、卡片尺寸与运算符位置不应该跳动', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await startMath24Play(page);

    const stage = page.locator('.cards-stage');
    const opsRow = page.locator('.operators-row');
    const cards = page.locator('.num-card');

    const initialStageBox = await stage.boundingBox();
    const initialOpsBox = await opsRow.boundingBox();
    const initialCard0Box = await cards.nth(0).boundingBox();
    const initialCard3Box = await cards.nth(3).boundingBox();

    expect(initialStageBox).not.toBeNull();
    expect(initialOpsBox).not.toBeNull();
    expect(initialCard0Box).not.toBeNull();
    expect(initialCard3Box).not.toBeNull();

    // 4 -> 3 张卡
    await mergeFirstTwoCards(page);

    const stageBox3 = await stage.boundingBox();
    const opsBox3 = await opsRow.boundingBox();
    const emptySlot3 = page.locator('.num-card-slot-empty').first();
    const emptySlotBox3 = await emptySlot3.boundingBox();

    expect(stageBox3).not.toBeNull();
    expect(opsBox3).not.toBeNull();
    expect(emptySlotBox3).not.toBeNull();

    // 舞台高度不变，运算符纵向位置不变
    expect(Math.abs(stageBox3!.height - initialStageBox!.height)).toBeLessThanOrEqual(1.5);
    expect(Math.abs(opsBox3!.y - initialOpsBox!.y)).toBeLessThanOrEqual(1.5);
    // 已融合空槽原地占据第 1 张卡的原始位置与尺寸
    expect(Math.abs(emptySlotBox3!.x - initialCard0Box!.x)).toBeLessThanOrEqual(1.5);
    expect(Math.abs(emptySlotBox3!.y - initialCard0Box!.y)).toBeLessThanOrEqual(1.5);
    expect(Math.abs(emptySlotBox3!.width - initialCard0Box!.width)).toBeLessThanOrEqual(1.5);
    expect(Math.abs(emptySlotBox3!.height - initialCard0Box!.height)).toBeLessThanOrEqual(1.5);

    // 取消自动选中后，等待缩放过渡收敛，验证未参与合并的第 4 张卡尺寸与原槽位坐标完全不变
    const remainingCards3 = page.locator('.num-card');
    await remainingCards3.nth(0).click();
    await expect(stage).not.toHaveClass(/has-first-only/);
    await expect
      .poll(async () => {
        const box = await remainingCards3.nth(2).boundingBox();
        if (!box) return 999;
        return Math.max(
          Math.abs(box.height - initialCard3Box!.height),
          Math.abs(box.width - initialCard3Box!.width),
          Math.abs(box.x - initialCard3Box!.x),
          Math.abs(box.y - initialCard3Box!.y),
        );
      })
      .toBeLessThanOrEqual(1.5);

    // 3 -> 2 张卡
    await remainingCards3.nth(0).click();
    await page.locator('.op-orb.op-add').click();
    await remainingCards3.nth(1).click();
    await expect(page.locator('.num-card')).toHaveCount(2);
    await expect(page.locator('.num-card-slot-empty')).toHaveCount(2);

    const stageBox2 = await stage.boundingBox();
    const opsBox2 = await opsRow.boundingBox();
    expect(Math.abs(stageBox2!.height - initialStageBox!.height)).toBeLessThanOrEqual(1.5);
    expect(Math.abs(opsBox2!.y - initialOpsBox!.y)).toBeLessThanOrEqual(1.5);
  });

  test('当桌面端 4 张数字卡合并为 3 张时，舞台高度、槽位坐标与运算符位置不应该跳动', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await startMath24Play(page);

    const stage = page.locator('.cards-stage');
    const opsRow = page.locator('.operators-row');
    const cards = page.locator('.num-card');

    const initialStageBox = await stage.boundingBox();
    const initialOpsBox = await opsRow.boundingBox();
    const initialCard0Box = await cards.nth(0).boundingBox();
    const initialCard3Box = await cards.nth(3).boundingBox();

    expect(initialStageBox).not.toBeNull();
    expect(initialOpsBox).not.toBeNull();
    expect(initialCard0Box).not.toBeNull();
    expect(initialCard3Box).not.toBeNull();

    await mergeFirstTwoCards(page);

    const stageBox3 = await stage.boundingBox();
    const opsBox3 = await opsRow.boundingBox();
    const emptySlotBox3 = await page.locator('.num-card-slot-empty').first().boundingBox();

    expect(Math.abs(stageBox3!.height - initialStageBox!.height)).toBeLessThanOrEqual(1.5);
    expect(Math.abs(opsBox3!.y - initialOpsBox!.y)).toBeLessThanOrEqual(1.5);
    expect(Math.abs(emptySlotBox3!.x - initialCard0Box!.x)).toBeLessThanOrEqual(1.5);
    expect(Math.abs(emptySlotBox3!.y - initialCard0Box!.y)).toBeLessThanOrEqual(1.5);

    // 取消自动选中后，等待缩放过渡收敛，验证未参与合并的第 4 张卡原槽位坐标完全不变
    await page.locator('.num-card').nth(0).click();
    await expect(stage).not.toHaveClass(/has-first-only/);
    await expect
      .poll(async () => {
        const box = await page.locator('.num-card').nth(2).boundingBox();
        if (!box) return 999;
        return Math.max(Math.abs(box.x - initialCard3Box!.x), Math.abs(box.y - initialCard3Box!.y));
      })
      .toBeLessThanOrEqual(1.5);
  });
});
