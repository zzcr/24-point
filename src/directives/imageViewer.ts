import type { Directive, DirectiveBinding } from 'vue';
import { appImageViewerRegistry, type ImageViewerSource } from '@/composables/useImageViewer';

export interface ImageViewerBinding {
  title?: string;
  caption?: string;
}

interface ViewerHandlers {
  click: (event: MouseEvent) => void;
  keydown: (event: KeyboardEvent) => void;
}

const handlers = new WeakMap<HTMLImageElement, ViewerHandlers>();

function readSource(
  element: HTMLImageElement,
  binding: DirectiveBinding<ImageViewerBinding | undefined>,
): ImageViewerSource {
  const value = binding.value ?? {};
  return {
    src: element.getAttribute('src') ?? '',
    title: value.title || element.getAttribute('alt') || '图片',
    caption: value.caption,
  };
}

function updateAccessibility(element: HTMLImageElement, source: ImageViewerSource): void {
  element.classList.add('image-viewer-target');
  element.setAttribute('role', 'button');
  element.setAttribute('tabindex', '0');
  element.setAttribute('aria-label', `查看大图：${source.title}`);
  element.setAttribute('title', `查看大图：${source.title}`);
}

function openViewer(element: HTMLImageElement, event: Event): void {
  event.preventDefault();
  event.stopPropagation();
  appImageViewerRegistry.open(element);
}

export const vImageViewer: Directive<HTMLImageElement, ImageViewerBinding | undefined> = {
  mounted(element, binding) {
    const source = readSource(element, binding);
    appImageViewerRegistry.register(element, source);
    updateAccessibility(element, source);

    const click = (event: MouseEvent) => openViewer(element, event);
    const keydown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') return;
      openViewer(element, event);
    };

    handlers.set(element, { click, keydown });
    element.addEventListener('click', click);
    element.addEventListener('keydown', keydown);
  },
  updated(element, binding) {
    const source = readSource(element, binding);
    appImageViewerRegistry.register(element, source);
    updateAccessibility(element, source);
  },
  unmounted(element) {
    const current = handlers.get(element);
    if (current) {
      element.removeEventListener('click', current.click);
      element.removeEventListener('keydown', current.keydown);
      handlers.delete(element);
    }
    appImageViewerRegistry.unregister(element);
  },
};
