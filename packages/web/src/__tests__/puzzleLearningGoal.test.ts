import { describe, expect, it } from 'vitest';
import { learningGoal } from '../core/puzzles/learningGoal';
import type { PuzzleProblem } from '../core/puzzles/types';
import { buildRandomVariant, buildVariant } from '../core/puzzles/variants';
import { PUZZLE_BANK } from '../data/puzzles/bank';
import { TRI_FIGURES } from '../data/puzzles/figures';

const figures = Object.values(TRI_FIGURES);
const PLACEHOLDER = /\{[^}]*\}|undefined|NaN|\bnull\b|\[object/;
const EMPTY_PHRASES = ['学会这道题', '学会解题', '学会做题', '学会思考'];

function expectValidGoal(problem: PuzzleProblem): string {
  const goal = learningGoal(problem);
  expect(goal.trim().length, problem.id).toBeGreaterThanOrEqual(18);
  expect(goal.length, problem.id).toBeLessThanOrEqual(110);
  expect(goal.startsWith('学会'), `${problem.id}: ${goal}`).toBe(true);
  expect(goal.endsWith('。'), `${problem.id}: ${goal}`).toBe(true);
  expect(goal, problem.id).not.toMatch(PLACEHOLDER);
  for (const phrase of EMPTY_PHRASES) {
    expect(goal, problem.id).not.toContain(phrase);
  }
  // 开头与结尾同源：同一道题多次生成必须完全一致，视图两处共用同一 computed。
  expect(learningGoal(problem), problem.id).toBe(goal);
  expect(learningGoal({ ...problem }), problem.id).toBe(goal);
  return goal;
}

describe('思维动画馆学习目标', () => {
  it('136 道原题、16 类题型都有具体非空的目标句', () => {
    expect(PUZZLE_BANK).toHaveLength(136);
    expect(new Set(PUZZLE_BANK.map((problem) => problem.kind)).size).toBe(16);
    for (const problem of PUZZLE_BANK) {
      expectValidGoal(problem);
    }
  });

  it('各题型的模式分支都被原题覆盖且目标句讲清模式', () => {
    const modesOf = (kind: PuzzleProblem['kind']) =>
      new Set(
        PUZZLE_BANK.filter((problem) => problem.kind === kind).map((problem) =>
          'mode' in problem ? problem.mode : 'ask' in problem ? problem.ask : problem.kind,
        ),
      );
    expect(modesOf('queue')).toEqual(new Set(['front-back', 'rank-both', 'between']));
    expect(modesOf('segment')).toEqual(new Set(['sum-diff', 'sum-mult', 'diff-mult', 'age-diff']));
    expect(modesOf('trees')).toEqual(new Set(['both', 'one', 'none', 'loop']));
    expect(modesOf('journey')).toEqual(new Set(['meet', 'chase']));
    expect(modesOf('tank')).toEqual(new Set(['two-fill', 'fill-drain']));
    expect(modesOf('shape')).toEqual(new Set(['both', 'squares']));

    const byId = new Map(PUZZLE_BANK.map((problem) => [problem.id, problem]));
    const goalOf = (id: string) => learningGoal(byId.get(id) as PuzzleProblem);
    expect(goalOf('g1-queue-fb')).toContain('前面 3 人、后面 4 人');
    expect(goalOf('g1-queue-fb')).toContain('别漏掉自己');
    expect(goalOf('g2-queue-between')).toContain('“之间”');
    expect(goalOf('g3-chicken')).toContain('8 个头、26 条腿');
    expect(goalOf('g3-chicken')).toContain('假设法');
    expect(goalOf('g6-boat')).toContain('小船和大船');
    expect(goalOf('g2-trees-none')).toContain('两端都不种');
    expect(goalOf('g5-loop')).toContain('围成一圈种');
    expect(goalOf('g4-age-1')).toContain('年龄差');
    expect(goalOf('g6-drain')).toContain('净进水');
    expect(goalOf('g6-chase')).toContain('先走 2 小时');
    expect(goalOf('g5-hole')).toContain('缺口');
    expect(goalOf('g6-grid55')).toContain('5 行 5 列');
    expect(goalOf('g5-cross')).toContain('两条对角线');
    expect(goalOf('g3-combination-lunch')).toContain('主食 3 种、汤 2 种、水果 4 种');
    expect(goalOf('g3-substitution-market')).toContain('3 个苹果换 1 个芒果');
    expect(goalOf('g1-average-blocks')).toContain('5、3、4、4 块');
    expect(goalOf('g3-area-garden')).toContain('左边花坛宽 8 米高 5 米');
    expect(goalOf('g2-remainder-candy')).toContain('35 个糖果、每个袋子装 4 个');
    expect(goalOf('g1-balance-apple')).toContain('姐姐有 10 个苹果、弟弟有 4 个苹果');
    expect(goalOf('g4-surplus-candy')).toContain('盈亏总差');
    expect(goalOf('g1-cycle-lights')).toContain('余数');
  });

  it('固定变式与随机变式的目标句随参数自动适配', () => {
    for (const example of PUZZLE_BANK) {
      const originalGoal = learningGoal(example);
      const variants = [
        buildVariant(example, 1, figures),
        buildVariant(example, 2, figures),
        buildRandomVariant(example, 42, figures),
      ];
      for (const variant of variants) {
        expect(variant, example.id).not.toBeNull();
        if (!variant) continue;
        const goal = expectValidGoal(variant);
        // 数图形变式可能只是缺口位置变了、行列与缺口数相同，此时目标句相同是正确的；
        // 其余题型参数进了目标句，换了数字目标句必须跟着变，不能写死原题数字。
        if (variant.kind !== 'shape') {
          expect(goal, `${example.id} -> ${variant.id}`).not.toBe(originalGoal);
        }
        // 代表性参数必须出现在变式目标句里，证明没有沿用原题数字。
        if (variant.kind === 'queue') {
          expect(goal).toContain(String(variant.numA));
          expect(goal).toContain(String(variant.numB));
        }
        if (variant.kind === 'chicken') {
          expect(goal).toContain(`${variant.heads} `);
          expect(goal).toContain(`${variant.legs} `);
        }
        if (variant.kind === 'remainder') {
          expect(goal).toContain(`${variant.totalItems} 个${variant.itemName}`);
          expect(goal).toContain(`装 ${variant.groupSize} 个`);
        }
        if (variant.kind === 'trees') {
          expect(goal).toContain(`${variant.lengthMeters} 米`);
          expect(goal).toContain(`每隔 ${variant.gapMeters} 米`);
        }
        if (variant.kind === 'average') {
          expect(goal).toContain(variant.values.join('、'));
        }
      }
    }
  });
});
