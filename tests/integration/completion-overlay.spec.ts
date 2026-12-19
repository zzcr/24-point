import { expect, test, type Page } from '@playwright/test';

// 完成结算弹窗可关闭露出最终棋盘，方便截图保存战果；底部小条可重新打开结算。
test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    window.localStorage.setItem(
      'starsprout.arcade.guideSeen.v1',
      JSON.stringify([
        '2048',
        'sudoku',
        'klotski',
        'memory',
        'slide',
        'watersort',
        'block',
        'rainbow',
        'triple',
        'nonogram',
      ]),
    );
  });
});

async function seedProgress(page: Page, games: Record<string, unknown>): Promise<void> {
  await page.goto('/#/games');
  await page.evaluate((payload) => {
    localStorage.setItem('starsprout.arcade.progress.v1', JSON.stringify({ version: 1, games: payload }));
  }, games);
}

async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    scrollX: window.scrollX,
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
  expect(metrics.scrollX).toBe(0);
}

test('数字华容道完成弹窗可关闭看棋盘，小条可重开结算', async ({ page }, testInfo) => {
  await seedProgress(page, {
    slide: {
      elapsedSeconds: 326,
      moves: 535,
      data: {
        state: { difficulty: 'easy', size: 3, tiles: [1, 2, 3, 4, 5, 6, 7, 0, 8], moves: 535, won: false },
        history: [],
      },
    },
  });
  await page.goto('/#/games/slide');
  await expect(page.locator('.slide-tile')).toHaveCount(9);

  // 8 向左滑入空格完成（与用户截图同为 536 步战果；方向键避免入场动画未稳）
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.game-overlay-card')).toBeVisible();
  await expect(page.getByText('排好啦！')).toBeVisible();

  const closeBtn = page.getByRole('button', { name: '关闭结算弹窗，查看棋盘' });
  await expect(closeBtn).toBeVisible();
  // 等结算弹窗入场缩放动画落定，避免动画尾帧出现 43.99997px 亚像素抖动
  await page
    .locator('.game-overlay-card')
    .evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => {}))));
  const box = await closeBtn.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.width).toBeGreaterThanOrEqual(44);
  expect(box!.height).toBeGreaterThanOrEqual(44);
  await page.screenshot({ path: testInfo.outputPath('slide-overlay-close.png') });

  await closeBtn.click();
  await expect(page.locator('.game-overlay-card')).toHaveCount(0);
  // 最终棋盘与顶部步数完整可见，可截图
  await expect(page.locator('.slide-board')).toBeVisible();
  await expect(page.locator('.slide-tile')).toHaveCount(9);
  await expect(page.locator('.game-hud-chip', { hasText: '536 步' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: testInfo.outputPath('slide-board-after-close.png') });

  // 底部小条重开结算，再来一局走通
  await page.getByRole('button', { name: '查看结算' }).click();
  await expect(page.locator('.game-overlay-card')).toBeVisible();
  await page.getByRole('button', { name: '再来一局' }).click();
  await expect(page.locator('.game-overlay-card')).toHaveCount(0);
  await expect(page.locator('.slide-tile')).toHaveCount(9);
});

test('2048 合成弹窗可关闭看棋盘，小条可重开结算', async ({ page }) => {
  await seedProgress(page, {
    '2048': {
      elapsedSeconds: 120,
      moves: 88,
      data: {
        state: {
          board: [1024, 1024, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          score: 12000,
          moves: 88,
          won: false,
          over: false,
          rngSeed: 42,
        },
        history: [],
        continued: false,
        resultEmitted: false,
      },
    },
  });
  await page.goto('/#/games/2048');
  await expect(page.locator('.board-2048')).toBeVisible();

  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.game-overlay-card')).toBeVisible();
  await expect(page.getByText('合成 2048！')).toBeVisible();

  await page.getByRole('button', { name: '关闭结算弹窗，查看棋盘' }).click();
  await expect(page.locator('.game-overlay-card')).toHaveCount(0);
  await expect(page.locator('.board-2048')).toBeVisible();
  await expect(page.locator('.board-2048 .game-tile', { hasText: '2048' })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.getByRole('button', { name: '查看结算' }).click();
  await expect(page.locator('.game-overlay-card')).toBeVisible();
  await page.getByRole('button', { name: '继续挑战' }).click();
  await expect(page.locator('.game-overlay-card')).toHaveCount(0);
});

test('颜色排序完成弹窗可关闭看棋盘，小条可重开结算', async ({ page }) => {
  await seedProgress(page, {
    watersort: {
      elapsedSeconds: 90,
      moves: 20,
      data: {
        state: {
          difficulty: 'easy',
          capacity: 4,
          colors: 4,
          tubes: [[1, 1, 1], [2, 2, 2, 2], [3, 3, 3, 3], [4, 4, 4, 4], [1], []],
          moves: 20,
          won: false,
        },
        history: [],
      },
    },
  });
  await page.goto('/#/games/watersort');
  await expect(page.locator('.watersort-tube')).toHaveCount(6);

  // 选中只有 1 层颜色 1 的瓶，倒入差一层的瓶完成
  await page.locator('.watersort-tube').nth(4).click();
  await page.locator('.watersort-tube').nth(0).click();
  await expect(page.locator('.game-overlay-card')).toBeVisible();
  await expect(page.getByText('颜色都排好了！')).toBeVisible();

  await page.getByRole('button', { name: '关闭结算弹窗，查看棋盘' }).click();
  await expect(page.locator('.game-overlay-card')).toHaveCount(0);
  await expect(page.locator('.watersort-tube')).toHaveCount(6);
  await expect(page.locator('.game-hud-chip', { hasText: '21 步' })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.getByRole('button', { name: '查看结算' }).click();
  await expect(page.locator('.game-overlay-card')).toBeVisible();
});
