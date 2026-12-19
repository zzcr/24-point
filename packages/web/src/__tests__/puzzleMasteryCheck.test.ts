import { describe, expect, it } from 'vitest';
import {
  buildMasteryChecks,
  isFirstTryAllCorrect,
  isMastered,
  loadMastery,
  markMastered,
  masteredIds,
  MASTERY_STORAGE_KEY,
  normalizeMasteryStorage,
  saveMastery,
  type StorageLike,
} from '../core/puzzles/masteryCheck';
import type { PuzzleProblem } from '../core/puzzles/types';
import { buildRandomVariant, buildVariant } from '../core/puzzles/variants';
import {
  solveAverage,
  solveBalance,
  solveByAssumption,
  solveQueue,
  solveCycle,
  solveRemainder,
  solveSurplus,
  solveSegment,
} from '../core/puzzles/wordProblems';
import { PUZZLE_BANK } from '../data/puzzles/bank';
import { TRI_FIGURES } from '../data/puzzles/figures';

/**
 * 讲后理解检验（第二批第 8 项）：
 * 136 道原题 + 固定变式 1/2 + 随机变式抽样（种子 1..20 与最大种子），
 * 每题恰好 3 道检查题（同模型换数字/同数字换情境/未知量换位置），
 * 答案为非负整数、选项含答案且不重复、文案 ≤60 字（去空白口径，
 * 与 puzzleSayLength.test.ts 一致）、不出现负数文案
 * （balance 随机变式负数 countB 的既有问题要在生成时避开）。
 * 代表题答案再用 wordProblems 的 solver 独立验算。
 */

const figures = Object.values(TRI_FIGURES);
const RANDOM_SEEDS = [...Array.from({ length: 20 }, (_, index) => index + 1), 999999999];

function textLength(text: string): number {
  return [...text.replace(/\s/gu, '')].length;
}

function collectProblems(): PuzzleProblem[] {
  const collected: PuzzleProblem[] = [];
  for (const example of PUZZLE_BANK) {
    collected.push(example);
    for (const index of [1, 2] as const) {
      const variant = buildVariant(example, index, figures);
      if (!variant) throw new Error(`固定变式生成失败：${example.id} v${index}`);
      collected.push(variant);
    }
    for (const seed of RANDOM_SEEDS) {
      const variant = buildRandomVariant(example, seed, figures);
      if (!variant) throw new Error(`随机变式生成失败：${example.id} seed ${seed}`);
      collected.push(variant);
    }
  }
  return collected;
}

describe('讲后检查题生成', () => {
  it('136 题及变式每题恰好 3 道，覆盖三种变式，文案与选项都合规', () => {
    const problems = collectProblems();
    expect(PUZZLE_BANK).toHaveLength(136);
    expect(problems).toHaveLength(136 * (1 + 2 + RANDOM_SEEDS.length));
    const kinds = new Set<string>();
    for (const problem of problems) {
      kinds.add(problem.kind);
      const checks = buildMasteryChecks(problem, figures);
      expect(checks, problem.id).toHaveLength(3);
      expect(checks.map((check) => check.variant)).toEqual(['same-model', 'same-numbers', 'unknown-moved']);
      for (const check of checks) {
        expect(Number.isInteger(check.answer), `${problem.id} ${check.prompt}`).toBe(true);
        expect(check.answer).toBeGreaterThanOrEqual(0);
        expect(check.options).toHaveLength(3);
        expect(new Set(check.options).size).toBe(3);
        expect(check.options).toContain(check.answer);
        expect(check.options.every((option) => Number.isInteger(option) && option >= 0)).toBe(true);
        expect(textLength(check.prompt), check.prompt).toBeLessThanOrEqual(60);
        expect(textLength(check.scaffoldHint), check.scaffoldHint).toBeLessThanOrEqual(60);
        expect(check.scaffoldHint.length).toBeGreaterThan(0);
        // 不出现「-1」这类负数文案（balance 负数 countB 既有问题的避让）。
        expect(check.prompt, problem.id).not.toMatch(/-\d/);
      }
      // 纯函数：同一道题重复生成结果一致。
      expect(buildMasteryChecks(problem, figures)).toEqual(checks);
    }
    expect(kinds.size).toBe(16);
    // 全题库 × 变式遍历，扩题后耗时增长，给足超时避免负载下 flake。
  }, 20_000);

  it('代表题答案经 solver 独立验算正确', () => {
    const byId = (id: string) => {
      const found = PUZZLE_BANK.find((item) => item.id === id);
      if (!found) throw new Error(`题库缺少 ${id}`);
      return found;
    };

    // 鸡兔：同数字换情境的答案 = 假设法解出的兔数。
    const chicken = byId('g3-chicken');
    if (chicken.kind !== 'chicken') throw new Error('kind 不符');
    const chickenSolved = solveByAssumption(chicken.heads, chicken.legs, chicken.animalA.legs, chicken.animalB.legs);
    const chickenChecks = buildMasteryChecks(chicken, figures);
    expect(chickenChecks[1]?.answer).toBe(chickenSolved?.countB);
    expect(chickenChecks[2]?.answer).toBe(chickenSolved?.countA);
    // 换数字题：题面数字代回假设法应得到答案。
    const numbers = (chickenChecks[0]?.prompt.match(/\d+/g) ?? []).map(Number);
    expect(
      solveByAssumption(numbers[0] ?? 0, numbers[1] ?? 0, chicken.animalA.legs, chicken.animalB.legs)?.countB,
    ).toBe(chickenChecks[0]?.answer);

    // 移多补少：换情境答案 = 移动数，未知换位答案 = 原来多的一边。
    const balance = byId('g1-balance-apple');
    if (balance.kind !== 'balance') throw new Error('kind 不符');
    const balanceSolved = solveBalance(balance.countA, balance.countB);
    const balanceChecks = buildMasteryChecks(balance, figures);
    expect(balanceChecks[1]?.answer).toBe(balanceSolved?.moveCount);
    expect(balanceChecks[2]?.answer).toBe(balance.countA);

    // 排队 / 线段 / 平均 / 有余数：同数字题答案与 solver 一致。
    const queue = PUZZLE_BANK.find((item) => item.kind === 'queue');
    if (queue?.kind !== 'queue') throw new Error('缺少 queue 题');
    expect(buildMasteryChecks(queue, figures)[1]?.answer).toBe(solveQueue(queue.mode, queue.numA, queue.numB)?.answer);

    const segment = PUZZLE_BANK.find((item) => item.kind === 'segment' && item.mode === 'sum-mult');
    if (segment?.kind !== 'segment') throw new Error('缺少 segment 题');
    expect(buildMasteryChecks(segment, figures)[1]?.answer).toBe(solveSegment(segment)?.small);

    const average = PUZZLE_BANK.find((item) => item.kind === 'average');
    if (average?.kind !== 'average') throw new Error('缺少 average 题');
    const averageChecks = buildMasteryChecks(average, figures);
    expect(averageChecks[1]?.answer).toBe(solveAverage(average.values)?.average);
    expect(averageChecks[2]?.answer).toBe(solveAverage(average.values)?.total);

    const remainder = PUZZLE_BANK.find((item) => item.kind === 'remainder');
    if (remainder?.kind !== 'remainder') throw new Error('缺少 remainder 题');
    expect(buildMasteryChecks(remainder, figures)[1]?.answer).toBe(
      solveRemainder(remainder.totalItems, remainder.groupSize)?.groups,
    );

    // 盈亏 / 周期：同数字题与未知换位题答案与 solver 一致。
    const surplus = PUZZLE_BANK.find((item) => item.kind === 'surplus');
    if (surplus?.kind !== 'surplus') throw new Error('缺少 surplus 题');
    expect(buildMasteryChecks(surplus, figures)[1]?.answer).toBe(solveSurplus(surplus)?.persons);
    expect(buildMasteryChecks(surplus, figures)[2]?.answer).toBe(solveSurplus(surplus)?.total);
    const cycleCount = PUZZLE_BANK.find((item) => item.kind === 'cycle' && item.mode === 'count');
    if (cycleCount?.kind !== 'cycle') throw new Error('缺少 cycle count 题');
    expect(buildMasteryChecks(cycleCount, figures)[1]?.answer).toBe(
      solveCycle(cycleCount.items.length, cycleCount.target, cycleCount.countIndex ?? 0)?.count,
    );
    expect(buildMasteryChecks(cycleCount, figures)[2]?.answer).toBe(cycleCount.target);
  });

  it('balance 负数 countB 变式生成检查题不带负数', () => {
    const balance = PUZZLE_BANK.find((item) => item.kind === 'balance');
    if (balance?.kind !== 'balance') throw new Error('缺少 balance 题');
    const broken: PuzzleProblem = { ...balance, id: 'g1-balance-apple~broken', countA: 11, countB: -1 };
    const checks = buildMasteryChecks(broken, figures);
    expect(checks).toHaveLength(3);
    for (const check of checks) {
      expect(check.prompt).not.toMatch(/-\d/);
      expect(check.answer).toBeGreaterThanOrEqual(0);
    }
  });

  it('首答全对才算掌握', () => {
    expect(isFirstTryAllCorrect([true, true, true])).toBe(true);
    expect(isFirstTryAllCorrect([true, false, true])).toBe(false);
    expect(isFirstTryAllCorrect([true, true])).toBe(false);
    expect(isFirstTryAllCorrect([])).toBe(false);
  });
});

function fakeStorage(initial: Record<string, string> = {}): StorageLike & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

describe('掌握记录存储', () => {
  it('与 seen 分开记录，读写往返一致', () => {
    const storage = fakeStorage({ 'starsprout.puzzle.seen.v1': '["g3-chicken"]' });
    expect(loadMastery(storage)).toEqual({ version: 1, mastered: {} });

    const marked = markMastered('g3-chicken', storage, 123456);
    expect(isMastered(marked, 'g3-chicken')).toBe(true);
    expect(masteredIds(marked)).toEqual(['g3-chicken']);
    expect(storage.data.get(MASTERY_STORAGE_KEY)).toContain('g3-chicken');
    // seen 键不被动过。
    expect(storage.data.get('starsprout.puzzle.seen.v1')).toBe('["g3-chicken"]');

    // 重新读回一致；重复标掌握不覆盖首次时间。
    expect(loadMastery(storage)).toEqual(marked);
    expect(markMastered('g3-chicken', storage, 999999).mastered['g3-chicken']?.masteredAt).toBe(123456);

    saveMastery({ version: 1, mastered: { 'g1-row2': { masteredAt: 42 } } }, storage);
    expect(loadMastery(storage).mastered).toEqual({ 'g1-row2': { masteredAt: 42 } });
  });

  it('老存档归一化：数组、裸对象、mastered 数组、垃圾值', () => {
    expect(normalizeMasteryStorage(['a', 'b', 'a', 3, ''])).toEqual({
      version: 1,
      mastered: { a: { masteredAt: 0 }, b: { masteredAt: 0 } },
    });
    expect(normalizeMasteryStorage({ a: true, b: 100, c: { masteredAt: 200 }, d: 'x' })).toEqual({
      version: 1,
      mastered: { a: { masteredAt: 0 }, b: { masteredAt: 100 }, c: { masteredAt: 200 } },
    });
    expect(normalizeMasteryStorage({ mastered: ['a'] }).mastered).toEqual({ a: { masteredAt: 0 } });
    expect(normalizeMasteryStorage({ version: 1, mastered: { a: { masteredAt: 5 } } }).mastered).toEqual({
      a: { masteredAt: 5 },
    });
    for (const garbage of [null, undefined, 42, 'text', { mastered: 7 }]) {
      expect(normalizeMasteryStorage(garbage)).toEqual({ version: 1, mastered: {} });
    }
    // 存档损坏（非法 JSON）读回空记录，不抛错。
    const broken = fakeStorage({ [MASTERY_STORAGE_KEY]: '{not json' });
    expect(loadMastery(broken)).toEqual({ version: 1, mastered: {} });
  });
});
