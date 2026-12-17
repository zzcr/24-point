import { expect, test } from '@playwright/test';

/** 点击即时反馈：入口 pointerdown 立刻进入 loading 态，导航正常到达。 */
test('portal tile shows entering state on pointerdown and navigates', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/');
  const tile = page.locator('.portal-tile').nth(1);
  await expect(tile).toBeVisible();
  await tile.dispatchEvent('pointerdown');
  await expect(tile).toHaveClass(/is-entering/);
  await expect(tile).toHaveAttribute('aria-busy', 'true');
  await page.screenshot({ path: testInfo.outputPath('portal-entering-390.png') });
  await tile.click();
  await expect(page).toHaveURL(/#\/puzzles/);
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    scrollX: window.scrollX,
  }));
  expect(overflow.scrollWidth).toBe(overflow.innerWidth);
  expect(overflow.scrollX).toBe(0);
});

test('home idle prefetches portal modules', async ({ page }) => {
  const fetched: string[] = [];
  page.on('response', (r) => { if (r.url().endsWith('.js')) fetched.push(r.url()); });
  await page.goto('/#/');
  await expect(page.locator('.portal-tile').first()).toBeVisible();
  await expect
    .poll(() => fetched.some((u) => /PuzzleLabView|Math24LobbyView|GameLobbyView/.test(u)), { timeout: 15000 })
    .toBe(true);
});

test('saveData disables idle prefetch', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', {
      value: { saveData: true, effectiveType: '4g' },
      configurable: true,
    });
  });
  const fetched: string[] = [];
  page.on('response', (r) => { if (r.url().endsWith('.js')) fetched.push(r.url()); });
  await page.goto('/#/');
  await expect(page.locator('.portal-tile').first()).toBeVisible();
  await page.waitForTimeout(3500);
  expect(fetched.some((u) => /PuzzleLabView|GameLobbyView|ScienceView/.test(u))).toBe(false);
});

/** 回归：pointerdown 的即时反馈标记不能吞掉随后的 click 导航（#107 防重复点误伤）。 */
test('game lobby continue button with saved progress enters the game', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/games');
  await page.evaluate(() => {
    localStorage.setItem(
      'starsprout.arcade.progress.v1',
      JSON.stringify({
        version: 1,
        games: {
          slide: {
            elapsedSeconds: 5,
            moves: 3,
            data: {
              state: {
                difficulty: 'medium',
                size: 4,
                tiles: [1, 2, 3, 4, 0, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
                moves: 3,
                won: false,
              },
              history: [],
            },
          },
        },
      }),
    );
  });
  await page.reload();
  const continueBtn = page.getByRole('button', { name: /继续游戏/ }).first();
  await expect(continueBtn).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('game-lobby-continue-390.png') });
  await continueBtn.click();
  await expect(page).toHaveURL(/#\/games\/slide/);
  await expect(page.locator('.slide-tile')).toHaveCount(16);
});

test('game lobby start button enters a game without saved progress', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/games');
  const startBtn = page.getByRole('button', { name: /开始游戏/ }).first();
  await expect(startBtn).toBeVisible();
  await startBtn.click();
  await expect(page).toHaveURL(/#\/games\/.+/);
  await expect(page.locator('.game-lobby')).toHaveCount(0);
});

test('puzzle list item click enters the problem', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/puzzles');
  await page.locator('.grade-planet-card').first().click();
  await expect(page.locator('.grade-modal-list')).toBeVisible();
  await page.locator('.grade-modal-item-main').first().click();
  await expect(page).toHaveURL(/#\/puzzles\/.+/);
  await expect(page.getByRole('button', { name: /一步步看/ })).toBeVisible();
});
