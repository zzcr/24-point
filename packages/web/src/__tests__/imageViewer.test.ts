import { describe, expect, it } from 'vitest';
import { createImageViewerRegistry } from '@/composables/useImageViewer';

function fakeImage(): HTMLImageElement {
  return {} as HTMLImageElement;
}

describe('全局图片查看器', () => {
  it('当打开已注册图片时，应该显示该图片并进入查看状态', () => {
    const registry = createImageViewerRegistry();
    const image = fakeImage();

    registry.register(image, { src: '/images/world/everest.jpg', title: '珠穆朗玛峰' });

    expect(registry.state.isOpen).toBe(false);
    expect(registry.open(image)).toBe(true);
    expect(registry.state.isOpen).toBe(true);
    expect(registry.state.items).toHaveLength(1);
    expect(registry.state.items[0]).toMatchObject({
      src: '/images/world/everest.jpg',
      title: '珠穆朗玛峰',
    });
  });

  it('当查看器存在多张图片时，应该支持循环切换', () => {
    const registry = createImageViewerRegistry();
    const first = fakeImage();
    const second = fakeImage();
    const third = fakeImage();

    registry.register(first, { src: 'first.jpg', title: '第一张' });
    registry.register(second, { src: 'second.jpg', title: '第二张' });
    registry.register(third, { src: 'third.jpg', title: '第三张' });
    registry.open(second);

    registry.next();
    expect(registry.state.items[registry.state.activeIndex]).toMatchObject({ src: 'third.jpg' });

    registry.next();
    expect(registry.state.items[registry.state.activeIndex]).toMatchObject({ src: 'first.jpg' });

    registry.prev();
    expect(registry.state.items[registry.state.activeIndex]).toMatchObject({ src: 'third.jpg' });
  });

  it('当当前图片被卸载时，应该保持在可用图片上', () => {
    const registry = createImageViewerRegistry();
    const first = fakeImage();
    const second = fakeImage();

    registry.register(first, { src: 'first.jpg', title: '第一张' });
    registry.register(second, { src: 'second.jpg', title: '第二张' });
    registry.open(second);

    registry.unregister(first);

    expect(registry.state.items).toHaveLength(1);
    expect(registry.state.isOpen).toBe(true);
    expect(registry.state.items[registry.state.activeIndex]).toMatchObject({ src: 'second.jpg' });

    registry.unregister(second);
    expect(registry.state.items).toHaveLength(0);
    expect(registry.state.isOpen).toBe(false);
    expect(registry.state.activeIndex).toBe(0);
  });

  it('当打开未注册图片时，应该不改变查看器状态', () => {
    const registry = createImageViewerRegistry();

    expect(registry.open(fakeImage())).toBe(false);
    expect(registry.state.isOpen).toBe(false);
  });
});
