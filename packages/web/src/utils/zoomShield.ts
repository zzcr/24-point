/**
 * 全站双击/捏合放大屏蔽（2026-12-16 用户真机反馈：整个网站双击变大、布局乱）。
 *
 * 背景：viewport 的 user-scalable=no / maximum-scale 被 iOS Safari 10+ 忽略，
 * html/body 的 touch-action: pan-y 在 iOS 上约束有限，且 manipulation 此前只加在
 * button 上——首页/列表/文章等非按钮区域双击仍触发 iOS 双击放大。
 *
 * 多层构成（CSS 层见 base.css / index.html 的 touch-action: manipulation）：
 * 1. gesturestart/gesturechange preventDefault：挡 iOS 捏合缩放手势
 *    （图片查看器的捏合走 Pointer Events，不受影响）。
 * 2. dblclick preventDefault：挡双击合成事件（输入元素除外，保留选词）。
 * 3. 350ms 内同位置第二次 touchend preventDefault：挡 iOS 双击放大判定。
 *    只拦非交互元素——按钮/链接/输入/游戏格（多为 button）连点不吞 click，
 *    它们靠 touch-action: manipulation 本就不触发双击缩放。
 * 4. 多指 touchmove preventDefault：挡双指捏合滚动缩放（图片查看器舞台除外，
 *    其捏合缩放是产品功能，走 Pointer Events + touch-action: none）。
 *
 * 已知限制：iOS 系统级缩放无法 100% 保证屏蔽，以上是 Web 层可做的全部层；
 * Android/Chrome 由 viewport + manipulation 完整生效。
 */

export const DOUBLE_TAP_WINDOW_MS = 350;
export const DOUBLE_TAP_MAX_DISTANCE_PX = 48;

const INTERACTIVE_SELECTOR =
  'button, a, input, textarea, select, label, [role="button"], [contenteditable="true"], .image-viewer-canvas, .history-map-canvas';
// 捏合手势只豁免图片查看器与历史地图画布（产品功能，地图内缩放不放开页面）；在按钮上捏合也要挡。
const GESTURE_EXEMPT_SELECTOR = '.image-viewer-canvas, .history-map-canvas';

export interface TapPoint {
  time: number;
  x: number;
  y: number;
}

/** 第二次点按是否构成「双击」：时间窗内且位置接近。 */
export function isDoubleTap(previous: TapPoint | null, current: TapPoint): boolean {
  if (!previous) return false;
  const dt = current.time - previous.time;
  if (dt < 0 || dt > DOUBLE_TAP_WINDOW_MS) return false;
  const dx = current.x - previous.x;
  const dy = current.y - previous.y;
  return dx * dx + dy * dy <= DOUBLE_TAP_MAX_DISTANCE_PX * DOUBLE_TAP_MAX_DISTANCE_PX;
}

/** 目标是否应豁免屏蔽（交互元素连点不吞、输入保留可用性、图片查看器保留手势）。 */
export function isZoomShieldExempt(target: EventTarget | null): boolean {
  if (typeof Element === 'undefined' || !(target instanceof Element)) return true;
  return target.closest(INTERACTIVE_SELECTOR) !== null;
}

let installed = false;

/** 在应用启动时安装一次；重复调用无副作用。返回卸载函数（测试用）。 */
export function installZoomShield(doc: Document = document): () => void {
  if (installed) return () => undefined;
  installed = true;

  let lastTap: TapPoint | null = null;

  const onGesture = (event: Event): void => {
    if (event.target instanceof Element && event.target.closest(GESTURE_EXEMPT_SELECTOR)) return;
    event.preventDefault();
  };

  const onDoubleClick = (event: MouseEvent): void => {
    if (isZoomShieldExempt(event.target)) return;
    event.preventDefault();
  };

  const onTouchEnd = (event: TouchEvent): void => {
    // 多指抬起不是双击点按，重置避免误判。
    if (event.touches.length > 0 || event.changedTouches.length !== 1) {
      lastTap = null;
      return;
    }
    const touch = event.changedTouches[0]!;
    const current: TapPoint = { time: performance.now(), x: touch.clientX, y: touch.clientY };
    if (isDoubleTap(lastTap, current) && !isZoomShieldExempt(event.target)) {
      event.preventDefault();
      lastTap = null;
      return;
    }
    lastTap = current;
  };

  const onTouchMove = (event: TouchEvent): void => {
    if (event.touches.length < 2) return;
    if (event.target instanceof Element && event.target.closest(GESTURE_EXEMPT_SELECTOR)) return;
    event.preventDefault();
  };

  doc.addEventListener('gesturestart', onGesture, { passive: false });
  doc.addEventListener('gesturechange', onGesture, { passive: false });
  doc.addEventListener('dblclick', onDoubleClick, { passive: false });
  doc.addEventListener('touchend', onTouchEnd, { passive: false });
  doc.addEventListener('touchmove', onTouchMove, { passive: false });

  return () => {
    installed = false;
    doc.removeEventListener('gesturestart', onGesture);
    doc.removeEventListener('gesturechange', onGesture);
    doc.removeEventListener('dblclick', onDoubleClick);
    doc.removeEventListener('touchend', onTouchEnd);
    doc.removeEventListener('touchmove', onTouchMove);
  };
}
