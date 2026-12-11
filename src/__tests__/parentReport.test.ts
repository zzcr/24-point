import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { createDefaultProfile, normalizeUserProfile } from '../core/game/defaults';
import { recordDailySolve, updateActiveDates, useStreakMakeup } from '../core/game/dailyGoal';
import type { ReviewPuzzleRecord, SessionHistoryRecord, UnlockedAchievement, UserProfile } from '../core/game/types';
import { createDefaultArcadeStats } from '../core/games/arcadeStats';
import { buildParentReport, type ParentReportInput } from '../core/report/parentReport';
import { STORES, Star24Database } from '../infrastructure/storage/db';
import { IndexedDbGameRepository } from '../infrastructure/data/indexeddb/IndexedDbGameRepository';

/** 本地时间 2026-12-10（周四）中午，本周 = 12-04 ~ 12-10。 */
const dec10 = new Date(2026, 11, 10, 12, 0, 0);

function profileWith(overrides: Partial<UserProfile>): UserProfile {
  return { ...createDefaultProfile(), ...overrides };
}

function historyRecord(overrides: Partial<SessionHistoryRecord>): SessionHistoryRecord {
  return {
    sessionId: 's1',
    mode: 'training',
    variant: 'mission',
    difficulty: 'easy',
    completedAt: dec10.getTime(),
    totalQuestions: 5,
    solvedCount: 4,
    skippedCount: 1,
    score: 120,
    maxCombo: 3,
    totalElapsedMs: 60_000,
    starsEarned: 2,
    rank: 'A',
    hintsUsedTotal: 0,
    results: [],
    ...overrides,
  };
}

function reviewRecord(overrides: Partial<ReviewPuzzleRecord>): ReviewPuzzleRecord {
  return {
    key: '1-2-3-4',
    numbers: [1, 2, 3, 4],
    difficulty: 'easy',
    bestExpression: '(1+2+3)*4',
    requiresFraction: false,
    reason: 'skipped',
    attempts: 1,
    mastered: false,
    addedAt: dec10.getTime(),
    updatedAt: dec10.getTime(),
    nextReviewAt: dec10.getTime(),
    correctReviews: 0,
    ...overrides,
  };
}

function emptyInput(overrides: Partial<ParentReportInput> = {}): ParentReportInput {
  return {
    profile: createDefaultProfile(),
    history: [],
    reviewBank: [],
    quizStats: {
      science: { totalAnswered: 0, totalCorrect: 0 },
      world: { totalAnswered: 0, totalCorrect: 0 },
      cosmos: { totalAnswered: 0, totalCorrect: 0 },
    },
    arcade: createDefaultArcadeStats(),
    achievements: [],
    ...overrides,
  };
}

describe('buildParentReport（空存档）', () => {
  it('全零/空态，不抛错', () => {
    const report = buildParentReport(emptyInput(), dec10);

    expect(report.weekStart).toBe('2026-12-04');
    expect(report.weekEnd).toBe('2026-12-10');
    expect(report.checkinDays).toHaveLength(7);
    expect(report.checkinDays[0]).toEqual({ date: '2026-12-04', checkedIn: false, isToday: false });
    expect(report.checkinDays[6]).toEqual({ date: '2026-12-10', checkedIn: false, isToday: true });
    expect(report.checkinCount).toBe(0);
    expect(report.streakDays).toBe(0);
    expect(report.todaySolved).toBe(0);
    expect(report.dailyGoal).toBe(5);
    expect(report.makeupAvailable).toBe(false);
    expect(report.review).toEqual({
      total: 0,
      mastered: 0,
      pending: 0,
      dueToday: 0,
      masteryRate: null,
      byDifficulty: { starter: 0, easy: 0, medium: 0, hard: 0, pro: 0 },
    });
    expect(report.modules.map((m) => m.share)).toEqual([0, 0, 0, 0, 0, 0]);
    // 第 15 项：思维动画馆不再为 null，无统计的老存档按 0 次显示。
    expect(report.modules.find((m) => m.id === 'puzzles')).toEqual({
      id: 'puzzles',
      title: '思维动画馆',
      count: 0,
      share: 0,
      hasStats: true,
    });
    expect(report.puzzleLearning).toEqual({
      totalListens: 0,
      totalDurationMs: 0,
      seenCount: 0,
      masteredCount: 0,
      totalProblems: 0,
      byGrade: [1, 2, 3, 4, 5, 6].map((grade) => ({ grade, listens: 0, durationMs: 0 })),
      byTopic: [],
    });
    expect(report.unlockedAchievements).toBe(0);
    expect(report.totalAchievements).toBe(8);
    expect(report.latestAchievement).toBeNull();
    expect(report.week).toEqual({ sessions: 0, solved: 0, bestScore: 0, bestCombo: 0 });
  });
});

describe('buildParentReport（本周边界）', () => {
  it('本周跨月：12-01 的本周从 11-25 开始', () => {
    const report = buildParentReport(emptyInput(), new Date(2026, 11, 1, 12, 0, 0));
    expect(report.weekStart).toBe('2026-11-25');
    expect(report.weekEnd).toBe('2026-12-01');
    expect(report.checkinDays.map((d) => d.date)).toEqual([
      '2026-11-25',
      '2026-11-26',
      '2026-11-27',
      '2026-11-28',
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
    ]);
  });

  it('本周小结只含本周对局：本周起始 00:00 恰好计入，前 1 秒不计', () => {
    const weekStartMs = new Date(2026, 11, 4, 0, 0, 0).getTime();
    const report = buildParentReport(
      emptyInput({
        history: [
          historyRecord({ sessionId: 'in', completedAt: weekStartMs, solvedCount: 5, score: 200, maxCombo: 5 }),
          historyRecord({ sessionId: 'out', completedAt: weekStartMs - 1000, solvedCount: 9, score: 999, maxCombo: 9 }),
          historyRecord({
            sessionId: 'future',
            completedAt: dec10.getTime() + 60_000,
            solvedCount: 9,
            score: 999,
            maxCombo: 9,
          }),
        ],
      }),
      dec10,
    );
    expect(report.week).toEqual({ sessions: 1, solved: 5, bestScore: 200, bestCombo: 5 });
  });

  it('打卡格子只数本周：14 天前的打卡不计入本周', () => {
    const report = buildParentReport(
      emptyInput({
        profile: profileWith({
          activeDates: ['2026-11-20', '2026-12-04', '2026-12-07', '2026-12-10'],
          streakDays: 3,
          lastActiveDate: '2026-12-10',
        }),
      }),
      dec10,
    );
    expect(report.checkinCount).toBe(3);
    expect(report.checkinDays.filter((d) => d.checkedIn).map((d) => d.date)).toEqual([
      '2026-12-04',
      '2026-12-07',
      '2026-12-10',
    ]);
  });
});

describe('buildParentReport（错题掌握）', () => {
  it('掌握率按错题算，收藏不算错题、不进待复习', () => {
    const report = buildParentReport(
      emptyInput({
        reviewBank: [
          reviewRecord({ key: 'a', mastered: true, correctReviews: 2, nextReviewAt: null }),
          reviewRecord({ key: 'b', difficulty: 'hard', nextReviewAt: dec10.getTime() - 1000 }),
          reviewRecord({ key: 'c', difficulty: 'hard', nextReviewAt: dec10.getTime() + 86_400_000 }),
          reviewRecord({ key: 'd', difficulty: 'pro', reason: 'bookmark', nextReviewAt: null }),
        ],
      }),
      dec10,
    );
    expect(report.review.total).toBe(3);
    expect(report.review.mastered).toBe(1);
    expect(report.review.pending).toBe(2);
    expect(report.review.dueToday).toBe(1);
    expect(report.review.masteryRate).toBeCloseTo(1 / 3);
    expect(report.review.byDifficulty).toEqual({ starter: 0, easy: 0, medium: 0, hard: 2, pro: 0 });
  });
});

describe('buildParentReport（各模块占比）', () => {
  it('占比之和为 1，24 点用 totalSolved、街机用总 plays', () => {
    const arcade = createDefaultArcadeStats();
    arcade.games['2048'].plays = 10;
    arcade.games.sudoku.plays = 10;
    const report = buildParentReport(
      emptyInput({
        profile: profileWith({ totalSolved: 40, totalMatches: 8 }),
        quizStats: {
          science: { totalAnswered: 20, totalCorrect: 18 },
          world: { totalAnswered: 10, totalCorrect: 9 },
          cosmos: { totalAnswered: 10, totalCorrect: 10 },
        },
        arcade,
      }),
      dec10,
    );
    const byId = new Map(report.modules.map((m) => [m.id, m]));
    const math24 = byId.get('math24')!;
    const science = byId.get('science')!;
    const world = byId.get('world')!;
    const cosmos = byId.get('cosmos')!;
    const arcadeShare = byId.get('arcade')!;
    expect(math24.count).toBe(40);
    expect(math24.share).toBeCloseTo(0.4);
    expect(science.share).toBeCloseTo(0.2);
    expect(world.share).toBeCloseTo(0.1);
    expect(cosmos.share).toBeCloseTo(0.1);
    expect(arcadeShare.count).toBe(20);
    expect(arcadeShare.share).toBeCloseTo(0.2);
    const totalShare = report.modules.reduce((sum, m) => sum + m.share, 0);
    expect(totalShare).toBeCloseTo(1);
  });

  it('成就：最近解锁的一枚按 unlockedAt 取', () => {
    const achievements: UnlockedAchievement[] = [
      { id: 'first_launch', unlockedAt: 1000 },
      { id: 'combo_5', unlockedAt: 3000 },
      { id: 'speed_demon', unlockedAt: 2000 },
    ];
    const report = buildParentReport(emptyInput({ achievements }), dec10);
    expect(report.unlockedAchievements).toBe(3);
    expect(report.latestAchievement).toEqual({ id: 'combo_5', title: '连击流星', unlockedAt: 3000 });
  });

  it('今日已做题数跨天后按 0 显示', () => {
    const report = buildParentReport(
      emptyInput({ profile: profileWith({ todayDate: '2026-12-09', todaySolved: 5 }) }),
      dec10,
    );
    expect(report.todaySolved).toBe(0);
  });
});

describe('activeDates（打卡日期字段）', () => {
  it('recordDailySolve：首次做题记今天，同天再做不重复', () => {
    const first = recordDailySolve(createDefaultProfile(), dec10).profile;
    expect(first.activeDates).toEqual(['2026-12-10']);
    const second = recordDailySolve(first, dec10).profile;
    expect(second.activeDates).toEqual(['2026-12-10']);
  });

  it('recordDailySolve：断签后补签，旧打卡日期保留，今天补记', () => {
    const before = profileWith({
      lastActiveDate: '2026-12-07',
      activeDates: ['2026-12-06', '2026-12-07'],
      streakDays: 3,
    });
    const afterGap = recordDailySolve(before, dec10).profile;
    expect(afterGap.streakDays).toBe(1);
    expect(afterGap.makeupAvailable).toBe(true);
    expect(afterGap.activeDates).toEqual(['2026-12-06', '2026-12-07', '2026-12-10']);
    const restored = useStreakMakeup(afterGap, dec10);
    expect(restored!.streakDays).toBe(4);
    expect(restored!.activeDates).toEqual(['2026-12-06', '2026-12-07', '2026-12-10']);
  });

  it('updateActiveDates：只留最近 14 天，丢掉更早与非法日期', () => {
    expect(updateActiveDates(['2026-11-26', '2026-11-27', 'not-a-date', '2026-12-10'], '2026-12-10')).toEqual([
      '2026-11-27',
      '2026-12-10',
    ]);
    expect(updateActiveDates(['2026-12-10', '2026-12-11'], '2026-12-10')).toEqual(['2026-12-10']);
  });

  it('normalizeUserProfile：老存档无 activeDates 时用 lastActiveDate 补 1 条', () => {
    const legacy = normalizeUserProfile({
      lastActiveDate: '2026-12-09',
      streakDays: 2,
      xp: 120,
    } as Partial<UserProfile>);
    expect(legacy.activeDates).toEqual(['2026-12-09']);
    expect(legacy.xp).toBe(120);

    expect(normalizeUserProfile(null).activeDates).toEqual([]);
    expect(
      normalizeUserProfile({ activeDates: ['2026-12-10', 'bad', '2026-12-10', '2026-12-08'] }).activeDates,
    ).toEqual(['2026-12-08', '2026-12-10']);
  });

  it('hydrateAll：老存档读入后 activeDates 正常补齐并写回，DB 仍是 v4', async () => {
    const dbName = `star24_test_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const db = new Star24Database(dbName);
    const legacyProfile = {
      id: 'default',
      nickname: '星际小船长',
      avatarId: 'astronaut',
      xp: 50,
      totalStars: 3,
      totalSolved: 12,
      totalMatches: 2,
      bestCombo: 4,
      fractionSolvedCount: 0,
      fastestSolveMs: null,
      lastActiveDate: '2026-12-09',
      streakDays: 2,
      dailyGoal: 5,
      todayDate: '2026-12-09',
      todaySolved: 5,
      makeupAvailable: false,
      streakBeforeBreak: 0,
      createdAt: 1000,
      updatedAt: 1000,
    };
    await db.put(STORES.PROFILE, legacyProfile);
    const repo = new IndexedDbGameRepository(db);
    const hydrated = await repo.hydrateAll();

    expect(hydrated.profile.activeDates).toEqual(['2026-12-09']);
    expect(hydrated.profile.totalSolved).toBe(12);
    const stored = await db.get<UserProfile>(STORES.PROFILE, 'default');
    expect(stored?.activeDates).toEqual(['2026-12-09']);
    const rawDb = await db.open();
    expect(rawDb.version).toBe(4);
    await db.close();
  });
});

describe('buildParentReport（思维动画馆学习统计，第 15 项）', () => {
  it('听讲次数进模块分布，年级齐全、专题按次数降序，听完与掌握分开', () => {
    const report = buildParentReport(
      emptyInput({
        profile: profileWith({ totalSolved: 12 }),
        puzzles: {
          totalListens: 8,
          totalDurationMs: 300_000,
          byGrade: {
            '1': { listens: 5, durationMs: 180_000 },
            '3': { listens: 3, durationMs: 120_000 },
          },
          byTopic: {
            鸡兔同笼: { listens: 3, durationMs: 120_000 },
            排队问题: { listens: 5, durationMs: 180_000 },
            没听过的专题: { listens: 0, durationMs: 0 },
          },
          seenCount: 6,
          masteredCount: 2,
          totalProblems: 136,
        },
      }),
      dec10,
    );

    // 模块分布：24 点 12 + 思维动画馆听讲 8 = 20，动画馆占 40%。
    const puzzles = report.modules.find((m) => m.id === 'puzzles');
    expect(puzzles).toEqual({ id: 'puzzles', title: '思维动画馆', count: 8, share: 0.4, hasStats: true });

    expect(report.puzzleLearning.totalListens).toBe(8);
    expect(report.puzzleLearning.totalDurationMs).toBe(300_000);
    expect(report.puzzleLearning.seenCount).toBe(6);
    expect(report.puzzleLearning.masteredCount).toBe(2);
    expect(report.puzzleLearning.totalProblems).toBe(136);
    expect(report.puzzleLearning.byGrade).toEqual([
      { grade: 1, listens: 5, durationMs: 180_000 },
      { grade: 2, listens: 0, durationMs: 0 },
      { grade: 3, listens: 3, durationMs: 120_000 },
      { grade: 4, listens: 0, durationMs: 0 },
      { grade: 5, listens: 0, durationMs: 0 },
      { grade: 6, listens: 0, durationMs: 0 },
    ]);
    expect(report.puzzleLearning.byTopic).toEqual([
      { topic: '排队问题', listens: 5, durationMs: 180_000 },
      { topic: '鸡兔同笼', listens: 3, durationMs: 120_000 },
    ]);
  });
});
