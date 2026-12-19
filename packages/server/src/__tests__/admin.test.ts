import { describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { hashPassword } from '../auth';
import { openDb, seedIfEmpty } from '../db';

function setup() {
  const { db } = openDb(':memory:');
  seedIfEmpty(db);
  return createApp({
    db,
    adminPasswordHash: hashPassword('correct-horse-battery'),
    sessionSecret: 'test-secret-at-least-16-chars',
  });
}

async function login(app: ReturnType<typeof setup>, password = 'correct-horse-battery', username = 'admin') {
  return app.request('/api/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
}

describe('admin auth + CRUD + audit', () => {
  it('rejects unauthenticated admin calls', async () => {
    const app = setup();
    expect((await app.request('/api/admin/me')).status).toBe(401);
    expect((await app.request('/api/admin/audit')).status).toBe(401);
    const create = await app.request('/api/admin/banks/earth/questions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}',
    });
    expect(create.status).toBe(401);
  });

  it('rejects wrong credentials and rate-limits after 5 failures', async () => {
    const app = setup();
    expect((await login(app, 'correct-horse-battery', 'other')).status).toBe(401);
    for (let i = 0; i < 4; i += 1) {
      expect((await login(app, 'wrong-password')).status).toBe(401);
    }
    expect((await login(app)).status).toBe(429);
  });

  it('supports built-in super admin account admin/admin', async () => {
    const { db } = openDb(':memory:');
    seedIfEmpty(db);
    const app = createApp({
      db,
      adminUsername: 'admin',
      adminPassword: 'admin',
      sessionSecret: 'test-secret-at-least-16-chars',
    });
    expect((await login(app as never, 'admin', 'admin')).status).toBe(200);
    expect((await login(app as never, 'wrong', 'admin')).status).toBe(401);
  });

  it('full CRUD flow bumps version and writes audit', async () => {
    const app = setup();
    const loginRes = await login(app);
    expect(loginRes.status).toBe(200);
    const cookie = loginRes.headers.get('set-cookie')!.split(';')[0]!;
    const headers = { 'content-type': 'application/json', cookie };

    const before = await (await app.request('/api/banks/earth')).json();
    const created = await app.request('/api/admin/banks/earth/questions', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        tier: 'starter',
        kind: 'daynight',
        prompt: '新题：地球自转一圈多久？',
        options: ['12 小时', '24 小时', '30 天', '365 天'],
        correctIndex: 1,
        hint: '想想一天',
        explanation: '约 24 小时',
        extra: { demoPreset: { mode: 'daynight' } },
      }),
    });
    expect(created.status).toBe(201);
    const { question, version } = await created.json();
    expect(version).toBe(before.version + 1);

    const updated = await app.request(`/api/admin/banks/earth/questions/${question.id}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        tier: 'medium',
        kind: 'daynight',
        prompt: '改过的题干',
        options: ['a', 'b', 'c', 'd'],
        correctIndex: 0,
        hint: 'h',
        explanation: 'e',
        extra: {},
      }),
    });
    expect(updated.status).toBe(200);

    const invalid = await app.request('/api/admin/banks/earth/questions', {
      method: 'POST',
      headers,
      body: JSON.stringify({ prompt: '缺字段' }),
    });
    expect(invalid.status).toBe(400);

    const removed = await app.request(`/api/admin/banks/earth/questions/${question.id}`, {
      method: 'DELETE',
      headers,
    });
    expect(removed.status).toBe(200);
    const after = await (await app.request('/api/banks/earth')).json();
    expect(after.questions).toHaveLength(before.questions.length);
    expect(after.version).toBe(before.version + 3);

    const audit = await (await app.request('/api/admin/audit', { headers })).json();
    const actions = audit.map((entry: { action: string }) => entry.action);
    expect(actions).toContain('login');
    expect(actions).toContain('create');
    expect(actions).toContain('update');
    expect(actions).toContain('delete');
  });

  it('unconfigured admin returns 503, public API still works', async () => {
    const { db } = openDb(':memory:');
    seedIfEmpty(db);
    const app = createApp({ db });
    expect((await login(app as never)).status).toBe(503);
    expect((await app.request('/api/banks/earth')).status).toBe(200);
  });
});
