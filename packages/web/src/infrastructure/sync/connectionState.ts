import { reactive } from 'vue';
import { currentDataMode, loadGuest } from '@/core/account/guest';

/**
 * 连接与同步状态机（离线同步 A/B/C 共用单一源头）。
 *
 * 业界 local-first 口径：不信 navigator.onLine 的 true（假在线），
 * offline 事件/onLine=false 立即判离线；恢复只进入 probing，
 * 真实同步成功才算 online-synced 并轻提示一次。
 * mock/Pages 永不联网：状态只反映本机网络，文案不提同步、不建队列。
 */
export type ConnectionStatus =
  | 'online-synced'
  | 'offline'
  | 'probing'
  | 'syncing'
  | 'auth-expired'
  | 'conflict'
  | 'failed';

export interface ConnectionState {
  status: ConnectionStatus;
  /** 待同步项数（dirtyKinds 计数）；mock 恒 0。 */
  pendingCount: number;
  /** 上次同步成功时间戳；0 表示从未同步。 */
  lastSyncedAt: number;
  /** 断网横幅是否可见（只提醒一次，专注页延后）。 */
  bannerVisible: boolean;
  /** 家长区失败原因（儿童端不用技术词）。 */
  lastError: string;
  /** 冲突待处理数（家长区）。 */
  conflictCount: number;
}

export const connectionState = reactive<ConnectionState>({
  status: typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'online-synced',
  pendingCount: 0,
  lastSyncedAt: 0,
  bannerVisible: false,
  lastError: '',
  conflictCount: 0,
});

/** 是否 api 家长模式（才提同步、才建队列）。 */
let parentModeOverride: boolean | null = null;
export function setParentSyncModeOverrideForTest(v: boolean | null): void {
  parentModeOverride = v;
}
export function isParentSyncMode(): boolean {
  if (parentModeOverride !== null) {
    if (!parentModeOverride) return false;
  } else if (currentDataMode() !== 'api') return false;
  const guest = loadGuest('api');
  return guest?.signedIn === true && guest.authMode === 'parent';
}

export function offlineBannerText(parentMode: boolean): string {
  return parentMode
    ? '现在没网啦，先离线玩，进度保存在这台设备上，联网后会自动同步。'
    : '现在没网啦，先离线玩，进度保存在这台设备上。';
}

export function offlinePillText(pendingCount: number): string {
  return pendingCount > 0 ? `离线模式 · 待同步 ${pendingCount} 项` : '离线模式';
}

let bannerShownForOutage = false;
let bannerDeferred = false;
let bannerTimer: ReturnType<typeof setTimeout> | undefined;
let wasOffline = connectionState.status === 'offline';
let focusMode = false;
let toastFn: ((text: string) => void) | null = null;
let probeFn: (() => Promise<boolean>) | null = null;

export function setConnectionToast(fn: ((text: string) => void) | null): void {
  toastFn = fn;
}

/** B 批注册真实试同步；返回 true 表示已同步成功。 */
export function setConnectionProbe(fn: (() => Promise<boolean>) | null): void {
  probeFn = fn;
}

export function setConnectionFocusMode(value: boolean): void {
  focusMode = value;
  if (!value && bannerDeferred && connectionState.status === 'offline') {
    bannerDeferred = false;
    showBanner();
  }
}

function showBanner(): void {
  if (bannerShownForOutage) return;
  if (focusMode) {
    bannerDeferred = true;
    return;
  }
  bannerShownForOutage = true;
  connectionState.bannerVisible = true;
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(dismissOfflineBanner, 5000);
}

export function dismissOfflineBanner(): void {
  connectionState.bannerVisible = false;
  clearTimeout(bannerTimer);
}

/** 进入离线：横幅只提醒一次，之后 pill 常驻显示状态。 */
export function markOffline(): void {
  const first = connectionState.status !== 'offline';
  connectionState.status = 'offline';
  wasOffline = true;
  if (first) showBanner();
}

/** 同步成功：恢复轻提示一次（仅此前离线过）。 */
export function markSynced(at = Date.now()): void {
  const recovered = wasOffline;
  connectionState.status = 'online-synced';
  connectionState.lastSyncedAt = at;
  connectionState.lastError = '';
  dismissOfflineBanner();
  bannerShownForOutage = false;
  bannerDeferred = false;
  wasOffline = false;
  if (recovered) {
    toastFn?.(isParentSyncMode() ? '网络回来啦，进度已经同步好。' : '网络回来啦。');
  }
}

export function markSyncing(): void {
  connectionState.status = 'syncing';
}

export function markSyncFailed(reason: string): void {
  connectionState.status = typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'failed';
  connectionState.lastError = reason;
  wasOffline = true;
}

export function markAuthExpired(): void {
  connectionState.status = 'auth-expired';
  connectionState.lastError = '登录已过期，重新登录后继续同步，本地数据都在';
  wasOffline = true;
}

export function markConflict(count: number): void {
  connectionState.conflictCount = count;
  if (count > 0) connectionState.status = 'conflict';
}

/** online/回前台/启动触发：静默试同步，结果决定状态，不抢报恢复。 */
export async function probeConnection(): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    markOffline();
    return;
  }
  if (!isParentSyncMode()) {
    // mock/游客：无同步可试，网络恢复即 online 并轻提示一次。
    if (wasOffline || connectionState.status === 'offline') markSynced(connectionState.lastSyncedAt);
    else connectionState.status = 'online-synced';
    return;
  }
  if (!probeFn) {
    // A 批尚无队列：有网即视为在线，不假装已同步数据。
    if (wasOffline) markSynced(connectionState.lastSyncedAt);
    return;
  }
  connectionState.status = 'probing';
  const ok = await probeFn().catch(() => false);
  if (!ok && connectionState.status === 'probing') {
    connectionState.status = 'offline';
    wasOffline = true;
  }
}

let installed = false;
export function installConnectionListeners(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('offline', markOffline);
  window.addEventListener('online', () => void probeConnection());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void probeConnection();
  });
  if (typeof navigator !== 'undefined' && !navigator.onLine) markOffline();
}

/** 测试重置。 */
export function resetConnectionStateForTest(): void {
  connectionState.status = 'online-synced';
  connectionState.pendingCount = 0;
  connectionState.lastSyncedAt = 0;
  connectionState.bannerVisible = false;
  connectionState.lastError = '';
  connectionState.conflictCount = 0;
  bannerShownForOutage = false;
  bannerDeferred = false;
  wasOffline = false;
  focusMode = false;
  toastFn = null;
  probeFn = null;
  parentModeOverride = null;
}
