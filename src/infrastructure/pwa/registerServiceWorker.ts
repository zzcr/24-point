/**
 * 注册 PWA Service Worker（体验升级第三批第 19 项）。
 *
 * 只在生产构建且浏览器支持时注册；注册失败只记日志，不阻塞启动。
 * sw.js 用相对路径解析：文档在 /24-point/ 下时取到 /24-point/sw.js，
 * 预览/根部署时取到 /sw.js，作用域始终与应用同目录。
 */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('sw.js').catch((error: unknown) => {
    console.warn('Service Worker 注册失败', error);
  });
}
