<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { solveRemainder } from '@/core/puzzles/wordProblems';
import type { DemoStep, RemainderProblem } from '@/core/puzzles/types';
import { soundEngine } from '@/infrastructure/audio/soundEngine';

const props = defineProps<{
  problem: RemainderProblem;
  step: DemoStep | null;
  playing: boolean;
  sweepIndex: number;
}>();

const packed = ref(0);
const solved = computed(() => solveRemainder(props.problem.totalItems, props.problem.groupSize));
const phase = computed(() => (props.step?.cue.type === 'remainder' ? props.step.cue.phase : 'think'));
const guidedPacked = computed(() => {
  const groups = solved.value?.groups ?? 0;
  if (phase.value === 'groups') return Math.min(props.sweepIndex + 1, groups);
  if (phase.value === 'remainder' || phase.value === 'answer') return groups;
  return 0;
});
const currentPacked = computed(() => (props.step ? guidedPacked.value : packed.value));
const used = computed(() => currentPacked.value * props.problem.groupSize);
const left = computed(() => Math.max(0, props.problem.totalItems - used.value));
const showFormula = computed(() => phase.value === 'answer');
const visibleEmojiCount = computed(() => Math.min(props.problem.groupSize, 6));
const hiddenEmojiCount = computed(() => Math.max(0, props.problem.groupSize - visibleEmojiCount.value));

watch(
  () => props.problem.id,
  () => {
    packed.value = 0;
  },
);

function packOne(): void {
  if (props.playing || !solved.value || packed.value >= solved.value.groups) return;
  packed.value += 1;
  soundEngine.playMerge('+');
}

function unpackOne(): void {
  if (props.playing || packed.value <= 0) return;
  packed.value -= 1;
  soundEngine.playUndo();
}
</script>

<template>
  <div class="iq-stage">
    <div class="iq-legend-row" data-attention="legend">
      <span class="iq-pill blue">{{ problem.totalItems }} 个{{ problem.itemName }}</span>
      <span class="iq-pill emerald">每{{ problem.containerName }} {{ problem.groupSize }} 个</span>
      <span v-if="phase === 'answer' && solved" class="iq-pill gold">
        <ControlIconSvg name="check" :size="12" /> {{ solved.groups }} 袋余 {{ solved.remainder }} 个
      </span>
    </div>

    <div class="remainder-board" data-attention="board">
      <div
        v-for="group in currentPacked"
        :key="`bag-${group}`"
        :data-attention="phase === 'groups' && group === currentPacked ? 'board latest-bag' : 'board bag'"
        class="remainder-bag"
        :class="{ latest: phase === 'groups' && group === currentPacked }"
      >
        <span class="remainder-bag-title">{{ problem.containerName }} {{ group }}</span>
        <span class="remainder-items">
          <i v-for="item in visibleEmojiCount" :key="item">{{ problem.itemEmoji }}</i>
          <i v-if="hiddenEmojiCount > 0" class="remainder-more">+{{ hiddenEmojiCount }}</i>
        </span>
      </div>
      <div class="remainder-rest" data-attention="board rest">
        <span>还没装进去</span>
        <strong>{{ left }} 个</strong>
      </div>
    </div>

    <div v-if="showFormula" data-attention="formula" class="iq-formula-box" :class="{ highlight: phase === 'answer' }">
      <span class="iq-formula-tag"><ControlIconSvg name="book" :size="13" /> 有余数除法</span>
      <strong v-if="solved">
        {{ problem.totalItems }} ÷ {{ problem.groupSize }} = {{ solved.groups }} 袋 …… {{ solved.remainder }} 个
      </strong>
    </div>

    <div v-if="phase !== 'answer'" class="iq-interactive-tip">
      <span><ControlIconSvg name="footprints" :size="12" /> 先自己装一装，看最后剩下几个。</span>
      <div class="iq-btn-group">
        <button
          class="btn-soft iq-mini-btn"
          :disabled="playing || currentPacked >= (solved?.groups ?? 0)"
          @click="packOne"
        >
          <ControlIconSvg name="plus" :size="13" /> 再装一袋
        </button>
        <button class="btn-soft iq-mini-btn" :disabled="playing || currentPacked <= 0" @click="unpackOne">
          <ControlIconSvg name="refresh" :size="13" /> 倒出一袋
        </button>
      </div>
    </div>
  </div>
</template>
