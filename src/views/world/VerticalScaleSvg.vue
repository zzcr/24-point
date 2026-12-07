<script setup lang="ts">
import { computed } from 'vue';
import { contentCatalog } from '@/application/contentCatalog';

const milestones = computed(() => contentCatalog.world.verticalMilestones);

const props = defineProps<{
  activeMilestoneId: string;
}>();

const emit = defineEmits<{
  (e: 'select', id: string): void;
}>();

function metersToSvgY(meters: number): number {
  const seaY = 152;
  if (meters >= 0) {
    const ratio = Math.pow(Math.min(1, meters / 10000), 0.72);
    return seaY - ratio * 116;
  }
  const ratio = Math.pow(Math.min(1, Math.abs(meters) / 11000), 0.72);
  return seaY + ratio * 124;
}

function resolveDotX(meters: number): number {
  if (meters > 5000) return 112;
  if (meters > 0) return 162;
  if (meters === 0) return 200;
  if (meters > -1000) return 222;
  return 252;
}

const activeMilestone = computed(
  () => milestones.value.find((m) => m.id === props.activeMilestoneId) ?? milestones.value[1]!,
);
const activeY = computed(() => metersToSvgY(activeMilestone.value.meters));
</script>

<template>
  <svg class="vertical-cross-svg" viewBox="0 0 360 300" role="img" aria-label="地球从最高峰到最深海沟的垂直剖面图">
    <defs>
      <linearGradient id="skyLayer" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#0b1540" />
        <stop offset="55%" stop-color="#1d4ed8" />
        <stop offset="100%" stop-color="#7dd3fc" />
      </linearGradient>
      <linearGradient id="oceanLayer" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#0284c7" />
        <stop offset="45%" stop-color="#1e3a8a" />
        <stop offset="100%" stop-color="#060b26" />
      </linearGradient>
      <linearGradient id="peakGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#ffffff" />
        <stop offset="28%" stop-color="#cbd5e1" />
        <stop offset="65%" stop-color="#475569" />
        <stop offset="100%" stop-color="#1e293b" />
      </linearGradient>
    </defs>

    <rect x="0" y="0" width="360" height="152" rx="16" fill="url(#skyLayer)" />
    <rect x="0" y="152" width="360" height="148" fill="url(#oceanLayer)" />
    <path
      d="M0 152 L48 135 L112 46 L168 138 L196 152 L212 152 L222 164 L232 152 L238 188 L252 276 L276 196 L325 182 L360 176 L360 300 L0 300 Z"
      fill="url(#peakGrad)"
      opacity="0.92"
    />
    <path d="M112 46 L94 74 L106 70 L114 78 L124 68 L130 74 Z" fill="#ffffff" />
    <line x1="0" y1="152" x2="360" y2="152" stroke="#67e8f9" stroke-width="2" stroke-dasharray="6 4" />
    <text x="10" y="146" font-size="10.5" font-weight="800" fill="#e0f2fe">海平面 0m</text>
    <line
      x1="0"
      :y1="activeY"
      x2="360"
      :y2="activeY"
      stroke="#fde047"
      stroke-width="1.6"
      stroke-dasharray="4 4"
      opacity="0.8"
    />

    <g
      v-for="m in milestones"
      :key="m.id"
      class="v-dot"
      :class="{ active: m.id === activeMilestone.id }"
      style="cursor: pointer"
      @click="emit('select', m.id)"
    >
      <circle
        v-if="m.id === activeMilestone.id"
        :cx="resolveDotX(m.meters)"
        :cy="metersToSvgY(m.meters)"
        r="14"
        :fill="m.color"
        opacity="0.28"
      />
      <circle
        :cx="resolveDotX(m.meters)"
        :cy="metersToSvgY(m.meters)"
        :r="m.id === activeMilestone.id ? 8 : 5.5"
        :fill="m.color"
        stroke="#ffffff"
        :stroke-width="m.id === activeMilestone.id ? 2.5 : 1.5"
      />
      <text
        :x="resolveDotX(m.meters) + 13"
        :y="metersToSvgY(m.meters) + 4"
        font-size="11"
        :font-weight="m.id === activeMilestone.id ? 900 : 700"
        :fill="m.id === activeMilestone.id ? '#fde047' : '#e2e8f0'"
      >
        {{ m.meters > 0 ? `+${m.meters}m` : `${m.meters}m` }}
      </text>
    </g>
  </svg>
</template>
