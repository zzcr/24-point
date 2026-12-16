import type { DemoStep } from './types';

/** 编排连续性（第二轮 PR A）：节奏重音、入场 stagger、数字滚动纯函数。 */
export type StepAccent = 'key' | 'normal';
const KEY_ID = /(answer|insight|reveal|result|final|conclusion)/i;
const KEY_TITLE = /(答案|揭晓|最后|口诀|小提醒|一共|总数)/;
export function stepAccent(step: DemoStep, isLast = false): StepAccent {
  if (step.accent) return step.accent;
  return isLast || KEY_ID.test(step.id) || KEY_TITLE.test(step.title) ? 'key' : 'normal';
}
export function accentMotionMs(step: DemoStep, isLast = false): number {
  return stepAccent(step, isLast) === 'key' ? Math.round(step.motionMs * 1.3) : step.motionMs;
}
export function accentPauseMs(step: DemoStep, reduced: boolean, isLast = false): number {
  if (reduced) return 600;
  return stepAccent(step, isLast) === 'key' ? 1800 : 800;
}
export function staggerDelayMs(index: number): number {
  return Math.min(index, 8) * 75;
}
export function rollValue(from: number, to: number, progress: number): number {
  const p = Math.min(1, Math.max(0, progress));
  const eased = 1 - Math.pow(1 - p, 3);
  return from + (to - from) * eased;
}
export function formatRolled(value: number, decimals = 0): string {
  return value.toFixed(decimals);
}

/** 镜头聚焦（PR B）：关键步推近，桌面减半，减弱动效不推镜。 */
export function cameraScale(step: DemoStep | null, opts: { reduced: boolean; desktop: boolean; isLast?: boolean }): number {
  if (!step || opts.reduced) return 1;
  if (stepAccent(step, opts.isLast) !== 'key') return 1;
  return opts.desktop ? 1.1 : 1.2;
}
