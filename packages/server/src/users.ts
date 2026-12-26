import { Hono, type Context, type Next } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import {
  AccountSessionSchema, ParentLoginInputSchema, ParentRegisterInputSchema,
  SemesterPlanSchema, StudentProfileInputSchema, StudentProfileSchema, SyncPayloadSchema,
} from '@starsprout/shared';
import { LoginRateLimiter, hashPassword, verifyPassword } from './auth';
import { rawSqlite, type Db } from './db';

/** 家长账号体系（仅 api 模式）：儿童不注册，监护人同意落库，会话可撤销。 */
const COOKIE = 'starsprout_user_session';
const TTL = 30 * 24 * 3600 * 1000;
const hashToken = (t: string) => createHash('sha256').update(t).digest('hex');

export function createUsersApp(deps: { db: Db; secureCookies: boolean }) {
  const app = new Hono();
  const sql = rawSqlite(deps.db);
  const limiter = new LoginRateLimiter();
  const ip = (c: Context) => c.req.header('x-forwarded-for')?.split(',')[0]?.trim() || 'local';

  function profiles(accountId: string) {
    return (sql.prepare('SELECT * FROM student_profiles WHERE account_id=? ORDER BY created_at').all(accountId) as any[])
      .map((r) => StudentProfileSchema.parse({
        id: r.id, accountId: r.account_id, nickname: r.nickname, avatarId: r.avatar_id,
        grade: r.grade, createdAt: r.created_at, updatedAt: r.updated_at, version: r.version,
      }));
  }
  function sessionPayload(accountId: string) {
    const acc = sql.prepare('SELECT * FROM parent_accounts WHERE id=?').get(accountId) as any;
    const list = profiles(accountId);
    return AccountSessionSchema.parse({
      kind: 'parent', accountId, email: acc.email, profiles: list,
      activeProfileId: list[0]?.id ?? null,
    });
  }
  function startSession(c: Context, accountId: string) {
    const token = randomBytes(32).toString('base64url');
    const now = new Date();
    sql.prepare('INSERT INTO user_sessions (id,account_id,expires_at,created_at) VALUES (?,?,?,?)')
      .run(hashToken(token), accountId, new Date(now.getTime() + TTL).toISOString(), now.toISOString());
    setCookie(c, COOKIE, token, { httpOnly: true, sameSite: 'Lax', secure: deps.secureCookies, path: '/', maxAge: TTL / 1000 });
  }
  function currentAccount(c: Context): string | null {
    const token = getCookie(c, COOKIE); if (!token) return null;
    const row = sql.prepare('SELECT * FROM user_sessions WHERE id=?').get(hashToken(token)) as any;
    if (!row || new Date(row.expires_at).getTime() < Date.now()) return null;
    return row.account_id as string;
  }
  async function requireUser(c: Context, next: Next) {
    const accountId = currentAccount(c);
    if (!accountId) return c.json({ error: { code: 'unauthorized', message: '请先登录' } }, 401);
    c.set('accountId' as never, accountId as never);
    await next();
  }
  const accountOf = (c: Context) => c.get('accountId' as never) as unknown as string;

  app.post('/api/auth/register', async (c) => {
    const parsed = ParentRegisterInputSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: { code: 'invalid_input', message: '请检查邮箱、密码与监护人同意' } }, 400);
    const { email, password, consentVersion, nickname, grade } = parsed.data;
    if (sql.prepare('SELECT id FROM parent_accounts WHERE email=?').get(email)) {
      return c.json({ error: { code: 'email_taken', message: '该邮箱已注册，请直接登录' } }, 409);
    }
    const now = new Date().toISOString(); const accountId = randomUUID();
    sql.transaction(() => {
      sql.prepare('INSERT INTO parent_accounts VALUES (?,?,?,?,?,?)')
        .run(accountId, email, hashPassword(password), consentVersion, now, now);
      sql.prepare('INSERT INTO student_profiles VALUES (?,?,?,?,?,?,?,?)')
        .run(randomUUID(), accountId, nickname, 'sprout', grade, 1, now, now);
    })();
    startSession(c, accountId);
    return c.json(sessionPayload(accountId), 201);
  });

  app.post('/api/auth/login', async (c) => {
    const parsed = ParentLoginInputSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: { code: 'invalid_input', message: '请检查邮箱与密码' } }, 400);
    const key = `${ip(c)}:${parsed.data.email}`;
    if (limiter.isLocked(key)) return c.json({ error: { code: 'rate_limited', message: '尝试太多次，请 15 分钟后再试' } }, 429);
    const acc = sql.prepare('SELECT * FROM parent_accounts WHERE email=?').get(parsed.data.email) as any;
    if (!acc || !verifyPassword(parsed.data.password, acc.password_hash)) {
      limiter.recordFailure(key);
      return c.json({ error: { code: 'invalid_credentials', message: '邮箱或密码不正确' } }, 401);
    }
    limiter.recordSuccess(key);
    startSession(c, acc.id);
    return c.json(sessionPayload(acc.id));
  });

  app.post('/api/auth/logout', (c) => {
    const token = getCookie(c, COOKIE);
    if (token) sql.prepare('DELETE FROM user_sessions WHERE id=?').run(hashToken(token));
    deleteCookie(c, COOKIE, { path: '/' });
    return c.json({ ok: true });
  });

  app.get('/api/auth/me', requireUser, (c) => c.json(sessionPayload(accountOf(c))));

  app.post('/api/profiles', requireUser, async (c) => {
    const parsed = StudentProfileInputSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: { code: 'invalid_input', message: '请检查昵称与年级' } }, 400);
    const accountId = accountOf(c);
    if (profiles(accountId).length >= 3) return c.json({ error: { code: 'profile_limit', message: '每账号最多 3 个孩子档案' } }, 409);
    const now = new Date().toISOString(); const id = randomUUID();
    sql.prepare('INSERT INTO student_profiles VALUES (?,?,?,?,?,?,?,?)')
      .run(id, accountId, parsed.data.nickname, parsed.data.avatarId, parsed.data.grade, 1, now, now);
    return c.json(sessionPayload(accountId), 201);
  });

  app.put('/api/profiles/:id', requireUser, async (c) => {
    const parsed = StudentProfileInputSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: { code: 'invalid_input', message: '请检查昵称与年级' } }, 400);
    const r = sql.prepare('UPDATE student_profiles SET nickname=?,grade=?,avatar_id=?,version=version+1,updated_at=? WHERE id=? AND account_id=?')
      .run(parsed.data.nickname, parsed.data.grade, parsed.data.avatarId, new Date().toISOString(), c.req.param('id'), accountOf(c));
    if (!r.changes) return c.json({ error: { code: 'not_found', message: '档案不存在' } }, 404);
    return c.json(sessionPayload(accountOf(c)));
  });

  app.delete('/api/profiles/:id', requireUser, (c) => {
    const id = c.req.param('id');
    const own = sql.prepare('SELECT id FROM student_profiles WHERE id=? AND account_id=?').get(id, accountOf(c));
    if (!own) return c.json({ error: { code: 'not_found', message: '档案不存在' } }, 404);
    sql.transaction(() => {
      sql.prepare('DELETE FROM semester_plans WHERE student_id=?').run(id);
      sql.prepare('DELETE FROM plan_aggregates WHERE student_id=?').run(id);
      sql.prepare('DELETE FROM sync_aggregate_shards WHERE student_id=?').run(id);
      sql.prepare('DELETE FROM sync_state WHERE student_id=?').run(id);
      sql.prepare('DELETE FROM sync_review_items WHERE student_id=?').run(id);
      sql.prepare('DELETE FROM student_profiles WHERE id=?').run(id);
    })();
    return c.json(sessionPayload(accountOf(c)));
  });

  app.delete('/api/auth/account', requireUser, (c) => {
    const accountId = accountOf(c);
    sql.transaction(() => {
      for (const p of profiles(accountId)) {
        sql.prepare('DELETE FROM semester_plans WHERE student_id=?').run(p.id);
        sql.prepare('DELETE FROM plan_aggregates WHERE student_id=?').run(p.id);
        sql.prepare('DELETE FROM sync_aggregate_shards WHERE student_id=?').run(p.id);
        sql.prepare('DELETE FROM sync_state WHERE student_id=?').run(p.id);
        sql.prepare('DELETE FROM sync_review_items WHERE student_id=?').run(p.id);
      }
      sql.prepare('DELETE FROM student_profiles WHERE account_id=?').run(accountId);
      sql.prepare('DELETE FROM user_sessions WHERE account_id=?').run(accountId);
      sql.prepare('DELETE FROM parent_accounts WHERE id=?').run(accountId);
    })();
    deleteCookie(c, COOKIE, { path: '/' });
    return c.json({ ok: true });
  });


  // ---- 档案/计划/聚合同步：只同步聚合，单局进度永不上云；乐观锁冲突 409 ----
  const hashJson = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex');
  function syncAggregates(pid: string) {
    return (sql.prepare(`SELECT date,module,SUM(completed) AS completed,SUM(mastered) AS mastered,SUM(minutes) AS minutes
      FROM sync_aggregate_shards WHERE student_id=? GROUP BY date,module ORDER BY date,module`).all(pid) as any[])
      .map((r) => ({ date: r.date, module: r.module, completedCount: r.completed, masteredCount: r.mastered, minutes: r.minutes, deviceId: 'merged' }));
  }
  function syncPayloadOf(pid: string, own: any) {
    const planRow = sql.prepare('SELECT payload FROM semester_plans WHERE student_id=?').get(pid) as any;
    return SyncPayloadSchema.parse({
      profile: StudentProfileSchema.parse({ id: own.id, accountId: own.account_id, nickname: own.nickname, avatarId: own.avatar_id, grade: own.grade, createdAt: own.created_at, updatedAt: own.updated_at, version: own.version }),
      plan: planRow ? SemesterPlanSchema.parse(JSON.parse(planRow.payload)) : null,
      aggregates: syncAggregates(pid),
      reviewItems: (sql.prepare('SELECT * FROM sync_review_items WHERE student_id=? ORDER BY item_id,kind').all(pid) as any[])
        .map((r) => ({ id: r.item_id, kind: r.kind, status: r.status, updatedAt: r.updated_at, removedAt: r.removed_at })),
    });
  }
  app.get('/api/sync/:profileId', requireUser, (c) => {
    const pid = c.req.param('profileId') ?? '';
    const own = sql.prepare('SELECT * FROM student_profiles WHERE id=? AND account_id=?').get(pid, accountOf(c)) as any;
    if (!own) return c.json({ error: { code: 'not_found', message: '档案不存在' } }, 404);
    return c.json(syncPayloadOf(pid, own));
  });

  app.put('/api/sync/:profileId', requireUser, async (c) => {
    const pid = c.req.param('profileId') ?? '';
    const own = sql.prepare('SELECT * FROM student_profiles WHERE id=? AND account_id=?').get(pid, accountOf(c)) as any;
    if (!own) return c.json({ error: { code: 'not_found', message: '档案不存在' } }, 404);
    const parsed = SyncPayloadSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success || parsed.data.profile.id !== pid) return c.json({ error: { code: 'invalid_input', message: '同步数据格式不正确' } }, 400);
    const { profile, plan, aggregates, payloadHash, reviewItems } = parsed.data;
    const state = sql.prepare('SELECT * FROM sync_state WHERE student_id=?').get(pid) as any;
    // 幂等：同载荷哈希重复提交（断网重试）直接成功，不产生重复版本。
    if (payloadHash && state?.payload_hash === payloadHash) {
      return c.json({ ok: true, version: own.version, idempotent: true });
    }
    if (profile.version < own.version) {
      return c.json({ error: { code: 'version_conflict', message: '云端有更新的档案，请先拉取再同步', cloud: syncPayloadOf(pid, own) } }, 409);
    }
    const planHash = plan ? hashJson({ ...plan, studentId: pid }) : null;
    if (plan && state && plan.version < state.plan_version) {
      return c.json({ error: { code: 'version_conflict', message: '云端有更新的计划，请先拉取再同步', cloud: syncPayloadOf(pid, own) } }, 409);
    }
    if (plan && state?.plan_hash && plan.version === state.plan_version && planHash !== state.plan_hash) {
      return c.json({ error: { code: 'version_conflict', message: '两台设备都改了计划，请先拉取再同步', cloud: syncPayloadOf(pid, own) } }, 409);
    }
    const now = new Date().toISOString();
    const profileChanged = profile.nickname !== own.nickname || profile.grade !== own.grade || profile.avatarId !== own.avatar_id;
    const nextVersion = profile.version > own.version ? profile.version : profileChanged ? own.version + 1 : own.version;
    sql.transaction(() => {
      sql.prepare('UPDATE student_profiles SET nickname=?,grade=?,avatar_id=?,version=?,updated_at=? WHERE id=?')
        .run(profile.nickname, profile.grade, profile.avatarId, nextVersion, profileChanged ? now : own.updated_at, pid);
      if (plan) {
        sql.prepare('INSERT INTO semester_plans VALUES (?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload,version=excluded.version,updated_at=excluded.updated_at')
          .run(plan.id, pid, JSON.stringify({ ...plan, studentId: pid }), plan.version, now);
      }
      for (const a of aggregates) {
        // 设备分片：同一设备取大（累计快照幂等），跨设备读取求和不丢数。
        sql.prepare(`INSERT INTO sync_aggregate_shards VALUES (?,?,?,?,?,?,?)
          ON CONFLICT(student_id,date,module,device_id) DO UPDATE SET
          completed=MAX(completed,excluded.completed), mastered=MAX(mastered,excluded.mastered), minutes=MAX(minutes,excluded.minutes)`)
          .run(pid, a.date, a.module, a.deviceId ?? parsed.data.deviceId ?? 'legacy', a.completedCount, a.masteredCount, a.minutes);
        sql.prepare(`INSERT INTO plan_aggregates VALUES (?,?,?,?,?,?)
          ON CONFLICT(student_id,date,module) DO UPDATE SET
          completed=MAX(completed,excluded.completed), mastered=MAX(mastered,excluded.mastered), minutes=MAX(minutes,excluded.minutes)`)
          .run(pid, a.date, a.module, a.completedCount, a.masteredCount, a.minutes);
      }
      for (const item of reviewItems) {
        // 集合并集 + 删除墓碑：新者胜，墓碑不被旧 active 复活。
        sql.prepare(`INSERT INTO sync_review_items VALUES (?,?,?,?,?,?)
          ON CONFLICT(student_id,item_id,kind) DO UPDATE SET
          status=excluded.status, updated_at=excluded.updated_at, removed_at=excluded.removed_at
          WHERE excluded.updated_at >= sync_review_items.updated_at`)
          .run(pid, item.id, item.kind, item.status, item.updatedAt, item.removedAt);
      }
      sql.prepare(`INSERT INTO sync_state VALUES (?,?,?,?,?)
        ON CONFLICT(student_id) DO UPDATE SET payload_hash=excluded.payload_hash,
        plan_hash=COALESCE(excluded.plan_hash,plan_hash), plan_version=MAX(plan_version,excluded.plan_version), updated_at=excluded.updated_at`)
        .run(pid, payloadHash ?? null, planHash, plan?.version ?? state?.plan_version ?? 0, now);
    })();
    return c.json({
      ok: true, version: nextVersion, planVersion: plan?.version ?? state?.plan_version ?? 0,
      reviewItems: (sql.prepare('SELECT * FROM sync_review_items WHERE student_id=? ORDER BY item_id,kind').all(pid) as any[])
        .map((r) => ({ id: r.item_id, kind: r.kind, status: r.status, updatedAt: r.updated_at, removedAt: r.removed_at })),
    });
  });

  return app;
}
