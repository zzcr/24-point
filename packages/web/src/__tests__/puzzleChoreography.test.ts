import { describe, expect, it } from 'vitest';
import { accentMotionMs, accentPauseMs, cameraScale, completionStars, rollValue, scrubStepIndex, swipeDirection, staggerDelayMs, stepAccent } from '../core/puzzles/choreography';
import type { DemoStep } from '../core/puzzles/types';
const step = (id: string, title: string, accent?: 'key'|'normal'): DemoStep =>
  ({ id, title, say: 'x', motionMs: 1000, accent, cue: { type: 'queue', phase: 'intro' } } as DemoStep);
describe('choreography 编排连续性', () => {
  it('关键步推导与显式 accent', () => {
    expect(stepAccent(step('answer', '得出答案'))).toBe('key');
    expect(stepAccent(step('intro', '先看图'))).toBe('normal');
    expect(stepAccent(step('intro', '先看图'), true)).toBe('key');
    expect(stepAccent(step('answer', '答案', 'normal'))).toBe('normal');
  });
  it('重音时长与停顿', () => {
    expect(accentMotionMs(step('answer', '答案'))).toBe(1300);
    expect(accentMotionMs(step('intro', '先看'))).toBe(1000);
    expect(accentPauseMs(step('answer', '答案'), false)).toBe(1800);
    expect(accentPauseMs(step('intro', '先看'), false)).toBe(800);
    expect(accentPauseMs(step('answer', '答案'), true)).toBe(600);
  });
  it('镜头推近分档', () => {
    expect(cameraScale(step('answer', '答案'), { reduced: false, desktop: false })).toBe(1.2);
    expect(cameraScale(step('answer', '答案'), { reduced: false, desktop: true })).toBe(1.1);
    expect(cameraScale(step('answer', '答案'), { reduced: true, desktop: false })).toBe(1);
    expect(cameraScale(step('intro', '先看'), { reduced: false, desktop: false })).toBe(1);
    expect(cameraScale(null, { reduced: false, desktop: false })).toBe(1);
  });
  it('scrub 落步与滑动判定', () => {
    expect(scrubStepIndex(0, 6)).toBe(0);
    expect(scrubStepIndex(0.5, 6)).toBe(3);
    expect(scrubStepIndex(1, 6)).toBe(5);
    expect(scrubStepIndex(-1, 6)).toBe(0);
    expect(swipeDirection(-60, 10)).toBe(1);
    expect(swipeDirection(60, 10)).toBe(-1);
    expect(swipeDirection(-30, 0)).toBe(0);
    expect(swipeDirection(-60, 80)).toBe(0);
  });
  it('完成星级分层', () => {
    expect(completionStars({ mastered: true, seen: true })).toBe(3);
    expect(completionStars({ mastered: false, seen: true })).toBe(2);
    expect(completionStars({ mastered: false, seen: false })).toBe(1);
  });
  it('stagger 与数字滚动', () => {
    expect(staggerDelayMs(2)).toBe(150);
    expect(staggerDelayMs(99)).toBe(600);
    expect(rollValue(0, 10, 0)).toBe(0);
    expect(rollValue(0, 10, 1)).toBe(10);
    expect(rollValue(0, 10, 0.5)).toBeGreaterThan(5);
  });
});
