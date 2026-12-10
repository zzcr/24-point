import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { GameStore } from '../application/gameStore';
import { createDefaultProfile, normalizeUserProfile } from '../core/game/defaults';
import {
  addDaysToDateString,
  recordDailySolve,
  todayProgress,
  toLocalDateString,
  useStreakMakeup,
} from '../core/game/dailyGoal';
import type { UserProfile } from '../core/game/types';
import { createSinglePuzzleFromNumbers } from '../core/math/puzzleGenerator';
import { Star24Database, STORES } from '../infrastructure/storage/db';
import { IndexedDbGameRepository } from '../infrastructure/data/indexeddb/IndexedDbGameRepository';
import { LocalActivityCacheRepository } from '../infrastructure/data/local/LocalActivityCacheRepository';
import { MockContentRepository } from '../infrastructure/data/mock/mockContentRepository';

/** 本地时间 2026-12-10 中午，便于跨天断言。 */
const dec10 = new Date(2026, 11, 10, 12, 0, 0);
const dec11 = new Date(2026, 11, 11, 12, 0, 0);
const dec12 = new Date(2026, 11, 12, 12, 0, 0);
const dec13 = new Date(2026, 11, 13, 12, 0, 0);

function profileWith(overrides: Partial<UserProfile>): UserProfile {
  return { ...createDefaultProfile(), ...overrides };
}

describe('toLocalDateString / addDaysToDateString', () => {
  it('按本地时区输出 YYYY-MM-DD', () => {
    expect(toLocalDateString(new Date(2026, 0, 5, 9, 30))).toBe('2026-01-05');
    expect(toLocalDateString(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
  });

  it('加减天数可跨月跨年，非法输入返回 null', () => {
    expect(addDaysToDateString('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysToDateString('2026-12-10', -1)).toBe('2026-12-09');
    expect(addDaysToDateString('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDaysToDateString('not-a-date', 1)).toBeNull();
    expect(addDaysToDateString('', -1)).toBeNull();
  });
});

describe('recordDailySolve（每日目标 + 连续打卡）', () => {
  it('首次做题：连续 1 天，今日 1 题，未满目标', () => {
    const { profile, goalReached } = recordDailySolve(createDefaultProfile(), dec10);

    expect(profile.streakDays).toBe(1);
    expect(profile.lastActiveDate).toBe('2026-12-10');
    expect(profile.todayDate).toBe('2026-12-10');
    expect(profile.todaySolved).toBe(1);
    expect(profile.makeupAvailable).toBe(false);
    expect(goalReached).toBe(false);
  });

  it('同一天多次做题：只累加今日计数，连续天数不变', () => {
    const first = recordDailySolve(createDefaultProfile(), dec10).profile;
    const second = recordDailySolve(first, dec10).profile;

    expect(second.streakDays).toBe(1);
    expect(second.todaySolved).toBe(2);
  });

  it('第 5 题刚好做满目标时 goalReached 为 true，第 6 题不再触发', () => {
    let profile = createDefaultProfile();
    for (let i = 0; i < 4; i++) {
      const result = recordDailySolve(profile, dec10);
      expect(result.goalReached).toBe(false);
      profile = result.profile;
    }
    const fifth = recordDailySolve(profile, dec10);
    expect(fifth.goalReached).toBe(true);
    expect(fifth.profile.todaySolved).toBe(5);
    expect(recordDailySolve(fifth.profile, dec10).goalReached).toBe(false);
  });

  it('第二天做题：连续天数 +1，今日计数重置', () => {
    const day1 = recordDailySolve(createDefaultProfile(), dec10).profile;
    const day2 = recordDailySolve(day1, dec11).profile;

    expect(day2.streakDays).toBe(2);
    expect(day2.todaySolved).toBe(1);
    expect(day2.todayDate).toBe('2026-12-11');
    expect(day2.makeupAvailable).toBe(false);
  });

  it('断签（隔 2 天）：连续回到 1，并给一次补签，不做惩罚扣减', () => {
    const day1 = recordDailySolve(createDefaultProfile(), dec10).profile;
    const streak3 = { ...day1, streakDays: 3, lastActiveDate: '2026-12-10' };
    const afterGap = recordDailySolve(streak3, dec13).profile;

    expect(afterGap.streakDays).toBe(1);
    expect(afterGap.makeupAvailable).toBe(true);
    expect(afterGap.streakBeforeBreak).toBe(3);
    expect(afterGap.todaySolved).toBe(1);
  });

  it('从未打卡过断签字段不留补签', () => {
    const after = recordDailySolve(createDefaultProfile(), dec12).profile;
    expect(after.streakDays).toBe(1);
    expect(after.makeupAvailable).toBe(false);
  });

  it('断签后第二天正常做题：连续继续走，补签机会失效', () => {
    const day1 = recordDailySolve(createDefaultProfile(), dec10).profile;
    const broke = recordDailySolve({ ...day1, streakDays: 4 }, dec13).profile;
    expect(broke.makeupAvailable).toBe(true);
    const next = recordDailySolve(broke, new Date(2026, 11, 14, 12)).profile;
    expect(next.streakDays).toBe(2);
    expect(next.makeupAvailable).toBe(false);
  });
});

describe('useStreakMakeup（补签）', () => {
  it('一次补签把连续天数接回断签前 +1，且只能用一次', () => {
    const broke = profileWith({
      streakDays: 1,
      streakBeforeBreak: 4,
      makeupAvailable: true,
      lastActiveDate: '2026-12-13',
    });
    const restored = useStreakMakeup(broke, dec13);
    expect(restored).not.toBeNull();
    expect(restored!.streakDays).toBe(5);
    expect(restored!.makeupAvailable).toBe(false);
    expect(restored!.streakBeforeBreak).toBe(0);

    // 用掉后再次补签返回 null。
    expect(useStreakMakeup(restored!, dec13)).toBeNull();
  });

  it('没有补签机会时返回 null，不改档案', () => {
    expect(useStreakMakeup(createDefaultProfile(), dec10)).toBeNull();
  });
});

describe('todayProgress（首页展示）', () => {
  it('跨天后未做题时今日计数按 0 显示，连续天数照常展示', () => {
    const profile = profileWith({
      streakDays: 3,
      lastActiveDate: '2026-12-10',
      todayDate: '2026-12-10',
      todaySolved: 5,
    });
    const progress = todayProgress(profile, dec11);
    expect(progress.solved).toBe(0);
    expect(progress.goal).toBe(5);
    expect(progress.streakDays).toBe(3);
    expect(progress.goalReached).toBe(false);
  });

  it('当天做满 5 题时 goalReached 为 true', () => {
    const profile = profileWith({ todayDate: '2026-12-10', todaySolved: 5 });
    expect(todayProgress(profile, dec10).goalReached).toBe(true);
  });
});

describe('normalizeUserProfile（老存档升级）', () => {
  it('空存档得到默认打卡字段：目标 5 题，连续 0 天', () => {
    const profile = normalizeUserProfile(null);
    // createdAt/updatedAt 两次取 Date.now()，跨毫秒边界会差 1ms：
    // 其余字段精确比对，时间戳只比两处自洽（与 PR #17 的 CI 两连红同因）。
    expect(profile).toEqual({
      ...createDefaultProfile(),
      createdAt: profile.createdAt,
      updatedAt: profile.updatedAt,
    });
    expect(profile.dailyGoal).toBe(5);
    expect(profile.streakDays).toBe(0);
    expect(profile.makeupAvailable).toBe(false);
  });

  it('老存档只有旧字段时补齐新字段，旧数据原样保留', () => {
    const legacy = {
      id: 'default',
      nickname: '老玩家',
      xp: 120,
      totalStars: 9,
      totalSolved: 42,
    } as Partial<UserProfile>;
    const profile = normalizeUserProfile(legacy);
    expect(profile.nickname).toBe('老玩家');
    expect(profile.xp).toBe(120);
    expect(profile.totalSolved).toBe(42);
    expect(profile.dailyGoal).toBe(5);
    expect(profile.streakDays).toBe(0);
    expect(profile.lastActiveDate).toBeNull();
    expect(profile.todaySolved).toBe(0);
    expect(profile.makeupAvailable).toBe(false);
  });

  it('合法的打卡数据保留，非法值回退到默认值', () => {
    const profile = normalizeUserProfile({
      lastActiveDate: '2026-12-09',
      streakDays: 7,
      dailyGoal: 10,
      todayDate: '2026-12-10',
      todaySolved: 3,
      makeupAvailable: true,
      streakBeforeBreak: 6,
    });
    expect(profile.streakDays).toBe(7);
    expect(profile.dailyGoal).toBe(10);
    expect(profile.makeupAvailable).toBe(true);

    const broken = normalizeUserProfile({
      lastActiveDate: '昨天',
      streakDays: -2,
      dailyGoal: 0,
      todayDate: '12/10',
      todaySolved: 1.5,
      makeupAvailable: 'yes',
    } as never);
    expect(broken.lastActiveDate).toBeNull();
    expect(broken.streakDays).toBe(0);
    expect(broken.dailyGoal).toBe(5);
    expect(broken.todayDate).toBeNull();
    expect(broken.todaySolved).toBe(0);
    expect(broken.makeupAvailable).toBe(false);
  });
});

async function createGameStore(db: Star24Database): Promise<GameStore> {
  const content = await new MockContentRepository().load();
  return new GameStore(new IndexedDbGameRepository(db), new LocalActivityCacheRepository(), content.math24);
}

async function solvePuzzle246(store: GameStore): Promise<void> {
  // 解 [2, 3, 4, 6]：3 × 6 + 4 + 2 = 24
  const r4 = store.getState().activeSession!.board.cards;
  await store.handleCardClick(r4.find((x) => x.value.n === 3)!.id);
  store.handleOperatorClick('*');
  await store.handleCardClick(r4.find((x) => x.value.n === 6)!.id);
  const r3Board = store.getState().activeSession!.board;
  store.handleOperatorClick('+');
  await store.handleCardClick(r3Board.cards.find((x) => x.value.n === 4)!.id);
  const r2Board = store.getState().activeSession!.board;
  store.handleOperatorClick('+');
  await store.handleCardClick(r2Board.cards.find((x) => x.value.n === 2)!.id);
}

describe('GameStore 解题联动每日打卡', () => {
  it('解出一题后档案今日计数 +1、连续 1 天；再解一题只累加计数', async () => {
    const dbName = `star24_test_daily_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const db = new Star24Database(dbName);
    const store = await createGameStore(db);
    await store.init();

    await store.startNewSession({
      mode: 'training',
      difficulty: 'starter',
      variant: 'standard',
      customPuzzles: [createSinglePuzzleFromNumbers([2, 3, 4, 6], 'starter')],
    });
    await solvePuzzle246(store);

    const afterFirst = store.getState().profile;
    expect(afterFirst.totalSolved).toBe(1);
    expect(afterFirst.todaySolved).toBe(1);
    expect(afterFirst.streakDays).toBe(1);
    expect(afterFirst.lastActiveDate).toBe(toLocalDateString(new Date()));
    expect(afterFirst.todayDate).toBe(toLocalDateString(new Date()));

    // 再开一局解一题：连续不变，今日计数 +1
    await store.startNewSession({
      mode: 'training',
      difficulty: 'starter',
      variant: 'standard',
      customPuzzles: [createSinglePuzzleFromNumbers([2, 3, 4, 6], 'starter')],
    });
    await solvePuzzle246(store);
    const afterSecond = store.getState().profile;
    expect(afterSecond.todaySolved).toBe(2);
    expect(afterSecond.streakDays).toBe(1);

    store.destroy();
    await db.close();
  });

  it('老存档档案经 hydrate 归一化后仍能正常解题记打卡', async () => {
    const dbName = `star24_test_daily_legacy_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const db = new Star24Database(dbName);
    // 先写入一份没有打卡字段的老档案
    const legacyProfile = {
      id: 'default',
      nickname: '老玩家',
      avatarId: 'astronaut',
      xp: 50,
      totalStars: 3,
      totalSolved: 10,
      totalMatches: 2,
      bestCombo: 2,
      fractionSolvedCount: 0,
      fastestSolveMs: 8000,
      createdAt: Date.now() - 86400000,
      updatedAt: Date.now() - 86400000,
    };
    await db.put(STORES.PROFILE, legacyProfile);

    const store = await createGameStore(db);
    await store.init();
    const hydrated = store.getState().profile;
    expect(hydrated.nickname).toBe('老玩家');
    expect(hydrated.totalSolved).toBe(10);
    expect(hydrated.dailyGoal).toBe(5);
    expect(hydrated.streakDays).toBe(0);
    expect(hydrated.makeupAvailable).toBe(false);

    // 归一化结果已写回 IndexedDB：重开后仍是新结构
    const store2 = await createGameStore(new Star24Database(dbName));
    await store2.init();
    expect(store2.getState().profile.dailyGoal).toBe(5);
    expect(store2.getState().profile.totalSolved).toBe(10);

    store.destroy();
    store2.destroy();
    await db.close();
  });
});
