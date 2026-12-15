import { expect, test, type Page } from '@playwright/test';

// 星芽消消乐：开局、提示交换消除、刷新恢复、达标结算可关闭。
test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    window.localStorage.setItem(
      'starsprout.arcade.guideSeen.v1',
      JSON.stringify(['2048', 'sudoku', 'klotski', 'memory', 'slide', 'watersort', 'block', 'rainbow', 'triple', 'nonogram', 'falling', 'match3']),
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

async function seedMatch3(page: Page, targetNeed: number): Promise<void> {
  await page.goto('/#/games');
  await page.evaluate((need) => {
    const size = 7;
    const cells = Array.from({ length: size * size }, (_, index) => ({
      id: index + 1,
      kind: (Math.floor(index / size) + (index % size) * 2) % 5,
      special: 'none',
    }));
    // 埋一步可消：第一行 0 0 1，(1,2) 放 0，上滑交换成三连。
    cells[0] = { id: 1, kind: 0, special: 'none' };
    cells[1] = { id: 2, kind: 0, special: 'none' };
    cells[2] = { id: 3, kind: 1, special: 'none' };
    cells[9] = { id: 10, kind: 0, special: 'none' };
    localStorage.setItem(
      'starsprout.arcade.progress.v1',
      JSON.stringify({
        version: 1,
        games: {
          match3: {
            elapsedSeconds: 30,
            moves: 3,
            data: {
              state: {
                difficulty: 'easy',
                size,
                kindCount: 5,
                cells,
                clouds: Array(size * size).fill(0),
                target: { type: 'score', kind: -1, need, got: 0 },
                movesLeft: 20,
                moves: 3,
                score: 0,
                won: false,
                over: false,
                nextId: 100,
                rngSeed: 987654,
              },
              resultEmitted: false,
            },
          },
        },
      }),
    );
  }, targetNeed);
}

test('星芽消消乐开局、交换消除扣步、刷新恢复', async ({ page }, testInfo) => {
  await page.goto('/#/games/match3');
  await page.getByRole('button', { name: /简单/ }).click();
  await expect(page.locator('[data-match3-board]')).toBeVisible();
  await expect(page.locator('.match3-cell')).toHaveCount(49);
  await expect(page.getByText('还剩 26 步', { exact: true })).toBeVisible();
  const cellBox = await page.locator('.match3-cell').first().boundingBox();
  expect(cellBox).not.toBeNull();
  expect(cellBox!.width).toBeGreaterThanOrEqual(40);
  // 玻璃星球占格比与托盘阴影（PR A 量化验收）。
  const glass = await page.evaluate(() => {
    const cell = document.querySelector('.match3-cell')!.getBoundingClientRect();
    const orb = document.querySelector('.match3-orb')!.getBoundingClientRect();
    const board = document.querySelector('[data-match3-board]')!;
    return { ratio: orb.width / cell.width, shadow: getComputedStyle(board).boxShadow };
  });
  expect(glass.ratio).toBeGreaterThanOrEqual(0.88);
  expect(glass.shadow).not.toBe('none');
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: testInfo.outputPath('match3-playing.png') });

  // 提示后点选两格交换，步数减少、分数增加
  await page.getByRole('button', { name: '提示' }).click();
  const hinted = page.locator('.match3-cell.is-hint');
  await expect(hinted).toHaveCount(2);
  await hinted.nth(0).click();
  await hinted.nth(1).click();
  await expect(page.getByText('还剩 25 步', { exact: true })).toBeVisible({ timeout: 8000 });

  const saved = await page.evaluate(() => localStorage.getItem('starsprout.arcade.progress.v1'));
  expect(saved).toContain('match3');

  await page.reload();
  await expect(page.locator('[data-match3-board]')).toBeVisible();
  await expect(page.getByText('还剩 25 步', { exact: true })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('星芽消消乐达标结算可关闭看棋盘，结算清槽', async ({ page }, testInfo) => {
  await seedMatch3(page, 1);
  await page.goto('/#/games/match3');
  await expect(page.locator('.match3-cell')).toHaveCount(49);
  // 点选 (0,2) 与 (1,2) 交换成三连达标
  await page.locator('.match3-cell[data-index="2"]').click();
  await page.locator('.match3-cell[data-index="9"]').click();
  await expect(page.getByText('目标完成啦！')).toBeVisible({ timeout: 12000 });
  await page.screenshot({ path: testInfo.outputPath('match3-settlement.png') });

  const closeBtn = page.getByRole('button', { name: '关闭结算弹窗，查看棋盘' });
  const box = await closeBtn.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.width).toBeGreaterThanOrEqual(44);
  await closeBtn.click();
  await expect(page.locator('.game-overlay-card')).toHaveCount(0);
  await expect(page.locator('[data-match3-board]')).toBeVisible();
  await expect(page.getByRole('button', { name: /查看结算/ })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  const saved = await page.evaluate(() => localStorage.getItem('starsprout.arcade.progress.v1'));
  expect(saved ?? '').not.toContain('match3');
});

test('星芽消消乐拖动成交门槛：轻蹭不成交，拖过三分之一格成交', async ({ page }) => {
  await seedMatch3(page, 99999);
  await page.goto('/#/games/match3');
  await expect(page.locator('.match3-cell')).toHaveCount(49);
  const cell = page.locator('.match3-cell[data-index="2"]');
  const box = await cell.boundingBox();
  expect(box).not.toBeNull();
  const cx = box!.x + box!.width / 2;
  const cy = box!.y + box!.height / 2;
  // 慢速轻蹭 10px（< 32% 格）：弹性回位，不扣步。
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx, cy + 10, { steps: 10 });
  await page.waitForTimeout(250);
  await page.mouse.up();
  await page.waitForTimeout(350);
  await expect(page.getByText('还剩 20 步', { exact: true })).toBeVisible();
  // 拖过门槛成交消除，扣一步。
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx, cy + box!.height * 0.7, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByText('还剩 19 步', { exact: true })).toBeVisible({ timeout: 8000 });
  await expectNoHorizontalOverflow(page);
});

test('星芽消消乐消除粒子分层，单波节点不超上限', async ({ page }) => {
  await seedMatch3(page, 99999);
  await page.goto('/#/games/match3');
  await expect(page.locator('.match3-cell')).toHaveCount(49);
  const sampling = page.evaluate(async () => {
    let max = 0;
    const timer = window.setInterval(() => {
      max = Math.max(max, document.querySelectorAll('.match3-particle, .match3-shock').length);
    }, 30);
    await new Promise((resolve) => window.setTimeout(resolve, 2200));
    window.clearInterval(timer);
    return max;
  });
  await page.locator('.match3-cell[data-index="2"]').click();
  await page.locator('.match3-cell[data-index="9"]').click();
  const maxParticles = await sampling;
  expect(maxParticles).toBeGreaterThan(0);
  expect(maxParticles).toBeLessThanOrEqual(64);
  await expect(page.getByText('还剩 19 步', { exact: true })).toBeVisible();
});
