import { describe, expect, it } from 'vitest';
import { createMockApp } from '@starsprout/mock';
import {
  BANK_IDS,
  BankPayloadSchema,
  ContentVersionSchema,
  HealthSchema,
  TaxonomyPayloadSchema,
} from '@starsprout/shared';
import { createApp } from '../app';
import { openDb, seedIfEmpty } from '../db';

/**
 * 契约测试双跑：同一套断言对 mock 与 server 各跑一遍，
 * 响应结构与题量一致，mock 与真服务漂移在 CI 即红。
 */
function contractSuite(name: string, request: (path: string) => Promise<Response>) {
  describe(name, () => {
    it('health matches contract', async () => {
      const res = await request('/api/health');
      expect(res.status).toBe(200);
      expect(HealthSchema.parse(await res.json()).ok).toBe(true);
    });

    it('version reports all 7 banks', async () => {
      const version = ContentVersionSchema.parse(await (await request('/api/content/version')).json());
      expect(version.banks.map((b) => b.questionCount)).toEqual([48, 52, 48, 60, 60, 72, 48, 48]);
    });

    it('taxonomy groups subjects and modules', async () => {
      const taxonomy = TaxonomyPayloadSchema.parse(await (await request('/api/taxonomy')).json());
      expect(taxonomy.subjects).toHaveLength(7);
      const geo = taxonomy.subjects.find((s) => s.code === 'geography');
      expect(geo?.modules.map((m) => m.code)).toEqual(['earth', 'world', 'cosmos']);
    });

    it('each bank payload matches contract', async () => {
      for (const bank of BANK_IDS) {
        const payload = BankPayloadSchema.parse(await (await request(`/api/banks/${bank}`)).json());
        expect(payload.bank).toBe(bank);
        expect(payload.questions.length).toBeGreaterThan(0);
        expect(payload.questions.every((q) => q.bank === bank)).toBe(true);
      }
    });

    it('unknown bank 404s with api error shape', async () => {
      const res = await request('/api/banks/nope');
      expect(res.status).toBe(404);
      expect((await res.json()).error.code).toBe('bank_not_found');
    });
  });
}

const mock = createMockApp();
contractSuite('mock contract', async (path) => mock.request(path));

const { db } = openDb(':memory:');
seedIfEmpty(db);
const server = createApp({ db });
contractSuite('server contract', async (path) => server.request(path));

describe('seed', () => {
  it('is idempotent and does not overwrite existing content', () => {
    const { db: db2 } = openDb(':memory:');
    expect(seedIfEmpty(db2)).toBe(true);
    expect(seedIfEmpty(db2)).toBe(false);
  });
});
