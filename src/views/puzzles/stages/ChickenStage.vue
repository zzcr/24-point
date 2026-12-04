<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { animate } from 'animejs';
import type { ChickenProblem, DemoStep } from '@/core/puzzles/types';
import { solveByAssumption } from '@/core/puzzles/wordProblems';
import { useClock } from '@/views/puzzles/useClock';

const props = defineProps<{
  problem: ChickenProblem;
  step: DemoStep | null;
  playing: boolean;
  reduced: boolean;
  pace: number;
}>();

const clock = useClock();
const root = ref<HTMLElement | null>(null);
const revealed = ref(0);
const tryB = ref(0);
const legBadge = ref<HTMLElement | null>(null);

const solved = computed(() =>
  solveByAssumption(props.problem.heads, props.problem.legs, props.problem.animalA.legs, props.problem.animalB.legs),
);

const phase = computed(() => (props.step?.cue.type === 'chicken' ? props.step.cue.phase : 'intro'));

const indexes = computed(() => Array.from({ length: props.problem.heads }, (_, index) => index));

const tryLegs = computed(() => {
  const rabbits = tryB.value;
  const chickens = props.problem.heads - rabbits;
  return chickens * props.problem.animalA.legs + rabbits * props.problem.animalB.legs;
});

const matched = computed(() => tryLegs.value === props.problem.legs);

watch(
  () => [props.step?.id, props.playing, props.pace] as const,
  async () => {
    const answer = solved.value?.countB ?? 0;
    const showAll = phase.value === 'answer' || (phase.value === 'swap' && !props.playing);
    if (phase.value !== 'swap' || showAll) {
      clock.stop();
      revealed.value = showAll ? answer : 0;
      return;
    }
    await nextTick();
    revealed.value = 0;
    clock.tween((props.step?.motionMs ?? 900) * props.pace, (progress) => {
      const next = Math.round(progress * answer);
      if (next > revealed.value) hop(next - 1);
      revealed.value = next;
    }, props.reduced);
  },
  { immediate: true },
);

watch(tryB, async () => {
  await nextTick();
  const el = legBadge.value;
  if (!el || props.reduced) return;
  animate(el, { scale: [1.18, 1], duration: 280, ease: 'outBack' });
});

watch(
  () => props.problem.id,
  () => {
    tryB.value = 0;
  },
);

function hop(index: number): void {
  const el = root.value?.querySelector<HTMLElement>(`[data-i="${index}"]`);
  if (!el || props.reduced) return;
  animate(el, {
    y: [0, -18, 0],
    scale: [0.8, 1.25, 1],
    duration: 380,
    ease: 'outBack',
  });
}

function emojiFor(index: number): string {
  return index < revealed.value ? props.problem.animalB.emoji : props.problem.animalA.emoji;
}
</script>

<template>
  <div ref="root" class="zoo-wrap">
    <div class="zoo" :class="{ compact: problem.heads > 16 }">
      <span v-for="index in indexes" :key="index" :data-i="index" class="zoo-animal">{{ emojiFor(index) }}</span>
    </div>
    <p v-if="phase === 'assume' && solved" class="zoo-caption">
      全是{{ problem.animalA.name }}的话，腿有 <b>{{ solved.assumedLegs }}</b> 条
    </p>
    <p v-else-if="phase === 'extra' && solved" class="zoo-caption warn">
      实际 {{ problem.legs }} 条，多了 <b>{{ solved.extraLegs }}</b> 条
    </p>
    <p v-else-if="(phase === 'swap' || phase === 'answer') && solved" class="zoo-caption ok">
      {{ problem.animalB.name }} {{ solved.countB }} 只 · {{ problem.animalA.name }} {{ solved.countA }} 只
    </p>

    <div class="try-panel">
      <div class="try-title">拖动滑块，试一试有几只{{ problem.animalB.name }}</div>
      <input v-model.number="tryB" class="try-range" type="range" min="0" :max="problem.heads" />
      <p ref="legBadge" class="try-legs" :class="{ matched }">
        {{ problem.animalB.name }} {{ tryB }} 只，{{ problem.animalA.name }} {{ problem.heads - tryB }} 只，腿一共
        {{ tryLegs }} 条
        <span v-if="matched">，和题目一样！</span>
      </p>
    </div>
  </div>
</template>
