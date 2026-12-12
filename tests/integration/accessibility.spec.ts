import { expect, test, type Browser, type Page } from '@playwright/test';

// 首次玩法引导默认已看，避免遮挡棋盘操作（引导本身有专属用例覆盖）。
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem(
      'starsprout.arcade.guideSeen.v1',
      JSON.stringify(['2048', 'sudoku', 'klotski', 'memory', 'slide', 'watersort', 'block', 'rainbow', 'triple', 'nonogram']),
    );
  });
});


/**
 * 无障碍补齐（第二批第 14 项）：
 * ① 首次进入读取 prefers-reduced-motion 作减动效初始值；
 * ② 弹窗统一焦点 trap + Esc 关闭 + 关闭后返回焦点；
 * ③ 24 点反馈文本 aria-live="polite"；
 * ④ 记忆翻牌 / 水排序方向键 + Enter 确认。
 */

async function activeElementInfo(page: Page): Promise<{ inDialog: boolean; label: string }> {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    return {
      inDialog: el?.closest('[role="dialog"]') !== null,
      label: el?.getAttribute('aria-label') ?? el?.textContent?.trim().slice(0, 20) ?? '',
    };
  });
}

async function pressTabAndStayInDialog(page: Page, dialogSelector: string, times: number): Promise<void> {
  for (let i = 0; i < times; i++) {
    await page.keyboard.press('Tab');
    await expect
      .poll(() => page.evaluate(() => (document.activeElement as HTMLElement | null)?.closest('[role="dialog"]') !== null))
      .toBe(true);
  }
  await expect(page.locator(dialogSelector)).toBeVisible();
}

test('reduced motion follows the system on first visit', async ({ browser }: { browser: Browser }) => {
  const reduceCtx = await browser.newContext({ reducedMotion: 'reduce' });
  const reducePage = await reduceCtx.newPage();
  await reducePage.goto('/#/');
  await expect(reducePage.locator('.portal-today-hero')).toBeVisible();
  await expect(reducePage.locator('body.reduced-motion')).toHaveCount(1);
  await reduceCtx.close();

  const normalCtx = await browser.newContext();
  const normalPage = await normalCtx.newPage();
  await normalPage.goto('/#/');
  await expect(normalPage.locator('.portal-today-hero')).toBeVisible();
  await expect(normalPage.locator('body.reduced-motion')).toHaveCount(0);
  await normalCtx.close();
});

test('settings modal traps focus, closes on Esc and returns focus', async ({ page }, testInfo) => {
  await page.goto('/#/');
  await expect(page.locator('.portal-today-hero')).toBeVisible();

  const settingsBtn = page.getByRole('button', { name: '系统设置' }).first();
  await settingsBtn.click();
  const dialog = page.getByRole('dialog', { name: '系统设置' });
  await expect(dialog).toBeVisible();

  // 打开即把焦点移进弹窗。
  expect((await activeElementInfo(page)).inDialog).toBe(true);
  // 连按 Tab 也不掉出弹窗。
  await pressTabAndStayInDialog(page, '[role="dialog"]', 20);
  // Shift+Tab 同样不出弹窗。
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press('Shift+Tab');
    await expect
      .poll(() => page.evaluate(() => (document.activeElement as HTMLElement | null)?.closest('[role="dialog"]') !== null))
      .toBe(true);
  }
  await page.screenshot({ path: testInfo.outputPath('settings-modal-trap.png') });

  // Esc 关闭，焦点回到打开它的设置按钮。
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  const after = await activeElementInfo(page);
  expect(after.label).toContain('系统设置');
});

test('math24 launch modal traps focus, closes on Esc and returns focus', async ({ page }) => {
  await page.goto('/#/math24');
  const planet = page.locator('.planet-card').first();
  await planet.click();
  await expect(page.locator('.launch-modal-sheet')).toBeVisible();

  expect((await activeElementInfo(page)).inDialog).toBe(true);
  await pressTabAndStayInDialog(page, '.launch-modal-sheet', 15);

  await page.keyboard.press('Escape');
  await expect(page.locator('.launch-modal-sheet')).toHaveCount(0);
  await expect
    .poll(() => page.evaluate(() => (document.activeElement as HTMLElement | null)?.classList.contains('planet-card')))
    .toBe(true);
});

test('pause overlay traps focus and Esc resumes and returns focus', async ({ page }) => {
  await page.goto('/#/');
  await page.getByRole('button', { name: /每日一题/ }).click();
  await expect(page).toHaveURL(/#\/math24\/play$/);

  const pauseBtn = page.getByRole('button', { name: '暂停计时' });
  await expect(pauseBtn).toBeVisible();
  await pauseBtn.click();
  const overlay = page.locator('.pause-overlay');
  await expect(overlay).toBeVisible();

  expect((await activeElementInfo(page)).inDialog).toBe(true);
  await pressTabAndStayInDialog(page, '.pause-overlay', 10);

  // Esc 恢复（300ms 淡出），焦点回到暂停按钮。
  await page.keyboard.press('Escape');
  await expect(overlay).toHaveCount(0);
  await expect
    .poll(() => page.evaluate(() => (document.activeElement as HTMLElement | null)?.getAttribute('aria-label')))
    .toBe('暂停计时');
});

test('24-point feedback text is announced via aria-live', async ({ page }) => {
  await page.goto('/#/');
  await page.getByRole('button', { name: /每日一题/ }).click();
  await expect(page).toHaveURL(/#\/math24\/play$/);
  await expect(page.locator('.focus-math-feedback-text')).toHaveAttribute('aria-live', 'polite');
});

async function startBoardGame(page: Page, gameId: 'memory' | 'watersort'): Promise<void> {
  await page.goto(`/#/games/${gameId}`);
  await page.getByRole('button', { name: /简单/ }).first().click();
}

test('memory board supports arrow keys and Enter to flip', async ({ page }, testInfo) => {
  await startBoardGame(page, 'memory');
  const cards = page.locator('.memory-card');
  await expect(cards).toHaveCount(12);
  // 发牌动画 520ms 后牌才可点。
  await expect(cards.first()).toBeEnabled();

  await cards.nth(0).focus();
  await page.keyboard.press('ArrowRight');
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.getAttribute('aria-label')))
    .not.toBeNull();
  const secondLabel = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
  expect(secondLabel).toBe('未翻开的牌');
  // ArrowDown 按列数（简单 4 列）跳一行：焦点应落到第 6 张牌。
  await page.keyboard.press('ArrowDown');
  const focusedIndex = await page.evaluate(() =>
    [...document.querySelectorAll('.memory-card')].indexOf(document.activeElement as Element),
  );
  expect(focusedIndex).toBe(5);

  // Enter 翻牌：读屏标签从“未翻开的牌”变成图案名。
  await page.keyboard.press('Enter');
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.getAttribute('aria-label')))
    .toMatch(/^图案 /);
  await page.screenshot({ path: testInfo.outputPath('memory-keyboard-flip.png') });
});

test('water sort board supports arrow keys and Enter to select', async ({ page }) => {
  await startBoardGame(page, 'watersort');
  const tubes = page.locator('.watersort-tube');
  await expect(tubes.first()).toBeVisible();
  await expect(tubes.first()).toBeEnabled();

  await tubes.nth(0).focus();
  await page.keyboard.press('ArrowRight');
  const focusedIndex = await page.evaluate(() =>
    [...document.querySelectorAll('.watersort-tube')].indexOf(document.activeElement as Element),
  );
  expect(focusedIndex).toBe(1);

  // Enter 选瓶：从当前瓶开始依次试到选中有颜色的瓶为止（空瓶点选会被忽略，不算选中）。
  const tubeCount = await tubes.count();
  let selectedIndex = -1;
  for (let i = 1; i < tubeCount; i++) {
    await page.keyboard.press('Enter');
    if ((await tubes.nth(i).getAttribute('aria-pressed')) === 'true') {
      selectedIndex = i;
      break;
    }
    await page.keyboard.press('ArrowRight');
  }
  expect(selectedIndex).toBeGreaterThanOrEqual(1);
});
