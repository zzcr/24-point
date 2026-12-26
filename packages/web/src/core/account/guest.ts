import { gradeBandOf, type GradeBand } from '@starsprout/shared/grade';
import type { AccountSession } from '@starsprout/shared';

/** 本地游客档案（mock/Pages）：数据只存本机，永不联网。老进度原地承接，不清档。 */
export const GUEST_KEY = 'starsprout.account.guest.v1';
/** api 模式独立存储键：与 mock 游客数据隔离，避免同源串号。 */
export const API_ACCOUNT_KEY = 'starsprout.account.api.v1';

export type DataMode = 'mock' | 'api';
export type AuthMode = 'guest' | 'parent';

export interface GuestProfile {
  id: string;
  nickname: string;
  grade: number;
  createdAt: string;
  updatedAt: string;
  /** api 家长档案的云端基线版本（离线同步乐观锁）；游客档案无此字段。 */
  version?: number;
  avatarId?: string;
}

export interface GuestState {
  profile: GuestProfile;
  signedIn: boolean;
  authMode?: AuthMode;
  accountId?: string;
  email?: string;
  plan?: unknown;
  aggregates?: unknown[];
}

export function currentDataMode(): DataMode {
  return import.meta.env.VITE_DATA_MODE === 'api' ? 'api' : 'mock';
}

export function accountStorageKey(mode: DataMode = currentDataMode()): string {
  return mode === 'api' ? API_ACCOUNT_KEY : GUEST_KEY;
}

let apiSessionVerified = false;

export function resetApiSessionCache(): void {
  apiSessionVerified = false;
}

export function loadGuest(mode: DataMode = currentDataMode()): GuestState | null {
  try {
    const raw = localStorage.getItem(accountStorageKey(mode));
    if (!raw) return null;
    const p = JSON.parse(raw) as GuestState;
    if (!p?.profile?.id || !(p.profile.grade >= 1 && p.profile.grade <= 9)) return null;
    return p;
  } catch {
    return null;
  }
}

export function saveGuest(s: GuestState, mode: DataMode = currentDataMode()): void {
  try {
    localStorage.setItem(accountStorageKey(mode), JSON.stringify(s));
  } catch {
    /* ignore */
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('starsprout:sync-dirty'));
}

export function isSignedIn(mode: DataMode = currentDataMode()): boolean {
  return loadGuest(mode)?.signedIn === true;
}

export function signInGuest(nickname = '小星芽', grade = 3, mode: DataMode = currentDataMode()): GuestState {
  const existing = loadGuest(mode);
  const now = new Date().toISOString();
  const state: GuestState = existing
    ? {
        ...existing,
        signedIn: true,
        authMode: 'guest',
        profile: {
          ...existing.profile,
          nickname: nickname || existing.profile.nickname,
          grade,
          updatedAt: now,
        },
      }
    : {
        signedIn: true,
        authMode: 'guest',
        profile: {
          id: 'guest-local',
          nickname: nickname || '小星芽',
          grade,
          createdAt: now,
          updatedAt: now,
        },
      };
  saveGuest(state, mode);
  if (mode === 'api') {
    apiSessionVerified = true;
  }
  return state;
}

/** 家长登录/注册或 /api/auth/me 校验通过后，把服务端档案写入 api 模式本地会话态。 */
export function signInParentSession(session: AccountSession, mode: DataMode = 'api'): GuestState {
  const existing = loadGuest(mode);
  const now = new Date().toISOString();
  const active = session.profiles.find((p) => p.id === session.activeProfileId) ?? session.profiles[0];
  // 离线改过档案（本地 updatedAt 更新）时不被服务端旧档案覆盖，待同步队列上传。
  const localNewer =
    existing?.authMode === 'parent' &&
    existing.profile.id === active?.id &&
    existing.profile.updatedAt > (active?.updatedAt ?? '');
  const profile: GuestProfile = active
    ? {
        id: active.id,
        nickname: localNewer ? existing!.profile.nickname : active.nickname,
        grade: localNewer ? existing!.profile.grade : active.grade,
        createdAt: active.createdAt,
        updatedAt: localNewer ? existing!.profile.updatedAt : active.updatedAt,
        version: active.version,
        avatarId: active.avatarId,
      }
    : {
        id: 'parent-default',
        nickname: '小星芽',
        grade: 3,
        createdAt: now,
        updatedAt: now,
      };
  const state: GuestState = {
    ...(existing ?? {}),
    signedIn: true,
    authMode: 'parent',
    accountId: session.accountId ?? undefined,
    email: session.email ?? undefined,
    profile,
  };
  saveGuest(state, mode);
  if (mode === 'api') {
    apiSessionVerified = true;
  }
  return state;
}

/**
 * api 模式路由守卫校验：
 * - 若用户已在本模式主动选择「游客试用」，直接放行；
 * - 否则请求 /api/auth/me 校验服务端 Cookie 会话，未登录一律拦截到 /login。
 */
export async function ensureApiSession(
  fetchFn: typeof fetch = fetch,
  mode: DataMode = currentDataMode(),
): Promise<boolean> {
  if (mode !== 'api') {
    return isSignedIn(mode);
  }
  const existing = loadGuest('api');
  if (existing?.signedIn && existing.authMode === 'guest') {
    return true;
  }
  if (apiSessionVerified && existing?.signedIn && existing.authMode === 'parent') {
    return true;
  }
  try {
    const signal =
      typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal
        ? AbortSignal.timeout(5000)
        : undefined;
    const res = await fetchFn('/api/auth/me', signal ? { signal } : undefined);
    if (res.ok) {
      // zod 契约只在 api 模式按需加载，不进首屏主包（Pages mock 永不触发）。
      const { AccountSessionSchema } = await import('@starsprout/shared');
      const parsed = AccountSessionSchema.safeParse(await res.json().catch(() => null));
      if (parsed.success) {
        signInParentSession(parsed.data, 'api');
        return true;
      }
    }
    if (res.status !== 401 && existing?.signedIn && existing.authMode === 'parent') {
      // 服务端暂不可达（5xx 等）：凭本地会话态离线直进，不踢回登录门。
      return true;
    }
  } catch {
    // 断网/超时：已登录家长凭本地会话态离线直进，联网后静默校验；
    // 从未登录则仍走登录门（可游客试用）。
    if (existing?.signedIn && existing.authMode === 'parent') return true;
  }
  apiSessionVerified = false;
  if (existing?.signedIn) {
    saveGuest({ ...existing, signedIn: false }, 'api');
  }
  return false;
}

export function renameGuest(nickname: string, mode: DataMode = currentDataMode()): void {
  const s = loadGuest(mode);
  if (!s || !nickname.trim()) return;
  saveGuest({ ...s, profile: { ...s.profile, nickname: nickname.trim(), updatedAt: new Date().toISOString() } }, mode);
}

export function signOutGuest(mode: DataMode = currentDataMode()): void {
  if (mode === 'api') {
    apiSessionVerified = false;
  }
  const s = loadGuest(mode);
  if (s) saveGuest({ ...s, signedIn: false }, mode);
}

export function setGuestGrade(grade: number, mode: DataMode = currentDataMode()): void {
  const s = loadGuest(mode);
  if (!s || grade < 1 || grade > 9) return;
  saveGuest({ ...s, profile: { ...s.profile, grade, updatedAt: new Date().toISOString() } }, mode);
}

export function activeGrade(mode: DataMode = currentDataMode()): number {
  return loadGuest(mode)?.profile.grade ?? 3;
}

export function gradeBand(grade: number): GradeBand {
  return gradeBandOf(grade);
}
