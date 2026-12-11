<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { solveSubstitution } from '@/core/puzzles/wordProblems';
import type { DemoStep, SubstitutionProblem } from '@/core/puzzles/types';
import { soundEngine } from '@/infrastructure/audio/soundEngine';

const props = defineProps<{
  problem: SubstitutionProblem;
  step: DemoStep | null;
  playing: boolean;
}>();

const activeLink = ref(0);
const solved = computed(() => solveSubstitution(props.problem.chain));
const phase = computed(() => (props.step?.cue.type === 'substitution' ? props.step.cue.phase : 'think'));
const guidedIndex = computed(() => (props.step?.cue.type === 'substitution' ? props.step.cue.linkIndex : 0));
const currentIndex = computed(() => (props.playing ? guidedIndex.value : activeLink.value));
const showFormula = computed(() => phase.value === 'multiply' || phase.value === 'answer');
const firstName = computed(() => props.problem.chain[0]?.fromName ?? '');

watch(
  () => props.problem.id,
  () => {
    activeLink.value = 0;
  },
);

watch(
  () => props.step?.id,
  () => {
    if (props.playing) activeLink.value = guidedIndex.value;
  },
);

function selectLink(index: number): void {
  if (props.playing) return;
  activeLink.value = index;
  soundEngine.playSelect();
}
</script>

<template>
  <div class="iq-stage">
    <div class="iq-legend-row" data-attention="legend">
      <span class="iq-pill blue">先读关系</span>
      <span class="iq-pill emerald">再串起来换</span>
      <span v-if="showFormula && solved" class="iq-pill gold">
        <ControlIconSvg name="check" :size="12" /> 答案是 {{ solved.multiplierText }} 个
      </span>
    </div>

    <div class="substitution-chain" data-attention="board">
      <button
        v-for="(link, index) in problem.chain"
        :key="`${link.fromName}-${link.toName}`"
        :data-attention="`board link-${index}`"
        class="substitution-link"
        :class="{ active: currentIndex === index, clickable: !playing }"
        :title="`${link.fromCount} 个${link.fromName} = ${link.toCount} 个${link.toName}`"
        @click="selectLink(index)"
      >
        <span class="substitution-side">
          <b>{{ link.fromCount }}</b>
          <span>{{ link.fromEmoji }}</span>
          <small>{{ link.fromName }}</small>
        </span>
        <span class="substitution-equals">
          <ControlIconSvg name="arrow-right" :size="14" />
        </span>
        <span class="substitution-side">
          <b>{{ link.toCount }}</b>
          <span>{{ link.toEmoji }}</span>
          <small>{{ link.toName }}</small>
        </span>
      </button>
    </div>

    <div v-if="showFormula" data-attention="formula" class="iq-formula-box highlight">
      <span class="iq-formula-tag"><ControlIconSvg name="book" :size="13" /> 等量代换</span>
      <strong v-if="solved">
        {{ problem.chain.map((link) => `${link.fromCount}÷${link.toCount}`).join(' × ') }} =
        {{ solved.multiplierText }} 个{{ firstName }}
      </strong>
    </div>

    <div class="iq-interactive-tip">
      <span><ControlIconSvg name="footprints" :size="12" /> 点一张关系卡，自己读一读它表示什么。</span>
    </div>
  </div>
</template>
