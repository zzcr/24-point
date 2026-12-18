import { gradeBand } from './guest';
export type Band = 'low' | 'mid' | 'high';
export function bandsForTier(tier: string): Band[] {
  return tier === 'starter' ? ['low', 'mid'] : tier === 'medium' ? ['mid', 'high'] : ['high'];
}
export function bandsForDifficulty(d: string): Band[] { return d === 'advanced' ? ['mid', 'high'] : ['low', 'mid']; }
/** 默认只推本学段；题量不足自动补相邻段（全部保留本段优先），不出现空局。 */
export function filterByGrade<T extends { tier?: string; difficulty?: string; gradeBands?: Band[] }>(
  items: readonly T[], grade: number, minCount = 10, showAll = false,
): T[] {
  if (showAll) return [...items];
  const band = gradeBand(grade);
  const inBand = items.filter((i) => (i.gradeBands ?? (i.tier ? bandsForTier(i.tier) : bandsForDifficulty(i.difficulty ?? 'basic'))).includes(band));
  if (inBand.length >= minCount) return inBand;
  const rest = items.filter((i) => !inBand.includes(i));
  return [...inBand, ...rest];
}
