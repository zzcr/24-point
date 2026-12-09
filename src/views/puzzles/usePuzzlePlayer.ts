import { computed, onBeforeUnmount, ref, watch, type ComputedRef } from 'vue';
import { createTimer, type Timer } from 'animejs';
import type { DemoStep } from '@/core/puzzles/types';
import { narrator } from '@/infrastructure/audio/narrator';

export function usePuzzlePlayer(
  steps: ComputedRef<DemoStep[]>,
  reduced: ComputedRef<boolean>,
  voiceAllowed: ComputedRef<boolean>,
  onDone: () => void,
) {
  const stepIndex = ref(0);
  const playing = ref(false);
  const sweepIndex = ref(0);
  const voiceOn = ref(true);
  const slow = ref(false);
  let runId = 0;
  let visualGen = 0;
  let motion: Timer | null = null;
  let release: (() => void) | null = null;
  let waitTimer = 0;

  const current = computed(() => steps.value[stepIndex.value] ?? null);

  function stopMotion(): void {
    visualGen += 1;
    motion?.cancel();
    motion = null;
    if (waitTimer) window.clearTimeout(waitTimer);
    waitTimer = 0;
    release?.();
    release = null;
  }

  function stop(): void {
    runId += 1;
    playing.value = false;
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
      let settled = false;
      const finish = (): void => {
        if (settled) return;
        settled = true;
        resolve();
      };
      release = finish;
      waitTimer = window.setTimeout(finish, ms);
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
      let settled = false;
      const finish = (): void => {
        if (settled) return;
        settled = true;
        release = null;
        resolve();
      };
      release = finish;
      motion = createTimer({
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
    });
  }

  async function play(): Promise<void> {
    if (!steps.value.length) return;
    stop();
    const my = runId;
    playing.value = true;
    narrator.setRateScale(slow.value ? 0.85 : 1);
    narrator.setEnabled(voiceAllowed.value && voiceOn.value);
    while (playing.value && my === runId) {
      const step = steps.value[stepIndex.value];
      if (!step) break;
      const speech = narrator.speak(step.say);
      const visual = runVisual(step);
      await Promise.all([speech, visual]);
      if (my !== runId || !playing.value) return;
      if (stepIndex.value >= steps.value.length - 1) {
        playing.value = false;
        onDone();
        return;
      }
      stepIndex.value += 1;
      sweepIndex.value = 0;
    }
  }

  function go(index: number): void {
    stop();
    const max = Math.max(0, steps.value.length - 1);
    stepIndex.value = Math.min(max, Math.max(0, index));
    sweepIndex.value = 0;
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
    [voiceAllowed, voiceOn],
    () => {
      const on = voiceAllowed.value && voiceOn.value;
      narrator.setEnabled(on);
      if (!on) narrator.cancel();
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
    sweepIndex,
    voiceOn,
    slow,
    current,
    toggle,
    go,
    next: () => go(stepIndex.value + 1),
    prev: () => go(stepIndex.value - 1),
    replay: () => {
      go(0);
      void play();
    },
  };
}
