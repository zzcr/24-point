<script setup lang="ts">
import type { MascotMood } from '@/application/gameStore';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';

defineProps<{
  mood: MascotMood;
  text: string;
  tag?: string;
}>();
</script>

<template>
  <div class="mascot-bar" role="status" aria-live="polite">
    <div class="mascot-avatar" :class="`mood-${mood}`">
      <svg viewBox="0 0 64 64" width="66" height="66" aria-hidden="true">
        <line
          x1="32"
          y1="12"
          x2="32"
          y2="5"
          stroke="#93c5fd"
          stroke-width="2.5"
          stroke-linecap="round"
        />
        <circle cx="32" cy="5" r="3.5" fill="#fde047" />
        <rect x="14" y="45" width="36" height="15" rx="8" fill="#e2e8f0" />
        <rect x="24" y="49" width="16" height="7" rx="3.5" fill="#38bdf8" />
        <circle cx="32" cy="33" r="21" fill="#f8fafc" stroke="#93c5fd" stroke-width="2" />
        <rect x="16" y="22" width="32" height="23" rx="11" fill="#0f172a" />
        <path
          d="M20 26 Q25 23 30 25"
          stroke="rgba(255,255,255,0.45)"
          stroke-width="2.2"
          fill="none"
          stroke-linecap="round"
        />

        <!-- 眼睛表情 -->
        <template v-if="mood === 'celebrate' || mood === 'happy'">
          <path
            d="M24 35 Q27 31 30 35"
            stroke="#fde047"
            stroke-width="2.5"
            fill="none"
            stroke-linecap="round"
          />
          <path
            d="M34 35 Q37 31 40 35"
            stroke="#fde047"
            stroke-width="2.5"
            fill="none"
            stroke-linecap="round"
          />
          <path
            d="M27 39 Q32 45 37 39"
            stroke="#fde047"
            stroke-width="2.4"
            fill="none"
            stroke-linecap="round"
          />
        </template>
        <template v-else-if="mood === 'thinking'">
          <circle cx="27" cy="33" r="2.6" fill="#7dd3fc" />
          <circle cx="37" cy="35" r="2.6" fill="#7dd3fc" />
          <circle cx="32" cy="41" r="2.2" fill="#fde047" />
        </template>
        <template v-else-if="mood === 'encourage'">
          <circle cx="27" cy="34" r="2.6" fill="#f9a8d4" />
          <circle cx="37" cy="34" r="2.6" fill="#f9a8d4" />
          <path
            d="M29 41 Q32 43 35 41"
            stroke="#f9a8d4"
            stroke-width="2.2"
            fill="none"
            stroke-linecap="round"
          />
        </template>
        <template v-else>
          <circle cx="27" cy="34" r="2.8" fill="#38bdf8" />
          <circle cx="37" cy="34" r="2.8" fill="#38bdf8" />
          <path
            d="M29 40 Q32 43 35 40"
            stroke="#fde047"
            stroke-width="2.2"
            fill="none"
            stroke-linecap="round"
          />
        </template>
      </svg>
    </div>

    <div class="mascot-bubble">
      <div class="mascot-name">
        <span>
          <ControlIconSvg name="user" :size="13" /> 星宝领航员
        </span>
        <span v-if="tag" style="color: #fde047">{{ tag }}</span>
      </div>
      <div class="mascot-text">{{ text }}</div>
    </div>
  </div>
</template>
