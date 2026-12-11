import { describe, expect, it } from 'vitest';
import { thinkingHints } from '../core/puzzles/thinkingHints';
import type { PuzzleProblem } from '../core/puzzles/types';
import { buildRandomVariant, buildVariant } from '../core/puzzles/variants';
import { PUZZLE_BANK } from '../data/puzzles/bank';
import { TRI_FIGURES } from '../data/puzzles/figures';

/**
 * 思考态脚手架护栏（思维动画馆第二批第 10 项）：
 * 14 类题型都有渐进提示入口的数据支撑——每类至少 2 级（实际 3 级：
 * 方向 → 关键关系 → 接近答案），每条文案 ≤60 字（去空白码点数，
 * 与 puzzleSayLength 同一口径），且不直接写出最终答案。
 * 覆盖 122 道原题 + 固定变式 1/2 + 随机变式种子抽样，生成不崩。
 */

const figures = Object.values(TRI_FIGURES);
const RANDOM_SEEDS = [...Array.from({ length: 20 }, (_, index) => index + 1), 999999999];

function hintLength(text: string): number {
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

describe('思考态渐进提示映射', () => {
  it('14 类齐全，每类 3 级渐进提示且带注意力聚焦', () => {
    const kinds = new Set<string>();
    for (const problem of PUZZLE_BANK) {
      kinds.add(problem.kind);
      const hints = thinkingHints(problem);
      expect(hints.length, problem.id).toBeGreaterThanOrEqual(2);
      expect(
        hints.map((h) => h.level),
        problem.id,
      ).toEqual([1, 2, 3]);
      for (const hint of hints) {
        expect(hint.text.length, `${problem.id} L${hint.level}`).toBeGreaterThan(0);
        expect(hint.label.length, `${problem.id} L${hint.level}`).toBeGreaterThan(0);
        expect(hint.signal.focus.length, `${problem.id} L${hint.level}`).toBeGreaterThan(0);
        expect(hint.signal.label.length, `${problem.id} L${hint.level}`).toBeGreaterThan(0);
      }
    }
    expect(kinds.size).toBe(14);
  });

  it('122 题 + 固定/随机变式抽样：生成不崩、每条 ≤60 字、无负数与占位符', () => {
    const problems = collectProblems();
    expect(problems.length).toBe(122 * (1 + 2 + RANDOM_SEEDS.length));
    const violations: string[] = [];
    let maxLength = 0;
    for (const problem of problems) {
      for (const hint of thinkingHints(problem)) {
        const length = hintLength(hint.text);
        maxLength = Math.max(maxLength, length);
        if (length > 60) {
          violations.push(`${problem.kind} ${problem.id} L${hint.level} ${length} 字：${hint.text}`);
        }
        // balance 随机变式负数 countB 的既有问题：提示文案不得打印负数个数。
        if (/-\d/u.test(hint.text) || /NaN|undefined/u.test(hint.text)) {
          violations.push(`${problem.kind} ${problem.id} L${hint.level} 含负数/占位符：${hint.text}`);
        }
      }
    }
    expect(maxLength).toBeLessThanOrEqual(60);
    expect(violations, violations.join('\n')).toEqual([]);
  });

  it('最后一级接近答案但不直接给出最终答案', () => {
    const byId = (id: string) => {
      const problem = PUZZLE_BANK.find((item) => item.id === id);
      if (!problem) throw new Error(`题库缺少 ${id}`);
      return thinkingHints(problem);
    };
    // 排队：答案 8 人，提示只给 3、4 与「加上自己」，不出现 8。
    for (const hint of byId('g1-queue-fb')) {
      expect(hint.text).not.toContain('8');
    }
    // 移多补少：答案移 3 个，提示只说多出 6 个、移一半，不求值。
    const balance = byId('g1-balance-apple');
    expect(balance[2]?.text).toContain('6 的一半');
    expect(balance.map((h) => h.text).join('')).not.toContain('移 3');
    // 植树：答案 5 棵，提示只给 4 段与「多 1」的关系，不出现 5。
    for (const hint of byId('g2-trees')) {
      expect(hint.text).not.toContain('5');
    }
    // 鸡兔：答案兔 5 只，提示只给假设腿数 16、差 10、每换变 2，不求值。
    const chicken = byId('g3-chicken');
    expect(chicken[1]?.text).toContain('16');
    expect(chicken[2]?.text).toContain('几个 2');
    expect(chicken.map((h) => h.text).join('')).not.toContain('5 只');
  });
});
