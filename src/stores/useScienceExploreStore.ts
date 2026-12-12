import { defineStore } from 'pinia';
import { ref } from 'vue';
import {
  loadExploreState,
  markExplored,
  markGuideSeen,
  pickRandomTarget,
  saveExploreState,
  setRouteProgress,
  stampToday,
  type ScienceExploreState,
  type ScienceModuleId,
} from '@/core/science/exploreProgress';

/** 科普三模块探索进度（路线/图鉴/首访），localStorage 同步落盘。 */
export const useScienceExploreStore = defineStore('science-explore', () => {
  const state = ref<ScienceExploreState>(loadExploreState());

  function commit(next: ScienceExploreState): void {
    if (next === state.value) return;
    state.value = next;
    saveExploreState(next);
  }

  function explore(module: ScienceModuleId, targetId: string): void {
    // 探索即盖今日发现章（同日只盖一枚）。
    commit(stampToday(markExplored(state.value, module, targetId)).state);
  }

  /** 答题等学习行为也盖今日发现章。 */
  function stampActivity(): void {
    commit(stampToday(state.value).state);
  }

  function setRoute(module: ScienceModuleId, index: number, done: boolean): void {
    commit(setRouteProgress(state.value, module, index, done));
  }

  function seeGuide(module: ScienceModuleId): void {
    commit(markGuideSeen(state.value, module));
  }

  function randomTarget(module: ScienceModuleId): string {
    return pickRandomTarget(state.value, module).id;
  }

  return { state, explore, stampActivity, setRoute, seeGuide, randomTarget };
});
