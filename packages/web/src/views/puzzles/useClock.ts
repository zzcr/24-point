import { onBeforeUnmount } from 'vue';
import { createTimer, type Timer } from 'animejs';

/** 用 anime.js 的计时器把 0 到 1 的进度交给画面。 */
export function useClock(): {
  tween: (duration: number, apply: (progress: number) => void, reduced: boolean) => void;
  stop: () => void;
} {
  let timer: Timer | null = null;
  let generation = 0;

  function stop(): void {
    generation += 1;
    timer?.cancel();
    timer = null;
  }

  function tween(duration: number, apply: (progress: number) => void, reduced: boolean): void {
    stop();
    const generationAtStart = generation;
    if (reduced) {
      // 减弱动效不做连续补间：直接落终态，由舞台外壳 150ms 淡入呈现变化，
      // 播放器侧 durationOf 同步为 150ms，不再瞬时跳变。
      apply(1);
      return;
    }
    apply(0);
    timer = createTimer({
      duration: Math.max(32, duration),
      onUpdate(self) {
        if (generationAtStart !== generation) return;
        apply(self.progress);
      },
      onComplete() {
        if (generationAtStart !== generation) return;
        apply(1);
      },
    });
  }

  onBeforeUnmount(stop);
  return { tween, stop };
}
