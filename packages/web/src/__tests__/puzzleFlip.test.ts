import { describe, expect, it, vi } from 'vitest';
import {
  FLIP_BASE_MS,
  FLIP_STAGGER_MS,
  animateDisplacement,
  animateFlipElement,
  fadeKeyframes,
  flipArcPx,
  flipDelta,
  flipKeyframes,
  captureFlipRects,
  flipTiming,
  pathKeyframes,
  playFlip,
  type FlipRect,
} from '@/views/puzzles/useFlip';
import { REDUCED_FADE_MS } from '@/core/puzzles/puzzleRhythm';

/** 第二批第 11 项真实位移：useFlip 纯逻辑（位移计算 / 弧线 / stagger / 减弱动效分支）。 */

const rect = (left: number, top: number): FlipRect => ({ left, top, width: 34, height: 34 });

describe('flipDelta 位移计算', () => {
  it('invert 位移 = 起点 - 终点（把终点元素挪回起点）', () => {
    // 苹果从上排 (200, 40) 飞到下排 (120, 110)：先 translate(80, -70) 回到上排。
    expect(flipDelta(rect(200, 40), rect(120, 110))).toEqual({ dx: 80, dy: -70 });
  });

  it('原地不动位移为 0', () => {
    expect(flipDelta(rect(10, 10), rect(10, 10))).toEqual({ dx: 0, dy: 0 });
  });
});

describe('flipKeyframes 弧线轨迹', () => {
  it('起点是 invert 位移、终点归零、中点抬升成弧', () => {
    const frames = flipKeyframes(80, -70);
    expect(frames).toHaveLength(3);
    expect(frames[0]).toMatchObject({ transform: 'translate(80px, -70px) scale(1)', offset: 0 });
    expect(frames[2]).toMatchObject({ transform: 'translate(0px, 0px) scale(1)', offset: 1 });
    // 中点 x 取一半，y 在直线中点之上（弧线抬升），并略放大。
    const mid = String(frames[1]?.transform);
    const match = /translate\(([-\d.]+)px, ([-\d.]+)px\) scale\(([\d.]+)\)/.exec(mid);
    expect(match).not.toBeNull();
    expect(Number(match?.[1])).toBe(40);
    expect(Number(match?.[2])).toBeLessThan(-35);
    expect(Number(match?.[3])).toBeGreaterThan(1);
  });

  it('弧线高度随距离增长但封顶，零距离无弧', () => {
    expect(flipArcPx(0, 0)).toBe(0);
    expect(flipArcPx(30, 40)).toBeGreaterThanOrEqual(18);
    expect(flipArcPx(1000, 1000)).toBe(56);
    expect(flipArcPx(200, 0)).toBeGreaterThan(flipArcPx(50, 0));
  });

  it('关键帧只动 transform，不碰 opacity（不破坏注意力信号）', () => {
    for (const frame of flipKeyframes(10, 20)) {
      expect(frame).not.toHaveProperty('opacity');
    }
    for (const frame of pathKeyframes([
      { x: 0, y: 0 },
      { x: 36, y: -16 },
      { x: 8, y: 0 },
    ])) {
      expect(frame).not.toHaveProperty('opacity');
    }
  });
});

describe('flipTiming 时序与 pace', () => {
  it('正常档基础时长，stagger 按序号递增', () => {
    expect(flipTiming()).toEqual({ duration: FLIP_BASE_MS, delay: 0, mode: 'fly' });
    expect(flipTiming({ index: 2 })).toEqual({
      duration: FLIP_BASE_MS,
      delay: 2 * FLIP_STAGGER_MS,
      mode: 'fly',
    });
  });

  it('慢放档 pace=2 时长与间隔同步变慢一倍', () => {
    const slow = flipTiming({ pace: 2, index: 1 });
    expect(slow.duration).toBe(FLIP_BASE_MS * 2);
    expect(slow.delay).toBe(FLIP_STAGGER_MS * 2);
    expect(flipTiming({ pace: 1.3 }).duration).toBe(Math.round(FLIP_BASE_MS * 1.3));
  });

  it('减弱动效固定 150ms 淡入、无 stagger 延迟、与 pace 无关', () => {
    expect(flipTiming({ reduced: true, pace: 2, index: 3 })).toEqual({
      duration: REDUCED_FADE_MS,
      delay: 0,
      mode: 'fade',
    });
    expect(REDUCED_FADE_MS).toBe(150);
  });

  it('淡入关键帧只有 opacity，绝不带 transform', () => {
    for (const frame of fadeKeyframes()) {
      expect(frame).toHaveProperty('opacity');
      expect(frame).not.toHaveProperty('transform');
    }
  });
});

/** 最小假元素：记录 animate 调用，模拟 getBoundingClientRect / dataset / classList。 */
function fakeEl(at: FlipRect, flipId?: string) {
  const listeners = new Map<string, Array<() => void>>();
  const el = {
    dataset: flipId ? { flipId } : ({} as Record<string, string>),
    classList: { add: vi.fn(), remove: vi.fn() },
    getBoundingClientRect: () => ({ ...at, right: at.left + at.width, bottom: at.top + at.height }),
    animate: vi.fn((keyframes: Keyframe[], options: KeyframeAnimationOptions) => ({
      keyframes,
      options,
      addEventListener: (type: string, fn: () => void) => {
        listeners.set(type, [...(listeners.get(type) ?? []), fn]);
      },
    })),
    fire: (type: string) => {
      for (const fn of listeners.get(type) ?? []) fn();
    },
  };
  return el;
}

describe('animateFlipElement / animateDisplacement 分支', () => {
  it('飞行时标记 data-flip-state=flying，结束后清除', () => {
    const el = fakeEl(rect(120, 110));
    const animation = animateFlipElement(el as unknown as HTMLElement, rect(200, 40), { pace: 2, index: 1 });
    expect(animation).not.toBeNull();
    expect(el.dataset).toMatchObject({ flipState: 'flying' });
    const call = el.animate.mock.calls[0];
    expect(call?.[1]).toMatchObject({ duration: FLIP_BASE_MS * 2, delay: FLIP_STAGGER_MS * 2, fill: 'backwards' });
    el.fire('finish');
    expect(el.dataset).not.toHaveProperty('flipState');
  });

  it('减弱动效不飞：150ms 淡入、关键帧无 transform、标记 fading', () => {
    const el = fakeEl(rect(120, 110));
    animateFlipElement(el as unknown as HTMLElement, rect(200, 40), { reduced: true, pace: 2 });
    expect(el.dataset).toMatchObject({ flipState: 'fading' });
    const call = el.animate.mock.calls[0];
    expect(call?.[1]).toMatchObject({ duration: 150, delay: 0 });
    for (const frame of call?.[0] ?? []) expect(frame).not.toHaveProperty('transform');
  });

  it('位移太小不演（位置没变的元素不打扰，减弱动效也不淡入）', () => {
    const el = fakeEl(rect(100, 100));
    expect(animateFlipElement(el as unknown as HTMLElement, rect(101, 100))).toBeNull();
    expect(animateFlipElement(el as unknown as HTMLElement, rect(100, 100), { reduced: true })).toBeNull();
    expect(el.animate).not.toHaveBeenCalled();
  });

  it('路径位移减弱动效同样改淡入', () => {
    const el = fakeEl(rect(0, 0));
    animateDisplacement(
      el as unknown as HTMLElement,
      [
        { x: 0, y: 0 },
        { x: 36, y: -16 },
        { x: 8, y: 0 },
      ],
      { reduced: true },
    );
    const call = el.animate.mock.calls[0];
    expect(call?.[1]).toMatchObject({ duration: 150 });
    for (const frame of call?.[0] ?? []) expect(frame).not.toHaveProperty('transform');
  });
});

describe('playFlip 批量起飞', () => {
  it('按 DOM 顺序 stagger，只演 ids 内的且位置变了的元素', () => {
    const a = fakeEl(rect(0, 100), 'token-4');
    const b = fakeEl(rect(40, 100), 'token-5');
    const still = fakeEl(rect(80, 0), 'token-6');
    const excluded = fakeEl(rect(0, 100), 'token-0');
    const root = {
      querySelectorAll: () => [a, b, still, excluded],
    };
    const before = new Map<string, FlipRect>([
      ['token-4', rect(160, 0)],
      ['token-5', rect(200, 0)],
      ['token-6', rect(80, 0)],
      ['token-0', rect(0, 0)],
    ]);
    const count = playFlip(root as unknown as HTMLElement, before, {
      ids: new Set(['token-4', 'token-5', 'token-6']),
    });
    expect(count).toBe(2);
    expect(a.animate.mock.calls[0]?.[1]).toMatchObject({ delay: 0 });
    expect(b.animate.mock.calls[0]?.[1]).toMatchObject({ delay: FLIP_STAGGER_MS });
    expect(still.animate).not.toHaveBeenCalled();
    expect(excluded.animate).not.toHaveBeenCalled();
  });

  it('capture 先取消未演完的飞行再量布局位置（单步重播 priming 不吞掉位移）', () => {
    const cancelFlip = vi.fn();
    const cancelOther = vi.fn();
    const el = fakeEl(rect(160, 0), 'token-4') as ReturnType<typeof fakeEl> & {
      getAnimations: () => Array<{ id: string; cancel: () => void }>;
    };
    el.getAnimations = () => [
      { id: 'puzzle-flip', cancel: cancelFlip },
      { id: 'attention-badge-in', cancel: cancelOther },
    ];
    const root = { querySelectorAll: () => [el] };
    const rects = captureFlipRects(root as unknown as HTMLElement);
    expect(cancelFlip).toHaveBeenCalledTimes(1);
    expect(cancelOther).not.toHaveBeenCalled();
    expect(rects.get('token-4')).toEqual(rect(160, 0));
  });
});
