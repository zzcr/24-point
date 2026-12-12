import { ref } from 'vue';

export interface ArcadeConfirmRequest {
  title: string;
  text: string;
  confirmLabel: string;
}

/**
 * 益智游戏馆防误触确认：重开/换难度等会丢进度的操作，
 * 有进度时先弹确认，没进度直接执行。配合 ArcadeConfirmDialog 使用。
 */
export function useArcadeConfirm() {
  const pending = ref<ArcadeConfirmRequest | null>(null);
  let action: (() => void) | null = null;

  function ask(request: ArcadeConfirmRequest, needsConfirm: boolean, run: () => void): void {
    if (!needsConfirm) {
      run();
      return;
    }
    pending.value = request;
    action = run;
  }

  function confirm(): void {
    const run = action;
    pending.value = null;
    action = null;
    run?.();
  }

  function cancel(): void {
    pending.value = null;
    action = null;
  }

  return { pending, ask, confirm, cancel };
}
