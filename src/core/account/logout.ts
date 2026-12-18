import { signOutGuest } from './guest';

/**
 * 注销：只退出登录态，绝不清本地进度/学期计划/档案。
 * api 模式先撤销服务端会话（失败也继续本地注销，进度仍在）。
 * mock/Pages 永不联网，只清 signedIn 标记。
 */
export async function performLogout(): Promise<void> {
  if (import.meta.env.VITE_DATA_MODE === 'api') {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      /* 网络不可用也允许本地注销 */
    }
  }
  signOutGuest();
}
