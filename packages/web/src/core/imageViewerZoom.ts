export interface ImageViewerTransform {
  scale: number;
  translateX: number;
  translateY: number;
}

export interface ImageViewerPoint {
  x: number;
  y: number;
}

export interface ImageViewerBounds {
  imageWidth: number;
  imageHeight: number;
  viewportWidth: number;
  viewportHeight: number;
}

export const IMAGE_VIEWER_MIN_SCALE = 1;
export const IMAGE_VIEWER_MAX_SCALE = 5;

function finiteNumber(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function positiveSize(value: number): number {
  return finiteNumber(value, 0) > 0 ? value : 0;
}

function clampScale(scale: number): number {
  return Math.min(
    IMAGE_VIEWER_MAX_SCALE,
    Math.max(IMAGE_VIEWER_MIN_SCALE, finiteNumber(scale, IMAGE_VIEWER_MIN_SCALE)),
  );
}

function normalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

function distance(a: ImageViewerPoint, b: ImageViewerPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function center(a: ImageViewerPoint, b: ImageViewerPoint): ImageViewerPoint {
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
  };
}

export function initialImageViewerTransform(): ImageViewerTransform {
  return {
    scale: IMAGE_VIEWER_MIN_SCALE,
    translateX: 0,
    translateY: 0,
  };
}

export function clampImageViewerTransform(
  transform: ImageViewerTransform,
  bounds: ImageViewerBounds,
): ImageViewerTransform {
  const scale = clampScale(transform.scale);
  const imageWidth = positiveSize(bounds.imageWidth);
  const imageHeight = positiveSize(bounds.imageHeight);
  const viewportWidth = positiveSize(bounds.viewportWidth);
  const viewportHeight = positiveSize(bounds.viewportHeight);
  const maxTranslateX = Math.max(0, (imageWidth * scale - viewportWidth) / 2);
  const maxTranslateY = Math.max(0, (imageHeight * scale - viewportHeight) / 2);

  return {
    scale,
    translateX: normalizeZero(Math.min(maxTranslateX, Math.max(-maxTranslateX, finiteNumber(transform.translateX, 0)))),
    translateY: normalizeZero(Math.min(maxTranslateY, Math.max(-maxTranslateY, finiteNumber(transform.translateY, 0)))),
  };
}

export function pinchImageViewerTransform(
  startTransform: ImageViewerTransform,
  startA: ImageViewerPoint,
  startB: ImageViewerPoint,
  currentA: ImageViewerPoint,
  currentB: ImageViewerPoint,
  bounds: ImageViewerBounds,
): ImageViewerTransform {
  const start = clampImageViewerTransform(startTransform, bounds);
  const startDistance = distance(startA, startB);
  if (startDistance <= 0) return start;

  const nextScale = clampScale(start.scale * (distance(currentA, currentB) / startDistance));
  const ratio = nextScale / start.scale;
  const pinchCenter = center(currentA, currentB);

  return clampImageViewerTransform(
    {
      scale: nextScale,
      translateX: pinchCenter.x * (1 - ratio) + start.translateX * ratio,
      translateY: pinchCenter.y * (1 - ratio) + start.translateY * ratio,
    },
    bounds,
  );
}

export function panImageViewerTransform(
  startTransform: ImageViewerTransform,
  startPoint: ImageViewerPoint,
  currentPoint: ImageViewerPoint,
  bounds: ImageViewerBounds,
): ImageViewerTransform {
  const start = clampImageViewerTransform(startTransform, bounds);
  if (start.scale <= IMAGE_VIEWER_MIN_SCALE) return start;

  return clampImageViewerTransform(
    {
      scale: start.scale,
      translateX: start.translateX + currentPoint.x - startPoint.x,
      translateY: start.translateY + currentPoint.y - startPoint.y,
    },
    bounds,
  );
}
