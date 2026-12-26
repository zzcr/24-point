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
describe('sync', () => {
  it('guest convert upload, aggregate merge max, version conflict 409', async () => {
    const app = setup();
    const reg = await post(app, '/api/auth/register', { email:'s@b.co', password:'12345678', guardianConsent:true, consentVersion:'v1', nickname:'小星芽', grade:3 });
    const cookie = reg.headers.get('set-cookie')!.split(';')[0]!;
    const me = await (await app.request('/api/auth/me', { headers:{cookie} })).json();
    const pid = me.profiles[0].id;
    const payload = { profile: me.profiles[0], plan: { id:'plan-local', studentId: pid, termLabel:'2026 秋季学期', startDate:'2026-09-01', endDate:'2027-01-31', goals:[], weekly:{sessionsPerWeek:3,minutesPerSession:20,focusModules:[]}, createdAt:'', updatedAt:'', version:1 }, aggregates:[{date:'2026-12-18',module:'math24',completedCount:5,masteredCount:3,minutes:20}] };
    const put = (body: unknown) => app.request(`/api/sync/${pid}`, { method:'PUT', headers:{'content-type':'application/json',cookie}, body: JSON.stringify(body) });
    expect((await put(payload)).status).toBe(200);
    const got = await (await app.request(`/api/sync/${pid}`, { headers:{cookie} })).json();
    expect(got.plan.termLabel).toContain('秋季'); expect(got.aggregates[0].completedCount).toBe(5);
    // older aggregate does not regress (merge max)
    await put({ ...payload, aggregates:[{date:'2026-12-18',module:'math24',completedCount:2,masteredCount:1,minutes:5}] });
    const got2 = await (await app.request(`/api/sync/${pid}`, { headers:{cookie} })).json();
    expect(got2.aggregates[0].completedCount).toBe(5);
    // stale profile version conflict after bump
    await put({ ...payload, profile: { ...me.profiles[0], version: 5 } });
    expect((await put(payload)).status).toBe(409);
    // 幂等：同 payloadHash 重试不产生重复版本
    const idem = { ...payload, profile: { ...me.profiles[0], version: 5, nickname: '新昵称' }, payloadHash: 'hash-1', deviceId: 'dev-a',
      aggregates: [{ date:'2026-12-19', module:'chemistry', completedCount: 8, masteredCount: 6, minutes: 10, deviceId: 'dev-a' }] };
    const first = await (await put(idem)).json();
    const second = await (await put(idem)).json();
    expect(second.idempotent).toBe(true); expect(second.version).toBe(first.version);
    // 设备分片：另一台设备同日同模块求和，不少计
    await put({ ...idem, profile: { ...idem.profile, version: first.version }, payloadHash: 'hash-2', deviceId: 'dev-b',
      aggregates: [{ date:'2026-12-19', module:'chemistry', completedCount: 4, masteredCount: 3, minutes: 5, deviceId: 'dev-b' }] });
    const got3 = await (await app.request(`/api/sync/${pid}`, { headers:{cookie} })).json();
    const chem = got3.aggregates.find((a: any) => a.module === 'chemistry');
    expect(chem.completedCount).toBe(12); expect(chem.masteredCount).toBe(9);
    // 计划同版本双改冲突 409 且带云端副本
    const conflict = await put({ ...idem, profile: { ...idem.profile, version: first.version }, payloadHash: 'hash-3', plan: { ...payload.plan, termLabel: '另一台改的计划' } });
    expect(conflict.status).toBe(409);
    expect((await conflict.json()).error.cloud.plan.termLabel).toContain('秋季');
    // 错题/收藏 id 并集 + 墓碑不复活
    const cur = await (await app.request(`/api/sync/${pid}`, { headers:{cookie} })).json();
    await put({ ...idem, profile: { ...idem.profile, version: cur.profile.version }, payloadHash: 'hash-4',
      reviewItems: [
        { id:'chemistry:c1', kind:'wrong', status:'active', updatedAt: 100, removedAt: null },
        { id:'math24:k1', kind:'favorite', status:'active', updatedAt: 100, removedAt: null },
      ] });
    await put({ ...idem, profile: { ...idem.profile, version: cur.profile.version }, payloadHash: 'hash-5',
      reviewItems: [{ id:'chemistry:c1', kind:'wrong', status:'removed', updatedAt: 200, removedAt: 200 }] });
    await put({ ...idem, profile: { ...idem.profile, version: cur.profile.version }, payloadHash: 'hash-6',
      reviewItems: [{ id:'chemistry:c1', kind:'wrong', status:'active', updatedAt: 100, removedAt: null }] });
    const got4 = await (await app.request(`/api/sync/${pid}`, { headers:{cookie} })).json();
    expect(got4.reviewItems).toHaveLength(2);
    expect(got4.reviewItems.find((i: any) => i.id === 'chemistry:c1').status).toBe('removed');
  });
});
