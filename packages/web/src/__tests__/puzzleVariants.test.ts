import { describe, expect, it } from 'vitest';
import { buildDemo } from '../core/puzzles/demoScript';
import { tallyShapes } from '../core/puzzles/geometry';
import type { PuzzleProblem } from '../core/puzzles/types';
import {
  buildRandomVariant,
  buildVariant,
  parseVariantId,
  variantId,
  variantParamsKey,
} from '../core/puzzles/variants';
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

const figures = Object.values(TRI_FIGURES);

function expectSolvable(problem: PuzzleProblem): void {
  switch (problem.kind) {
    case 'shape': {
      const tally = tallyShapes(problem.cells);
      expect(tally.total).toBeGreaterThan(0);
      if (problem.ask === 'squares') expect(tally.squares).toBeGreaterThan(0);
      if (problem.ask === 'longs') expect(tally.longs).toBeGreaterThan(0);
      break;
    }
    case 'chicken': {
      const solved = solveByAssumption(problem.heads, problem.legs, problem.animalA.legs, problem.animalB.legs);
      expect(solved).not.toBeNull();
      expect(solved?.countA).toBeGreaterThanOrEqual(0);
      expect(solved?.countB).toBeGreaterThanOrEqual(0);
      break;
    }
    case 'trees': {
      const segments = treeSegments(problem.lengthMeters, problem.gapMeters);
      expect(segments).not.toBeNull();
      expect(treeCount(segments ?? 0, problem.mode)).toBeGreaterThanOrEqual(0);
      break;
    }
    case 'triangles': {
      const figure = figures.find((item) => item.id === problem.figureId);
      expect(figure?.triangles.length ?? 0).toBeGreaterThan(0);
      break;
    }
    case 'journey':
      expect(solveJourney(problem)).not.toBeNull();
      break;
    case 'tank':
      expect(solveTank(problem.mode, problem.hoursA, problem.hoursB)).not.toBeNull();
      break;
    case 'queue':
      expect(solveQueue(problem.mode, problem.numA, problem.numB)).not.toBeNull();
      break;
    case 'balance':
      expect(solveBalance(problem.countA, problem.countB)).not.toBeNull();
      break;
    case 'segment':
      expect(solveSegment(problem)).not.toBeNull();
      break;
    case 'combination':
      expect(solveCombination(problem.groups.map((group) => group.items.length))).not.toBeNull();
      break;
    case 'substitution': {
      const solved = solveSubstitution(problem.chain);
      expect(solved).not.toBeNull();
      expect(Number.isInteger(solved?.multiplier)).toBe(true);
      break;
    }
    case 'average':
      expect(solveAverage(problem.values)).not.toBeNull();
      break;
    case 'area':
      expect(solveArea(problem.parts)).not.toBeNull();
      break;
    case 'remainder':
      expect(solveRemainder(problem.totalItems, problem.groupSize)).not.toBeNull();
      break;
    case 'surplus':
      expect(solveSurplus(problem)).not.toBeNull();
      break;
    case 'cycle':
      expect(solveCycle(problem.items.length, problem.target, problem.countIndex ?? 0)).not.toBeNull();
      break;
  }
}

describe('思维题变式', () => {
  it('136 道例题都能生成两道固定变式', () => {
    const ids = new Set<string>();

    for (const example of PUZZLE_BANK) {
      const first = buildVariant(example, 1, figures);
      const second = buildVariant(example, 2, figures);
      expect(first, `${example.id} 变式 1`).not.toBeNull();
      expect(second, `${example.id} 变式 2`).not.toBeNull();
      if (!first || !second) continue;

      [first, second].forEach((variant, offset) => {
        const index = (offset + 1) as 1 | 2;
        expect(variant.id).toBe(variantId(example.id, index));
        expect(variant.variantOf).toBe(example.id);
        expect(variant.variantNo).toBe(index);
        expect(variant.kind).toBe(example.kind);
        expect(variant.grade).toBe(example.grade);
        expect(variant.topic).toBe(example.topic);
        expect(variantParamsKey(variant)).not.toBe(variantParamsKey(example));
        expect(buildDemo(variant, figures).length).toBeGreaterThan(2);
        expectSolvable(variant);
        ids.add(variant.id);
      });

      expect(variantParamsKey(first)).not.toBe(variantParamsKey(second));
    }

    expect(ids.size).toBe(PUZZLE_BANK.length * 2);
  });

  it('随机变式结果稳定，并且多个种子能产生不同参数', () => {
    const seeds = [1, 7, 42, 2026, 999999999];

    for (const example of PUZZLE_BANK) {
      const variants = seeds.map((seed) => buildRandomVariant(example, seed, figures));
      variants.forEach((variant, offset) => {
        expect(variant, `${example.id} seed ${seeds[offset]}`).not.toBeNull();
      });

      const first = variants[0];
      expect(first).not.toBeNull();
      if (!first) continue;
      const firstSeed = seeds[0] ?? 1;
      expect(buildRandomVariant(example, firstSeed, figures)).toEqual(first);
      expect(first.id).toBe(variantId(example.id, 0, firstSeed));
      expect(first.variantOf).toBe(example.id);
      expect(first.variantNo).toBe(0);
      expect(buildDemo(first, figures).length).toBeGreaterThan(2);

      const keys = new Set(
        variants.filter((variant): variant is PuzzleProblem => variant !== null).map(variantParamsKey),
      );
      expect(keys.size, `${example.id} 随机参数重复`).toBeGreaterThan(1);
    }
  });

  it('移多补少原题、固定变式与随机变式数量均为正，讲解不出现负数', () => {
    const balanceExamples = PUZZLE_BANK.filter(
      (problem): problem is Extract<PuzzleProblem, { kind: 'balance' }> => problem.kind === 'balance',
    );
    expect(balanceExamples.length).toBeGreaterThan(0);

    const negativeNumber = /-\d/;
    const checkBalance = (problem: Extract<PuzzleProblem, { kind: 'balance' }>) => {
      expect(problem.countB, problem.id).toBeGreaterThanOrEqual(1);
      expect(problem.countA, problem.id).toBeGreaterThan(problem.countB);
      const solved = solveBalance(problem.countA, problem.countB);
      expect(solved, problem.id).not.toBeNull();
      expect(problem.countA - (solved?.moveCount ?? 0)).toBe(solved?.finalCount);
      expect(problem.countB + (solved?.moveCount ?? 0)).toBe(solved?.finalCount);
      expect(problem.question, problem.id).not.toMatch(negativeNumber);
      expect(problem.formula ?? '', problem.id).not.toMatch(negativeNumber);
      for (const step of buildDemo(problem, figures)) {
        expect(step.say, `${problem.id} ${step.id}`).not.toMatch(negativeNumber);
      }
    };

    for (const example of balanceExamples) {
      checkBalance(example);
      for (const index of [1, 2] as const) {
        const variant = buildVariant(example, index, figures);
        expect(variant, `${example.id} 变式 ${index}`).not.toBeNull();
        if (variant?.kind === 'balance') checkBalance(variant);
      }
      for (let seed = 1; seed <= 500; seed += 1) {
        const variant = buildRandomVariant(example, seed, figures);
        expect(variant, `${example.id} seed ${seed}`).not.toBeNull();
        if (variant?.kind === 'balance') checkBalance(variant);
      }
    }
  });

  it('solveBalance 拒绝负数个数', () => {
    expect(solveBalance(11, -1)).toBeNull();
    expect(solveBalance(-3, -9)).toBeNull();
    expect(solveBalance(10, 4)).toMatchObject({ diff: 6, moveCount: 3, finalCount: 7 });
  });

  it('变式 ID 可以往返解析，非法输入返回 null', () => {
    expect(parseVariantId('g3-chicken~v1')).toEqual({ baseId: 'g3-chicken', index: 1 });
    expect(parseVariantId('g3-chicken~v2')).toEqual({ baseId: 'g3-chicken', index: 2 });
    expect(parseVariantId('g3-chicken~r42')).toEqual({
      baseId: 'g3-chicken',
      index: 0,
      seed: 42,
    });

    for (const invalid of ['g3-chicken', 'g3-chicken~v3', 'g3-chicken~r0', 'g3-chicken~r1000000000', '~v1']) {
      expect(parseVariantId(invalid), invalid).toBeNull();
    }

    for (const example of PUZZLE_BANK) {
      for (const index of [1, 2] as const) {
        expect(parseVariantId(variantId(example.id, index))).toEqual({
          baseId: example.id,
          index,
        });
      }
      expect(parseVariantId(variantId(example.id, 0, 123))).toEqual({
        baseId: example.id,
        index: 0,
        seed: 123,
      });
    }
  });
});
