import { loadGuest, saveGuest } from '@/core/account/guest';
import type { SemesterPlanLocal } from '@/core/account/plan';
import { loadSubjectProgress } from '@/core/subjects/subjectProgress';
import { loadLifeState } from '@/core/life/lifeTheatre';
import {
  connectionState,
  isParentSyncMode,
  markAuthExpired,
  markOffline,
  markSyncFailed,
  markSyncing,
  markSynced,
  setConnectionProbe,
} from './connectionState';

/**
 * 待同步队列（outbox）与恢复自动同步（离线同步 B）。
 * 本地先行永不阻塞游玩；变更合并快照入 localStorage 队列，
 * 服务端确认才清；退避 5s→5min；专注对局延后；mock 永不建队列不联网。
 */
export const SYNC_OUTBOX_KEY = 'starsprout.sync.outbox.v1';
export const SYNC_STATE_KEY = 'starsprout.sync.state.v1';
export const SYNC_DIRTY_EVENT = 'starsprout:sync-dirty';

export interface ModuleTotal {
  completed: number;
  mastered: number;
  minutes: number;
}
export type TotalsMap = Record<string, ModuleTotal>;

export interface SyncAggregate {
  date: string;
  module: string;
  completedCount: number;
  masteredCount: number;
  minutes: number;
  deviceId: string;
}

export interface SyncPayloadLocal {
  profile: {
    id: string;
    accountId: string;
    nickname: string;
    avatarId: string;
    grade: number;
    createdAt: string;
    updatedAt: string;
    version: number;
  };
  plan: unknown;
  aggregates: SyncAggregate[];
  deviceId: string;
  payloadHash: string;
  baseVersion: number;
  reviewItems?: unknown[];
}

interface Outbox {
  profileId: string;
  baseVersion: number;
  payload: SyncPayloadLocal;
  dirtyKinds: string[];
  firstDirtyAt: number;
  attempts: number;
  lastError: string;
}

interface SyncLocalState {
  deviceId: string;
  lastSyncedAt: number;
  lastHashes: Record<string, string>;
  baseline: TotalsMap;
  daily: Record<string, TotalsMap>;
  seeded: boolean;
  history: { at: number; ok: boolean; note: string }[];
  reviewTombstones?: unknown[];
  lastReviewIds?: string[];
  conflicts?: unknown[];
}

export function hashString(input: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16)}${(h1 >>> 0).toString(16)}`;
}

const hashJson = (v: unknown) => hashString(JSON.stringify(v) ?? 'null');

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* 存储不可用静默降级，本地数据本身仍是事实源 */
  }
}

export function loadSyncState(): SyncLocalState {
  const raw = readJson<Partial<SyncLocalState>>(SYNC_STATE_KEY);
  const state: SyncLocalState = {
    deviceId: raw?.deviceId || `dev-${Math.random().toString(36).slice(2, 10)}`,
    lastSyncedAt: raw?.lastSyncedAt ?? 0,
    lastHashes: raw?.lastHashes ?? {},
    baseline: raw?.baseline ?? {},
    daily: raw?.daily ?? {},
    seeded: raw?.seeded ?? false,
    history: Array.isArray(raw?.history) ? raw.history.slice(-10) : [],
    reviewTombstones: raw?.reviewTombstones ?? [],
    lastReviewIds: raw?.lastReviewIds ?? [],
    conflicts: raw?.conflicts ?? [],
  };
  if (!raw?.deviceId) writeJson(SYNC_STATE_KEY, state);
  return state;
}
export function saveSyncState(state: SyncLocalState): void {
  writeJson(SYNC_STATE_KEY, state);
}
export function loadOutbox(): Outbox | null {
  const raw = readJson<Outbox>(SYNC_OUTBOX_KEY);
  if (!raw?.profileId || !raw.payload) return null;
  return raw;
}
export function clearSyncQueue(): void {
  try {
    localStorage.removeItem(SYNC_OUTBOX_KEY);
    localStorage.removeItem(SYNC_STATE_KEY);
  } catch {
    /* ignore */
  }
  connectionState.pendingCount = 0;
}

/** 本机可读的真实全模块累计（学科/生活小剧场/动画馆）+ App 注册的 store 累计。 */
let totalsProvider: (() => TotalsMap) | null = null;
export function setSyncTotalsProvider(fn: (() => TotalsMap) | null): void {
  totalsProvider = fn;
}
let reviewProvider: (() => unknown[]) | null = null;
export function setSyncReviewProvider(fn: (() => unknown[]) | null): void {
  reviewProvider = fn;
}
let conflictHandler: ((cloud: unknown, local: SyncPayloadLocal) => Promise<boolean>) | null = null;
export function setSyncConflictHandler(
  fn: ((cloud: unknown, local: SyncPayloadLocal) => Promise<boolean>) | null,
): void {
  conflictHandler = fn;
}

export function collectLocalTotals(): TotalsMap {
  const totals: TotalsMap = {};
  for (const [subject, p] of Object.entries(loadSubjectProgress())) {
    if (p.answered > 0) totals[subject] = { completed: p.answered, mastered: p.correct, minutes: 0 };
  }
  const life = loadLifeState();
  const lifeDone = life.completed.length + life.tasksDone.length;
  if (lifeDone > 0) totals.life = { completed: lifeDone, mastered: life.completed.length, minutes: 0 };
  try {
    const raw = localStorage.getItem('starsprout.puzzle.stats.v1');
    if (raw) {
      const stats = JSON.parse(raw) as { totalListens?: number; totalDurationMs?: number };
      if ((stats.totalListens ?? 0) > 0) {
        totals.puzzles = {
          completed: stats.totalListens ?? 0,
          mastered: 0,
          minutes: Math.round((stats.totalDurationMs ?? 0) / 60000),
        };
      }
    }
  } catch {
    /* ignore */
  }
  return { ...totals, ...(totalsProvider?.() ?? {}) };
}

/** 累计转按日增量：首次种子计入今天，之后只计增量，跨天不重复计。 */
export function observeTotals(state: SyncLocalState, totals: TotalsMap, today: string): SyncAggregate[] {
  const day = (state.daily[today] ??= {});
  for (const [module, total] of Object.entries(totals)) {
    const base = state.baseline[module];
    if (!state.seeded || !base) {
      day[module] = { ...total };
    } else {
      const cur = day[module] ?? { completed: 0, mastered: 0, minutes: 0 };
      cur.completed += Math.max(0, total.completed - base.completed);
      cur.mastered += Math.max(0, total.mastered - base.mastered);
      cur.minutes += Math.max(0, total.minutes - base.minutes);
      day[module] = cur;
    }
    state.baseline[module] = {
      completed: Math.max(base?.completed ?? 0, total.completed),
      mastered: Math.max(base?.mastered ?? 0, total.mastered),
      minutes: Math.max(base?.minutes ?? 0, total.minutes),
    };
  }
  state.seeded = true;
  const out: SyncAggregate[] = [];
  for (const [date, modules] of Object.entries(state.daily)) {
    for (const [module, t] of Object.entries(modules)) {
      if (t.completed || t.mastered || t.minutes) {
        out.push({
          date,
          module,
          completedCount: t.completed,
          masteredCount: t.mastered,
          minutes: t.minutes,
          deviceId: state.deviceId,
        });
      }
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.module.localeCompare(b.module)).slice(-400);
}

export function buildSyncPayload(): { payload: SyncPayloadLocal; dirtyKinds: string[] } | null {
  if (!isParentSyncMode()) return null;
  const guest = loadGuest('api');
  if (!guest?.accountId) return null;
  const state = loadSyncState();
  const today = new Date().toISOString().slice(0, 10);
  const aggregates = observeTotals(state, collectLocalTotals(), today);
  const planRaw = (guest.plan as SemesterPlanLocal | undefined) ?? null;
  const plan = planRaw ? { ...planRaw, studentId: guest.profile.id } : null;
  const profile = {
    id: guest.profile.id,
    accountId: guest.accountId,
    nickname: guest.profile.nickname,
    avatarId: guest.profile.avatarId ?? 'sprout',
    grade: guest.profile.grade,
    createdAt: guest.profile.createdAt,
    updatedAt: guest.profile.updatedAt,
    version: guest.profile.version ?? 1,
  };
  const reviewItems = reviewProvider?.() ?? undefined;
  const parts: Record<string, unknown> = { profile, plan, aggregates };
  if (reviewItems) parts.review = reviewItems;
  const dirtyKinds = Object.entries(parts)
    .filter(([kind, value]) => state.lastHashes[kind] !== hashJson(value))
    .map(([kind]) => kind);
  saveSyncState(state);
  const payload: SyncPayloadLocal = {
    profile,
    plan,
    aggregates,
    deviceId: state.deviceId,
    payloadHash: '',
    baseVersion: profile.version,
    ...(reviewItems ? { reviewItems } : {}),
  };
  payload.payloadHash = hashJson({ ...payload, payloadHash: '' });
  return { payload, dirtyKinds };
}

/** 入队合并快照；无变更清队列。返回待同步项数。 */
export function enqueueSync(): number {
  const built = buildSyncPayload();
  if (!built) {
    connectionState.pendingCount = 0;
    return 0;
  }
  if (built.dirtyKinds.length === 0) {
    try {
      localStorage.removeItem(SYNC_OUTBOX_KEY);
    } catch {
      /* ignore */
    }
    connectionState.pendingCount = 0;
    return 0;
  }
  const prev = loadOutbox();
  const outbox: Outbox = {
    profileId: built.payload.profile.id,
    baseVersion: built.payload.baseVersion,
    payload: built.payload,
    dirtyKinds: built.dirtyKinds,
    firstDirtyAt: prev?.firstDirtyAt ?? Date.now(),
    attempts: prev?.attempts ?? 0,
    lastError: prev?.lastError ?? '',
  };
  writeJson(SYNC_OUTBOX_KEY, outbox);
  connectionState.pendingCount = built.dirtyKinds.length;
  return built.dirtyKinds.length;
}

export function backoffMs(attempts: number): number {
  const steps = [5000, 15000, 60000, 300000];
  return steps[Math.min(attempts, steps.length - 1)]! + Math.floor(Math.random() * 1000);
}

let syncing = false;
let focusMode = false;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let debounceTimer: ReturnType<typeof setTimeout> | undefined;
let fetchFn: typeof fetch = (...args) => fetch(...args);
export function setSyncFetchForTest(fn: typeof fetch): void {
  fetchFn = fn;
}
export function setSyncFocusMode(value: boolean): void {
  focusMode = value;
  if (!value) scheduleSync(500);
}

function scheduleRetry(attempts: number): void {
  clearTimeout(retryTimer);
  retryTimer = setTimeout(() => void syncNow(), backoffMs(attempts));
}
export function scheduleSync(delay = 2000): void {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    enqueueSync();
    if (!focusMode && (typeof navigator === 'undefined' || navigator.onLine)) void syncNow();
  }, delay);
}

async function withLock<T>(fn: () => Promise<T>): Promise<T | null> {
  const locks = (navigator as Navigator & { locks?: { request: (n: string, o: object, cb: () => Promise<T>) => Promise<T> } }).locks;
  if (locks?.request) {
    let ran = false;
    const result = await locks.request('starsprout-sync', { ifAvailable: true }, async (lock: unknown) => {
      if (!lock) return null;
      ran = true;
      return fn();
    });
    return ran ? result : null;
  }
  const lockKey = 'starsprout.sync.lock.v1';
  const now = Date.now();
  const existing = Number(readJson<number>(lockKey) ?? 0);
  if (existing && now - existing < 15000) return null;
  writeJson(lockKey, now);
  try {
    return await fn();
  } finally {
    try {
      localStorage.removeItem(lockKey);
    } catch {
      /* ignore */
    }
  }
}

function recordHistory(ok: boolean, note: string): void {
  const state = loadSyncState();
  state.history = [...state.history, { at: Date.now(), ok, note }].slice(-10);
  if (ok) state.lastSyncedAt = Date.now();
  saveSyncState(state);
}

/** 执行一次同步；成功 true。专注页延后（manual 除外）。 */
export async function syncNow(manual = false): Promise<boolean> {
  if (!isParentSyncMode() || syncing) return false;
  if (focusMode && !manual) return false;
  enqueueSync();
  const outbox = loadOutbox();
  if (!outbox) {
    // 无待同步：真实探活确认服务端可达与登录态（假在线检测）。
    const guest = loadGuest('api');
    if (!guest) return false;
    try {
      const signal = typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal ? AbortSignal.timeout(8000) : undefined;
      const res = await fetchFn(`/api/sync/${guest.profile.id}`, signal ? { signal } : undefined);
      if (res.status === 401) {
        markAuthExpired();
        return false;
      }
      if (!res.ok) throw new Error(`http ${res.status}`);
      markSynced(loadSyncState().lastSyncedAt || Date.now());
      return true;
    } catch {
      markOffline();
      return false;
    }
  }
  syncing = true;
  markSyncing();
  try {
    const result = await withLock(async () => {
      const signal = typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal ? AbortSignal.timeout(8000) : undefined;
      const res = await fetchFn(`/api/sync/${outbox.profileId}`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(outbox.payload),
        ...(signal ? { signal } : {}),
      });
      if (res.status === 401) {
        markAuthExpired();
        recordHistory(false, '登录已过期');
        return false;
      }
      if (res.status === 409) {
        const data = (await res.json().catch(() => null)) as { error?: { cloud?: unknown } } | null;
        if (conflictHandler && data?.error?.cloud) {
          const merged = await conflictHandler(data.error.cloud, outbox.payload);
          if (merged) return true;
        }
        connectionState.status = 'conflict';
        connectionState.lastError = '云端有更新，等待合并';
        recordHistory(false, '冲突待合并');
        return false;
      }
      if (!res.ok) throw new Error(`http ${res.status}`);
      const data = (await res.json().catch(() => null)) as { version?: number } | null;
      const guest = loadGuest('api');
      if (guest && data?.version) {
        saveGuest({ ...guest, profile: { ...guest.profile, version: data.version } }, 'api');
      }
      const state = loadSyncState();
      state.lastHashes = {
        profile: hashJson({ ...outbox.payload.profile, version: data?.version ?? outbox.payload.profile.version }),
        plan: hashJson(outbox.payload.plan),
        aggregates: hashJson(outbox.payload.aggregates),
        ...(outbox.payload.reviewItems ? { review: hashJson(outbox.payload.reviewItems) } : {}),
      };
      state.lastSyncedAt = Date.now();
      saveSyncState(state);
      try {
        localStorage.removeItem(SYNC_OUTBOX_KEY);
      } catch {
        /* ignore */
      }
      connectionState.pendingCount = 0;
      recordHistory(true, '同步成功');
      markSynced(state.lastSyncedAt);
      // 同步期间又有新变更则再入队。
      if (enqueueSync() > 0) scheduleSync(500);
      return true;
    });
    if (result === null) return false;
    return result;
  } catch {
    const prev = loadOutbox();
    if (prev) {
      prev.attempts += 1;
      prev.lastError = '网络暂时连不上';
      writeJson(SYNC_OUTBOX_KEY, prev);
      scheduleRetry(prev.attempts);
    }
    markSyncFailed('网络暂时连不上');
    recordHistory(false, '网络暂时连不上');
    return false;
  } finally {
    syncing = false;
  }
}

let installed = false;
export function installSyncEngine(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  setConnectionProbe(() => syncNow());
  window.addEventListener(SYNC_DIRTY_EVENT, () => scheduleSync(2000));
  const state = loadSyncState();
  connectionState.lastSyncedAt = state.lastSyncedAt;
  connectionState.pendingCount = loadOutbox()?.dirtyKinds.length ?? 0;
  // 启动入队比对 + 在线静默同步；周期检查兜住 store 累计变化。
  scheduleSync(1500);
  setInterval(() => {
    if (!document.hidden) scheduleSync(500);
  }, 30000);
}

export function notifySyncDirty(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(SYNC_DIRTY_EVENT));
}
