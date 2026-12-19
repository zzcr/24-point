<script setup lang="ts">
import { computed, ref } from 'vue';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import type { ArcadeGameDef } from '@/core/games/types';

const props = defineProps<{ game: ArcadeGameDef }>();
const emit = defineEmits<{ close: [] }>();

// 首次引导取前 3 条玩法说明逐步展示，可跳过。
const steps = computed(() => props.game.rules.slice(0, 3));
const stepIndex = ref(0);
const isLast = computed(() => stepIndex.value >= steps.value.length - 1);

function next(): void {
  if (isLast.value) emit('close');
  else stepIndex.value += 1;
}
</script>

<template>
  <div class="game-confirm-scrim" role="dialog" aria-modal="true" :aria-label="`${game.name}玩法引导`">
    <div class="game-overlay-card game-guide-card">
      <span class="game-overlay-icon" aria-hidden="true">
        <ControlIconSvg name="sparkle" :size="24" />
      </span>
      <h2 class="game-overlay-title">{{ game.name }}怎么玩</h2>
      <p class="game-guide-step" aria-live="polite">{{ steps[stepIndex] }}</p>
      <div class="game-guide-dots" aria-hidden="true">
        <span v-for="(_, index) in steps" :key="index" :class="{ 'is-active': index === stepIndex }"></span>
      </div>
      <div class="game-overlay-actions">
        <button class="btn-cosmic btn-gold" @click="next">{{ isLast ? '开始玩' : '下一步' }}</button>
        <button v-if="!isLast" class="btn-soft" @click="emit('close')">跳过</button>
      </div>
    </div>
  </div>
</template>
