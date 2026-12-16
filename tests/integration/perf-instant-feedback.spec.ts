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
