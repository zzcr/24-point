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

function freshDb(): Star24Database {
  return new Star24Database(`star24_trial_test_${Date.now()}_${Math.random().toString(36).slice(2)}`);
}

/** 按面值在当前棋盘上找一张牌（分数牌 n/d 需同时匹配），可排除已用过的牌 id。 */
function findCardId(store: GameStore, n: number, d = 1, exclude: string[] = []): string {
  const cards = store.getState().activeSession!.board.cards;
  const card = cards.find((c) => c.value.n === n && c.value.d === d && !exclude.includes(c.id));
  if (!card) throw new Error(`no card ${n}/${d} on board`);
  return card.id;
}

/** 解 [8, 8, 4, 4]：8+8=16，4+4=8，16+8=24。 */
async function solveTutorialPuzzle(store: GameStore): Promise<void> {
  const eightA = findCardId(store, 8);
  await store.handleCardClick(eightA);
  store.handleOperatorClick('+');
  await store.handleCardClick(findCardId(store, 8, 1, [eightA]));
  const fourA = findCardId(store, 4);
  await store.handleCardClick(fourA);
  store.handleOperatorClick('+');
  await store.handleCardClick(findCardId(store, 4, 1, [fourA]));
  await store.handleCardClick(findCardId(store, 16));
  store.handleOperatorClick('+');
  await store.handleCardClick(findCardId(store, 8));
  expect(store.getState().activeSession!.board.questionStatus).toBe('solved');
}

describe('难度“试一题”单题局', () => {
  it('startTrialSession 开一局单题：指定难度、训练营、isTrial，不碰正式战绩', async () => {
    const store = await createGameStore(freshDb());
    await store.init();
    await store.startTrialSession('easy');

    const session = store.getState().activeSession!;
    expect(session.isTrial).toBe(true);
    expect(session.difficulty).toBe('easy');
    expect(session.mode).toBe('training');
    expect(session.variant).toBe('mission');
    expect(session.puzzles).toHaveLength(1);
    expect(session.puzzles[0]!.difficulty).toBe('easy');
  });

  it('试一题答对后不计入正式战绩：题数/星星/已破题/历史都不变，结算带 isTrial', async () => {
    const store = await createGameStore(freshDb());
    await store.init();
    const before = store.getState().profile;

    await store.startNewSession({
      mode: 'training',
      difficulty: 'starter',
      variant: 'mission',
      customPuzzles: [createSinglePuzzleFromNumbers([8, 8, 4, 4], 'starter')],
      isTrial: true,
    });
    await solveTutorialPuzzle(store);

    // 答对只更新本局结果，不写 profile / 已破题。
    expect(store.getState().profile.totalSolved).toBe(before.totalSolved);
    expect(store.getState().solvedPuzzles).toHaveLength(0);

    await store.goToNextQuestion();
    const state = store.getState();
    expect(state.view).toBe('summary');
    expect(state.lastCompletedSession?.isTrial).toBe(true);
    expect(state.lastCompletedSession?.solvedCount).toBe(1);
    // 结算不写历史战绩、不加星星。
    expect(state.history).toHaveLength(0);
    expect(state.profile.totalStars).toBe(before.totalStars);
    expect(state.profile.totalSolved).toBe(before.totalSolved);
  });

  it('试一题跳过不进错题本，结算仍带 isTrial', async () => {
    const store = await createGameStore(freshDb());
    await store.init();

    await store.startNewSession({
      mode: 'training',
      difficulty: 'starter',
      variant: 'mission',
      customPuzzles: [createSinglePuzzleFromNumbers([8, 8, 4, 4], 'starter')],
      isTrial: true,
    });
    await store.handleSkipQuestion();

    expect(store.getState().reviewBank).toHaveLength(0);
    expect(store.getState().activeSession!.board.feedbackText).not.toContain('错题本');

    await store.goToNextQuestion();
    const state = store.getState();
    expect(state.view).toBe('summary');
    expect(state.lastCompletedSession?.isTrial).toBe(true);
    expect(state.lastCompletedSession?.solvedCount).toBe(0);
    expect(state.history).toHaveLength(0);
  });

  it('正式局不受影响：同一流程不带 isTrial 时正常计入战绩', async () => {
    const store = await createGameStore(freshDb());
    await store.init();

    await store.startNewSession({
      mode: 'training',
      difficulty: 'starter',
      variant: 'mission',
      customPuzzles: [createSinglePuzzleFromNumbers([8, 8, 4, 4], 'starter')],
    });
    await solveTutorialPuzzle(store);
    expect(store.getState().profile.totalSolved).toBe(1);
    expect(store.getState().solvedPuzzles).toHaveLength(1);

    await store.goToNextQuestion();
    const state = store.getState();
    expect(state.lastCompletedSession?.isTrial).toBeUndefined();
    expect(state.history).toHaveLength(1);
  });
});
