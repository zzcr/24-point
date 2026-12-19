import { describe, expect, it } from 'vitest';
import { attentionForCue } from '../core/puzzles/attention';
import { buildCheckpoint } from '../core/puzzles/checkpoint';
import { buildDemo } from '../core/puzzles/demoScript';
import type { PuzzleProblem } from '../core/puzzles/types';
import { buildVariant } from '../core/puzzles/variants';
import { PUZZLE_BANK } from '../data/puzzles/bank';
import { TRI_FIGURES } from '../data/puzzles/figures';

/**
 * CPA 过渡护栏（思维动画馆第三批第 16 项）：
 * segment / average 每题（含固定变式）在 intro 前恰好有
 * 「具体（concrete）→ 变形（morph）」两步，say 守 60 字上限，
 * 注意力信号跟随新 phase；检查点仍在关键揭晓步（solve / level）前，
 * 不被过渡步打乱；其余题型不加过渡步。
 */

const figures = Object.values(TRI_FIGURES);

function sayLength(say: string): number {
  return [...say.replace(/\s/gu, '')].length;
}

function collect(kind: 'segment' | 'average'): PuzzleProblem[] {
  const collected: PuzzleProblem[] = [];
  for (const example of PUZZLE_BANK.filter((problem) => problem.kind === kind)) {
    collected.push(example);
    for (const index of [1, 2] as const) {
      const variant = buildVariant(example, index, figures);
      if (!variant) throw new Error(`固定变式生成失败：${example.id} v${index}`);
      collected.push(variant);
    }
  }
  return collected;
}

describe('CPA 过渡步（segment / average）', () => {
  it.each(['segment', 'average'] as const)('%s 每题 intro 前有具体→变形两步且文案合规', (kind) => {
    const problems = collect(kind);
    expect(problems.length).toBeGreaterThan(0);
    for (const problem of problems) {
      const steps = buildDemo(problem, figures);
      expect(
        steps.slice(0, 3).map((step) => step.id),
        problem.id,
      ).toEqual(['cpa-concrete', 'cpa-morph', 'intro']);
      expect(steps[0]?.cue, problem.id).toEqual({ type: kind, phase: 'concrete' });
      expect(steps[1]?.cue, problem.id).toEqual({ type: kind, phase: 'morph' });
      expect(
        steps.filter((step) => step.id.startsWith('cpa-')),
        problem.id,
      ).toHaveLength(2);
      for (const step of steps.slice(0, 2)) {
        expect(sayLength(step.say), `${problem.id}/${step.id}：${step.say}`).toBeLessThanOrEqual(60);
        expect(step.motionMs, `${problem.id}/${step.id}`).toBeGreaterThan(0);
      }
      // 注意力信号跟随新步：具体步聚焦方块堆，变形步聚焦变成的线段/条形。
      expect(attentionForCue(steps[0]!.cue).focus).toEqual(['cpa-pile']);
      expect(attentionForCue(steps[1]!.cue).focus).toEqual(['cpa-bar']);
      expect(attentionForCue(steps[0]!.cue).label.length).toBeGreaterThan(0);
      expect(attentionForCue(steps[1]!.cue).label.length).toBeGreaterThan(0);
    }
  });

  it('检查点仍在揭晓步前，过渡步不打乱触发步序', () => {
    for (const problem of [...collect('segment'), ...collect('average')]) {
      const steps = buildDemo(problem, figures);
      const checkpoint = buildCheckpoint(problem, figures);
      expect(checkpoint.beforeStepId, problem.id).toBe(problem.kind === 'segment' ? 'solve' : 'level');
      const triggerIndex = steps.findIndex((step) => step.id === checkpoint.beforeStepId);
      const introIndex = steps.findIndex((step) => step.id === 'intro');
      expect(triggerIndex, problem.id).toBeGreaterThan(introIndex);
      // 揭晓步的前一步是原有讲解步（align / total），不是过渡步。
      expect(steps[triggerIndex - 1]?.id, problem.id).toBe(problem.kind === 'segment' ? 'align' : 'total');
    }
  });

  it('过渡步不提前报未知量答案', () => {
    const byId = new Map(PUZZLE_BANK.map((problem) => [problem.id, problem]));
    // 和差：妹妹 8 支、哥哥 12 支，过渡步只说多出 4 支。
    const segment = buildDemo(byId.get('g3-sum-diff-1') as PuzzleProblem, figures);
    for (const step of segment.slice(0, 2)) {
      expect(step.say).not.toContain('8');
      expect(step.say).not.toContain('12');
    }
    // 平均数：平均 90 分，过渡步不报 90。
    const average = buildDemo(byId.get('g5-average-climb') as PuzzleProblem, figures);
    for (const step of average.slice(0, 2)) {
      expect(step.say).not.toContain('90');
    }
  });

  it('其余题型不加 CPA 过渡步', () => {
    for (const problem of PUZZLE_BANK.filter((item) => item.kind !== 'segment' && item.kind !== 'average')) {
      const steps = buildDemo(problem, figures);
      expect(
        steps.some((step) => step.id.startsWith('cpa-')),
        problem.id,
      ).toBe(false);
    }
  });
});
