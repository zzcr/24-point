import { describe, expect, it } from 'vitest';
import {
  initialImageViewerTransform,
  panImageViewerTransform,
  pinchImageViewerTransform,
  type ImageViewerBounds,
  type ImageViewerPoint,
} from '@/core/imageViewerZoom';

const bounds: ImageViewerBounds = {
  imageWidth: 300,
  imageHeight: 300,
  viewportWidth: 300,
  viewportHeight: 300,
};

describe('图片查看器缩放计算', () => {
  it('双指张开时应该按手指距离放大图片', () => {
    const startA: ImageViewerPoint = { x: -40, y: 0 };
    const startB: ImageViewerPoint = { x: 40, y: 0 };
    const currentA: ImageViewerPoint = { x: -80, y: 0 };
    const currentB: ImageViewerPoint = { x: 80, y: 0 };

    const result = pinchImageViewerTransform(initialImageViewerTransform(), startA, startB, currentA, currentB, bounds);

    expect(result.scale).toBe(2);
    expect(result.translateX).toBe(0);
    expect(result.translateY).toBe(0);
  });

  it('双指缩放应该保持缩放中心稳定并限制最大倍数', () => {
    const startA: ImageViewerPoint = { x: 10, y: -10 };
    const startB: ImageViewerPoint = { x: 90, y: 10 };
    const currentA: ImageViewerPoint = { x: -200, y: -50 };
    const currentB: ImageViewerPoint = { x: 300, y: 50 };

    const result = pinchImageViewerTransform(initialImageViewerTransform(), startA, startB, currentA, currentB, bounds);

    expect(result.scale).toBe(5);
    expect(result.translateX).toBe(-200);
    expect(result.translateY).toBe(0);
  });

  it('放大后单指拖动应该限制在图片可查看范围内', () => {
    const start = { scale: 2, translateX: 0, translateY: 0 };

    const result = panImageViewerTransform(start, { x: 0, y: 0 }, { x: 500, y: -500 }, bounds);

    expect(result.scale).toBe(2);
    expect(result.translateX).toBe(150);
    expect(result.translateY).toBe(-150);
  });

  it('缩小回初始比例时应该同时清零平移', () => {
    const start = { scale: 2, translateX: -50, translateY: 20 };

    const result = pinchImageViewerTransform(
      start,
      { x: -50, y: 0 },
      { x: 50, y: 0 },
      { x: -25, y: 0 },
      { x: 25, y: 0 },
      bounds,
    );

    expect(result.scale).toBe(1);
    expect(result.translateX).toBe(0);
    expect(result.translateY).toBe(0);
  });

  it('异常的双指距离不应该产生缩放', () => {
    const start = initialImageViewerTransform();

    const result = pinchImageViewerTransform(
      start,
      { x: 0, y: 0 },
      { x: 0, y: 0 },
      { x: 20, y: 0 },
      { x: 40, y: 0 },
      bounds,
    );

    expect(result).toEqual(start);
  });
});
