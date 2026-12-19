import { describe, expect, it } from 'vitest';
import {
  PUZZLE_STATS_STORAGE_KEY,
  clearPuzzleStats,
  emptyPuzzleStats,
  formatPuzzleDuration,
  loadPuzzleStats,
  normalizePuzzleStats,
  recordPuzzleListen,
  type PuzzleStatsStorageLike,
} from '../core/puzzles/puzzleStats';

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const storage: PuzzleStatsStorageLike = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
  return { storage, data };
}

describe('思维动画馆学习统计（第 15 项）', () => {
  it('无存档/老存档归一化为全零，不抛错', () => {
    const { storage } = fakeStorage();
    expect(loadPuzzleStats(storage)).toEqual(emptyPuzzleStats());
    expect(normalizePuzzleStats(null)).toEqual(emptyPuzzleStats());
    expect(normalizePuzzleStats('garbage')).toEqual(emptyPuzzleStats());
    expect(normalizePuzzleStats([1, 2])).toEqual(emptyPuzzleStats());
    // 字段缺失/类型不对逐项归 0，合法字段保留。
    expect(
      normalizePuzzleStats({
        totalListens: 3,
        totalDurationMs: 'x',
        byGrade: { '2': { listens: 2, durationMs: 5000 }, bad: 7 },
        byTopic: { 排队问题: { listens: 1, durationMs: 2000 }, 空: { listens: 0, durationMs: 0 } },
        lastListenedAt: -5,
      }),
    ).toEqual({
      version: 1,
      totalListens: 3,
      totalDurationMs: 0,
      byGrade: { '2': { listens: 2, durationMs: 5000 } },
      byTopic: { 排队问题: { listens: 1, durationMs: 2000 } },
      lastListenedAt: 0,
    });
    const broken = fakeStorage({ [PUZZLE_STATS_STORAGE_KEY]: '{not json' });
    expect(loadPuzzleStats(broken.storage)).toEqual(emptyPuzzleStats());
  });

  it('记录听讲：总数/年级/专题同步累加，重听重复计数', () => {
    const { storage, data } = fakeStorage();
    recordPuzzleListen({ grade: 1, topic: '排队问题', durationMs: 30_000, now: 1000 }, storage);
    recordPuzzleListen({ grade: 1, topic: '排队问题', durationMs: 25_000, now: 2000 }, storage);
    const stats = recordPuzzleListen({ grade: 3, topic: '鸡兔同笼', durationMs: 40_000, now: 3000 }, storage);

    expect(stats.totalListens).toBe(3);
    expect(stats.totalDurationMs).toBe(95_000);
    expect(stats.byGrade).toEqual({
      '1': { listens: 2, durationMs: 55_000 },
      '3': { listens: 1, durationMs: 40_000 },
    });
    expect(stats.byTopic).toEqual({
      排队问题: { listens: 2, durationMs: 55_000 },
      鸡兔同笼: { listens: 1, durationMs: 40_000 },
    });
    expect(stats.lastListenedAt).toBe(3000);
    // 落盘后重新读一致；与 seen/mastery 用不同的键，互不覆盖。
    expect(loadPuzzleStats(storage)).toEqual(stats);
    expect([...data.keys()]).toEqual([PUZZLE_STATS_STORAGE_KEY]);
  });

  it('非法年级/空专题只计总数；时长钳制到 [0, 2 小时]', () => {
    const { storage } = fakeStorage();
    const stats = recordPuzzleListen({ grade: 9, topic: '  ', durationMs: -100, now: 1 }, storage);
    expect(stats.totalListens).toBe(1);
    expect(stats.totalDurationMs).toBe(0);
    expect(stats.byGrade).toEqual({});
    expect(stats.byTopic).toEqual({});

    const capped = recordPuzzleListen(
      { grade: 2, topic: '植树问题', durationMs: 99 * 60 * 60 * 1000, now: 2 },
      storage,
    );
    expect(capped.totalDurationMs).toBe(2 * 60 * 60 * 1000);
  });

  it('清空统计后归零', () => {
    const { storage } = fakeStorage();
    recordPuzzleListen({ grade: 1, topic: '排队问题', durationMs: 1000, now: 1 }, storage);
    clearPuzzleStats(storage);
    expect(loadPuzzleStats(storage)).toEqual(emptyPuzzleStats());
  });

  it('时长文案', () => {
    expect(formatPuzzleDuration(0)).toBe('0 秒');
    expect(formatPuzzleDuration(45_000)).toBe('45 秒');
    expect(formatPuzzleDuration(60_000)).toBe('1 分钟');
    expect(formatPuzzleDuration(95_000)).toBe('1 分 35 秒');
    expect(formatPuzzleDuration(-1)).toBe('0 秒');
  });
});
