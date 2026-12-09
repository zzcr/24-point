import { defineStore } from 'pinia';
import { ref } from 'vue';
import {
  createDefaultArcadeStats,
  normalizeArcadeStats,
  recordArcadeResult,
  type ArcadeResult,
  type ArcadeStatsRecord,
} from '@/core/games/arcadeStats';
import type { ArcadeGameId } from '@/core/games/types';
import { sharedGameRepo } from './index';

/** 益智游戏馆：只持久化跨局最佳成绩，单局状态留在棋盘组件内。 */
export const useArcadeStore = defineStore('arcade', () => {
  const stats = ref<ArcadeStatsRecord>(createDefaultArcadeStats());
  const ready = ref(false);

  async function loadStats(): Promise<void> {
    stats.value = normalizeArcadeStats(await sharedGameRepo.loadArcadeStats());
    ready.value = true;
  }

  async function recordResult(gameId: ArcadeGameId, result: ArcadeResult): Promise<void> {
    const next = recordArcadeResult(stats.value, gameId, result);
    stats.value = next;
    await sharedGameRepo.saveArcadeStats(next);
  }

  async function resetStats(): Promise<void> {
    const fresh = createDefaultArcadeStats();
    stats.value = fresh;
    await sharedGameRepo.saveArcadeStats(fresh);
  }

  return {
    stats,
    ready,
    loadStats,
    recordResult,
    resetStats,
  };
});
