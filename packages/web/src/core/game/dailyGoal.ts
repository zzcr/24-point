import type { UserProfile } from './types';

/** 默认每日目标：每天做 5 题。 */
export const DEFAULT_DAILY_GOAL = 5;

/** 打卡日期只保留最近 14 天。 */
export const ACTIVE_DATES_KEEP_DAYS = 14;

/** 日期字符串格式 YYYY-MM-DD（本地时区）。 */
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isDateString(value: unknown): value is string {
  return typeof value === 'string' && DATE_PATTERN.test(value);
}

/** Date → 本地日期字符串 YYYY-MM-DD（按用户本地时区，不用 UTC）。 */
export function toLocalDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** 日期字符串加减天数；非法输入返回 null。 */
export function addDaysToDateString(dateStr: string, days: number): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(date.getTime())) return null;
  date.setDate(date.getDate() + days);
  return toLocalDateString(date);
}

/**
 * 打卡日期维护：把今天记入最近 14 天的打卡日期，并丢掉 14 天之外的旧日期。
 * 纯函数；老存档缺字段时按空数组处理（归一化在 normalizeUserProfile 里做）。
 */
export function updateActiveDates(
  activeDates: readonly string[] | undefined,
  today: string,
): string[] {
  const cutoff = addDaysToDateString(today, -(ACTIVE_DATES_KEEP_DAYS - 1));
  const dates = new Set<string>();
  for (const date of activeDates ?? []) {
    if (!isDateString(date)) continue;
    if (cutoff !== null && date < cutoff) continue;
    if (date > today) continue;
    dates.add(date);
  }
  dates.add(today);
  return [...dates].sort();
}

export interface DailySolveResult {
  profile: UserProfile;
  /** 本次做题是否刚好做满当日目标（只在从 goal-1 到 goal 的那一刻为 true）。 */
  goalReached: boolean;
}

/**
 * 记录一次做题：更新今日计数与连续打卡。纯函数，调用方负责持久化。
 *
 * - 同一天多次做题：只累加今日计数，连续天数不变；
 * - 昨天做过、今天第一次做题：连续天数 +1；
 * - 断签（上次做题距今 ≥2 天）：连续天数回到 1，但留一次补签机会，
 *   不做任何惩罚性扣减，只庆祝到场。
 */
export function recordDailySolve(profile: UserProfile, now = new Date()): DailySolveResult {
  const today = toLocalDateString(now);
  const yesterday = addDaysToDateString(today, -1);

  let { streakDays, makeupAvailable, streakBeforeBreak } = profile;
  let todaySolved = profile.todayDate === today ? profile.todaySolved : 0;

  if (profile.lastActiveDate !== today) {
    if (profile.lastActiveDate === yesterday) {
      // 连续：昨天做过，今天继续。
      streakDays += 1;
      makeupAvailable = false;
      streakBeforeBreak = 0;
    } else if (profile.lastActiveDate !== null && streakDays > 0) {
      // 断签：只把计数回到 1，并给一次补签机会；绝不惩罚缺席。
      streakBeforeBreak = streakDays;
      streakDays = 1;
      makeupAvailable = true;
    } else {
      // 首日或此前从未打卡。
      streakDays = 1;
      makeupAvailable = false;
      streakBeforeBreak = 0;
    }
  }

  todaySolved += 1;
  const goalReached = todaySolved === profile.dailyGoal;

  return {
    profile: {
      ...profile,
      lastActiveDate: today,
      activeDates: updateActiveDates(profile.activeDates, today),
      streakDays,
      todayDate: today,
      todaySolved,
      makeupAvailable,
      streakBeforeBreak,
      updatedAt: now.getTime(),
    },
    goalReached,
  };
}

/**
 * 使用一次补签：把连续天数接回断签前的值 +1（计入今天）。
 * 没有可用补签机会时返回 null。
 */
export function useStreakMakeup(profile: UserProfile, now = new Date()): UserProfile | null {
  if (!profile.makeupAvailable) return null;
  return {
    ...profile,
    streakDays: profile.streakBeforeBreak + 1,
    makeupAvailable: false,
    streakBeforeBreak: 0,
    updatedAt: now.getTime(),
  };
}

export interface TodayProgress {
  solved: number;
  goal: number;
  streakDays: number;
  goalReached: boolean;
  makeupAvailable: boolean;
}

/** 首页展示用的今日进度：跨天后尚未做题时，今日计数按 0 显示。 */
export function todayProgress(profile: UserProfile, now = new Date()): TodayProgress {
  const today = toLocalDateString(now);
  const solved = profile.todayDate === today ? profile.todaySolved : 0;
  return {
    solved,
    goal: profile.dailyGoal,
    streakDays: profile.streakDays,
    goalReached: solved >= profile.dailyGoal,
    makeupAvailable: profile.makeupAvailable,
  };
}
