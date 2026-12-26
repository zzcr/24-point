import { z } from 'zod';
import { GRADE_BANDS } from './grade';

/**
 * 星芽探知馆内容服务 API 契约（单一源头）。
 * server 入参/出参校验、mock 出参、前端响应解析、admin 表单共用同一份 schema；
 * 改契约时各处同时类型报错，防 mock 与真服务漂移。
 */

/* ---- 年级与学段契约（1-9 年级：小学 1-6 + 初中 7-9） ---- */
export const GradeSchema = z.number().int().min(1).max(9);
export const GradeBandSchema = z.enum(GRADE_BANDS);
export { GRADE_BANDS, GRADE_BAND_LABELS, gradeBandOf, gradeLabel, gradeShortLabel } from './grade';
export type { Grade, GradeBand } from './grade';

/* ---- 学科与题库契约（Subject → Module → Bank） ---- */
export const SUBJECT_CODES = ['chinese', 'math', 'english', 'geography', 'history', 'chemistry', 'biology'] as const;
export const SubjectCodeSchema = z.enum(SUBJECT_CODES);
export type SubjectCode = z.infer<typeof SubjectCodeSchema>;

export const SUBJECT_LABELS: Record<SubjectCode, string> = {
  chinese: '语文',
  math: '数学',
  english: '英语',
  geography: '地理',
  history: '历史',
  chemistry: '化学',
  biology: '生物',
};

export const BANK_IDS = ['earth', 'world', 'cosmos', 'chinese', 'english', 'history', 'chemistry', 'biology'] as const;
export const BankIdSchema = z.enum(BANK_IDS);
export type BankId = z.infer<typeof BankIdSchema>;

export const BANK_LABELS: Record<BankId, string> = {
  earth: '地球课堂',
  world: '世界之最',
  cosmos: '宇宙科普',
  chinese: '语文精练',
  english: '英语词句',
  history: '历史长河',
  chemistry: '化学探秘',
  biology: '生物探索',
};

export const BANK_TO_SUBJECT: Record<BankId, SubjectCode> = {
  earth: 'geography',
  world: 'geography',
  cosmos: 'geography',
  chinese: 'chinese',
  english: 'english',
  history: 'history',
  chemistry: 'chemistry',
  biology: 'biology',
};

export const QuizTierSchema = z.enum(['starter', 'medium', 'master']);
export type QuizTier = z.infer<typeof QuizTierSchema>;

export const QuestionStatusSchema = z.enum(['published', 'draft']);
export type QuestionStatus = z.infer<typeof QuestionStatusSchema>;

export const ModuleKindSchema = z.enum(['quiz_bank', 'interactive_app', 'arcade']);
export type ModuleKind = z.infer<typeof ModuleKindSchema>;

/**
 * 学科元数据（数据库 subjects 表映射）。
 */
export const SubjectMetaSchema = z.object({
  id: z.string().min(1).max(64),
  code: SubjectCodeSchema,
  name: z.string().min(1).max(32),
  description: z.string().min(1).max(200),
  icon: z.string().min(1).max(32),
  colorToken: z.string().min(1).max(64),
  sortOrder: z.number().int().nonnegative(),
  enabled: z.boolean(),
  gradeMin: GradeSchema,
  gradeMax: GradeSchema,
  updatedAt: z.string().optional(),
});
export type SubjectMeta = z.infer<typeof SubjectMetaSchema>;

export const SubjectUpdateInputSchema = z.object({
  name: z.string().trim().min(1).max(32).optional(),
  description: z.string().trim().min(1).max(200).optional(),
  sortOrder: z.number().int().nonnegative().optional(),
  enabled: z.boolean().optional(),
  gradeMin: GradeSchema.optional(),
  gradeMax: GradeSchema.optional(),
});
export type SubjectUpdateInput = z.infer<typeof SubjectUpdateInputSchema>;

/**
 * 学科下属功能模块元数据（数据库 modules 表映射）。
 */
export const ModuleMetaSchema = z.object({
  id: z.string().min(1).max(64),
  subjectCode: SubjectCodeSchema,
  code: z.string().min(1).max(64),
  name: z.string().min(1).max(40),
  kind: ModuleKindSchema,
  bankId: BankIdSchema.nullable().default(null),
  routePath: z.string().min(1).max(120),
  description: z.string().min(1).max(200),
  sortOrder: z.number().int().nonnegative(),
  enabled: z.boolean(),
  gradeBands: z.array(GradeBandSchema).default(['low', 'mid', 'high', 'junior']),
  questionCount: z.number().int().nonnegative().optional(),
  updatedAt: z.string().optional(),
});
export type ModuleMeta = z.infer<typeof ModuleMetaSchema>;

export const ModuleUpdateInputSchema = z.object({
  name: z.string().trim().min(1).max(40).optional(),
  description: z.string().trim().min(1).max(200).optional(),
  sortOrder: z.number().int().nonnegative().optional(),
  enabled: z.boolean().optional(),
  gradeBands: z.array(GradeBandSchema).min(1).optional(),
});
export type ModuleUpdateInput = z.infer<typeof ModuleUpdateInputSchema>;

export const SubjectWithModulesSchema = SubjectMetaSchema.extend({
  modules: z.array(ModuleMetaSchema),
  questionCount: z.number().int().nonnegative().default(0),
});
export type SubjectWithModules = z.infer<typeof SubjectWithModulesSchema>;

export const TaxonomyPayloadSchema = z.object({
  version: z.number().int().nonnegative(),
  subjects: z.array(SubjectWithModulesSchema),
});
export type TaxonomyPayload = z.infer<typeof TaxonomyPayloadSchema>;

/**
 * 赛题公共字段。原三套科普题专有字段（demoPreset / landmarkId / image / focusBodyId）
 * 原样保留在 extra 中，迁移与 CRUD 不丢字段、不改题干答案。
 */
export const QuizQuestionSchema = z.object({
  id: z.string().min(1).max(64),
  bank: BankIdSchema,
  subjectCode: SubjectCodeSchema.optional(),
  moduleCode: z.string().min(1).max(64).optional(),
  tier: QuizTierSchema,
  kind: z.string().min(1).max(64),
  prompt: z.string().min(1).max(500),
  options: z.tuple([z.string().min(1), z.string().min(1), z.string().min(1), z.string().min(1)]),
  correctIndex: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  hint: z.string().min(1).max(500),
  explanation: z.string().min(1).max(1000),
  extra: z.record(z.string(), z.unknown()).default({}),
  gradeBands: z.array(GradeBandSchema).optional(),
  status: QuestionStatusSchema.default('published'),
});
export type QuizQuestion = z.infer<typeof QuizQuestionSchema>;

/** 管理后台新建/编辑题目入参（id 由服务端生成或沿用，不允许改 bank 归属） */
export const QuizQuestionInputSchema = QuizQuestionSchema.omit({ id: true, bank: true });
export type QuizQuestionInput = z.infer<typeof QuizQuestionInputSchema>;

export const BatchImportQuestionsInputSchema = z.object({
  questions: z.array(QuizQuestionInputSchema).min(1).max(200),
});
export type BatchImportQuestionsInput = z.infer<typeof BatchImportQuestionsInputSchema>;

export const BankMetaSchema = z.object({
  id: BankIdSchema,
  subjectCode: SubjectCodeSchema.optional(),
  label: z.string(),
  questionCount: z.number().int().nonnegative(),
  publishedCount: z.number().int().nonnegative().optional(),
  draftCount: z.number().int().nonnegative().optional(),
  tiers: z.array(z.object({ tier: QuizTierSchema, questionCount: z.number().int().nonnegative() })),
});
export type BankMeta = z.infer<typeof BankMetaSchema>;

export const BankPayloadSchema = z.object({
  bank: BankIdSchema,
  subjectCode: SubjectCodeSchema.optional(),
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
  username: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(256),
});
export type AdminLoginInput = z.infer<typeof AdminLoginInputSchema>;

export const AuditActionSchema = z.enum([
  'create',
  'update',
  'delete',
  'login',
  'seed',
  'subject_update',
  'module_update',
  'batch_import',
]);
export type AuditAction = z.infer<typeof AuditActionSchema>;

export const AuditEntrySchema = z.object({
  id: z.number().int(),
  action: AuditActionSchema,
  bank: BankIdSchema.nullable(),
  questionId: z.string().nullable(),
  detail: z.string(),
  createdAt: z.string(),
});
export type AuditEntry = z.infer<typeof AuditEntrySchema>;

/** 管理后台总览统计（严格遵循隐私红线：只返回脱敏聚合指标，不返回个人明细） */
export const AdminDashboardSchema = z.object({
  contentVersion: z.number().int().nonnegative(),
  totalQuestions: z.number().int().nonnegative(),
  publishedQuestions: z.number().int().nonnegative(),
  draftQuestions: z.number().int().nonnegative(),
  subjectStats: z.array(
    z.object({
      code: SubjectCodeSchema,
      name: z.string(),
      enabled: z.boolean(),
      moduleCount: z.number().int().nonnegative(),
      questionCount: z.number().int().nonnegative(),
      publishedCount: z.number().int().nonnegative(),
      draftCount: z.number().int().nonnegative(),
    }),
  ),
  gradeBandStats: z.array(
    z.object({
      band: GradeBandSchema,
      label: z.string(),
      questionCount: z.number().int().nonnegative(),
    }),
  ),
  userStats: z.object({
    parentAccountCount: z.number().int().nonnegative(),
    studentProfileCount: z.number().int().nonnegative(),
    gradeDistribution: z.array(
      z.object({
        grade: GradeSchema,
        count: z.number().int().nonnegative(),
      }),
    ),
    totalCompleted: z.number().int().nonnegative(),
    totalMinutes: z.number().int().nonnegative(),
  }),
  recentAudit: z.array(AuditEntrySchema),
});
export type AdminDashboard = z.infer<typeof AdminDashboardSchema>;

/* ---- 用户账号 / 孩子档案 / 学期计划契约（2026-12-18 红线变更后） ----
 * 儿童不注册；家长账号仅 api 模式；mock 只有本地游客。最小化收集：
 * 不收真名/学校/生日/手机号。 */
export const CONSENT_VERSION = '2026-12-26-v2';
export const StudentProfileSchema = z.object({
  id: z.string().min(1).max(64),
  accountId: z.string().min(1).max(64),
  nickname: z.string().min(1).max(12),
  avatarId: z.string().min(1).max(32).default('sprout'),
  grade: GradeSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
  version: z.number().int().nonnegative().default(1),
});
export type StudentProfile = z.infer<typeof StudentProfileSchema>;
export const AccountKindSchema = z.enum(['guest', 'parent']);
export const AccountSessionSchema = z.object({
  kind: AccountKindSchema,
  accountId: z.string().min(1),
  email: z.string().email().nullable().default(null),
  profiles: z.array(StudentProfileSchema).max(3),
  activeProfileId: z.string().nullable(),
});
export type AccountSession = z.infer<typeof AccountSessionSchema>;
export const GuestLoginInputSchema = z.object({
  nickname: z.string().min(1).max(12).default('小星芽'),
  grade: GradeSchema.default(3),
});
export const ParentRegisterInputSchema = z.object({
  email: z.string().email().max(120),
  password: z.string().min(8).max(72),
  guardianConsent: z.literal(true),
  consentVersion: z.string().min(1),
  nickname: z.string().min(1).max(12),
  grade: GradeSchema,
});
export const ParentLoginInputSchema = z.object({
  email: z.string().email().max(120),
  password: z.string().min(1).max(72),
});
export const StudentProfileInputSchema = z.object({
  nickname: z.string().min(1).max(12),
  grade: GradeSchema,
  avatarId: z.string().min(1).max(32).default('sprout'),
});
export const SemesterPlanSchema = z.object({
  id: z.string().min(1).max(64),
  studentId: z.string().min(1).max(64),
  termLabel: z.string().min(1).max(24),
  startDate: z.string(),
  endDate: z.string(),
  goals: z
    .array(
      z.object({
        module: z.string().min(1).max(32),
        targetCount: z.number().int().nonnegative(),
        targetMastered: z.number().int().nonnegative().default(0),
      }),
    )
    .max(8),
  weekly: z.object({
    sessionsPerWeek: z.number().int().min(1).max(7),
    minutesPerSession: z.number().int().min(5).max(120),
    focusModules: z.array(z.string().max(32)).max(4),
  }),
  createdAt: z.string(),
  updatedAt: z.string(),
  version: z.number().int().nonnegative().default(1),
});
export type SemesterPlan = z.infer<typeof SemesterPlanSchema>;
export const PlanAggregateSchema = z.object({
  date: z.string(),
  module: z.string().max(32),
  completedCount: z.number().int().nonnegative(),
  masteredCount: z.number().int().nonnegative().default(0),
  minutes: z.number().int().nonnegative().default(0),
  /** 设备分片 id（additive）：跨设备同日聚合按分片求和，旧数据归 legacy。 */
  deviceId: z.string().min(1).max(64).default('legacy'),
});
export type PlanAggregate = z.infer<typeof PlanAggregateSchema>;
export const SyncReviewItemSchema = z.object({
  id: z.string().min(1).max(128),
  kind: z.enum(['wrong', 'favorite']),
  status: z.enum(['active', 'mastered', 'removed']),
  updatedAt: z.number().int().nonnegative(),
  removedAt: z.number().int().nonnegative().nullable().default(null),
});
export type SyncReviewItem = z.infer<typeof SyncReviewItemSchema>;
export const SyncPayloadSchema = z.object({
  profile: StudentProfileSchema,
  plan: SemesterPlanSchema.nullable(),
  aggregates: z.array(PlanAggregateSchema).max(400),
  /** 同步设备 id 与载荷哈希（additive）：幂等重试不产生重复版本。 */
  deviceId: z.string().min(1).max(64).optional(),
  payloadHash: z.string().min(1).max(128).optional(),
  baseVersion: z.number().int().nonnegative().optional(),
  /** 错题/收藏只同步题目 id 与状态（additive），不同步作答内容。 */
  reviewItems: z.array(SyncReviewItemSchema).max(2000).default([]),
});
export type SyncPayload = z.infer<typeof SyncPayloadSchema>;
