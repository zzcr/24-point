import { onScopeDispose, ref, toValue, watch, type MaybeRefOrGetter } from 'vue';

const DEFAULT_BASE_Z_INDEX = 120;
const DEFAULT_Z_INDEX_STEP = 10;

export interface OverlayLayerManager {
  reserve: () => number;
  release: () => void;
  readonly activeCount: number;
}

export function createOverlayLayerManager(
  baseZIndex = DEFAULT_BASE_Z_INDEX,
  zIndexStep = DEFAULT_Z_INDEX_STEP,
): OverlayLayerManager {
  let sequence = 0;
  let activeCount = 0;

  return {
    reserve() {
      sequence += 1;
      activeCount += 1;
      return baseZIndex + (sequence - 1) * zIndexStep;
    },
    release() {
      activeCount = Math.max(0, activeCount - 1);
    },
    get activeCount() {
      return activeCount;
    },
  };
}

const appOverlayLayerManager = createOverlayLayerManager();

export function useOverlayLayer(
  active: MaybeRefOrGetter<boolean>,
  manager: OverlayLayerManager = appOverlayLayerManager,
) {
  const zIndex = ref(DEFAULT_BASE_Z_INDEX);
  let reserved = false;

  function release() {
    if (!reserved) return;
    manager.release();
    reserved = false;
  }

  watch(
    () => toValue(active),
    (isOpen) => {
      if (isOpen) {
        release();
        zIndex.value = manager.reserve();
        reserved = true;
        return;
      }
      release();
    },
    { immediate: true, flush: 'sync' },
  );

  onScopeDispose(release);

  return { zIndex };
}
