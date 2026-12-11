import { computed, onBeforeUnmount, ref, watch, type ComputedRef } from 'vue';
import { createTimer, type Timer } from 'animejs';
import type { DemoStep } from '@/core/puzzles/types';
import { silentStepMs, stepPauseMs } from '@/core/puzzles/puzzleRhythm';
import { narrator } from '@/infrastructure/audio/narrator';

export function usePuzzlePlayer(
  steps: ComputedRef<DemoStep[]>,
  reduced: ComputedRef<boolean>,
  narrationEnabled: ComputedRef<boolean>,
  onDone: () => void,
) {
  const stepIndex = ref(0);
  const playing = ref(false);
  const sweepIndex = ref(0);
  const slow = ref(false);
  // 单步重播：replayToken 每次重播递增，舞台/测试可据此识别一次新的重播；
  // priming 期间舞台先回到目标步的初态（上一步终态，首步为思考态），
  // 随后切到目标步并以 playing=true 演到终态，而不是直接跳终态。
  const replaying = ref(false);
  const replayToken = ref(0);
  const priming = ref(false);
  let runId = 0;
  let visualGen = 0;
  let motion: Timer | null = null;
  // 所有进行中的等待（画面停留、阅读停留、步间停顿、扫掠动画）的解除函数。
  // stopMotion 统一解除并清掉对应定时器，暂停/跳转/重播/切题后不残留、不会误进下一步。
  const pendingWaits = new Set<() => void>();

  const current = computed(() => steps.value[stepIndex.value] ?? null);
  // 舞台实际渲染的步：重播 priming 时是上一步（初态），其余时候与 current 一致。
  // 字幕/圆点始终用 current，点下圆点立刻显示目标步标题。
  const displayStep = computed(() =>
    priming.value ? (steps.value[stepIndex.value - 1] ?? null) : current.value,
  );

  function stopMotion(): void {
    visualGen += 1;
    motion?.cancel();
    motion = null;
    const waits = [...pendingWaits];
    pendingWaits.clear();
    for (const finish of waits) finish();
  }

  function stop(): void {
    runId += 1;
    playing.value = false;
    replaying.value = false;
    priming.value = false;
    stopMotion();
    narrator.cancel();
  }

  function paceOf(): number {
    return slow.value ? 1.3 : 1;
  }

  function durationOf(step: DemoStep): number {
    return reduced.value ? 20 : step.motionMs * paceOf();
  }

  function hold(ms: number): Promise<void> {
    return new Promise((resolve) => {
      let timer = 0;
      const finish = (): void => {
        pendingWaits.delete(finish);
        if (timer) window.clearTimeout(timer);
        resolve();
      };
      pendingWaits.add(finish);
      timer = window.setTimeout(finish, ms);
    });
  }

  function runVisual(step: DemoStep): Promise<void> {
    stopMotion();
    const generationAtStart = visualGen;
    const total =
      step.cue.type === 'shape' && step.cue.phase === 'sweep'
        ? step.cue.rects.length
        : step.cue.type === 'triangles' && step.cue.phase === 'sweep'
          ? step.cue.ids.length
          : step.cue.type === 'remainder' && step.cue.phase === 'groups'
            ? (step.cue.groupCount ?? 0)
            : 0;
    if (!total) {
      sweepIndex.value = 0;
      return hold(durationOf(step));
    }
    const last = total - 1;
    sweepIndex.value = 0;
    return new Promise((resolve) => {
      const timer = createTimer({
        duration: Math.max(32, durationOf(step)),
        onUpdate(self) {
          if (generationAtStart !== visualGen) return;
          sweepIndex.value = Math.min(last, Math.round(self.progress * last));
        },
        onComplete() {
          if (generationAtStart !== visualGen) return;
          sweepIndex.value = last;
          finish();
        },
      });
      motion = timer;
      const finish = (): void => {
        pendingWaits.delete(finish);
        if (motion === timer) motion = null;
        resolve();
      };
      pendingWaits.add(finish);
    });
  }

  async function play(): Promise<void> {
    if (!steps.value.length) return;
    stop();
    const my = runId;
    playing.value = true;
    narrator.setRateScale(slow.value ? 0.85 : 1);
    narrator.setEnabled(narrationEnabled.value);
    while (playing.value && my === runId) {
      const step = steps.value[stepIndex.value];
      if (!step) break;
      const narrationOn = narrationEnabled.value;
      const stepStartedAt = Date.now();
      const visual = runVisual(step);
      // 讲解语音开：语音与画面并行，两者都完成才算本步播完；
      // 讲解语音关：停留取画面时长与阅读时长的较大者，字幕能读完再走。
      const speech = narrationOn ? narrator.speak(step.say) : Promise.resolve();
      const reading = narrationOn ? null : hold(silentStepMs(step.say, durationOf(step)));
      await Promise.all(reading ? [speech, visual, reading] : [speech, visual]);
      if (my !== runId || !playing.value) return;
      // 播放中途关掉讲解语音：语音已被取消，补足本步剩余阅读时间再继续。
      if (narrationOn && !narrationEnabled.value) {
        const remaining = silentStepMs(step.say, durationOf(step)) - (Date.now() - stepStartedAt);
        if (remaining > 0) {
          await hold(remaining);
          if (my !== runId || !playing.value) return;
        }
      }
      if (stepIndex.value >= steps.value.length - 1) {
        playing.value = false;
        onDone();
        return;
      }
      // 步间消化停顿（减弱动效 0.6s，其余 1.2s）。暂停/停止/跳转/重播/切题
      // 都会经 stop() 解除这次等待并让 runId 失效，醒来后直接返回、不误进下一步。
      await hold(stepPauseMs(reduced.value));
      if (my !== runId || !playing.value) return;
      stepIndex.value += 1;
      sweepIndex.value = 0;
    }
  }

  // 等舞台把初态画出来（两帧），再切到目标步，CSS 过渡/补间才有起点。
  function nextFrames(): Promise<void> {
    return new Promise((resolve) => {
      if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
        resolve();
        return;
      }
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve()));
    });
  }

  /**
   * 单步重播：先回到该步初态，再把该步动画（与朗读）完整演一遍后停住，
   * 不自动连播下一步。连续补间舞台靠 playing=true 重新补间，离散舞台靠
   * 初态→目标步的 phase 变化触发 CSS 过渡，扫掠类靠 sweepIndex 从 0 重跑。
   * 朗读与普通播放同语义：只念这一句，stop() 先取消上一句，不会双重朗读。
   */
  async function replayStep(target: number): Promise<void> {
    const step = steps.value[target];
    if (!step) return;
    stop();
    const my = runId;
    replayToken.value += 1;
    stepIndex.value = target;
    sweepIndex.value = 0;
    priming.value = true;
    await nextFrames();
    if (my !== runId) return;
    priming.value = false;
    replaying.value = true;
    playing.value = true;
    narrator.setRateScale(slow.value ? 0.85 : 1);
    narrator.setEnabled(narrationEnabled.value);
    const narrationOn = narrationEnabled.value;
    const stepStartedAt = Date.now();
    const visual = runVisual(step);
    const speech = narrationOn ? narrator.speak(step.say) : Promise.resolve();
    const reading = narrationOn ? null : hold(silentStepMs(step.say, durationOf(step)));
    await Promise.all(reading ? [speech, visual, reading] : [speech, visual]);
    if (my !== runId) return;
    if (narrationOn && !narrationEnabled.value) {
      const remaining = silentStepMs(step.say, durationOf(step)) - (Date.now() - stepStartedAt);
      if (remaining > 0) {
        await hold(remaining);
        if (my !== runId) return;
      }
    }
    playing.value = false;
    replaying.value = false;
  }

  function go(index: number, options?: { replay?: boolean }): void {
    const max = Math.max(0, steps.value.length - 1);
    const target = Math.min(max, Math.max(0, index));
    if (options?.replay === false) {
      stop();
      stepIndex.value = target;
      sweepIndex.value = 0;
      return;
    }
    void replayStep(target);
  }

  function toggle(): void {
    if (playing.value) stop();
    else void play();
  }

  watch(steps, () => {
    stop();
    stepIndex.value = 0;
    sweepIndex.value = 0;
  });

  watch(
    narrationEnabled,
    (on) => {
      narrator.setEnabled(on);
    },
    { immediate: true },
  );

  watch(
    slow,
    (value) => {
      narrator.setRateScale(value ? 0.85 : 1);
    },
    { immediate: true },
  );

  onBeforeUnmount(stop);

  return {
    stepIndex,
    playing,
    replaying,
    replayToken,
    priming,
    sweepIndex,
    slow,
    current,
    displayStep,
    toggle,
    go,
    next: () => go(stepIndex.value + 1),
    prev: () => go(stepIndex.value - 1),
    replay: () => {
      go(0, { replay: false });
      void play();
    },
  };
}
