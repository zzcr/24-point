import { expect, test, type Page } from '@playwright/test';

// 星块下落：开局落块、按钮操作、刷新恢复暂停仪式、堆满结算可关闭。
test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    window.localStorage.setItem(
      'starsprout.arcade.guideSeen.v1',
      JSON.stringify(['2048', 'sudoku', 'klotski', 'memory', 'slide', 'watersort', 'block', 'rainbow', 'triple', 'nonogram', 'falling']),
    );
  });
});

async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    scrollX: window.scrollX,
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
  expect(metrics.scrollX).toBe(0);
}

test('星块下落开局、按钮落底、刷新恢复先暂停', async ({ page }, testInfo) => {
  await page.goto('/#/games/falling');
  await page.getByRole('button', { name: /简单/ }).click();
  await expect(page.locator('[data-falling-board]')).toBeVisible();
  await expect(page.locator('.falling-cell')).toHaveCount(200);
  await expect(page.locator('.falling-cell.is-active')).toHaveCount(4);
  await expect(page.locator('.falling-cell.is-ghost')).toHaveCount(4);

  const dockButtons = page.locator('.falling-dock-btn');
  await expect(dockButtons).toHaveCount(6);
  for (let i = 0; i < 6; i += 1) {
    const box = await dockButtons.nth(i).boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: testInfo.outputPath('falling-playing.png') });

  // 落到底一块，步数变 1 且存档落盘
  await page.getByRole('button', { name: '落到底' }).dispatchEvent('pointerdown');
  await page.waitForFunction(
    () => [...document.querySelectorAll('.game-hud-chip')].some((el) => el.textContent?.includes('1 步')),
    undefined,
    { timeout: 5000 },
  );
  const saved = await page.evaluate(() => localStorage.getItem('starsprout.arcade.progress.v1'));
  expect(saved).toContain('falling');

  // 刷新恢复：先暂停提示，点任意处继续
  await page.reload();
  await expect(page.locator('.falling-pause-overlay')).toBeVisible();
  await expect(page.getByText('已恢复上次进度，点任意处继续')).toBeVisible();
  await expect(page.locator('.falling-cell.is-settled')).toHaveCount(4);
  await page.locator('.falling-pause-overlay').click();
  await expect(page.locator('.falling-pause-overlay')).toHaveCount(0);
  await expectNoHorizontalOverflow(page);
});

test('星块下落桌面放大棋盘显示键盘提示，移动端保留按钮坞', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/#/games/falling');
  await page.getByRole('button', { name: /简单/ }).click();
  await expect(page.locator('[data-falling-board]')).toBeVisible();

  const desktopBoard = await page.locator('[data-falling-board]').boundingBox();
  expect(desktopBoard).not.toBeNull();
  expect(desktopBoard!.width).toBeGreaterThanOrEqual(280);
  expect(desktopBoard!.y + desktopBoard!.height).toBeLessThanOrEqual(800);
  await expect(page.locator('.falling-dock')).toBeHidden();
  await expect(page.locator('.falling-hint-keys')).toBeVisible();
  await expect(page.locator('.falling-hint-touch')).toBeHidden();
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: testInfo.outputPath('falling-desktop.png') });

  // 键盘可操作：空格落底一步
  await page.keyboard.press(' ');
  await page.waitForFunction(
    () => [...document.querySelectorAll('.game-hud-chip')].some((el) => el.textContent?.includes('1 步')),
    undefined,
    { timeout: 5000 },
  );

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.falling-dock')).toBeVisible();
  const mobileBoard = await page.locator('[data-falling-board]').boundingBox();
  expect(mobileBoard).not.toBeNull();
  expect(mobileBoard!.width).toBeGreaterThanOrEqual(210);
  expect(mobileBoard!.y + mobileBoard!.height).toBeLessThanOrEqual(844);
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: testInfo.outputPath('falling-mobile.png') });
});

test('星块下落堆满温和结算，弹窗可关闭看堆形', async ({ page }, testInfo) => {
  // 播种接近堆满的棋盘：只剩左下 2×2 空位，活动 O 块落定后新块出生被堵。
  // 可见区第 2 列起全堆满：T 块出生即触堆，整块锁在隐藏区判堆满结束。
  const board = Array.from({ length: 220 }, (_, index) =>
    Math.floor(index / 10) >= 2 && index % 10 >= 2 ? 3 : 0,
  );
  await page.goto('/#/games');
  await page.evaluate((seedBoard) => {
    localStorage.setItem(
      'starsprout.arcade.progress.v1',
      JSON.stringify({
        version: 1,
        games: {
          falling: {
            elapsedSeconds: 65,
            moves: 40,
            data: {
              state: {
                difficulty: 'easy',
                board: seedBoard,
                active: { type: 'T', x: 3, y: 0, rotation: 0 },
                hold: null,
                holdUsed: false,
                queue: ['T', 'I', 'O', 'S', 'Z', 'J', 'L'],
                score: 1200,
                lines: 4,
                level: 1,
                combo: -1,
                backToBack: false,
                moves: 40,
                over: false,
                rngSeed: 12345,
              },
              resultEmitted: false,
            },
          },
        },
      }),
    );
  }, board);
  await page.goto('/#/games/falling');
  await expect(page.locator('.falling-pause-overlay')).toBeVisible();
  await page.locator('.falling-pause-overlay').click();
  // T 块出生触堆，lock delay 后落定并结束（状态断言等待结算出现）
  await expect(page.getByText('堆得好高啦！')).toBeVisible({ timeout: 8000 });
  await page.screenshot({ path: testInfo.outputPath('falling-settlement.png') });

  const closeBtn = page.getByRole('button', { name: '关闭结算弹窗，查看棋盘' });
  await closeBtn.click();
  await expect(page.locator('.game-overlay-card')).toHaveCount(0);
  await expect(page.locator('[data-falling-board]')).toBeVisible();
  await expect(page.getByRole('button', { name: /查看结算/ })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  // 结算后清槽，刷新不复活旧局
  const saved = await page.evaluate(() => localStorage.getItem('starsprout.arcade.progress.v1'));
  expect(saved ?? '').not.toContain('falling');
});
