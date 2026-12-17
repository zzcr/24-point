import { describe, expect, it } from 'vitest';
import { BankPayloadSchema, ContentVersionSchema, HealthSchema } from '@starsprout/shared';
import { createMockApp } from '../index';

describe('mock adapter', () => {
  const app = createMockApp();

  it('health and version match contract', async () => {
    const health = HealthSchema.parse(await (await app.request('/api/health')).json());
    expect(health.service).toBe('starsprout-mock');
    const version = ContentVersionSchema.parse(await (await app.request('/api/content/version')).json());
    expect(version.banks.map((b) => b.questionCount)).toEqual([48, 52, 48]);
  });

  it('serves each bank payload', async () => {
    for (const bank of ['earth', 'world', 'cosmos'] as const) {
      const payload = BankPayloadSchema.parse(await (await app.request(`/api/banks/${bank}`)).json());
      expect(payload.bank).toBe(bank);
      expect(payload.questions.every((q) => q.bank === bank)).toBe(true);
    }
  });

  it('404s unknown bank', async () => {
    expect((await app.request('/api/banks/nope')).status).toBe(404);
  });
});
