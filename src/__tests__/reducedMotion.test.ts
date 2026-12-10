import { afterEach, describe, expect, it } from 'vitest';
import { createDefaultSettings, normalizeUserSettings } from '@/core/game/defaults';

/**
 * 第二批第 14 项：首次进入读取 prefers-reduced-motion 作减动效初始值。
 * vitest 环境是 node，没有 window：用 globalThis.window 桩 matchMedia。
 */
function stubMatchMedia(matches: boolean): void {
  (globalThis as Record<string, unknown>).window = {
    matchMedia: (query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)' ? matches : false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
  };
}

function stubNoMatchMedia(): void {
  (globalThis as Record<string, unknown>).window = {};
}

afterEach(() => {
  delete (globalThis as Record<string, unknown>).window;
});

describe('prefers-reduced-motion 初始值', () => {
  it('系统开减动效时，首次进入默认 reducedMotion 为 true', () => {
    stubMatchMedia(true);
    expect(createDefaultSettings().reducedMotion).toBe(true);
    expect(normalizeUserSettings(null).reducedMotion).toBe(true);
    expect(normalizeUserSettings({}).reducedMotion).toBe(true);
  });

  it('系统未开减动效时，默认 reducedMotion 为 false', () => {
    stubMatchMedia(false);
    expect(createDefaultSettings().reducedMotion).toBe(false);
    expect(normalizeUserSettings(null).reducedMotion).toBe(false);
  });

  it('没有 matchMedia 时默认 false，不抛错', () => {
    stubNoMatchMedia();
    expect(createDefaultSettings().reducedMotion).toBe(false);
  });

  it('用户手动改过的值优先于系统设置', () => {
    stubMatchMedia(true);
    expect(normalizeUserSettings({ reducedMotion: false }).reducedMotion).toBe(false);

    stubMatchMedia(false);
    expect(normalizeUserSettings({ reducedMotion: true }).reducedMotion).toBe(true);
  });
});
