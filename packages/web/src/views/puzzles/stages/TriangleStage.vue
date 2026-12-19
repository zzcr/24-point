<script setup lang="ts">
import { computed } from 'vue';
import { contentCatalog } from '@/application/contentCatalog';
import { pointsAttr } from '@/utils/svg';
import type { DemoStep, TriangleProblem } from '@/core/puzzles/types';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';

const props = defineProps<{
  problem: TriangleProblem;
  step: DemoStep | null;
  sweepIndex: number;
  foundIds: string[];
}>();

const emit = defineEmits<{
  pick: [id: string];
}>();

const figure = computed(() => contentCatalog.triFigure(props.problem.figureId));
const phase = computed(() => (props.step?.cue.type === 'triangles' ? props.step.cue.phase : 'intro'));
const activeId = computed(() => {
  if (props.step?.cue.type !== 'triangles' || props.step.cue.phase !== 'sweep') return '';
  return props.step.cue.ids[props.sweepIndex] ?? '';
});
const drawOrder = computed(() => [...figure.value.triangles].sort((a, b) => b.size - a.size));
const found = computed(() => new Set(props.foundIds));
</script>

<template>
  <div class="tri-wrap">
    <svg class="tri-svg" data-attention="board" :viewBox="figure.viewBox" role="img" aria-label="三角形图">
      <polygon
        v-for="tri in drawOrder"
        :key="tri.id"
        :points="pointsAttr(tri.points)"
        :data-attention="tri.id === activeId ? 'board active-tri' : 'board tri'"
        class="tri-shape"
        :class="{
          hot: tri.id === activeId,
          found: found.has(tri.id),
          rest: phase === 'sweep' && activeId && tri.id !== activeId,
        }"
        @click="emit('pick', tri.id)"
      />
      <line
        v-for="(edge, index) in figure.lines"
        :key="index"
        :x1="edge.x1"
        :y1="edge.y1"
        :x2="edge.x2"
        :y2="edge.y2"
        class="tri-line"
        data-attention="board line"
      />
    </svg>
    <div class="tri-picks">
      <template v-if="step !== null">
        <button
          v-for="tri in figure.triangles"
          :key="tri.id"
          class="btn-soft"
          :class="{ 'active-chip': found.has(tri.id) || tri.id === activeId }"
          @click="emit('pick', tri.id)"
        >
          {{ tri.name }}
        </button>
        <p class="tri-progress" data-attention="side">
          已点出 {{ foundIds.length }} / {{ figure.triangles.length }} 个
        </p>
      </template>
      <p v-else class="tri-progress">
        <ControlIconSvg name="footprints" :size="12" /> 先直接在左图里点出你找到的三角形（已点出
        {{ foundIds.length }} 个）
      </p>
    </div>
  </div>
</template>
