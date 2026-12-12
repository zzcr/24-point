import { inject, onBeforeUnmount, onMounted, ref, type InjectionKey, type Ref } from 'vue';
import {
  clearArcadeProgressSlot,
  readArcadeProgressSlot,
  saveArcadeProgressSlot,
  type ArcadeProgressSlot,
} from '@/core/games/arcadeProgress';
import type { ArcadeGameId } from '@/core/games/types';

/**
 * GamePlayView 拥有的本局计时（秒），通过 provide 传给棋盘组件，
 * 存档时随棋盘状态一起落盘；恢复时棋盘经 status 事件把秒数报回父级。
 */
export const ARCADE_ELAPSED_KEY: InjectionKey<Ref<number>> = Symbol('arcade-elapsed-seconds');

/**
 * 棋盘组件接入单局进度持久化的共享逻辑：
 * - setup 时同步读档（损坏自动丢弃），restored 非空即恢复上次进度；
 * - save() 每次有效走步后调用，同步写 localStorage，刷新不丢最后一步；
 * - clear() 通关结算/弃局时调用，刷新不复活旧局；
 * - bindSnapshot() 注册快照函数，页面隐藏（切后台/关页前）时补写一次，
 *   把计时也最新化。
 */
export function useArcadeProgress<T>(
  gameId: ArcadeGameId,
  validate: (data: unknown) => T | null,
) {
  const elapsed = inject(ARCADE_ELAPSED_KEY, ref(0));
  const restored: ArcadeProgressSlot<T> | null = readArcadeProgressSlot(gameId, validate);

  let snapshot: (() => { data: T; moves: number } | null) | null = null;

  function save(data: T, moves: number): void {
    saveArcadeProgressSlot(gameId, { elapsedSeconds: elapsed.value, moves, data });
  }

  function clear(): void {
    clearArcadeProgressSlot(gameId);
  }

  function bindSnapshot(fn: () => { data: T; moves: number } | null): void {
    snapshot = fn;
  }

  function onVisibilityChange(): void {
    if (document.visibilityState !== 'hidden' || !snapshot) return;
    const current = snapshot();
    if (current) save(current.data, current.moves);
  }

  onMounted(() => {
    document.addEventListener('visibilitychange', onVisibilityChange);
  });
  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', onVisibilityChange);
  });

  return { restored, save, clear, bindSnapshot };
}
