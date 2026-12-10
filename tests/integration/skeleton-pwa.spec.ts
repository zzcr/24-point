import { expect, test } from '@playwright/test';

/**
 * 启动骨架屏 + PWA（第三批第 19 项）：
 * - index.html 自带与首页同构的静态骨架（顶栏 + 欢迎条 + 今日主推卡 + 6 张模块卡片），
 *   JS 未加载时即刻可见，弱网 1 秒内看到首页框架；
 * - manifest.webmanifest + Service Worker，满足“可添加到主屏幕”，断网可进首页。
 *
 * 注意：Service Worker 只在生产构建注册；本文件跑在 `pnpm run build && vite preview`
 * 之上，所以能真实验证注册与离线。离线用例结束时恢复联网，避免污染同文件其他用例。
 */

test.describe('启动骨架屏', () => {
  test('index.html 自带静态骨架与 manifest 链接', async ({ request }) => {
    const response = await request.get('/');
    expect(response.ok()).toBeTruthy();
    const html = await response.text();
    expect(html).toContain('boot-skeleton');
    expect(html).toContain('boot-hero');
    expect(html).toContain('manifest.webmanifest');
    // 6 张模块卡片占位（静态 HTML 里逐个写出）
    expect(html.match(/boot-panel boot-tile/g)).toHaveLength(6);
    // 纯 CSS 扫光，不依赖 JS；减动效下扫光停止
    expect(html).toContain('boot-skeleton-sweep');
    expect(html).toContain('prefers-reduced-motion');
  });

  test('禁 JS 时仍能看到骨架屏（弱网下首屏框架不依赖 JS 到达）', async ({ browser }, testInfo) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/#/');
    await expect(page.locator('.boot-skeleton')).toBeVisible();
    await expect(page.locator('.boot-tile')).toHaveCount(6);
    await expect(page.getByRole('status')).toContainText('正在整理星际档案库');
    await page.screenshot({ path: testInfo.outputPath('skeleton-nojs.png') });
    await context.close();
  });
});

test.describe('PWA', () => {
  // manifest 与图标的 URL 不写死根路径：从真实页面取浏览器解析后的绝对地址，
  // 部署在 /24-point/ 子路径下（CI 构建的 base）也成立；CI 首轮曾在写死的
  // `/manifest.webmanifest` 上失败，改走页面解析后通过。
  test('manifest 字段与图标齐全，可添加到主屏幕', async ({ page, request }) => {
    await page.goto('/#/');
    await expect(page.getByRole('button', { name: '速算 24 点' })).toBeVisible();
    const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href');
    expect(manifestHref).toBeTruthy();
    const manifestUrl = new URL(manifestHref!, page.url()).href;
    const response = await request.get(manifestUrl);
    expect(response.ok()).toBeTruthy();
    const manifest = await response.json();
    expect(manifest.name).toContain('星芽探知馆');
    expect(manifest.display).toBe('standalone');
    expect(manifest.theme_color).toBe('#0f1535');
    expect(manifest.start_url).toBe('.');
    const sizes = (manifest.icons as Array<{ sizes: string }>).map((icon) => icon.sizes);
    expect(sizes).toContain('192x192');
    expect(sizes).toContain('512x512');
    expect(manifest.icons.some((icon: { purpose?: string }) => icon.purpose === 'maskable')).toBe(true);
    for (const icon of manifest.icons as Array<{ src: string }>) {
      const iconResponse = await request.get(new URL(icon.src, manifestUrl).href);
      expect(iconResponse.ok()).toBeTruthy();
      expect(iconResponse.headers()['content-type']).toContain('image/png');
    }
  });

  test('Service Worker 注册后断网仍可进首页', async ({ page, context }, testInfo) => {
    test.setTimeout(120_000);
    await page.goto('/#/');
    await expect(page.getByRole('button', { name: '速算 24 点' })).toBeVisible();

    // 等 SW 注册并激活，再刷新一次让页面受 SW 接管（此时应用壳与静态资源进缓存）
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await expect(page.getByRole('button', { name: '速算 24 点' })).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null), { timeout: 15_000 })
      .toBe(true);

    await context.setOffline(true);
    try {
      await page.reload();
      await expect(page.getByRole('button', { name: '速算 24 点' })).toBeVisible({ timeout: 15_000 });
      await page.screenshot({ path: testInfo.outputPath('offline-home.png') });
    } finally {
      await context.setOffline(false);
    }
  });
});
