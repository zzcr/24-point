import { nextTick, onScopeDispose, ref, toValue, watch, type MaybeRefOrGetter } from 'vue';

interface ScreenOrientationLike {
  lock?: (orientation: 'landscape') => Promise<void>;
  unlock?: () => Promise<void> | void;
}

interface UseStageNativeFullscreenOptions {
  fullscreen: MaybeRefOrGetter<boolean>;
  setFullscreen: (next: boolean) => void;
  getTarget: () => HTMLElement | null;
  onFullscreenSettled?: () => void;
  /**
   * 原生全屏被拒绝（如 iOS Safari 无元素全屏、权限策略拦截）时保持
   * fullscreen 状态，由调用方用沉浸式覆盖层兜底，而不是直接退出。
   */
  fallbackOnReject?: boolean;
}

/**
 * Shared native fullscreen behavior for 3D stages. Orientation locking is an
 * enhancement: unsupported browsers still get fullscreen and a manual hint.
 */
export function useStageNativeFullscreen(options: UseStageNativeFullscreenOptions) {
  const isLandscape = ref(false);
  let orientationLockActive = false;
  let operationToken = 0;
  let landscapeMedia: MediaQueryList | null = null;

  function getScreenOrientation(): ScreenOrientationLike | undefined {
    if (typeof window === 'undefined') return undefined;
    return window.screen?.orientation as ScreenOrientationLike | undefined;
  }

  async function lockOrientation(): Promise<void> {
    const orientation = getScreenOrientation();
    if (typeof orientation?.lock !== 'function') return;

    try {
      await orientation.lock('landscape');
      orientationLockActive = true;
    } catch {
      // iOS Safari and some desktop browsers reject orientation locking.
    }
  }

  async function unlockOrientation(): Promise<void> {
    if (!orientationLockActive) return;
    orientationLockActive = false;

    const orientation = getScreenOrientation();
    try {
      await orientation?.unlock?.();
    } catch {
      // The browser may already have released the orientation lock.
    }
  }

  async function applyNativeFullscreen(next: boolean): Promise<void> {
    const token = ++operationToken;

    try {
      const target = options.getTarget();
      if (next) {
        if (!target) {
          throw new Error('Native fullscreen is unavailable');
        }
        if (typeof target.requestFullscreen === 'function') {
          await target.requestFullscreen();
        }
        await lockOrientation();
        if (token !== operationToken) {
          await unlockOrientation();
          return;
        }
      } else {
        if (typeof document !== 'undefined' && document.fullscreenElement) {
          await document.exitFullscreen();
        }
        await unlockOrientation();
      }
    } catch {
      if (next && !options.fallbackOnReject) options.setFullscreen(false);
      return;
    } finally {
      if (token === operationToken) options.onFullscreenSettled?.();
    }
  }

  function handleFullscreenChange(): void {
    if (!toValue(options.fullscreen)) return;

    const target = options.getTarget();
    if (typeof document !== 'undefined' && (!target || document.fullscreenElement !== target)) {
      options.setFullscreen(false);
    }
  }

  function handleOrientationChange(event: MediaQueryListEvent): void {
    isLandscape.value = event.matches;
  }

  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    landscapeMedia = window.matchMedia('(orientation: landscape)');
    isLandscape.value = landscapeMedia.matches;
    landscapeMedia.addEventListener('change', handleOrientationChange);
  }

  watch(
    () => toValue(options.fullscreen),
    async (next) => {
      await nextTick();
      await applyNativeFullscreen(next);
    },
    { flush: 'post' },
  );

  if (typeof document !== 'undefined') {
    document.addEventListener('fullscreenchange', handleFullscreenChange);
  }

  onScopeDispose(() => {
    if (typeof document !== 'undefined') {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    }
    landscapeMedia?.removeEventListener('change', handleOrientationChange);
    landscapeMedia = null;

    if (toValue(options.fullscreen)) {
      options.setFullscreen(false);
      void applyNativeFullscreen(false);
    }
  });

  return {
    isLandscape,
  };
}
