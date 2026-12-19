import { expect, test, type Page } from '@playwright/test';

// 首次玩法引导默认已看，避免遮挡棋盘操作（引导本身有专属用例覆盖）。
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem(
      'starsprout.arcade.guideSeen.v1',
      JSON.stringify(['2048', 'sudoku', 'klotski', 'memory', 'slide', 'watersort', 'block', 'rainbow', 'triple', 'nonogram', 'falling', 'match3']),
    );
  });
});


/**
 * 等华容道棋子过渡真正落定：没有正在跑的 CSS 过渡/动画，
 * 且包围盒位置在 100ms 内不再变化。
 * 旧写法只比连续两帧位置（约 16ms），缓动末尾两帧四舍五入到 0.1px
 * 可能相同，棋子其实还在飞；并行跑满时这会让拖拽抓到旧起点。
 */
async function waitForKlotskiPieceSettled(page: Page, index: number): Promise<void> {
  await page.waitForFunction(
    (idx) => {
      const el = document.querySelectorAll('.klotski-piece')[idx] as HTMLElement | undefined;
      if (!el) return false;
      if (el.getAnimations().some((animation) => animation.playState === 'running')) return false;
      const rect = el.getBoundingClientRect();
      const key = `${rect.x.toFixed(1)},${rect.y.toFixed(1)}`;
      const store = window as unknown as { __klotskiSettle?: { key: string; at: number } };
      const prev = store.__klotskiSettle;
      const now = performance.now();
      if (!prev || prev.key !== key) {
        store.__klotskiSettle = { key, at: now };
        return false;
      }
      return now - prev.at >= 100;
    },
    index,
    { timeout: 5000 },
  );
}

/** 读步数芯片的当前文本；找不到芯片时返回空串。 */
async function readStepChip(page: Page): Promise<string> {
  return page.evaluate(() => {
    const chip = [...document.querySelectorAll('.game-hud-chip')].find((el) =>
      el.textContent?.includes('步'),
    );
    return chip?.textContent?.trim() ?? '';
  });
}

/** 步数芯片是否已不是 0 步（即一次移动已提交）。 */
async function waitForStepCommitted(page: Page, timeout: number): Promise<boolean> {
  // 注意：waitForFunction 的超时必须用三参形式 (fn, undefined, { timeout })；
  // 两参形式 (fn, { timeout }) 会把对象当成传给函数的 arg，超时根本不生效，
  // 等不到就会一直挂到用例超时（本地已复现：1s 的等待挂了 56s）。
  return page
    .waitForFunction(
      () => {
        const chip = [...document.querySelectorAll('.game-hud-chip')].find((el) =>
          el.textContent?.includes('步'),
        );
        return !!chip && !chip.textContent!.includes('0 步');
      },
      undefined,
      { timeout },
    )
    .then(() => true)
    .catch(() => false);
}

test('game lobby opens from home and lists all games', async ({ page }) => {
  await page.goto('/#/');
  await page.getByRole('button', { name: /益智游戏馆/ }).click();

  await expect(page).toHaveURL(/\/#\/games$/);
  await expect(page.getByRole('heading', { name: '益智游戏馆' })).toBeVisible();
  await expect(page.locator('.game-card')).toHaveCount(12);
  await expect(page.locator('.game-card h3', { hasText: '2048' })).toBeVisible();
  await expect(page.locator('.game-card h3', { hasText: '数独' })).toBeVisible();
  await expect(page.locator('.game-card h3', { hasText: /^华容道$/ })).toBeVisible();
  await expect(page.locator('.game-card h3', { hasText: '记忆翻牌' })).toBeVisible();
  await expect(page.locator('.game-card h3', { hasText: '数字华容道' })).toBeVisible();
  await expect(page.locator('.game-card h3', { hasText: '颜色排序' })).toBeVisible();
  await expect(page.locator('.game-card h3', { hasText: '星芽方块' })).toBeVisible();
  await expect(page.locator('.game-card h3', { hasText: '彩虹连线' })).toBeVisible();
  await expect(page.locator('.game-card h3', { hasText: '星芽三图消' })).toBeVisible();
  await expect(page.locator('.game-card h3', { hasText: '数织涂画' })).toBeVisible();
});

test('2048 board reacts to keyboard moves', async ({ page }) => {
  await page.goto('/#/games/2048');

  await expect(page.locator('.board-2048')).toBeVisible();
  await expect(page.locator('.game-tile')).toHaveCount(2);

  const before = await page.locator('.board-2048').innerText();
  for (const key of ['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp']) {
    await page.keyboard.press(key);
  }

  await expect.poll(() => page.locator('.board-2048').innerText()).not.toBe(before);
  await expect(page.locator('.game-hud-chip').filter({ hasText: '步' })).not.toContainText('0 步');
});

test('2048 board reacts to swipe gestures with transform animation', async ({ page }) => {
  // 手势用例要试多个方向、等多次动画收尾，并行跑满时 30s 默认超时
  // 可能被机器卡顿耗尽（与手势本身无关），放宽到 60s。
  test.setTimeout(60_000);
  await page.goto('/#/games/2048');

  const board = page.locator('.board-2048');
  const box = await board.boundingBox();
  expect(box).not.toBeNull();

  const initialTiles = await page.locator('.game-tile').allInnerTexts();
  const startX = box!.x + box!.width / 2;
  const startY = box!.y + box!.height / 2;
  // 初始落子随机（90% 出 2）：同行同值时向左一滑会合并，有效移动后棋子数
  // 最终是 2 不是 3；两子都贴左沿时向左滑不动。按左、右、上、下的顺序
  // 换方向试，直到一次有效移动发生；有效移动后棋子数必为 2（合并）或 3（滑动）。
  const directions = [
    { dx: -90, dy: 0, name: 'left' },
    { dx: 90, dy: 0, name: 'right' },
    { dx: 0, dy: -90, name: 'up' },
    { dx: 0, dy: 90, name: 'down' },
  ];
  let movedDirection: string | null = null;
  for (const dir of directions) {
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + dir.dx, startY + dir.dy, { steps: 4 });
    await page.mouse.up();
    // 步数是移动后同步更新的（Vue 微任务刷新），1s 足够等到；
    // 没动就换方向，不要把 30s 耗在单个方向上。
    if (await waitForStepCommitted(page, 1000)) {
      movedDirection = dir.name;
      break;
    }
  }
  if (!movedDirection) {
    throw new Error(
      `2048 四个方向滑动都未触发移动（初始棋子 ${JSON.stringify(initialTiles)}，终态步数 ${await readStepChip(page)}）`,
    );
  }

  // 等滑动画收尾再数棋子：合并掉的 ghost 棋子 115ms 后清理、新子随后落盘，
  // 棋子数稳定 150ms 才算落定。
  await page.waitForFunction(
    () => {
      const count = document.querySelectorAll('.game-tile').length;
      const store = window as unknown as { __tileSettle?: { count: number; at: number } };
      const prev = store.__tileSettle;
      const now = performance.now();
      if (!prev || prev.count !== count) {
        store.__tileSettle = { count, at: now };
        return false;
      }
      return now - prev.at >= 150;
    },
    undefined,
    { timeout: 5000 },
  );
  const tileCount = await page.locator('.game-tile').count();
  expect(
    [2, 3].includes(tileCount),
    `滑动 ${movedDirection} 后棋子数应为 2（合并）或 3（滑动），实际 ${tileCount}`,
  ).toBe(true);

  const transition = await page
    .locator('.game-tile')
    .first()
    .evaluate((element) => getComputedStyle(element).transitionProperty);
  expect(transition).toContain('transform');
});

test('2048 triggers swipe during pointermove and supports undo', async ({ page }) => {
  await page.goto('/#/games/2048');

  const board = page.locator('.board-2048');
  const box = await board.boundingBox();
  expect(box).not.toBeNull();

  const beforeText = await board.innerText();
  const startX = box!.x + box!.width / 2;
  const startY = box!.y + box!.height / 2;
  const drags: Array<[number, number]> = [
    [-40, 0],
    [40, 0],
    [0, -40],
    [0, 40],
  ];

  let movedDuringDrag = false;
  for (const [dx, dy] of drags) {
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + dx, startY + dy, { steps: 3 });

    const chipText = await page.locator('.game-hud-chip').filter({ hasText: '步' }).innerText();
    await page.mouse.up();
    if (!chipText.includes('0 步')) {
      movedDuringDrag = true;
      break;
    }
  }

  expect(movedDuringDrag).toBe(true);
  await expect(page.locator('.game-hud-chip').filter({ hasText: '步' })).toContainText('1 步');

  await page.getByRole('button', { name: /撤销/ }).click();
  await expect(page.locator('.game-hud-chip').filter({ hasText: '步' })).toContainText('0 步');
  await expect.poll(() => board.innerText()).toBe(beforeText);
});

test('sudoku starts a progressive-size run and accepts number input', async ({ page }) => {
  await page.goto('/#/games/sudoku');

  await expect(page.locator('.sudoku-difficulty-card')).toHaveCount(3);
  await expect(page.locator('.sudoku-difficulty-card').filter({ hasText: '4×4' })).toBeVisible();
  await expect(page.locator('.sudoku-difficulty-card').filter({ hasText: '6×6' })).toBeVisible();
  await expect(page.locator('.sudoku-difficulty-card').filter({ hasText: '9×9' })).toBeVisible();

  await page.getByRole('button', { name: /简单/ }).click();

  await expect(page.locator('.sudoku-board')).toBeVisible();
  await expect(page.getByText(/第 1\/5 题/).first()).toBeVisible();
  await expect(page.locator('.sudoku-cell')).toHaveCount(16);
  await expect(page.locator('.sudoku-number-btn')).toHaveCount(4);
  expect(await page.locator('.sudoku-cell.is-clue').count()).toBeGreaterThanOrEqual(10);

  await page.locator('.sudoku-cell:not(.is-clue)').first().click();
  await page.getByRole('button', { name: '1', exact: true }).click();
  await expect(page.locator('.sudoku-cell.is-selected .sudoku-value')).toHaveText('1');

  await page.keyboard.press('Backspace');
  await expect(page.locator('.sudoku-cell.is-selected .sudoku-value')).toHaveCount(0);

  await page.getByRole('button', { name: /提示/ }).click();
  await expect(page.locator('.game-best-chip').filter({ hasText: /提示/ })).toContainText('提示 2');
});

test('sudoku run can skip to the next puzzle and finish the round', async ({ page }) => {
  await page.goto('/#/games/sudoku');
  await page.getByRole('button', { name: /简单/ }).click();

  await expect(page.getByText(/第 1\/5 题/).first()).toBeVisible();
  await page.getByRole('button', { name: /跳过/ }).click();
  await expect(page.getByText(/第 2\/5 题/).first()).toBeVisible();

  for (let step = 0; step < 4; step += 1) {
    await page.getByRole('button', { name: /跳过/ }).click();
  }

  await expect(page.getByText('本轮赛题完成！')).toBeVisible();
  await expect(page.getByText(/跳过 5 题/)).toBeVisible();
  await expect(page.getByRole('button', { name: /再来一轮/ })).toBeVisible();
});

test('memory flips cards after choosing a difficulty', async ({ page }) => {
  await page.goto('/#/games/memory');

  await expect(page.locator('.sudoku-difficulty-card')).toHaveCount(3);
  await page.getByRole('button', { name: /简单/ }).click();

  await expect(page.locator('.memory-card')).toHaveCount(12);
  await expect(page.locator('.memory-board')).not.toHaveClass(/is-dealing/);
  await page.locator('.memory-card').nth(0).click();
  await expect(page.locator('.memory-card.is-face-up')).toHaveCount(1);
  await page.locator('.memory-card').nth(1).click();
  await expect(page.locator('.game-hud-chip').filter({ hasText: '步' })).toContainText('1 步');
});

test('slide board starts from difficulty and moves with keyboard', async ({ page }) => {
  await page.goto('/#/games/slide');

  await expect(page.locator('.sudoku-difficulty-card')).toHaveCount(3);
  await page.getByRole('button', { name: /简单/ }).click();

  await expect(page.locator('.slide-tile')).toHaveCount(9);
  const before = await page.locator('.slide-board').innerText();
  // 逐键等待滑动动画落定再按下一键；四键连按可能净零回到原盘，
  // 且动画期间输入锁定，棋盘一变化就停。
  for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']) {
    await page.keyboard.press(key);
    await page.waitForTimeout(300);
    if ((await page.locator('.slide-board').innerText()) !== before) break;
  }
  await expect.poll(() => page.locator('.slide-board').innerText()).not.toBe(before);
  await expect(page.locator('.game-hud-chip').filter({ hasText: '步' })).not.toContainText('0 步');
});

test('数字华容道点整段末尾一次滑三块，拖动整段同样生效', async ({ page }) => {
  await page.goto('/#/games');
  await page.evaluate(() => {
    localStorage.setItem(
      'starsprout.arcade.progress.v1',
      JSON.stringify({
        version: 1,
        games: {
          slide: {
            elapsedSeconds: 5,
            moves: 0,
            data: {
              state: {
                difficulty: 'medium',
                size: 4,
                tiles: [1, 2, 3, 4, 0, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
                moves: 0,
                won: false,
              },
              history: [],
            },
          },
        },
      }),
    );
  });
  await page.goto('/#/games/slide');
  await expect(page.locator('.slide-tile')).toHaveCount(16);

  const readTiles = () =>
    page.locator('.slide-tile').evaluateAll((tiles) =>
      tiles.map((tile) => tile.textContent?.trim() ?? ''),
    );
  const solvedRow = ['1', '2', '3', '4', '5', '6', '7', '', '8', '9', '10', '11', '12', '13', '14', '15'];

  // 空格 5 6 7 一行：点 7，整段一起左移，计步按格数 +3。
  // 方块 pointer-events 为 none，按坐标点棋盘。
  const tile7Box = await page.locator('.slide-tile[aria-label="数字 7"]').boundingBox();
  expect(tile7Box).not.toBeNull();
  await page.mouse.click(tile7Box!.x + tile7Box!.width / 2, tile7Box!.y + tile7Box!.height / 2);
  await expect.poll(readTiles).toEqual(solvedRow);
  await expect(page.locator('.game-hud-chip').filter({ hasText: '步' })).toContainText('3 步');

  // 撤销整段回到原样，再从 7 向左拖动整段。
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: /撤销/ }).click();
  await expect.poll(readTiles).toEqual(['1', '2', '3', '4', '', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15']);
  const tile7 = await page.locator('.slide-tile[aria-label="数字 7"]').boundingBox();
  expect(tile7).not.toBeNull();
  const startX = tile7!.x + tile7!.width / 2;
  const startY = tile7!.y + tile7!.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX - 60, startY, { steps: 4 });
  await page.mouse.up();
  await expect.poll(readTiles).toEqual(solvedRow);
  await expect(page.locator('.game-hud-chip').filter({ hasText: '步' })).toContainText('3 步');
});

test('颜色排序选难度后可以选瓶并撤销', async ({ page }) => {
  await page.goto('/#/games/watersort');

  await expect(page.locator('.sudoku-difficulty-card')).toHaveCount(3);
  await page.getByRole('button', { name: /简单/ }).click();

  await expect(page.locator('.watersort-tube')).toHaveCount(6);
  const nonEmpty = page.locator('.watersort-tube:not(.is-empty)');
  await nonEmpty.first().click();
  await expect(page.locator('.watersort-tube.is-selected')).toHaveCount(1);

  const tubes = page.locator('.watersort-tube');
  const count = await tubes.count();
  for (let index = 0; index < count; index += 1) {
    await tubes.nth(index).click();
    const chipText = await page.locator('.game-hud-chip').filter({ hasText: '步' }).innerText();
    if (!chipText.includes('0 步')) break;
    if ((await page.locator('.watersort-tube.is-selected').count()) === 0) {
      await nonEmpty.first().click();
    }
  }

  await expect(page.locator('.game-hud-chip').filter({ hasText: '步' })).not.toContainText('0 步');
  await expect(page.locator('.watersort-board')).not.toHaveClass(/is-pouring/);
  await page.getByRole('button', { name: /撤销/ }).click();
  await expect(page.locator('.game-hud-chip').filter({ hasText: '步' })).toContainText('0 步');
});

test('当数字华容道棋盘被手指滑动时应该记一步并带拖拽预览', async ({ page }) => {
  await page.goto('/#/games/slide');
  await page.getByRole('button', { name: /简单/ }).click();

  const board = page.locator('.slide-board');
  await expect(board).toBeVisible();
  const box = await board.boundingBox();
  expect(box).not.toBeNull();

  const startX = box!.x + box!.width / 2;
  const startY = box!.y + box!.height / 2;
  const drags: Array<[number, number]> = [
    [-90, 0],
    [90, 0],
    [0, -90],
    [0, 90],
  ];

  let moved = false;
  for (const [dx, dy] of drags) {
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + dx * 0.2, startY + dy * 0.2, { steps: 2 });
    const dragging = await board.evaluate((element) => element.classList.contains('is-dragging'));
    expect(dragging).toBe(true);
    await page.mouse.move(startX + dx, startY + dy, { steps: 4 });
    const chipText = await page.locator('.game-hud-chip').filter({ hasText: '步' }).innerText();
    await page.mouse.up();
    if (!chipText.includes('0 步')) {
      moved = true;
      break;
    }
  }

  expect(moved).toBe(true);
  await expect(page.locator('.game-hud-chip').filter({ hasText: '步' })).not.toContainText('0 步');
});

test('klotski starts a difficulty run and can skip layouts', async ({ page }) => {
  await page.goto('/#/games/klotski');

  await expect(page.locator('.sudoku-difficulty-card')).toHaveCount(3);
  await page.getByRole('button', { name: /简单/ }).click();

  await expect(page.getByText('比翼横空').first()).toBeVisible();
  await expect(page.getByText(/第 1\/3 局/).first()).toBeVisible();
  await expect(page.locator('.klotski-piece')).toHaveCount(10);

  await page.getByRole('button', { name: /跳过/ }).click();
  await expect(page.getByText('捷足先登').first()).toBeVisible();
  await expect(page.getByText(/第 2\/3 局/).first()).toBeVisible();

  await page.getByRole('button', { name: /跳过/ }).click();
  await page.getByRole('button', { name: /跳过/ }).click();
  await expect(page.getByText('本轮名局完成！')).toBeVisible();
});

test('klotski moves and undoes a soldier', async ({ page }) => {
  await page.goto('/#/games/klotski');
  // 困难档第二局是经典「横刀立马」，士兵可向下移动，便于覆盖操作与撤销
  await page.getByRole('button', { name: /困难/ }).click();
  await page.getByRole('button', { name: /^跳过$/ }).click();
  await expect(page.getByText('横刀立马').first()).toBeVisible();

  await expect(page.locator('.klotski-piece')).toHaveCount(10);
  await page.locator('.klotski-piece').nth(6).click();
  await page.keyboard.press('ArrowDown');

  await expect(page.locator('.game-hud-chip').filter({ hasText: '步' })).toContainText('1 步');

  await page.getByRole('button', { name: /撤销/ }).click();
  await expect(page.locator('.game-hud-chip').filter({ hasText: '步' })).toContainText('0 步');
});

test('klotski supports live drag tracking and commits on release', async ({ page }) => {
  // 拖拽用例最多重试 3 次、每次要等落定与提交，并行跑满时 30s 默认超时
  // 可能被机器卡顿耗尽（与拖拽本身无关），放宽到 60s。
  test.setTimeout(60_000);
  await page.goto('/#/games/klotski');
  await page.getByRole('button', { name: /困难/ }).click();
  await page.getByRole('button', { name: /^跳过$/ }).click();
  await expect(page.getByText('横刀立马').first()).toBeVisible();

  const piece = page.locator('.klotski-piece').nth(6);
  // 士兵在横刀立马里只能向下走 1 格；拖 52px（远大于 14px 的提交阈值）。
  // 并行跑满时指针事件可能丢步：每次拖拽前等棋子真正落定，拖拽后先确认
  // 会话已建立（is-dragging）、棋子实时跟随指针，提交失败就重抓位置
  // 再拖，最多 3 次；仍失败则把当时状态写进报错，便于下次定位。
  let lastDiag = 'no attempt ran';
  for (let attempt = 0; attempt < 3; attempt += 1) {
    // 上一次其实已提交、只是预览渲染滞后时，步数已是 1 步，直接通过，
    // 避免在已走到底的士兵上重拖（向下无路，必然失败）。
    if (attempt > 0) {
      const chipNow = await readStepChip(page);
      if (chipNow && !chipNow.includes('0 步')) return;
    }
    await waitForKlotskiPieceSettled(page, 6);
    const before = await piece.boundingBox();
    if (!before) {
      lastDiag = `attempt ${attempt + 1}: piece has no bounding box`;
      continue;
    }
    const startX = before.x + before.width / 2;
    const startY = before.y + before.height / 2;
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    const sessionStarted = await page
      .waitForFunction(
        () => {
          const el = document.querySelectorAll('.klotski-piece')[6] as HTMLElement | undefined;
          return !!el?.classList.contains('is-dragging');
        },
        undefined,
        { timeout: 2000 },
      )
      .then(() => true)
      .catch(() => false);
    if (!sessionStarted) {
      await page.mouse.up();
      lastDiag = `attempt ${attempt + 1}: drag session never started (no is-dragging after pointerdown)`;
      continue;
    }
    await page.mouse.move(startX, startY + 26, { steps: 5 });
    // 棋子实时跟随指针（拖拽预览），等预览真正出现再继续往下拖。
    const tracked = await page
      .waitForFunction(
        (baselineY) => {
          const el = document.querySelectorAll('.klotski-piece')[6] as HTMLElement | undefined;
          if (!el) return false;
          return el.getBoundingClientRect().y > baselineY + 10;
        },
        before.y,
        { timeout: 5000 },
      )
      .then(() => true)
      .catch(() => false);
    const during = await piece.boundingBox();
    const duringDelta = during ? during.y - before.y : Number.NaN;
    await page.mouse.move(startX, startY + 52, { steps: 5 });
    await page.mouse.up();
    if (tracked && (await waitForStepCommitted(page, 2000))) return;
    lastDiag = `attempt ${attempt + 1}: tracked=${tracked} duringDelta=${duringDelta} chip=${await readStepChip(page)}`;
  }
  const finalState = await page.evaluate(() => {
    const el = document.querySelectorAll('.klotski-piece')[6] as HTMLElement | undefined;
    const chip = [...document.querySelectorAll('.game-hud-chip')].find((e) =>
      e.textContent?.includes('步'),
    );
    return {
      chip: chip?.textContent?.trim() ?? null,
      pieceClass: el?.className ?? null,
      pieceRect: el ? el.getBoundingClientRect().toJSON() : null,
    };
  });
  throw new Error(`华容道拖拽三次未提交（${lastDiag}）；终态 ${JSON.stringify(finalState)}`);
});

test('sudoku number pad uses large touch targets', async ({ page }) => {
  await page.goto('/#/games/sudoku');
  await page.getByRole('button', { name: /简单/ }).click();

  const firstKey = page.locator('.sudoku-number-btn').first();
  const box = await firstKey.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.height).toBeGreaterThanOrEqual(44);

  const fontSize = await firstKey.evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize));
  expect(fontSize).toBeGreaterThanOrEqual(18);
});

test('sudoku number pad can switch to a larger grid layout', async ({ page }) => {
  await page.goto('/#/games/sudoku');
  await page.getByRole('button', { name: /困难/ }).click();

  const numbers = page.locator('.sudoku-numbers');
  const firstKey = page.locator('.sudoku-number-btn').first();
  const layoutToggle = page.getByRole('button', { name: /宫格/ });

  await expect(page.locator('.sudoku-cell')).toHaveCount(81);
  await expect(page.locator('.sudoku-number-btn')).toHaveCount(9);
  await expect(numbers).not.toHaveClass(/is-grid/);
  await expect(layoutToggle).toHaveAttribute('aria-pressed', 'false');

  const rowBox = await firstKey.boundingBox();
  expect(rowBox).not.toBeNull();

  await layoutToggle.click();
  await expect(numbers).toHaveClass(/is-grid/);
  await expect(layoutToggle).toHaveAttribute('aria-pressed', 'true');

  const gridBox = await firstKey.boundingBox();
  expect(gridBox).not.toBeNull();
  // 宫格模式加宽触控，但高度压扁，避免挤占上方棋盘
  expect(gridBox!.height).toBeGreaterThanOrEqual(44);
  expect(gridBox!.height).toBeLessThanOrEqual(rowBox!.height);
  expect(gridBox!.width).toBeGreaterThan(rowBox!.width);

  const gridFontSize = await firstKey.evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize));
  expect(gridFontSize).toBeGreaterThanOrEqual(16);

  await page.locator('.sudoku-cell:not(.is-clue)').first().click();
  await page.locator('.sudoku-number-btn').nth(4).click();
  await expect(page.locator('.sudoku-cell.is-selected .sudoku-value')).toHaveText('5');

  await layoutToggle.click();
  await expect(numbers).not.toHaveClass(/is-grid/);
  await expect(layoutToggle).toHaveAttribute('aria-pressed', 'false');
});

test.describe('mobile game layout', () => {
  test.use({ viewport: { width: 320, height: 568 } });

  for (const path of [
    '/games',
    '/games/2048',
    '/games/sudoku',
    '/games/klotski',
    '/games/memory',
    '/games/slide',
    '/games/watersort',
    '/games/block',
    '/games/rainbow',
  ]) {
    test(`${path} has no horizontal overflow or dock overlap`, async ({ page }) => {
      await page.goto(`/#${path}`);
      await expect(page.locator('.game-lobby, .focus-arena-shell').first()).toBeVisible();

      const layout = await page.evaluate(() => {
        const topbar = document.querySelector('.focus-topbar')?.getBoundingClientRect();
        const dock = document.querySelector('.focus-bottom-dock')?.getBoundingClientRect();
        const card = document.querySelector('.game-board-card')?.getBoundingClientRect();
        const arena = document.querySelector('.focus-arena-main');
        return {
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
          dockBelowTopbar: !topbar || !dock || dock.top >= topbar.bottom - 1,
          cardAboveDock: !card || !dock || card.bottom <= dock.top + 1,
          arenaFits: !arena || arena.scrollHeight <= arena.clientHeight + 1,
        };
      });

      expect(layout.scrollWidth).toBeLessThanOrEqual(layout.innerWidth + 1);
      expect(layout.dockBelowTopbar).toBe(true);
      expect(layout.cardAboveDock).toBe(true);
      expect(layout.arenaFits).toBe(true);
    });
  }

  for (const path of ['/games/2048', '/games/klotski', '/games/slide']) {
    test(`${path} collapses d-pad by default on mobile while keeping undo and restart visible`, async ({ page }) => {
      await page.goto(`/#${path}`);
      if (path === '/games/klotski' || path === '/games/slide') {
        await page.getByRole('button', { name: /简单/ }).click();
      }

      const dpad = page.locator('.game-dpad');
      const undoBtn = page.locator('.game-dock').getByRole('button', { name: /撤销/ });
      const restartBtn = page.locator('.game-dock').getByRole('button', { name: /重开/ });
      const toggleBtn = page.locator('.game-dpad-toggle');

      await expect(dpad).toBeHidden();
      await expect(undoBtn).toBeVisible();
      await expect(restartBtn).toBeVisible();
      await expect(toggleBtn).toBeVisible();
      await expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');

      await toggleBtn.click();
      await expect(dpad).toBeVisible();
      await expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');

      await toggleBtn.click();
      await expect(dpad).toBeHidden();
      await expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');
    });
  }

  test('sudoku number pad stays large on a 320px viewport', async ({ page }) => {
    await page.goto('/#/games/sudoku');
    await page.getByRole('button', { name: /简单/ }).click();

    const keys = page.locator('.sudoku-number-btn');
    await expect(keys).toHaveCount(4);

    const sizes = await keys.evaluateAll((elements) =>
      elements.map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          height: rect.height,
          width: rect.width,
          fontSize: Number.parseFloat(getComputedStyle(element).fontSize),
        };
      }),
    );

    for (const size of sizes) {
      expect(size.height).toBeGreaterThanOrEqual(44);
      expect(size.fontSize).toBeGreaterThanOrEqual(18);
      expect(size.width).toBeGreaterThan(0);
    }
  });

  test('sudoku grid number pad stays usable on a 320px viewport', async ({ page }) => {
    await page.goto('/#/games/sudoku');
    await page.getByRole('button', { name: /困难/ }).click();
    await page.getByRole('button', { name: /宫格/ }).click();

    const numbers = page.locator('.sudoku-numbers');
    await expect(numbers).toHaveClass(/is-grid/);

    const layout = await page.evaluate(() => {
      const dock = document.querySelector('.focus-bottom-dock')?.getBoundingClientRect();
      const card = document.querySelector('.game-board-card')?.getBoundingClientRect();
      const arena = document.querySelector('.focus-arena-main');
      const keys = Array.from(document.querySelectorAll('.sudoku-number-btn')).map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          height: rect.height,
          width: rect.width,
          fontSize: Number.parseFloat(getComputedStyle(element).fontSize),
        };
      });
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        cardAboveDock: !card || !dock || card.bottom <= dock.top + 1,
        arenaFits: !arena || arena.scrollHeight <= arena.clientHeight + 1,
        keys,
      };
    });

    expect(layout.scrollWidth).toBeLessThanOrEqual(layout.innerWidth + 1);
    expect(layout.cardAboveDock).toBe(true);
    expect(layout.arenaFits).toBe(true);
    expect(layout.keys).toHaveLength(9);
    for (const size of layout.keys) {
      expect(size.height).toBeGreaterThanOrEqual(44);
      expect(size.height).toBeLessThanOrEqual(48);
      expect(size.fontSize).toBeGreaterThanOrEqual(16);
      expect(size.width).toBeGreaterThan(40);
    }
  });
});

test('first entry shows guide once and restart asks before discarding progress', async ({ page }) => {
  // 清掉 beforeEach 播种的已看标记，模拟首次进入。
  await page.addInitScript(() => {
    window.localStorage.removeItem('starsprout.arcade.guideSeen.v1');
  });
  await page.goto('/#/games/2048');

  const guide = page.getByRole('dialog', { name: '2048玩法引导' });
  await expect(guide).toBeVisible();
  await guide.getByRole('button', { name: '跳过' }).click();
  await expect(guide).toBeHidden();

  // 走一步后点重开，应先弹防误触确认；取消后进度保留。
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowUp');
  await page.getByRole('button', { name: '更多操作' }).click();
  await page.getByRole('menuitem', { name: '重新开始' }).click();
  const confirm = page.getByRole('alertdialog', { name: '重新开始这一局？' });
  await expect(confirm).toBeVisible();
  await confirm.getByRole('button', { name: '继续玩这局' }).click();
  await expect(confirm).toBeHidden();
  await expect(page.locator('.game-hud-chip', { hasText: '步' })).not.toContainText('0 步');

  // 刷新后引导不再出现，进度恢复。
  await page.reload();
  await expect(page.getByRole('dialog', { name: '2048玩法引导' })).toBeHidden();
  await expect(page.locator('.board-2048')).toBeVisible();
});
