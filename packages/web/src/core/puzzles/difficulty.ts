import type { PuzzleDifficulty, PuzzleProblem } from './types';

/**
 * 难度分层与大厅推荐（思维动画馆第三批第 13 项）。
 *
 * - ProblemBase 只加可选 difficulty / knowledgePoints（加法字段），
 *   元数据在 src/data/puzzles/metadata.ts 独立维护，不改题面与答案。
 * - 老题目、新扩题（如第 12 项合并后的新题）在元数据补齐前缺字段，
 *   这里归一化出合理默认（基础 + [专题]），不崩、不丢题。
 * - 专题内按难度排序：基础在前、进阶在后，同难度保持题库原序。
 * - 大厅按掌握情况推荐：掌握记录 starsprout.puzzle.mastery.v1 与
 *   听完记录 starsprout.puzzle.seen.v1 由调用方读入，本模块只做纯函数判定，
 *   不写存储、不动 IndexedDB v4。
 */

export interface PuzzleMeta {
  difficulty: PuzzleDifficulty;
  knowledgePoints: string[];
}

export const DIFFICULTY_LABELS: Record<PuzzleDifficulty, string> = {
  basic: '基础',
  advanced: '进阶',
};

const DIFFICULTY_RANK: Record<PuzzleDifficulty, number> = {
  basic: 0,
  advanced: 1,
};

/** 任意老数据/脏值归一化为合法难度：只有明确的 advanced 才算进阶，其余一律基础。 */
export function normalizeDifficulty(value: unknown): PuzzleDifficulty {
  return value === 'advanced' ? 'advanced' : 'basic';
}

/**
 * 知识点归一化：只保留非空字符串、去重、保序；
 * 缺失或全是脏值时回退到 [topic]，保证每题至少有一个知识点可展示。
 */
export function normalizeKnowledgePoints(value: unknown, topic: string): string[] {
  const points: string[] = [];
  if (Array.isArray(value)) {
    for (const item of value) {
      if (typeof item !== 'string') continue;
      const trimmed = item.trim();
      if (trimmed && !points.includes(trimmed)) points.push(trimmed);
    }
  }
  if (points.length === 0 && topic.trim()) points.push(topic.trim());
  return points;
}

/** 取一题归一化后的难度与知识点（字段缺失时给默认，不抛错）。 */
export function problemMeta(problem: Pick<PuzzleProblem, 'difficulty' | 'knowledgePoints' | 'topic'>): PuzzleMeta {
  return {
    difficulty: normalizeDifficulty(problem.difficulty),
    knowledgePoints: normalizeKnowledgePoints(problem.knowledgePoints, problem.topic),
  };
}

export function difficultyLabel(problem: Pick<PuzzleProblem, 'difficulty' | 'knowledgePoints' | 'topic'>): string {
  return DIFFICULTY_LABELS[problemMeta(problem).difficulty];
}

/**
 * 把元数据套到题目上（返回新对象，不改原题面对象）。
 * meta 缺失（新题未补元数据）时只做归一化默认，题目照常可用。
 */
export function applyPuzzleMeta<T extends PuzzleProblem>(problem: T, meta?: Partial<PuzzleMeta> | null): T {
  const merged = problemMeta({
    topic: problem.topic,
    difficulty: meta?.difficulty ?? problem.difficulty,
    knowledgePoints: meta?.knowledgePoints ?? problem.knowledgePoints,
  });
  return { ...problem, difficulty: merged.difficulty, knowledgePoints: merged.knowledgePoints };
}

/**
 * 专题内按难度排序：同一专题的题目在列表中的相对位置不变（专题不串位），
 * 但专题内部基础排在进阶前面；同难度保持题库原序（稳定排序）。
 * 这样「全部」列表的整体布局不被打乱，单专题筛选时也天然基础在前。
 */
export function sortWithinTopicByDifficulty<T extends PuzzleProblem>(problems: readonly T[]): T[] {
  const byTopic = new Map<string, T[]>();
  for (const problem of problems) {
    const group = byTopic.get(problem.topic);
    if (group) group.push(problem);
    else byTopic.set(problem.topic, [problem]);
  }
  for (const group of byTopic.values()) {
    group.sort(
      (a, b) => DIFFICULTY_RANK[normalizeDifficulty(a.difficulty)] - DIFFICULTY_RANK[normalizeDifficulty(b.difficulty)],
    );
  }
  const cursor = new Map<string, number>();
  return problems.map((problem) => {
    const index = cursor.get(problem.topic) ?? 0;
    cursor.set(problem.topic, index + 1);
    return byTopic.get(problem.topic)?.[index] as T;
  });
}

/* ------------------------------------------------------------------ */
/* 大厅推荐：按听完（seen）与掌握（mastery）记录挑下一题。            */
/* ------------------------------------------------------------------ */

export type RecommendationReason = 'consolidate' | 'challenge' | 'start-basic' | 'advanced-next';

export const RECOMMENDATION_REASON_LABELS: Record<RecommendationReason, string> = {
  consolidate: '听过啦，再练一次就能掌握',
  challenge: '基础题已掌握，试试进阶',
  'start-basic': '还没听过，从基础开始',
  'advanced-next': '进阶挑战，慢慢想',
};

export interface PuzzleRecommendation<T extends PuzzleProblem = PuzzleProblem> {
  problem: T;
  reason: RecommendationReason;
  reasonLabel: string;
}

export interface RecommendationInput {
  /** 已听完的题目 id（starsprout.puzzle.seen.v1） */
  seenIds: Iterable<string>;
  /** 已掌握的题目 id（starsprout.puzzle.mastery.v1） */
  masteredIds: Iterable<string>;
  /** 最多推荐几题，默认 3 */
  limit?: number;
}

/**
 * 推荐顺序（已掌握的不再推荐）：
 * 1. 听过还没掌握的，先巩固（基础在前）；
 * 2. 专题基础题已全部掌握的未听进阶题，顺势挑战；
 * 3. 没听过的基础题，从基础开始；
 * 4. 其余没听过的进阶题。
 * 同一档内保持传入顺序（调用方一般传某年级已按难度排好的列表）。
 * 全部掌握时返回空数组，大厅据此不展示推荐区。
 */
export function recommendProblems<T extends PuzzleProblem>(
  problems: readonly T[],
  input: RecommendationInput,
): PuzzleRecommendation<T>[] {
  const seen = new Set(input.seenIds);
  const mastered = new Set(input.masteredIds);
  const limit = Math.max(0, input.limit ?? 3);
  if (limit === 0) return [];

  // 每个专题的基础题是否已全部掌握（专题没有基础题时不算「已打好基础」，
  // 它的进阶题落到第 4 档，避免一上来就推最难的）。
  const topicBasics = new Map<string, { total: number; mastered: number }>();
  for (const problem of problems) {
    if (normalizeDifficulty(problem.difficulty) !== 'basic') continue;
    const stat = topicBasics.get(problem.topic) ?? { total: 0, mastered: 0 };
    stat.total += 1;
    if (mastered.has(problem.id)) stat.mastered += 1;
    topicBasics.set(problem.topic, stat);
  }
  const topicBasicsMastered = (topic: string): boolean => {
    const stat = topicBasics.get(topic);
    return !!stat && stat.total > 0 && stat.mastered === stat.total;
  };

  const tiers: { reason: RecommendationReason; items: T[] }[] = [
    { reason: 'consolidate', items: [] },
    { reason: 'challenge', items: [] },
    { reason: 'start-basic', items: [] },
    { reason: 'advanced-next', items: [] },
  ];
  for (const problem of problems) {
    if (mastered.has(problem.id)) continue;
    const difficulty = normalizeDifficulty(problem.difficulty);
    if (seen.has(problem.id)) {
      tiers[0]?.items.push(problem);
    } else if (difficulty === 'advanced' && topicBasicsMastered(problem.topic)) {
      tiers[1]?.items.push(problem);
    } else if (difficulty === 'basic') {
      tiers[2]?.items.push(problem);
    } else {
      tiers[3]?.items.push(problem);
    }
  }
  // 巩固档内部基础在前（稳定排序，同难度保原序）。
  tiers[0]?.items.sort(
    (a, b) => DIFFICULTY_RANK[normalizeDifficulty(a.difficulty)] - DIFFICULTY_RANK[normalizeDifficulty(b.difficulty)],
  );

  const result: PuzzleRecommendation<T>[] = [];
  for (const tier of tiers) {
    for (const problem of tier.items) {
      if (result.length >= limit) return result;
      result.push({ problem, reason: tier.reason, reasonLabel: RECOMMENDATION_REASON_LABELS[tier.reason] });
    }
  }
  return result;
}
