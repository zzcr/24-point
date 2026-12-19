/**
 * Shared canvas hotspot hit-testing for the science stages.
 *
 * Visual markers stay small and pretty, but the touch target never drops
 * below a 22px radius (44px diameter) so kids can actually tap them.
 */
export const MIN_HIT_RADIUS_PX = 22;

/** Effective hit radius for a marker drawn with the given visual radius. */
export function hitRadius(visualRadius: number, slackPx = 12): number {
  return Math.max(MIN_HIT_RADIUS_PX, visualRadius + slackPx);
}

export interface HitPoint {
  x: number;
  y: number;
  r: number;
}

/** Nearest marker whose floored hit radius contains the point, or null. */
export function findNearestHit<T extends HitPoint>(markers: readonly T[], x: number, y: number, slackPx = 12): T | null {
  let best: T | null = null;
  let bestDist = Infinity;
  for (const marker of markers) {
    const dist = Math.hypot(x - marker.x, y - marker.y);
    if (dist <= hitRadius(marker.r, slackPx) && dist < bestDist) {
      bestDist = dist;
      best = marker;
    }
  }
  return best;
}

/**
 * Shrinks a canvas font until the text fits maxWidth (never below minPx),
 * so bottom hint bars are never clipped on narrow screens.
 * Returns the font string to assign to ctx.font.
 */
export function fitCanvasFont(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  weight: number,
  startPx: number,
  minPx = 10,
): string {
  let px = startPx;
  const family = '"PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.font = `${weight} ${px}px ${family}`;
  while (px > minPx && ctx.measureText(text).width > maxWidth) {
    px -= 0.5;
    ctx.font = `${weight} ${px}px ${family}`;
  }
  return ctx.font;
}
