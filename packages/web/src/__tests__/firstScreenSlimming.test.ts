import { describe, expect, it } from 'vitest';
import { imageSrcSet, preferredImageSrc } from '@/utils/responsiveImage';
import { IDLE_PREFETCH_KEYS } from '@/router/prefetch';

describe('responsiveImage', () => {
  it('maps the three near-1MB world photos to WebP variants with srcset', () => {
    for (const src of [
      './images/world/pacific.jpg',
      './images/world/qinghai_tibet.jpg',
      './images/world/everest.jpg',
    ]) {
      expect(preferredImageSrc(src)).toBe(src.replace('.jpg', '-800.webp'));
      expect(imageSrcSet(src)).toBe(`${src.replace('.jpg', '-400.webp')} 400w, ${src.replace('.jpg', '-800.webp')} 800w`);
    }
  });

  it('leaves other images untouched', () => {
    expect(preferredImageSrc('./images/world/amazon.jpg')).toBe('./images/world/amazon-800.webp');
    expect(imageSrcSet('./images/world/amazon.jpg')).toContain('amazon-400.webp 400w');
    expect(preferredImageSrc('./images/earth/earth_day.jpg')).toBe('./images/earth/earth_day.jpg');
    expect(imageSrcSet('./images/earth/earth_day.jpg')).toBeUndefined();
  });
});

describe('idle prefetch', () => {
  it('idle 预取覆盖全部路由含七学科/历史地图/生活小剧场（离线三批补齐）', () => {
    expect([...IDLE_PREFETCH_KEYS]).toEqual([
      'subject', 'math24', 'games', 'puzzles', 'life-theatre', 'arcade-play', 'puzzle-play',
      'game', 'quiz', 'summary', 'science', 'world', 'cosmos', 'history-map', 'me', 'archive',
      'login', 'privacy',
    ]);
  });
});
