import type { TriPoint } from '@/data/puzzles/figures';

/** 将点集转换为 SVG points 属性值。 */
export function pointsAttr(points: TriPoint[]): string {
  return points.map((point) => `${point.x},${point.y}`).join(' ');
}
