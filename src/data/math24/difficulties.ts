export type DifficultyId = 'starter' | 'easy' | 'medium' | 'hard' | 'pro';

export interface DifficultyConfig {
  id: DifficultyId;
  order: number;
  label: string;
  planetName: string;
  subtitle: string;
  gradeHint: string;
  description: string;
  accentColor: string;
  accentGlow: string;
  badgeGradient: string;
  /** 标准单局题量 */
  defaultQuestionCount: number;
  /** 标准赛限时（秒） */
  competitionTimeLimitSec: number;
  /** 单题快速奖励阈值（秒） */
  fastSolveThresholdSec: number;
  /** 竞速单题基础分 */
  basePoints: number;
  /** 竞速模式允许的最大紧急提示次数 */
  competitionHintLimit: number;
  /** 星级图标数 (1..5) */
  stars: number;
}

/** 24点五维度难度星球配置 */
export const DIFFICULTY_LIST: readonly DifficultyConfig[] = [
  {
    id: 'starter',
    order: 1,
    label: '上手',
    planetName: '萌芽水星',
    subtitle: '轻松启航 · 加减乘入门',
    gradeHint: '适合 1-2 年级 / 初学者',
    description: '数字 1~9，多种直观解法，常见 3×8、4×6 组合，建立速算自信！',
    accentColor: '#34d399',
    accentGlow: 'rgba(52, 211, 153, 0.35)',
    badgeGradient: 'linear-gradient(135deg, #34d399, #059669)',
    defaultQuestionCount: 8,
    competitionTimeLimitSec: 240,
    fastSolveThresholdSec: 20,
    basePoints: 100,
    competitionHintLimit: 3,
    stars: 1,
  },
  {
    id: 'easy',
    order: 2,
    label: '容易',
    planetName: '奶油月球',
    subtitle: '快乐探险 · 灵活四则',
    gradeHint: '适合 2-3 年级',
    description: '数字 1~10，引入加减乘除综合搭配，巩固乘法口诀与凑数思维。',
    accentColor: '#38bdf8',
    accentGlow: 'rgba(56, 189, 248, 0.35)',
    badgeGradient: 'linear-gradient(135deg, #38bdf8, #2563eb)',
    defaultQuestionCount: 10,
    competitionTimeLimitSec: 240,
    fastSolveThresholdSec: 18,
    basePoints: 130,
    competitionHintLimit: 2,
    stars: 2,
  },
  {
    id: 'medium',
    order: 3,
    label: '中等',
    planetName: '琥珀火星',
    subtitle: '星际领航 · 全牌组进阶',
    gradeHint: '适合 3-5 年级',
    description: '扩展至 1~13 全套牌面，融合双括号 (a±b)×(c±d) 与整除技巧。',
    accentColor: '#fbbf24',
    accentGlow: 'rgba(251, 191, 36, 0.35)',
    badgeGradient: 'linear-gradient(135deg, #fbbf24, #ea580c)',
    defaultQuestionCount: 10,
    competitionTimeLimitSec: 300,
    fastSolveThresholdSec: 22,
    basePoints: 170,
    competitionHintLimit: 2,
    stars: 3,
  },
  {
    id: 'hard',
    order: 4,
    label: '困难',
    planetName: '光环土星',
    subtitle: '高能风暴 · 巧算破局',
    gradeHint: '适合 5-6 年级 / 竞赛班',
    description: '解法稀少、需要大数乘除或逆向拆解，考验数感与创造力！',
    accentColor: '#f472b6',
    accentGlow: 'rgba(244, 114, 182, 0.38)',
    badgeGradient: 'linear-gradient(135deg, #f472b6, #db2777)',
    defaultQuestionCount: 10,
    competitionTimeLimitSec: 360,
    fastSolveThresholdSec: 28,
    basePoints: 220,
    competitionHintLimit: 1,
    stars: 4,
  },
  {
    id: 'pro',
    order: 5,
    label: '专业',
    planetName: '奇点黑洞',
    subtitle: '大师巅峰 · 分数魔术',
    gradeHint: '适合竞赛选手 / 24点达人',
    description: '收录经典分数24点（如 3,3,8,8 与 1,5,5,5）及唯一解神题，挑战极限！',
    accentColor: '#a78bfa',
    accentGlow: 'rgba(167, 139, 250, 0.42)',
    badgeGradient: 'linear-gradient(135deg, #a78bfa, #6d28d9)',
    defaultQuestionCount: 10,
    competitionTimeLimitSec: 420,
    fastSolveThresholdSec: 35,
    basePoints: 300,
    competitionHintLimit: 1,
    stars: 5,
  },
] as const;

export const DIFFICULTY_MAP: Record<DifficultyId, DifficultyConfig> = {
  starter: DIFFICULTY_LIST[0]!,
  easy: DIFFICULTY_LIST[1]!,
  medium: DIFFICULTY_LIST[2]!,
  hard: DIFFICULTY_LIST[3]!,
  pro: DIFFICULTY_LIST[4]!,
};
