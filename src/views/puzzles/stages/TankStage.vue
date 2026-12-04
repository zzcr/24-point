<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { DemoStep, TankProblem } from '@/core/puzzles/types';
import { fracText, solveTank } from '@/core/puzzles/wordProblems';
import { useClock } from '@/views/puzzles/useClock';

const props = defineProps<{
  problem: TankProblem;
  step: DemoStep | null;
  playing: boolean;
  reduced: boolean;
  pace: number;
}>();

const clock = useClock();
const level = ref(0);
const solved = computed(() => solveTank(props.problem.mode, props.problem.hoursA, props.problem.hoursB));
const phase = computed(() => (props.step?.cue.type === 'tank' ? props.step.cue.phase : 'intro'));

const ticks = computed(() => {
  const count = solved.value?.ticks ?? 0;
  return Array.from({ length: count - 1 }, (_, index) => ((index + 1) / count) * 180);
});

function targetLevel(): number {
  const hoursA = props.problem.hoursA;
  const hoursB = props.problem.hoursB;
  switch (phase.value) {
    case 'intro':
      return 0;
    case 'a':
      return 1 / hoursA;
    case 'b':
      return props.problem.mode === 'two-fill' ? 1 / hoursB : 1 - 1 / hoursB;
    default:
      return 1;
  }
}

watch(
  () => [props.step?.id, props.playing, props.pace] as const,
  () => {
    const goal = targetLevel();
    const from = phase.value === 'b' && props.problem.mode === 'fill-drain' ? 1 : phase.value === 'together' ? 0 : level.value;
    if (!props.playing || props.reduced || phase.value === 'intro' || phase.value === 'answer') {
      clock.stop();
      level.value = goal;
      return;
    }
    level.value = from;
    clock.tween((props.step?.motionMs ?? 800) * props.pace, (progress) => {
      level.value = from + (goal - from) * progress;
    }, false);
  },
  { immediate: true },
);

const waterY = computed(() => 28 + (1 - level.value) * 180);
const waterH = computed(() => level.value * 180);
const pipeAOn = computed(() => phase.value === 'a' || phase.value === 'together' || phase.value === 'answer');
const pipeBOn = computed(() => phase.value === 'b' || phase.value === 'together' || phase.value === 'answer');
</script>

<template>
  <div class="tank-wrap">
    <svg viewBox="0 0 360 250" class="tank-svg" role="img" aria-label="水池进水动画">
      <rect x="20" y="78" width="70" height="16" rx="8" class="pipe" :class="{ on: pipeAOn }" />
      <rect x="270" y="78" width="70" height="16" rx="8" class="pipe" :class="{ on: pipeBOn, drain: problem.mode === 'fill-drain' }" />
      <text x="28" y="70" class="pipe-label">甲 {{ problem.mode === 'two-fill' ? '进水' : '进水' }}</text>
      <text x="286" y="70" class="pipe-label">乙 {{ problem.mode === 'two-fill' ? '进水' : '排水' }}</text>
      <rect x="108" y="28" width="144" height="180" rx="16" class="basin" />
      <line v-for="(y, index) in ticks" :key="index" x1="112" :y1="208 - y" x2="248" :y2="208 - y" class="tick-line" />
      <rect x="112" :y="waterY" width="136" :height="Math.max(0, waterH)" class="water" />
      <text x="180" y="228" text-anchor="middle" class="tank-read">
        {{ solved ? `合开每小时 ${fracText(solved.net[0], solved.net[1])} 池，${solved.hours} 小时灌满` : '' }}
      </text>
    </svg>
  </div>
</template>
