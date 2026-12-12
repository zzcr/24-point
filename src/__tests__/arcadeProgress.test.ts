import { describe, expect, it } from 'vitest';
import {
  ARCADE_PROGRESS_KEY,
  clearArcadeProgressSlot,
  listArcadeProgressSlots,
  parseArcadeProgress,
  readArcadeProgressSlot,
  saveArcadeProgressSlot,
  validateGame2048Progress,
  validateKlotskiProgress,
  validateMemoryProgress,
  validateSlideProgress,
  validateSudokuProgress,
  validateWaterSortProgress,
  type ArcadeProgressStorage,
  type Game2048Progress,
  type KlotskiProgress,
  type MemoryProgress,
  type SlideProgress,
  type SudokuProgress,
  type WaterSortProgress,
} from '@/core/games/arcadeProgress';
import { create2048Game } from '@/core/games/game2048';
import { createKlotskiGame } from '@/core/games/klotski';
import { generateSudokuPuzzle } from '@/core/games/sudoku';
import { createMemoryGame } from '@/core/games/memory';
import { createSlideGame } from '@/core/games/slide';
import { createWaterSortGame } from '@/core/games/watersort';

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


function sampleKlotskiProgress(): KlotskiProgress {
  const state = { ...createKlotskiGame('easy', 1), moves: 7 };
  return {
    difficulty: 'easy',
    levelIndex: 1,
    solvedCount: 1,
    skippedCount: 0,
    state,
    history: [{ ...createKlotskiGame('easy', 1), moves: 6 }],
    resultEmitted: false,
    overlayMode: 'none',
  };
}

describe('validateKlotskiProgress', () => {
  it('合法系列存档通过且深拷贝棋子', () => {
    const progress = sampleKlotskiProgress();
    const validated = validateKlotskiProgress(JSON.parse(JSON.stringify(progress)));
    expect(validated?.levelIndex).toBe(1);
    expect(validated?.state.moves).toBe(7);
    expect(validated?.history).toHaveLength(1);
    expect(validated?.state.pieces).not.toBe(progress.state.pieces);
  });

  it('关卡越界/棋子重叠/布局不匹配都拒绝', () => {
    const progress = sampleKlotskiProgress();
    const bad = (mutate: (draft: Record<string, unknown>) => void) => {
      const draft = JSON.parse(JSON.stringify(progress)) as Record<string, unknown>;
      mutate(draft);
      return validateKlotskiProgress(draft);
    };
    expect(bad((d) => (d.levelIndex = 3))).toBeNull();
    expect(bad((d) => (d.difficulty = 'insane'))).toBeNull();
    expect(
      bad((d) => {
        const pieces = (d.state as Record<string, unknown>).pieces as Record<string, unknown>[];
        pieces[1]!.row = pieces[0]!.row;
        pieces[1]!.col = pieces[0]!.col;
      }),
    ).toBeNull();
    expect(bad((d) => ((d.state as Record<string, unknown>).layoutId = 'nope'))).toBeNull();
    expect(bad((d) => (d.overlayMode = 'level'))).toBeNull();
  });
});

function sampleSudokuProgress(): SudokuProgress {
  const generated = generateSudokuPuzzle(42, 'easy');
  const grid = [...generated.puzzle];
  const emptyIndex = grid.findIndex((value) => value === 0);
  grid[emptyIndex] = generated.solution[emptyIndex]!;
  const notes = Array.from({ length: 16 }, () => [] as number[]);
  const noteIndex = grid.findIndex((value) => value === 0);
  notes[noteIndex] = [1, 3];
  return {
    difficulty: 'easy',
    levelIndex: 2,
    solvedCount: 1,
    skippedCount: 1,
    boardSize: generated.size,
    boxRows: generated.boxRows,
    boxCols: generated.boxCols,
    puzzle: generated.puzzle,
    solution: generated.solution,
    grid,
    notes,
    hints: 2,
    moves: 5,
    resultEmitted: false,
    overlayMode: 'none',
  };
}

describe('validateSudokuProgress', () => {
  it('合法系列存档通过，笔记数组保留', () => {
    const progress = sampleSudokuProgress();
    const validated = validateSudokuProgress(JSON.parse(JSON.stringify(progress)));
    expect(validated?.levelIndex).toBe(2);
    expect(validated?.hints).toBe(2);
    expect(validated?.notes.flat()).toEqual([1, 3]);
    expect(validated?.grid).not.toBe(progress.grid);
  });

  it('答案非法/线索被改/笔记残留已填格都拒绝', () => {
    const progress = sampleSudokuProgress();
    const bad = (mutate: (draft: Record<string, unknown>) => void) => {
      const draft = JSON.parse(JSON.stringify(progress)) as Record<string, unknown>;
      mutate(draft);
      return validateSudokuProgress(draft);
    };
    expect(bad((d) => ((d.solution as number[])[0] = (d.solution as number[])[1]!))).toBeNull();
    expect(
      bad((d) => {
        const clueIndex = (d.puzzle as number[]).findIndex((value) => value !== 0);
        (d.grid as number[])[clueIndex] = 0;
      }),
    ).toBeNull();
    expect(
      bad((d) => {
        const filledIndex = (d.grid as number[]).findIndex((value) => value !== 0);
        (d.notes as number[][])[filledIndex] = [1];
      }),
    ).toBeNull();
    expect(bad((d) => (d.hints = 9))).toBeNull();
    expect(bad((d) => (d.levelIndex = 5))).toBeNull();
  });
});


describe('validateWaterSortProgress', () => {
  function sample(): WaterSortProgress {
    const state = { ...createWaterSortGame(42, 'easy'), moves: 3, selected: 1 };
    return { state, history: [{ ...createWaterSortGame(7, 'easy'), moves: 2 }] };
  }

  it('合法存档通过，选中瓶归位', () => {
    const validated = validateWaterSortProgress(JSON.parse(JSON.stringify(sample())));
    expect(validated?.state.moves).toBe(3);
    expect(validated?.state.selected).toBeNull();
    expect(validated?.history).toHaveLength(1);
  });

  it('颜色总量不对/瓶数不对拒绝', () => {
    const bad = (mutate: (draft: Record<string, unknown>) => void) => {
      const draft = JSON.parse(JSON.stringify(sample())) as Record<string, unknown>;
      mutate(draft);
      return validateWaterSortProgress(draft);
    };
    expect(
      bad((d) => {
        const tubes = (d.state as Record<string, unknown>).tubes as number[][];
        const full = tubes.findIndex((tube) => tube.length > 0);
        tubes[full]!.pop();
      }),
    ).toBeNull();
    expect(bad((d) => ((d.state as Record<string, unknown>).tubes = [[1, 1, 1, 1]]))).toBeNull();
  });
});

describe('validateSlideProgress', () => {
  function sample(): SlideProgress {
    return {
      state: { ...createSlideGame(42, 'easy'), moves: 9 },
      history: [{ ...createSlideGame(7, 'easy'), moves: 8 }],
    };
  }

  it('合法存档通过且深拷贝棋盘', () => {
    const progress = sample();
    const validated = validateSlideProgress(JSON.parse(JSON.stringify(progress)));
    expect(validated?.state.moves).toBe(9);
    expect(validated?.state.tiles).not.toBe(progress.state.tiles);
  });

  it('数字重复/尺寸不匹配拒绝', () => {
    const bad = (mutate: (draft: Record<string, unknown>) => void) => {
      const draft = JSON.parse(JSON.stringify(sample())) as Record<string, unknown>;
      mutate(draft);
      return validateSlideProgress(draft);
    };
    expect(
      bad((d) => {
        const tiles = (d.state as Record<string, unknown>).tiles as number[];
        tiles[0] = tiles[1]!;
      }),
    ).toBeNull();
    expect(bad((d) => ((d.state as Record<string, unknown>).size = 4))).toBeNull();
  });
});

describe('validateMemoryProgress', () => {
  function sample(): MemoryProgress {
    const state = createMemoryGame(42, 'easy');
    const symbol = state.cards[0]!.symbol;
    const cards = state.cards.map((card) =>
      card.symbol === symbol ? { ...card, matched: true } : card,
    );
    return { state: { ...state, cards, flipped: [2], locked: true, moves: 4, matchedPairs: 1 } };
  }

  it('合法存档通过，半翻/锁定归位、已配对保留', () => {
    const validated = validateMemoryProgress(JSON.parse(JSON.stringify(sample())));
    expect(validated?.state.matchedPairs).toBe(1);
    expect(validated?.state.flipped).toEqual([]);
    expect(validated?.state.locked).toBe(false);
    expect(validated?.state.cards.filter((card) => card.matched)).toHaveLength(2);
  });

  it('配对不成对/图案重复三张拒绝', () => {
    const bad = (mutate: (draft: Record<string, unknown>) => void) => {
      const draft = JSON.parse(JSON.stringify(sample())) as Record<string, unknown>;
      mutate(draft);
      return validateMemoryProgress(draft);
    };
    expect(
      bad((d) => {
        const cards = (d.state as Record<string, unknown>).cards as Record<string, unknown>[];
        const matched = cards.find((card) => card.matched);
        matched!.matched = false;
      }),
    ).toBeNull();
    expect(
      bad((d) => {
        const cards = (d.state as Record<string, unknown>).cards as Record<string, unknown>[];
        cards[1]!.symbol = cards[0]!.symbol;
      }),
    ).toBeNull();
  });
});
