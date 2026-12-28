import { ACTIVE_DATES_KEEP_DAYS, DEFAULT_DAILY_GOAL, isDateString } from './dailyGoal';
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
    activeDates: [],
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
 * 归一化打卡日期：只留合法 YYYY-MM-DD，去重、升序、最多保留最近 14 条。
 * 老存档没有该字段时，用 lastActiveDate 补 1 条（当天即为一次打卡）。
 */
export function normalizeActiveDates(
  value: unknown,
  lastActiveDate: unknown,
): string[] {
  const dates = new Set<string>();
  if (Array.isArray(value)) {
    for (const item of value) {
      if (isDateString(item)) dates.add(item);
    }
  }
  if (dates.size === 0 && isDateString(lastActiveDate)) {
    dates.add(lastActiveDate);
  }
  return [...dates].sort().slice(-ACTIVE_DATES_KEEP_DAYS);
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
    activeDates: normalizeActiveDates(source.activeDates, source.lastActiveDate),
    streakDays: asNonNegativeInt(source.streakDays, defaults.streakDays),
    dailyGoal,
    todayDate: isDateString(source.todayDate) ? source.todayDate : null,
    todaySolved: asNonNegativeInt(source.todaySolved, defaults.todaySolved),
    makeupAvailable: typeof source.makeupAvailable === 'boolean' ? source.makeupAvailable : defaults.makeupAvailable,
    streakBeforeBreak: asNonNegativeInt(source.streakBeforeBreak, defaults.streakBeforeBreak),
  };
}

/**
 * 首次进入的减动效初始值：跟随系统 `prefers-reduced-motion`。
 * 只有在没有存过设置（或字段缺失）时才用它；用户在设置里手动改过的值永远优先，
 * normalizeUserSettings 只在字段缺失时才取这里的默认值。
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** 新玩家默认设置，缺失字段时也用它补齐。 */
export function createDefaultSettings(): UserSettings {
  return {
    id: 'default',
    soundEnabled: true,
    narrationEnabled: true,
    reducedMotion: prefersReducedMotion(),
    themeId: 'cosmic',
    eyeCareMode: false,
    showPokerLabels: false,
    autoAdvance: false,
    narrationStyle: 'teacher',
    fontSize: DEFAULT_FONT_SIZE,
    hasSeenMath24Guide: false,
    fallingGhostEnabled: false,
    match3PraiseVoiceEnabled: false,
    puzzleCompanionEnabled: true,
    sceneCompanionEnabled: true,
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
  // 讲解语音与全局音效解绑：老存档缺字段（或非法值）归一化为默认开，
  // 不受 soundEnabled 影响；显式存过的 false 保留。
  const narrationEnabled =
    typeof source.narrationEnabled === 'boolean' ? source.narrationEnabled : defaults.narrationEnabled;
  const fallingGhostEnabled =
    typeof source.fallingGhostEnabled === 'boolean' ? source.fallingGhostEnabled : defaults.fallingGhostEnabled;
  const match3PraiseVoiceEnabled =
    typeof source.match3PraiseVoiceEnabled === 'boolean'
      ? source.match3PraiseVoiceEnabled
      : defaults.match3PraiseVoiceEnabled;
  const puzzleCompanionEnabled =
    typeof source.puzzleCompanionEnabled === 'boolean'
      ? source.puzzleCompanionEnabled
      : defaults.puzzleCompanionEnabled;
  const sceneCompanionEnabled =
    typeof source.sceneCompanionEnabled === 'boolean'
      ? source.sceneCompanionEnabled
      : defaults.sceneCompanionEnabled;

  return {
    ...defaults,
    ...source,
    id: defaults.id,
    themeId,
    eyeCareMode: isLightTheme(themeId),
    narrationStyle,
    fontSize,
    hasSeenMath24Guide,
    narrationEnabled,
    fallingGhostEnabled,
    match3PraiseVoiceEnabled,
    puzzleCompanionEnabled,
    sceneCompanionEnabled,
  };
}
