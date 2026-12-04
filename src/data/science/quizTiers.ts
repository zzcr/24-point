import type { EarthQuizTier, EarthQuizTierConfig } from './types';

/** 地球课堂天文赛题三档难度配置 */
export const EARTH_QUIZ_TIERS: readonly EarthQuizTierConfig[] = [
  {
    id: 'starter',
    label: '天文启蒙',
    badge: '🌱 上手',
    subtitle: '昼夜交替、地球自转 24 小时、春夏秋冬基本规律',
    color: '#34d399',
    trainingCount: 6,
    competitionCount: 8,
    competitionTimeSec: 90,
    basePoints: 100,
  },
  {
    id: 'medium',
    label: '星际探索',
    badge: '🚀 中等',
    subtitle: '地轴 23.5° 倾斜、二分二至昼夜长短、0° 对比实验',
    color: '#38bdf8',
    trainingCount: 8,
    competitionCount: 10,
    competitionTimeSec: 100,
    basePoints: 140,
  },
  {
    id: 'master',
    label: '天文大师',
    badge: '👑 专业',
    subtitle: '深圳/哈尔滨/乌鲁木齐经纬度时差、太阳高度角与极昼极夜',
    color: '#a78bfa',
    trainingCount: 8,
    competitionCount: 12,
    competitionTimeSec: 120,
    basePoints: 200,
  },
];

export const EARTH_QUIZ_TIER_MAP: Record<EarthQuizTier, EarthQuizTierConfig> = {
  starter: EARTH_QUIZ_TIERS[0]!,
  medium: EARTH_QUIZ_TIERS[1]!,
  master: EARTH_QUIZ_TIERS[2]!,
};
