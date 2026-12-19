import { computed, ref } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DemoStep } from '@/core/puzzles/types';

const speak = vi.fn(async (_text: string) => {});
const cancel = vi.fn(() => {});
const setRateScale = vi.fn((_scale: number) => {});

vi.mock('@/infrastructure/audio/narrator', () => ({
  narrator: {
    speak: (text: string) => speak(text),
    cancel: () => cancel(),
    setEnabled: vi.fn(),
    prime: vi.fn(),
    setRateScale: (scale: number) => setRateScale(scale),
  },
}));

import { usePuzzlePlayer } from '@/views/puzzles/usePuzzlePlayer';

// node 环境没有 window/rAF：播放器用 window.setTimeout 与 rAF 等初态落帧。
const g = globalThis as unknown as Record<string, unknown>;
g.window = globalThis;
g.requestAnimationFrame = (cb: () => void) => setTimeout(cb, 0);

function makeSteps(motionMs = 300, count = 4): DemoStep[] {
  const phases = ['intro', 'headstart', 'move', 'answer'] as const;
  return phases.slice(0, count).map((phase, index) => ({
    id: `s-${phase}`,
    title: `第${index + 1}步`,
    say: `讲解 ${index + 1}`,
    motionMs,
    cue: { type: 'journey', phase },
  }));
}

function makePlayer(options?: { motionMs?: number; count?: number; reduced?: boolean }) {
  const stepsRef = ref<DemoStep[]>(makeSteps(options?.motionMs, options?.count));
  const steps = computed(() => stepsRef.value);
  const onDone = vi.fn();
  const player = usePuzzlePlayer(
    steps,
    computed(() => options?.reduced ?? false),
    computed(() => true),
    onDone,
  );
  return { player, onDone };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

beforeEach(() => {
  speak.mockClear();
  cancel.mockClear();
  setRateScale.mockClear();
});

describe('三档速度切换', () => {
  it('循环 正常 → 稍慢 → 慢放 → 正常，pace 与语音倍率同步', () => {
    const { player } = makePlayer();
    expect(player.speed.value).toBe('normal');
    expect(player.pace.value).toBe(1);

    player.cycleSpeed();
    expect(player.speed.value).toBe('slower');
    expect(player.pace.value).toBe(1.3);
    expect(setRateScale).toHaveBeenLastCalledWith(0.85);

    player.cycleSpeed();
    expect(player.speed.value).toBe('slowest');
    expect(player.pace.value).toBe(2);
    expect(setRateScale).toHaveBeenLastCalledWith(0.7);

    player.cycleSpeed();
    expect(player.speed.value).toBe('normal');
    expect(player.pace.value).toBe(1);
    expect(setRateScale).toHaveBeenLastCalledWith(1);
  });

  it('暂停时切换只换档不朗读，下一次播放按新档时长演', async () => {
    const { player, onDone } = makePlayer({ motionMs: 200, count: 1 });
    player.setSpeed('slowest');
    await sleep(30);
    expect(speak).not.toHaveBeenCalled();

    const startedAt = Date.now();
    player.toggle();
    await vi.waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    // 慢放档画面时长 200×2=400ms，不能按正常档 200ms 就播完。
    expect(Date.now() - startedAt).toBeGreaterThanOrEqual(350);
    expect(speak).toHaveBeenCalledTimes(1);
  });

  it('播放中切换：当前步按新档重演并继续连播，不提前进下一步', async () => {
    const { player } = makePlayer({ motionMs: 400 });
    player.toggle();
    await vi.waitFor(() => expect(player.playing.value).toBe(true));
    expect(speak).toHaveBeenCalledTimes(1);

    await sleep(60);
    player.setSpeed('slowest');
    // 当前步从头重演：同一句再念一遍，仍停在第 1 步。
    await vi.waitFor(() => expect(speak).toHaveBeenCalledTimes(2));
    expect(speak).toHaveBeenLastCalledWith('讲解 1');
    expect(player.stepIndex.value).toBe(0);
    expect(setRateScale).toHaveBeenLastCalledWith(0.7);

    // 重演时长 400×2=800ms：600ms 时还没进下一步（旧档此时早已进第 2 步）。
    await sleep(600);
    expect(player.stepIndex.value).toBe(0);

    // 重演完 + 步间停顿后继续连播到第 2 步。
    await vi.waitFor(() => expect(player.stepIndex.value).toBe(1), { timeout: 3000 });
    player.toggle();
  });

  it('单步重播中切换：该步按新档重演，播完仍停在该步不连播', async () => {
    const { player, onDone } = makePlayer({ motionMs: 300 });
    player.go(1);
    await vi.waitFor(() => expect(player.replaying.value).toBe(true));
    expect(speak).toHaveBeenCalledTimes(1);

    player.setSpeed('slower');
    await vi.waitFor(() => expect(speak).toHaveBeenCalledTimes(2));
    expect(speak).toHaveBeenLastCalledWith('讲解 2');
    expect(setRateScale).toHaveBeenLastCalledWith(0.85);

    await vi.waitFor(() => expect(player.replaying.value).toBe(false));
    expect(player.playing.value).toBe(false);
    expect(player.stepIndex.value).toBe(1);
    expect(onDone).not.toHaveBeenCalled();
  });

  it('切到同档不重演', async () => {
    const { player } = makePlayer({ motionMs: 400 });
    player.toggle();
    await vi.waitFor(() => expect(player.playing.value).toBe(true));
    player.setSpeed('normal');
    await sleep(60);
    expect(speak).toHaveBeenCalledTimes(1);
    player.toggle();
  });
});

describe('减弱动效淡入时长', () => {
  it('画面时长固定 150ms：不瞬跳（旧 20ms），也不按原时长/慢放档拉长', async () => {
    const { player, onDone } = makePlayer({ motionMs: 2000, count: 1, reduced: true });
    player.setSpeed('slowest');
    const startedAt = Date.now();
    player.toggle();
    await vi.waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    const elapsed = Date.now() - startedAt;
    expect(elapsed).toBeGreaterThanOrEqual(120);
    expect(elapsed).toBeLessThan(1000);
  });
});
