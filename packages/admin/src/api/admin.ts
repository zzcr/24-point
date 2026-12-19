import {
  AuditEntrySchema,
  BankPayloadSchema,
  type AuditEntry,
  type BankId,
  type BankPayload,
  type QuizQuestionInput,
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
  async loadBank(bank: BankId): Promise<BankPayload> {
    return BankPayloadSchema.parse(await request(`/api/banks/${bank}`));
  },
  createQuestion(bank: BankId, input: QuizQuestionInput) {
    return request(`/api/admin/banks/${bank}/questions`, {
      method: 'POST',
      body: JSON.stringify(input),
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
