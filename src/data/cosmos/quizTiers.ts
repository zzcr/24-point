export type CosmosQuizTier = 'starter' | 'medium' | 'master';
export type CosmosQuizMode = 'training' | 'competition';
export type CosmosQuestionKind = 'planets' | 'extremes' | 'galaxy' | 'blackhole';

export interface CosmosQuestion {
  id: string;
  tier: CosmosQuizTier;
  kind: CosmosQuestionKind;
  focusBodyId?: string;
  prompt: string;
  options: readonly [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  hint: string;
  explanation: string;
}

export interface CosmosQuizTierConfig {
  id: CosmosQuizTier;
  label: string;
  badge: string;
  subtitle: string;
  color: string;
  trainingCount: number;
  competitionCount: number;
  competitionTimeSec: number;
  basePoints: number;
}

/** 宇宙之最赛题三档难度配置 */
export const COSMOS_QUIZ_TIERS: readonly CosmosQuizTierConfig[] = [
  {
    id: 'starter',
    label: '星际启蒙',
    badge: '🌱 上手',
    subtitle: '八大行星顺序与特征、最大/最小/最美光环行星、银河与黑洞入门',
    color: '#34d399',
    trainingCount: 6,
    competitionCount: 8,
    competitionTimeSec: 90,
    basePoints: 100,
  },
  {
    id: 'medium',
    label: '银河探险',
    badge: '🚀 中等',
    subtitle: '宇宙之最反常识知识：最热金星、火星最高山、躺着的天王星与光年',
    color: '#38bdf8',
    trainingCount: 8,
    competitionCount: 10,
    competitionTimeSec: 100,
    basePoints: 140,
  },
  {
    id: 'master',
    label: '黑洞大师',
    badge: '👑 专业',
    subtitle: '光速时间计算、人马座A*与M87*、木星极速自转与土星浮水原理',
    color: '#a78bfa',
    trainingCount: 8,
    competitionCount: 12,
    competitionTimeSec: 120,
    basePoints: 200,
  },
];

export const COSMOS_QUIZ_TIER_MAP: Record<CosmosQuizTier, CosmosQuizTierConfig> = {
  starter: COSMOS_QUIZ_TIERS[0]!,
  medium: COSMOS_QUIZ_TIERS[1]!,
  master: COSMOS_QUIZ_TIERS[2]!,
};
