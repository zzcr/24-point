/** 本地游客档案（mock/Pages）：数据只存本机，永不联网。老进度原地承接，不清档。 */
export const GUEST_KEY = 'starsprout.account.guest.v1';
export interface GuestProfile { id: string; nickname: string; grade: number; createdAt: string; updatedAt: string; }
export interface GuestState { profile: GuestProfile; signedIn: boolean; plan?: unknown; aggregates?: unknown[]; }
export function loadGuest(): GuestState | null {
  try {
    const raw = localStorage.getItem(GUEST_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as GuestState;
    if (!p?.profile?.id || !(p.profile.grade >= 1 && p.profile.grade <= 6)) return null;
    return p;
  } catch { return null; }
}
export function saveGuest(s: GuestState): void { try { localStorage.setItem(GUEST_KEY, JSON.stringify(s)); } catch { /* ignore */ } }
export function isSignedIn(): boolean { return loadGuest()?.signedIn === true; }
export function signInGuest(nickname = '小星芽', grade = 3): GuestState {
  const existing = loadGuest();
  const now = new Date().toISOString();
  const state: GuestState = existing
    ? { ...existing, signedIn: true, profile: { ...existing.profile, nickname: nickname || existing.profile.nickname, grade, updatedAt: now } }
    : { signedIn: true, profile: { id: 'guest-local', nickname: nickname || '小星芽', grade, createdAt: now, updatedAt: now } };
  saveGuest(state);
  return state;
}
export function renameGuest(nickname: string): void {
  const s = loadGuest();
  if (!s || !nickname.trim()) return;
  saveGuest({ ...s, profile: { ...s.profile, nickname: nickname.trim(), updatedAt: new Date().toISOString() } });
}
export function signOutGuest(): void { const s = loadGuest(); if (s) saveGuest({ ...s, signedIn: false }); }
export function setGuestGrade(grade: number): void {
  const s = loadGuest(); if (!s || grade < 1 || grade > 6) return;
  saveGuest({ ...s, profile: { ...s.profile, grade, updatedAt: new Date().toISOString() } });
}
export function activeGrade(): number { return loadGuest()?.profile.grade ?? 3; }
export function gradeBand(grade: number): 'low' | 'mid' | 'high' { return grade <= 2 ? 'low' : grade <= 4 ? 'mid' : 'high'; }
