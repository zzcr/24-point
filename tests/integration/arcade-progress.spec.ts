import { expect, test, type Page } from '@playwright/test';

/** 读 HUD 步数芯片的数字。 */
async function readMoves(page: Page): Promise<number> {
  const text = await page.evaluate(() => {
    const chip = [...document.querySelectorAll('.game-hud-chip')].find((el) =>
      el.textContent?.includes('步'),
    );
    return chip?.textContent ?? '';
  });
  const match = text.match(/(\d+)\s*步/);
  return match ? Number(match[1]) : -1;
}

/** 棋盘上所有数字块的值（排序后比较，忽略 DOM 顺序）。 */
async function readTiles(page: Page): Promise<number[]> {
  const values = await page.evaluate(() =>
    [...document.querySelectorAll('.board-2048 .game-tile')].map((el) =>
      Number(el.textContent?.trim() ?? '0'),
    ),
  );
  return values.sort((a, b) => a - b);
}

/** 用方向键走一步有效移动（逐个方向试，直到步数增加）。 */
async function moveOnce(page: Page): Promise<void> {
  const before = await readMoves(page);
  for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']) {
    await page.keyboard.press(key);
    await page.waitForTimeout(200);
    if ((await readMoves(page)) > before) return;
  }
  throw new Error('四个方向都没能走出有效一步');
}

test('2048 走步后刷新恢复棋盘与步数，大厅有继续徽标', async ({ page }) => {
  await page.goto('/#/games/2048');
  await expect(page.locator('.board-2048')).toBeVisible();
  await expect(page.locator('.game-restored-hint')).toHaveCount(0);

  await moveOnce(page);
  await moveOnce(page);
  const movesBefore = await readMoves(page);
  const tilesBefore = await readTiles(page);
  expect(movesBefore).toBeGreaterThanOrEqual(2);

  await page.reload();
  await expect(page.locator('.board-2048')).toBeVisible();
  await expect(page.locator('.game-restored-hint')).toBeVisible();
  await expect.poll(() => readMoves(page)).toBe(movesBefore);
  expect(await readTiles(page)).toEqual(tilesBefore);

  await page.goto('/#/games');
  await expect(page.locator('.game-stat-chip.is-continue')).toContainText(
    `继续 · 已走 ${movesBefore} 步`,
  );
});

test('2048 重开后刷新是新局且无恢复提示', async ({ page }) => {
  await page.goto('/#/games/2048');
  await expect(page.locator('.board-2048')).toBeVisible();
  await moveOnce(page);
  expect(await readMoves(page)).toBeGreaterThanOrEqual(1);

  await page.locator('.game-dock-actions button', { hasText: '重开' }).click();
  await expect.poll(() => readMoves(page)).toBe(0);

  await page.reload();
  await expect(page.locator('.board-2048')).toBeVisible();
  await expect(page.locator('.game-restored-hint')).toHaveCount(0);
  await expect.poll(() => readMoves(page)).toBe(0);
});

test('2048 存档损坏时回新局不白屏', async ({ page }) => {
  await page.goto('/#/games');
  await page.evaluate(() => {
    localStorage.setItem('starsprout.arcade.progress.v1', '{"version":1,"games":{"2048":{"elapsedSeconds":5,"moves":9,"data":{"junk":true}}}}');
  });
  await page.goto('/#/games/2048');
  await expect(page.locator('.board-2048')).toBeVisible();
  await expect(page.locator('.game-restored-hint')).toHaveCount(0);
  await expect.poll(() => readMoves(page)).toBe(0);
  // 损坏槽位已被清掉
  const raw = await page.evaluate(() => localStorage.getItem('starsprout.arcade.progress.v1'));
  expect(raw).toBeNull();
});

test('华容道走步后刷新恢复系列与棋盘，系列结束后不复活', async ({ page }) => {
  await page.goto('/#/games/klotski');
  await page.getByRole('button', { name: /困难/ }).click();
  await page.getByRole('button', { name: /^跳过$/ }).click();
  await expect(page.getByText('横刀立马').first()).toBeVisible();
  await expect(page.getByText(/第 2\/3 局/).first()).toBeVisible();

  await page.locator('.klotski-piece').nth(6).click();
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => readMoves(page)).toBe(1);

  await page.reload();
  await expect(page.getByText('横刀立马').first()).toBeVisible();
  await expect(page.getByText(/第 2\/3 局/).first()).toBeVisible();
  await expect(page.locator('.game-restored-hint')).toBeVisible();
  await expect.poll(() => readMoves(page)).toBe(1);

  // 撤销栈也恢复了
  await page.getByRole('button', { name: /撤销/ }).click();
  await expect.poll(() => readMoves(page)).toBe(0);

  await page.goto('/#/games');
  await expect(page.locator('.game-stat-chip.is-continue')).toContainText('继续');

  // 跳完剩余局次到系列结算，刷新回难度选择、不复活旧局
  await page.goto('/#/games/klotski');
  await expect(page.getByText(/第 2\/3 局/).first()).toBeVisible();
  await page.getByRole('button', { name: /^跳过$/ }).click();
  await page.getByRole('button', { name: /^跳过$/ }).click();
  await expect(page.getByText('本轮名局完成！')).toBeVisible();
  await page.reload();
  await expect(page.locator('.sudoku-difficulty-card')).toHaveCount(3);
  await expect(page.locator('.game-restored-hint')).toHaveCount(0);
});

/** 数独棋盘每格文本（值或笔记），归一化空白后比较。 */
async function readSudokuCells(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll('.sudoku-cell')].map((el) =>
      (el.textContent ?? '').replace(/\s+/g, ''),
    ),
  );
}

async function firstEmptySudokuCell(page: Page): Promise<number> {
  return page.evaluate(() =>
    [...document.querySelectorAll('.sudoku-cell')].findIndex(
      (el) => !el.querySelector('.sudoku-value'),
    ),
  );
}

test('数独填数与笔记刷新恢复，系列进度保留', async ({ page }) => {
  await page.goto('/#/games/sudoku');
  await page.getByRole('button', { name: /简单/ }).click();
  await expect(page.locator('.sudoku-cell')).toHaveCount(16);
  await expect(page.getByText(/第 1\/5 题/).first()).toBeVisible();

  const fillIndex = await firstEmptySudokuCell(page);
  await page.locator('.sudoku-cell').nth(fillIndex).click();
  await page.locator('.sudoku-number-btn').nth(0).click();

  const noteIndex = await firstEmptySudokuCell(page);
  await page.locator('.sudoku-actions button', { hasText: '笔记' }).click();
  await page.locator('.sudoku-cell').nth(noteIndex).click();
  await page.locator('.sudoku-number-btn').nth(1).click();

  const cellsBefore = await readSudokuCells(page);
  const movesBefore = await readMoves(page);
  expect(movesBefore).toBe(2);

  await page.reload();
  await expect(page.locator('.sudoku-cell')).toHaveCount(16);
  await expect(page.locator('.game-restored-hint')).toBeVisible();
  await expect.poll(() => readMoves(page)).toBe(movesBefore);
  expect(await readSudokuCells(page)).toEqual(cellsBefore);

  // 跳到下一题后刷新，系列进度（第 2/5 题）保留
  await page.locator('.sudoku-actions button', { hasText: '跳过' }).click();
  await expect(page.getByText(/第 2\/5 题/).first()).toBeVisible();
  await page.reload();
  await expect(page.getByText(/第 2\/5 题/).first()).toBeVisible();
  await expect(page.locator('.game-restored-hint')).toBeVisible();

  await page.goto('/#/games');
  await expect(page.locator('.game-stat-chip.is-continue')).toContainText('继续');
});

test('华容道与数独存档损坏时回选难度不白屏', async ({ page }) => {
  await page.goto('/#/games');
  await page.evaluate(() => {
    localStorage.setItem(
      'starsprout.arcade.progress.v1',
      JSON.stringify({
        version: 1,
        games: {
          klotski: { elapsedSeconds: 5, moves: 9, data: { junk: true } },
          sudoku: { elapsedSeconds: 5, moves: 9, data: { junk: true } },
        },
      }),
    );
  });
  await page.goto('/#/games/klotski');
  await expect(page.getByText('先选难度，再闯 3 局经典名局')).toBeVisible();
  await expect(page.locator('.game-restored-hint')).toHaveCount(0);
  await page.goto('/#/games/sudoku');
  await expect(page.getByText('选尺寸后进入 5 道赛题')).toBeVisible();
  await expect(page.locator('.sudoku-difficulty-card')).toHaveCount(3);
  await expect(page.locator('.game-restored-hint')).toHaveCount(0);
  const raw = await page.evaluate(() => localStorage.getItem('starsprout.arcade.progress.v1'));
  expect(raw).toBeNull();
});
