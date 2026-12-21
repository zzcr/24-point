import { describe, expect, it } from 'vitest';
import {
  BANK_IDS,
  BankPayloadSchema,
  ContentVersionSchema,
  HealthSchema,
  TaxonomyPayloadSchema,
} from '@starsprout/shared';
import { createMockApp } from '../index';

describe('mock adapter', () => {
  const app = createMockApp();

  it('health, version and taxonomy match contract', async () => {
    const health = HealthSchema.parse(await (await app.request('/api/health')).json());
    expect(health.service).toBe('starsprout-mock');
    const version = ContentVersionSchema.parse(await (await app.request('/api/content/version')).json());
    expect(version.banks.map((b) => b.questionCount)).toEqual([48, 52, 48, 60, 60, 72, 48, 48]);
    const taxonomy = TaxonomyPayloadSchema.parse(await (await app.request('/api/taxonomy')).json());
    expect(taxonomy.subjects).toHaveLength(7);
    expect(taxonomy.subjects.find((s) => s.code === 'geography')?.modules.map((m) => m.code)).toEqual([
      'earth',
      'world',
      'cosmos',
    ]);
  });

  it('serves each bank payload', async () => {
    for (const bank of BANK_IDS) {
      const payload = BankPayloadSchema.parse(await (await app.request(`/api/banks/${bank}`)).json());
      expect(payload.bank).toBe(bank);
      expect(payload.questions.every((q) => q.bank === bank)).toBe(true);
    }
  });

  it('404s unknown bank', async () => {
    expect((await app.request('/api/banks/nope')).status).toBe(404);
  });
});
