<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { DemoStep, JourneyProblem } from '@/core/puzzles/types';
import { solveJourney } from '@/core/puzzles/wordProblems';
import { useClock } from '@/views/puzzles/useClock';

const props = defineProps<{
  problem: JourneyProblem;
  step: DemoStep | null;
  playing: boolean;
  reduced: boolean;
  pace: number;
}>();

const clock = useClock();
const head = ref(0);
const chase = ref(0);

const solved = computed(() => solveJourney(props.problem));
const phase = computed(() => (props.step?.cue.type === 'journey' ? props.step.cue.phase : 'intro'));

const spots = computed(() => {
  const speedA = props.problem.speedA;
  const speedB = props.problem.speedB;
  if (props.problem.mode === 'meet') {
    const meet = 8 + 84 * (speedA / (speedA + speedB));
    const p = phase.value === 'intro' ? 0 : phase.value === 'move' ? chase.value : 1;
    return {
      a: 8 + (meet - 8) * p,
      b: 92 - (92 - meet) * p,
      flag: meet,
    };
  }
  const gap = 28;
  const startB = props.problem.headStartHours > 0 ? 10 + gap * head.value : 10 + gap;
  const gain = Math.max(0.1, speedA - speedB);
  const distanceA = gap * (speedA / gain);
  const p = phase.value === 'move' || phase.value === 'answer' ? (phase.value === 'answer' ? 1 : chase.value) : 0;
  const a = 10 + distanceA * p;
  const b = startB + distanceA * (speedB / speedA) * p;
  return { a, b, flag: phase.value === 'answer' || phase.value === 'move' ? b : startB };
});

watch(
  () => [props.step?.id, props.playing, props.pace] as const,
  () => {
    const current = phase.value;
    const duration = (props.step?.motionMs ?? 800) * props.pace;
    if (current === 'headstart') {
      chase.value = 0;
      if (props.playing) clock.tween(duration, (progress) => { head.value = progress; }, props.reduced);
      else head.value = 1;
      return;
    }
    if (current === 'intro') {
      clock.stop();
      head.value = 0;
      chase.value = 0;
      return;
    }
    head.value = 1;
    if (current === 'move' && props.playing) {
      clock.tween(duration, (progress) => { chase.value = progress; }, props.reduced);
      return;
    }
    clock.stop();
    chase.value = 1;
  },
  { immediate: true },
);
</script>

<template>
  <div class="road-wrap">
    <div class="road-canvas">
      <svg viewBox="0 0 100 70" class="road-svg" preserveAspectRatio="none">
        <rect x="4" y="40" width="92" height="8" rx="4" class="road" />
        <line :x1="spots.flag" y1="34" :x2="spots.flag" y2="52" class="meet-flag" />
      </svg>
      <span class="runner a" :style="{ left: `${spots.a}%` }">🧒<small>{{ problem.nameA }}</small></span>
      <span class="runner b" :style="{ left: `${spots.b}%` }">👧<small>{{ problem.nameB }}</small></span>
    </div>
    <p v-if="solved" class="road-caption">
      {{ problem.mode === 'meet' ? '相向而行' : '同向追及' }} ·
      {{ solved.hours }} 小时后{{ problem.mode === 'meet' ? '相遇' : '追上' }}
      · {{ problem.nameA }}走 {{ solved.walkedA }} 千米
    </p>
  </div>
</template>
