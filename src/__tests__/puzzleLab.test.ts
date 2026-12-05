import { describe, expect, it } from 'vitest';
import { buildDemo } from '../core/puzzles/demoScript';
import {
  countRectsInFullGrid,
  countSquaresInFullGrid,
  enumerateRects,
  fullGrid,
  gridWithout,
  tallyShapes,
} from '../core/puzzles/geometry';
import { GRADE_META, PUZZLE_BANK } from '../data/puzzles/bank';
import { getTriFigure } from '../data/puzzles/figures';
import {
  solveBalance,
  solveByAssumption,
  solveJourney,
  solveQueue,
  solveSegment,
  solveTank,
  treeCount,
  treeSegments,
} from '../core/puzzles/wordProblems';

describe('数图形', () => {
  it('完整方格的正方形、长方形数量和口诀一致', () => {
    for (let rows = 1; rows <= 5; rows += 1) {
      for (let cols = 1; cols <= 5; cols += 1) {
        const tally = tallyShapes(fullGrid(rows, cols));
        expect(tally.squares).toBe(countSquaresInFullGrid(rows, cols));
        expect(tally.total).toBe(countRectsInFullGrid(rows, cols));
        expect(tally.squares + tally.longs).toBe(tally.total);
      }
    }
  });

  it('两个方块、田字格、挖空中心和窗框的数量正确', () => {
    expect(tallyShapes(fullGrid(1, 2))).toMatchObject({ squares: 2, longs: 1, total: 3 });
    expect(tallyShapes(fullGrid(2, 2))).toMatchObject({ squares: 5, longs: 4, total: 9 });
    const hole = tallyShapes(gridWithout(3, 3, [{ r: 1, c: 1 }]));
    expect(hole.squares).toBe(8);
    expect(hole.groups.some((group) => group.square && group.rows > 1)).toBe(false);
    const frame = tallyShapes(
      gridWithout(4, 4, [
        { r: 1, c: 1 },
        { r: 1, c: 2 },
        { r: 2, c: 1 },
        { r: 2, c: 2 },
      ]),
    );
    expect(frame.squares).toBe(12);
    expect(frame.groups.filter((group) => group.square).every((group) => group.rows === 1)).toBe(true);
  });

  it('枚举结果里的每一块都必须是实心的', () => {
    const cells = gridWithout(4, 4, [{ r: 1, c: 1 }]);
    const set = new Set(cells.map((cell) => `${cell.r},${cell.c}`));
    for (const rect of enumerateRects(cells)) {
      for (let r = rect.r1; r <= rect.r2; r += 1) {
        for (let c = rect.c1; c <= rect.c2; c += 1) {
          expect(set.has(`${r},${c}`)).toBe(true);
        }
      }
    }
  });
});

describe('应用题演算', () => {
  it('鸡兔、鹤龟用假设法得到整数解', () => {
    expect(solveByAssumption(8, 26, 2, 4)).toMatchObject({ countA: 3, countB: 5 });
    expect(solveByAssumption(35, 94, 2, 4)).toMatchObject({ countA: 23, countB: 12 });
    expect(solveByAssumption(12, 40, 2, 4)).toMatchObject({ countA: 4, countB: 8 });
    expect(solveByAssumption(3, 5, 2, 4)).toBeNull();
  });

  it('植树四种种法、相遇和追及、工程问题', () => {
    expect(treeSegments(100, 5)).toBe(20);
    expect(treeCount(20, 'both')).toBe(21);
    expect(treeCount(8, 'loop')).toBe(8);
    expect(treeCount(5, 'one')).toBe(5);
    expect(treeCount(5, 'none')).toBe(4);
    expect(solveJourney({ mode: 'meet', gapKm: 180, speedA: 40, speedB: 20, headStartHours: 0 })).toMatchObject({
      hours: 3,
      walkedA: 120,
    });
    expect(solveJourney({ mode: 'chase', gapKm: 16, speedA: 12, speedB: 8, headStartHours: 2 })).toMatchObject({
      hours: 4,
      walkedA: 48,
    });
    expect(solveTank('two-fill', 6, 3)?.hours).toBe(2);
    expect(solveTank('fill-drain', 4, 6)?.hours).toBe(12);
    expect(solveQueue('front-back', 3, 4)?.answer).toBe(8);
    expect(solveQueue('rank-both', 4, 5)?.answer).toBe(8);
    expect(solveQueue('between', 3, 9)?.answer).toBe(5);
    expect(solveBalance(10, 4)).toMatchObject({ diff: 6, moveCount: 3, finalCount: 7 });
    expect(solveSegment({ mode: 'sum-diff', valA: 20, valB: 4 })).toMatchObject({ small: 8, large: 12 });
    expect(solveSegment({ mode: 'sum-mult', valA: 24, valB: 3 })).toMatchObject({ small: 6, large: 18 });
    expect(solveSegment({ mode: 'diff-mult', valA: 18, valB: 3 })).toMatchObject({ small: 9, large: 27 });
    expect(solveSegment({ mode: 'age-diff', valA: 6, valB: 30, targetMult: 3 })).toMatchObject({
      small: 12,
      large: 36,
      yearsLater: 6,
    });
  });
});

describe('六年题库都能生成讲解', () => {
  it('每个年级都有题，而且讲解里念得出答案', () => {
    for (const grade of GRADE_META) {
      expect(PUZZLE_BANK.some((problem) => problem.grade === grade.id)).toBe(true);
    }
    expect(new Set(PUZZLE_BANK.map((problem) => problem.id)).size).toBe(PUZZLE_BANK.length);

    for (const problem of PUZZLE_BANK) {
      const steps = buildDemo(problem);
      expect(steps.length).toBeGreaterThan(2);
      const spoken = steps.map((step) => step.say).join('');
      if (problem.kind === 'shape') {
        const tally = tallyShapes(problem.cells);
        if (problem.ask === 'squares') expect(spoken).toContain(`正方形一共 ${tally.squares} 个`);
        if (problem.ask === 'both') {
          expect(spoken).toContain(`正方形有 ${tally.squares} 个`);
          expect(spoken).toContain(`长方形有 ${tally.longs} 个`);
        }
      }
      if (problem.kind === 'chicken') {
        const solved = solveByAssumption(problem.heads, problem.legs, problem.animalA.legs, problem.animalB.legs);
        expect(solved).not.toBeNull();
        expect(spoken).toContain(`有 ${solved?.countB} 只`);
      }
      if (problem.kind === 'trees') {
        const segments = treeSegments(problem.lengthMeters, problem.gapMeters);
        expect(segments).not.toBeNull();
        expect(spoken).toContain(`${treeCount(segments ?? 0, problem.mode)} 棵`);
      }
      if (problem.kind === 'triangles') {
        expect(spoken).toContain(`${getTriFigure(problem.figureId).triangles.length} 个`);
      }
      if (problem.kind === 'journey') {
        const solved = solveJourney(problem);
        expect(spoken).toContain(`${solved?.hours} 小时`);
      }
      if (problem.kind === 'tank') {
        expect(spoken).toContain(`${solveTank(problem.mode, problem.hoursA, problem.hoursB)?.hours} 小时`);
      }
      if (problem.kind === 'queue') {
        expect(spoken).toContain(`${solveQueue(problem.mode, problem.numA, problem.numB)?.answer} 人`);
      }
      if (problem.kind === 'balance') {
        expect(spoken).toContain(`${solveBalance(problem.countA, problem.countB)?.moveCount} 个`);
      }
      if (problem.kind === 'segment') {
        const solved = solveSegment(problem);
        expect(solved).not.toBeNull();
        if (problem.mode === 'age-diff') {
          expect(spoken).toContain(`${solved?.yearsLater} 年`);
        } else {
          expect(spoken).toContain(`${solved?.small}`);
          expect(spoken).toContain(`${solved?.large}`);
        }
      }
    }
  });
});
