import { describe, expect, it } from 'vitest';
import { buildCheckpoint } from '../core/puzzles/checkpoint';
import { buildDemo } from '../core/puzzles/demoScript';
import type { PuzzleProblem } from '../core/puzzles/types';
import { buildRandomVariant, buildVariant } from '../core/puzzles/variants';
import { PUZZLE_BANK } from '../data/puzzles/bank';
import { TRI_FIGURES } from '../data/puzzles/figures';

/**
 * 讲中检查点护栏（思维动画馆第二批第 7 项）：
 * 136 道原题 + 固定变式 1/2 + 随机变式抽样，每题恰好 1 个检查点；
 * 触发步是讲解中真实存在的关键揭晓步（不是第一步，前面至少讲过一步）；
 * 3 个选项含 1 个正确答案与 2 个带错法说明的易错项，互不重合、无负数；
 * prompt / hint 文案不超过 60 字（去空白码点数，与 say 同口径）。
 */

const figures = Object.values(TRI_FIGURES);
const RANDOM_SEEDS = [...Array.from({ length: 20 }, (_, index) => index + 1), 999999999];
const MAX_TEXT_CODEPOINTS = 60;

function textLength(text: string): number {
  return [...text.replace(/\s/gu, '')].length;
}

function collectProblems(): { source: string; problem: PuzzleProblem }[] {
  const collected: { source: string; problem: PuzzleProblem }[] = [];
  for (const example of PUZZLE_BANK) {
    collected.push({ source: '原题', problem: example });
    for (const index of [1, 2] as const) {
      const variant = buildVariant(example, index, figures);
      if (!variant) throw new Error(`固定变式生成失败：${example.id} v${index}`);
      collected.push({ source: '固定变式', problem: variant });
    }
    for (const seed of RANDOM_SEEDS) {
      const variant = buildRandomVariant(example, seed, figures);
      if (!variant) throw new Error(`随机变式生成失败：${example.id} seed ${seed}`);
      collected.push({ source: '随机变式', problem: variant });
    }
  }
  return collected;
}

describe('思维动画馆讲中检查点', () => {
  it('136 题与全部变式抽样每题恰好 1 个检查点，选项与文案合规', () => {
    const collected = collectProblems();
    expect(PUZZLE_BANK).toHaveLength(136);
    expect(new Set(PUZZLE_BANK.map((problem) => problem.kind)).size).toBe(16);

    const failures: string[] = [];
    for (const { source, problem } of collected) {
      const where = `${problem.kind} ${problem.id}（${source}）`;
      const checkpoint = buildCheckpoint(problem, figures);
      // 同一道题重复生成必须完全一致（视图与播放器共用同一份）。
      if (JSON.stringify(buildCheckpoint(problem, figures)) !== JSON.stringify(checkpoint)) {
        failures.push(`${where} 检查点生成不稳定`);
      }
      if (checkpoint.kind !== problem.kind) failures.push(`${where} kind 不一致`);

      const steps = buildDemo(problem, figures);
      const triggerIndex = steps.findIndex((step) => step.id === checkpoint.beforeStepId);
      if (triggerIndex < 1) {
        failures.push(`${where} 触发步 ${checkpoint.beforeStepId} 不在讲解步中或排在第一步（index=${triggerIndex}）`);
      }

      if (checkpoint.options.length !== 3) failures.push(`${where} 选项数 ${checkpoint.options.length} ≠ 3`);
      const correct = checkpoint.options.filter((option) => option.correct);
      if (correct.length !== 1) failures.push(`${where} 正确项数 ${correct.length} ≠ 1`);
      const wrong = checkpoint.options.filter((option) => !option.correct);
      for (const option of wrong) {
        if (!option.misconception?.trim()) failures.push(`${where} 易错项「${option.label}」缺少错法说明`);
      }
      const labels = checkpoint.options.map((option) => option.label);
      if (new Set(labels).size !== labels.length) failures.push(`${where} 选项重合：${labels.join(' / ')}`);
      for (const label of labels) {
        if (/-\d|NaN|undefined|Infinity/.test(label)) failures.push(`${where} 选项出现负数或异常值：${label}`);
      }
      for (const [name, text] of [
        ['prompt', checkpoint.prompt],
        ['hint', checkpoint.hint],
      ] as const) {
        if (!text.trim()) failures.push(`${where} ${name} 为空`);
        if (textLength(text) > MAX_TEXT_CODEPOINTS) {
          failures.push(`${where} ${name} ${textLength(text)} 字超限：${text}`);
        }
        if (/-\d|NaN|undefined|\{[^}]*\}/.test(text)) failures.push(`${where} ${name} 出现负数或占位符：${text}`);
      }
      if (!checkpoint.prompt.includes('你来做一步'))
        failures.push(`${where} prompt 缺少「你来做一步」：${checkpoint.prompt}`);
    }
    expect(failures, failures.join('\n')).toEqual([]);
  }, 20_000);

  it('各题型检查点问的是关键揭晓步的量，易错项对应典型错法', () => {
    const byId = new Map(PUZZLE_BANK.map((problem) => [problem.id, problem]));
    const checkpointOf = (id: string) => buildCheckpoint(byId.get(id) as PuzzleProblem, figures);
    const correctLabel = (id: string) => checkpointOf(id).options.find((option) => option.correct)?.label;
    const wrongLabels = (id: string) =>
      checkpointOf(id)
        .options.filter((option) => !option.correct)
        .map((option) => option.label);

    // 鸡兔：8 头 26 腿，兔 5 只；易错项含鸡的只数 3。
    expect(checkpointOf('g3-chicken').beforeStepId).toBe('swap');
    expect(correctLabel('g3-chicken')).toBe('5 只');
    expect(wrongLabels('g3-chicken')).toContain('3 只');

    // 排队 front-back：前面 3、后面 4，忘了加自己是 7，正确 8。
    expect(correctLabel('g1-queue-fb')).toBe('8 人');
    expect(wrongLabels('g1-queue-fb')).toContain('7 人');

    // 移多补少：10 与 4 差 6，全移过去是易错项，正确移 3。
    expect(checkpointOf('g1-balance-apple').beforeStepId).toBe('move');
    expect(correctLabel('g1-balance-apple')).toBe('3 个');
    expect(wrongLabels('g1-balance-apple')).toContain('6 个');

    // 有余数：35 个每袋 4 个，装 8 袋剩 3；把袋数当余数是易错项。
    expect(correctLabel('g2-remainder-candy')).toBe('3 个');
    expect(wrongLabels('g2-remainder-candy')).toContain('8 个');

    // 盈亏：每人 3 颗多 6、每人 5 颗少 10，人数 8；把相差总数 16 当人数是易错项。
    expect(checkpointOf('g4-surplus-candy').beforeStepId).toBe('divide');
    expect(correctLabel('g4-surplus-candy')).toBe('8 人');
    expect(wrongLabels('g4-surplus-candy')).toContain('16 人');

    // 周期：10 个图案一组 3 个，整组 3 组；把余数 1 当组数是易错项。
    expect(checkpointOf('g1-cycle-lights').beforeStepId).toBe('group');
    expect(correctLabel('g1-cycle-lights')).toBe('3 组');
    expect(wrongLabels('g1-cycle-lights')).toContain('1 组');
  });

  it('balance 负数 countB 变式不进检查点文案与选项', () => {
    const example = PUZZLE_BANK.find((problem) => problem.kind === 'balance');
    if (!example || example.kind !== 'balance') throw new Error('题库缺少 balance 题');
    // 构造既有问题情形：countB 为负（variants 随机生成可达），不修 variants。
    const negative: PuzzleProblem = { ...example, countA: 11, countB: -1 };
    const checkpoint = buildCheckpoint(negative, figures);
    expect(checkpoint.prompt).not.toContain('-1');
    expect(checkpoint.hint).not.toContain('-1');
    for (const option of checkpoint.options) {
      expect(option.label).not.toMatch(/-\d/);
    }
    // 差 12、移 6，正确答案仍可生成。
    expect(checkpoint.options.find((option) => option.correct)?.label).toBe('6 个');
  });
});
