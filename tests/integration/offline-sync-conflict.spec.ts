import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { startApiPreview } from './helpers/apiPreview';

/**
 * 离线同步 C 双设备冲突：两台设备同一账号，云端先更新，
 * 本机旧版同步遇 409 自动合并（错题并集回流）；真歧义保留双份请家长选。
 */
test('double-device 409 auto-merges, ambiguity keeps both copies', async ({ browser }) => {
  test.setTimeout(240_000);
  const api = await startApiPreview(5195);
  try {
    let cloud: Record<string, unknown> | null = null;
    const nowIso = new Date().toISOString();
    async function device(
      nickname: string,
      updatedAt: string,
      wrongIds: string[],
    ): Promise<{ context: BrowserContext; page: Page }> {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      await page.addInitScript(
        ([nick, at, wrong]) => {
          localStorage.setItem(
            'starsprout.account.api.v1',
            JSON.stringify({
              signedIn: true, authMode: 'parent', accountId: 'acc-1', email: 'parent@example.com',
              profile: {
                id: 'stu-1', nickname: nick, avatarId: 'sprout', grade: 2,
                createdAt: '2026-01-01T00:00:00.000Z', updatedAt: at, version: 1,
              },
              plan: {
                id: 'plan-local', studentId: 'stu-1', termLabel: '2026 秋季学期',
                startDate: '2026-09-01', endDate: '2027-01-31', goals: [],
                weekly: { sessionsPerWeek: 3, minutesPerSession: 20, focusModules: [] },
                createdAt: at, updatedAt: at, version: 1,
              },
            }),
          );
          localStorage.setItem(
            'starsprout.subjects.progress.v1',
            JSON.stringify({
              chemistry: {
                correctIds: [], wrongIds: wrong, rounds: 1, answered: 1, correct: 0, lastAt: Date.now(),
              },
            }),
          );
        },
        [nickname, updatedAt, wrongIds] as const,
      );
      await page.route('**/api/auth/me', (route) =>
        route.fulfill({
          json: {
            kind: 'parent', accountId: 'acc-1', email: 'parent@example.com', activeProfileId: 'stu-1',
            profiles: [
              {
                id: 'stu-1', accountId: 'acc-1', nickname: '云端豆豆', avatarId: 'sprout', grade: 2,
                createdAt: '2026-01-01T00:00:00.000Z', updatedAt: nowIso, version: 2,
              },
            ],
          },
        }),
      );
      await page.route('**/api/sync/stu-1', async (route) => {
        const req = route.request();
        if (req.method() === 'GET') {
          return route.fulfill({ json: cloud ?? { profile: {}, plan: null, aggregates: [], reviewItems: [] } });
        }
        const payload = req.postDataJSON() as Record<string, unknown>;
        const profile = payload.profile as { version: number };
        const cloudProfile = cloud?.profile as { version: number } | undefined;
        if (cloud && cloudProfile && profile.version < cloudProfile.version) {
          return route.fulfill({
            status: 409,
            json: { error: { code: 'sync_conflict', message: '云端已有更新', cloud } },
          });
        }
        const review = new Map<string, Record<string, unknown>>();
        for (const item of [
          ...(((cloud?.reviewItems as Record<string, unknown>[]) ?? [])),
          ...(((payload.reviewItems as Record<string, unknown>[]) ?? [])),
        ]) {
          const key = `${item.kind}:${item.id}`;
          const prev = review.get(key);
          if (!prev || Number(item.updatedAt) >= Number(prev.updatedAt)) review.set(key, item);
        }
        cloud = {
          ...payload,
          profile: { ...(payload.profile as object), version: profile.version + 1 },
          reviewItems: [...review.values()],
        };
        return route.fulfill({
          json: { ok: true, version: profile.version + 1, reviewItems: cloud.reviewItems },
        });
      });
      return { context, page };
    }

    // 设备 A 先同步：云端档案 v2 + 化学错题 q-a。
    const a = await device('云端豆豆', nowIso, ['q-a']);
    await a.page.goto(`${api.base}/#/me?section=parent`);
    await expect(a.page.getByTestId('sync-status-row')).toContainText('已同步', { timeout: 20_000 });
    await expect.poll(() => cloud, { timeout: 20_000 }).not.toBeNull();
    await a.context.close();

    // 设备 B 是旧版档案：409 自动合并，昵称取云端、错题并集回流、无冲突弹窗。
    const b = await device('旧豆豆', '2026-12-20T10:00:00.000Z', []);
    await b.page.goto(`${api.base}/#/me?section=parent`);
    await expect(b.page.getByTestId('sync-status-row')).toContainText('已同步', { timeout: 20_000 });
    await expect(b.page.getByTestId('sync-conflicts')).toHaveCount(0);
    await expect
      .poll(
        () =>
          b.page.evaluate(
            () =>
              JSON.parse(localStorage.getItem('starsprout.subjects.progress.v1') ?? '{}').chemistry
                ?.wrongIds ?? [],
          ),
        { timeout: 20_000 },
      )
      .toContain('q-a');
    const bState = await b.page.evaluate(() => ({
      guest: JSON.parse(localStorage.getItem('starsprout.account.api.v1') ?? '{}'),
      subjects: JSON.parse(localStorage.getItem('starsprout.subjects.progress.v1') ?? '{}'),
    }));
    expect(bState.guest.profile.nickname).toBe('云端豆豆');
    expect(bState.subjects.chemistry.wrongIds).toContain('q-a');
    await b.context.close();

    // 设备 C 与云端同分钟双改昵称：真歧义保留双份，家长选云端版后解决。
    const c = await device('本机豆豆', new Date(Date.parse(nowIso) + 10_000).toISOString(), []);
    await c.page.goto(`${api.base}/#/me?section=parent`);
    await expect(c.page.getByTestId('sync-conflicts')).toBeVisible({ timeout: 20_000 });
    await expect(c.page.getByTestId('sync-conflicts')).toContainText('双份都保留');
    await c.page.getByRole('button', { name: '用云端版' }).first().click();
    await c.page.getByRole('button', { name: '用云端版' }).first().click();
    await expect(c.page.getByTestId('sync-conflicts')).toHaveCount(0, { timeout: 20_000 });
    await c.context.close();
  } finally {
    api.stop();
  }
});
