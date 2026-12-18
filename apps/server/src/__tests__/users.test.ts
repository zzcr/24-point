import { describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { openDb, seedIfEmpty } from '../db';
function setup() { const { db } = openDb(':memory:'); seedIfEmpty(db); return createApp({ db }); }
const post = (app: any, path: string, body: unknown, cookie = '') =>
  app.request(path, { method: 'POST', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify(body) });
describe('parent accounts', () => {
  it('register requires consent, login, profile limit, isolation, delete cascade', async () => {
    const app = setup();
    expect((await post(app, '/api/auth/register', { email:'a@b.co', password:'12345678', guardianConsent:false, consentVersion:'v1', nickname:'小星芽', grade:3 })).status).toBe(400);
    const reg = await post(app, '/api/auth/register', { email:'a@b.co', password:'12345678', guardianConsent:true, consentVersion:'2026-12-18-v1', nickname:'小星芽', grade:3 });
    expect(reg.status).toBe(201);
    const cookie = reg.headers.get('set-cookie')!.split(';')[0]!;
    const me = await (await app.request('/api/auth/me', { headers: { cookie } })).json();
    expect(me.profiles).toHaveLength(1); expect(me.profiles[0].grade).toBe(3);
    expect((await post(app, '/api/auth/login', { email:'a@b.co', password:'wrong-pass' })).status).toBe(401);
    // second account cannot touch first profile
    const reg2 = await post(app, '/api/auth/register', { email:'c@d.co', password:'12345678', guardianConsent:true, consentVersion:'v1', nickname:'小月亮', grade:5 });
    const cookie2 = reg2.headers.get('set-cookie')!.split(';')[0]!;
    const del = await app.request(`/api/profiles/${me.profiles[0].id}`, { method:'DELETE', headers:{ cookie: cookie2 } });
    expect(del.status).toBe(404);
    // profile limit 3
    await post(app, '/api/profiles', { nickname:'二宝', grade:2 }, cookie);
    await post(app, '/api/profiles', { nickname:'三宝', grade:6 }, cookie);
    expect((await post(app, '/api/profiles', { nickname:'四宝', grade:1 }, cookie)).status).toBe(409);
    // logout revokes, delete account cascades
    await post(app, '/api/auth/logout', {}, cookie);
    expect((await app.request('/api/auth/me', { headers: { cookie } })).status).toBe(401);
    const login = await post(app, '/api/auth/login', { email:'a@b.co', password:'12345678' });
    const cookie3 = login.headers.get('set-cookie')!.split(';')[0]!;
    expect((await app.request('/api/auth/account', { method:'DELETE', headers:{ cookie: cookie3 } })).status).toBe(200);
    expect((await post(app, '/api/auth/login', { email:'a@b.co', password:'12345678' })).status).toBe(401);
  });
});
