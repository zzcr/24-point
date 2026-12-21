import {
  AdminDashboardSchema,
  AuditEntrySchema,
  BankPayloadSchema,
  TaxonomyPayloadSchema,
  type AdminDashboard,
  type AuditEntry,
  type BankId,
  type BankPayload,
  type ModuleUpdateInput,
  type QuizQuestionInput,
  type SubjectCode,
  type SubjectUpdateInput,
  type TaxonomyPayload,
} from '@starsprout/shared';
import { z } from 'zod';
import { request } from './client';

/**
 * 管理后台 API 客户端：路径与契约解析集中在此，
 * 响应一律过 @starsprout/shared schema 校验，契约漂移立刻报错。
 */
export const adminApi = {
  async me(): Promise<boolean> {
    try {
      await request('/api/admin/me');
      return true;
    } catch {
      return false;
    }
  },
  login(username: string, password: string) {
    return request('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  },
  logout() {
    return request('/api/admin/logout', { method: 'POST' });
  },
  async loadDashboard(): Promise<AdminDashboard> {
    return AdminDashboardSchema.parse(await request('/api/admin/dashboard'));
  },
  async loadTaxonomy(): Promise<TaxonomyPayload> {
    return TaxonomyPayloadSchema.parse(await request('/api/admin/taxonomy'));
  },
  updateSubject(code: SubjectCode, input: SubjectUpdateInput) {
    return request(`/api/admin/subjects/${code}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  },
  updateModule(code: string, input: ModuleUpdateInput) {
    return request(`/api/admin/modules/${code}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  },
  async loadBank(bank: BankId): Promise<BankPayload> {
    return BankPayloadSchema.parse(await request(`/api/admin/banks/${bank}/questions`));
  },
  createQuestion(bank: BankId, input: QuizQuestionInput) {
    return request(`/api/admin/banks/${bank}/questions`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  batchImportQuestions(bank: BankId, questions: QuizQuestionInput[]) {
    return request(`/api/admin/banks/${bank}/import`, {
      method: 'POST',
      body: JSON.stringify({ questions }),
    });
  },
  updateQuestion(bank: BankId, id: string, input: QuizQuestionInput) {
    return request(`/api/admin/banks/${bank}/questions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  },
  deleteQuestion(bank: BankId, id: string) {
    return request(`/api/admin/banks/${bank}/questions/${id}`, { method: 'DELETE' });
  },
  async loadAudit(): Promise<AuditEntry[]> {
    return z.array(AuditEntrySchema).parse(await request('/api/admin/audit'));
  },
};
