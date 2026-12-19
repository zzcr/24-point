import { describe, expect, it } from 'vitest';
import {
  countdownLevel,
  COUNTDOWN_TICK_FAST_SEC,
  COUNTDOWN_TICK_START_SEC,
  shouldPlayCountdownTick,
} from '../core/game/countdown';

describe('倒计时分级提醒（第三批第 15 项）', () => {
  it('60 秒变黄、15 秒变红，60 秒以上正常', () => {
    expect(countdownLevel(180_000, true)).toBe('normal');
    expect(countdownLevel(61_000, true)).toBe('normal');
    expect(countdownLevel(60_000, true)).toBe('warning');
    expect(countdownLevel(30_001, true)).toBe('warning');
    expect(countdownLevel(15_001, true)).toBe('warning');
    expect(countdownLevel(15_000, true)).toBe('urgent');
    expect(countdownLevel(0, true)).toBe('urgent');
  });

  it('不限时对局永远正常档', () => {
    expect(countdownLevel(5_000, false)).toBe('normal');
    expect(countdownLevel(0, false)).toBe('normal');
  });

  it('tick 从 30 秒开始，每 2 秒一声', () => {
    expect(shouldPlayCountdownTick(31, 30)).toBe(true);
    expect(shouldPlayCountdownTick(30, 29)).toBe(false);
    expect(shouldPlayCountdownTick(29, 28)).toBe(true);
    expect(shouldPlayCountdownTick(13, 12)).toBe(true);
    expect(shouldPlayCountdownTick(12, 11)).toBe(false);
    expect(shouldPlayCountdownTick(32, 31)).toBe(false);
    expect(shouldPlayCountdownTick(61, 60)).toBe(false);
  });

  it('10 秒起每秒一声，0 秒不响，同一秒不重复响', () => {
    for (let sec = COUNTDOWN_TICK_FAST_SEC; sec >= 1; sec -= 1) {
      expect(shouldPlayCountdownTick(sec + 1, sec)).toBe(true);
    }
    expect(shouldPlayCountdownTick(1, 0)).toBe(false);
    expect(shouldPlayCountdownTick(10, 10)).toBe(false);
    expect(shouldPlayCountdownTick(9, 10)).toBe(false);
  });

  it('阈值常量与报告一致', () => {
    expect(COUNTDOWN_TICK_START_SEC).toBe(30);
    expect(COUNTDOWN_TICK_FAST_SEC).toBe(10);
  });
});
