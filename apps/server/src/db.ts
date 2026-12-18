import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { eq } from 'drizzle-orm';
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { CONTENT_VERSION, QUIZ_BANKS } from '@starsprout/content';
import { QuizQuestionSchema, type BankId, type QuizQuestion } from '@starsprout/shared';

/**
 * SQLite + Drizzle。schema 避免 SQLite 专有写法，账号/同步期可切 Postgres。
 * 题目以契约 JSON payload 存储 + bank/tier 索引列；内容版本单行计数，
 * admin 每次改题递增，前端按版本感知更新。
 */
export const questions = sqliteTable('questions', {
  id: text('id').primaryKey(),
  bank: text('bank').notNull(),
  tier: text('tier').notNull(),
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

export function openDb(path: string): { db: Db; sqlite: Database.Database } {
  const sqlite = new Database(path);
  sqlite.pragma('journal_mode = WAL');
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS questions (
      id TEXT PRIMARY KEY, bank TEXT NOT NULL, tier TEXT NOT NULL,
      payload TEXT NOT NULL, updated_at TEXT NOT NULL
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
    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT, action TEXT NOT NULL, bank TEXT,
      question_id TEXT, detail TEXT NOT NULL, created_at TEXT NOT NULL
    );
  `);
  return { db: drizzle(sqlite), sqlite };
}

export function contentVersion(db: Db): number {
  const row = db.select().from(contentMeta).all()[0];
  return row?.version ?? 0;
}

export function bumpContentVersion(db: Db): number {
  const next = contentVersion(db) + 1;
  db.insert(contentMeta).values({ id: 1, version: next })
    .onConflictDoUpdate({ target: contentMeta.id, set: { version: next } }).run();
  return next;
}

export function listQuestions(db: Db, bank: BankId): QuizQuestion[] {
  return db.select().from(questions).all()
    .filter((row) => row.bank === bank)
    .map((row) => QuizQuestionSchema.parse(JSON.parse(row.payload)));
}

export function allBanks(db: Db): Record<BankId, QuizQuestion[]> {
  return {
    earth: listQuestions(db, 'earth'),
    world: listQuestions(db, 'world'),
    cosmos: listQuestions(db, 'cosmos'),
  };
}

/**
 * 种子导入：库为空时从 packages/content 导入三套题库（只搬运不改字），
 * 全量契约校验 + ID 唯一断言；已有数据时不覆盖 admin 改动。
 */
export function seedIfEmpty(db: Db): boolean {
  const existing = db.select().from(questions).all();
  if (existing.length > 0) return false;
  const now = new Date().toISOString();
  const seen = new Set<string>();
  db.transaction((tx) => {
    for (const bank of Object.keys(QUIZ_BANKS) as BankId[]) {
      for (const q of QUIZ_BANKS[bank]) {
        const parsed = QuizQuestionSchema.parse(q);
        if (seen.has(parsed.id)) throw new Error(`种子题 ID 重复: ${parsed.id}`);
        seen.add(parsed.id);
        tx.insert(questions).values({
          id: parsed.id, bank: parsed.bank, tier: parsed.tier,
          payload: JSON.stringify(parsed), updatedAt: now,
        }).run();
      }
    }
    tx.insert(contentMeta).values({ id: 1, version: CONTENT_VERSION })
      .onConflictDoUpdate({ target: contentMeta.id, set: { version: CONTENT_VERSION } }).run();
    tx.insert(auditLog).values({
      action: 'seed', bank: null, questionId: null,
      detail: `种子导入 ${seen.size} 题`, createdAt: now,
    }).run();
  });
  return true;
}

export function getQuestion(db: Db, id: string): QuizQuestion | null {
  const row = db.select().from(questions).all().find((r) => r.id === id);
  return row ? QuizQuestionSchema.parse(JSON.parse(row.payload)) : null;
}

export function upsertQuestion(db: Db, q: QuizQuestion): void {
  db.insert(questions).values({
    id: q.id, bank: q.bank, tier: q.tier,
    payload: JSON.stringify(q), updatedAt: new Date().toISOString(),
  }).onConflictDoUpdate({
    target: questions.id,
    set: { bank: q.bank, tier: q.tier, payload: JSON.stringify(q), updatedAt: new Date().toISOString() },
  }).run();
}

export function deleteQuestion(db: Db, id: string): boolean {
  const result = db.delete(questions).where(eq(questions.id, id)).run();
  return result.changes > 0;
}

export function writeAudit(
  db: Db,
  action: 'create' | 'update' | 'delete' | 'login' | 'seed',
  bank: BankId | null,
  questionId: string | null,
  detail: string,
): void {
  db.insert(auditLog).values({
    action, bank, questionId, detail, createdAt: new Date().toISOString(),
  }).run();
}

export function listAudit(db: Db, limit = 100) {
  return db.select().from(auditLog).all()
    .sort((a, b) => b.id - a.id)
    .slice(0, limit);
}

export function rawSqlite(db: Db) { return (db as unknown as { $client: Database.Database }).$client; }
