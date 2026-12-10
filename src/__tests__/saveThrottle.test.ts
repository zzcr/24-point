import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameStore, ACTIVE_SESSION_SAVE_DEBOUNCE_MS } from '../application/gameStore';
import { createSinglePuzzleFromNumbers } from '../core/math/puzzleGenerator';
import { Star24Database } from '../infrastructure/storage/db';
import { IndexedDbGameRepository } from '../infrastructure/data/indexeddb/IndexedDbGameRepository';
import { LocalActivityCacheRepository } from '../infrastructure/data/local/LocalActivityCacheRepository';
import { MockContentRepository } from '../infrastructure/data/mock/mockContentRepository';

async function createGameStore(db: Star24Database): Promise<GameStore> {
  const content = await new MockContentRepository().load();
  return new GameStore(new IndexedDbGameRepository(db), new LocalActivityCacheRepository(), content.math24);
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

describe('对局存档节流（第三批第 16 项）', () => {
  let originalWindow: unknown;
  let originalDocument: unknown;

  beforeEach(() => {
    // 单测跑在 node 环境（window 不存在），防抖走的是 window 定时器：
    // 在这里给一个最小 window/document 桩，让浏览器分支跑起来。
    originalWindow = (globalThis as Record<string, unknown>).window;
    originalDocument = (globalThis as Record<string, unknown>).document;
    (globalThis as Record<string, unknown>).window = {
      setTimeout: (fn: (...args: unknown[]) => void, ms?: number, ...args: unknown[]) =>
        setTimeout(fn, ms, ...args),
      clearTimeout: (id: ReturnType<typeof setTimeout>) => clearTimeout(id),
      setInterval: (fn: (...args: unknown[]) => void, ms?: number, ...args: unknown[]) =>
        setInterval(fn, ms, ...args),
      clearInterval: (id: ReturnType<typeof setInterval>) => clearInterval(id),
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    (globalThis as Record<string, unknown>).document = { visibilityState: 'visible' };
  });

  afterEach(() => {
    (globalThis as Record<string, unknown>).window = originalWindow;
    (globalThis as Record<string, unknown>).document = originalDocument;
    vi.restoreAllMocks();
  });

  async function startCompetitionSession(): Promise<{
    dbName: string;
    db: Star24Database;
    store: GameStore;
    repo: IndexedDbGameRepository;
    saveSpy: ReturnType<typeof vi.spyOn>;
  }> {
    const dbName = `star24_save_throttle_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const db = new Star24Database(dbName);
    const store = await createGameStore(db);
    const repo = (store as unknown as { repo: IndexedDbGameRepository }).repo;
    const saveSpy = vi.spyOn(repo, 'saveActiveSession');
    await store.init();
    const customPuzzle = createSinglePuzzleFromNumbers([2, 3, 4, 6], 'starter');
    await store.startNewSession({
      mode: 'competition',
      difficulty: 'starter',
      variant: 'standard',
      customPuzzles: [customPuzzle],
    });
    saveSpy.mockClear();
    return { dbName, db, store, repo, saveSpy };
  }

  async function mergeTwoTimesThree(store: GameStore): Promise<void> {
    const initialCards = store.getState().activeSession!.board.cards;
    await store.handleCardClick(initialCards[0]!.id); // 选 2
    store.handleOperatorClick('*');
    await store.handleCardClick(initialCards[1]!.id); // 2 × 3 = 6
    expect(store.getState().activeSession!.board.cards).toHaveLength(3);
    expect(store.getState().activeSession!.board.stepsLog).toEqual(['2 × 3 = 6']);
  }

  it('高频点按只在防抖后写库一次，且刷新后进度可恢复', async () => {
    const { dbName, db, store, saveSpy } = await startCompetitionSession();
    try {
      await mergeTwoTimesThree(store);

      // 防抖窗口内：一次写库都没有
      await sleep(50);
      expect(saveSpy).not.toHaveBeenCalled();

      // 防抖触发后：恰好一次写库（计时器循环的 1.5 秒节流写尚未到点）
      await vi.waitFor(() => expect(saveSpy).toHaveBeenCalledTimes(1), { timeout: 1000, interval: 25 });
      expect(ACTIVE_SESSION_SAVE_DEBOUNCE_MS).toBe(400);

      // 模拟刷新：新 store 从库里恢复
      store.destroy();
      await db.close();
      const db2 = new Star24Database(dbName);
      const store2 = await createGameStore(db2);
      try {
        await store2.init();
        const restored = store2.getState();
        expect(restored.view).toBe('game');
        expect(restored.activeSession).not.toBeNull();
        expect(restored.activeSession!.board.cards).toHaveLength(3);
        expect(restored.activeSession!.board.stepsLog).toEqual(['2 × 3 = 6']);
      } finally {
        store2.destroy();
        await db2.close();
      }
    } finally {
      store.destroy();
    }
  });

  it('防抖窗口内再点按会重置计时器（仍只写一次）', async () => {
    const { store, saveSpy } = await startCompetitionSession();
    try {
      await mergeTwoTimesThree(store);

      await sleep(200);
      // 200ms 后再点一张牌：防抖计时器从这次点按重新算
      const remaining = store.getState().activeSession!.board.cards;
      await store.handleCardClick(remaining[0]!.id);

      // 距第一次点按已过 450ms（旧计时器本该在 400ms 触发）：仍无写库
      await sleep(250);
      expect(saveSpy).not.toHaveBeenCalled();

      await vi.waitFor(() => expect(saveSpy).toHaveBeenCalledTimes(1), { timeout: 1000, interval: 25 });
    } finally {
      store.destroy();
    }
  });

  it('flushSaveActiveSession 立即落盘：防抖未到也不丢进度', async () => {
    const { dbName, db, store, saveSpy } = await startCompetitionSession();
    try {
      await mergeTwoTimesThree(store);
      expect(saveSpy).not.toHaveBeenCalled();

      // 不等 400ms，直接落盘（对应真实刷新时的 pagehide 立即写一次）
      await store.flushSaveActiveSession();
      expect(saveSpy).toHaveBeenCalledTimes(1);

      store.destroy();
      await db.close();
      const db2 = new Star24Database(dbName);
      const store2 = await createGameStore(db2);
      try {
        await store2.init();
        expect(store2.getState().activeSession!.board.cards).toHaveLength(3);
        expect(store2.getState().activeSession!.board.stepsLog).toEqual(['2 × 3 = 6']);
      } finally {
        store2.destroy();
        await db2.close();
      }
    } finally {
      store.destroy();
    }
  });
});
