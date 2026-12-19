import type { Directive } from 'vue';

interface FadeHandlers {
  onLoad: () => void;
  onError: () => void;
}

const handlers = new WeakMap<HTMLImageElement, FadeHandlers>();

function frameOf(el: HTMLImageElement): HTMLElement | null {
  return el.parentElement;
}

function markLoaded(el: HTMLImageElement): void {
  el.classList.remove('img-fade-loading');
  el.classList.add('img-fade-loaded');
  frameOf(el)?.classList.remove('img-fade-loading');
}

function markError(el: HTMLImageElement): void {
  markLoaded(el);
  frameOf(el)?.classList.add('img-fade-error');
}

function markLoading(el: HTMLImageElement): void {
  el.classList.add('img-fade-loading');
  el.classList.remove('img-fade-loaded');
  const frame = frameOf(el);
  frame?.classList.remove('img-fade-error');
  frame?.classList.add('img-fade-frame', 'img-fade-loading');
}

function isLoaded(el: HTMLImageElement): boolean {
  return el.complete && el.naturalWidth > 0;
}

/**
 * Keeps the image's frame occupied while loading and fades the picture in
 * afterwards, so the page never jumps when a photo finishes decoding.
 */
export const vImgFade: Directive<HTMLImageElement> = {
  mounted(el) {
    el.classList.add('img-fade');
    frameOf(el)?.classList.add('img-fade-frame');
    el.dataset.fadeSrc = el.getAttribute('src') ?? '';

    const onLoad = () => markLoaded(el);
    const onError = () => markError(el);
    handlers.set(el, { onLoad, onError });
    el.addEventListener('load', onLoad);
    el.addEventListener('error', onError);

    if (isLoaded(el)) {
      requestAnimationFrame(() => markLoaded(el));
    } else {
      markLoading(el);
    }
  },
  updated(el) {
    const src = el.getAttribute('src') ?? '';
    if (src === el.dataset.fadeSrc) return;
    el.dataset.fadeSrc = src;

    if (isLoaded(el)) {
      markLoaded(el);
    } else {
      markLoading(el);
    }
  },
  unmounted(el) {
    const current = handlers.get(el);
    if (!current) return;
    el.removeEventListener('load', current.onLoad);
    el.removeEventListener('error', current.onError);
    handlers.delete(el);
  },
};
