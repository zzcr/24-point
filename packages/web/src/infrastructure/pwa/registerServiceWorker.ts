/**
 * 注册 PWA Service Worker。只在生产构建且浏览器支持时注册；
 * 注册失败只记日志，不阻塞启动。sw.js 相对路径解析，作用域与应用同目录。
 * 新版本激活后派发 starsprout:sw-updated 事件，App 显示轻提示刷新（不强制）。
 */
import { scheduleIdleOfflineDownload } from './offlinePack';

export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) {
      window.dispatchEvent(new CustomEvent('starsprout:sw-updated'));
    }
  });
  navigator.serviceWorker
    .register('sw.js')
    .then(() => scheduleIdleOfflineDownload())
    .catch((error: unknown) => {
      console.warn('Service Worker 注册失败', error);
    });
}
