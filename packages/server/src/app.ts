import { Hono } from 'hono';
import { bankMetas } from '@starsprout/content';
import {
  BANK_TO_SUBJECT,
  BankIdSchema,
  BankPayloadSchema,
  ContentVersionSchema,
  HealthSchema,
  TaxonomyPayloadSchema,
} from '@starsprout/shared';
import { allBanks, contentVersion, getTaxonomy, listQuestions, type Db } from './db';
import { createAdminApp } from './admin';
import { createUsersApp } from './users';

export interface ServerDeps {
  db: Db;
  adminUsername?: string;
  adminPassword?: string;
  adminPasswordHash?: string;
  sessionSecret?: string;
  secureCookies?: boolean;
}

export function createApp(deps: ServerDeps) {
  const app = new Hono();
  const { db } = deps;

  app.get('/api/health', (c) =>
    c.json(
      HealthSchema.parse({
        ok: true,
        service: 'starsprout-server',
        contentVersion: contentVersion(db),
      }),
    ),
  );

  app.get('/api/content/version', (c) =>
    c.json(ContentVersionSchema.parse({ version: contentVersion(db), banks: bankMetas(allBanks(db)) })),
  );

  app.get('/api/taxonomy', (c) => {
    const gradeParam = Number(c.req.query('grade'));
    const grade = Number.isInteger(gradeParam) && gradeParam >= 1 && gradeParam <= 9 ? gradeParam : undefined;
    return c.json(
      TaxonomyPayloadSchema.parse({
        version: contentVersion(db),
        subjects: getTaxonomy(db, { includeDisabled: false, includeDrafts: false, grade }),
      }),
    );
  });

  app.get('/api/banks', (c) => c.json(bankMetas(allBanks(db))));

  app.get('/api/banks/:bank', (c) => {
    const parsed = BankIdSchema.safeParse(c.req.param('bank'));
    if (!parsed.success) {
      return c.json({ error: { code: 'bank_not_found', message: '题库不存在' } }, 404);
    }
    const band = c.req.query('gradeBand');
    const all = listQuestions(db, parsed.data, { includeDrafts: false });
    const questions = band ? all.filter((q) => (q.gradeBands ?? []).includes(band as never)) : all;
    return c.json(
      BankPayloadSchema.parse({
        bank: parsed.data,
        subjectCode: BANK_TO_SUBJECT[parsed.data],
        version: contentVersion(db),
        questions,
      }),
    );
  });

  app.route('/', createUsersApp({ db, secureCookies: deps.secureCookies ?? false }));
  app.route(
    '/',
    createAdminApp({
      db,
      adminUsername: deps.adminUsername ?? 'admin',
      adminPassword: deps.adminPassword ?? '',
      adminPasswordHash: deps.adminPasswordHash ?? '',
      sessionSecret: deps.sessionSecret ?? '',
      secureCookies: deps.secureCookies ?? false,
    }),
  );

  app.notFound((c) => c.json({ error: { code: 'not_found', message: '接口不存在' } }, 404));

  return app;
}

export type AppType = ReturnType<typeof createApp>;
