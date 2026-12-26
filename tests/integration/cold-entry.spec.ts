import { expect, test, type BrowserContext, type Page } from '@playwright/test';

/**
 * 冷直达回归矩阵（任意页面首次直达优化 C）：
 * 9 路由全新上下文冷直达——骨架标签对位、入口 chunk 与主包并行预加载、内容到达；
 * 首访深链登录回跳不丢目标；直达停留后断网同域可用。
 * 弱网挂起重试由 weak-network-route.spec.ts 覆盖，本矩阵不重复。
 */

const GUEST = () => {
  localStorage.setItem(
    'starsprout.account.guest.v1',
    JSON.stringify({
      profile: { id: 'guest-local', nickname: '小星芽', grade: 3, createdAt: '', updatedAt: '' },
      signedIn: true,
    }),
  );
};

interface ColdRoute {
  name: string;
  hash: string;
  skeletonLabel: string;
  chunk: RegExp;
  content: RegExp;
}

const COLD_ROUTES: ColdRoute[] = [
  { name: 'home', hash: '#/', skeletonLabel: '', chunk: /PortalHomeView-[^/]+\.js/, content: /今日|星芽探知馆/ },
  { name: 'chemistry', hash: '#/subjects/chemistry', skeletonLabel: '化学学科', chunk: /SubjectHubView-[^/]+\.js/, content: /开始本轮练习|继续本轮/ },
  { name: 'history-map', hash: '#/subjects/history/map', skeletonLabel: '历史地图', chunk: /HistoryMapView-[^/]+\.js/, content: /朝代|疆域/ },
  { name: 'life', hash: '#/subjects/chinese/life', skeletonLabel: '生活小剧场', chunk: /LifeTheatreView-[^/]+\.js/, content: /情景|生活小剧场/ },
  { name: 'games', hash: '#/games', skeletonLabel: '益智游戏馆', chunk: /GameLobbyView-[^/]+\.js/, content: /选一款游戏/ },
  { name: 'arcade', hash: '#/games/2048', skeletonLabel: '益智游戏馆', chunk: /GamePlayView-[^/]+\.js/, content: /2048/ },
  { name: 'puzzles', hash: '#/puzzles', skeletonLabel: '思维动画馆', chunk: /PuzzleLabView-[^/]+\.js/, content: /思维动画馆/ },
  { name: 'me', hash: '#/me', skeletonLabel: '个人中心', chunk: /MeView-[^/]+\.js/, content: /个人中心|学习总览/ },
  { name: 'login', hash: '#/login', skeletonLabel: '', chunk: /LoginGateView-[^/]+\.js/, content: /游客进入/ },
];

async function coldPage(context: BrowserContext, route: ColdRoute): Promise<Page> {
  const page = await context.newPage();
  await page.setViewportSize({ width: 390, height: 844 });
  if (route.name !== 'login') await page.addInitScript(GUEST);
  // 延后主包执行，骨架阶段可断言标签对位（不靠时序猜）。
  await page.route(/\/assets\/index-[^/]+\.js$/, async (r) => {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    await r.continue().catch(() => undefined);
  });
  return page;
}

test('9 路由冷直达：骨架对位、入口 chunk 并行预加载、内容到达', async ({ browser }, testInfo) => {
  test.setTimeout(240_000);
  for (const route of COLD_ROUTES) {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    const page = await coldPage(context, route);
    await page.goto(`/${route.hash}`, { waitUntil: 'commit' });
    // 骨架即时出现且标签与目标一致（首页/登录保持品牌骨架）。
    await expect(page.locator('.boot-shell')).toBeVisible({ timeout: 10_000 });
    if (route.skeletonLabel) {
      await expect(page.locator('.boot-module-title')).toHaveText(route.skeletonLabel);
      await expect(page.locator('.boot-loading-text')).toContainText(`正在进入${route.skeletonLabel}`);
    }
    // 入口 chunk 已被内联脚本 modulepreload（与主包并行，不等守卫）。
    const preloads = await page.evaluate(() =>
      [...document.querySelectorAll('link[rel="modulepreload"]')].map((l) => l.getAttribute('href') ?? ''),
    );
    expect(preloads.some((href) => route.chunk.test(href)), `${route.name} preloads: ${preloads.join(',')}`).toBe(true);
    const entry = await page.evaluate(
      () => (window as unknown as { __starsproutEntry?: { name: string } }).__starsproutEntry?.name,
    );
    expect(entry).toBe(route.name === 'chemistry' ? 'subject' : route.name === 'life' ? 'life-theatre' : route.name === 'arcade' ? 'arcade-play' : route.name);
    if (['chemistry', 'history-map', 'arcade'].includes(route.name)) {
      await page.screenshot({ path: testInfo.outputPath(`cold-skeleton-${route.name}-390.png`) });
    }
    await page.unroute(/\/assets\/index-[^/]+\.js$/);
    await expect(page.getByText(route.content).first()).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('.boot-shell')).toHaveCount(0);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await context.close();
  }
});

test('首访深链登录回跳不丢目标页', async ({ browser }) => {
  test.setTimeout(120_000);
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/subjects/history/map');
  await expect(page).toHaveURL(/#\/login\?redirect=/, { timeout: 20_000 });
  await page.getByRole('radio', { name: '3 年级' }).click();
  await page.getByRole('button', { name: '游客进入' }).click();
  await expect(page).toHaveURL(/#\/subjects\/history\/map/, { timeout: 20_000 });
  await expect(page.getByText(/朝代|疆域/).first()).toBeVisible({ timeout: 20_000 });
  await context.close();
});

test('直达学科停留后断网同域可用（不回首页）', async ({ browser }, testInfo) => {
  test.setTimeout(180_000);
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(GUEST);
  await page.goto('/#/subjects/chemistry');
  await expect(page.getByText(/开始本轮练习|继续本轮/).first()).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => navigator.serviceWorker.ready);
  // 等离线包下全（入口同域优先，本地应远快于 20s 验收线）。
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
      { timeout: 60_000, intervals: [1000] },
    )
    .toBe(true);
  await context.setOffline(true);
  try {
    for (const [hash, needle] of [
      ['#/subjects/history/map', /朝代|疆域/],
      ['#/subjects/chinese/life', /情景|生活小剧场/],
      ['#/games', /选一款游戏/],
    ] as const) {
      await page.evaluate((h) => { location.hash = h; }, hash);
      await expect(page.getByText(needle).first()).toBeVisible({ timeout: 20_000 });
    }
    await page.screenshot({ path: testInfo.outputPath('cold-direct-offline-games-390.png') });
  } finally {
    await context.setOffline(false);
    await context.close();
  }
});
