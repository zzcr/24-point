import { describe, expect, it } from 'vitest';
import {
  isLandscapeHintDismissed,
  LANDSCAPE_HINT_AUTO_DISMISS_MS,
  LANDSCAPE_HINT_DISMISSED_KEY,
  markLandscapeHintDismissed,
} from '../core/science/landscapeHint';

function fakeStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    map,
  };
}

describe('横屏提示已读记忆（不常现）', () => {
  it('未读过时不算已读，标记后同设备不再出现', () => {
    const storage = fakeStorage();
    expect(isLandscapeHintDismissed(storage)).toBe(false);
    markLandscapeHintDismissed(storage);
    expect(storage.map.get(LANDSCAPE_HINT_DISMISSED_KEY)).toBe('1');
    expect(isLandscapeHintDismissed(storage)).toBe(true);
  });

  it('自动关闭时长为 5 秒量级，不常驻', () => {
    expect(LANDSCAPE_HINT_AUTO_DISMISS_MS).toBeGreaterThanOrEqual(3000);
    expect(LANDSCAPE_HINT_AUTO_DISMISS_MS).toBeLessThanOrEqual(6000);
  });

  it('存储不可用或抛错时静默降级，不抛异常', () => {
    expect(isLandscapeHintDismissed(null)).toBe(false);
    expect(() => markLandscapeHintDismissed(null)).not.toThrow();
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(isLandscapeHintDismissed(broken)).toBe(false);
    expect(() => markLandscapeHintDismissed(broken)).not.toThrow();
  });
});
