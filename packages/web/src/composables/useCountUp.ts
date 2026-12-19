import { onScopeDispose, ref, watch, type Ref } from 'vue';

export interface CountUpOptions {
  /** 动画时长，默认 400ms（一次滚动结束，不与入场 stagger 叠加拖长）。 */
  duration?: number;
  /** 为 true 时不做滚动，直接显示目标值（减弱动效 / 入场已播过）。 */
  disabled?: boolean;
}

/**
 * 统计数字 count-up：从 0 用 ease-out 滚动到目标值一次。
 * 在 setup 中调用即启动（首帧回调在挂载后才触发，动画从 0 开始）；
 * 动画结束后续目标值变化直接同步，不重复滚动。
 * 只动显示的数字本身，不碰业务数据。
 */
export function useCountUp(getTarget: () => number, options: CountUpOptions = {}): Ref<number> {
  const { duration = 400, disabled = false } = options;
  const display = ref(0);
  let rafId = 0;
  let animating = false;

  function stop(): void {
    if (rafId !== 0) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    animating = false;
  }

  function run(): void {
    if (disabled || getTarget() <= 0) {
      display.value = getTarget();
      return;
    }
    animating = true;
    const start = performance.now();
    const step = (now: number): void => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      // 每帧重新读目标值：动画中途目标变了也能跟上，结束时精确落在目标值。
      display.value = Math.round(getTarget() * eased);
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        animating = false;
        rafId = 0;
      }
    };
    rafId = requestAnimationFrame(step);
  }

  run();
  onScopeDispose(stop);
  watch(getTarget, (target) => {
    if (!animating) display.value = target;
  });

  return display;
}
