import { describe, expect, it } from 'vitest';
import { findNearestHit, hitRadius, MIN_HIT_RADIUS_PX } from '@/infrastructure/canvas/hitTest';

describe('科普 3D 热点命中保底', () => {
  it('小标记的命中半径保底 22px（等效 44px 触控目标）', () => {
    expect(MIN_HIT_RADIUS_PX).toBe(22);
    expect(hitRadius(7.5)).toBe(22); // 世界地标 pin
    expect(hitRadius(4.5)).toBe(22); // 宇宙小行星
    expect(hitRadius(9)).toBe(22);
  });

  it('大标记保留视觉半径加余量', () => {
    expect(hitRadius(23)).toBe(35); // 太阳
    expect(hitRadius(11)).toBe(23); // 选中地标
  });

  it('21px 内的点选能命中小标记，23px 外不命中', () => {
    const markers = [{ id: 'mercury', x: 100, y: 100, r: 4.5 }];
    expect(findNearestHit(markers, 121, 100)?.id).toBe('mercury');
    expect(findNearestHit(markers, 100, 79)?.id).toBe('mercury');
    expect(findNearestHit(markers, 123, 100)).toBeNull();
  });

  it('多个标记重叠时取距离最近的，避免误选邻居', () => {
    const markers = [
      { id: 'sun', x: 100, y: 100, r: 23 },
      { id: 'mercury', x: 140, y: 100, r: 4.5 },
    ];
    expect(findNearestHit(markers, 136, 100)?.id).toBe('mercury');
    expect(findNearestHit(markers, 104, 100)?.id).toBe('sun');
  });
});
