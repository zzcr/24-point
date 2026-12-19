import { ACHIEVEMENT_DEFS } from '../../data/math24/achievements';
import { DIFFICULTY_LIST, type DifficultyId } from '../../data/math24/difficulties';
import { addDaysToDateString, isDateString, toLocalDateString } from '../game/dailyGoal';
import { dueReviewCount, isMistakeRecord } from '../game/mistakeReview';
import type { ReviewPuzzleRecord, SessionHistoryRecord, UnlockedAchievement, UserProfile } from '../game/types';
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
 * - 思维动画馆（第三批第 15 项）：听讲 = 连续播放把一题讲解完整播完
 *   （重听重复计数，手动翻到最后一步不算）；时长 = 累计讲解播放时长
 *   （不含暂停与检查点等待）；「听完」= 听完过的例题数，「掌握」=
 *   理解检验 3 道变式全对的例题数，两者分开呈现、互不替代。
 *   统计只存本机 localStorage，老存档无统计时按 0 显示，不编数字。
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
  /**
   * 思维动画馆学习统计（第 15 项）。老调用方不传时按全零处理，
   * 与老存档无统计数据时的显示一致。
   */
  puzzles?: PuzzleLearningInput;
}

/** 思维动画馆统计输入：调用方从 localStorage 三个键 + 题库汇总后传入。 */
export interface PuzzleLearningInput {
  /** 累计听讲次数（完整播完一题计 1 次，重听重复计数）。 */
  totalListens: number;
  /** 累计讲解播放时长（毫秒）。 */
  totalDurationMs: number;
  /** 按年级（键 '1'..'6'）的听讲次数与时长。 */
  byGrade: Readonly<Record<string, { listens: number; durationMs: number }>>;
  /** 按专题的听讲次数与时长。 */
  byTopic: Readonly<Record<string, { listens: number; durationMs: number }>>;
  /** 已听完的例题数（seen 与题库取交集后计数）。 */
  seenCount: number;
  /** 已掌握的例题数（mastery 与题库取交集后计数）。 */
  masteredCount: number;
  /** 题库例题总数。 */
  totalProblems: number;
}

export interface PuzzleGradeStat {
  grade: number;
  listens: number;
  durationMs: number;
}

export interface PuzzleTopicStat {
  topic: string;
  listens: number;
  durationMs: number;
}

export interface PuzzleLearningSummary {
  totalListens: number;
  totalDurationMs: number;
  /** 已听完例题数 / 已掌握例题数 / 例题总数，分开呈现。 */
  seenCount: number;
  masteredCount: number;
  totalProblems: number;
  /** 1..6 年级齐全（含 0 次）。 */
  byGrade: PuzzleGradeStat[];
  /** 只列听过的专题，按次数降序（同次数按时长降序）。 */
  byTopic: PuzzleTopicStat[];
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
  /** 累计答题/局数/听讲次数；无统计数据时为 0（不再用 null）。 */
  count: number;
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
  /** 思维动画馆学习统计（听讲次数/时长/年级专题分布/听完与掌握）。 */
  puzzleLearning: PuzzleLearningSummary;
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

function buildReviewSummary(reviewBank: readonly ReviewPuzzleRecord[], nowMs: number): ReviewSummary {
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
  const arcadePlays = ARCADE_GAME_IDS.reduce((sum, id) => sum + (input.arcade.games[id]?.plays ?? 0), 0);
  const counts: Array<{ id: ModuleShareId; title: string; count: number }> = [
    { id: 'math24', title: '24 点', count: input.profile.totalSolved },
    { id: 'science', title: '地球课堂', count: input.quizStats.science.totalAnswered },
    { id: 'world', title: '世界之最', count: input.quizStats.world.totalAnswered },
    { id: 'cosmos', title: '宇宙科普', count: input.quizStats.cosmos.totalAnswered },
    { id: 'arcade', title: '益智游戏馆', count: arcadePlays },
    // 思维动画馆按听讲次数计（完整播完一题计 1 次）；无统计的老存档为 0。
    { id: 'puzzles', title: '思维动画馆', count: toCount(input.puzzles?.totalListens) },
  ];
  const total = counts.reduce((sum, entry) => sum + entry.count, 0);
  return counts.map((entry) => ({
    id: entry.id,
    title: entry.title,
    count: entry.count,
    share: total === 0 ? 0 : entry.count / total,
    hasStats: true,
  }));
}

/** 非负有限数归一化：老存档缺字段/垃圾值归 0，不编数字。 */
function toCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

function buildPuzzleLearning(input: ParentReportInput): PuzzleLearningSummary {
  const puzzles = input.puzzles;
  const byGrade: PuzzleGradeStat[] = [1, 2, 3, 4, 5, 6].map((grade) => {
    const bucket = puzzles?.byGrade[String(grade)];
    return {
      grade,
      listens: toCount(bucket?.listens),
      durationMs: toCount(bucket?.durationMs),
    };
  });
  const byTopic: PuzzleTopicStat[] = Object.entries(puzzles?.byTopic ?? {})
    .map(([topic, bucket]) => ({
      topic,
      listens: toCount(bucket?.listens),
      durationMs: toCount(bucket?.durationMs),
    }))
    .filter((entry) => entry.topic && entry.listens > 0)
    .sort((a, b) => b.listens - a.listens || b.durationMs - a.durationMs);
  return {
    totalListens: toCount(puzzles?.totalListens),
    totalDurationMs: toCount(puzzles?.totalDurationMs),
    seenCount: toCount(puzzles?.seenCount),
    masteredCount: toCount(puzzles?.masteredCount),
    totalProblems: toCount(puzzles?.totalProblems),
    byGrade,
    byTopic,
  };
}

function buildLatestAchievement(achievements: readonly UnlockedAchievement[]): LatestAchievement | null {
  if (achievements.length === 0) return null;
  const latest = achievements.reduce((best, current) => (current.unlockedAt > best.unlockedAt ? current : best));
  const def = ACHIEVEMENT_DEFS.find((item) => item.id === latest.id);
  return { id: latest.id, title: def?.title ?? latest.id, unlockedAt: latest.unlockedAt };
}

function buildWeekSummary(history: readonly SessionHistoryRecord[], weekStartMs: number, nowMs: number): WeekSummary {
  const weekSessions = history.filter((record) => record.completedAt >= weekStartMs && record.completedAt <= nowMs);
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
    puzzleLearning: buildPuzzleLearning(input),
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
