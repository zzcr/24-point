<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { solveAverage } from '@/core/puzzles/wordProblems';
import type { AverageProblem, DemoStep } from '@/core/puzzles/types';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import AnimatedNumber from '@/views/puzzles/AnimatedNumber.vue';

const props = defineProps<{
  problem: AverageProblem;
  step: DemoStep | null;
  playing: boolean;
}>();

const guess = ref(Math.min(...props.problem.values));
const solved = computed(() => solveAverage(props.problem.values));
const phase = computed(() => (props.step?.cue.type === 'average' ? props.step.cue.phase : 'think'));
const minValue = computed(() => Math.min(...props.problem.values));
const maxValue = computed(() => Math.max(...props.problem.values));
const isCpa = computed(() => phase.value === 'concrete' || phase.value === 'morph');
const levelled = computed(() => phase.value === 'level' || phase.value === 'answer');
const showFormula = computed(() => phase.value === 'total' || phase.value === 'level' || phase.value === 'answer');
const balanced = computed(() => solved.value !== null && guess.value === solved.value.average);

watch(
  () => props.problem.id,
  () => {
    guess.value = Math.min(...props.problem.values);
  },
);

function updateGuess(event: Event): void {
  const value = Number((event.target as HTMLInputElement).value);
  guess.value = value;
  if (solved.value && value === solved.value.average) soundEngine.playSolved();
  else soundEngine.playSelect();
}
</script>

<template>
  <div class="iq-stage">
    <div class="iq-legend-row" data-attention="legend">
      <span class="iq-pill blue">{{ problem.rowLabel }}</span>
      <span v-if="showFormula && solved" class="iq-pill emerald">总数 <AnimatedNumber :value="solved.total" /> {{ problem.unitLabel }}</span>
      <span v-if="isCpa" class="iq-pill amber">{{ phase === 'morph' ? '变形：方块连成条形' : '具体量：方块堆' }}</span>
      <span v-else-if="!levelled" class="iq-pill amber">现在猜 {{ guess }} {{ problem.unitLabel }}</span>
      <span v-if="balanced" class="iq-pill gold"> <ControlIconSvg name="check" :size="12" /> 这条线正好平了 </span>
    </div>

    <div class="average-chart" data-attention="board" :style="{ '--max-value': maxValue }">
      <div
        v-for="(value, index) in problem.values"
        :key="index"
        class="average-column"
        data-attention="board column cpa-pile cpa-bar"
      >
        <span class="average-value"><AnimatedNumber :value="levelled ? (solved?.average ?? value) : value" /></span>
        <div class="average-bar">
          <div
            class="average-bar-fill"
            :class="{ 'cpa-concrete': phase === 'concrete', 'cpa-morph': phase === 'morph' }"
            :style="{ height: `${((levelled ? (solved?.average ?? value) : value) / maxValue) * 100}%` }"
          >
            <span class="cpa-fill-blocks"></span>
            <span class="cpa-fill-solid"></span>
          </div>
        </div>
        <span class="average-label">第{{ index + 1 }}次</span>
      </div>
      <div
        v-if="!levelled && !isCpa"
        class="average-guess-line"
        data-attention="board guess"
        :style="{ '--guess-ratio': guess / maxValue }"
      ></div>
    </div>

    <div v-if="showFormula" data-attention="formula" class="iq-formula-box" :class="{ highlight: phase === 'answer' }">
      <template v-if="phase === 'total'">
        <span class="iq-formula-tag"><ControlIconSvg name="book" :size="13" /> 先求总数</span>
        <strong v-if="solved"> {{ problem.values.join(' + ') }} = {{ solved.total }} {{ problem.unitLabel }} </strong>
      </template>
      <template v-else>
        <span class="iq-formula-tag"><ControlIconSvg name="book" :size="13" /> 平均数</span>
        <strong v-if="solved">
          {{ solved.total }} ÷ {{ problem.values.length }} = {{ solved.average }} {{ problem.unitLabel }}
        </strong>
      </template>
    </div>

    <div v-if="phase !== 'answer' && !isCpa" class="iq-interactive-tip">
      <span><ControlIconSvg name="footprints" :size="12" /> 拖动滑块，猜一猜虚线放在哪里，上下才差不多平。</span>
      <input
        class="iq-slider"
        type="range"
        :min="minValue"
        :max="maxValue"
        step="1"
        :value="guess"
        :disabled="playing"
        aria-label="猜平均数"
        @input="updateGuess"
      />
    </div>
  </div>
</template>
