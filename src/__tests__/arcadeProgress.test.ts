import { describe, expect, it } from 'vitest';
import {
  ARCADE_PROGRESS_KEY,
  clearArcadeProgressSlot,
  listArcadeProgressSlots,
  parseArcadeProgress,
  readArcadeProgressSlot,
  saveArcadeProgressSlot,
  validateGame2048Progress,
  type ArcadeProgressStorage,
  type Game2048Progress,
} from '@/core/games/arcadeProgress';
import { create2048Game } from '@/core/games/game2048';

function memoryStorage(initial: Record<string, string> = {}): ArcadeProgressStorage & {
  data: Record<string, string>;
} {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value;
    },
    removeItem: (key) => {
      delete data[key];
    },
  };
}

function sample2048Progress(): Game2048Progress {
  const state = { ...create2048Game(42), score: 128, moves: 12 };
  return {
    state,
    history: [{ ...create2048Game(7), moves: 11 }],
    continued: false,
    resultEmitted: false,
  };
}

describe('arcadeProgress 信封', () => {
  it('无存档/损坏 JSON/版本不对都回空记录', () => {
    expect(parseArcadeProgress(null).games).toEqual({});
    expect(parseArcadeProgress('not-json{').games).toEqual({});
    expect(parseArcadeProgress(JSON.stringify({ version: 99, games: {} })).games).toEqual({});
    expect(parseArcadeProgress(JSON.stringify({ version: 1, games: [] })).games).toEqual({});
  });

  it('单个槽位损坏只丢该槽位，未知游戏 id 被忽略', () => {
    const record = parseArcadeProgress(
      JSON.stringify({
        version: 1,
        games: {
          '2048': { savedAt: 1, elapsedSeconds: 30, moves: 5, data: {} },
          sudoku: { elapsedSeconds: -1, moves: 0, data: {} },
          unknown: { savedAt: 1, elapsedSeconds: 0, moves: 0, data: {} },
        },
      }),
    );
    expect(Object.keys(record.games)).toEqual(['2048']);
    expect(record.games['2048']?.moves).toBe(5);
  });

  it('保存/读取/清理往返，每游戏槽位互不覆盖', () => {
    const storage = memoryStorage();
    saveArcadeProgressSlot('2048', { elapsedSeconds: 30, moves: 5, data: { a: 1 } }, storage);
    saveArcadeProgressSlot('memory', { elapsedSeconds: 10, moves: 2, data: { b: 2 } }, storage);
    expect(listArcadeProgressSlots(storage)['2048']?.moves).toBe(5);
    expect(listArcadeProgressSlots(storage).memory?.moves).toBe(2);

    clearArcadeProgressSlot('2048', storage);
    expect(listArcadeProgressSlots(storage)['2048']).toBeUndefined();
    expect(listArcadeProgressSlots(storage).memory?.moves).toBe(2);

    clearArcadeProgressSlot('memory', storage);
    expect(storage.data[ARCADE_PROGRESS_KEY]).toBeUndefined();
  });

  it('棋盘数据校验失败时清槽位并返回 null', () => {
    const storage = memoryStorage();
    saveArcadeProgressSlot('2048', { elapsedSeconds: 0, moves: 3, data: { junk: true } }, storage);
    expect(readArcadeProgressSlot('2048', validateGame2048Progress, storage)).toBeNull();
    expect(listArcadeProgressSlots(storage)['2048']).toBeUndefined();
  });

  it('存储抛错时静默放弃不崩', () => {
    const broken: ArcadeProgressStorage = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
      removeItem: () => {
        throw new Error('denied');
      },
    };
    expect(() => saveArcadeProgressSlot('2048', { elapsedSeconds: 0, moves: 0, data: {} }, broken)).not.toThrow();
    expect(readArcadeProgressSlot('2048', validateGame2048Progress, broken)).toBeNull();
  });
});

describe('validateGame2048Progress', () => {
  it('合法存档通过且深拷贝棋盘', () => {
    const progress = sample2048Progress();
    const validated = validateGame2048Progress(JSON.parse(JSON.stringify(progress)));
    expect(validated?.state.score).toBe(128);
    expect(validated?.state.moves).toBe(12);
    expect(validated?.history).toHaveLength(1);
    expect(validated?.state.board).not.toBe(progress.state.board);
  });

  it('棋盘长度/数值/类型不对都拒绝', () => {
    const progress = sample2048Progress();
    const bad = (mutate: (draft: Record<string, unknown>) => void) => {
      const draft = JSON.parse(JSON.stringify(progress)) as Record<string, unknown>;
      mutate(draft);
      return validateGame2048Progress(draft);
    };
    expect(bad((d) => ((d.state as Record<string, unknown>).board = [2, 4]))).toBeNull();
    expect(
      bad((d) => ((d.state as Record<string, unknown>).board = new Array(16).fill(3))),
    ).toBeNull();
    expect(bad((d) => ((d.state as Record<string, unknown>).score = -1))).toBeNull();
    expect(bad((d) => ((d.state as Record<string, unknown>).rngSeed = 'x'))).toBeNull();
    expect(bad((d) => (d.continued = 'yes'))).toBeNull();
    expect(bad((d) => (d.history = new Array(101).fill(progress.state)))).toBeNull();
  });

  it('已结束（over）的局不恢复', () => {
    const progress = sample2048Progress();
    progress.state = { ...progress.state, over: true };
    expect(validateGame2048Progress(JSON.parse(JSON.stringify(progress)))).toBeNull();
  });
});
