import type { DifficultyStats } from '../game/types';
import type { DifficultyId } from '../math/difficulty';

export type TodayPickKind = 'resume' | 'first' | 'review' | 'next';

export interface TodayPickInput {
  hasActiveSession: boolean;
  totalSolved: number;
  /** 到期未复习的错题数（nextReviewAt 已到且未掌握）；只有到期才推“今日复习”。 */
  dueReviewCount: number;
  difficultyStats: DifficultyStats[];
}

export interface TodayPick {
  kind: TodayPickKind;
  /** 推荐进入的难度；resume / review 不指定难度时为 null。 */
  difficulty: DifficultyId | null;
  /** review 时建议复习的题数（最多 3 道）。 */
  reviewCount: number;
}

const RANK_ORDER: Record<string, number> = { S: 4, A: 3, B: 2, C: 1 };

/**
 * 首页“今日主推”的推荐规则（纯函数，不读写存档）：
 * 有未完成对局 → 继续上次；新用户 → 今日首战；
 * 有到期未复习的错题 → 今日复习（最多 3 道，到期优先）；
 * 未到期的错题不等：先推荐下一档，等到期那天再推复习；
 * 否则推荐下一档（优先还没拿 S 级的档，其次已破题最少的档，平局取顺序在前的难度）。
 */
export function pickTodayPick(input: TodayPickInput): TodayPick {
  if (input.hasActiveSession) {
    return { kind: 'resume', difficulty: null, reviewCount: 0 };
  }
  if (input.totalSolved === 0) {
    return { kind: 'first', difficulty: 'starter', reviewCount: 0 };
  }
  if (input.dueReviewCount > 0) {
    return { kind: 'review', difficulty: null, reviewCount: Math.min(3, input.dueReviewCount) };
  }

  const stats = input.difficultyStats;
  if (stats.length === 0) {
    return { kind: 'next', difficulty: 'starter', reviewCount: 0 };
  }
  // 未玩过的档（已破 0 题）不参与比较：否则一个只玩过上手的孩子会被直接推到困难/专业档。
  // 先在已玩过的档里挑：优先还没拿 S 级，其次已破题最少，平局取顺序在前。
  const played = stats
    .map((stat, index) => ({ stat, index }))
    .filter((entry) => entry.stat.uniqueSolved > 0);
  const pool = played.length > 0 ? played : stats.map((stat, index) => ({ stat, index }));
  const ranked = pool.sort((a, b) => {
    const aRank = a.stat.bestCompetitionRank ? (RANK_ORDER[a.stat.bestCompetitionRank] ?? 0) : 0;
    const bRank = b.stat.bestCompetitionRank ? (RANK_ORDER[b.stat.bestCompetitionRank] ?? 0) : 0;
    const aHasS = aRank >= 4 ? 1 : 0;
    const bHasS = bRank >= 4 ? 1 : 0;
    if (aHasS !== bHasS) return aHasS - bHasS;
    if (a.stat.uniqueSolved !== b.stat.uniqueSolved) return a.stat.uniqueSolved - b.stat.uniqueSolved;
    return a.index - b.index;
  });
  return { kind: 'next', difficulty: ranked[0]!.stat.difficulty, reviewCount: 0 };
}
