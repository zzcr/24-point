<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import {
  IMAGE_VIEWER_MIN_SCALE,
  clampImageViewerTransform,
  initialImageViewerTransform,
  panImageViewerTransform,
  pinchImageViewerTransform,
  type ImageViewerBounds,
  type ImageViewerPoint,
  type ImageViewerTransform,
} from '@/core/imageViewerZoom';
import { useImageViewer } from '@/composables/useImageViewer';
import { useFocusTrap } from '@/composables/useFocusTrap';
import { useOverlayLayer } from '@/composables/useOverlayLayer';

const { isOpen, items, activeIndex, activeItem, close, next, prev, returnFocus } = useImageViewer();
const overlayZIndex = useOverlayLayer(isOpen).zIndex;
const closeButton = ref<HTMLButtonElement | null>(null);
const shellRef = ref<HTMLElement | null>(null);
const stageCanvas = ref<HTMLDivElement | null>(null);
const viewerImage = ref<HTMLImageElement | null>(null);
const scale = ref(IMAGE_VIEWER_MIN_SCALE);
const translateX = ref(0);
const translateY = ref(0);
const isGesturing = ref(false);

interface PinchGesture {
  startTransform: ImageViewerTransform;
  startA: ImageViewerPoint;
  startB: ImageViewerPoint;
}

interface PanGesture {
  startTransform: ImageViewerTransform;
  startPoint: ImageViewerPoint;
}

const activePointers = new Map<number, ImageViewerPoint>();
let pinchGesture: PinchGesture | null = null;
let panGesture: PanGesture | null = null;

const imageStyle = computed(() => ({
  transform: `translate3d(${translateX.value}px, ${translateY.value}px, 0) scale(${scale.value})`,
}));

function currentTransform(): ImageViewerTransform {
  return {
    scale: scale.value,
    translateX: translateX.value,
    translateY: translateY.value,
  };
}

function applyTransform(transform: ImageViewerTransform): void {
  scale.value = transform.scale;
  translateX.value = transform.translateX;
  translateY.value = transform.translateY;
}

function currentBounds(): ImageViewerBounds {
  return {
    imageWidth: viewerImage.value?.offsetWidth ?? 0,
    imageHeight: viewerImage.value?.offsetHeight ?? 0,
    viewportWidth: stageCanvas.value?.offsetWidth ?? 0,
    viewportHeight: stageCanvas.value?.offsetHeight ?? 0,
  };
}

function toViewportPoint(event: PointerEvent): ImageViewerPoint | null {
  const canvas = stageCanvas.value;
  if (!canvas) return null;

  const rect = canvas.getBoundingClientRect();
  return {
    x: event.clientX - (rect.left + rect.width / 2),
    y: event.clientY - (rect.top + rect.height / 2),
  };
}

function pointPair(points: ImageViewerPoint[]): [ImageViewerPoint, ImageViewerPoint] | null {
  if (points.length < 2) return null;

  const [first, second] = points;
  if (!first || !second) return null;
  return [first, second];
}

function firstPoint(points: ImageViewerPoint[]): ImageViewerPoint | null {
  return points[0] ?? null;
}

function clearGestures(): void {
  activePointers.clear();
  pinchGesture = null;
  panGesture = null;
  isGesturing.value = false;
}

function resetZoom(): void {
  clearGestures();
  applyTransform(initialImageViewerTransform());
}

function clampCurrentZoom(): void {
  applyTransform(clampImageViewerTransform(currentTransform(), currentBounds()));
}

function handlePointerDown(event: PointerEvent): void {
  if (event.button !== 0) return;

  const point = toViewportPoint(event);
  if (!point) return;

  event.preventDefault();
  try {
    stageCanvas.value?.setPointerCapture(event.pointerId);
  } catch {
    // Pointer capture is best-effort; pointerup still cleans up the gesture.
  }

  activePointers.set(event.pointerId, point);
  isGesturing.value = true;

  if (activePointers.size >= 2) {
    const pair = pointPair([...activePointers.values()]);
    if (pair) {
      pinchGesture = { startTransform: currentTransform(), startA: pair[0], startB: pair[1] };
      return;
    }
  }

  pinchGesture = null;
  panGesture = { startTransform: currentTransform(), startPoint: point };
}

function handlePointerMove(event: PointerEvent): void {
  if (!activePointers.has(event.pointerId)) return;

  const point = toViewportPoint(event);
  if (!point) return;

  event.preventDefault();
  activePointers.set(event.pointerId, point);

  const points = [...activePointers.values()];
  if (pinchGesture && points.length >= 2) {
    const pair = pointPair(points);
    if (pair) {
      applyTransform(
        pinchImageViewerTransform(
          pinchGesture.startTransform,
          pinchGesture.startA,
          pinchGesture.startB,
          pair[0],
          pair[1],
          currentBounds(),
        ),
      );
      return;
    }
  }

  if (panGesture && points.length === 1) {
    applyTransform(panImageViewerTransform(panGesture.startTransform, panGesture.startPoint, point, currentBounds()));
  }
}

function handlePointerEnd(event: PointerEvent): void {
  if (!activePointers.has(event.pointerId)) return;

  event.preventDefault();
  try {
    if (stageCanvas.value?.hasPointerCapture(event.pointerId)) {
      stageCanvas.value.releasePointerCapture(event.pointerId);
    }
  } catch {
    // The pointer may already be released by the browser.
  }

  activePointers.delete(event.pointerId);
  const points = [...activePointers.values()];
  pinchGesture = null;

  if (points.length >= 2) {
    const pair = pointPair(points);
    if (pair) {
      pinchGesture = { startTransform: currentTransform(), startA: pair[0], startB: pair[1] };
      return;
    }
  }

  if (points.length === 1) {
    const point = firstPoint(points);
    if (point) {
      panGesture = { startTransform: currentTransform(), startPoint: point };
      return;
    }
  }

  panGesture = null;
  isGesturing.value = false;
}

function closeViewer(): void {
  close();
}

// Tab 在查看器内循环；Esc 保留本组件自己的捕获阶段处理（同时管方向键翻页）。
useFocusTrap(shellRef, isOpen, closeViewer, { handleEscape: false });

function handleKeydown(event: KeyboardEvent): void {
  if (!isOpen.value) return;

  if (event.key === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    closeViewer();
    return;
  }

  if (event.key === 'ArrowRight') {
    event.preventDefault();
    event.stopPropagation();
    next();
    return;
  }

  if (event.key === 'ArrowLeft') {
    event.preventDefault();
    event.stopPropagation();
    prev();
  }
}

watch(
  () => isOpen.value,
  async (isOpen) => {
    await nextTick();
    if (isOpen) {
      closeButton.value?.focus();
      return;
    }
    returnFocus();
  },
);

watch([isOpen, activeIndex, () => activeItem.value?.id], () => {
  resetZoom();
});

onMounted(() => {
  window.addEventListener('keydown', handleKeydown, { capture: true });
  window.addEventListener('resize', clampCurrentZoom);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown, { capture: true });
  window.removeEventListener('resize', clampCurrentZoom);
  clearGestures();
});
</script>

<template>
  <Teleport to="body">
    <Transition name="image-viewer">
      <div
        v-if="isOpen && activeItem"
        class="image-viewer-backdrop"
        :style="{ '--overlay-z-index': overlayZIndex }"
        @click.self="closeViewer"
      >
        <section ref="shellRef" class="image-viewer-shell" role="dialog" aria-modal="true" aria-label="图片查看器">
          <header class="image-viewer-head">
            <div class="image-viewer-copy">
              <h2>{{ activeItem.title }}</h2>
              <p v-if="activeItem.caption">{{ activeItem.caption }}</p>
            </div>
            <button
              ref="closeButton"
              class="image-viewer-icon-btn"
              type="button"
              aria-label="关闭图片查看器"
              title="关闭图片查看器"
              @click="closeViewer"
            >
              <ControlIconSvg name="close" :size="20" />
            </button>
          </header>

          <div class="image-viewer-stage">
            <div
              ref="stageCanvas"
              class="image-viewer-canvas"
              @pointerdown="handlePointerDown"
              @pointermove="handlePointerMove"
              @pointerup="handlePointerEnd"
              @pointercancel="handlePointerEnd"
            >
              <img
                ref="viewerImage"
                v-img-fade
                class="image-viewer-image"
                :class="{ 'is-gesturing': isGesturing }"
                :style="imageStyle"
                :src="activeItem.src"
                :alt="activeItem.title"
                decoding="async"
                draggable="false"
                @load="clampCurrentZoom"
              />
            </div>
            <template v-if="items.length > 1">
              <button
                class="image-viewer-nav prev"
                type="button"
                aria-label="查看上一张图片"
                title="查看上一张图片"
                @click="prev()"
              >
                <ControlIconSvg name="chevron-left" :size="20" />
              </button>
              <button
                class="image-viewer-nav next"
                type="button"
                aria-label="查看下一张图片"
                title="查看下一张图片"
                @click="next()"
              >
                <ControlIconSvg name="chevron-right" :size="20" />
              </button>
            </template>
          </div>

          <footer class="image-viewer-foot">
            <span class="image-viewer-count" aria-live="polite"> {{ activeIndex + 1 }} / {{ items.length }} </span>
            <button
              v-if="scale > IMAGE_VIEWER_MIN_SCALE"
              class="image-viewer-reset"
              type="button"
              aria-label="恢复原始大小"
              title="恢复原始大小"
              @click="resetZoom"
            >
              <ControlIconSvg name="refresh" :size="20" />
            </button>
          </footer>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.image-viewer-backdrop {
  position: fixed;
  inset: 0;
  z-index: var(--overlay-z-index, 120);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--ss-space-4);
  background: rgba(4, 7, 20, 0.88);
  backdrop-filter: blur(10px);
}

.image-viewer-shell {
  width: min(1080px, 100%);
  height: min(82dvh, 760px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: var(--ss-radius-2xl);
  border: 1.5px solid rgba(125, 211, 252, 0.32);
  background: rgba(9, 14, 38, 0.96);
  box-shadow: var(--shadow-glass);
}

.image-viewer-head {
  min-height: 72px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ss-space-3);
  padding: var(--ss-space-3) var(--ss-space-4);
  border-bottom: 1px solid rgba(148, 163, 184, 0.18);
}

.image-viewer-copy {
  min-width: 0;
}

.image-viewer-copy h2 {
  margin: 0;
  font-size: var(--ss-font-size-lg);
  font-weight: 900;
  color: var(--text-primary);
}

.image-viewer-copy p {
  margin: var(--ss-space-1) 0 0;
  font-size: var(--ss-font-size-sm);
  line-height: var(--ss-leading-snug);
  color: var(--text-secondary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.image-viewer-icon-btn,
.image-viewer-nav,
.image-viewer-reset {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  border-radius: var(--ss-radius-pill);
  color: #ffffff;
  border: 1.5px solid rgba(255, 255, 255, 0.26);
  background: rgba(15, 23, 62, 0.82);
  transition:
    transform var(--transition-fast),
    border-color var(--transition-fast),
    background var(--transition-fast);
}

.image-viewer-icon-btn:hover,
.image-viewer-nav:hover,
.image-viewer-reset:hover {
  transform: translateY(-1px);
  border-color: var(--accent-cyan);
  background: var(--surface-option-active);
}

.image-viewer-stage {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--ss-space-4);
  background: radial-gradient(circle at 50% 45%, rgba(56, 189, 248, 0.08), transparent 68%), #060a20;
}

.image-viewer-canvas {
  position: relative;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  touch-action: none;
}

.image-viewer-image {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  user-select: none;
  -webkit-user-drag: none;
  transition: transform 140ms ease;
  will-change: transform;
}

.image-viewer-image.is-gesturing {
  transition: none;
  cursor: grabbing;
}

.image-viewer-nav {
  position: absolute;
  top: 50%;
  translate: 0 -50%;
}

.image-viewer-nav.prev {
  left: 16px;
}

.image-viewer-nav.next {
  right: 16px;
}

.image-viewer-foot {
  min-height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--ss-space-3);
  padding: var(--ss-space-2) var(--ss-space-4) calc(var(--ss-space-2) + env(safe-area-inset-bottom, 0));
  font-size: var(--ss-font-size-sm);
  font-weight: 900;
  color: var(--text-muted);
  border-top: 1px solid rgba(148, 163, 184, 0.18);
  font-variant-numeric: tabular-nums;
}

.image-viewer-count {
  min-width: 0;
}

.image-viewer-enter-active,
.image-viewer-leave-active {
  transition:
    opacity 180ms ease,
    transform 180ms ease;
}

.image-viewer-enter-from,
.image-viewer-leave-to {
  opacity: 0;
  transform: scale(0.98);
}

body.eye-care-mode .image-viewer-backdrop {
  background: rgba(25, 36, 28, 0.9);
}

body.eye-care-mode .image-viewer-shell {
  border-color: rgba(94, 132, 102, 0.35);
  background: rgba(248, 250, 241, 0.97);
}

body.eye-care-mode .image-viewer-icon-btn,
body.eye-care-mode .image-viewer-nav,
body.eye-care-mode .image-viewer-reset {
  color: var(--text-primary);
  border-color: rgba(47, 133, 90, 0.32);
  background: rgba(213, 229, 205, 0.92);
}

body.reduced-motion .image-viewer-enter-active,
body.reduced-motion .image-viewer-leave-active,
body.reduced-motion .image-viewer-icon-btn,
body.reduced-motion .image-viewer-nav,
body.reduced-motion .image-viewer-reset,
body.reduced-motion .image-viewer-image {
  transition: none;
  transform: none;
}

@media (max-width: 640px) {
  .image-viewer-backdrop {
    padding: 0;
  }

  .image-viewer-shell {
    width: 100%;
    height: 100dvh;
    border-radius: 0;
    border-left: none;
    border-right: none;
    border-bottom: none;
  }

  .image-viewer-head {
    padding-top: calc(var(--ss-space-3) + env(safe-area-inset-top, 0));
  }

  .image-viewer-copy h2 {
    font-size: var(--ss-font-size-base);
  }

  .image-viewer-copy p {
    -webkit-line-clamp: 1;
  }

  .image-viewer-stage {
    padding: var(--ss-space-2) 58px; /* visual-tokens-allow: 图片查看器左右导航钮避让物理宽度 */
  }

  .image-viewer-nav.prev {
    left: 8px;
  }

  .image-viewer-nav.next {
    right: 8px;
  }
}
</style>
