import { ACHIEVEMENT_DEFS } from '../../data/math24/achievements';
import { DIFFICULTY_LIST, type DifficultyId } from '../../data/math24/difficulties';
import { addDaysToDateString, isDateString, toLocalDateString } from '../game/dailyGoal';
import { dueReviewCount, isMistakeRecord } from '../game/mistakeReview';
import type {
  ReviewPuzzleRecord,
  SessionHistoryRecord,
  UnlockedAchievement,
  UserProfile,
} from '../game/types';
import { ARCADE_GAME_IDS } from '../games/types';
import type { ArcadeStatsRecord } from '../games/arcadeStats';

/**
 * 家长报告页（第 ① 项）：数据聚合纯函数。
 *
 * 只读本机已加载好的数据做计算，不读 store、不读写 IndexedDB、不发网络请求。
 * 调用方（第 ② 项的面板）在打开页面时从各 store 取数传进来，打开即算，不缓存。
 *
 * 口径（与方案 1.2 一致，写进页面小字）：
 * - 打卡：当天至少做对 1 道 24 点题（与 recordDailySolve 的计数口径一致）；
 * - 本周：过去 7 天（含今天），按本地时区算；
 * - 掌握：错题复习连续答对 2 次（MASTER_CORRECT_REVIEWS），收藏题不算错题，
 *   不进复习排期；
 * - 各模块分布：累计占比（各模块累计答题/局数占总和的比例），不按天拆——
 *   现在没有“每天各模块玩了多久”的时间戳数据源；
 * - 思维动画馆没有游玩次数统计，报告里标注“暂无统计”，不编数字。
 *
 * 地球/宇宙赛题统计的持久化位置（实施前已核实）：
 * 三者都落在同一个 `world_quiz` store，只是 key 不同——世界 `default`、
 * 地球 `earth_science`、宇宙 `cosmos_extremes`
 * （见 IndexedDbGameRepository.loadEarthQuizStats / loadCosmosQuizStats）。
 * 本函数不关心 key，只收三组已加载好的 { totalAnswered, totalCorrect }。
 */

/** 本周天数（含今天）。 */
export const REPORT_WEEK_DAYS = 7;

/** 学科赛题统计里报告用到的累计字段（结构子集，三个模块的记录都满足）。 */
export interface ModuleQuizStats {
  totalAnswered: number;
  totalCorrect: number;
}

export interface ParentReportInput {
  profile: UserProfile;
  history: readonly SessionHistoryRecord[];
  reviewBank: readonly ReviewPuzzleRecord[];
  quizStats: {
    /** 地球课堂赛题统计。 */
    science: ModuleQuizStats;
    /** 世界之最赛题统计。 */
    world: ModuleQuizStats;
    /** 宇宙科普赛题统计。 */
    cosmos: ModuleQuizStats;
  };
  arcade: ArcadeStatsRecord;
  achievements: readonly UnlockedAchievement[];
}

export interface CheckinDay {
  /** 本地日期 YYYY-MM-DD。 */
  date: string;
  /** 当天是否打卡（至少做对 1 道 24 点题）。 */
  checkedIn: boolean;
  isToday: boolean;
}

export interface ReviewSummary {
  /** 错题总数（不含收藏）。 */
  total: number;
  /** 已掌握数（复习连续答对 2 次）。 */
  mastered: number;
  /** 待复习数（未掌握的错题）。 */
  pending: number;
  /** 今日到期未复习的错题数。 */
  dueToday: number;
  /** 掌握率 0..1；没有错题时为 null（无分母，不编数字）。 */
  masteryRate: number | null;
  /** 待复习错题按难度分的计数，5 个难度键齐全（含 0）。 */
  byDifficulty: Record<DifficultyId, number>;
}

export type ModuleShareId = 'math24' | 'science' | 'world' | 'cosmos' | 'arcade' | 'puzzles';

export interface ModuleShare {
  id: ModuleShareId;
  title: string;
  /** 累计答题/局数；思维动画馆无统计时为 null。 */
  count: number | null;
  /** 占全部模块累计量之比 0..1；无统计或总量为 0 时为 0。 */
  share: number;
  /** 该模块是否有统计数据。 */
  hasStats: boolean;
}

export interface LatestAchievement {
  id: string;
  title: string;
  unlockedAt: number;
}

export interface WeekSummary {
  /** 本周局数。 */
  sessions: number;
  /** 本周做对题数。 */
  solved: number;
  /** 本周最高分（无对局时为 0）。 */
  bestScore: number;
  /** 本周最高连击（无对局时为 0）。 */
  bestCombo: number;
}

export interface ParentReport {
  /** 本周起始日期 YYYY-MM-DD（今天往前 6 天，本地时区）。 */
  weekStart: string;
  /** 本周结束日期 YYYY-MM-DD（今天）。 */
  weekEnd: string;
  /** 本周 7 天的打卡格子（weekStart → 今天）。 */
  checkinDays: CheckinDay[];
  /** 本周打卡天数。 */
  checkinCount: number;
  /** 连续打卡天数（与首页一致）。 */
  streakDays: number;
  /** 今日已做题数（跨天后尚未做题时为 0）。 */
  todaySolved: number;
  /** 每日目标题数。 */
  dailyGoal: number;
  /** 断签后是否还有一次补签机会。 */
  makeupAvailable: boolean;
  review: ReviewSummary;
  /** 各模块累计占比（24 点 / 地球 / 世界 / 宇宙 / 街机 / 思维动画馆）。 */
  modules: ModuleShare[];
  /** 已解锁成就数。 */
  unlockedAchievements: number;
  /** 成就总数（8 枚）。 */
  totalAchievements: number;
  /** 最近解锁的一枚成就；未解锁过任何成就时为 null。 */
  latestAchievement: LatestAchievement | null;
  /** 本周 24 点小结（只从 session_history 的 completedAt 派生）。 */
  week: WeekSummary;
}

/** 本地日期字符串对应的当天 00:00（本地时区）时间戳；非法输入返回 null。 */
function localDayStartMs(dateStr: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return null;
  const ms = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).getTime();
  return Number.isNaN(ms) ? null : ms;
}

function buildCheckinDays(activeDates: readonly string[], today: string): CheckinDay[] {
  const weekStart = addDaysToDateString(today, -(REPORT_WEEK_DAYS - 1)) ?? today;
  const known = new Set(activeDates.filter((date) => isDateString(date)));
  const days: CheckinDay[] = [];
  let cursor: string | null = weekStart;
  for (let i = 0; i < REPORT_WEEK_DAYS && cursor !== null; i += 1) {
    days.push({ date: cursor, checkedIn: known.has(cursor), isToday: cursor === today });
    cursor = addDaysToDateString(cursor, 1);
  }
  return days;
}

function buildReviewSummary(
  reviewBank: readonly ReviewPuzzleRecord[],
  nowMs: number,
): ReviewSummary {
  const mistakes = reviewBank.filter((record) => isMistakeRecord(record));
  const mastered = mistakes.filter((record) => record.mastered).length;
  const byDifficulty: Record<DifficultyId, number> = {
    starter: 0,
    easy: 0,
    medium: 0,
    hard: 0,
    pro: 0,
  };
  for (const record of mistakes) {
    if (!record.mastered) byDifficulty[record.difficulty] += 1;
  }
  return {
    total: mistakes.length,
    mastered,
    pending: mistakes.length - mastered,
    dueToday: dueReviewCount(reviewBank, nowMs),
    masteryRate: mistakes.length === 0 ? null : mastered / mistakes.length,
    byDifficulty,
  };
}

function buildModuleShares(input: ParentReportInput): ModuleShare[] {
  const arcadePlays = ARCADE_GAME_IDS.reduce(
    (sum, id) => sum + (input.arcade.games[id]?.plays ?? 0),
    0,
  );
  const counts: Array<{ id: ModuleShareId; title: string; count: number | null }> = [
    { id: 'math24', title: '24 点', count: input.profile.totalSolved },
    { id: 'science', title: '地球课堂', count: input.quizStats.science.totalAnswered },
    { id: 'world', title: '世界之最', count: input.quizStats.world.totalAnswered },
    { id: 'cosmos', title: '宇宙科普', count: input.quizStats.cosmos.totalAnswered },
    { id: 'arcade', title: '益智游戏馆', count: arcadePlays },
    // 思维动画馆没有游玩次数统计，不编数字。
    { id: 'puzzles', title: '思维动画馆', count: null },
  ];
  const total = counts.reduce((sum, entry) => sum + (entry.count ?? 0), 0);
  return counts.map((entry) => ({
    id: entry.id,
    title: entry.title,
    count: entry.count,
    share: entry.count === null || total === 0 ? 0 : entry.count / total,
    hasStats: entry.count !== null,
  }));
}

function buildLatestAchievement(
  achievements: readonly UnlockedAchievement[],
): LatestAchievement | null {
  if (achievements.length === 0) return null;
  const latest = achievements.reduce((best, current) =>
    current.unlockedAt > best.unlockedAt ? current : best,
  );
  const def = ACHIEVEMENT_DEFS.find((item) => item.id === latest.id);
  return { id: latest.id, title: def?.title ?? latest.id, unlockedAt: latest.unlockedAt };
}

function buildWeekSummary(
  history: readonly SessionHistoryRecord[],
  weekStartMs: number,
  nowMs: number,
): WeekSummary {
  const weekSessions = history.filter(
    (record) => record.completedAt >= weekStartMs && record.completedAt <= nowMs,
  );
  return {
    sessions: weekSessions.length,
    solved: weekSessions.reduce((sum, record) => sum + record.solvedCount, 0),
    bestScore: weekSessions.reduce((best, record) => Math.max(best, record.score), 0),
    bestCombo: weekSessions.reduce((best, record) => Math.max(best, record.maxCombo), 0),
  };
}

/**
 * 聚合家长报告视图模型。本周 = 过去 7 天（含今天），按本地时区算。
 * 输入为空存档时返回全零/空态，不抛错。
 */
export function buildParentReport(input: ParentReportInput, now = new Date()): ParentReport {
  const { profile } = input;
  const nowMs = now.getTime();
  const today = toLocalDateString(now);
  const weekStart = addDaysToDateString(today, -(REPORT_WEEK_DAYS - 1)) ?? today;
  const weekStartMs = localDayStartMs(weekStart) ?? nowMs;
  const checkinDays = buildCheckinDays(profile.activeDates ?? [], today);

  return {
    weekStart,
    weekEnd: today,
    checkinDays,
    checkinCount: checkinDays.filter((day) => day.checkedIn).length,
    streakDays: profile.streakDays,
    todaySolved: profile.todayDate === today ? profile.todaySolved : 0,
    dailyGoal: profile.dailyGoal,
    makeupAvailable: profile.makeupAvailable,
    review: buildReviewSummary(input.reviewBank, nowMs),
    modules: buildModuleShares(input),
    unlockedAchievements: input.achievements.length,
    totalAchievements: ACHIEVEMENT_DEFS.length,
    latestAchievement: buildLatestAchievement(input.achievements),
    week: buildWeekSummary(input.history, weekStartMs, nowMs),
  };
}

/** 难度中文名（供报告页按难度展示待复习数时复用）。 */
export const DIFFICULTY_LABELS: Record<DifficultyId, string> = Object.fromEntries(
  DIFFICULTY_LIST.map((item) => [item.id, item.label]),
) as Record<DifficultyId, string>;
