export type WorldQuizTier = 'starter' | 'medium' | 'master';
export type WorldQuizMode = 'training' | 'competition';
export type WorldQuestionKind = 'photo' | 'fact' | 'compare' | 'reason';

export interface WorldQuestion {
  id: string;
  tier: WorldQuizTier;
  kind: WorldQuestionKind;
  landmarkId: string;
  prompt: string;
  image?: string;
  options: readonly [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  hint: string;
  explanation: string;
}

export interface WorldQuizTierConfig {
  id: WorldQuizTier;
  label: string;
  badge: string;
  subtitle: string;
  color: string;
  trainingCount: number;
  competitionCount: number;
  competitionTimeSec: number;
  basePoints: number;
}

/** 世界之最地理赛题三档难度配置 */
export const WORLD_QUIZ_TIERS: readonly WorldQuizTierConfig[] = [
  {
    id: 'starter',
    label: '入门启蒙',
    badge: '🌱 上手',
    subtitle: '实景识图 + 最经典世界之最（珠峰/太平洋/长江/撒哈拉）',
    color: '#34d399',
    trainingCount: 6,
    competitionCount: 8,
    competitionTimeSec: 90,
    basePoints: 100,
  },
  {
    id: 'medium',
    label: '进阶探险',
    badge: '🚀 中等',
    subtitle: '江河湖海对比 + 高低极点 + 原理理解',
    color: '#38bdf8',
    trainingCount: 8,
    competitionCount: 10,
    competitionTimeSec: 100,
    basePoints: 140,
  },
  {
    id: 'master',
    label: '地理大师',
    badge: '👑 专业',
    subtitle: '精准数据换算 + 大洲经纬 + 全图鉴高难综合赛题',
    color: '#a78bfa',
    trainingCount: 10,
    competitionCount: 12,
    competitionTimeSec: 120,
    basePoints: 200,
  },
];

export const WORLD_QUIZ_TIER_MAP: Record<WorldQuizTier, WorldQuizTierConfig> = {
  starter: WORLD_QUIZ_TIERS[0]!,
  medium: WORLD_QUIZ_TIERS[1]!,
  master: WORLD_QUIZ_TIERS[2]!,
};
