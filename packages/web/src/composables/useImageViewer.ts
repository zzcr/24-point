import { computed, reactive } from 'vue';

export interface ImageViewerSource {
  src: string;
  title: string;
  caption?: string;
}

export interface ImageViewerItem extends ImageViewerSource {
  id: string;
}

interface ImageViewerState {
  isOpen: boolean;
  items: ImageViewerItem[];
  activeIndex: number;
}

export interface ImageViewerRegistry {
  readonly state: ImageViewerState;
  register: (element: HTMLImageElement, source: ImageViewerSource) => void;
  unregister: (element: HTMLImageElement) => void;
  open: (element: HTMLImageElement) => boolean;
  close: () => void;
  next: () => void;
  prev: () => void;
  returnFocus: () => void;
}

export function createImageViewerRegistry(): ImageViewerRegistry {
  const state = reactive<ImageViewerState>({
    isOpen: false,
    items: [],
    activeIndex: 0,
  });
  const elementIds = new Map<HTMLImageElement, string>();
  let sequence = 0;
  let activeTrigger: HTMLImageElement | null = null;

  function register(element: HTMLImageElement, source: ImageViewerSource): void {
    const existingId = elementIds.get(element);
    const item: ImageViewerItem = {
      id: existingId ?? `image-viewer-${++sequence}`,
      src: source.src,
      title: source.title,
      caption: source.caption,
    };

    if (existingId) {
      const index = state.items.findIndex((candidate) => candidate.id === existingId);
      if (index >= 0) state.items[index] = item;
      else state.items.push(item);
      return;
    }

    elementIds.set(element, item.id);
    state.items.push(item);
  }

  function unregister(element: HTMLImageElement): void {
    const id = elementIds.get(element);
    if (!id) return;

    const index = state.items.findIndex((candidate) => candidate.id === id);
    elementIds.delete(element);
    if (index < 0) return;

    state.items.splice(index, 1);
    if (state.items.length === 0) {
      state.activeIndex = 0;
      state.isOpen = false;
      return;
    }

    if (index < state.activeIndex) {
      state.activeIndex -= 1;
    } else if (index === state.activeIndex) {
      state.activeIndex = Math.min(state.activeIndex, state.items.length - 1);
    }
  }

  function open(element: HTMLImageElement): boolean {
    const id = elementIds.get(element);
    if (!id) return false;

    const index = state.items.findIndex((candidate) => candidate.id === id);
    if (index < 0) return false;

    activeTrigger = element;
    state.activeIndex = index;
    state.isOpen = true;
    return true;
  }

  function close(): void {
    state.isOpen = false;
  }

  function next(): void {
    if (state.items.length < 2) return;
    state.activeIndex = (state.activeIndex + 1) % state.items.length;
  }

  function prev(): void {
    if (state.items.length < 2) return;
    state.activeIndex = (state.activeIndex - 1 + state.items.length) % state.items.length;
  }

  function returnFocus(): void {
    const element = activeTrigger;
    activeTrigger = null;
    if (element && typeof element.focus === 'function') element.focus();
  }

  return {
    state,
    register,
    unregister,
    open,
    close,
    next,
    prev,
    returnFocus,
  };
}

const appImageViewerRegistry = createImageViewerRegistry();

export function useImageViewer() {
  return {
    isOpen: computed(() => appImageViewerRegistry.state.isOpen),
    items: computed(() => appImageViewerRegistry.state.items),
    activeIndex: computed(() => appImageViewerRegistry.state.activeIndex),
    activeItem: computed(() => appImageViewerRegistry.state.items[appImageViewerRegistry.state.activeIndex] ?? null),
    close: appImageViewerRegistry.close,
    next: appImageViewerRegistry.next,
    prev: appImageViewerRegistry.prev,
    returnFocus: appImageViewerRegistry.returnFocus,
  };
}

export { appImageViewerRegistry };
