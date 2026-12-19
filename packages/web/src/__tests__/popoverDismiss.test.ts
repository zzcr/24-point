import { afterEach, describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick, ref, shallowRef } from 'vue';
import { usePopoverDismiss } from '../composables/usePopoverDismiss';

class FakeNode {
  parent: FakeNode | null = null;
  focused = false;
  private children = new Set<FakeNode>();

  append(child: FakeNode): void {
    child.parent = this;
    this.children.add(child);
  }

  contains(target: unknown): boolean {
    if (target === this) return true;
    for (const child of this.children) {
      if (child.contains(target)) return true;
    }
    return false;
  }

  focus(): void {
    this.focused = true;
  }
}

function installFakeDom() {
  const listeners = new Map<string, Set<(e: Record<string, unknown>) => void>>();
  const docRoot = new FakeNode();

  const fakeWindow = {
    addEventListener(type: string, fn: (e: Record<string, unknown>) => void) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(fn);
    },
    removeEventListener(type: string, fn: (e: Record<string, unknown>) => void) {
      listeners.get(type)?.delete(fn);
    },
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
    dispatch(type: string, event: Record<string, unknown>) {
      const snapshot = [...(listeners.get(type) ?? [])];
      for (const fn of snapshot) {
        fn(event);
      }
    },
    listenerCount(type: string): number {
      return listeners.get(type)?.size ?? 0;
    },
  };

  vi.stubGlobal('Node', FakeNode);
  vi.stubGlobal('window', fakeWindow);
  vi.stubGlobal('document', {
    contains: (el: FakeNode) => docRoot.contains(el),
  });

  return { docRoot, fakeWindow };
}

function makeEvent(extra: Record<string, unknown> = {}) {
  let stopped = false;
  let immediateStopped = false;
  let prevented = false;
  return {
    ...extra,
    stopPropagation() {
      stopped = true;
    },
    stopImmediatePropagation() {
      immediateStopped = true;
    },
    preventDefault() {
      prevented = true;
    },
    get stopped() {
      return stopped;
    },
    get immediateStopped() {
      return immediateStopped;
    },
    get prevented() {
      return prevented;
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('usePopoverDismiss', () => {
  it('当气泡打开时点击外部空白处应该关闭并吞掉 pointerdown 与随后的 click', async () => {
    const { docRoot, fakeWindow } = installFakeDom();
    const wrap = new FakeNode();
    const outside = new FakeNode();
    docRoot.append(wrap);
    docRoot.append(outside);

    const open = ref(false);
    const wrapRef = shallowRef<HTMLElement | null>(wrap as unknown as HTMLElement);
    const scope = effectScope();
    scope.run(() => {
      usePopoverDismiss(
        open,
        () => {
          open.value = false;
        },
        { inside: wrapRef },
      );
    });

    expect(fakeWindow.listenerCount('pointerdown')).toBe(0);

    open.value = true;
    await nextTick();
    expect(fakeWindow.listenerCount('pointerdown')).toBe(1);

    const pdEvent = makeEvent({ target: outside });
    fakeWindow.dispatch('pointerdown', pdEvent);
    expect(open.value).toBe(false);
    expect(pdEvent.stopped).toBe(true);
    expect(pdEvent.prevented).toBe(true);

    // 紧接着浏览器派发的 click 也会被一次性捕获监听吞掉，不误触下方元素。
    await nextTick();
    const clickEvent = makeEvent({ target: outside });
    fakeWindow.dispatch('click', clickEvent);
    expect(clickEvent.stopped).toBe(true);
    expect(clickEvent.prevented).toBe(true);

    // 后续再次点击外部不再被吞。
    const nextClick = makeEvent({ target: outside });
    fakeWindow.dispatch('click', nextClick);
    expect(nextClick.stopped).toBe(false);

    scope.stop();
  });

  it('当点击气泡或触发按钮内部时不应该关闭', async () => {
    const { docRoot, fakeWindow } = installFakeDom();
    const wrap = new FakeNode();
    const item = new FakeNode();
    wrap.append(item);
    docRoot.append(wrap);

    const open = ref(true);
    const wrapRef = shallowRef<HTMLElement | null>(wrap as unknown as HTMLElement);
    const scope = effectScope();
    scope.run(() => {
      usePopoverDismiss(
        open,
        () => {
          open.value = false;
        },
        { inside: wrapRef },
      );
    });

    const pdEvent = makeEvent({ target: item });
    fakeWindow.dispatch('pointerdown', pdEvent);
    expect(open.value).toBe(true);
    expect(pdEvent.stopped).toBe(false);

    const clickEvent = makeEvent({ target: item });
    fakeWindow.dispatch('click', clickEvent);
    expect(open.value).toBe(true);
    expect(clickEvent.stopped).toBe(false);

    scope.stop();
    expect(fakeWindow.listenerCount('pointerdown')).toBe(0);
    expect(fakeWindow.listenerCount('click')).toBe(0);
    expect(fakeWindow.listenerCount('keydown')).toBe(0);
  });

  it('当按 Escape 时应该关闭气泡、阻止冒泡并将焦点归还触发按钮', async () => {
    const { docRoot, fakeWindow } = installFakeDom();
    const wrap = new FakeNode();
    const trigger = new FakeNode();
    wrap.append(trigger);
    docRoot.append(wrap);

    const open = ref(true);
    const wrapRef = shallowRef<HTMLElement | null>(wrap as unknown as HTMLElement);
    const triggerRef = shallowRef<HTMLElement | null>(trigger as unknown as HTMLElement);
    const scope = effectScope();
    scope.run(() => {
      usePopoverDismiss(
        open,
        () => {
          open.value = false;
        },
        {
          inside: wrapRef,
          returnFocusTo: triggerRef,
        },
      );
    });

    const escEvent = makeEvent({ key: 'Escape' });
    fakeWindow.dispatch('keydown', escEvent);
    expect(open.value).toBe(false);
    expect(escEvent.stopped).toBe(true);
    expect(escEvent.immediateStopped).toBe(true);
    expect(escEvent.prevented).toBe(true);
    expect(trigger.focused).toBe(true);

    scope.stop();
  });
});
