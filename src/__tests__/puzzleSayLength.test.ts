import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildDemo } from '../core/puzzles/demoScript';
import { silentStepMs, STEP_PAUSE_MS } from '../core/puzzles/puzzleRhythm';
import type { PuzzleProblem } from '../core/puzzles/types';
import { buildRandomVariant, buildVariant } from '../core/puzzles/variants';
import { PUZZLE_BANK } from '../data/puzzles/bank';
import { TRI_FIGURES } from '../data/puzzles/figures';

/**
 * 步内信息拆分护栏（思维动画馆第一批第 6 项）：
 * 一步只讲一件事，单步讲解词 say 不超过 60 字。
 * 字数口径与 puzzleRhythm.readingMs 一致：去空白后的 Unicode 码点数。
 * 覆盖 122 道原题 + 每题固定变式 1/2 + 随机变式（固定种子 1..20 与最大种子，
 * 每题 21 个样本；变式数字范围有界，种子样本足以暴露位数变长导致的超载）。
 *
 * 复现审计：PUZZLE_SAY_AUDIT_OUT=/path/audit.txt pnpm vitest run src/__tests__/puzzleSayLength.test.ts
 * 会把全量审计明细（超载步骤、每道原题步数与总时长估算）写到指定文件。
 */
export const MAX_SAY_CODEPOINTS = 60;

const figures = Object.values(TRI_FIGURES);
const RANDOM_SEEDS = [...Array.from({ length: 20 }, (_, index) => index + 1), 999999999];

export function sayLength(say: string): number {
  return [...say.replace(/\s/gu, '')].length;
}

interface AuditedProblem {
  source: '原题' | '固定变式' | '随机变式';
  problem: PuzzleProblem;
}

function collectProblems(): AuditedProblem[] {
  const collected: AuditedProblem[] = [];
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

/** 语音关闭时的总时长估算：每步取画面/阅读较大者 + 步间 1.2s 停顿。 */
function silentTotalMs(problem: PuzzleProblem): { steps: number; motionMs: number; silentMs: number } {
  const steps = buildDemo(problem, figures);
  const motionMs = steps.reduce((sum, step) => sum + step.motionMs, 0);
  const silentMs =
    steps.reduce((sum, step) => sum + silentStepMs(step.say, step.motionMs), 0) +
    Math.max(0, steps.length - 1) * STEP_PAUSE_MS;
  return { steps: steps.length, motionMs, silentMs };
}

describe('讲解步内信息拆分', () => {
  it('原题与变式每步 say 不超过 60 字，步骤 id 不重复', () => {
    const collected = collectProblems();
    const overloads: string[] = [];
    const duplicateIds: string[] = [];
    let stepCount = 0;
    let maxLength = 0;
    let rawOverloads = 0;
    const maxByStep = new Map<string, { length: number; example: string }>();

    for (const { source, problem } of collected) {
      const steps = buildDemo(problem, figures);
      stepCount += steps.length;
      const ids = steps.map((step) => step.id);
      if (new Set(ids).size !== ids.length) {
        duplicateIds.push(`${problem.kind} ${problem.id}（${source}）步骤 id 重复：${ids.join(',')}`);
      }
      for (const step of steps) {
        const length = sayLength(step.say);
        maxLength = Math.max(maxLength, length);
        if ([...step.say].length > MAX_SAY_CODEPOINTS) rawOverloads += 1;
        const key = `${problem.kind} ${step.id}`;
        if (length > (maxByStep.get(key)?.length ?? 0)) {
          maxByStep.set(key, { length, example: `${problem.id}：${step.say}` });
        }
        if (length > MAX_SAY_CODEPOINTS) {
          overloads.push(
            `${problem.kind} ${problem.id}（${source}）步骤 ${step.id}「${step.title}」${length} 字：${step.say}`,
          );
        }
      }
    }

    const auditOut = process.env.PUZZLE_SAY_AUDIT_OUT;
    if (auditOut) {
      const byKind = new Map<string, number>();
      for (const line of overloads) {
        const kind = line.split(' ')[0] ?? 'unknown';
        byKind.set(kind, (byKind.get(kind) ?? 0) + 1);
      }
      const originalStats = PUZZLE_BANK.map((problem) => {
        const stats = silentTotalMs(problem);
        return `${problem.kind} ${problem.id} 步数=${stats.steps} motionMs=${stats.motionMs} 语音关总时长ms=${stats.silentMs}`;
      });
      const totals = PUZZLE_BANK.reduce(
        (acc, problem) => {
          const stats = silentTotalMs(problem);
          return {
            steps: acc.steps + stats.steps,
            motionMs: acc.motionMs + stats.motionMs,
            silentMs: acc.silentMs + stats.silentMs,
          };
        },
        { steps: 0, motionMs: 0, silentMs: 0 },
      );
      const report = [
        `审计范围：原题 ${PUZZLE_BANK.length} 道 + 固定变式 ${PUZZLE_BANK.length * 2} 道 + 随机变式 ${PUZZLE_BANK.length * RANDOM_SEEDS.length} 道（种子 1..20 与 999999999）= ${collected.length} 道`,
        `讲解步总数：${stepCount}；单步 say 最大字数：${maxLength}；上限：${MAX_SAY_CODEPOINTS} 字（去空白码点数）`,
        `超载步骤数：${overloads.length}`,
        `超载涉及题型：${[...byKind.entries()].map(([kind, count]) => `${kind}×${count}`).join('、') || '无'}`,
        `对照口径：含空格码点数 > ${MAX_SAY_CODEPOINTS} 的步骤数：${rawOverloads}（护栏采用去空白口径，与阅读时长一致）`,
        '',
        '== 各题型步骤最大字数（去空白） ==',
        ...[...maxByStep.entries()]
          .sort((a, b) => b[1].length - a[1].length)
          .map(([key, value]) => `${key} 最大 ${value.length} 字（${value.example}）`),
        `原题合计：步数=${totals.steps} motionMs=${totals.motionMs} 语音关总时长ms=${totals.silentMs}`,
        '',
        '== 超载步骤明细 ==',
        ...(overloads.length ? overloads : ['（无）']),
        '',
        '== 每道原题步数与时长 ==',
        ...originalStats,
        '',
      ].join('\n');
      mkdirSync(dirname(auditOut), { recursive: true });
      writeFileSync(auditOut, report, 'utf8');
    }

    expect(duplicateIds, duplicateIds.join('\n')).toEqual([]);
    expect(overloads, `共 ${overloads.length} 步 say 超过 ${MAX_SAY_CODEPOINTS} 字：\n${overloads.join('\n')}`).toEqual(
      [],
    );
  }, 20_000);
});
