import type { UserProfile, UserSettings } from './types';

/** 新玩家默认档案，供任意数据源适配器复用。 */
export function createDefaultProfile(): UserProfile {
  const now = Date.now();
  return {
    id: 'default',
    nickname: '星际小船长',
    avatarId: 'astronaut',
    xp: 0,
    totalStars: 0,
    totalSolved: 0,
    totalMatches: 0,
    bestCombo: 0,
    fractionSolvedCount: 0,
    fastestSolveMs: null,
    createdAt: now,
    updatedAt: now,
  };
}

/** 新玩家默认设置，缺失字段时也用它补齐。 */
export function createDefaultSettings(): UserSettings {
  return {
    id: 'default',
    soundEnabled: true,
    reducedMotion: false,
    eyeCareMode: false,
    showPokerLabels: false,
    autoAdvance: false,
  };
}
