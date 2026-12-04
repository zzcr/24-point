<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { animate, stagger } from 'animejs';
import type { DemoStep, TreeMode, TreeProblem } from '@/core/puzzles/types';
import { treeCount, treeModeLabel, treeSegments } from '@/core/puzzles/wordProblems';

const props = defineProps<{
  problem: TreeProblem;
  step: DemoStep | null;
  playing: boolean;
  reduced: boolean;
}>();

const explore = ref<TreeMode>(props.problem.mode);
const treeEls = ref<HTMLElement[]>([]);

const segments = computed(() => treeSegments(props.problem.lengthMeters, props.problem.gapMeters) ?? 0);
const phase = computed(() => (props.step?.cue.type === 'trees' ? props.step.cue.phase : 'intro'));
const shownMode = computed(() => (props.playing ? props.problem.mode : explore.value));
const trees = computed(() => treeCount(segments.value, shownMode.value));
const showTrees = computed(() => phase.value === 'plant' || phase.value === 'answer');
const showTicks = computed(() => phase.value !== 'intro');

const treeSpots = computed(() => {
  const count = trees.value;
  const mode = shownMode.value;
  if (!segments.value) return [];
  const spots: { left: number; top: number }[] = [];
  if (mode === 'loop') {
    for (let i = 0; i < count; i += 1) {
      const angle = -Math.PI / 2 + (i / Math.max(1, count)) * Math.PI * 2;
      spots.push({ left: 50 + Math.cos(angle) * 34, top: 46 + Math.sin(angle) * 28 });
    }
    return spots;
  }
  for (let i = 0; i < count; i += 1) {
    const along =
      mode === 'both' ? i / segments.value : mode === 'one' ? i / segments.value : (i + 1) / segments.value;
    spots.push({ left: 8 + along * 84, top: 62 });
  }
  return spots;
});

const ticks = computed(() => {
  if (!segments.value) return [];
  const marks: number[] = [];
  for (let i = 0; i <= segments.value; i += 1) marks.push(8 + (i / segments.value) * 84);
  return marks;
});

const modes: TreeMode[] = ['both', 'one', 'none', 'loop'];

watch(
  () => props.problem.id,
  () => {
    explore.value = props.problem.mode;
  },
);

watch(
  () => [props.step?.id, props.playing, shownMode.value, showTrees.value] as const,
  async () => {
    if (!showTrees.value) return;
    await nextTick();
    const nodes = treeEls.value.filter(Boolean);
    if (!nodes.length || !props.playing || props.reduced) {
      nodes.forEach((el) => {
        el.style.transform = '';
        el.style.opacity = '';
      });
      return;
    }
    animate(nodes, {
      scale: [0, 1],
      opacity: [0, 1],
      delay: stagger(Math.min(90, 900 / nodes.length)),
      duration: 420,
      ease: 'outBack',
    });
  },
);
</script>

<template>
  <div class="tree-wrap">
    <div class="tree-canvas" :class="{ loop: shownMode === 'loop' }">
      <svg v-if="shownMode !== 'loop'" viewBox="0 0 100 100" class="tree-road" preserveAspectRatio="none">
        <rect x="6" y="68" width="88" height="8" rx="4" class="road" />
        <template v-if="showTicks">
          <line
            v-for="(mark, index) in ticks"
            :key="index"
            :x1="mark"
            y1="64"
            :x2="mark"
            y2="80"
            class="tick"
          />
        </template>
      </svg>
      <svg v-else viewBox="0 0 100 100" class="tree-road">
        <ellipse cx="50" cy="46" rx="34" ry="28" class="ring" />
      </svg>
      <span
        v-for="(spot, index) in showTrees ? treeSpots : []"
        :key="`${shownMode}-${index}`"
        ref="treeEls"
        class="tree-token"
        :style="{ left: `${spot.left}%`, top: `${spot.top}%` }"
      >🌳</span>
      <p class="tree-count">{{ treeModeLabel(shownMode) }} · {{ trees }} 棵</p>
    </div>
    <div class="mode-row">
      <button
        v-for="mode in modes"
        :key="mode"
        class="btn-soft"
        :class="{ 'active-chip': explore === mode }"
        :disabled="playing"
        @click="explore = mode"
      >
        {{ treeModeLabel(mode) }} · {{ treeCount(segments, mode) }} 棵
      </button>
    </div>
  </div>
</template>
