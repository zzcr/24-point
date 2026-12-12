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
