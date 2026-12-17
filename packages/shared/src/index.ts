import { z } from 'zod';

/**
 * 星芽探知馆内容服务 API 契约（单一源头）。
 * server 入参/出参校验、mock 出参、前端响应解析、admin 表单共用同一份 schema；
 * 改契约时各处同时类型报错，防 mock 与真服务漂移。
 */

export const BankIdSchema = z.enum(['earth', 'world', 'cosmos']);
export type BankId = z.infer<typeof BankIdSchema>;

export const BANK_IDS: readonly BankId[] = ['earth', 'world', 'cosmos'];

export const BANK_LABELS: Record<BankId, string> = {
  earth: '地球课堂',
  world: '世界之最',
  cosmos: '宇宙科普',
};

export const QuizTierSchema = z.enum(['starter', 'medium', 'master']);
export type QuizTier = z.infer<typeof QuizTierSchema>;

/**
 * 三套科普赛题的公共字段。题型专有字段（地球 demoPreset、世界 landmarkId/image、
 * 宇宙 focusBodyId）原样保留在 extra 中，迁移与 CRUD 不丢字段、不改题干答案。
 */
export const QuizQuestionSchema = z.object({
  id: z.string().min(1).max(64),
  bank: BankIdSchema,
  tier: QuizTierSchema,
  kind: z.string().min(1).max(64),
  prompt: z.string().min(1).max(500),
  options: z.tuple([z.string().min(1), z.string().min(1), z.string().min(1), z.string().min(1)]),
  correctIndex: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  hint: z.string().min(1).max(500),
  explanation: z.string().min(1).max(1000),
  extra: z.record(z.string(), z.unknown()).default({}),
});
export type QuizQuestion = z.infer<typeof QuizQuestionSchema>;

/** 管理后台新建/编辑题目入参（id 由服务端生成或沿用，不允许改 bank 归属） */
export const QuizQuestionInputSchema = QuizQuestionSchema.omit({ id: true, bank: true });
export type QuizQuestionInput = z.infer<typeof QuizQuestionInputSchema>;

export const BankMetaSchema = z.object({
  id: BankIdSchema,
  label: z.string(),
  questionCount: z.number().int().nonnegative(),
  tiers: z.array(
    z.object({ tier: QuizTierSchema, questionCount: z.number().int().nonnegative() }),
  ),
});
export type BankMeta = z.infer<typeof BankMetaSchema>;

export const BankPayloadSchema = z.object({
  bank: BankIdSchema,
  version: z.number().int().nonnegative(),
  questions: z.array(QuizQuestionSchema),
});
export type BankPayload = z.infer<typeof BankPayloadSchema>;

export const ContentVersionSchema = z.object({
  version: z.number().int().nonnegative(),
  banks: z.array(BankMetaSchema),
});
export type ContentVersion = z.infer<typeof ContentVersionSchema>;

export const HealthSchema = z.object({
  ok: z.literal(true),
  service: z.string(),
  contentVersion: z.number().int().nonnegative(),
});
export type Health = z.infer<typeof HealthSchema>;

export const ApiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
  }),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;

export const AdminLoginInputSchema = z.object({
  password: z.string().min(1).max(256),
});
export type AdminLoginInput = z.infer<typeof AdminLoginInputSchema>;

export const AuditEntrySchema = z.object({
  id: z.number().int(),
  action: z.enum(['create', 'update', 'delete', 'login', 'seed']),
  bank: BankIdSchema.nullable(),
  questionId: z.string().nullable(),
  detail: z.string(),
  createdAt: z.string(),
});
export type AuditEntry = z.infer<typeof AuditEntrySchema>;
