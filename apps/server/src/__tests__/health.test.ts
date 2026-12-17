import { describe, expect, it } from 'vitest';
import { HealthSchema } from '@starsprout/shared';
import { createApp } from '../app';

describe('server health', () => {
  it('GET /api/health returns contract-valid body', async () => {
    const app = createApp({ contentVersion: () => 3 });
    const res = await app.request('/api/health');
    expect(res.status).toBe(200);
    const body = HealthSchema.parse(await res.json());
    expect(body).toEqual({ ok: true, service: 'starsprout-server', contentVersion: 3 });
  });

  it('unknown route returns api error shape', async () => {
    const app = createApp({ contentVersion: () => 0 });
    const res = await app.request('/api/nope');
    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe('not_found');
  });
});
