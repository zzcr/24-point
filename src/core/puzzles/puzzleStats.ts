/**
 * 思维动画馆学习统计（第三批第 15 项）：听讲次数、时长、年级/专题分布。
 *
 * 只存本机 localStorage（starsprout.puzzle.stats.v1），不联网、不上报；
 * IndexedDB 保持 v4 不动。与另外两个键分开记：
 * - 听完：starsprout.puzzle.seen.v1（听完过的题目 id 列表）；
 * - 掌握：starsprout.puzzle.mastery.v1（理解检验全对的例题）；
 * - 本模块：听讲的次数与时长（同一题重听会重复计数）。
 *
 * 口径：一次「听讲」= 连续播放把一题讲解完整播完（播放器 onDone）。
 * 手动点圆点/下一步翻到最后一步只标「听完」，不计听讲次数与时长。
 * 时长 = 该轮讲解的实际播放累计（不含暂停与讲中检查点等待作答的时间）。
 */

export const PUZZLE_STATS_STORAGE_KEY = 'starsprout.puzzle.stats.v1';

/** 单次听讲时长上限（2 小时）：防时钟异常把累计时长撑爆。 */
const MAX_LISTEN_DURATION_MS = 2 * 60 * 60 * 1000;

export interface PuzzleListenBucket {
  /** 听讲次数。 */
  listens: number;
  /** 累计讲解播放时长（毫秒）。 */
  durationMs: number;
}

export interface PuzzleStats {
  version: 1;
  /** 累计听讲次数（重听同一题重复计数）。 */
  totalListens: number;
  /** 累计讲解播放时长（毫秒）。 */
  totalDurationMs: number;
  /** 按年级（键 '1'..'6'）的听讲次数与时长。 */
  byGrade: Record<string, PuzzleListenBucket>;
  /** 按专题的听讲次数与时长。 */
  byTopic: Record<string, PuzzleListenBucket>;
  /** 最近一次听完的时间戳（毫秒）；从未听过为 0。 */
  lastListenedAt: number;
}

export interface PuzzleStatsStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export function emptyPuzzleStats(): PuzzleStats {
  return {
    version: 1,
    totalListens: 0,
    totalDurationMs: 0,
    byGrade: {},
    byTopic: {},
    lastListenedAt: 0,
  };
}

function defaultStorage(): PuzzleStatsStorageLike | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** 非负有限数归一化：垃圾值归 0，小数向下取整。 */
function toCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

function normalizeBucket(value: unknown): PuzzleListenBucket | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as { listens?: unknown; durationMs?: unknown };
  const bucket = { listens: toCount(record.listens), durationMs: toCount(record.durationMs) };
  return bucket.listens > 0 || bucket.durationMs > 0 ? bucket : null;
}

function normalizeBuckets(value: unknown): Record<string, PuzzleListenBucket> {
  const result: Record<string, PuzzleListenBucket> = {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) return result;
  for (const [key, raw] of Object.entries(value)) {
    if (!key) continue;
    const bucket = normalizeBucket(raw);
    if (bucket) result[key] = bucket;
  }
  return result;
}

/**
 * 老存档/垃圾值归一化：无统计数据（首次打开、老版本存档）返回全零，
 * 字段缺失或类型不对的逐项归 0/丢弃，不抛错、不编数字。
 */
export function normalizePuzzleStats(raw: unknown): PuzzleStats {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return emptyPuzzleStats();
  const record = raw as Record<string, unknown>;
  return {
    version: 1,
    totalListens: toCount(record.totalListens),
    totalDurationMs: toCount(record.totalDurationMs),
    byGrade: normalizeBuckets(record.byGrade),
    byTopic: normalizeBuckets(record.byTopic),
    lastListenedAt: toCount(record.lastListenedAt),
  };
}

export function loadPuzzleStats(storage: PuzzleStatsStorageLike | null = defaultStorage()): PuzzleStats {
  if (!storage) return emptyPuzzleStats();
  try {
    const raw = storage.getItem(PUZZLE_STATS_STORAGE_KEY);
    if (!raw) return emptyPuzzleStats();
    return normalizePuzzleStats(JSON.parse(raw) as unknown);
  } catch {
    return emptyPuzzleStats();
  }
}

export function savePuzzleStats(stats: PuzzleStats, storage: PuzzleStatsStorageLike | null = defaultStorage()): void {
  if (!storage) return;
  try {
    storage.setItem(PUZZLE_STATS_STORAGE_KEY, JSON.stringify(normalizePuzzleStats(stats)));
  } catch {
    // 统计是可丢失的本机记录，写失败不应影响听讲流程。
  }
}

export interface PuzzleListenRecord {
  /** 题目年级 1..6；非法值只计总数、不进年级分布。 */
  grade: number;
  /** 题目专题；空串只计总数、不进专题分布。 */
  topic: string;
  /** 本轮讲解实际播放时长（毫秒），内部钳制到 [0, 2 小时]。 */
  durationMs: number;
  /** 听完时间戳，默认现在。 */
  now?: number;
}

/**
 * 记录一次完整听讲：总数、年级、专题三处同步累加并落盘，返回更新后的统计。
 * 变式题按其本身的年级/专题记（与例题同年级同专题）。
 */
export function recordPuzzleListen(
  record: PuzzleListenRecord,
  storage: PuzzleStatsStorageLike | null = defaultStorage(),
): PuzzleStats {
  const stats = loadPuzzleStats(storage);
  const durationMs = Math.min(toCount(record.durationMs), MAX_LISTEN_DURATION_MS);

  stats.totalListens += 1;
  stats.totalDurationMs += durationMs;
  stats.lastListenedAt = record.now ?? Date.now();

  if (Number.isInteger(record.grade) && record.grade >= 1 && record.grade <= 6) {
    const key = String(record.grade);
    const bucket = stats.byGrade[key] ?? { listens: 0, durationMs: 0 };
    bucket.listens += 1;
    bucket.durationMs += durationMs;
    stats.byGrade[key] = bucket;
  }

  const topic = record.topic.trim().slice(0, 40);
  if (topic) {
    const bucket = stats.byTopic[topic] ?? { listens: 0, durationMs: 0 };
    bucket.listens += 1;
    bucket.durationMs += durationMs;
    stats.byTopic[topic] = bucket;
  }

  savePuzzleStats(stats, storage);
  return stats;
}

/** 清空统计（家长报告「清空全部数据」时调用）。 */
export function clearPuzzleStats(storage: PuzzleStatsStorageLike | null = defaultStorage()): void {
  if (!storage) return;
  try {
    if (storage.removeItem) storage.removeItem(PUZZLE_STATS_STORAGE_KEY);
    else storage.setItem(PUZZLE_STATS_STORAGE_KEY, JSON.stringify(emptyPuzzleStats()));
  } catch {
    // 同 savePuzzleStats：清空失败不阻塞重置流程。
  }
}

/** 时长文案：不足 1 分钟显示秒，之后显示「X 分」或「X 分 Y 秒」。 */
export function formatPuzzleDuration(durationMs: number): string {
  const totalSeconds = Math.round(toCount(durationMs) / 1000);
  if (totalSeconds < 60) return `${totalSeconds} 秒`;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return seconds === 0 ? `${minutes} 分钟` : `${minutes} 分 ${seconds} 秒`;
}
