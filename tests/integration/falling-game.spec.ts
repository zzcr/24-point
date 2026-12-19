import { expect, test, type Page } from '@playwright/test';

// 星块下落：开局落块、按钮操作、刷新恢复暂停仪式、堆满结算可关闭。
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
        'falling',
      ]),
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
  // 影子默认关（用户要求）：开局无 ghost，设置里可打开（见影子开关用例）
  await expect(page.locator('.falling-cell.is-ghost')).toHaveCount(0);

  const dockButtons = page.locator('.falling-dock-btn:visible');
  await expect(dockButtons).toHaveCount(5);
  for (let i = 0; i < 5; i += 1) {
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
  const board = Array.from({ length: 220 }, (_, index) => (Math.floor(index / 10) >= 2 && index % 10 >= 2 ? 3 : 0));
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

test('星块下落快速连点旋转不触发双击放大屏蔽层生效', async ({ page }, testInfo) => {
  // 播种空棋盘 + T 块，恢复后点任意处继续，再快速连点棋盘旋转。
  await page.goto('/#/games');
  await page.evaluate(() => {
    localStorage.setItem(
      'starsprout.arcade.progress.v1',
      JSON.stringify({
        version: 1,
        games: {
          falling: {
            elapsedSeconds: 0,
            moves: 0,
            data: {
              state: {
                difficulty: 'easy',
                board: Array.from({ length: 220 }, () => 0),
                active: { type: 'T', x: 3, y: 2, rotation: 0 },
                hold: null,
                holdUsed: false,
                queue: ['I', 'O', 'S', 'Z', 'J', 'L', 'T'],
                score: 0,
                lines: 0,
                level: 1,
                combo: -1,
                backToBack: false,
                moves: 0,
                over: false,
                rngSeed: 12345,
              },
              resultEmitted: false,
            },
          },
        },
      }),
    );
  });
  await page.goto('/#/games/falling');
  await expect(page.locator('.falling-pause-overlay')).toBeVisible();
  await page.locator('.falling-pause-overlay').click();
  await expect(page.locator('.falling-cell.is-active')).toHaveCount(4);

  const activeShape = () =>
    page.evaluate(() => {
      const cells = [...document.querySelectorAll('.falling-cell')];
      const points = cells
        .map((cell, index) =>
          cell.classList.contains('is-active') ? ([Math.floor(index / 10), index % 10] as [number, number]) : null,
        )
        .filter((point): point is [number, number] => point !== null);
      const minRow = Math.min(...points.map((point) => point[0]));
      const minCol = Math.min(...points.map((point) => point[1]));
      return points.map(([row, col]) => `${row - minRow},${col - minCol}`).sort();
    });

  const board = page.locator('[data-falling-board]');
  const box = await board.boundingBox();
  expect(box).not.toBeNull();
  const centerX = box!.x + box!.width / 2;
  const centerY = box!.y + box!.height / 2;

  // 快速连点 4 次：每次都应旋转（形状变化），4 次转回原方向，不吞操作。
  const before = await activeShape();
  await page.mouse.click(centerX, centerY);
  const afterOne = await activeShape();
  expect(afterOne).not.toEqual(before);
  await page.mouse.click(centerX, centerY);
  await page.mouse.click(centerX, centerY);
  await page.mouse.click(centerX, centerY);
  expect(await activeShape()).toEqual(before);

  // 多层屏蔽：touch-action、dblclick、快速 touchend、gesturestart 均被拦截，
  // 且页面缩放比例与布局不变。
  const guards = await page.evaluate(() => {
    const boardEl = document.querySelector('[data-falling-board]')!;
    const dockBtn = document.querySelector('.falling-dock-btn[aria-label="旋转"]')!;
    const card = document.querySelector('.falling-card')!;
    const sideBtn = document.querySelector('.falling-hold-btn')!;
    const dblclickPrevented = !boardEl.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
    const dockDblclickPrevented = !dockBtn.dispatchEvent(
      new MouseEvent('dblclick', { bubbles: true, cancelable: true }),
    );
    boardEl.dispatchEvent(new TouchEvent('touchend', { bubbles: true, cancelable: true }));
    const rapidTouchEndPrevented = !boardEl.dispatchEvent(
      new TouchEvent('touchend', { bubbles: true, cancelable: true }),
    );
    const gesturePrevented = !document.dispatchEvent(new Event('gesturestart', { cancelable: true }));
    return {
      boardTouchAction: getComputedStyle(boardEl).touchAction,
      dockTouchAction: getComputedStyle(dockBtn).touchAction,
      cardTouchAction: getComputedStyle(card).touchAction,
      sideTouchAction: getComputedStyle(sideBtn).touchAction,
      dblclickPrevented,
      dockDblclickPrevented,
      rapidTouchEndPrevented,
      gesturePrevented,
      scale: window.visualViewport?.scale ?? 1,
    };
  });
  expect(guards.boardTouchAction).toBe('none');
  expect(guards.dockTouchAction).toBe('none');
  expect(guards.cardTouchAction).toBe('manipulation');
  expect(guards.sideTouchAction).toBe('manipulation');
  expect(guards.dblclickPrevented).toBe(true);
  expect(guards.dockDblclickPrevented).toBe(true);
  expect(guards.rapidTouchEndPrevented).toBe(true);
  expect(guards.gesturePrevented).toBe(true);
  expect(guards.scale).toBe(1);
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: testInfo.outputPath('falling-rapid-tap-rotate.png') });
});

// 手机端布局：两侧竖栏收成顶部状态条，棋盘吃满剩余高度，操作区为手持游戏机式左右分组。
test('星块下落手机布局：状态条 + 大棋盘 + 左方向组右动作组', async ({ page }, testInfo) => {
  await page.goto('/#/games/falling');
  await page.getByRole('button', { name: /简单/ }).click();
  await expect(page.locator('[data-falling-board]')).toBeVisible();
  await page.waitForTimeout(300);

  await expect(page.locator('.falling-side:visible')).toHaveCount(0);
  await expect(page.locator('.falling-bar-box:visible')).toHaveCount(3);
  for (const box of await page.locator('.falling-bar-box:visible').all()) {
    const rect = (await box.boundingBox())!;
    expect(rect.width).toBeGreaterThanOrEqual(44);
    expect(rect.height).toBeGreaterThanOrEqual(44);
  }

  const names = await page
    .locator('.falling-dock-btn:visible')
    .evaluateAll((els) => els.map((el) => el.getAttribute('aria-label') ?? ''));
  expect(names).toEqual(['左移', '加速下落', '右移', '旋转', '落到底']);
  const dock = page.locator('footer.falling-dock');
  await expect(dock.getByRole('button', { name: '重新开始' })).toHaveCount(0);
  await expect(dock.getByRole('button', { name: '换难度' })).toHaveCount(0);

  const boxes: Record<string, { x: number; y: number; width: number; height: number }> = {};
  for (const name of names) {
    boxes[name] = (await page.getByRole('button', { name, exact: true }).boundingBox())!;
  }
  const half = 390 / 2;
  for (const [name, box] of Object.entries(boxes)) {
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(68);
    if (['旋转', '落到底'].includes(name)) {
      expect(box.x).toBeGreaterThanOrEqual(half);
    }
  }
  // 宽度按使用频率分级：左右移动最常用最宽（390 约 77px），加速收窄（约 50px，仍 ≥44）
  expect(boxes['左移']!.width).toBeGreaterThanOrEqual(72);
  expect(boxes['右移']!.width).toBeGreaterThanOrEqual(72);
  expect(Math.abs(boxes['左移']!.width - boxes['右移']!.width)).toBeLessThanOrEqual(1);
  expect(boxes['加速下落']!.width).toBeGreaterThanOrEqual(44);
  expect(boxes['加速下落']!.width).toBeLessThanOrEqual(52);
  expect(boxes['左移']!.height).toBe(boxes['加速下落']!.height);
  expect(boxes['右移']!.height).toBe(boxes['加速下落']!.height);
  // 相邻键间隙防误触
  expect(boxes['加速下落']!.x - (boxes['左移']!.x + boxes['左移']!.width)).toBeGreaterThanOrEqual(4);
  expect(boxes['右移']!.x - (boxes['加速下落']!.x + boxes['加速下落']!.width)).toBeGreaterThanOrEqual(4);
  const rotate = boxes['旋转']!;
  const hard = boxes['落到底']!;
  expect(hard.x - (rotate.x + rotate.width)).toBeGreaterThanOrEqual(8);

  const board = (await page.locator('[data-falling-board]').boundingBox())!;
  // 2026-12-16 真机反馈太窄：顶栏压单行后 390 棋盘约 316px（改前 263），标准 10 列不变
  expect(board.width).toBeGreaterThanOrEqual(308);
  expect(board.height).toBeLessThanOrEqual(844 - 52 - 89);
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: testInfo.outputPath('falling-mobile-layout.png') });

  await page.setViewportSize({ width: 375, height: 667 });
  await page.waitForTimeout(200);
  const narrowBoard = (await page.locator('[data-falling-board]').boundingBox())!;
  // 矮屏受高度限制：棋盘 1:2，顶栏单行 + 状态条约 112px，下方按键区 89px；375 约 228px（改前 181）
  expect(narrowBoard.width).toBeGreaterThanOrEqual(220);
  expect(narrowBoard.height).toBeLessThanOrEqual(667 - 112 - 89);
  // 375 窄屏同样左右移动最宽（约 71px）、加速收窄但不低于 44px
  const narrowLeft = (await page.getByRole('button', { name: '左移', exact: true }).boundingBox())!;
  const narrowDown = (await page.getByRole('button', { name: '加速下落', exact: true }).boundingBox())!;
  const narrowRight = (await page.getByRole('button', { name: '右移', exact: true }).boundingBox())!;
  expect(narrowLeft.width).toBeGreaterThanOrEqual(68);
  expect(narrowRight.width).toBeGreaterThanOrEqual(68);
  expect(narrowDown.width).toBeGreaterThanOrEqual(44);
  expect(narrowDown.width).toBeLessThan(narrowLeft.width);
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: testInfo.outputPath('falling-mobile-layout-375.png') });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(200);
  await expect(page.locator('.falling-side:visible')).toHaveCount(2);
  await expect(page.locator('.falling-bar-box:visible')).toHaveCount(0);
  // 桌面精细指针以键盘为主，按钮坞隐藏（与 main 的桌面布局一致）
  await expect(page.locator('.falling-dock-btn:visible')).toHaveCount(0);
  await expect(page.locator('.falling-hint-keys')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('falling-desktop-layout.png') });
});

// 手机端按键：按住左移连发、按住加速持续软降，松开后停止。
// 硬化（#95 CI / #96 本地连续抖动，本地复现 1/15）：旧版固定按住 450/500ms 后采样，
// 慢机器上方块可能已在按住期间锁死、新块出生回顶部，minY 位移变负；且松开瞬间
// 采样会撞上 70ms FLIP 动画中间位置，精确相等断言不稳。改法：按住期间轮询真实
// 位置达到目标格数才松开（断言强度不变，放宽的只是采样窗口），松开后等动画落定
// 再确认不再连发；加速段先落底换一块出生在顶部的新块，避免旧块临近锁死干扰。
test('星块下落手机按键：按住左移连发、按住加速软降', async ({ page }) => {
  await page.goto('/#/games/falling');
  await page.getByRole('button', { name: /简单/ }).click();
  await expect(page.locator('[data-falling-board]')).toBeVisible();
  // 方块从隐藏出生区落进可见区后才有 is-active 格子
  await expect(page.locator('.falling-cell.is-active')).toHaveCount(4);

  const board = (await page.locator('[data-falling-board]').boundingBox())!;
  const cell = board.width / 10;
  const minX = async () => {
    const xs = await page
      .locator('.falling-cell.is-active')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().x));
    return Math.min(...xs);
  };
  const minY = async () => {
    const ys = await page
      .locator('.falling-cell.is-active')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().y));
    return Math.min(...ys);
  };
  const pressDown = async (name: string) => {
    const box = (await page.getByRole('button', { name, exact: true }).boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
  };
  // 活动块最小坐标达到目标才返回；坐标含 FLIP 变换，动画中途即可能达标，
  // 最终断言在松开落定后做，这里只决定何时松开。
  const waitActiveMin = (axis: 'x' | 'y', target: number, direction: 'atMost' | 'atLeast') =>
    page.waitForFunction(
      ({ axis, target, direction }) => {
        const els = [...document.querySelectorAll('.falling-cell.is-active')];
        if (els.length !== 4) return false;
        const value = Math.min(
          ...els.map((el) => (axis === 'x' ? el.getBoundingClientRect().x : el.getBoundingClientRect().y)),
        );
        return direction === 'atMost' ? value <= target : value >= target;
      },
      { axis, target, direction },
      { timeout: 4000 },
    );

  const waitActiveSettled = () =>
    page.waitForFunction(
      () => {
        const els = [...document.querySelectorAll('.falling-cell.is-active')];
        if (els.length !== 4) return false;
        return els.every((el) => el.getAnimations().every((a) => a.playState !== 'running'));
      },
      undefined,
      { timeout: 2000 },
    );

  // 按住左移：首次按下移 1 格，DAS 150ms 后每 60ms 连发；轮询到左移满 2 格才松开，
  // 证明连发至少发生一次，不依赖固定时长内定时器跑了几次。
  const x0 = await minX();
  await pressDown('左移');
  await waitActiveMin('x', x0 - 2 * cell + 1, 'atMost');
  await page.mouse.up();
  // 等 FLIP 动画真正落定后采样，并确认松开后不再继续左移（容差 1px 抗亚像素）。
  await waitActiveSettled();
  const xSettled = await minX();
  expect(Math.round((x0 - xSettled) / cell)).toBeGreaterThanOrEqual(2);
  await page.waitForTimeout(200);
  await waitActiveSettled();
  expect(Math.abs((await minX()) - xSettled)).toBeLessThanOrEqual(1);

  // 落底换新块：先等旧块进入落底/锁死序列，再等新块出生在棋盘顶部，
  // 保证加速段从顶部开始、2 格软降内不可能锁死换块。
  await pressDown('落到底');
  await page.mouse.up();
  await page.waitForFunction(
    (threshold) => {
      const els = [...document.querySelectorAll('.falling-cell.is-active')];
      if (els.length !== 4) return true;
      return Math.min(...els.map((el) => el.getBoundingClientRect().y)) > threshold;
    },
    board.y + 10 * cell,
    { timeout: 4000 },
  );
  await waitActiveMin('y', board.y + 2.5 * cell, 'atMost');

  // 按住加速：轮询到软降满 2 格才松开，慢机器只是多按一会儿。
  const y0 = await minY();
  await pressDown('加速下落');
  await waitActiveMin('y', y0 + 2 * cell - 1, 'atLeast');
  await page.mouse.up();
  await waitActiveSettled();
  const ySettled = await minY();
  expect(Math.round((ySettled - y0) / cell)).toBeGreaterThanOrEqual(2);

  // 松开后回到自然速度：简单档 1000ms/行，300ms 内下落不超过 1 格；
  // 此时方块只在顶部数行，不存在锁死换块干扰。
  const y2 = await minY();
  await page.waitForTimeout(300);
  await expect(page.locator('.falling-cell.is-active')).toHaveCount(4);
  expect(((await minY()) - y2) / cell).toBeLessThanOrEqual(1.01);
});

// 重开/换难度只在暂停菜单里；有进度时重开仍需确认。
test('星块下落暂停菜单提供重开与换难度，重开有进度先确认', async ({ page }) => {
  await page.goto('/#/games/falling');
  await page.getByRole('button', { name: /简单/ }).click();
  await expect(page.locator('[data-falling-board]')).toBeVisible();

  await page.getByRole('button', { name: '落到底' }).dispatchEvent('pointerdown');
  await expect(page.locator('.falling-cell.is-settled')).toHaveCount(4);

  await page.locator('.falling-pause-btn').click();
  const overlay = page.locator('.falling-pause-overlay');
  await expect(overlay).toBeVisible();
  await expect(overlay.getByRole('button', { name: '重新开始' })).toBeVisible();
  await expect(overlay.getByRole('button', { name: '换难度' })).toBeVisible();

  // 点菜单按钮不应顺带恢复游戏
  await overlay.getByRole('button', { name: '重新开始' }).click();
  await expect(page.getByText('重新开始这一局？')).toBeVisible();
  await expect(overlay).toBeVisible();
  await page.getByRole('alertdialog').getByRole('button', { name: '重新开始' }).click();
  await expect(page.locator('.falling-cell.is-settled')).toHaveCount(0);
  await expect(page.locator('.falling-pause-overlay')).toHaveCount(0);
});

// 手机端手势：横滑按格移动且松手补算、点按旋转、下滑超过两格直接落底。
test('星块下落手势：横滑移动、点按旋转、下滑落底', async ({ page }) => {
  await page.goto('/#/games');
  await page.evaluate(() => {
    localStorage.setItem(
      'starsprout.arcade.progress.v1',
      JSON.stringify({
        version: 1,
        games: {
          falling: {
            elapsedSeconds: 3,
            moves: 1,
            data: {
              state: {
                difficulty: 'easy',
                board: Array.from({ length: 220 }, () => 0),
                active: { type: 'T', x: 3, y: 4, rotation: 0 },
                hold: null,
                holdUsed: false,
                queue: ['T', 'I', 'O', 'S', 'Z', 'J', 'L'],
                score: 0,
                lines: 0,
                level: 1,
                combo: -1,
                backToBack: false,
                moves: 1,
                over: false,
                rngSeed: 12345,
              },
              resultEmitted: false,
            },
          },
        },
      }),
    );
  });
  await page.goto('/#/games/falling');
  await page.locator('.falling-pause-overlay').click();
  await expect(page.locator('.falling-cell.is-active')).toHaveCount(4);

  const board = (await page.locator('[data-falling-board]').boundingBox())!;
  const cell = board.width / 10;
  const boardX = board.x;
  const boardY = board.y;
  const cx = board.x + board.width / 2;
  const cy = board.y + board.height * 0.35;
  const shape = async () =>
    page.locator('.falling-cell.is-active').evaluateAll(
      (els, origin) =>
        els
          .map((el) => {
            const r = el.getBoundingClientRect();
            return `${Math.round((r.x - origin.x) / origin.cell)},${Math.round((r.y - origin.y) / origin.cell)}`;
          })
          .sort()
          .join('|'),
      { x: boardX, y: boardY, cell },
    );
  const activeX = async () => {
    const xs = await page
      .locator('.falling-cell.is-active')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().x));
    return Math.min(...xs);
  };

  // 右滑 1.4 格：移动 2 格
  const x0 = await activeX();
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + cell * 1.4, cy, { steps: 3 });
  await page.mouse.up();
  await page.waitForTimeout(100);
  expect(Math.round(((await activeX()) - x0) / cell)).toBe(2);

  // 点按：T 块旋转后形状改变
  const before = await shape();
  await page.mouse.click(cx, cy);
  await page.waitForTimeout(100);
  expect(await shape()).not.toBe(before);

  // 缓慢下滑 3 格再松手：直接落到底，4 格落定
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx, cy + cell * 3, { steps: 12 });
  await page.waitForTimeout(400);
  await page.mouse.up();
  await expect(page.locator('.falling-cell.is-settled')).toHaveCount(4, { timeout: 3000 });
});

// 影子默认关（用户要求有影子太简单），设置里打开后出现且刷新保留。
test('星块下落影子默认关，设置打开后显示且刷新保留', async ({ page }, testInfo) => {
  await page.goto('/#/games/falling');
  await page.getByRole('button', { name: /简单/ }).click();
  await expect(page.locator('[data-falling-board]')).toBeVisible();
  await expect(page.locator('.falling-cell.is-active')).toHaveCount(4);
  await expect(page.locator('.falling-cell.is-ghost')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('falling-no-ghost.png') });

  await page.getByRole('button', { name: '更多操作' }).click();
  await page.getByRole('menuitem', { name: '系统设置' }).click();
  const dialog = page.getByRole('dialog', { name: '系统设置' });
  await expect(dialog).toBeVisible();
  const toggle = dialog.locator('[data-falling-ghost-setting]');
  await toggle.scrollIntoViewIfNeeded();
  await expect(toggle).toHaveText('已关闭');
  await page.screenshot({ path: testInfo.outputPath('falling-ghost-setting.png') });
  await toggle.click();
  await expect(toggle).toHaveText('已开启');
  await dialog.getByRole('button', { name: '关闭', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('.falling-cell.is-ghost')).toHaveCount(4);
  await page.screenshot({ path: testInfo.outputPath('falling-with-ghost.png') });

  await page.reload();
  await expect(page.locator('.falling-pause-overlay')).toBeVisible();
  await expect(page.locator('.falling-cell.is-ghost')).toHaveCount(4);
  await expectNoHorizontalOverflow(page);
});

// 硬降只留落点上方短拖影：整条路径点亮会拖出近一屏长尾巴（用户反馈）。
test('星块下落硬降拖影短促收敛不拖长尾', async ({ page }) => {
  await page.goto('/#/games');
  await page.evaluate(() => {
    localStorage.setItem(
      'starsprout.arcade.progress.v1',
      JSON.stringify({
        version: 1,
        games: {
          falling: {
            elapsedSeconds: 0,
            moves: 0,
            data: {
              state: {
                difficulty: 'easy',
                board: Array.from({ length: 220 }, () => 0),
                active: { type: 'T', x: 3, y: 2, rotation: 0 },
                hold: null,
                holdUsed: false,
                queue: ['I', 'O', 'S', 'Z', 'J', 'L', 'T'],
                score: 0,
                lines: 0,
                level: 1,
                combo: -1,
                backToBack: false,
                moves: 0,
                over: false,
                rngSeed: 12345,
              },
              resultEmitted: false,
            },
          },
        },
      }),
    );
  });
  await page.goto('/#/games/falling');
  await page.locator('.falling-pause-overlay').click();
  await expect(page.locator('.falling-cell.is-active')).toHaveCount(4);

  // 拖影只有 90ms，轮询会错过；点击前注入帧采样器记录峰值。
  await page.evaluate(() => {
    const w = window as unknown as { __trailMax: { count: number; rowSpan: number; transitionDuration: string } };
    w.__trailMax = { count: 0, rowSpan: 0, transitionDuration: '' };
    const startedAt = performance.now();
    const sample = () => {
      const cells = [...document.querySelectorAll('.falling-cell')];
      const indices = cells
        .map((cell, index) => (cell.classList.contains('is-trail') ? index : -1))
        .filter((index) => index >= 0);
      if (indices.length > w.__trailMax.count) {
        const rows = indices.map((index) => Math.floor(index / 10));
        w.__trailMax = {
          count: indices.length,
          rowSpan: Math.max(...rows) - Math.min(...rows) + 1,
          transitionDuration: getComputedStyle(cells[indices[0]!]!).transitionDuration,
        };
      }
      if (performance.now() - startedAt < 800) requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  await page.getByRole('button', { name: '落到底' }).dispatchEvent('pointerdown');
  await expect(page.locator('.falling-cell.is-settled')).toHaveCount(4);
  await page.waitForTimeout(250);
  const trail = await page.evaluate(
    () =>
      (window as unknown as { __trailMax: { count: number; rowSpan: number; transitionDuration: string } }).__trailMax,
  );
  expect(trail.count).toBeGreaterThan(0);
  // 改前整条路径 54 格 / 19 行；改后只剩落点上方数格。
  expect(trail.count).toBeLessThanOrEqual(12);
  expect(trail.rowSpan).toBeLessThanOrEqual(4);
  expect(trail.transitionDuration).toBe('0s');
  await expect(page.locator('.falling-cell.is-trail')).toHaveCount(0, { timeout: 1000 });
  await expect(page.locator('.falling-cell.is-settled')).toHaveCount(4);
  await expectNoHorizontalOverflow(page);
});
