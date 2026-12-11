import { describe, expect, it } from 'vitest';
import { buildErrorScaffold, SCAFFOLD_STRATEGY_HINTS } from '../core/puzzles/errorScaffold';
import { tallyShapes } from '../core/puzzles/geometry';
import type { PuzzleProblem } from '../core/puzzles/types';
import { buildRandomVariant, buildVariant, parseVariantId, variantParamsKey } from '../core/puzzles/variants';
import {
  solveArea,
  solveAverage,
  solveBalance,
  solveByAssumption,
  solveCombination,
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
import { PUZZLE_BANK } from '../data/puzzles/bank';
import { TRI_FIGURES } from '../data/puzzles/figures';

/**
 * 错题拆解支架护栏（思维动画馆第二批第 9 项）：
 * 136 道原题 + 固定变式 + 随机变式（种子 1..20）全覆盖生成不崩；
 * 每步 say 去空白不超过 60 字；拆解不泄露原题答案。
 */
const figures = Object.values(TRI_FIGURES);
const RANDOM_SEEDS = Array.from({ length: 20 }, (_, index) => index + 1);

function sayLength(say: string): number {
  return [...say.replace(/\s/gu, '')].length;
}

function numbersIn(text: string): number[] {
  return [...text.matchAll(/\d+(?:\.\d+)?/gu)].map((match) => Number(match[0]));
}

/** 测试侧独立算一遍原题答案，用于断言拆解文案没有把答案报出来。 */
function answerValues(problem: PuzzleProblem): number[] {
  switch (problem.kind) {
    case 'shape': {
      const tally = tallyShapes(problem.cells);
      return problem.ask === 'squares'
        ? [tally.squares]
        : problem.ask === 'longs'
          ? [tally.longs]
          : [tally.squares, tally.longs];
    }
    case 'triangles':
      return [TRI_FIGURES[problem.figureId]?.triangles.length ?? -1];
    case 'chicken': {
      const solved = solveByAssumption(problem.heads, problem.legs, problem.animalA.legs, problem.animalB.legs);
      return solved ? [solved.countA, solved.countB] : [];
    }
    case 'trees': {
      const segments = treeSegments(problem.lengthMeters, problem.gapMeters);
      return segments === null ? [] : [treeCount(segments, problem.mode)];
    }
    case 'journey':
      return [solveJourney(problem)?.hours ?? -1];
    case 'tank':
      return [solveTank(problem.mode, problem.hoursA, problem.hoursB)?.hours ?? -1];
    case 'queue':
      return [solveQueue(problem.mode, problem.numA, problem.numB)?.answer ?? -1];
    case 'balance': {
      const solved = solveBalance(problem.countA, problem.countB);
      return solved ? [solved.moveCount, solved.finalCount] : [];
    }
    case 'segment': {
      const solved = solveSegment(problem);
      if (!solved) return [];
      return problem.mode === 'age-diff' && solved.yearsLater !== undefined
        ? [solved.yearsLater, solved.small, solved.large]
        : [solved.small, solved.large];
    }
    case 'combination':
      return [solveCombination(problem.groups.map((group) => group.items.length))?.total ?? -1];
    case 'substitution':
      return [solveSubstitution(problem.chain)?.multiplier ?? -1];
    case 'average':
      return [solveAverage(problem.values)?.average ?? -1];
    case 'area':
      return [solveArea(problem.parts)?.total ?? -1];
    case 'remainder': {
      const solved = solveRemainder(problem.totalItems, problem.groupSize);
      return solved ? [solved.groups, solved.remainder] : [];
    }
    case 'surplus': {
      const solved = solveSurplus(problem);
      return solved ? [solved.persons, solved.total] : [];
    }
    case 'cycle': {
      const solved = solveCycle(problem.items.length, problem.target, problem.countIndex ?? 0);
      if (!solved) return [];
      return problem.mode === 'count' ? [solved.count] : [solved.answerIndex + 1];
    }
  }
}

function expectValidScaffold(problem: PuzzleProblem, base: PuzzleProblem): void {
  const scaffold = buildErrorScaffold(problem, figures, base);

  // 3 步递进：回图画 → 更小数字同构小例 → 一次只问中间量。
  expect(
    scaffold.steps.map((step) => step.id),
    problem.id,
  ).toEqual(['picture', 'small-example', 'middle-quantity']);
  for (const step of scaffold.steps) {
    expect(step.title.trim().length, `${problem.id} ${step.id}`).toBeGreaterThan(0);
    expect(sayLength(step.say), `${problem.id} ${step.id}：${step.say}`).toBeLessThanOrEqual(60);
    expect(step.say, problem.id).not.toMatch(/undefined|NaN|\[object|-\d/u);
  }
  expect(sayLength(scaffold.strategyHint), problem.id).toBeLessThanOrEqual(60);
  expect(scaffold.strategyHint).toBe(SCAFFOLD_STRATEGY_HINTS[problem.kind]);

  // 同类题存在、与原题不同、id 可路由回例题的变式，且题面无负数。
  expect(scaffold.similar, `${problem.id} 同类题`).not.toBeNull();
  const similar = scaffold.similar as NonNullable<typeof scaffold.similar>;
  expect(similar.id).not.toBe(problem.id);
  expect(similar.question).not.toMatch(/-\d/u);
  const parsed = parseVariantId(similar.id);
  expect(parsed?.baseId, `${problem.id} similar ${similar.id}`).toBe(base.id);
  // 展示的同类题与 id 打开的题一致，且参数真的与当前题不同
  // （三角形/数图形变式题面文字可能相同，靠参数区分）。
  const resolved =
    parsed?.index === 0
      ? buildRandomVariant(base, parsed.seed ?? 1, figures)
      : buildVariant(base, (parsed?.index ?? 1) as 1 | 2, figures);
  expect(resolved?.title, `${problem.id} similar ${similar.id}`).toBe(similar.title);
  expect(resolved?.question, `${problem.id} similar ${similar.id}`).toBe(similar.question);
  expect(resolved && variantParamsKey(resolved)).not.toBe(variantParamsKey(problem));

  // 不泄露原题答案：不出现原题 formula；拆解与同类题里出现的数字，
  // 若等于原题答案，必须是原题题面本来就给出的数字。
  const visibleText = [...scaffold.steps.map((step) => step.say), scaffold.strategyHint, similar.question].join('\n');
  if (problem.formula) {
    expect(visibleText, `${problem.id} 泄露 formula`).not.toContain(problem.formula);
  }
  const given = new Set(numbersIn(problem.question));
  const forbidden = answerValues(problem).filter((value) => value >= 0 && !given.has(value));
  const leaked = numbersIn(visibleText).filter((value) => forbidden.includes(value));
  expect(leaked, `${problem.id} 泄露答案数字 ${leaked.join(',')}：${visibleText}`).toEqual([]);

  // 无惩罚呈现：没有红叉类符号。
  expect(visibleText).not.toMatch(/✗|✘|❌|答错了|错误/u);

  // 纯函数：同一道题多次生成完全一致。
  expect(buildErrorScaffold(problem, figures, base)).toEqual(scaffold);
}

describe('错题拆解支架', () => {
  it('16 类题型各有一句策略提示，且互不相同', () => {
    const hints = Object.values(SCAFFOLD_STRATEGY_HINTS);
    expect(hints).toHaveLength(16);
    expect(new Set(hints).size).toBe(16);
    for (const hint of hints) {
      expect(hint.startsWith('策略：')).toBe(true);
      expect(sayLength(hint)).toBeLessThanOrEqual(60);
      expect(numbersIn(hint)).toEqual([]);
    }
  });

  it('136 道原题拆解完整、不超字、不泄露答案', () => {
    expect(PUZZLE_BANK).toHaveLength(136);
    expect(new Set(PUZZLE_BANK.map((problem) => problem.kind)).size).toBe(16);
    for (const problem of PUZZLE_BANK) {
      expectValidScaffold(problem, problem);
    }
  }, 20_000);

  it('固定变式与随机变式拆解不崩、不泄露答案', () => {
    for (const example of PUZZLE_BANK) {
      for (const index of [1, 2] as const) {
        const variant = buildVariant(example, index, figures);
        if (!variant) throw new Error(`固定变式生成失败：${example.id} v${index}`);
        expectValidScaffold(variant, example);
      }
      for (const seed of RANDOM_SEEDS) {
        const variant = buildRandomVariant(example, seed, figures);
        if (!variant) throw new Error(`随机变式生成失败：${example.id} seed ${seed}`);
        expectValidScaffold(variant, example);
      }
    }
    // 全题库 × 变式遍历，扩题后耗时增长，给足超时避免负载下 flake。
  }, 20_000);

  it('balance 负数 countB 的既有 bug 不被拆解复述出来', () => {
    const example = PUZZLE_BANK.find((problem) => problem.kind === 'balance');
    if (!example || example.kind !== 'balance') throw new Error('题库里没有 balance 题');
    const broken: PuzzleProblem = {
      ...example,
      countA: 11,
      countB: -1,
      question: `${example.rowALabel}有 11 个${example.itemName}，${example.rowBLabel}有 -1 个${example.itemName}。`,
    };
    const scaffold = buildErrorScaffold(broken, figures, example);
    const text = scaffold.steps.map((step) => step.say).join('\n');
    expect(text).not.toMatch(/-\d|11 - -1/u);
    expect(scaffold.steps).toHaveLength(3);
    expect(scaffold.similar?.question).not.toMatch(/-\d/u);
  });

  it('身在变式又没传例题时拆解仍完整，同类题降级为 null', () => {
    const example = PUZZLE_BANK[0] as PuzzleProblem;
    const variant = buildVariant(example, 1, figures);
    if (!variant) throw new Error('变式生成失败');
    const scaffold = buildErrorScaffold(variant, figures);
    expect(scaffold.steps).toHaveLength(3);
    expect(scaffold.similar).toBeNull();
  });
});
