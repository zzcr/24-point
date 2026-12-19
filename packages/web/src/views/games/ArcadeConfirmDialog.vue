<script setup lang="ts">
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import type { ArcadeConfirmRequest } from '@/composables/useArcadeConfirm';

defineProps<{ request: ArcadeConfirmRequest | null }>();
const emit = defineEmits<{ confirm: []; cancel: [] }>();
</script>

<template>
  <div v-if="request" class="game-confirm-scrim" role="alertdialog" aria-modal="true" :aria-label="request.title">
    <div class="game-overlay-card game-confirm-card">
      <span class="game-overlay-icon" aria-hidden="true">
        <ControlIconSvg name="refresh" :size="24" />
      </span>
      <h2 class="game-overlay-title">{{ request.title }}</h2>
      <p class="game-overlay-text">{{ request.text }}</p>
      <div class="game-overlay-actions">
        <button class="btn-cosmic btn-gold" @click="emit('confirm')">{{ request.confirmLabel }}</button>
        <button class="btn-soft" @click="emit('cancel')">继续玩这局</button>
      </div>
    </div>
  </div>
</template>
