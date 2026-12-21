import { Hono, type Context, type Next } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import {
  AdminDashboardSchema,
  AdminLoginInputSchema,
  AuditEntrySchema,
  BANK_TO_SUBJECT,
  BankIdSchema,
  BankPayloadSchema,
  BatchImportQuestionsInputSchema,
  ModuleUpdateInputSchema,
  QuizQuestionInputSchema,
  QuizQuestionSchema,
  SubjectCodeSchema,
  SubjectUpdateInputSchema,
  TaxonomyPayloadSchema,
} from '@starsprout/shared';
import { LoginRateLimiter, createSessionToken, verifyPassword, verifySessionToken } from './auth';
import {
  bumpContentVersion,
  contentVersion,
  deleteQuestion,
  getAdminDashboard,
  getQuestion,
  getTaxonomy,
  listAudit,
  listQuestions,
  updateModule,
  updateSubject,
  upsertQuestion,
  writeAudit,
  type Db,
} from './db';

export interface AdminDeps {
  db: Db;
  adminUsername: string;
  adminPassword: string;
  adminPasswordHash: string;
  sessionSecret: string;
  secureCookies: boolean;
}

function verifyPlainSecret(input: string, expected: string): boolean {
  const a = Buffer.from(input);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

const COOKIE_NAME = 'starsprout_admin_session';

function clientIp(c: Context): string {
  return c.req.header('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
}

export function createAdminApp(deps: AdminDeps) {
  const app = new Hono();
  const limiter = new LoginRateLimiter();
  const configured =
    deps.adminUsername.length > 0 &&
    (deps.adminPasswordHash.length > 0 || deps.adminPassword.length > 0) &&
    deps.sessionSecret.length >= 16;

  async function requireAdmin(c: Context, next: Next) {
    if (!configured) {
      return c.json({ error: { code: 'admin_not_configured', message: '管理后台未配置' } }, 503);
    }
    if (!verifySessionToken(getCookie(c, COOKIE_NAME), deps.sessionSecret)) {
      return c.json({ error: { code: 'unauthorized', message: '请先登录' } }, 401);
    }
    await next();
  }

  app.post('/api/admin/login', async (c) => {
    if (!configured) {
      return c.json({ error: { code: 'admin_not_configured', message: '管理后台未配置' } }, 503);
    }
    const ip = clientIp(c);
    if (limiter.isLocked(ip)) {
      return c.json({ error: { code: 'rate_limited', message: '尝试过多，请稍后再试' } }, 429);
    }
    const parsed = AdminLoginInputSchema.safeParse(await c.req.json().catch(() => null));
    const usernameOk = parsed.success && parsed.data.username === deps.adminUsername;
    const passwordOk =
      parsed.success &&
      (deps.adminPasswordHash.length > 0
        ? verifyPassword(parsed.data.password, deps.adminPasswordHash)
        : verifyPlainSecret(parsed.data.password, deps.adminPassword));
    if (!usernameOk || !passwordOk) {
      limiter.recordFailure(ip);
      return c.json({ error: { code: 'invalid_credentials', message: '账号或密码不正确' } }, 401);
    }
    limiter.recordSuccess(ip);
    setCookie(c, COOKIE_NAME, createSessionToken(deps.sessionSecret), {
      httpOnly: true,
      sameSite: 'Lax',
      secure: deps.secureCookies,
      path: '/api',
      maxAge: 12 * 60 * 60,
    });
    writeAudit(deps.db, 'login', null, null, `管理员登录 (${deps.adminUsername})`);
    return c.json({ ok: true });
  });

  app.post('/api/admin/logout', (c) => {
    deleteCookie(c, COOKIE_NAME, { path: '/api' });
    return c.json({ ok: true });
  });

  app.get('/api/admin/me', requireAdmin, (c) => c.json({ ok: true, role: 'admin' }));

  /* ---- 数据总览（Dashboard） ---- */
  app.get('/api/admin/dashboard', requireAdmin, (c) => c.json(AdminDashboardSchema.parse(getAdminDashboard(deps.db))));

  /* ---- 学科与模块管理 ---- */
  app.get('/api/admin/taxonomy', requireAdmin, (c) =>
    c.json(
      TaxonomyPayloadSchema.parse({
        version: contentVersion(deps.db),
        subjects: getTaxonomy(deps.db, { includeDisabled: true, includeDrafts: true }),
      }),
    ),
  );

  app.put('/api/admin/subjects/:code', requireAdmin, async (c) => {
    const code = SubjectCodeSchema.safeParse(c.req.param('code'));
    if (!code.success) return c.json({ error: { code: 'subject_not_found', message: '学科不存在' } }, 404);
    const input = SubjectUpdateInputSchema.safeParse(await c.req.json().catch(() => null));
    if (!input.success) {
      return c.json({ error: { code: 'invalid_subject', message: '学科字段不合法' } }, 400);
    }
    try {
      const subject = updateSubject(deps.db, code.data, input.data);
      if (!subject) return c.json({ error: { code: 'subject_not_found', message: '学科不存在' } }, 404);
      const version = bumpContentVersion(deps.db);
      writeAudit(deps.db, 'subject_update', null, code.data, `更新学科「${subject.name}」配置`);
      return c.json({ subject, version });
    } catch (err) {
      return c.json({ error: { code: 'invalid_subject', message: (err as Error).message } }, 400);
    }
  });

  app.put('/api/admin/modules/:code', requireAdmin, async (c) => {
    const code = c.req.param('code') ?? '';
    const input = ModuleUpdateInputSchema.safeParse(await c.req.json().catch(() => null));
    if (!input.success) {
      return c.json({ error: { code: 'invalid_module', message: '模块字段不合法' } }, 400);
    }
    const mod = updateModule(deps.db, code, input.data);
    if (!mod) return c.json({ error: { code: 'module_not_found', message: '模块不存在' } }, 404);
    const version = bumpContentVersion(deps.db);
    writeAudit(deps.db, 'module_update', mod.bankId, code, `更新模块「${mod.name}」配置`);
    return c.json({ module: mod, version });
  });

  /* ---- 题库管理（含草稿） ---- */
  app.get('/api/admin/banks/:bank/questions', requireAdmin, (c) => {
    const bank = BankIdSchema.safeParse(c.req.param('bank'));
    if (!bank.success) return c.json({ error: { code: 'bank_not_found', message: '题库不存在' } }, 404);
    return c.json(
      BankPayloadSchema.parse({
        bank: bank.data,
        subjectCode: BANK_TO_SUBJECT[bank.data],
        version: contentVersion(deps.db),
        questions: listQuestions(deps.db, bank.data, { includeDrafts: true }),
      }),
    );
  });

  app.post('/api/admin/banks/:bank/questions', requireAdmin, async (c) => {
    const bank = BankIdSchema.safeParse(c.req.param('bank'));
    if (!bank.success) return c.json({ error: { code: 'bank_not_found', message: '题库不存在' } }, 404);
    const input = QuizQuestionInputSchema.safeParse(await c.req.json().catch(() => null));
    if (!input.success) {
      return c.json({ error: { code: 'invalid_question', message: '题目字段不合法' } }, 400);
    }
    const question = QuizQuestionSchema.parse({
      ...input.data,
      id: `${bank.data}_${randomUUID().slice(0, 8)}`,
      bank: bank.data,
      subjectCode: BANK_TO_SUBJECT[bank.data],
      moduleCode: input.data.moduleCode ?? bank.data,
    });
    upsertQuestion(deps.db, question);
    const version = bumpContentVersion(deps.db);
    writeAudit(deps.db, 'create', bank.data, question.id, `新建题目「${question.prompt.slice(0, 40)}」`);
    return c.json({ question, version }, 201);
  });

  app.post('/api/admin/banks/:bank/import', requireAdmin, async (c) => {
    const bank = BankIdSchema.safeParse(c.req.param('bank'));
    if (!bank.success) return c.json({ error: { code: 'bank_not_found', message: '题库不存在' } }, 404);
    const input = BatchImportQuestionsInputSchema.safeParse(await c.req.json().catch(() => null));
    if (!input.success) {
      return c.json({ error: { code: 'invalid_import', message: '批量导入数据格式不合法' } }, 400);
    }
    const created: ReturnType<typeof QuizQuestionSchema.parse>[] = [];
    for (const item of input.data.questions) {
      const q = QuizQuestionSchema.parse({
        ...item,
        id: `${bank.data}_${randomUUID().slice(0, 8)}`,
        bank: bank.data,
        subjectCode: BANK_TO_SUBJECT[bank.data],
        moduleCode: item.moduleCode ?? bank.data,
      });
      upsertQuestion(deps.db, q);
      created.push(q);
    }
    const version = bumpContentVersion(deps.db);
    writeAudit(deps.db, 'batch_import', bank.data, null, `批量导入 ${created.length} 道题目`);
    return c.json({ imported: created.length, version }, 201);
  });

  app.put('/api/admin/banks/:bank/questions/:id', requireAdmin, async (c) => {
    const bank = BankIdSchema.safeParse(c.req.param('bank'));
    if (!bank.success) return c.json({ error: { code: 'bank_not_found', message: '题库不存在' } }, 404);
    const id = c.req.param('id') ?? '';
    const existing = getQuestion(deps.db, id);
    if (!existing || existing.bank !== bank.data) {
      return c.json({ error: { code: 'question_not_found', message: '题目不存在' } }, 404);
    }
    const input = QuizQuestionInputSchema.safeParse(await c.req.json().catch(() => null));
    if (!input.success) {
      return c.json({ error: { code: 'invalid_question', message: '题目字段不合法' } }, 400);
    }
    const question = QuizQuestionSchema.parse({
      ...input.data,
      id,
      bank: bank.data,
      subjectCode: BANK_TO_SUBJECT[bank.data],
      moduleCode: input.data.moduleCode ?? bank.data,
    });
    upsertQuestion(deps.db, question);
    const version = bumpContentVersion(deps.db);
    writeAudit(deps.db, 'update', bank.data, id, `修改题目「${question.prompt.slice(0, 40)}」`);
    return c.json({ question, version });
  });

  app.delete('/api/admin/banks/:bank/questions/:id', requireAdmin, (c) => {
    const bank = BankIdSchema.safeParse(c.req.param('bank'));
    if (!bank.success) return c.json({ error: { code: 'bank_not_found', message: '题库不存在' } }, 404);
    const id = c.req.param('id') ?? '';
    const existing = getQuestion(deps.db, id);
    if (!existing || existing.bank !== bank.data || !deleteQuestion(deps.db, id)) {
      return c.json({ error: { code: 'question_not_found', message: '题目不存在' } }, 404);
    }
    const version = bumpContentVersion(deps.db);
    writeAudit(deps.db, 'delete', bank.data, id, `删除题目「${existing.prompt.slice(0, 40)}」`);
    return c.json({ ok: true, version });
  });

  app.get('/api/admin/audit', requireAdmin, (c) =>
    c.json(listAudit(deps.db).map((row) => AuditEntrySchema.parse(row))),
  );

  return app;
}
