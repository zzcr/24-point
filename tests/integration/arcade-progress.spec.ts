import { expect, test, type Page } from '@playwright/test';

// 首次玩法引导默认已看，避免遮挡棋盘操作（引导本身有专属用例覆盖）。
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem(
      'starsprout.arcade.guideSeen.v1',
      JSON.stringify(['2048', 'sudoku', 'klotski', 'memory', 'slide', 'watersort', 'block', 'rainbow', 'triple', 'nonogram']),
    );
  });
});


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
  // 有进度时先弹防误触确认，确认后才重开。
  await page.getByRole('alertdialog', { name: '重新开始这一局？' }).getByRole('button', { name: '重新开始' }).click();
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

test('颜色排序倒水后刷新恢复瓶子与步数，撤销栈保留', async ({ page }) => {
  await page.goto('/#/games/watersort');
  await page.getByRole('button', { name: /简单/ }).click();
  await expect(page.locator('.watersort-tube')).toHaveCount(6);

  const nonEmpty = page.locator('.watersort-tube:not(.is-empty)');
  await nonEmpty.first().click();
  const tubes = page.locator('.watersort-tube');
  const count = await tubes.count();
  for (let index = 0; index < count; index += 1) {
    await tubes.nth(index).click();
    if ((await readMoves(page)) > 0) break;
    if ((await page.locator('.watersort-tube.is-selected').count()) === 0) {
      await nonEmpty.first().click();
    }
  }
  await expect.poll(() => readMoves(page)).toBe(1);
  await expect(page.locator('.watersort-board')).not.toHaveClass(/is-pouring/);
  const labelsBefore = await page.evaluate(() =>
    [...document.querySelectorAll('.watersort-tube')].map((el) => el.getAttribute('aria-label')),
  );

  await page.reload();
  await expect(page.locator('.watersort-tube')).toHaveCount(6);
  await expect(page.locator('.game-restored-hint')).toBeVisible();
  await expect.poll(() => readMoves(page)).toBe(1);
  const labelsAfter = await page.evaluate(() =>
    [...document.querySelectorAll('.watersort-tube')].map((el) => el.getAttribute('aria-label')),
  );
  expect(labelsAfter).toEqual(labelsBefore);
  // 选中瓶不恢复
  await expect(page.locator('.watersort-tube.is-selected')).toHaveCount(0);

  await page.getByRole('button', { name: /撤销/ }).click();
  await expect.poll(() => readMoves(page)).toBe(0);
});

test('数字华容道走步后刷新恢复棋盘与步数', async ({ page }) => {
  await page.goto('/#/games/slide');
  await page.getByRole('button', { name: /简单/ }).click();
  await expect(page.locator('.slide-tile')).toHaveCount(9);

  for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']) {
    await page.keyboard.press(key);
    await page.waitForTimeout(150);
    if ((await readMoves(page)) > 0) break;
  }
  const movesBefore = await readMoves(page);
  expect(movesBefore).toBeGreaterThanOrEqual(1);
  const boardBefore = await page.locator('.slide-board').innerText();

  await page.reload();
  await expect(page.locator('.slide-tile')).toHaveCount(9);
  await expect(page.locator('.game-restored-hint')).toBeVisible();
  await expect.poll(() => readMoves(page)).toBe(movesBefore);
  expect(await page.locator('.slide-board').innerText()).toBe(boardBefore);

  await page.goto('/#/games');
  await expect(page.locator('.game-stat-chip.is-continue')).toContainText(
    `继续 · 已走 ${movesBefore} 步`,
  );
});

test('记忆翻牌配对进度刷新恢复，半翻不保留', async ({ page }) => {
  await page.goto('/#/games/memory');
  await page.getByRole('button', { name: /简单/ }).click();
  await expect(page.locator('.memory-card')).toHaveCount(12);
  await expect(page.locator('.memory-board')).not.toHaveClass(/is-dealing/);

  await page.locator('.memory-card').nth(0).click();
  await page.locator('.memory-card').nth(1).click();
  await expect.poll(() => readMoves(page)).toBe(1);
  // 等翻错收起（配对成功则保持翻开）
  await page.waitForTimeout(1000);
  const matchedBefore = await page.locator('.memory-card.is-matched').count();

  // 再半翻一张未配对的牌，刷新后应盖回去
  const halfIndex = await page.evaluate(() =>
    [...document.querySelectorAll('.memory-card')].findIndex(
      (el) => !el.classList.contains('is-matched') && !el.classList.contains('is-face-up'),
    ),
  );
  await page.locator('.memory-card').nth(halfIndex).click();
  await expect(page.locator('.memory-card.is-face-up')).toHaveCount(matchedBefore + 1);

  await page.reload();
  await expect(page.locator('.memory-card')).toHaveCount(12);
  await expect(page.locator('.game-restored-hint')).toBeVisible();
  await expect.poll(() => readMoves(page)).toBe(1);
  await expect(page.locator('.memory-card.is-matched')).toHaveCount(matchedBefore);
  await expect(page.locator('.memory-card.is-face-up')).toHaveCount(matchedBefore);
});

test('颜色排序/数字华容道/记忆翻牌存档损坏时回选难度不白屏', async ({ page }) => {
  await page.goto('/#/games');
  await page.evaluate(() => {
    localStorage.setItem(
      'starsprout.arcade.progress.v1',
      JSON.stringify({
        version: 1,
        games: {
          watersort: { elapsedSeconds: 5, moves: 9, data: { junk: true } },
          slide: { elapsedSeconds: 5, moves: 9, data: { junk: true } },
          memory: { elapsedSeconds: 5, moves: 9, data: { junk: true } },
        },
      }),
    );
  });
  await page.goto('/#/games/watersort');
  await expect(page.getByText('把混在一起的颜色倒进瓶子')).toBeVisible();
  await expect(page.locator('.game-restored-hint')).toHaveCount(0);
  await page.goto('/#/games/slide');
  await expect(page.getByText('滑动数字，把它们按顺序排整齐')).toBeVisible();
  await expect(page.locator('.game-restored-hint')).toHaveCount(0);
  await page.goto('/#/games/memory');
  await expect(page.getByText('记住图案位置')).toBeVisible();
  await expect(page.locator('.game-restored-hint')).toHaveCount(0);
  const raw = await page.evaluate(() => localStorage.getItem('starsprout.arcade.progress.v1'));
  expect(raw).toBeNull();
});

test('星芽方块点选放置后刷新恢复棋盘与步数，大厅有继续徽标', async ({ page }) => {
  await page.goto('/#/games/block');
  await page.getByRole('button', { name: /简单/ }).click();
  await expect(page.locator('.block-board')).toBeVisible();
  await expect(page.locator('.block-cell')).toHaveCount(36);

  // 点选第一块，再点左上角格预览，再点一次放下（空棋盘必能放）。
  await page.locator('.block-tray-piece').nth(0).click();
  await page.locator('.block-cell').nth(0).click();
  await expect(page.locator('.block-cell.is-preview-valid').first()).toBeVisible();
  await page.locator('.block-cell').nth(0).click();
  await expect.poll(() => readMoves(page)).toBe(1);
  const filledBefore = await page.locator('.block-cell.is-filled').count();
  expect(filledBefore).toBeGreaterThan(0);

  await page.reload();
  await expect(page.locator('.block-board')).toBeVisible();
  await expect(page.locator('.game-restored-hint')).toBeVisible();
  await expect.poll(() => readMoves(page)).toBe(1);
  expect(await page.locator('.block-cell.is-filled').count()).toBe(filledBefore);

  await page.goto('/#/games');
  await expect(page.locator('.game-stat-chip.is-continue')).toContainText('继续 · 已走 1 步');
});

test('星芽方块满局结算后刷新不复活，回到难度选择', async ({ page }) => {
  await page.goto('/#/games');
  await page.evaluate(() => {
    // 每行每列各留两个孤立空格：只有单格能放，放下不消除、其余两块仍放不下 -> 满局。
    const board: number[] = [];
    for (let row = 0; row < 6; row += 1) {
      for (let col = 0; col < 6; col += 1) board.push((row + col) % 3 === 0 ? 0 : 1);
    }
    localStorage.setItem(
      'starsprout.arcade.progress.v1',
      JSON.stringify({
        version: 1,
        games: {
          block: {
            elapsedSeconds: 3,
            moves: 5,
            data: {
              state: {
                difficulty: 'easy',
                size: 6,
                board,
                tray: [
                  { shapeId: 'single', color: 2 },
                  { shapeId: 'square2', color: 3 },
                  { shapeId: 'line3-h', color: 4 },
                ],
                score: 10,
                moves: 5,
                streak: 0,
                over: false,
                rngSeed: 123,
              },
              history: [],
              resultEmitted: false,
            },
          },
        },
      }),
    );
  });
  await page.goto('/#/games/block');
  await expect(page.locator('.block-board')).toBeVisible();
  await page.locator('.block-tray-piece').nth(0).click();
  await page.locator('.block-cell').nth(0).click();
  await page.locator('.block-cell').nth(0).click();
  await expect(page.getByText('棋盘满啦！')).toBeVisible();

  await page.reload();
  await expect(page.getByRole('button', { name: /简单/ })).toBeVisible();
  await expect(page.locator('.game-restored-hint')).toHaveCount(0);
});

test('星芽方块存档损坏时回选难度不白屏', async ({ page }) => {
  await page.goto('/#/games');
  await page.evaluate(() => {
    localStorage.setItem(
      'starsprout.arcade.progress.v1',
      '{"version":1,"games":{"block":{"elapsedSeconds":5,"moves":9,"data":{"junk":true}}}}',
    );
  });
  await page.goto('/#/games/block');
  await expect(page.getByRole('button', { name: /简单/ })).toBeVisible();
  await expect(page.locator('.game-restored-hint')).toHaveCount(0);
});

test('彩虹连线拖线后刷新恢复路径与铺满率，大厅有继续徽标', async ({ page }) => {
  await page.goto('/#/games/rainbow');
  await page.getByRole('button', { name: /简单/ }).click();
  await expect(page.locator('.rainbow-board')).toBeVisible();
  await expect(page.locator('.rainbow-cell')).toHaveCount(25);

  // 找一个圆点，拖到相邻的空格上画一格线。
  const drag = await page.evaluate(() => {
    const cells = [...document.querySelectorAll<HTMLElement>('.rainbow-cell')];
    const size = 5;
    for (let index = 0; index < cells.length; index += 1) {
      if (!cells[index]!.classList.contains('is-endpoint')) continue;
      const row = Math.floor(index / size);
      const col = index % size;
      const neighbors = [
        [row - 1, col],
        [row + 1, col],
        [row, col - 1],
        [row, col + 1],
      ].filter(([r, c]) => r! >= 0 && r! < size && c! >= 0 && c! < size);
      for (const [r, c] of neighbors) {
        const target = cells[r! * size + c!]!;
        if (!target.classList.contains('is-endpoint')) {
          const from = cells[index]!.getBoundingClientRect();
          const to = target.getBoundingClientRect();
          return {
            from: { x: from.left + from.width / 2, y: from.top + from.height / 2 },
            to: { x: to.left + to.width / 2, y: to.top + to.height / 2 },
          };
        }
      }
    }
    return null;
  });
  expect(drag).not.toBeNull();
  await page.mouse.move(drag!.from.x, drag!.from.y);
  await page.mouse.down();
  await page.mouse.move(drag!.to.x, drag!.to.y, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => readMoves(page)).toBe(1);
  await expect(page.locator('.rainbow-cell.is-path')).toHaveCount(1);

  await page.reload();
  await expect(page.locator('.rainbow-board')).toBeVisible();
  await expect(page.locator('.game-restored-hint')).toBeVisible();
  await expect.poll(() => readMoves(page)).toBe(1);
  await expect(page.locator('.rainbow-cell.is-path')).toHaveCount(1);

  await page.goto('/#/games');
  await expect(page.locator('.game-stat-chip.is-continue')).toContainText('继续 · 已走 1 步');
});

test('彩虹连线通关后刷新不复活，回到难度选择', async ({ page }) => {
  await page.goto('/#/games');
  await page.evaluate(() => {
    // 蛇形解切 4 段，前 3 色已连通，第 4 色只差最后一格。
    const snake: number[] = [];
    for (let row = 0; row < 5; row += 1) {
      if (row % 2 === 0) for (let col = 0; col < 5; col += 1) snake.push(row * 5 + col);
      else for (let col = 4; col >= 0; col -= 1) snake.push(row * 5 + col);
    }
    const lengths = [7, 6, 6, 6];
    const solution: number[][] = [];
    let offset = 0;
    for (const length of lengths) {
      solution.push(snake.slice(offset, offset + length));
      offset += length;
    }
    const paths = solution.map((segment, index) =>
      index < 3 ? [...segment] : segment.slice(0, -1),
    );
    localStorage.setItem(
      'starsprout.arcade.progress.v1',
      JSON.stringify({
        version: 1,
        games: {
          rainbow: {
            elapsedSeconds: 30,
            moves: 20,
            data: {
              state: {
                difficulty: 'easy',
                size: 5,
                colorCount: 4,
                endpoints: solution.map((segment) => [segment[0], segment[segment.length - 1]]),
                solution,
                paths,
                moves: 20,
                won: false,
                rngSeed: 123,
              },
              history: [],
              resultEmitted: false,
            },
          },
        },
      }),
    );
  });
  await page.goto('/#/games/rainbow');
  await expect(page.locator('.rainbow-board')).toBeVisible();
  // 先点线尾（格 23）选中这一色，再点最后一格端点（格 24）续画连通。
  const points = await page.evaluate(() => {
    const cells = [...document.querySelectorAll<HTMLElement>('.rainbow-cell')];
    const center = (index: number) => {
      const rect = cells[index]!.getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    };
    return { tail: center(23), last: center(24) };
  });
  await page.mouse.click(points.tail.x, points.tail.y);
  await page.mouse.click(points.last.x, points.last.y);
  await expect(page.getByText('彩虹铺满啦！')).toBeVisible();

  await page.reload();
  await expect(page.getByRole('button', { name: /简单/ })).toBeVisible();
  await expect(page.locator('.game-restored-hint')).toHaveCount(0);
});

test('彩虹连线存档损坏时回选难度不白屏', async ({ page }) => {
  await page.goto('/#/games');
  await page.evaluate(() => {
    localStorage.setItem(
      'starsprout.arcade.progress.v1',
      '{"version":1,"games":{"rainbow":{"elapsedSeconds":5,"moves":9,"data":{"junk":true}}}}',
    );
  });
  await page.goto('/#/games/rainbow');
  await expect(page.getByRole('button', { name: /简单/ })).toBeVisible();
  await expect(page.locator('.game-restored-hint')).toHaveCount(0);
});

test('星芽三图消点选后刷新恢复槽位与步数，大厅有继续徽标', async ({ page }) => {
  await page.goto('/#/games/triple');
  await page.getByRole('button', { name: /简单/ }).click();
  await expect(page.locator('.triple-board')).toBeVisible();
  await expect(page.locator('.triple-tile')).toHaveCount(18);

  await page.locator('.triple-tile.is-pickable').first().click();
  await expect.poll(() => readMoves(page)).toBe(1);
  await expect(page.locator('.triple-slot-cell.is-filled')).toHaveCount(1);
  await expect(page.locator('.triple-tile')).toHaveCount(17);

  await page.reload();
  await expect(page.locator('.triple-board')).toBeVisible();
  await expect(page.locator('.game-restored-hint')).toBeVisible();
  await expect.poll(() => readMoves(page)).toBe(1);
  await expect(page.locator('.triple-slot-cell.is-filled')).toHaveCount(1);
  await expect(page.locator('.triple-tile')).toHaveCount(17);

  await page.goto('/#/games');
  await expect(page.locator('.game-stat-chip.is-continue')).toContainText('继续 · 已走 1 步');
});

test('星芽三图消通关后刷新不复活，回到难度选择', async ({ page }) => {
  await page.goto('/#/games');
  await page.evaluate(() => {
    // 简单档 18 张：17 张已消，最后一组只差点选牌堆里最后 1 张进槽。
    const tiles = [];
    for (let id = 0; id < 18; id += 1) {
      tiles.push({
        id,
        type: Math.floor(id / 3),
        row: Math.floor(id / 5),
        col: id % 5,
        layer: 0,
        status: id < 15 ? 'cleared' : id < 17 ? 'slot' : 'board',
      });
    }
    localStorage.setItem(
      'starsprout.arcade.progress.v1',
      JSON.stringify({
        version: 1,
        games: {
          triple: {
            elapsedSeconds: 30,
            moves: 17,
            data: {
              state: {
                difficulty: 'easy',
                cols: 5,
                rows: 4,
                typeCount: 6,
                slotCapacity: 9,
                tiles,
                slot: [15, 16],
                holding: [],
                moves: 17,
                won: false,
                rngSeed: 123,
              },
              history: [],
              resultEmitted: false,
            },
          },
        },
      }),
    );
  });
  await page.goto('/#/games/triple');
  await expect(page.locator('.triple-board')).toBeVisible();
  await page.locator('.triple-tile.is-pickable').first().click();
  await expect(page.getByText('全部消完啦！')).toBeVisible();

  await page.reload();
  await expect(page.getByRole('button', { name: /简单/ })).toBeVisible();
  await expect(page.locator('.game-restored-hint')).toHaveCount(0);
});

test('星芽三图消存档损坏时回选难度不白屏', async ({ page }) => {
  await page.goto('/#/games');
  await page.evaluate(() => {
    localStorage.setItem(
      'starsprout.arcade.progress.v1',
      '{"version":1,"games":{"triple":{"elapsedSeconds":5,"moves":9,"data":{"junk":true}}}}',
    );
  });
  await page.goto('/#/games/triple');
  await expect(page.getByRole('button', { name: /简单/ })).toBeVisible();
  await expect(page.locator('.game-restored-hint')).toHaveCount(0);
});

test('数织涂画涂格后刷新恢复涂格与步数，大厅有继续徽标', async ({ page }) => {
  await page.goto('/#/games/nonogram');
  await page.getByRole('button', { name: /简单/ }).click();
  await expect(page.locator('.nonogram-cells')).toBeVisible();
  await expect(page.locator('.nonogram-cell')).toHaveCount(25);

  await page.locator('.nonogram-cell').first().click();
  await expect.poll(() => readMoves(page)).toBe(1);
  await expect(page.locator('.nonogram-cell.is-filled')).toHaveCount(1);

  await page.reload();
  await expect(page.locator('.nonogram-cells')).toBeVisible();
  await expect(page.locator('.game-restored-hint')).toBeVisible();
  await expect.poll(() => readMoves(page)).toBe(1);
  await expect(page.locator('.nonogram-cell.is-filled')).toHaveCount(1);

  await page.goto('/#/games');
  await expect(page.locator('.game-stat-chip.is-continue')).toContainText('继续 · 已走 1 步');
});

test('数织涂画通关后刷新不复活，回到难度选择', async ({ page }) => {
  await page.goto('/#/games');
  await page.evaluate(() => {
    // 爱心图案只差最后一格（第 5 行第 3 列）未涂。
    const rows = ['.##.#', '#####', '#####', '.###.', '..#..'];
    const solution = rows.flatMap((row) => [...row].map((char) => (char === '#' ? 1 : 0)));
    const cells = solution.map((value, index) => (value === 1 && index !== 22 ? 1 : 0));
    localStorage.setItem(
      'starsprout.arcade.progress.v1',
      JSON.stringify({
        version: 1,
        games: {
          nonogram: {
            elapsedSeconds: 30,
            moves: 16,
            data: {
              state: {
                difficulty: 'easy',
                size: 5,
                patternName: '爱心',
                solution,
                cells,
                mode: 'fill',
                moves: 16,
                won: false,
                rngSeed: 123,
              },
              history: [],
              resultEmitted: false,
            },
          },
        },
      }),
    );
  });
  await page.goto('/#/games/nonogram');
  await expect(page.locator('.nonogram-cells')).toBeVisible();
  await page.locator('.nonogram-cell').nth(22).click();
  await expect(page.getByText(/图案揭晓：爱心/)).toBeVisible();

  await page.reload();
  await expect(page.getByRole('button', { name: /简单/ })).toBeVisible();
  await expect(page.locator('.game-restored-hint')).toHaveCount(0);
});

test('数织涂画存档损坏时回选难度不白屏', async ({ page }) => {
  await page.goto('/#/games');
  await page.evaluate(() => {
    localStorage.setItem(
      'starsprout.arcade.progress.v1',
      '{"version":1,"games":{"nonogram":{"elapsedSeconds":5,"moves":9,"data":{"junk":true}}}}',
    );
  });
  await page.goto('/#/games/nonogram');
  await expect(page.getByRole('button', { name: /简单/ })).toBeVisible();
  await expect(page.locator('.game-restored-hint')).toHaveCount(0);
});
