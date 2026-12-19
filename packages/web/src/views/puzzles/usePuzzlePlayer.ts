import { computed, onBeforeUnmount, ref, watch, type ComputedRef } from 'vue';
import { createTimer, type Timer } from 'animejs';
import type { DemoStep } from '@/core/puzzles/types';
import {
  motionDurationMs,
  nextPuzzleSpeed,
  puzzleSpeedOption,
  silentStepMs,
  type PuzzleSpeed,
} from '@/core/puzzles/puzzleRhythm';
import { narrator } from '@/infrastructure/audio/narrator';
import { accentMotionMs, accentPauseMs } from '@/core/puzzles/choreography';

/**
 * 讲中检查点门控：连续播放将要推进到 nextIndex 这一步时调用。
 * 返回 null 表示不拦截；返回 Promise 表示先停下等孩子作答，
 * resolve(true) 后才进入该步。暂停/跳转/重播/切题经 stop() 解除等待，
 * 此时门控 Promise 即使永不 resolve 也不会卡住播放器。
 * 手动下一步、点圆点、单步重播不走连续播放路径，永不触发门控。
 */
export type CheckpointGate = (nextIndex: number) => Promise<boolean> | null;

export function usePuzzlePlayer(
  steps: ComputedRef<DemoStep[]>,
  reduced: ComputedRef<boolean>,
  narrationEnabled: ComputedRef<boolean>,
  onDone: () => void,
  options?: { checkpointGate?: CheckpointGate },
) {
  const stepIndex = ref(0);
  const playing = ref(false);
  const sweepIndex = ref(0);
  // 讲解速度三档：正常 / 稍慢（1.3 倍时长、0.85 语音倍率）/ 慢放 0.5x（2 倍时长、0.7 语音倍率）。
  const speed = ref<PuzzleSpeed>('normal');
  const pace = computed(() => puzzleSpeedOption(speed.value).motionScale);
  // 单步重播：replayToken 每次重播递增，舞台/测试可据此识别一次新的重播；
  // priming 期间舞台先回到目标步的初态（上一步终态，首步为思考态），
  // 随后切到目标步并以 playing=true 演到终态，而不是直接跳终态。
  const replaying = ref(false);
  const replayToken = ref(0);
  const priming = ref(false);
  // 讲中检查点等待中：画面停在揭晓步的前一步，等孩子选一步。
  const waitingCheckpoint = ref(false);
  let runId = 0;
  // 当前播放阶段：'step' 正在演一步，'pause' 步间停顿，
  // 'checkpoint' 检查点等待作答，null 未播放。
  // 播放中切换速度档时据此决定是否重演当前步（见 setSpeed）。
  let playbackPhase: 'step' | 'pause' | 'checkpoint' | null = null;
  let visualGen = 0;
  let motion: Timer | null = null;
  // 所有进行中的等待（画面停留、阅读停留、步间停顿、扫掠动画）的解除函数。
  // stopMotion 统一解除并清掉对应定时器，暂停/跳转/重播/切题后不残留、不会误进下一步。
  const pendingWaits = new Set<() => void>();

  const current = computed(() => steps.value[stepIndex.value] ?? null);
  // 舞台实际渲染的步：重播 priming 时是上一步（初态），其余时候与 current 一致。
  // 字幕/圆点始终用 current，点下圆点立刻显示目标步标题。
  const displayStep = computed(() => (priming.value ? (steps.value[stepIndex.value - 1] ?? null) : current.value));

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
    playbackPhase = null;
    playing.value = false;
    replaying.value = false;
    priming.value = false;
    waitingCheckpoint.value = false;
    stopMotion();
    narrator.cancel();
  }

  /**
   * 等检查点作答：与 pendingWaits 竞速，stop()（暂停/跳转/重播/切题）
   * 会解除等待并返回 false，播放循环随即退出、不误进揭晓步。
   */
  function waitCheckpoint(gate: Promise<boolean>): Promise<boolean> {
    return new Promise((resolve) => {
      let settled = false;
      const finish = (proceed: boolean): void => {
        if (settled) return;
        settled = true;
        pendingWaits.delete(abort);
        resolve(proceed);
      };
      const abort = (): void => finish(false);
      pendingWaits.add(abort);
      void gate.then(
        (proceed) => finish(proceed),
        () => finish(false),
      );
    });
  }

  function durationOf(step: DemoStep): number {
    // 减弱动效固定 150ms 淡入（motionDurationMs 内处理），不再 20ms 瞬跳。
    const isLast = steps.value[steps.value.length - 1]?.id === step.id;
    return motionDurationMs(accentMotionMs(step, isLast), speed.value, reduced.value);
  }

  function applyRateScale(): void {
    narrator.setRateScale(puzzleSpeedOption(speed.value).rateScale);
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
        // 扫掠每项至少 180ms，逐个出现看得清（8 袋 900ms 时首袋只停留约 64ms）。
        duration: Math.max(32, durationOf(step), total * 180),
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
    // 点击手势内同步解锁语音（stop 之后，避免解锁 utterance 被取消），防刷新后首段无声。
    if (narrationEnabled.value) narrator.prime(true);
    const my = runId;
    playing.value = true;
    applyRateScale();
    narrator.setEnabled(narrationEnabled.value);
    while (playing.value && my === runId) {
      const step = steps.value[stepIndex.value];
      if (!step) break;
      const narrationOn = narrationEnabled.value;
      const stepStartedAt = Date.now();
      playbackPhase = 'step';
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
        playbackPhase = null;
        onDone();
        return;
      }
      // 步间消化停顿（减弱动效 0.6s，其余 1.2s）。暂停/停止/跳转/重播/切题
      // 都会经 stop() 解除这次等待并让 runId 失效，醒来后直接返回、不误进下一步。
      playbackPhase = 'pause';
      await hold(accentPauseMs(step, reduced.value));
      if (my !== runId || !playing.value) return;
      // 讲中检查点：进入关键揭晓步之前先停下提问，画面与字幕仍停在
      // 当前步，不泄露揭晓步的答案；答对或跳过后才推进。
      const gate = options?.checkpointGate?.(stepIndex.value + 1) ?? null;
      if (gate) {
        playbackPhase = 'checkpoint';
        waitingCheckpoint.value = true;
        const proceed = await waitCheckpoint(gate);
        waitingCheckpoint.value = false;
        if (!proceed || my !== runId || !playing.value) return;
      }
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
    if (narrationEnabled.value) narrator.prime(true);
    const my = runId;
    replayToken.value += 1;
    stepIndex.value = target;
    sweepIndex.value = 0;
    priming.value = true;
    await nextFrames();
    // 初态至少停留 400ms 再切目标步：快机器上两帧窗口太短，
    // CSS 过渡来不及注册起点，离散舞台会直接跳终态（平均数柱高采样实测）。
    await hold(400);
    if (my !== runId) return;
    priming.value = false;
    replaying.value = true;
    playing.value = true;
    applyRateScale();
    narrator.setEnabled(narrationEnabled.value);
    const narrationOn = narrationEnabled.value;
    const stepStartedAt = Date.now();
    playbackPhase = 'step';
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
    playbackPhase = null;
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

  /**
   * 切换速度档，三种状态行为一致：
   * - 暂停/未播放：只换档，下一次播放/单步重播按新档演；
   * - 播放中或单步重播中（正在演一步）：当前步按新档从头重演一遍
   *   （画面时长、舞台 pace、语音倍率同步换档，不会出现画面已切慢放、
   *   播放器却按旧时长提前进下一步的错位）；连续播放重演后继续连播，
   *   单步重播重演后仍停在该步；
   * - 步间停顿或检查点等待中：不打断停顿/作答，下一步直接按新档演。
   */
  function setSpeed(next: PuzzleSpeed): void {
    if (next === speed.value) return;
    speed.value = next;
    applyRateScale();
    if (!playing.value || playbackPhase !== 'step') return;
    if (replaying.value) void replayStep(stepIndex.value);
    else void play();
  }

  function cycleSpeed(): void {
    setSpeed(nextPuzzleSpeed(speed.value));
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
    speed,
    () => {
      applyRateScale();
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
    waitingCheckpoint,
    sweepIndex,
    speed,
    pace,
    setSpeed,
    cycleSpeed,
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
