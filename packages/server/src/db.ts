import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { eq } from 'drizzle-orm';
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { CONTENT_VERSION, DEFAULT_MODULES, DEFAULT_SUBJECTS, QUIZ_BANKS, buildTaxonomyTree } from '@starsprout/content';
import {
  BANK_IDS,
  BANK_TO_SUBJECT,
  GRADE_BANDS,
  GRADE_BAND_LABELS,
  ModuleMetaSchema,
  QuizQuestionSchema,
  SubjectMetaSchema,
  type AdminDashboard,
  type AuditAction,
  type BankId,
  type GradeBand,
  type ModuleMeta,
  type ModuleUpdateInput,
  type QuizQuestion,
  type SubjectCode,
  type SubjectMeta,
  type SubjectUpdateInput,
  type SubjectWithModules,
} from '@starsprout/shared';

/**
 * SQLite + Drizzle。schema 避免 SQLite 专有写法，账号/同步期可切 Postgres。
 * 按「年级 → 学科（subjects）→ 模块（modules）→ 题目（questions）」分层建表；
 * 老库启动时自动检测缺列并平滑迁移，不丢任何既有数据。
 */
export const subjectsTable = sqliteTable('subjects', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').notNull(),
  icon: text('icon').notNull(),
  colorToken: text('color_token').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  enabled: integer('enabled').notNull().default(1),
  gradeMin: integer('grade_min').notNull().default(1),
  gradeMax: integer('grade_max').notNull().default(9),
  updatedAt: text('updated_at').notNull(),
});

export const modulesTable = sqliteTable('modules', {
  id: text('id').primaryKey(),
  subjectCode: text('subject_code').notNull(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  kind: text('kind').notNull(),
  bankId: text('bank_id'),
  routePath: text('route_path').notNull(),
  description: text('description').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  enabled: integer('enabled').notNull().default(1),
  gradeBands: text('grade_bands').notNull().default('["low","mid","high","junior"]'),
  updatedAt: text('updated_at').notNull(),
});

export const questions = sqliteTable('questions', {
  id: text('id').primaryKey(),
  bank: text('bank').notNull(),
  subjectCode: text('subject_code').notNull().default('geography'),
  moduleCode: text('module_code').notNull().default(''),
  tier: text('tier').notNull(),
  gradeBands: text('grade_bands').notNull().default('["low","mid","high","junior"]'),
  status: text('status').notNull().default('published'),
  payload: text('payload').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const contentMeta = sqliteTable('content_meta', {
  id: integer('id').primaryKey(),
  version: integer('version').notNull(),
});

export const auditLog = sqliteTable('audit_log', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  action: text('action').notNull(),
  bank: text('bank'),
  questionId: text('question_id'),
  detail: text('detail').notNull(),
  createdAt: text('created_at').notNull(),
});

export type Db = BetterSQLite3Database;

function ensureQuestionColumns(sqlite: Database.Database): void {
  const cols = new Set(
    (sqlite.prepare('PRAGMA table_info(questions)').all() as Array<{ name: string }>).map((c) => c.name),
  );
  if (!cols.has('subject_code')) {
    sqlite.exec(`ALTER TABLE questions ADD COLUMN subject_code TEXT NOT NULL DEFAULT 'geography';`);
  }
  if (!cols.has('module_code')) {
    sqlite.exec(`ALTER TABLE questions ADD COLUMN module_code TEXT NOT NULL DEFAULT '';`);
  }
  if (!cols.has('grade_bands')) {
    sqlite.exec(`ALTER TABLE questions ADD COLUMN grade_bands TEXT NOT NULL DEFAULT '["low","mid","high","junior"]';`);
  }
  if (!cols.has('status')) {
    sqlite.exec(`ALTER TABLE questions ADD COLUMN status TEXT NOT NULL DEFAULT 'published';`);
  }
  sqlite.exec(`
    CREATE INDEX IF NOT EXISTS idx_questions_subject_module ON questions(subject_code, module_code);
    CREATE INDEX IF NOT EXISTS idx_questions_status ON questions(status);
  `);
}

export function openDb(path: string): { db: Db; sqlite: Database.Database } {
  const sqlite = new Database(path);
  sqlite.pragma('journal_mode = WAL');
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS subjects (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      icon TEXT NOT NULL,
      color_token TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      enabled INTEGER NOT NULL DEFAULT 1,
      grade_min INTEGER NOT NULL DEFAULT 1,
      grade_max INTEGER NOT NULL DEFAULT 9,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS modules (
      id TEXT PRIMARY KEY,
      subject_code TEXT NOT NULL,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      kind TEXT NOT NULL,
      bank_id TEXT,
      route_path TEXT NOT NULL,
      description TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      enabled INTEGER NOT NULL DEFAULT 1,
      grade_bands TEXT NOT NULL DEFAULT '["low","mid","high","junior"]',
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_modules_subject ON modules(subject_code);
    CREATE TABLE IF NOT EXISTS questions (
      id TEXT PRIMARY KEY,
      bank TEXT NOT NULL,
      subject_code TEXT NOT NULL DEFAULT 'geography',
      module_code TEXT NOT NULL DEFAULT '',
      tier TEXT NOT NULL,
      grade_bands TEXT NOT NULL DEFAULT '["low","mid","high","junior"]',
      status TEXT NOT NULL DEFAULT 'published',
      payload TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_questions_bank ON questions(bank);
    CREATE TABLE IF NOT EXISTS content_meta (id INTEGER PRIMARY KEY, version INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS parent_accounts (
      id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL,
      consent_version TEXT NOT NULL, consented_at TEXT NOT NULL, created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS student_profiles (
      id TEXT PRIMARY KEY, account_id TEXT NOT NULL, nickname TEXT NOT NULL,
      avatar_id TEXT NOT NULL DEFAULT 'sprout', grade INTEGER NOT NULL,
      version INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS user_sessions (
      id TEXT PRIMARY KEY, account_id TEXT NOT NULL, expires_at TEXT NOT NULL, created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS semester_plans (
      id TEXT PRIMARY KEY, student_id TEXT NOT NULL, payload TEXT NOT NULL,
      version INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS plan_aggregates (
      student_id TEXT NOT NULL, date TEXT NOT NULL, module TEXT NOT NULL,
      completed INTEGER NOT NULL DEFAULT 0, mastered INTEGER NOT NULL DEFAULT 0, minutes INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (student_id, date, module)
    );
    CREATE TABLE IF NOT EXISTS sync_aggregate_shards (
      student_id TEXT NOT NULL, date TEXT NOT NULL, module TEXT NOT NULL, device_id TEXT NOT NULL DEFAULT 'legacy',
      completed INTEGER NOT NULL DEFAULT 0, mastered INTEGER NOT NULL DEFAULT 0, minutes INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (student_id, date, module, device_id)
    );
    CREATE TABLE IF NOT EXISTS sync_state (
      student_id TEXT PRIMARY KEY, payload_hash TEXT, plan_hash TEXT,
      plan_version INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sync_review_items (
      student_id TEXT NOT NULL, item_id TEXT NOT NULL, kind TEXT NOT NULL,
      status TEXT NOT NULL, updated_at INTEGER NOT NULL, removed_at INTEGER,
      PRIMARY KEY (student_id, item_id, kind)
    );
    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT, action TEXT NOT NULL, bank TEXT,
      question_id TEXT, detail TEXT NOT NULL, created_at TEXT NOT NULL
    );
  `);
  ensureQuestionColumns(sqlite);
  // 旧聚合迁入 legacy 设备分片（幂等，重复启动不重复计）。
  sqlite.prepare(`INSERT OR IGNORE INTO sync_aggregate_shards
    SELECT student_id,date,module,'legacy',completed,mastered,minutes FROM plan_aggregates`).run();
  return { db: drizzle(sqlite), sqlite };
}

export function contentVersion(db: Db): number {
  const row = db.select().from(contentMeta).all()[0];
  return row?.version ?? 0;
}

export function bumpContentVersion(db: Db): number {
  const next = contentVersion(db) + 1;
  db.insert(contentMeta)
    .values({ id: 1, version: next })
    .onConflictDoUpdate({ target: contentMeta.id, set: { version: next } })
    .run();
  return next;
}

function hydrateQuestion(row: typeof questions.$inferSelect): QuizQuestion {
  const raw = JSON.parse(row.payload) as Record<string, unknown>;
  const bank = (raw.bank ?? row.bank) as BankId;
  const parsedBands = (() => {
    if (Array.isArray(raw.gradeBands)) return raw.gradeBands;
    try {
      const fromCol = JSON.parse(row.gradeBands);
      return Array.isArray(fromCol) ? fromCol : undefined;
    } catch {
      return undefined;
    }
  })();
  return QuizQuestionSchema.parse({
    ...raw,
    bank,
    subjectCode: raw.subjectCode ?? row.subjectCode ?? BANK_TO_SUBJECT[bank],
    moduleCode: raw.moduleCode ?? (row.moduleCode || bank),
    gradeBands: parsedBands,
    status: raw.status ?? row.status ?? 'published',
  });
}

export function listQuestions(db: Db, bank: BankId, options: { includeDrafts?: boolean } = {}): QuizQuestion[] {
  const includeDrafts = options.includeDrafts ?? false;
  return db
    .select()
    .from(questions)
    .all()
    .filter((row) => row.bank === bank)
    .map(hydrateQuestion)
    .filter((q) => includeDrafts || q.status === 'published');
}

export function allBanks(db: Db, options: { includeDrafts?: boolean } = {}): Record<BankId, QuizQuestion[]> {
  const result = {} as Record<BankId, QuizQuestion[]>;
  for (const id of BANK_IDS) {
    result[id] = listQuestions(db, id, options);
  }
  return result;
}

export function listSubjects(db: Db): SubjectMeta[] {
  return db
    .select()
    .from(subjectsTable)
    .all()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((r) =>
      SubjectMetaSchema.parse({
        id: r.id,
        code: r.code,
        name: r.name,
        description: r.description,
        icon: r.icon,
        colorToken: r.colorToken,
        sortOrder: r.sortOrder,
        enabled: r.enabled === 1,
        gradeMin: r.gradeMin,
        gradeMax: r.gradeMax,
        updatedAt: r.updatedAt,
      }),
    );
}

export function listModules(db: Db): ModuleMeta[] {
  return db
    .select()
    .from(modulesTable)
    .all()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((r) =>
      ModuleMetaSchema.parse({
        id: r.id,
        subjectCode: r.subjectCode,
        code: r.code,
        name: r.name,
        kind: r.kind,
        bankId: r.bankId,
        routePath: r.routePath,
        description: r.description,
        sortOrder: r.sortOrder,
        enabled: r.enabled === 1,
        gradeBands: JSON.parse(r.gradeBands),
        updatedAt: r.updatedAt,
      }),
    );
}

export function getTaxonomy(
  db: Db,
  options: { includeDisabled?: boolean; includeDrafts?: boolean; grade?: number } = {},
): SubjectWithModules[] {
  const subjects = listSubjects(db).filter((s) => {
    if (!options.includeDisabled && !s.enabled) return false;
    if (options.grade !== undefined && (options.grade < s.gradeMin || options.grade > s.gradeMax)) return false;
    return true;
  });
  const modules = listModules(db).filter((m) => options.includeDisabled || m.enabled);
  const banks = allBanks(db, { includeDrafts: options.includeDrafts ?? false });
  return buildTaxonomyTree(subjects, modules, banks, options.includeDrafts ?? false);
}

export function updateSubject(db: Db, code: SubjectCode, patch: SubjectUpdateInput): SubjectMeta | null {
  const existing = db.select().from(subjectsTable).where(eq(subjectsTable.code, code)).all()[0];
  if (!existing) return null;
  const now = new Date().toISOString();
  const nextGradeMin = patch.gradeMin ?? existing.gradeMin;
  const nextGradeMax = patch.gradeMax ?? existing.gradeMax;
  if (nextGradeMin > nextGradeMax) {
    throw new Error('最低年级不能大于最高年级');
  }
  db.update(subjectsTable)
    .set({
      name: patch.name ?? existing.name,
      description: patch.description ?? existing.description,
      sortOrder: patch.sortOrder ?? existing.sortOrder,
      enabled: patch.enabled === undefined ? existing.enabled : patch.enabled ? 1 : 0,
      gradeMin: nextGradeMin,
      gradeMax: nextGradeMax,
      updatedAt: now,
    })
    .where(eq(subjectsTable.code, code))
    .run();
  return listSubjects(db).find((s) => s.code === code) ?? null;
}

export function updateModule(db: Db, code: string, patch: ModuleUpdateInput): ModuleMeta | null {
  const existing = db.select().from(modulesTable).where(eq(modulesTable.code, code)).all()[0];
  if (!existing) return null;
  const now = new Date().toISOString();
  db.update(modulesTable)
    .set({
      name: patch.name ?? existing.name,
      description: patch.description ?? existing.description,
      sortOrder: patch.sortOrder ?? existing.sortOrder,
      enabled: patch.enabled === undefined ? existing.enabled : patch.enabled ? 1 : 0,
      gradeBands: patch.gradeBands ? JSON.stringify(patch.gradeBands) : existing.gradeBands,
      updatedAt: now,
    })
    .where(eq(modulesTable.code, code))
    .run();
  return listModules(db).find((m) => m.code === code) ?? null;
}

/**
 * 种子导入与老库平滑补齐：
 * 1. subjects / modules 按 code 幂等补齐（不覆盖管理员修改）；
 * 2. questions 按 bank 幂等补齐：老库已有的 earth/world/cosmos 不被覆盖，
 *    新增学科题库自动导入；已有题库按题目 ID 补齐扩充的新题，不覆盖管理员修改。
 */
export function seedIfEmpty(db: Db): boolean {
  const now = new Date().toISOString();
  let insertedAny = false;

  db.transaction((tx) => {
    const existingSubjectCodes = new Set(
      tx
        .select()
        .from(subjectsTable)
        .all()
        .map((s) => s.code),
    );
    for (const sub of DEFAULT_SUBJECTS) {
      if (existingSubjectCodes.has(sub.code)) continue;
      tx.insert(subjectsTable)
        .values({
          id: sub.id,
          code: sub.code,
          name: sub.name,
          description: sub.description,
          icon: sub.icon,
          colorToken: sub.colorToken,
          sortOrder: sub.sortOrder,
          enabled: sub.enabled ? 1 : 0,
          gradeMin: sub.gradeMin,
          gradeMax: sub.gradeMax,
          updatedAt: now,
        })
        .run();
      insertedAny = true;
    }

    const existingModuleCodes = new Set(
      tx
        .select()
        .from(modulesTable)
        .all()
        .map((m) => m.code),
    );
    for (const mod of DEFAULT_MODULES) {
      if (existingModuleCodes.has(mod.code)) continue;
      tx.insert(modulesTable)
        .values({
          id: mod.id,
          subjectCode: mod.subjectCode,
          code: mod.code,
          name: mod.name,
          kind: mod.kind,
          bankId: mod.bankId,
          routePath: mod.routePath,
          description: mod.description,
          sortOrder: mod.sortOrder,
          enabled: mod.enabled ? 1 : 0,
          gradeBands: JSON.stringify(mod.gradeBands),
          updatedAt: now,
        })
        .run();
      insertedAny = true;
    }

    const existingRows = tx.select().from(questions).all();
    const seen = new Set(existingRows.map((r) => r.id));

    // 老库既有题目回填 subject_code / module_code，保证索引一致
    for (const row of existingRows) {
      const bank = row.bank as BankId;
      const expectedSub = BANK_TO_SUBJECT[bank];
      if (expectedSub && (row.subjectCode !== expectedSub || !row.moduleCode)) {
        tx.update(questions)
          .set({ subjectCode: expectedSub, moduleCode: row.moduleCode || bank })
          .where(eq(questions.id, row.id))
          .run();
      }
    }

    let insertedQuestions = 0;
    for (const bank of BANK_IDS) {
      // 已有题库也按 ID 补齐新增题目（扩题），不覆盖管理员已修改的题目。
      for (const q of QUIZ_BANKS[bank]) {
        if (seen.has(q.id)) continue;
        const parsed = QuizQuestionSchema.parse(q);
        if (seen.has(parsed.id)) throw new Error(`种子题 ID 重复: ${parsed.id}`);
        seen.add(parsed.id);
        tx.insert(questions)
          .values({
            id: parsed.id,
            bank: parsed.bank,
            subjectCode: parsed.subjectCode ?? BANK_TO_SUBJECT[parsed.bank],
            moduleCode: parsed.moduleCode ?? parsed.bank,
            tier: parsed.tier,
            gradeBands: JSON.stringify(parsed.gradeBands ?? ['low', 'mid', 'high', 'junior']),
            status: parsed.status ?? 'published',
            payload: JSON.stringify(parsed),
            updatedAt: now,
          })
          .run();
        insertedQuestions += 1;
        insertedAny = true;
      }
    }

    const metaRow = tx.select().from(contentMeta).all()[0];
    if (!metaRow) {
      tx.insert(contentMeta).values({ id: 1, version: CONTENT_VERSION }).run();
    } else if (insertedQuestions > 0) {
      const next = Math.max(metaRow.version + 1, CONTENT_VERSION);
      tx.update(contentMeta).set({ version: next }).where(eq(contentMeta.id, 1)).run();
    }

    if (insertedQuestions > 0) {
      tx.insert(auditLog)
        .values({
          action: 'seed',
          bank: null,
          questionId: null,
          detail: `种子导入 ${insertedQuestions} 题`,
          createdAt: now,
        })
        .run();
    }
  });

  return insertedAny;
}

export function getQuestion(db: Db, id: string): QuizQuestion | null {
  const row = db.select().from(questions).where(eq(questions.id, id)).all()[0];
  return row ? hydrateQuestion(row) : null;
}

export function upsertQuestion(db: Db, q: QuizQuestion): void {
  const normalized = QuizQuestionSchema.parse({
    ...q,
    subjectCode: q.subjectCode ?? BANK_TO_SUBJECT[q.bank],
    moduleCode: q.moduleCode ?? q.bank,
    status: q.status ?? 'published',
  });
  const now = new Date().toISOString();
  const gradeBandsJson = JSON.stringify(normalized.gradeBands ?? ['low', 'mid', 'high', 'junior']);
  db.insert(questions)
    .values({
      id: normalized.id,
      bank: normalized.bank,
      subjectCode: normalized.subjectCode ?? BANK_TO_SUBJECT[normalized.bank],
      moduleCode: normalized.moduleCode ?? normalized.bank,
      tier: normalized.tier,
      gradeBands: gradeBandsJson,
      status: normalized.status,
      payload: JSON.stringify(normalized),
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: questions.id,
      set: {
        bank: normalized.bank,
        subjectCode: normalized.subjectCode ?? BANK_TO_SUBJECT[normalized.bank],
        moduleCode: normalized.moduleCode ?? normalized.bank,
        tier: normalized.tier,
        gradeBands: gradeBandsJson,
        status: normalized.status,
        payload: JSON.stringify(normalized),
        updatedAt: now,
      },
    })
    .run();
}

export function deleteQuestion(db: Db, id: string): boolean {
  const result = db.delete(questions).where(eq(questions.id, id)).run();
  return result.changes > 0;
}

export function writeAudit(
  db: Db,
  action: AuditAction,
  bank: BankId | null,
  questionId: string | null,
  detail: string,
): void {
  db.insert(auditLog)
    .values({
      action,
      bank,
      questionId,
      detail,
      createdAt: new Date().toISOString(),
    })
    .run();
}

export function listAudit(db: Db, limit = 100) {
  return db
    .select()
    .from(auditLog)
    .all()
    .sort((a, b) => b.id - a.id)
    .slice(0, limit);
}

export function getAdminDashboard(db: Db): AdminDashboard {
  const sql = rawSqlite(db);
  const banks = allBanks(db, { includeDrafts: true });
  const allQuestions = Object.values(banks).flat();
  const publishedQuestions = allQuestions.filter((q) => q.status === 'published').length;
  const draftQuestions = allQuestions.length - publishedQuestions;

  const taxonomy = getTaxonomy(db, { includeDisabled: true, includeDrafts: true });
  const subjectStats = taxonomy.map((sub) => {
    const subQuestions = allQuestions.filter((q) => (q.subjectCode ?? BANK_TO_SUBJECT[q.bank]) === sub.code);
    const pub = subQuestions.filter((q) => q.status === 'published').length;
    return {
      code: sub.code,
      name: sub.name,
      enabled: sub.enabled,
      moduleCount: sub.modules.length,
      questionCount: subQuestions.length,
      publishedCount: pub,
      draftCount: subQuestions.length - pub,
    };
  });

  const gradeBandStats = GRADE_BANDS.map((band: GradeBand) => ({
    band,
    label: GRADE_BAND_LABELS[band],
    questionCount: allQuestions.filter((q) => (q.gradeBands ?? []).includes(band)).length,
  }));

  const parentAccountCount = (sql.prepare('SELECT COUNT(*) AS c FROM parent_accounts').get() as { c: number }).c;
  const studentProfileCount = (sql.prepare('SELECT COUNT(*) AS c FROM student_profiles').get() as { c: number }).c;
  const gradeRows = sql
    .prepare('SELECT grade, COUNT(*) AS count FROM student_profiles GROUP BY grade ORDER BY grade')
    .all() as Array<{ grade: number; count: number }>;
  const aggRow = sql
    .prepare(
      'SELECT COALESCE(SUM(completed), 0) AS completed, COALESCE(SUM(minutes), 0) AS minutes FROM plan_aggregates',
    )
    .get() as { completed: number; minutes: number };

  return {
    contentVersion: contentVersion(db),
    totalQuestions: allQuestions.length,
    publishedQuestions,
    draftQuestions,
    subjectStats,
    gradeBandStats,
    userStats: {
      parentAccountCount,
      studentProfileCount,
      gradeDistribution: gradeRows.filter((r) => r.grade >= 1 && r.grade <= 9),
      totalCompleted: aggRow.completed,
      totalMinutes: aggRow.minutes,
    },
    recentAudit: listAudit(db, 10) as AdminDashboard['recentAudit'],
  };
}

export function rawSqlite(db: Db) {
  return (db as unknown as { $client: Database.Database }).$client;
}
