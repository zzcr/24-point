/**
 * 「横屏观看，信息更多」提示的已读记忆。
 *
 * 用户原则（2026-12-13）：提示不常现、可关闭、自动关闭、不遮操作区域。
 * 策略：首次在全屏竖屏出现，5 秒后自动消失；手动关闭、自动消失或
 * 转到横屏（说明已看到并照做）任一发生即记为已读，此后同设备不再出现。
 */
export const LANDSCAPE_HINT_DISMISSED_KEY = 'starsprout.landscape-hint.dismissed.v1';
export const LANDSCAPE_HINT_AUTO_DISMISS_MS = 5000;

type HintStorage = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStorage(): HintStorage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function isLandscapeHintDismissed(storage: HintStorage | null = defaultStorage()): boolean {
  try {
    return storage?.getItem(LANDSCAPE_HINT_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function markLandscapeHintDismissed(storage: HintStorage | null = defaultStorage()): void {
  try {
    storage?.setItem(LANDSCAPE_HINT_DISMISSED_KEY, '1');
  } catch {
    // 存储不可用时静默：本次会话内仍靠组件状态隐藏，不反复打扰。
  }
}
