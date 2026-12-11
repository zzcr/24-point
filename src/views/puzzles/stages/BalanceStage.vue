<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { BalanceProblem, DemoStep } from '@/core/puzzles/types';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { solveBalance } from '@/core/puzzles/wordProblems';
import { soundEngine } from '@/infrastructure/audio/soundEngine';

const props = defineProps<{
  problem: BalanceProblem;
  step: DemoStep | null;
  playing: boolean;
}>();

const solved = computed(() => solveBalance(props.problem.countA, props.problem.countB));
const phase = computed(() => (props.step?.cue.type === 'balance' ? props.step.cue.phase : 'think'));
const showFormula = computed(() => isBalanced.value || phase.value === 'move' || phase.value === 'answer');

// 孩子手动搬动的数量（非自动播放时可自由交互）
const manualMoved = ref<number | null>(null);

watch(
  () => props.problem.id,
  () => {
    manualMoved.value = null;
  },
);

watch(
  () => props.step?.id,
  () => {
    if (props.playing) manualMoved.value = null;
  },
);

const movedCount = computed(() => {
  if (manualMoved.value !== null) return manualMoved.value;
  if (phase.value === 'move' || phase.value === 'answer') {
    return solved.value?.moveCount ?? 0;
  }
  return 0;
});

const currentA = computed(() => props.problem.countA - movedCount.value);
const currentB = computed(() => props.problem.countB + movedCount.value);
const currentDiff = computed(() => Math.abs(currentA.value - currentB.value));
const isBalanced = computed(() => currentA.value === currentB.value);
const showDiffGuide = computed(() => (props.step !== null && phase.value !== 'intro') || manualMoved.value !== null);

const maxCols = computed(() => Math.max(props.problem.countA, currentB.value));

function moveOneDown(): void {
  if (props.playing) return;
  const cur = movedCount.value;
  if (cur >= props.problem.countA) return;
  manualMoved.value = cur + 1;
  if (props.problem.countA - (cur + 1) === props.problem.countB + (cur + 1)) {
    soundEngine.playSolved();
  } else {
    soundEngine.playMerge('+');
  }
}

function moveOneUp(): void {
  if (props.playing) return;
  const cur = movedCount.value;
  if (cur <= 0) return;
  manualMoved.value = cur - 1;
  soundEngine.playUndo();
}
</script>

<template>
  <div class="iq-stage">
    <!-- 状态指示条 -->
    <div class="iq-legend-row" data-attention="legend">
      <span class="iq-pill blue">{{ problem.rowALabel }}：{{ currentA }} 个</span>
      <span class="iq-pill emerald">{{ problem.rowBLabel }}：{{ currentB }} 个</span>
      <span v-if="isBalanced" class="iq-pill gold">
        <ControlIconSvg name="check" :size="12" /> 两排一样多啦！（移了 {{ movedCount }} 个）
      </span>
      <span v-else class="iq-pill coral">
        相差 {{ currentDiff }} 个{{ currentA > currentB ? '（上排多）' : '（下排多）' }}
      </span>
    </div>

    <!-- 对齐的两排积木 -->
    <div class="balance-board" data-attention="board">
      <div class="balance-row">
        <div class="balance-label" data-attention="board label">{{ problem.rowALabel }}</div>
        <div class="balance-items" :style="{ '--cols': maxCols }">
          <button
            v-for="i in currentA"
            :key="`a-${i}`"
            :data-attention="showDiffGuide && i > problem.countB && !isBalanced ? 'board excess' : 'board row-a'"
            class="balance-token row-a"
            :class="{
              'is-excess': showDiffGuide && i > problem.countB && !isBalanced,
              clickable: !playing,
            }"
            title="点我移 1 个到下面"
            @click="moveOneDown"
          >
            {{ problem.itemEmoji }}
          </button>
        </div>
      </div>

      <div class="balance-row">
        <div class="balance-label" data-attention="board label">{{ problem.rowBLabel }}</div>
        <div class="balance-items" :style="{ '--cols': maxCols }">
          <button
            v-for="i in currentB"
            :key="`b-${i}`"
            :data-attention="i > problem.countB ? 'board moved' : 'board row-b'"
            class="balance-token row-b"
            :class="{
              'is-moved': i > problem.countB,
              clickable: !playing && i > problem.countB,
            }"
            :title="i > problem.countB ? '点我放回上面' : undefined"
            @click="i > problem.countB && moveOneUp()"
          >
            {{ problem.itemEmoji }}
          </button>
        </div>
      </div>
    </div>

    <!-- 实时算式黑板（仅自己配平或引导到移动步骤才显示） -->
    <div v-if="showFormula" data-attention="formula" class="iq-formula-box" :class="{ highlight: isBalanced }">
      <span class="iq-formula-tag"><ControlIconSvg name="book" :size="13" /> 口诀</span>
      <strong v-if="solved">
        多出 {{ problem.countA }} − {{ problem.countB }} = {{ solved.diff }} 个 → 平分一半：{{ solved.diff }} ÷ 2 =
        {{ solved.moveCount }} 个
      </strong>
    </div>

    <!-- 互动操作栏 -->
    <div class="iq-interactive-tip">
      <span><ControlIconSvg name="footprints" :size="12" /> 点击上排{{ problem.itemName }}或点按钮亲手搬一搬：</span>
      <div class="iq-btn-group">
        <button class="btn-soft iq-mini-btn" :disabled="playing || currentA <= 0" @click="moveOneDown">
          <ControlIconSvg name="chevron-down" :size="13" /> 往下移 1 个
        </button>
        <button class="btn-soft iq-mini-btn" :disabled="playing || movedCount <= 0" @click="moveOneUp">
          <ControlIconSvg name="chevron-up" :size="13" /> 放回 1 个
        </button>
        <button v-if="manualMoved !== null" class="btn-soft iq-mini-btn" @click="manualMoved = null">重置</button>
      </div>
    </div>
  </div>
</template>
