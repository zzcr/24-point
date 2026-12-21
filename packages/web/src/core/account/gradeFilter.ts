import type { GradeBand } from '@starsprout/shared';
import { gradeBand } from './guest';

export type Band = GradeBand;

export function bandsForTier(tier: string): Band[] {
  return tier === 'starter' ? ['low', 'mid'] : tier === 'medium' ? ['mid', 'high'] : ['high', 'junior'];
}

export function bandsForDifficulty(d: string): Band[] {
  return d === 'advanced' ? ['mid', 'high', 'junior'] : ['low', 'mid'];
}

/** 年级严格隔离：只推本学段，不补相邻段、不出现其他年级新题。 */
export function filterByGrade<T extends { tier?: string; difficulty?: string; gradeBands?: Band[] }>(
  items: readonly T[],
  grade: number,
): T[] {
  const band = gradeBand(grade);
  const inBand = items.filter((i) =>
    (i.gradeBands ?? (i.tier ? bandsForTier(i.tier) : bandsForDifficulty(i.difficulty ?? 'basic'))).includes(band),
  );
  return inBand;
}
