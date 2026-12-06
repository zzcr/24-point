import { describe, expect, it } from 'vitest';
import { effectScope, ref } from 'vue';
import { createOverlayLayerManager, useOverlayLayer } from '../composables/useOverlayLayer';

describe('弹窗层级管理', () => {
  it('后打开的弹窗层级更高', () => {
    const manager = createOverlayLayerManager();
    const firstOpen = ref(false);
    const secondOpen = ref(false);

    const scope = effectScope();
    const first = scope.run(() => useOverlayLayer(firstOpen, manager));
    const second = scope.run(() => useOverlayLayer(secondOpen, manager));
    if (!first || !second) throw new Error('layer was not created');

    firstOpen.value = true;
    secondOpen.value = true;

    expect(first.zIndex.value).toBe(120);
    expect(second.zIndex.value).toBeGreaterThan(first.zIndex.value);
    expect(manager.activeCount).toBe(2);

    scope.stop();
    expect(manager.activeCount).toBe(0);
  });

  it('关闭后重新打开会领取新的更高层级', () => {
    const manager = createOverlayLayerManager();
    const open = ref(false);

    const scope = effectScope();
    const layer = scope.run(() => useOverlayLayer(open, manager));
    if (!layer) throw new Error('layer was not created');

    open.value = true;
    const firstZIndex = layer.zIndex.value;

    open.value = false;
    expect(manager.activeCount).toBe(0);
    expect(layer.zIndex.value).toBe(firstZIndex);

    open.value = true;
    expect(layer.zIndex.value).toBeGreaterThan(firstZIndex);
    expect(manager.activeCount).toBe(1);

    scope.stop();
    expect(manager.activeCount).toBe(0);
  });
});
