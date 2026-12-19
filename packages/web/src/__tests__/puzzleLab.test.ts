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
import { getTriFigure, TRI_FIGURES } from '../data/puzzles/figures';
import {
  solveArea,
  solveAverage,
  solveCombination,
  solveBalance,
  solveByAssumption,
  solveJourney,
  solveQueue,
  solveCycle,
  solveRemainder,
  solveSurplus,
  solveSegment,
  solveSubstitution,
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

  it('搭配、代换、平均数、面积和余数求解器', () => {
    expect(solveCombination([2, 4, 3])).toEqual({ total: 24, partialProducts: [2, 8, 24] });
    expect(solveCombination([2, 0, 3])).toBeNull();
    expect(
      solveSubstitution([
        { fromCount: 2, toCount: 1 },
        { fromCount: 3, toCount: 1 },
      ]),
    ).toEqual({ multiplier: 6, multiplierText: '6' });
    expect(solveSubstitution([{ fromCount: 4, toCount: 6 }])).toEqual({
      multiplier: 2 / 3,
      multiplierText: '2/3',
    });
    expect(solveSubstitution([{ fromCount: 0, toCount: 1 }])).toBeNull();
    expect(solveAverage([7, 4, 5, 8])).toEqual({
      total: 24,
      average: 6,
      moves: [1, -2, -1, 2],
    });
    expect(solveAverage([7, 4, 5, 8, 5])).toBeNull();
    expect(
      solveArea([
        { widthMeters: 6, heightMeters: 4 },
        { widthMeters: 3, heightMeters: 4 },
      ]),
    ).toEqual({ total: 36, parts: [24, 12] });
    expect(solveArea([{ widthMeters: 5, heightMeters: 3 }])).toEqual({
      total: 15,
      parts: [15],
    });
    expect(solveArea([{ widthMeters: -1, heightMeters: 4 }])).toBeNull();
    expect(solveRemainder(35, 8)).toEqual({ groups: 4, remainder: 3 });
    expect(solveRemainder(33, 8)).toEqual({ groups: 4, remainder: 1 });
    expect(solveRemainder(35, 0)).toBeNull();
    // 盈亏：一盈一亏 / 两盈 / 两亏同一条公式；不能整除或分法顺序不对返回 null。
    expect(solveSurplus({ perA: 3, perB: 5, balanceA: 6, balanceB: -10 })).toEqual({
      persons: 8,
      total: 30,
      perDiff: 2,
      totalDiff: 16,
    });
    expect(solveSurplus({ perA: 3, perB: 4, balanceA: 10, balanceB: 3 })?.persons).toBe(7);
    expect(solveSurplus({ perA: 4, perB: 6, balanceA: -2, balanceB: -14 })?.total).toBe(22);
    expect(solveSurplus({ perA: 3, perB: 5, balanceA: 6, balanceB: -9 })).toBeNull();
    expect(solveSurplus({ perA: 5, perB: 3, balanceA: 6, balanceB: -10 })).toBeNull();
    // 周期：余数定位与整组计数；余数为 0 时是每组最后一个。
    expect(solveCycle(3, 10)).toEqual({ cycleLength: 3, groups: 3, remainder: 1, answerIndex: 0, count: 4 });
    expect(solveCycle(4, 30, 1)).toMatchObject({ groups: 7, remainder: 2, answerIndex: 1, count: 8 });
    expect(solveCycle(3, 12)).toMatchObject({ groups: 4, remainder: 0, answerIndex: 2 });
    expect(solveCycle(1, 10)).toBeNull();
    expect(solveCycle(3, 0)).toBeNull();
  });
});

describe('六年题库都能生成讲解', () => {
  it('题库数量、年级分布、ID 和题目类型完整', () => {
    expect(PUZZLE_BANK).toHaveLength(136);
    // 当前基底口径：原 96 题（每年级 16）+ 盈亏 7 + 周期 7 = 136 题。
    const expectedByGrade: Record<number, number> = { 1: 22, 2: 23, 3: 22, 4: 24, 5: 23, 6: 22 };
    for (const grade of GRADE_META) {
      expect(PUZZLE_BANK.filter((problem) => problem.grade === grade.id)).toHaveLength(expectedByGrade[grade.id] ?? -1);
    }
    expect(PUZZLE_BANK.filter((problem) => problem.kind === 'surplus')).toHaveLength(7);
    expect(PUZZLE_BANK.filter((problem) => problem.kind === 'cycle')).toHaveLength(7);
    expect(new Set(PUZZLE_BANK.map((problem) => problem.id)).size).toBe(PUZZLE_BANK.length);
    expect(new Set(PUZZLE_BANK.map((problem) => problem.topic)).size).toBe(21);
    const figures = Object.values(TRI_FIGURES);
    expect(figures).toHaveLength(8);
    expect(new Set(figures.map((figure) => figure.id)).size).toBe(8);
    for (const figure of figures) {
      expect(figure.triangles.length).toBeGreaterThan(0);
      expect(new Set(figure.triangles.map((item) => item.id)).size).toBe(figure.triangles.length);
    }
    expect(new Set(PUZZLE_BANK.map((problem) => problem.kind))).toEqual(
      new Set([
        'shape',
        'chicken',
        'trees',
        'triangles',
        'journey',
        'tank',
        'queue',
        'balance',
        'segment',
        'combination',
        'substitution',
        'average',
        'area',
        'remainder',
        'surplus',
        'cycle',
      ]),
    );
  });

  it('每道题都能讲解，而且讲解里念得出答案', () => {
    for (const problem of PUZZLE_BANK) {
      const steps = buildDemo(problem, Object.values(TRI_FIGURES));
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
        expect(spoken).toContain(`有 ${solved?.countB} ${problem.countUnit ?? '只'}`);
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
      if (problem.kind === 'combination') {
        const solved = solveCombination(problem.groups.map((group) => group.items.length));
        expect(solved).not.toBeNull();
        expect(spoken).toContain(`一共 ${solved?.total} 种`);
      }
      if (problem.kind === 'substitution') {
        const solved = solveSubstitution(problem.chain);
        expect(solved?.multiplierText).toMatch(/^\d+$/);
        expect(spoken).toContain(`等于 ${solved?.multiplier} 个`);
      }
      if (problem.kind === 'average') {
        const solved = solveAverage(problem.values);
        expect(solved).not.toBeNull();
        expect(spoken).toContain(`平均数是 ${solved?.average}`);
      }
      if (problem.kind === 'area') {
        const solved = solveArea(problem.parts);
        expect(solved).not.toBeNull();
        expect(spoken).toContain(`总面积是 ${solved?.total} 平方米`);
      }
      if (problem.kind === 'remainder') {
        const solved = solveRemainder(problem.totalItems, problem.groupSize);
        expect(solved).not.toBeNull();
        expect(spoken).toContain(`装 ${solved?.groups} 袋`);
        expect(spoken).toContain(`剩 ${solved?.remainder} 个`);
      }
      if (problem.kind === 'surplus') {
        const solved = solveSurplus(problem);
        expect(solved).not.toBeNull();
        expect(spoken).toContain(`${solved?.persons} 人`);
        expect(spoken).toContain(`${solved?.total} ${problem.unitLabel}${problem.itemName}`);
      }
      if (problem.kind === 'cycle') {
        const solved = solveCycle(problem.items.length, problem.target, problem.countIndex ?? 0);
        expect(solved).not.toBeNull();
        if (problem.mode === 'nth') {
          expect(spoken).toContain(`第 ${problem.target} 个是${problem.items[solved?.answerIndex ?? 0]?.label}`);
        } else {
          expect(spoken).toContain(`${solved?.count} 个${problem.items[problem.countIndex ?? 0]?.label}`);
        }
      }
    }
  });

  it('有余数除法讲解携带逐袋动画数量', () => {
    for (const problem of PUZZLE_BANK.filter((item) => item.kind === 'remainder')) {
      const solved = solveRemainder(problem.totalItems, problem.groupSize);
      expect(solved).not.toBeNull();
      const steps = buildDemo(problem, Object.values(TRI_FIGURES));
      const groupsStep = steps.find((item) => item.cue.type === 'remainder' && item.cue.phase === 'groups');
      expect(groupsStep?.cue).toMatchObject({ groupCount: solved?.groups });
    }
  });
});
