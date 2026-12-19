<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { solveCombination } from '@/core/puzzles/wordProblems';
import type { CombinationProblem, DemoStep } from '@/core/puzzles/types';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import AnimatedNumber from '@/views/puzzles/AnimatedNumber.vue';

const props = defineProps<{
  problem: CombinationProblem;
  step: DemoStep | null;
  playing: boolean;
}>();

const selected = ref<(number | null)[]>([]);
const solved = computed(() => solveCombination(props.problem.groups.map((group) => group.items.length)));
const phase = computed(() => (props.step?.cue.type === 'combination' ? props.step.cue.phase : 'think'));
const activeIndex = computed(() => (props.step?.cue.type === 'combination' ? props.step.cue.groupIndex : -1));
const completed = computed(
  () => selected.value.length === props.problem.groups.length && selected.value.every((item) => item !== null),
);
const showFormula = computed(() => phase.value === 'pairs' || phase.value === 'answer' || completed.value);

watch(
  () => props.problem.id,
  () => {
    selected.value = [];
  },
);

watch(
  () => props.step?.id,
  () => {
    if (props.playing) selected.value = [];
  },
);

function pick(groupIndex: number, itemIndex: number): void {
  if (props.playing) return;
  selected.value = Array.from({ length: props.problem.groups.length }, (_, index) =>
    index === groupIndex ? itemIndex : (selected.value[index] ?? null),
  );
  soundEngine.playSelect();
}
</script>

<template>
  <div class="iq-stage">
    <div class="iq-legend-row" data-attention="legend">
      <span
        v-for="(group, index) in problem.groups"
        :key="group.label"
        class="iq-pill"
        :class="{
          blue: index === 0,
          emerald: index === 1,
          amber: index === 2,
          gold: activeIndex === index,
        }"
      >
        {{ group.label }}：{{ group.items.length }} 个
      </span>
      <span v-if="completed" class="iq-pill gold"> <ControlIconSvg name="check" :size="12" /> 已选齐一组 </span>
    </div>

    <div class="combination-board" data-attention="board" :style="{ '--groups': problem.groups.length }">
      <section
        v-for="(group, groupIndex) in problem.groups"
        :key="group.label"
        :data-attention="`board group-${groupIndex}`"
        class="combination-group"
        :class="{ active: activeIndex === groupIndex }"
      >
        <h3>{{ group.label }}</h3>
        <button
          v-for="(item, itemIndex) in group.items"
          :key="item"
          class="combination-item"
          :class="{ selected: selected[groupIndex] === itemIndex, clickable: !playing }"
          :title="`选择${group.label}中的${item}`"
          @click="pick(groupIndex, itemIndex)"
        >
          {{ item }}
        </button>
      </section>
    </div>

    <div
      v-if="showFormula"
      data-attention="formula"
      class="iq-formula-box"
      :class="{ highlight: phase === 'answer' || completed }"
    >
      <span class="iq-formula-tag"><ControlIconSvg name="ruler" :size="13" /> 搭配算式</span>
      <strong v-if="solved">
        {{ problem.groups.map((group) => group.items.length).join(' × ') }} = <AnimatedNumber :value="solved.total" /> 种
      </strong>
    </div>

    <div class="iq-interactive-tip">
      <span><ControlIconSvg name="footprints" :size="12" /> 每一列先点一个，看看自己能搭出哪一组。</span>
      <button v-if="completed" class="btn-soft iq-mini-btn" @click="selected = []">重新搭配</button>
    </div>
  </div>
</template>
