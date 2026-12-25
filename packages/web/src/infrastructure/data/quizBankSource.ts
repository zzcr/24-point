import type { BankId, QuizQuestion } from '@starsprout/shared';

/**
 * 科普赛题双模式数据源：
 * - mock（GitHub Pages 默认）：用打包题库，永不联网，体验与接入后台前一致；
 * - api（自部署）：拉同源 /api/banks/:bank 并经契约校验，失败/超时/数据不合法
 *   一律回退打包题库只读，服务挂了孩子还能玩。
 * 进度/存档双模式都留本地 IndexedDB/localStorage，不进本接口。
 */
export type DataMode = 'mock' | 'api';

export interface QuizBankSourceOptions {
  mode: DataMode;
  apiBaseUrl: string;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
}

export async function loadQuizBank(
  bank: BankId,
  packaged: readonly QuizQuestion[],
  options: QuizBankSourceOptions,
): Promise<readonly QuizQuestion[]> {
  if (options.mode !== 'api') return packaged;
  const fetchFn = options.fetchFn ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 4000);
  try {
    const res = await fetchFn(`${options.apiBaseUrl.replace(/\/$/, '')}/banks/${bank}`, {
      signal: controller.signal,
      headers: { accept: 'application/json' },
    });
    if (!res.ok) return packaged;
    // zod 契约只在 api 模式按需加载，mock 首屏不背校验库体积。
    const { BankPayloadSchema } = await import('@starsprout/shared');
    const payload = BankPayloadSchema.parse(await res.json());
    if (payload.bank !== bank || payload.questions.length === 0) return packaged;
    return payload.questions;
  } catch {
    return packaged;
  } finally {
    clearTimeout(timer);
  }
}

const EXTRA_KEYS = ['demoPreset', 'landmarkId', 'image', 'focusBodyId'] as const;

/** 打包题（题型专有字段在顶层）→ 契约形态（专有字段收进 extra） */
export function packagedToQuiz<T extends { id: string }>(bank: BankId, q: T): QuizQuestion {
  const record = q as Record<string, unknown>;
  const extra: Record<string, unknown> = {};
  const rest: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    if ((EXTRA_KEYS as readonly string[]).includes(key)) extra[key] = value;
    else rest[key] = value;
  }
  return { ...(rest as Omit<QuizQuestion, 'bank' | 'extra'>), bank, extra };
}

/** 契约形态 → 前端题型形态（extra 展开回顶层） */
export function quizToPackaged<T>(q: QuizQuestion): T {
  const { bank: _bank, extra, ...rest } = q;
  return { ...rest, ...extra } as T;
}
