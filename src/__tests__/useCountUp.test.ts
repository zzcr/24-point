import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { effectScope, nextTick, ref } from 'vue';
import { useCountUp } from '@/composables/useCountUp';
import { markHomeEntrancePlayed, shouldPlayHomeEntrance } from '@/core/home/homeEntrance';

interface QueuedFrame {
  id: number;
  cb: FrameRequestCallback;
}

let rafQueue: QueuedFrame[] = [];
let nextRafId = 1;

function flushFrame(timestamp: number): void {
  const queue = rafQueue;
  rafQueue = [];
  for (const { cb } of queue) cb(timestamp);
}

describe('useCountUp', () => {
  beforeEach(() => {
    rafQueue = [];
    nextRafId = 1;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback): number => {
      const id = nextRafId;
      nextRafId += 1;
      rafQueue.push({ id, cb });
      return id;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number): void => {
      rafQueue = rafQueue.filter((entry) => entry.id !== id);
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('从 0 滚动到目标值并精确停在目标值', () => {
    const scope = effectScope();
    let display!: ReturnType<typeof useCountUp>;
    scope.run(() => {
      display = useCountUp(() => 80);
    });
    expect(display.value).toBe(0);
    expect(rafQueue.length).toBe(1);

    // 中途：ease-out，已滚过 0 但还没到目标。
    flushFrame(performance.now() + 200);
    expect(display.value).toBeGreaterThan(0);
    expect(display.value).toBeLessThan(80);

    // 超过 400ms 后：精确落在目标值，不再调度新帧。
    flushFrame(performance.now() + 2000);
    expect(display.value).toBe(80);
    expect(rafQueue.length).toBe(0);
    scope.stop();
  });

  it('disabled 时直接显示目标值，不调度动画帧', () => {
    const scope = effectScope();
    let display!: ReturnType<typeof useCountUp>;
    scope.run(() => {
      display = useCountUp(() => 42, { disabled: true });
    });
    expect(display.value).toBe(42);
    expect(rafQueue.length).toBe(0);
    scope.stop();
  });

  it('目标为 0 时直接显示 0，不调度动画帧', () => {
    const scope = effectScope();
    let display!: ReturnType<typeof useCountUp>;
    scope.run(() => {
      display = useCountUp(() => 0);
    });
    expect(display.value).toBe(0);
    expect(rafQueue.length).toBe(0);
    scope.stop();
  });

  it('动画结束后目标值变化直接同步，不重复滚动', async () => {
    const scope = effectScope();
    const target = ref(10);
    let display!: ReturnType<typeof useCountUp>;
    scope.run(() => {
      display = useCountUp(() => target.value);
    });
    flushFrame(performance.now() + 2000);
    expect(display.value).toBe(10);

    target.value = 25;
    await nextTick();
    expect(display.value).toBe(25);
    expect(rafQueue.length).toBe(0);
    scope.stop();
  });

  it('作用域销毁时取消未完成的动画帧', () => {
    const scope = effectScope();
    scope.run(() => {
      useCountUp(() => 100);
    });
    expect(rafQueue.length).toBe(1);
    scope.stop();
    expect(rafQueue.length).toBe(0);
  });
});

describe('homeEntrance', () => {
  it('会话内只播一次：首次 true，标记后 false', () => {
    expect(shouldPlayHomeEntrance()).toBe(true);
    markHomeEntrancePlayed();
    expect(shouldPlayHomeEntrance()).toBe(false);
  });
});
