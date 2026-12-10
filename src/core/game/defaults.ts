import { DEFAULT_DAILY_GOAL, isDateString } from './dailyGoal';
import { DEFAULT_FONT_SIZE, isFontSizeId } from './fontSize';
import { isNarrationStyleId } from './narrationStyle';
import { isLightTheme, isThemeId, resolveTheme } from './theme';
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
    lastActiveDate: null,
    streakDays: 0,
    dailyGoal: DEFAULT_DAILY_GOAL,
    todayDate: null,
    todaySolved: 0,
    makeupAvailable: false,
    streakBeforeBreak: 0,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * 归一化档案：补齐缺失字段，非法值回退到默认值。
 *
 * 老存档没有打卡字段（lastActiveDate 等），按新用户默认值补齐，
 * 其余已有数据（星星、解题数等）原样保留。
 */
export function normalizeUserProfile(raw?: Partial<UserProfile> | null): UserProfile {
  const defaults = createDefaultProfile();
  const source = raw ?? {};
  const asNonNegativeInt = (value: unknown, fallback: number): number =>
    typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : fallback;
  const dailyGoal =
    typeof source.dailyGoal === 'number' &&
    Number.isInteger(source.dailyGoal) &&
    source.dailyGoal >= 1 &&
    source.dailyGoal <= 100
      ? source.dailyGoal
      : defaults.dailyGoal;

  return {
    ...defaults,
    ...source,
    id: defaults.id,
    lastActiveDate: isDateString(source.lastActiveDate) ? source.lastActiveDate : null,
    streakDays: asNonNegativeInt(source.streakDays, defaults.streakDays),
    dailyGoal,
    todayDate: isDateString(source.todayDate) ? source.todayDate : null,
    todaySolved: asNonNegativeInt(source.todaySolved, defaults.todaySolved),
    makeupAvailable: typeof source.makeupAvailable === 'boolean' ? source.makeupAvailable : defaults.makeupAvailable,
    streakBeforeBreak: asNonNegativeInt(source.streakBeforeBreak, defaults.streakBeforeBreak),
  };
}

/** 新玩家默认设置，缺失字段时也用它补齐。 */
export function createDefaultSettings(): UserSettings {
  return {
    id: 'default',
    soundEnabled: true,
    reducedMotion: false,
    themeId: 'cosmic',
    eyeCareMode: false,
    showPokerLabels: false,
    autoAdvance: false,
    narrationStyle: 'teacher',
    fontSize: DEFAULT_FONT_SIZE,
    hasSeenMath24Guide: false,
  };
}

/**
 * 归一化设置：补齐缺失字段，并让 themeId 与 eyeCareMode 始终一致。
 *
 * 旧存档只有 eyeCareMode，按它推导主题；新存档以 themeId 为准。
 */
export function normalizeUserSettings(raw?: Partial<UserSettings> | null): UserSettings {
  const defaults = createDefaultSettings();
  const source = raw ?? {};
  const themeId = isThemeId(source.themeId) ? source.themeId : resolveTheme(Boolean(source.eyeCareMode));

  const narrationStyle = isNarrationStyleId(source.narrationStyle) ? source.narrationStyle : defaults.narrationStyle;
  const fontSize = isFontSizeId(source.fontSize) ? source.fontSize : defaults.fontSize;
  const hasSeenMath24Guide =
    typeof source.hasSeenMath24Guide === 'boolean' ? source.hasSeenMath24Guide : defaults.hasSeenMath24Guide;

  return {
    ...defaults,
    ...source,
    id: defaults.id,
    themeId,
    eyeCareMode: isLightTheme(themeId),
    narrationStyle,
    fontSize,
    hasSeenMath24Guide,
  };
}
