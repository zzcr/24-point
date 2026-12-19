import { describe, expect, it } from 'vitest';
import {
  countNonogramSolutions,
  createNonogramGame,
  getNonogramShape,
  nonogramClues,
  nonogramLineClues,
  nonogramMistakes,
  paintNonogramCell,
  NONOGRAM_PATTERNS,
  type NonogramState,
} from '@/core/games/nonogram';
import { validateNonogramProgress } from '@/core/games/arcadeProgress';

const DIFFICULTIES = ['easy', 'medium', 'hard'] as const;

describe('数织涂画题库', () => {
  it('全部预制图案经求解器验唯一解', () => {
    for (const difficulty of DIFFICULTIES) {
      const shape = getNonogramShape(difficulty);
      for (const pattern of NONOGRAM_PATTERNS[difficulty]) {
        expect(pattern.rows).toHaveLength(shape.size);
        const solution = pattern.rows.flatMap((row) =>
          [...row].map((char) => (char === '#' ? 1 : 0)),
        );
        const state: NonogramState = {
          difficulty,
          size: shape.size,
          patternName: pattern.name,
          solution,
          cells: new Array<number>(shape.size * shape.size).fill(0),
          mode: 'fill',
          moves: 0,
          won: false,
          rngSeed: 1,
        };
        const clues = nonogramClues(state);
        expect(
          countNonogramSolutions(clues.rows, clues.cols),
          `${difficulty} ${pattern.name} 应唯一解`,
        ).toBe(1);
      }
    }
  });

  it('线索计算：连续段与空行', () => {
    expect(nonogramLineClues([1, 1, 0, 1, 0])).toEqual([2, 1]);
    expect(nonogramLineClues([0, 0, 0])).toEqual([0]);
    expect(nonogramLineClues([1, 1, 1])).toEqual([3]);
  });

  it('难度决定尺寸，开局从题库抽图案', () => {
    for (const difficulty of DIFFICULTIES) {
      const state = createNonogramGame(42, difficulty);
      expect(state.size).toBe(getNonogramShape(difficulty).size);
      expect(NONOGRAM_PATTERNS[difficulty].some((p) => p.name === state.patternName)).toBe(true);
      expect(state.cells.every((cell) => cell === 0)).toBe(true);
    }
  });
});

describe('数织涂画玩法', () => {
  it('涂对全部应涂格通关，完成行自动打叉', () => {
    let state = createNonogramGame(5, 'easy');
    state.solution.forEach((expected, index) => {
      if (expected !== 1) return;
      const result = paintNonogramCell(state, index, 1);
      expect(result).not.toBeNull();
      state = result!.state;
    });
    expect(state.won).toBe(true);
    // 通关时不应涂格要么打叉要么未定，但绝不能涂上。
    state.cells.forEach((cell, index) => {
      if (state.solution[index] === 0) expect(cell).not.toBe(1);
    });
  });

  it('涂错不判负可改回，打叉与擦除可用', () => {
    const state = createNonogramGame(5, 'easy');
    const wrongIndex = state.solution.findIndex((value) => value === 0);
    const wrong = paintNonogramCell(state, wrongIndex, 1);
    expect(wrong).not.toBeNull();
    expect(wrong!.correctFill).toBe(false);
    expect(nonogramMistakes(wrong!.state)).toBe(1);
    expect(wrong!.state.won).toBe(false);
    const erased = paintNonogramCell(wrong!.state, wrongIndex, 0);
    expect(nonogramMistakes(erased!.state)).toBe(0);
    const crossed = paintNonogramCell(erased!.state, wrongIndex, 2);
    expect(crossed!.state.cells[wrongIndex]).toBe(2);
    expect(paintNonogramCell(crossed!.state, wrongIndex, 2)).toBeNull();
  });
});

describe('数织涂画存档校验', () => {
  it('合法进度可恢复，已通关/图案不符/损坏被拒绝', () => {
    let state = createNonogramGame(9, 'medium');
    const first = state.solution.findIndex((value) => value === 1);
    state = paintNonogramCell(state, first, 1)!.state;
    const progress = { state, history: [], resultEmitted: false };
    expect(validateNonogramProgress(JSON.parse(JSON.stringify(progress)))).not.toBeNull();

    let solved = createNonogramGame(9, 'easy');
    solved.solution.forEach((expected, index) => {
      if (expected === 1) solved = paintNonogramCell(solved, index, 1)!.state;
    });
    expect(validateNonogramProgress({ state: solved, history: [], resultEmitted: true })).toBeNull();
    expect(validateNonogramProgress({ junk: true })).toBeNull();

    const corrupted = JSON.parse(JSON.stringify(progress)) as typeof progress;
    corrupted.state.solution[0] = corrupted.state.solution[0] === 1 ? 0 : 1;
    expect(validateNonogramProgress(corrupted)).toBeNull();
  });
});
