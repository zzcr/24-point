import { expect, test } from '@playwright/test';

test('game lobby opens from home and lists all six games', async ({ page }) => {
  await page.goto('/#/');
  await page.getByRole('button', { name: /益智游戏馆/ }).click();

  await expect(page).toHaveURL(/\/#\/games$/);
  await expect(page.getByRole('heading', { name: '益智游戏馆' })).toBeVisible();
  await expect(page.locator('.game-card')).toHaveCount(6);
  await expect(page.locator('.game-card h3', { hasText: '2048' })).toBeVisible();
  await expect(page.locator('.game-card h3', { hasText: '数独' })).toBeVisible();
  await expect(page.locator('.game-card h3', { hasText: /^华容道$/ })).toBeVisible();
  await expect(page.locator('.game-card h3', { hasText: '记忆翻牌' })).toBeVisible();
  await expect(page.locator('.game-card h3', { hasText: '数字华容道' })).toBeVisible();
  await expect(page.locator('.game-card h3', { hasText: '颜色排序' })).toBeVisible();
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
  await page.goto('/#/games/2048');

  const board = page.locator('.board-2048');
  const box = await board.boundingBox();
  expect(box).not.toBeNull();

  const startX = box!.x + box!.width / 2;
  const startY = box!.y + box!.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX - 90, startY, { steps: 4 });
  await page.mouse.up();

  await expect(page.locator('.game-hud-chip').filter({ hasText: '步' })).not.toContainText('0 步');
  await expect(page.locator('.game-tile')).toHaveCount(3);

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
  for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']) {
    await page.keyboard.press(key);
  }
  await expect.poll(() => page.locator('.slide-board').innerText()).not.toBe(before);
  await expect(page.locator('.game-hud-chip').filter({ hasText: '步' })).not.toContainText('0 步');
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
  await page.goto('/#/games/klotski');
  await page.getByRole('button', { name: /困难/ }).click();
  await page.getByRole('button', { name: /^跳过$/ }).click();
  await expect(page.getByText('横刀立马').first()).toBeVisible();

  const piece = page.locator('.klotski-piece').nth(6);
  // 换关后棋子有 120ms 的位移过渡动画，刚出现时位置还在飞行中，
  // 这时抓到的 boundingBox 是旧的，拖拽拿不到正确的起点。
  // 等连续两帧位置不再变化（动画落定）再抓，避免 CI 上拖拽提交丢失。
  await page.waitForFunction(
    () => {
      const el = document.querySelectorAll('.klotski-piece')[6] as HTMLElement | undefined;
      if (!el) return false;
      const rect = el.getBoundingClientRect();
      const key = `${rect.x.toFixed(1)},${rect.y.toFixed(1)}`;
      const prev = (window as unknown as { __klotskiPrevRect?: string }).__klotskiPrevRect;
      (window as unknown as { __klotskiPrevRect?: string }).__klotskiPrevRect = key;
      return prev === key;
    },
    { timeout: 5000 },
  );
  const before = await piece.boundingBox();
  expect(before).not.toBeNull();

  const startX = before!.x + before!.width / 2;
  const startY = before!.y + before!.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX, startY + 26, { steps: 3 });

  // Piece visually tracks the pointer during drag before mouseup
  const during = await piece.boundingBox();
  expect(during).not.toBeNull();
  expect(during!.y).toBeGreaterThan(before!.y + 10);

  await page.mouse.move(startX, startY + 52, { steps: 3 });
  await page.mouse.up();

  await expect(page.locator('.game-hud-chip').filter({ hasText: '步' })).toContainText('1 步');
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
