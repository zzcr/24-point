<script setup lang="ts">
import { useMath24Store } from '@/stores/useMath24Store';

const math24 = useMath24Store();
</script>

<template>
  <Teleport to="body">
    <div
      v-if="math24.toast"
      :key="math24.toast.id"
      class="toast-float"
      :class="`tone-${math24.toast.tone}`"
      role="status"
    >
      {{ math24.toast.text }}
    </div>
  </Teleport>
</template>
