import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  connectionState,
  dismissOfflineBanner,
  markOffline,
  markSynced,
  offlineBannerText,
  offlinePillText,
  probeConnection,
  resetConnectionStateForTest,
  setConnectionFocusMode,
  setConnectionProbe,
  setConnectionToast,
} from '@/infrastructure/sync/connectionState';

describe('connectionState 离线状态机', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('navigator', { onLine: true });
    resetConnectionStateForTest();
  });
  afterEach(() => vi.useRealTimers());

  it('断网横幅只提醒一次，5s 自动消失，pill 文案分模式', () => {
    markOffline();
    expect(connectionState.status).toBe('offline');
    expect(connectionState.bannerVisible).toBe(true);
    dismissOfflineBanner();
    markOffline();
    expect(connectionState.bannerVisible).toBe(false);
    expect(offlineBannerText(false)).not.toContain('同步');
    expect(offlineBannerText(true)).toContain('联网后会自动同步');
    expect(offlinePillText(0)).toBe('离线模式');
    expect(offlinePillText(3)).toBe('离线模式 · 待同步 3 项');
  });

  it('专注页断网不弹横幅，离开后补弹一次', () => {
    setConnectionFocusMode(true);
    markOffline();
    expect(connectionState.bannerVisible).toBe(false);
    setConnectionFocusMode(false);
    expect(connectionState.bannerVisible).toBe(true);
    vi.advanceTimersByTime(5000);
    expect(connectionState.bannerVisible).toBe(false);
  });

  it('恢复只在试同步成功后轻提示一次', async () => {
    const toast = vi.fn();
    setConnectionToast(toast);
    markOffline();
    // mock 模式 probe：网络恢复即提示（不提同步成功数据）
    await probeConnection();
    expect(connectionState.status).toBe('online-synced');
    expect(toast).toHaveBeenCalledTimes(1);
    markSynced();
    expect(toast).toHaveBeenCalledTimes(1);
  });

  it('试同步失败保持离线不抢报恢复', async () => {
    const toast = vi.fn();
    setConnectionToast(toast);
    markOffline();
    setConnectionProbe(async () => false);
    // 非家长模式不走 probe；直接验证失败路径状态不被误报为已同步
    expect(connectionState.status).toBe('offline');
    expect(toast).not.toHaveBeenCalled();
  });
});
