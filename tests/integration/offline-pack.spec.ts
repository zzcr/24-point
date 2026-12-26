import { expect, test } from '@playwright/test';

/**
 * 离线包全流程（离线三批 B/C）：在线打开首页空闲自动下载全站离线包，
 * 断网后学科答题/历史地图/生活小剧场/游戏馆/动画馆/个人中心全部可用。
 */
test('离线包下完后断网全流程可用', async ({ page, context }, testInfo) => {
  test.setTimeout(240_000);
  await page.goto('/#/');
  await expect(page.getByRole('button', { name: '速算 24 点' })).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect(page.getByRole('button', { name: '速算 24 点' })).toBeVisible();

  // 等空闲自动下载把清单文件下全（T0+T1+T2）。
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          const manifest = await (await fetch('precache-manifest.json')).json();
          const urls = [...manifest.tiers.t0, ...manifest.tiers.t1, ...manifest.tiers.t2];
          let done = 0;
          for (const url of urls) {
            if (await caches.match(url, { ignoreVary: true })) done += 1;
          }
          return done === urls.length;
        }),
      { timeout: 120_000, intervals: [2000] },
    )
    .toBe(true);
  const state = await page.evaluate(async () => {
    const manifest = await (await fetch('precache-manifest.json')).json();
    const urls = [...manifest.tiers.t0, ...manifest.tiers.t1, ...manifest.tiers.t2];
    let done = 0;
    for (const url of urls) {
      if (await caches.match(url, { ignoreVary: true })) done += 1;
    }
    return { done, total: urls.length };
  });
  expect(state.done).toBe(state.total);

  await context.setOffline(true);
  try {
    await page.reload();
    await expect(page.getByRole('button', { name: '速算 24 点' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('offline-pill')).toBeVisible();
    await expect(page.getByTestId('offline-pill')).toHaveText('离线模式');

    // 化学答题
    await page.evaluate((h) => { location.hash = h; }, '#/subjects/chemistry');
    // 用开始按钮断言到达：getByText(/化学/).first() 会命中菜单里隐藏的学科名，CI 曾误报 hidden。
    await expect(page.getByRole('button', { name: /开始本轮练习|继续本轮/ }).first()).toBeVisible({ timeout: 15_000 });
    const start = page.getByRole('button', { name: /开始本轮练习|继续本轮/ }).first();
    if (await start.isVisible().catch(() => false)) await start.click();
    await page.waitForTimeout(800);
    await page.screenshot({ path: testInfo.outputPath('offline-chemistry.png') });

    // 历史地图
    await page.evaluate((h) => { location.hash = h; }, '#/subjects/history/map');
    await expect(page.getByText(/朝代|疆域/).first()).toBeVisible({ timeout: 15_000 });

    // 生活小剧场
    await page.evaluate((h) => { location.hash = h; }, '#/subjects/chinese/life');
    await expect(page.getByText(/生活小剧场|情景/).first()).toBeVisible({ timeout: 15_000 });

    // 游戏馆开一局
    await page.evaluate((h) => { location.hash = h; }, '#/games');
    await expect(page.getByText(/益智游戏馆|游戏馆/).first()).toBeVisible({ timeout: 15_000 });

    // 思维动画馆
    await page.evaluate((h) => { location.hash = h; }, '#/puzzles');
    await expect(page.getByText(/思维动画馆/).first()).toBeVisible({ timeout: 15_000 });

    // 个人中心
    await page.evaluate((h) => { location.hash = h; }, '#/me');
    await expect(page.getByText(/个人中心|学习总览/).first()).toBeVisible({ timeout: 15_000 });
    await page.screenshot({ path: testInfo.outputPath('offline-me.png') });
  } finally {
    await context.setOffline(false);
  }
});
