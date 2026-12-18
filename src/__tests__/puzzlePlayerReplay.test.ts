import { computed, ref } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DemoStep } from '@/core/puzzles/types';

const speak = vi.fn(async (_text: string) => {});
const cancel = vi.fn(() => {});

vi.mock('@/infrastructure/audio/narrator', () => ({
  narrator: {
    speak: (text: string) => speak(text),
    cancel: () => cancel(),
    setEnabled: vi.fn(),
    prime: vi.fn(),
    setRateScale: vi.fn(),
  },
}));

import { usePuzzlePlayer } from '@/views/puzzles/usePuzzlePlayer';

// node 环境没有 window/rAF：播放器用 window.setTimeout 与 rAF 等初态落帧。
const g = globalThis as unknown as Record<string, unknown>;
g.window = globalThis;
g.requestAnimationFrame = (cb: () => void) => setTimeout(cb, 0);

function makeSteps(prefix = 's'): DemoStep[] {
  const phases = ['intro', 'headstart', 'move', 'answer'] as const;
  return phases.map((phase, index) => ({
    id: `${prefix}-${phase}`,
    title: `第${index + 1}步`,
    say: `${prefix} 讲解 ${index + 1}`,
    motionMs: 300,
    cue: { type: 'journey', phase },
  }));
}

function makePlayer() {
  const stepsRef = ref<DemoStep[]>(makeSteps());
  const steps = computed(() => stepsRef.value);
  const onDone = vi.fn();
  const player = usePuzzlePlayer(steps, computed(() => false), computed(() => true), onDone);
  return { stepsRef, player, onDone };
}

beforeEach(() => {
  speak.mockClear();
  cancel.mockClear();
});

describe('单步重播', () => {
  it('点中间步骤：先回初态（上一步）再演到目标步，播完停住不连播', async () => {
    const { player, onDone } = makePlayer();
    player.go(2);
    // priming：圆点/字幕已是目标步，舞台还停在上一步终态（该步初态）
    expect(player.stepIndex.value).toBe(2);
    expect(player.current.value?.id).toBe('s-move');
    expect(player.priming.value).toBe(true);
    expect(player.displayStep.value?.id).toBe('s-headstart');
    expect(player.replayToken.value).toBe(1);

    await vi.waitFor(() => expect(player.playing.value).toBe(true));
    expect(player.replaying.value).toBe(true);
    expect(player.displayStep.value?.id).toBe('s-move');

    await vi.waitFor(() => expect(player.replaying.value).toBe(false));
    expect(player.playing.value).toBe(false);
    expect(player.stepIndex.value).toBe(2);
    expect(player.displayStep.value?.id).toBe('s-move');
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak).toHaveBeenCalledWith('s 讲解 3');
    expect(onDone).not.toHaveBeenCalled();
  });

  it('上一步同样重播；首步初态为思考态（null）', async () => {
    const { player } = makePlayer();
    player.go(2, { replay: false });
    player.prev();
    expect(player.stepIndex.value).toBe(1);
    expect(player.displayStep.value?.id).toBe('s-intro');
    await vi.waitFor(() => expect(player.playing.value).toBe(true));
    await vi.waitFor(() => expect(player.replaying.value).toBe(false));
    expect(player.stepIndex.value).toBe(1);

    player.go(0);
    expect(player.priming.value).toBe(true);
    expect(player.displayStep.value).toBeNull();
    await vi.waitFor(() => expect(player.playing.value).toBe(true));
    await vi.waitFor(() => expect(player.replaying.value).toBe(false));
    expect(player.displayStep.value?.id).toBe('s-intro');
  });

  it('快速连点不串步：只演最后一次目标步', async () => {
    const { player } = makePlayer();
    player.go(3);
    player.go(1);
    player.go(2);
    expect(player.replayToken.value).toBe(3);
    await vi.waitFor(() => expect(player.playing.value).toBe(true));
    await vi.waitFor(() => expect(player.replaying.value).toBe(false));
    expect(player.stepIndex.value).toBe(2);
    expect(player.displayStep.value?.id).toBe('s-move');
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak).toHaveBeenCalledWith('s 讲解 3');
  });

  it('重播中暂停停在目标步终态；切题取消重播并回首步', async () => {
    const { stepsRef, player } = makePlayer();
    player.go(2);
    await vi.waitFor(() => expect(player.playing.value).toBe(true));
    player.toggle();
    expect(player.playing.value).toBe(false);
    expect(player.replaying.value).toBe(false);
    expect(player.stepIndex.value).toBe(2);
    expect(player.displayStep.value?.id).toBe('s-move');

    player.go(3);
    await vi.waitFor(() => expect(player.playing.value).toBe(true));
    stepsRef.value = makeSteps('t');
    await vi.waitFor(() => expect(player.stepIndex.value).toBe(0));
    expect(player.playing.value).toBe(false);
    expect(player.replaying.value).toBe(false);
    expect(player.priming.value).toBe(false);
  });

  it('go(replay:false) 只跳转不重播、不朗读', async () => {
    const { player } = makePlayer();
    player.go(3, { replay: false });
    expect(player.stepIndex.value).toBe(3);
    expect(player.priming.value).toBe(false);
    expect(player.displayStep.value?.id).toBe('s-answer');
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(speak).not.toHaveBeenCalled();
    expect(player.playing.value).toBe(false);
  });
});
