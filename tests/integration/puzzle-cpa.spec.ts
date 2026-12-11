import { expect, test, type Page } from '@playwright/test';

/**
 * 第三批第 16 项 CPA 过渡：segment / average 在 intro 前先摆实物/具体量
 * （方块堆），再变形为线段/条形；注意力信号跟随新步，单步重播重演变形，
 * 减弱动效下只保留 150ms 淡入（无 transform）。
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

test('segment 先摆实物方块堆，再变形为线段，然后才进 intro', async ({ page }, testInfo) => {
  await patchSettings(page, { narrationEnabled: false, soundEnabled: true, reducedMotion: false });
  await page.goto('/#/puzzles/g3-sum-diff-1');
  await page.getByRole('button', { name: '一步步看' }).click();

  // 第 1 步 concrete：方块堆可见、实心线段层透明、注意力聚焦 cpa-pile。
  await expect(page.locator('.mini-step-tag')).toContainText('1/');
  await expect(page.locator('.cpa-board')).toBeVisible();
  await expect(page.locator('.cpa-caption-chip')).toContainText('实物');
  await expect(page.locator('.attention-frame')).toHaveAttribute('data-attention-focus', 'cpa-pile');
  await expect(page.locator('.cpa-pile').first()).toHaveClass(/attention-focus/);
  await expect
    .poll(async () =>
      page
        .locator('.cpa-pile-solid')
        .first()
        .evaluate((el) => getComputedStyle(el).opacity),
    )
    .toBe('0');
  await page.screenshot({ path: testInfo.outputPath('cpa-segment-concrete.png'), fullPage: true });

  // 第 2 步 morph：方块层淡出、实心线段层淡入，注意力切到 cpa-bar。
  await page.getByRole('button', { name: '下一步' }).click();
  await expect(page.locator('.cpa-caption-chip')).toContainText('变形');
  await expect(page.locator('.attention-frame')).toHaveAttribute('data-attention-focus', 'cpa-bar');
  await expect
    .poll(
      async () =>
        page
          .locator('.cpa-pile-solid')
          .first()
          .evaluate((el) => getComputedStyle(el).opacity),
      { timeout: 5000 },
    )
    .toBe('1');
  await page.screenshot({ path: testInfo.outputPath('cpa-segment-morph.png'), fullPage: true });

  // 第 3 步 intro：回到原线段图（截长/补短切换可用）。
  await page.getByRole('button', { name: '下一步' }).click();
  await expect(page.locator('.cpa-board')).toHaveCount(0);
  await expect(page.locator('.seg-bar.bar-small')).toBeVisible();
  await expect(page.getByRole('button', { name: /补短法/ })).toBeVisible();

  // 单步重播 morph 步（第 2 个圆点）：先回方块堆初态，再演变形。
  await page.evaluate(() => {
    const w = window as unknown as { __cpaSamples: number[]; __cpaTimer: number };
    w.__cpaSamples = [];
    w.__cpaTimer = window.setInterval(() => {
      const el = document.querySelector('.cpa-pile-solid');
      if (el) w.__cpaSamples.push(Number(getComputedStyle(el).opacity));
    }, 30);
  });
  await page.locator('.mini-step-dot').nth(1).click();
  await expect
    .poll(
      async () =>
        page
          .locator('.cpa-pile-solid')
          .first()
          .evaluate((el) => getComputedStyle(el).opacity),
      { timeout: 5000 },
    )
    .toBe('1');
  const samples = await page.evaluate(() => {
    const w = window as unknown as { __cpaSamples: number[]; __cpaTimer: number };
    window.clearInterval(w.__cpaTimer);
    return w.__cpaSamples;
  });
  expect(Math.min(...samples)).toBeLessThan(0.5);
  await expect(page.locator('.mini-step-tag')).toContainText('2/');
});

test('average 先摆方块堆，再变形为条形，检查点步序不受影响', async ({ page }, testInfo) => {
  await patchSettings(page, { narrationEnabled: false, soundEnabled: true, reducedMotion: false });
  await page.goto('/#/puzzles/g5-average-climb');
  await page.getByRole('button', { name: '一步步看' }).click();

  await expect(page.locator('.mini-step-tag')).toContainText('1/6');
  await expect(page.locator('.average-bar-fill.cpa-concrete')).toHaveCount(4);
  await expect(page.locator('.attention-frame')).toHaveAttribute('data-attention-focus', 'cpa-pile');
  await expect(page.getByLabel('猜平均数')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('cpa-average-concrete.png'), fullPage: true });

  await page.getByRole('button', { name: '下一步' }).click();
  await expect(page.locator('.average-bar-fill.cpa-morph')).toHaveCount(4);
  await expect(page.locator('.attention-frame')).toHaveAttribute('data-attention-focus', 'cpa-bar');
  await expect
    .poll(
      async () =>
        page
          .locator('.cpa-fill-solid')
          .first()
          .evaluate((el) => getComputedStyle(el).opacity),
      { timeout: 5000 },
    )
    .toBe('1');
  await page.screenshot({ path: testInfo.outputPath('cpa-average-morph.png'), fullPage: true });

  // intro 步滑块回来；total 步公式照常（步序整体后移两步）。
  await page.getByRole('button', { name: '下一步' }).click();
  await expect(page.getByLabel('猜平均数')).toBeVisible();
  await page.getByRole('button', { name: '下一步' }).click();
  await expect(page.locator('.iq-formula-box')).toContainText('88 + 96 + 92 + 84 = 360 分');
});

test('减弱动效：CPA 变形无 transform，只保留淡入', async ({ page }) => {
  await patchSettings(page, { narrationEnabled: false, soundEnabled: true, reducedMotion: true });
  await page.goto('/#/puzzles/g3-sum-diff-1');
  await page.getByRole('button', { name: '一步步看' }).click();
  await expect(page.locator('.puzzle-stage-shell')).toHaveAttribute('data-reduced-fade', 'true');
  await expect(page.locator('.cpa-board')).toBeVisible();

  await page.getByRole('button', { name: '下一步' }).click();
  await expect
    .poll(
      async () =>
        page
          .locator('.cpa-pile-solid')
          .first()
          .evaluate((el) => getComputedStyle(el).opacity),
      { timeout: 5000 },
    )
    .toBe('1');
  const transforms = await page.evaluate(() =>
    [...document.querySelectorAll('.cpa-pile-solid, .cpa-pile-blocks')].map((el) => getComputedStyle(el).transform),
  );
  expect(transforms.every((value) => value === 'none')).toBe(true);
});
