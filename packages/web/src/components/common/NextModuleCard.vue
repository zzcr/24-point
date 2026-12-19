<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import ModuleIconSvg from '@/components/common/ModuleIconSvg.vue';
import { pickNextModule } from '@/core/recommendation/nextModule';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { useArcadeStore } from '@/stores/useArcadeStore';
import { useCosmosStore } from '@/stores/useCosmosStore';
import { useScienceStore } from '@/stores/useScienceStore';
import { useWorldStore } from '@/stores/useWorldStore';

/**
 * 第三批第 17 项：跨模块推荐小卡片。
 * 推荐玩得最少的模块（见 @/core/recommendation/nextModule），
 * 点开即跳到该模块；各模块统计在应用启动 bootstrapAll 时已加载。
 */
const router = useRouter();
const science = useScienceStore();
const world = useWorldStore();
const cosmos = useCosmosStore();
const arcade = useArcadeStore();

const recommendation = computed(() =>
  pickNextModule({
    science: science.quizStats.totalAnswered,
    world: world.quizStats.totalAnswered,
    cosmos: cosmos.quizStats.totalAnswered,
    games: Object.values(arcade.stats.games).reduce((total, game) => total + game.plays, 0),
  }),
);

function goNext(): void {
  soundEngine.playSelect();
  const id = recommendation.value.id;
  // 落点与首页模块卡片一致：地球进实验室，世界/宇宙进探索页。
  if (id === 'science') science.setSubTab('lab');
  if (id === 'world') world.setSubTab('explore');
  if (id === 'cosmos') cosmos.setSubTab('explore');
  void router.push({ name: recommendation.value.routeName });
}
</script>

<template>
  <section class="glass-panel next-module-card" data-testid="next-module-card" aria-label="接下来玩什么">
    <div class="next-module-info">
      <ModuleIconSvg :name="recommendation.id" :size="40" />
      <div>
        <div class="next-module-label">
          <ControlIconSvg name="sparkle" :size="14" />
          接下来玩什么
        </div>
        <div class="next-module-title">{{ recommendation.title }}</div>
        <div class="next-module-subtitle">{{ recommendation.subtitle }}</div>
      </div>
    </div>
    <button class="btn-cosmic" @click="goNext">
      {{ recommendation.cta }}
      <ControlIconSvg name="chevron-right" :size="14" />
    </button>
  </section>
</template>

<style scoped>
.next-module-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ss-space-3);
  flex-wrap: wrap;
}
.next-module-info {
  display: flex;
  align-items: center;
  gap: var(--ss-space-3);
}
.next-module-label {
  display: inline-flex;
  align-items: center;
  gap: var(--ss-space-1);
  font-size: var(--ss-font-size-sm);
  color: var(--text-muted);
  font-weight: 800;
}
.next-module-title {
  font-size: var(--ss-font-size-lg);
  font-weight: 900;
}
.next-module-subtitle {
  font-size: var(--ss-font-size-sm);
  color: var(--text-secondary);
  margin-top: var(--ss-space-hairline);
}
</style>
