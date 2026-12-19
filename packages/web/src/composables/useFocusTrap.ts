import { nextTick, onScopeDispose, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue';

/**
 * 弹窗焦点管理（第二批第 14 项：无障碍补齐）：
 * 打开时把焦点移进弹窗、Tab 在弹窗内循环、Esc 关闭、关闭后把焦点还给打开前聚焦的元素。
 * Esc 由弹窗容器上的 keydown 处理并 stopPropagation，避免窗口级的 Esc 处理重复关闭。
 */

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

export interface FocusTrapOptions {
  /**
   * 是否由 trap 接管 Esc。默认 true。
   * 弹窗已有自己的 Esc 处理（例如图片查看器在捕获阶段处理 Esc/方向键）时设为 false，
   * trap 只做 Tab 循环，不重复关弹窗。
   */
  handleEscape?: boolean;
}

export function useFocusTrap(
  containerRef: Ref<HTMLElement | null>,
  isOpen: MaybeRefOrGetter<boolean>,
  onEscape: () => void,
  options: FocusTrapOptions = {},
): void {
  const { handleEscape = true } = options;
  let lastFocused: Element | null = null;
  let active = false;

  function focusableItems(): HTMLElement[] {
    const container = containerRef.value;
    if (!container) return [];
    return [...container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)].filter(
      (el) => el.getClientRects().length > 0,
    );
  }

  function restoreFocus(): void {
    if (lastFocused instanceof HTMLElement && document.contains(lastFocused)) {
      lastFocused.focus();
    }
    lastFocused = null;
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape' && handleEscape) {
      event.preventDefault();
      event.stopPropagation();
      onEscape();
      return;
    }
    if (event.key !== 'Tab') return;
    const items = focusableItems();
    if (items.length === 0) {
      event.preventDefault();
      return;
    }
    const first = items[0]!;
    const last = items[items.length - 1]!;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  watch(
    () => toValue(isOpen),
    async (open) => {
      if (open) {
        lastFocused = document.activeElement;
        active = true;
        await nextTick();
        const container = containerRef.value;
        container?.addEventListener('keydown', onKeyDown);
        // 打开时聚焦弹窗内第一个可聚焦元素（通常是关闭按钮）；
        // 若焦点已在弹窗内（例如用鼠标点开后焦点落在触发按钮上又被移入），不重复抢焦点。
        if (container && !container.contains(document.activeElement)) {
          focusableItems()[0]?.focus();
        }
      } else {
        active = false;
        containerRef.value?.removeEventListener('keydown', onKeyDown);
        restoreFocus();
      }
    },
    { immediate: true, flush: 'post' },
  );

  onScopeDispose(() => {
    containerRef.value?.removeEventListener('keydown', onKeyDown);
    // 弹窗随组件卸载而关闭时（如个人中心随 modal 切换卸载），焦点也要还回去。
    if (active) restoreFocus();
  });
}
