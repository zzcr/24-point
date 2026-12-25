/**
 * 年级与学段轻量契约（无 zod 依赖）。
 * 首屏代码（游客档案、首页）只引本入口，避免把整套 zod schema 打进主包；
 * 完整契约仍由 index.ts 统一 re-export，单一源头不变。
 */
export const GRADE_BANDS = ['low', 'mid', 'high', 'junior'] as const;
export type GradeBand = (typeof GRADE_BANDS)[number];
export type Grade = number;

export const GRADE_BAND_LABELS: Record<GradeBand, string> = {
  low: '小学低段（1-2年级）',
  mid: '小学中段（3-4年级）',
  high: '小学高段（5-6年级）',
  junior: '初中段（7-9年级）',
};

export function gradeBandOf(grade: number): GradeBand {
  if (grade <= 2) return 'low';
  if (grade <= 4) return 'mid';
  if (grade <= 6) return 'high';
  return 'junior';
}

export function gradeLabel(grade: number): string {
  if (grade <= 6) return `${grade} 年级`;
  const names = ['初一', '初二', '初三'];
  return `${names[grade - 7] ?? `${grade} 年级`}（${grade}年级）`;
}

export function gradeShortLabel(grade: number): string {
  if (grade <= 6) return `${grade}年级`;
  const names = ['初一', '初二', '初三'];
  return names[grade - 7] ?? `${grade}年级`;
}
