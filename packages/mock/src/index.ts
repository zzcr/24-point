import { Hono } from 'hono';
import {
  CONTENT_VERSION,
  DEFAULT_MODULES,
  DEFAULT_SUBJECTS,
  QUIZ_BANKS,
  bankMetas,
  buildTaxonomyTree,
} from '@starsprout/content';
import {
  AccountSessionSchema,
  BANK_TO_SUBJECT,
  BankIdSchema,
  BankPayloadSchema,
  ContentVersionSchema,
  GuestLoginInputSchema,
  HealthSchema,
  TaxonomyPayloadSchema,
} from '@starsprout/shared';

/**
 * 浏览器内 mock 适配器：与真服务同一套路由与契约（Hono fetch 形态），
 * 数据来自打包题库。GitHub Pages 构建走 mock，离线可用、不联网、
 * 体验与接入后台前完全一致；契约测试对 mock 与 server 双跑防漂移。
 */
export function createMockApp() {
  const app = new Hono();

  app.get('/api/health', (c) =>
    c.json(HealthSchema.parse({ ok: true, service: 'starsprout-mock', contentVersion: CONTENT_VERSION })),
  );

  app.get('/api/content/version', (c) =>
    c.json(ContentVersionSchema.parse({ version: CONTENT_VERSION, banks: bankMetas() })),
  );

  app.get('/api/taxonomy', (c) => {
    const gradeParam = Number(c.req.query('grade'));
    let subjects = buildTaxonomyTree(DEFAULT_SUBJECTS, DEFAULT_MODULES, QUIZ_BANKS).filter((s) => s.enabled);
    if (Number.isInteger(gradeParam) && gradeParam >= 1 && gradeParam <= 9) {
      subjects = subjects.filter((s) => gradeParam >= s.gradeMin && gradeParam <= s.gradeMax);
    }
    return c.json(TaxonomyPayloadSchema.parse({ version: CONTENT_VERSION, subjects }));
  });

  app.get('/api/banks', (c) => c.json(bankMetas()));

  app.get('/api/banks/:bank', (c) => {
    const parsed = BankIdSchema.safeParse(c.req.param('bank'));
    if (!parsed.success) {
      return c.json({ error: { code: 'bank_not_found', message: '题库不存在' } }, 404);
    }
    const band = c.req.query('gradeBand');
    const published = QUIZ_BANKS[parsed.data].filter((q) => (q.status ?? 'published') === 'published');
    const questions = band ? published.filter((q) => q.gradeBands?.includes(band as never)) : published;
    return c.json(
      BankPayloadSchema.parse({
        bank: parsed.data,
        subjectCode: BANK_TO_SUBJECT[parsed.data],
        version: CONTENT_VERSION,
        questions,
      }),
    );
  });

  app.post('/api/auth/guest', async (c) => {
    const body = await c.req.json().catch(() => ({}));
    const input = GuestLoginInputSchema.parse(body ?? {});
    const now = new Date().toISOString();
    return c.json(
      AccountSessionSchema.parse({
        kind: 'guest',
        accountId: 'guest-local',
        email: null,
        profiles: [
          {
            id: 'guest-local',
            accountId: 'guest-local',
            nickname: input.nickname,
            avatarId: 'sprout',
            grade: input.grade,
            createdAt: now,
            updatedAt: now,
            version: 1,
          },
        ],
        activeProfileId: 'guest-local',
      }),
    );
  });
  app.post('/api/auth/register', (c) =>
    c.json({ error: { code: 'mock_guest_only', message: '演示版只有游客模式，自部署版可注册家长账号' } }, 403),
  );
  app.post('/api/auth/login', (c) =>
    c.json({ error: { code: 'mock_guest_only', message: '演示版只有游客模式，自部署版可登录家长账号' } }, 403),
  );

  app.notFound((c) => c.json({ error: { code: 'not_found', message: '接口不存在' } }, 404));

  return app;
}

export type MockAppType = ReturnType<typeof createMockApp>;
