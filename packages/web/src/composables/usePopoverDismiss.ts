import { onScopeDispose, toValue, watch, type MaybeRefOrGetter } from 'vue';

export interface PopoverDismissOptions {
  /**
   * 视为「气泡内部」的一个或多个元素（通常包含触发按钮与气泡容器，或共同包裹容器）。
   * 点击落在任一元素内部时不会触发关闭。
   */
  inside: MaybeRefOrGetter<HTMLElement | null> | Array<MaybeRefOrGetter<HTMLElement | null>>;
  /** 按 Esc 关闭后要归还焦点的触发元素（可选）。 */
  returnFocusTo?: MaybeRefOrGetter<HTMLElement | null>;
  /**
   * 点击外部关闭时是否拦截本次 pointerdown / click，避免误触底下的棋盘或按钮。
   * 默认 true。
   */
  swallowOutsideEvent?: boolean;
  /** 是否响应 Escape 键关闭。默认 true。 */
  closeOnEscape?: boolean;
}

/**
 * Popover / 下拉菜单统一关闭管理：
 * - 点击外部空白处关闭（同时在捕获阶段监听 pointerdown 与 click，默认拦截事件防误触底下棋盘/按钮）
 * - 按 Esc 关闭并可选将焦点归还触发按钮
 * - 仅在打开期间挂载全局监听，关闭或组件卸载时立即清理
 */
export function usePopoverDismiss(
  isOpen: MaybeRefOrGetter<boolean>,
  onDismiss: () => void,
  options: PopoverDismissOptions,
): void {
  const { swallowOutsideEvent = true, closeOnEscape = true } = options;

  let listening = false;
  let cleanupSwallow: (() => void) | null = null;
  let swallowTimer: number | null = null;

  function resolveInsideElements(): HTMLElement[] {
    const raw = Array.isArray(options.inside) ? options.inside : [options.inside];
    const result: HTMLElement[] = [];
    for (const item of raw) {
      const el = toValue(item);
      if (el) result.push(el);
    }
    return result;
  }

  function isTargetInside(target: EventTarget | null): boolean {
    if (!(target instanceof Node)) return false;
    return resolveInsideElements().some((el) => el.contains(target));
  }

  function clearSwallowTimer(): void {
    if (swallowTimer !== null) {
      window.clearTimeout(swallowTimer);
      swallowTimer = null;
    }
  }

  function clearClickSwallow(): void {
    if (!cleanupSwallow) return;
    const fn = cleanupSwallow;
    cleanupSwallow = null;
    fn();
  }

  /**
   * pointerdown 关闭菜单后，浏览器随后仍会派发同一次点击的 click 事件；
   * 挂一个短暂的一次性捕获监听吞掉这次 click，避免落到下方按钮的 @click 上。
   */
  function armClickSwallow(): void {
    clearClickSwallow();
    const swallowClick = (event: MouseEvent): void => {
      event.stopPropagation();
      event.preventDefault();
      clearClickSwallow();
    };
    const releaseAfterPointerEnd = (): void => {
      clearSwallowTimer();
      swallowTimer = window.setTimeout(clearClickSwallow, 50);
    };
    window.addEventListener('click', swallowClick, true);
    window.addEventListener('pointerup', releaseAfterPointerEnd, true);
    window.addEventListener('pointercancel', releaseAfterPointerEnd, true);
    swallowTimer = window.setTimeout(clearClickSwallow, 400);
    cleanupSwallow = () => {
      clearSwallowTimer();
      window.removeEventListener('click', swallowClick, true);
      window.removeEventListener('pointerup', releaseAfterPointerEnd, true);
      window.removeEventListener('pointercancel', releaseAfterPointerEnd, true);
    };
  }

  function onPointerDown(event: PointerEvent): void {
    if (!toValue(isOpen)) return;
    if (isTargetInside(event.target)) return;
    if (swallowOutsideEvent) {
      event.stopPropagation();
      event.preventDefault();
      armClickSwallow();
    }
    onDismiss();
  }

  function onClick(event: MouseEvent): void {
    if (!toValue(isOpen)) return;
    if (isTargetInside(event.target)) return;
    if (swallowOutsideEvent) {
      event.stopPropagation();
      event.preventDefault();
    }
    onDismiss();
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (!closeOnEscape || !toValue(isOpen)) return;
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    onDismiss();
    const trigger = options.returnFocusTo ? toValue(options.returnFocusTo) : null;
    if (trigger && document.contains(trigger)) {
      trigger.focus();
    }
  }

  function attach(): void {
    if (listening) return;
    listening = true;
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('click', onClick, true);
    window.addEventListener('keydown', onKeyDown, true);
  }

  function detach(): void {
    if (!listening) return;
    listening = false;
    window.removeEventListener('pointerdown', onPointerDown, true);
    window.removeEventListener('click', onClick, true);
    window.removeEventListener('keydown', onKeyDown, true);
  }

  watch(
    () => toValue(isOpen),
    (open) => {
      if (open) attach();
      else detach();
    },
    { immediate: true },
  );

  onScopeDispose(() => {
    detach();
    clearClickSwallow();
  });
}
