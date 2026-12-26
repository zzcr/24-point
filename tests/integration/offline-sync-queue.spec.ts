import { expect, test } from '@playwright/test';
import { parentSeedScript, sessionPayload, startApiPreview } from './helpers/apiPreview';

/** 离线同步 B：api 家长断网入队待同步，刷新保留，恢复自动同步成功。 */
test('断网待同步，恢复自动同步', async ({ page, context }) => {
  test.setTimeout(240_000);
  const server = await startApiPreview(5193);
  let putCount = 0;
  let allowSync = false;
  let lastBody: any = null;
  try {
    await page.route('**/api/auth/me', (route) => route.fulfill({ json: sessionPayload() }));
    await page.route('**/api/sync/stu-1', async (route) => {
      if (route.request().method() === 'PUT') {
        if (!allowSync) { await route.abort('internetdisconnected'); return; }
        putCount += 1;
        lastBody = route.request().postDataJSON();
        await route.fulfill({ json: { ok: true, version: 2 } });
      } else {
        await route.fulfill({ json: { profile: sessionPayload().profiles[0], plan: null, aggregates: [] } });
      }
    });
    await page.addInitScript(parentSeedScript);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${server.base}/#/me?section=parent`);
    await page.evaluate(() => navigator.serviceWorker.ready).catch(() => undefined);
    // 离线直进个人中心（不踢登录门），同步行显示待同步
    await expect(page.getByTestId('sync-status-row')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId('sync-status-row')).toContainText(/待同步|同步没成功/, { timeout: 20_000 });
    await expect(page.getByTestId('offline-pill')).toContainText('待同步');
    const queued = await page.evaluate(() => localStorage.getItem('starsprout.sync.outbox.v1'));
    expect(queued).toBeTruthy();
    // 等离线包下全再断网刷新（与离线包 E2E 同口径）
    await expect.poll(() => page.evaluate(async () => {
      const manifest = await (await fetch('precache-manifest.json')).json();
      const urls = [...manifest.tiers.t0, ...manifest.tiers.t1, ...manifest.tiers.t2];
      let done = 0;
      for (const url of urls) if (await caches.match(url, { ignoreVary: true })) done += 1;
      return done === urls.length;
    }), { timeout: 90_000, intervals: [2000] }).toBe(true);
    // 断网刷新仍待同步（队列持久，离线直进不踢登录门）
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByTestId('sync-status-row')).toContainText(/待同步|同步没成功/, { timeout: 20_000 });
    // 恢复网络自动同步
    allowSync = true;
    await context.setOffline(false);
    await expect.poll(() => putCount, { timeout: 30_000 }).toBeGreaterThan(0);
    await expect(page.getByTestId('sync-status-row')).toContainText('已同步', { timeout: 20_000 });
    expect(lastBody.aggregates.some((a: any) => a.module === 'chemistry' && a.completedCount === 8)).toBe(true);
    expect(lastBody.payloadHash).toBeTruthy();
    const cleared = await page.evaluate(() => localStorage.getItem('starsprout.sync.outbox.v1'));
    expect(cleared).toBeNull();
  } finally {
    await context.setOffline(false).catch(() => undefined);
    server.stop();
  }
});
