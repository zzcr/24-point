<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { solveArea } from '@/core/puzzles/wordProblems';
import type { AreaProblem, DemoStep } from '@/core/puzzles/types';
import { soundEngine } from '@/infrastructure/audio/soundEngine';

const props = defineProps<{
  problem: AreaProblem;
  step: DemoStep | null;
  playing: boolean;
}>();

const activePart = ref(0);
const solved = computed(() => solveArea(props.problem.parts));
const phase = computed(() => (props.step?.cue.type === 'area' ? props.step.cue.phase : 'think'));
const guidedPart = computed(() => (props.step?.cue.type === 'area' ? props.step.cue.partIndex : 0));
const currentPart = computed(() => (props.playing ? guidedPart.value : activePart.value));
const showFormula = computed(() => phase.value === 'calculate' || phase.value === 'answer');
const maxWidth = computed(() => Math.max(...props.problem.parts.map((part) => part.widthMeters)));
const maxHeight = computed(() => Math.max(...props.problem.parts.map((part) => part.heightMeters)));

watch(
  () => props.problem.id,
  () => {
    activePart.value = 0;
  },
);

watch(
  () => props.step?.id,
  () => {
    if (props.playing) activePart.value = guidedPart.value;
  },
);

function selectPart(index: number): void {
  if (props.playing) return;
  activePart.value = index;
  soundEngine.playSelect();
}
</script>

<template>
  <div class="iq-stage">
    <div class="iq-legend-row" data-attention="legend">
      <span class="iq-pill blue">先拆分</span>
      <span class="iq-pill emerald">分别算面积</span>
      <span v-if="phase === 'answer' && solved" class="iq-pill gold">
        <ControlIconSvg name="check" :size="12" /> 共 {{ solved.total }} 平方米
      </span>
    </div>

    <div class="area-board" data-attention="board" :class="{ split: phase !== 'intro' }">
      <button
        v-for="(part, index) in problem.parts"
        :key="part.label"
        :data-attention="`board part-${index}`"
        class="area-part"
        :class="{ active: currentPart === index, clickable: !playing }"
        :style="{
          width: `${(part.widthMeters / maxWidth) * 100}%`,
          height: `${(part.heightMeters / maxHeight) * 100}%`,
        }"
        :title="`${part.label}：${part.widthMeters}×${part.heightMeters}`"
        @click="selectPart(index)"
      >
        <b>{{ part.label }}</b>
        <span>{{ part.widthMeters }}m × {{ part.heightMeters }}m</span>
        <em v-if="showFormula && solved">{{ solved.parts[index] }}㎡</em>
      </button>
    </div>

    <div v-if="showFormula" data-attention="formula" class="iq-formula-box" :class="{ highlight: phase === 'answer' }">
      <span class="iq-formula-tag"><ControlIconSvg name="ruler" :size="13" /> 面积</span>
      <strong v-if="solved">{{ solved.parts.join(' + ') }} = {{ solved.total }} 平方米</strong>
    </div>

    <div class="iq-interactive-tip">
      <span><ControlIconSvg name="footprints" :size="12" /> 点每一块，检查它的宽和高分别是多少。</span>
    </div>
  </div>
</template>
