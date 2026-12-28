<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { gameSceneOf } from '@/core/scene/gameScenes';
import { sceneById } from '@/core/scene/sceneCatalog';

const route = useRoute();
const router = useRouter();
const gameScene = computed(() => gameSceneOf(String(route.params.gameId ?? '')));
const sceneName = computed(() => sceneById(gameScene.value.sceneId).name);

/**
 * 游戏完成结算弹窗：可关闭露出最终棋盘，方便截图保存战果。
 * 关闭只隐藏弹窗，不清除成绩、不改变游戏状态（棋盘仍锁定在完成态）；
 * 底部小条可重新打开结算。小条只占舞台底部一小块，不遮棋盘与顶部成绩。
 * 组件随 v-if 挂载/卸载，dismissed 每次新结算自动重置。
 */
const dismissed = ref(false);
</script>

<template>
  <div v-if="!dismissed" class="game-overlay">
    <div class="game-overlay-card completion-card">
      <button
        type="button"
        class="completion-close"
        aria-label="关闭结算弹窗，查看棋盘"
        title="关闭，查看棋盘"
        @click="dismissed = true"
      >
        <ControlIconSvg name="close" :size="18" />
      </button>
      <slot />
      <button
        type="button"
        class="completion-study-btn"
        @click="router.push(`/subjects/${gameScene.subjectCode}`)"
      >
        回{{ sceneName }}继续学{{ gameScene.subjectName }} ›
      </button>
    </div>
  </div>
  <div v-else class="completion-reopen">
    <button type="button" class="completion-reopen-btn" @click="dismissed = false">
      <ControlIconSvg name="trophy" :size="16" />
      查看结算
    </button>
  </div>
</template>

<style scoped>
.completion-card {
  position: relative;
}

.completion-study-btn {
  display: block;
  width: 100%;
  min-height: 44px;
  margin-top: var(--ss-space-3);
  border-radius: var(--ss-radius-pill);
  border: 1.5px solid var(--accent-cyan);
  background: var(--surface-glass-strong);
  color: var(--text-primary);
  font-size: var(--ss-font-size-base);
  font-weight: var(--ss-weight-bold);
  cursor: pointer;
}
.completion-close {
  position: absolute;
  top: var(--ss-space-2);
  right: var(--ss-space-2);
  display: grid;
  width: 44px;
  height: 44px;
  place-items: center;
  border: 1px solid var(--border-soft);
  border-radius: var(--ss-radius-pill);
  background: var(--surface-hover);
  color: var(--text-secondary);
  cursor: pointer;
}

.completion-close:hover,
.completion-close:focus-visible {
  color: var(--text-primary);
  border-color: var(--border-strong);
}

.completion-reopen {
  position: absolute;
  right: 0;
  bottom: var(--ss-space-3);
  left: 0;
  z-index: 2;
  display: flex;
  justify-content: center;
  pointer-events: none;
}

.completion-reopen-btn {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
  gap: var(--ss-space-2);
  padding: var(--ss-space-2) var(--ss-space-4);
  border: 1px solid var(--border-strong);
  border-radius: var(--ss-radius-pill);
  background: var(--surface-glass-strong);
  box-shadow: var(--shadow-modal);
  color: var(--text-primary);
  font-size: var(--ss-font-size-sm);
  font-weight: var(--ss-weight-bold);
  cursor: pointer;
  pointer-events: auto;
}
</style>
