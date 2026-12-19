import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { reactive } from 'vue';
import { GameStore } from '../application/gameStore';
import { createInitialBoard, selectCard, selectOperator, undoMove } from '../core/game/reducer';
import { createSinglePuzzleFromNumbers } from '../core/math/puzzleGenerator';
import { dailyPuzzleNumbers } from '../core/math/dailyPuzzle';
import type { ReviewPuzzleRecord } from '../core/game/types';
import { Star24Database, STORES } from '../infrastructure/storage/db';
import { IndexedDbGameRepository } from '../infrastructure/data/indexeddb/IndexedDbGameRepository';
import { LocalActivityCacheRepository } from '../infrastructure/data/local/LocalActivityCacheRepository';
import { MockContentRepository } from '../infrastructure/data/mock/mockContentRepository';

async function createGameStore(db: Star24Database): Promise<GameStore> {
  const content = await new MockContentRepository().load();
  return new GameStore(new IndexedDbGameRepository(db), new LocalActivityCacheRepository(), content.math24);
}

describe('Gameplay reducer & exact fraction merging', () => {
  it('merges [3, 3, 8, 8] step by step via fraction 8/3 to reach 24', () => {
    const puzzle = createSinglePuzzleFromNumbers([3, 3, 8, 8], 'pro');
    let board = createInitialBoard(puzzle);

    // Step 1: 8 / 3 = 8/3
    board = selectCard(board, board.cards[2]!.id).board; // 8
    board = selectOperator(board, '/');
    const m1 = selectCard(board, board.cards[0]!.id); // 3
    expect(m1.event).toBe('merged');
    expect(m1.mergedResultText).toBe('8/3');
    board = m1.board;
    expect(board.cards).toHaveLength(3);

    // Test undo restores 4 cards cleanly
    const undone = undoMove(board);
    expect(undone.cards).toHaveLength(4);

    // Step 2: 3 - 8/3 = 1/3
    const threeCard = board.cards.find((c) => c.value.n === 3 && c.value.d === 1)!;
    const fracCard = board.cards.find((c) => c.value.n === 8 && c.value.d === 3)!;
    board = selectCard(board, threeCard.id).board;
    board = selectOperator(board, '-');
    const m2 = selectCard(board, fracCard.id);
    expect(m2.event).toBe('merged');
    expect(m2.mergedResultText).toBe('1/3');
    board = m2.board;

    // Step 3: 8 / (1/3) = 24
    const eightCard = board.cards.find((c) => c.value.n === 8 && c.value.d === 1)!;
    const oneThirdCard = board.cards.find((c) => c.value.n === 1 && c.value.d === 3)!;
    board = selectCard(board, eightCard.id).board;
    board = selectOperator(board, '/');
    const m3 = selectCard(board, oneThirdCard.id);
    expect(m3.event).toBe('solved');
    expect(m3.board.questionStatus).toBe('solved');
  });
});

describe('IndexedDB full persistence & refresh resume', () => {
  it('persists active session mid-move and resumes seamlessly after simulated page reload', async () => {
    const dbName = `star24_test_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const db1 = new Star24Database(dbName);
    const store1 = await createGameStore(db1);

    await store1.init();
    const customPuzzle = createSinglePuzzleFromNumbers([2, 3, 4, 6], 'starter');
    await store1.startNewSession({
      mode: 'competition',
      difficulty: 'starter',
      variant: 'standard',
      customPuzzles: [customPuzzle],
    });

    // Perform 1 merge: 2 * 3 = 6
    const initialCards = store1.getState().activeSession!.board.cards;
    await store1.handleCardClick(initialCards[0]!.id);
    store1.handleOperatorClick('*');
    await store1.handleCardClick(initialCards[1]!.id);

    expect(store1.getState().activeSession!.board.cards).toHaveLength(3);
    expect(store1.getState().activeSession!.board.stepsLog).toEqual(['2 × 3 = 6']);

    // Allow microtasks to finish persisting
    await new Promise((r) => setTimeout(r, 40));
    store1.destroy();
    await db1.close();

    // Simulate a full browser reload with a brand-new DB connection and GameStore
    const db2 = new Star24Database(dbName);
    const store2 = await createGameStore(db2);
    await store2.init();

    const restored = store2.getState();
    expect(restored.view).toBe('game');
    expect(restored.activeSession).not.toBeNull();
    expect(restored.activeSession!.mode).toBe('competition');
    expect(restored.activeSession!.difficulty).toBe('starter');
    expect(restored.activeSession!.board.cards).toHaveLength(3);
    expect(restored.activeSession!.board.stepsLog).toEqual(['2 × 3 = 6']);

    // Undo back to 4 cards and solve [2, 3, 4, 6] via 3 * 6 + 4 + 2 = 24
    store2.handleUndo();
    expect(store2.getState().activeSession!.board.cards).toHaveLength(4);

    const r4 = store2.getState().activeSession!.board.cards;
    await store2.handleCardClick(r4.find((x) => x.value.n === 3)!.id);
    store2.handleOperatorClick('*');
    await store2.handleCardClick(r4.find((x) => x.value.n === 6)!.id); // 18 (auto-selected!)

    const r3Board = store2.getState().activeSession!.board;
    const card18 = r3Board.cards.find((x) => x.value.n === 18)!;
    expect(r3Board.selectedCardId).toBe(card18.id);

    // Chain directly with '+' without needing to re-click 18
    store2.handleOperatorClick('+');
    await store2.handleCardClick(r3Board.cards.find((x) => x.value.n === 4)!.id); // 22 (auto-selected!)

    const r2Board = store2.getState().activeSession!.board;
    const card22 = r2Board.cards.find((x) => x.value.n === 22)!;
    expect(r2Board.selectedCardId).toBe(card22.id);

    // Chain directly with '+' again to reach 24!
    store2.handleOperatorClick('+');
    await store2.handleCardClick(r2Board.cards.find((x) => x.value.n === 2)!.id); // 24!

    expect(store2.getState().activeSession!.board.questionStatus).toBe('solved');
    expect(store2.getState().profile.totalSolved).toBe(1);
    expect(store2.getState().solvedPuzzles).toHaveLength(1);

    // Finish session and verify history persisted
    await store2.goToNextQuestion();
    expect(store2.getState().view).toBe('summary');
    expect(store2.getState().history).toHaveLength(1);
    expect(store2.getState().activeSession).toBeNull();

    store2.destroy();
    await db2.close();
  });

  it('self-heals missing object stores when opening an existing DB without world_quiz', async () => {
    const dbName = `star24_legacy_${Date.now()}_${Math.random().toString(36).slice(2)}`;

    // Simulate a legacy DB already at version 3 (or higher) missing the world_quiz store
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open(dbName, 3);
      req.onupgradeneeded = () => {
        req.result.createObjectStore('profile', { keyPath: 'id' });
      };
      req.onsuccess = () => {
        req.result.close();
        resolve();
      };
      req.onerror = () => reject(req.error);
    });

    const db = new Star24Database(dbName);
    const repo = new IndexedDbGameRepository(db);
    const earthStats = await repo.loadEarthQuizStats();
    const worldStats = await repo.loadWorldQuizStats();
    const cosmosStats = await repo.loadCosmosQuizStats();

    expect(earthStats.id).toBe('earth_science');
    expect(worldStats.id).toBe('default');
    expect(cosmosStats.id).toBe('cosmos_extremes');

    await db.close();
  });

  it('keeps a bookmarked puzzle in the review bank after reload and after solving it', async () => {
    const dbName = `star24_bookmark_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const puzzle = createSinglePuzzleFromNumbers([2, 3, 4, 6], 'starter');

    const db1 = new Star24Database(dbName);
    const store1 = await createGameStore(db1);
    await store1.init();
    await store1.startNewSession({
      mode: 'training',
      difficulty: 'starter',
      variant: 'mission',
      customPuzzles: [puzzle],
    });
    await store1.toggleBookmarkCurrentPuzzle();

    expect(store1.getState().reviewBank).toHaveLength(1);
    expect(store1.getState().reviewBank[0]!.key).toBe(puzzle.key);
    expect(store1.getState().reviewBank[0]!.reason).toBe('bookmark');
    expect(store1.getState().reviewBank[0]!.mastered).toBe(false);

    store1.destroy();
    await db1.close();

    const db2 = new Star24Database(dbName);
    const store2 = await createGameStore(db2);
    await store2.init();

    expect(store2.getState().reviewBank).toHaveLength(1);
    expect(store2.getState().reviewBank[0]!.key).toBe(puzzle.key);
    expect(store2.getState().reviewBank[0]!.reason).toBe('bookmark');

    const cards = store2.getState().activeSession!.board.cards;
    await store2.handleCardClick(cards.find((x) => x.value.n === 3)!.id);
    store2.handleOperatorClick('*');
    await store2.handleCardClick(cards.find((x) => x.value.n === 6)!.id);
    store2.handleOperatorClick('+');
    await store2.handleCardClick(cards.find((x) => x.value.n === 4)!.id);
    store2.handleOperatorClick('+');
    await store2.handleCardClick(cards.find((x) => x.value.n === 2)!.id);
    await store2.goToNextQuestion();

    const restoredFavorite = store2.getState().reviewBank[0]!;
    expect(restoredFavorite.key).toBe(puzzle.key);
    expect(restoredFavorite.reason).toBe('bookmark');
    expect(restoredFavorite.mastered).toBe(true);

    store2.destroy();
    await db2.close();
  });

  it('unwraps reactive records before writing them to IndexedDB', async () => {
    const dbName = `star24_reactive_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const db = new Star24Database(dbName);
    const record = reactive<ReviewPuzzleRecord>({
      key: '2-3-4-6',
      numbers: [2, 3, 4, 6],
      difficulty: 'starter',
      bestExpression: '(3 × 6) + 4 + 2',
      requiresFraction: false,
      reason: 'bookmark',
      attempts: 1,
      mastered: false,
      addedAt: Date.now(),
      updatedAt: Date.now(),
      nextReviewAt: null,
      correctReviews: 0,
    });

    await db.put(STORES.REVIEW_BANK, record);
    const saved = await db.get<ReviewPuzzleRecord>(STORES.REVIEW_BANK, record.key);

    expect(saved).toEqual(record);

    await db.close();
  });

  it('turns a skipped question into a bookmark instead of deleting the review record', async () => {
    const dbName = `star24_skip_bookmark_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const puzzle = createSinglePuzzleFromNumbers([2, 3, 4, 6], 'starter');
    const db = new Star24Database(dbName);
    const store = await createGameStore(db);

    await store.init();
    await store.startNewSession({
      mode: 'training',
      difficulty: 'starter',
      variant: 'mission',
      customPuzzles: [puzzle],
    });
    await store.handleSkipQuestion();

    expect(store.getState().reviewBank).toHaveLength(1);
    expect(store.getState().reviewBank[0]!.reason).toBe('skipped');

    await store.toggleBookmarkCurrentPuzzle();

    expect(store.getState().reviewBank).toHaveLength(1);
    expect(store.getState().reviewBank[0]!.key).toBe(puzzle.key);
    expect(store.getState().reviewBank[0]!.reason).toBe('bookmark');

    await store.toggleBookmarkCurrentPuzzle();

    expect(store.getState().reviewBank).toHaveLength(0);

    store.destroy();
    await db.close();
  });
});

describe('P0 tutorial, daily & review sessions', () => {
  it('startTutorialSession 首题为演示题 [8, 8, 4, 4]，其余为 25 题上手训练营', async () => {
    const dbName = `star24_tutorial_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const db = new Star24Database(dbName);
    const store = await createGameStore(db);

    await store.init();
    await store.startTutorialSession();

    const session = store.getState().activeSession!;
    expect(session.mode).toBe('training');
    expect(session.difficulty).toBe('starter');
    expect(session.variant).toBe('mission');
    expect(session.puzzles).toHaveLength(25);
    expect([...session.puzzles[0]!.numbers].sort((a, b) => a - b)).toEqual([4, 4, 8, 8]);

    store.destroy();
    await db.close();
  });

  it('startDailySession 按日期单题开局，题目与当日固定题一致', async () => {
    const dbName = `star24_daily_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const db = new Star24Database(dbName);
    const store = await createGameStore(db);
    const date = new Date(Date.UTC(2026, 11, 10, 8, 0, 0));

    await store.init();
    await store.startDailySession(date);

    const session = store.getState().activeSession!;
    expect(session.puzzles).toHaveLength(1);
    expect([...session.puzzles[0]!.numbers].sort((a, b) => a - b)).toEqual([
      ...dailyPuzzleNumbers(date),
    ].sort((a, b) => a - b));

    store.destroy();
    await db.close();
  });

  it('startReviewSession 没有可复习错题时返回 false 且不开局', async () => {
    const dbName = `star24_review_empty_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const db = new Star24Database(dbName);
    const store = await createGameStore(db);

    await store.init();
    expect(await store.startReviewSession(3)).toBe(false);
    expect(store.getState().activeSession).toBeNull();

    store.destroy();
    await db.close();
  });

  it('startReviewSession 用未掌握错题开局', async () => {
    const dbName = `star24_review_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const db = new Star24Database(dbName);
    const store = await createGameStore(db);
    const puzzle = createSinglePuzzleFromNumbers([2, 3, 4, 6], 'starter');

    await store.init();
    await store.startNewSession({
      mode: 'training',
      difficulty: 'starter',
      variant: 'mission',
      customPuzzles: [puzzle],
    });
    await store.handleSkipQuestion();
    expect(store.getState().reviewBank).toHaveLength(1);

    expect(await store.startReviewSession(3)).toBe(true);
    const session = store.getState().activeSession!;
    expect(session.puzzles).toHaveLength(1);
    expect([...session.puzzles[0]!.numbers].sort((a, b) => a - b)).toEqual([2, 3, 4, 6]);

    store.destroy();
    await db.close();
  });
});

describe('错题间隔复习（第 12 项）：nextReviewAt 排期', () => {
  const DAY_MS = 24 * 60 * 60 * 1000;

  /** 按 [2,3,4,6] 的固定解法 3×6+4+2=24 解出当前题。 */
  async function solve2346(store: GameStore): Promise<void> {
    const cards = store.getState().activeSession!.board.cards;
    await store.handleCardClick(cards.find((x) => x.value.n === 3)!.id);
    store.handleOperatorClick('*');
    await store.handleCardClick(cards.find((x) => x.value.n === 6)!.id);
    store.handleOperatorClick('+');
    await store.handleCardClick(cards.find((x) => x.value.n === 4)!.id);
    store.handleOperatorClick('+');
    await store.handleCardClick(cards.find((x) => x.value.n === 2)!.id);
    expect(store.getState().activeSession!.board.questionStatus).toBe('solved');
  }

  async function startSinglePuzzleStore(dbName: string): Promise<{ store: GameStore; db: Star24Database }> {
    const db = new Star24Database(dbName);
    const store = await createGameStore(db);
    await store.init();
    await store.startNewSession({
      mode: 'training',
      difficulty: 'starter',
      variant: 'mission',
      customPuzzles: [createSinglePuzzleFromNumbers([2, 3, 4, 6], 'starter')],
    });
    return { store, db };
  }

  it('跳过入错题本时首次复习定在约 +1 天', async () => {
    const dbName = `star24_review_first_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const { store, db } = await startSinglePuzzleStore(dbName);
    const before = Date.now();
    await store.handleSkipQuestion();
    const after = Date.now();

    const record = store.getState().reviewBank[0]!;
    expect(record.reason).toBe('skipped');
    expect(record.mastered).toBe(false);
    expect(record.correctReviews).toBe(0);
    expect(record.nextReviewAt).not.toBeNull();
    expect(record.nextReviewAt!).toBeGreaterThanOrEqual(before + DAY_MS);
    expect(record.nextReviewAt!).toBeLessThanOrEqual(after + DAY_MS);

    store.destroy();
    await db.close();
  });

  it('复习答对一次 → +3 天且未掌握；再答对一次 → 掌握', async () => {
    const dbName = `star24_review_correct_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const { store, db } = await startSinglePuzzleStore(dbName);
    await store.handleSkipQuestion();

    // 第 1 次复习：答对 → +3 天，未掌握。
    expect(await store.startReviewSession(3)).toBe(true);
    const firstSolveAt = Date.now();
    await solve2346(store);
    const afterFirst = store.getState().reviewBank[0]!;
    expect(afterFirst.mastered).toBe(false);
    expect(afterFirst.correctReviews).toBe(1);
    expect(afterFirst.nextReviewAt).not.toBeNull();
    expect(afterFirst.nextReviewAt!).toBeGreaterThanOrEqual(firstSolveAt + 3 * DAY_MS);
    expect(afterFirst.nextReviewAt!).toBeLessThanOrEqual(Date.now() + 3 * DAY_MS);

    // 第 2 次复习（未到期也补位进队列）：答对 → 掌握，排期清空。
    await store.goToNextQuestion();
    expect(await store.startReviewSession(3)).toBe(true);
    await solve2346(store);
    const afterSecond = store.getState().reviewBank[0]!;
    expect(afterSecond.mastered).toBe(true);
    expect(afterSecond.correctReviews).toBe(2);
    expect(afterSecond.nextReviewAt).toBeNull();

    store.destroy();
    await db.close();
  });

  it('复习中再跳过 → 间隔重置为约 +1 天，连续答对清零', async () => {
    const dbName = `star24_review_wrong_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const { store, db } = await startSinglePuzzleStore(dbName);
    await store.handleSkipQuestion();

    expect(await store.startReviewSession(3)).toBe(true);
    await solve2346(store);
    const afterCorrect = store.getState().reviewBank[0]!;
    expect(afterCorrect.correctReviews).toBe(1);
    expect(afterCorrect.nextReviewAt!).toBeGreaterThan(Date.now() + 2 * DAY_MS);

    await store.goToNextQuestion();
    expect(await store.startReviewSession(3)).toBe(true);
    const before = Date.now();
    await store.handleSkipQuestion();
    const after = Date.now();
    const reset = store.getState().reviewBank[0]!;
    expect(reset.mastered).toBe(false);
    expect(reset.correctReviews).toBe(0);
    expect(reset.nextReviewAt).not.toBeNull();
    expect(reset.nextReviewAt!).toBeGreaterThanOrEqual(before + DAY_MS);
    expect(reset.nextReviewAt!).toBeLessThanOrEqual(after + DAY_MS);

    store.destroy();
    await db.close();
  });

  it('startReviewSession 到期错题优先于未到期错题与收藏', async () => {
    const dbName = `star24_review_order_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const db = new Star24Database(dbName);
    const now = Date.now();
    const base: Omit<ReviewPuzzleRecord, 'key' | 'numbers' | 'reason' | 'addedAt' | 'updatedAt' | 'nextReviewAt'> = {
      difficulty: 'starter',
      bestExpression: '(3 × 6) + 4 + 2',
      requiresFraction: false,
      attempts: 1,
      mastered: false,
      correctReviews: 0,
    };
    const due = createSinglePuzzleFromNumbers([2, 3, 4, 6], 'starter');
    const upcoming = createSinglePuzzleFromNumbers([1, 2, 3, 4], 'starter');
    const favorite = createSinglePuzzleFromNumbers([3, 3, 8, 8], 'starter');
    await db.put(STORES.REVIEW_BANK, {
      ...base,
      key: due.key,
      numbers: due.numbers,
      reason: 'skipped',
      addedAt: now - 3 * DAY_MS,
      updatedAt: now - DAY_MS,
      nextReviewAt: now - 60 * 60 * 1000,
    });
    await db.put(STORES.REVIEW_BANK, {
      ...base,
      key: upcoming.key,
      numbers: upcoming.numbers,
      reason: 'timeout',
      addedAt: now - DAY_MS,
      updatedAt: now - 60 * 60 * 1000,
      nextReviewAt: now + 2 * DAY_MS,
    });
    await db.put(STORES.REVIEW_BANK, {
      ...base,
      key: favorite.key,
      numbers: favorite.numbers,
      reason: 'bookmark',
      addedAt: now,
      updatedAt: now,
      nextReviewAt: null,
    });

    const store = await createGameStore(db);
    await store.init();
    expect(await store.startReviewSession(2)).toBe(true);
    const puzzles = store.getState().activeSession!.puzzles;
    expect(puzzles).toHaveLength(2);
    expect(puzzles[0]!.key).toBe(due.key);
    expect(puzzles[1]!.key).toBe(upcoming.key);

    store.destroy();
    await db.close();
  });

  it('老存档缺 nextReviewAt/correctReviews 时水合归一化并写回', async () => {
    const dbName = `star24_review_legacy_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const db = new Star24Database(dbName);
    const addedAt = Date.now() - 3 * DAY_MS;
    // 故意不写新字段，模拟第 12 项之前的老存档。
    await db.put(STORES.REVIEW_BANK, {
      key: '2-3-4-6',
      numbers: [2, 3, 4, 6],
      difficulty: 'starter',
      bestExpression: '(3 × 6) + 4 + 2',
      requiresFraction: false,
      reason: 'skipped',
      attempts: 1,
      mastered: false,
      addedAt,
      updatedAt: addedAt,
    } as never);

    const store = await createGameStore(db);
    await store.init();
    const record = store.getState().reviewBank[0]!;
    expect(record.nextReviewAt).toBe(addedAt + DAY_MS);
    expect(record.correctReviews).toBe(0);

    // 写回后重读仍为新结构。
    const saved = await db.get<ReviewPuzzleRecord>(STORES.REVIEW_BANK, '2-3-4-6');
    expect(saved!.nextReviewAt).toBe(addedAt + DAY_MS);
    expect(saved!.correctReviews).toBe(0);

    store.destroy();
    await db.close();
  });
});
