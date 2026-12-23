import { afterEach, describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick, ref } from 'vue';
import { useStageNativeFullscreen } from '@/composables/useStageNativeFullscreen';

type EventListenerRecord = {
  type: string;
  listener: EventListener;
};

function createBrowser(options?: {
  withOrientationLock?: boolean;
  withRequestFullscreen?: boolean;
  rejectRequestFullscreen?: boolean;
}) {
  const documentListeners: EventListenerRecord[] = [];
  const windowListeners: EventListenerRecord[] = [];
  let fullscreenElement: HTMLElement | null = null;
  let orientationMatches = false;

  const target = {
    requestFullscreen:
      options?.withRequestFullscreen === false
        ? undefined
        : options?.rejectRequestFullscreen
          ? vi.fn(async () => {
              throw new Error('fullscreen rejected');
            })
          : vi.fn(async () => {
              fullscreenElement = target;
              for (const record of documentListeners) {
                if (record.type === 'fullscreenchange') record.listener({} as Event);
              }
            }),
  } as unknown as HTMLElement;

  const unlock = vi.fn(async () => undefined);
  const lock =
    options?.withOrientationLock === false
      ? undefined
      : vi.fn(async () => {
          orientationMatches = true;
          for (const record of windowListeners) {
            if (record.type === 'change') record.listener({ matches: true } as MediaQueryListEvent);
          }
        });

  const fakeDocument = {
    fullscreenElement: null,
    addEventListener: vi.fn((type: string, listener: EventListener) => {
      documentListeners.push({ type, listener });
    }),
    removeEventListener: vi.fn(),
    exitFullscreen: vi.fn(async () => {
      fullscreenElement = null;
      fakeDocument.fullscreenElement = null;
      for (const record of documentListeners) {
        if (record.type === 'fullscreenchange') record.listener({} as Event);
      }
    }),
  };

  const fakeWindow = {
    matchMedia: vi.fn((query: string) => ({
      matches: query === '(orientation: landscape)' ? orientationMatches : !orientationMatches,
      addEventListener: vi.fn((type: string, listener: EventListener) => {
        windowListeners.push({ type, listener });
      }),
      removeEventListener: vi.fn(),
    })),
    screen: {
      orientation: lock
        ? {
            lock,
            unlock,
          }
        : {},
    },
  };

  Object.defineProperty(fakeDocument, 'fullscreenElement', {
    get: () => fullscreenElement,
    set: (next: HTMLElement | null) => {
      fullscreenElement = next;
    },
  });

  vi.stubGlobal('document', fakeDocument);
  vi.stubGlobal('window', fakeWindow);

  return {
    target,
    fakeDocument,
    fakeWindow,
    lock,
    unlock,
    emitFullscreenChange: () => {
      fullscreenElement = null;
      fakeDocument.fullscreenElement = null;
      for (const record of documentListeners) {
        if (record.type === 'fullscreenchange') record.listener({} as Event);
      }
    },
  };
}

describe('3D 舞台原生全屏方向能力', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('进入全屏后尝试锁定横屏，并同步横屏状态', async () => {
    const browser = createBrowser();
    const fullscreen = ref(false);
    const setFullscreen = vi.fn((next: boolean) => {
      fullscreen.value = next;
    });
    const onFullscreenSettled = vi.fn();

    const scope = effectScope();
    const stage = scope.run(() =>
      useStageNativeFullscreen({
        fullscreen,
        setFullscreen,
        getTarget: () => browser.target,
        onFullscreenSettled,
      }),
    );
    if (!stage) throw new Error('composable was not created');

    expect(stage.isLandscape.value).toBe(false);

    fullscreen.value = true;
    await nextTick();
    await vi.waitFor(() => expect(browser.lock).toHaveBeenCalledWith('landscape'));

    expect(browser.target.requestFullscreen).toHaveBeenCalledTimes(1);
    expect(stage.isLandscape.value).toBe(true);
    expect(onFullscreenSettled).toHaveBeenCalled();

    scope.stop();
  });

  it('浏览器不支持方向锁定时，全屏仍然成功', async () => {
    const browser = createBrowser({ withOrientationLock: false });
    const fullscreen = ref(false);

    const scope = effectScope();
    scope.run(() =>
      useStageNativeFullscreen({
        fullscreen,
        setFullscreen: (next) => {
          fullscreen.value = next;
        },
        getTarget: () => browser.target,
      }),
    );

    fullscreen.value = true;
    await nextTick();
    await vi.waitFor(() => expect(browser.target.requestFullscreen).toHaveBeenCalled());

    expect(browser.fakeDocument.fullscreenElement).toBe(browser.target);

    scope.stop();
    await vi.waitFor(() => expect(browser.fakeDocument.exitFullscreen).toHaveBeenCalled());
  });

  it('浏览器不支持原生全屏请求时，舞台仍保持全屏状态', async () => {
    const browser = createBrowser({
      withOrientationLock: false,
      withRequestFullscreen: false,
    });
    const fullscreen = ref(false);
    const onFullscreenSettled = vi.fn();

    const scope = effectScope();
    scope.run(() =>
      useStageNativeFullscreen({
        fullscreen,
        setFullscreen: (next) => {
          fullscreen.value = next;
        },
        getTarget: () => browser.target,
        onFullscreenSettled,
      }),
    );

    fullscreen.value = true;
    await nextTick();
    await vi.waitFor(() => expect(onFullscreenSettled).toHaveBeenCalled());

    expect(fullscreen.value).toBe(true);

    scope.stop();
  });

  it('原生全屏被拒绝且开启兜底时，保持全屏状态走沉浸覆盖层', async () => {
    const browser = createBrowser({ rejectRequestFullscreen: true });
    const fullscreen = ref(false);
    const onFullscreenSettled = vi.fn();

    const scope = effectScope();
    scope.run(() =>
      useStageNativeFullscreen({
        fullscreen,
        setFullscreen: (next) => {
          fullscreen.value = next;
        },
        getTarget: () => browser.target,
        onFullscreenSettled,
        fallbackOnReject: true,
      }),
    );

    fullscreen.value = true;
    await nextTick();
    await vi.waitFor(() => expect(onFullscreenSettled).toHaveBeenCalled());

    expect(browser.target.requestFullscreen).toHaveBeenCalledTimes(1);
    expect(fullscreen.value).toBe(true);

    scope.stop();
  });

  it('退出全屏时释放方向锁定并退出原生全屏', async () => {
    const browser = createBrowser();
    const fullscreen = ref(false);

    const scope = effectScope();
    scope.run(() =>
      useStageNativeFullscreen({
        fullscreen,
        setFullscreen: (next) => {
          fullscreen.value = next;
        },
        getTarget: () => browser.target,
      }),
    );

    fullscreen.value = true;
    await nextTick();
    await vi.waitFor(() => expect(browser.lock).toHaveBeenCalled());

    fullscreen.value = false;
    await nextTick();
    await vi.waitFor(() => expect(browser.unlock).toHaveBeenCalled());

    expect(browser.fakeDocument.exitFullscreen).toHaveBeenCalled();
    expect(browser.fakeDocument.fullscreenElement).toBeNull();

    scope.stop();
  });

  it('浏览器主动退出全屏时同步状态并释放方向锁定', async () => {
    const browser = createBrowser();
    const fullscreen = ref(false);
    const setFullscreen = vi.fn((next: boolean) => {
      fullscreen.value = next;
    });

    const scope = effectScope();
    scope.run(() =>
      useStageNativeFullscreen({
        fullscreen,
        setFullscreen,
        getTarget: () => browser.target,
      }),
    );

    fullscreen.value = true;
    await nextTick();
    await vi.waitFor(() => expect(browser.lock).toHaveBeenCalled());

    browser.emitFullscreenChange();
    await vi.waitFor(() => expect(setFullscreen).toHaveBeenCalledWith(false));
    await vi.waitFor(() => expect(browser.unlock).toHaveBeenCalled());

    scope.stop();
  });

  it('组件卸载时清理全屏状态', async () => {
    const browser = createBrowser();
    const fullscreen = ref(false);

    const scope = effectScope();
    scope.run(() =>
      useStageNativeFullscreen({
        fullscreen,
        setFullscreen: (next) => {
          fullscreen.value = next;
        },
        getTarget: () => browser.target,
      }),
    );

    fullscreen.value = true;
    await nextTick();
    await vi.waitFor(() => expect(browser.lock).toHaveBeenCalled());

    scope.stop();

    expect(fullscreen.value).toBe(false);
    expect(browser.fakeDocument.exitFullscreen).toHaveBeenCalled();
    await vi.waitFor(() => expect(browser.unlock).toHaveBeenCalled());
  });
});
