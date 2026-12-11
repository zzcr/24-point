import { describe, expect, it } from 'vitest';
import {
  MIN_READING_MS,
  PUZZLE_SPEEDS,
  REDUCED_FADE_MS,
  REDUCED_STEP_PAUSE_MS,
  STEP_PAUSE_MS,
  motionDurationMs,
  nextPuzzleSpeed,
  puzzleSpeedOption,
  readingMs,
  silentStepMs,
  stepPauseMs,
} from '@/core/puzzles/puzzleRhythm';

describe('stepPauseMs 步间停顿', () => {
  it('普通模式停顿 1.2s', () => {
    expect(stepPauseMs(false)).toBe(1200);
    expect(STEP_PAUSE_MS).toBe(1200);
  });

  it('减弱动效停顿 0.6s', () => {
    expect(stepPauseMs(true)).toBe(600);
    expect(REDUCED_STEP_PAUSE_MS).toBe(600);
  });
});

describe('readingMs 阅读时长', () => {
  it('60 字讲解词给足 15s（240 字/分钟）', () => {
    expect(readingMs('字'.repeat(60))).toBe(15_000);
  });

  it('120 字讲解词给足 30s', () => {
    expect(readingMs('字'.repeat(120))).toBe(30_000);
  });

  it('空白不计入字数（空格、换行、制表、全角空格）', () => {
    const say = `${'字'.repeat(20)} \n\t　${'字'.repeat(20)}`;
    expect(readingMs(say)).toBe(40 * 250);
  });

  it('按 Unicode 码点计数，代理对字符只算 1 个', () => {
    // 20 个 emoji = 20 个码点（UTF-16 长度是 40），不应按 40 字算。
    expect(readingMs('🍎'.repeat(20))).toBe(20 * 250);
    expect(readingMs(`${'🍎'.repeat(10)}${'字'.repeat(10)}`)).toBe(20 * 250);
  });

  it('短句和空句最低停留 3s', () => {
    expect(readingMs('')).toBe(MIN_READING_MS);
    expect(readingMs('   \n ')).toBe(MIN_READING_MS);
    expect(readingMs('看这里')).toBe(MIN_READING_MS);
    expect(readingMs('字'.repeat(12))).toBe(MIN_READING_MS);
    expect(readingMs('字'.repeat(13))).toBe(13 * 250);
  });
});

describe('silentStepMs 语音关闭时的步停留', () => {
  it('阅读时长大于画面时长时取阅读时长', () => {
    // 60–120 字步骤、motionMs 500–1300ms：必须按阅读时长停留，不能闪过。
    expect(silentStepMs('字'.repeat(60), 1300)).toBe(15_000);
    expect(silentStepMs('字'.repeat(120), 500)).toBe(30_000);
  });

  it('画面时长大于阅读时长时取画面时长', () => {
    expect(silentStepMs('看这里', 5000)).toBe(5000);
    expect(silentStepMs('字'.repeat(20), 9000)).toBe(9000);
  });

  it('两者相等时取该值', () => {
    expect(silentStepMs('字'.repeat(20), 5000)).toBe(5000);
  });
});

describe('三档讲解速度', () => {
  it('正常 / 稍慢 / 慢放的动画倍率与语音倍率', () => {
    expect(PUZZLE_SPEEDS.map((option) => option.label)).toEqual(['正常', '稍慢', '慢放']);
    expect(puzzleSpeedOption('normal')).toMatchObject({ motionScale: 1, rateScale: 1 });
    // 稍慢保留原慢速档参数：动画 1.3 倍时长、语音 0.85 倍率。
    expect(puzzleSpeedOption('slower')).toMatchObject({ motionScale: 1.3, rateScale: 0.85 });
    // 慢放 0.5x：动画 2 倍时长、语音 0.7 倍率。
    expect(puzzleSpeedOption('slowest')).toMatchObject({ motionScale: 2, rateScale: 0.7 });
  });

  it('循环切换：正常 → 稍慢 → 慢放 → 正常', () => {
    expect(nextPuzzleSpeed('normal')).toBe('slower');
    expect(nextPuzzleSpeed('slower')).toBe('slowest');
    expect(nextPuzzleSpeed('slowest')).toBe('normal');
  });

  it('语音倍率在 narrator 既有钳制 0.6–1.4 内，风格语速范围不变', () => {
    for (const option of PUZZLE_SPEEDS) {
      expect(option.rateScale).toBeGreaterThanOrEqual(0.6);
      expect(option.rateScale).toBeLessThanOrEqual(1.4);
    }
  });
});

describe('motionDurationMs 画面时长', () => {
  it('按档位拉长动画时长，慢放为 2 倍', () => {
    expect(motionDurationMs(1000, 'normal', false)).toBe(1000);
    expect(motionDurationMs(1000, 'slower', false)).toBe(1300);
    expect(motionDurationMs(1000, 'slowest', false)).toBe(2000);
  });

  it('减弱动效固定 150ms 淡入，与档位和原时长无关，不再瞬跳', () => {
    expect(REDUCED_FADE_MS).toBe(150);
    expect(motionDurationMs(1000, 'normal', true)).toBe(150);
    expect(motionDurationMs(1000, 'slower', true)).toBe(150);
    expect(motionDurationMs(1000, 'slowest', true)).toBe(150);
    expect(motionDurationMs(20, 'normal', true)).toBe(150);
  });
});
