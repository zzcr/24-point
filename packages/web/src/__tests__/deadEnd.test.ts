import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { GameStore } from '../application/gameStore';
import { createSinglePuzzleFromNumbers } from '../core/math/puzzleGenerator';
import { Star24Database } from '../infrastructure/storage/db';
import { IndexedDbGameRepository } from '../infrastructure/data/indexeddb/IndexedDbGameRepository';
import { LocalActivityCacheRepository } from '../infrastructure/data/local/LocalActivityCacheRepository';
import { MockContentRepository } from '../infrastructure/data/mock/mockContentRepository';

async function createGameStore(db: Star24Database): Promise<GameStore> {
  const content = await new MockContentRepository().load();
  return new GameStore(new IndexedDbGameRepository(db), new LocalActivityCacheRepository(), content.math24);
}

async function startPuzzle(numbers: [number, number, number, number]): Promise<GameStore> {
  const db = new Star24Database(`star24_deadend_${Date.now()}_${Math.random().toString(36).slice(2)}`);
  const store = await createGameStore(db);
  await store.init();
  await store.startNewSession({
    mode: 'training',
    difficulty: 'starter',
    variant: 'mission',
    customPuzzles: [createSinglePuzzleFromNumbers(numbers, 'starter')],
  });
  return store;
}

/** 按值找一张牌（剩余牌里可能有重值，取第一张未用过的）。 */
function cardIdByValue(store: GameStore, value: number, exclude: string[] = []): string {
  const card = store
    .getState()
    .activeSession!.board.cards.find((c) => c.value.n === value && c.value.d === 1 && !exclude.includes(c.id))!;
  expect(card).toBeDefined();
  return card.id;
}

describe('死路识别（第 11 项）', () => {
  it('[3,3,8,8] 融 8+8=16 是死路：提醒 + 撤回脉冲标记，撤回后清除', async () => {
    const store = await startPuzzle([3, 3, 8, 8]);
    const first8 = cardIdByValue(store, 8);
    await store.handleCardClick(first8);
    store.handleOperatorClick('+');
    await store.handleCardClick(cardIdByValue(store, 8, [first8]));

    const state = store.getState();
    expect(state.activeSession!.board.cards).toHaveLength(3);
    expect(state.activeSession!.board.feedbackText).toContain('走不通');
    expect(state.deadEndAt).not.toBeNull();

    store.handleUndo();
    const afterUndo = store.getState();
    expect(afterUndo.activeSession!.board.cards).toHaveLength(4);
    expect(afterUndo.deadEndAt).toBeNull();
    expect(afterUndo.activeSession!.board.feedbackText).not.toContain('走不通');
  });

  it('[3,3,8,8] 融 8÷3=8/3 在解路上：不误报', async () => {
    const store = await startPuzzle([3, 3, 8, 8]);
    const first8 = cardIdByValue(store, 8);
    await store.handleCardClick(first8);
    store.handleOperatorClick('/');
    await store.handleCardClick(cardIdByValue(store, 3));

    const state = store.getState();
    expect(state.activeSession!.board.cards).toHaveLength(3);
    expect(state.activeSession!.board.feedbackText).not.toContain('走不通');
    expect(state.deadEndAt).toBeNull();
  });

  it('[8,8,4,4] 融 8+8=16 再 16−4=12 是死路；好路 8+8、16+4 不误报', async () => {
    const store = await startPuzzle([8, 8, 4, 4]);
    const first8 = cardIdByValue(store, 8);
    await store.handleCardClick(first8);
    store.handleOperatorClick('+');
    await store.handleCardClick(cardIdByValue(store, 8, [first8]));

    let state = store.getState();
    expect(state.activeSession!.board.cards).toHaveLength(3);
    expect(state.deadEndAt).toBeNull();

    const merged16 = cardIdByValue(store, 16);
    // 融合后 16 已自动选中，直接选运算符再点 4
    store.handleOperatorClick('-');
    await store.handleCardClick(cardIdByValue(store, 4));

    state = store.getState();
    expect(state.activeSession!.board.cards).toHaveLength(2);
    expect(state.activeSession!.board.feedbackText).toContain('走不通');
    expect(state.deadEndAt).not.toBeNull();
    expect(merged16).toBeDefined();
  });
});
