import { expect, test } from '@playwright/test';

/**
 * 弱网路由卡住回归（2026-12-20 真机反馈）：切换路由时地球形骨架出现后
 * 因 chunk 挂起无限覆盖、重试条永不出现。修复后超时应停在原页出重试条，
 * 网络恢复后点重试真能进入；已缓存路由弱网仍可进。
 */
// 禁用 SW 预缓存，否则 chunk 由 SW 直接供给、请求拦截模拟不到弱网挂起。
test.use({ serviceWorkers: 'block' });

test('当弱网切换路由挂起时应该超时出重试条且恢复后重试能进入', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    if (!localStorage.getItem('starsprout.account.guest.v1')) {
      localStorage.setItem(
        'starsprout.account.guest.v1',
        JSON.stringify({
          profile: { id: 'guest-local', nickname: '小星芽', grade: 3, createdAt: '', updatedAt: '' },
          signedIn: true,
        }),
      );
    }
  });

  // 模拟弱网挂起：地球课堂 chunk 请求既不成功也不失败地悬置。
  let hangScience = true;
  await page.route(/ScienceView[^/]*\.js/, async (route) => {
    if (hangScience) {
      await new Promise((resolve) => setTimeout(resolve, 60_000));
    }
    await route.continue().catch(() => undefined);
  });

  await page.goto('/#/subjects/geography');
  await expect(page.locator('.subject-module-card', { hasText: '地球课堂' })).toBeVisible();

  // 点进地球课堂：骨架出现（即时反馈不回退）。
  await page.locator('.subject-module-card', { hasText: '地球课堂' }).click();
  await expect(page.locator('.science-module-skeleton')).toBeVisible({ timeout: 5000 });
  await page.screenshot({ path: testInfo.outputPath('weak-network-skeleton-390.png') });

  // 超时兜底：骨架消失、停在地理学科页、重试条出现（不再卡住）。
  const retryBar = page.locator('.route-load-error');
  await expect(retryBar).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.science-module-skeleton')).toHaveCount(0);
  await expect(page).toHaveURL(/#\/subjects\/geography$/);
  const retryBox = await page.locator('.route-load-retry').boundingBox();
  expect(retryBox!.height).toBeGreaterThanOrEqual(44);
  await page.screenshot({ path: testInfo.outputPath('weak-network-retry-bar-390.png') });

  // 网络恢复后点重试：真进入地球课堂。
  hangScience = false;
  await page.unroute(/ScienceView[^/]*\.js/);
  await page.locator('.route-load-retry').click();
  await expect(page).toHaveURL(/#\/science/, { timeout: 20_000 });
  await expect(page.locator('.science-module-skeleton')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('weak-network-recovered-390.png') });

  // 已缓存路由弱网可进：回地理学科页再进地球课堂应直接到达、无重试条。
  await page.goto('/#/subjects/geography');
  await expect(page.locator('.subject-module-card', { hasText: '地球课堂' })).toBeVisible();
  await page.locator('.subject-module-card', { hasText: '地球课堂' }).click();
  await expect(page).toHaveURL(/#\/science/, { timeout: 10_000 });
  await expect(page.locator('.route-load-error')).toHaveCount(0);
});
