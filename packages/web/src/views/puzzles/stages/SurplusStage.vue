<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { solveSurplus, surplusBalanceText } from '@/core/puzzles/wordProblems';
import type { DemoStep, SurplusProblem } from '@/core/puzzles/types';
import { soundEngine } from '@/infrastructure/audio/soundEngine';

/**
 * 盈亏问题舞台：两种分法并排摆，每人分几个用物品图标表示，
 * 多/少用徽章标出；思考态可试人数，两种分法算出的总数对上就说明猜对。
 */
const props = defineProps<{
  problem: SurplusProblem;
  step: DemoStep | null;
  playing: boolean;
}>();

const guess = ref(5);
const solved = computed(() => solveSurplus(props.problem));
const phase = computed(() => (props.step?.cue.type === 'surplus' ? props.step.cue.phase : 'think'));
const showDiff = computed(() => phase.value === 'compare' || phase.value === 'divide' || phase.value === 'answer');
const showPersons = computed(() => phase.value === 'divide' || phase.value === 'answer');
const shownPersons = computed(() => (showPersons.value ? (solved.value?.persons ?? 0) : guess.value));
const guessTotalA = computed(() => props.problem.perA * guess.value + props.problem.balanceA);
const guessTotalB = computed(() => props.problem.perB * guess.value + props.problem.balanceB);
const guessMatched = computed(() => guessTotalA.value === guessTotalB.value && guessTotalA.value > 0);
/** 猜的人数下限：两种分法算出的总数都不能是负数（两亏题猜太少会算出负总数）。 */
const minGuess = computed(() =>
  Math.max(
    1,
    Math.ceil((1 - props.problem.balanceA) / props.problem.perA),
    Math.ceil((1 - props.problem.balanceB) / props.problem.perB),
  ),
);

guess.value = Math.max(5, minGuess.value);

watch(
  () => props.problem.id,
  () => {
    guess.value = Math.max(5, minGuess.value);
  },
);

function changeGuess(delta: number): void {
  if (props.playing) return;
  const next = Math.min(20, Math.max(minGuess.value, guess.value + delta));
  if (next === guess.value) return;
  guess.value = next;
  if (guessMatched.value) soundEngine.playMerge('+');
  else soundEngine.playSelect();
}

function balanceClass(balance: number): string {
  if (balance > 0) return 'surplus-badge more';
  if (balance < 0) return 'surplus-badge less';
  return 'surplus-badge exact';
}
</script>

<template>
  <div class="iq-stage">
    <div class="iq-legend-row" data-attention="legend">
      <span class="iq-pill blue">分{{ problem.itemName }}给{{ problem.receiverLabel }}</span>
      <span class="iq-pill emerald">同一堆{{ problem.itemName }}，两种分法</span>
      <span v-if="phase === 'answer' && solved" class="iq-pill gold">
        <ControlIconSvg name="check" :size="12" /> {{ solved.persons }} 人 · {{ solved.total }} {{ problem.unitLabel
        }}{{ problem.itemName }}
      </span>
    </div>

    <div class="surplus-board" data-attention="board">
      <div class="surplus-plan" data-attention="board plan-a">
        <span class="surplus-plan-title">分法一：每人 {{ problem.perA }} {{ problem.unitLabel }}</span>
        <span class="surplus-items">
          <i v-for="item in problem.perA" :key="`a-${item}`">{{ problem.itemEmoji }}</i>
        </span>
        <span :class="balanceClass(problem.balanceA)">
          {{ surplusBalanceText(problem.balanceA, problem.unitLabel) }}
        </span>
      </div>
      <div class="surplus-plan" data-attention="board plan-b">
        <span class="surplus-plan-title">分法二：每人 {{ problem.perB }} {{ problem.unitLabel }}</span>
        <span class="surplus-items">
          <i v-for="item in problem.perB" :key="`b-${item}`">{{ problem.itemEmoji }}</i>
        </span>
        <span :class="balanceClass(problem.balanceB)">
          {{ surplusBalanceText(problem.balanceB, problem.unitLabel) }}
        </span>
      </div>
    </div>

    <div class="surplus-diff" data-attention="diff" :class="{ revealed: showDiff }">
      <template v-if="showDiff && solved">
        每人多分 {{ solved.perDiff }} {{ problem.unitLabel }}，一共相差 {{ solved.totalDiff }}
        {{ problem.unitLabel }}
      </template>
      <template v-else>两种分法一共相差多少？</template>
    </div>

    <div class="surplus-persons" data-attention="persons">
      <span class="surplus-persons-label">{{ showPersons ? '人数' : '先猜人数' }}</span>
      <span class="surplus-person-icons">
        <i v-for="person in shownPersons" :key="`p-${person}`">🧑</i>
        <strong v-if="showPersons && solved">{{ solved.persons }} 人</strong>
        <strong v-else>{{ guess }} 人</strong>
      </span>
    </div>

    <div v-if="phase === 'answer' && solved" data-attention="formula" class="iq-formula-box highlight">
      <span class="iq-formula-tag"><ControlIconSvg name="book" :size="13" /> 盈亏问题</span>
      <strong>
        人数 = {{ solved.totalDiff }} ÷ {{ solved.perDiff }} = {{ solved.persons }} 人，总数 = {{ solved.total }}
        {{ problem.unitLabel }}
      </strong>
    </div>

    <div v-if="phase === 'think'" class="iq-interactive-tip">
      <span>
        <ControlIconSvg name="footprints" :size="12" />
        试一试人数：分法一算出 {{ guessTotalA }} {{ problem.unitLabel }}，分法二算出 {{ guessTotalB }}
        {{ problem.unitLabel }}{{ guessMatched ? '，对上了！' : '，还不一样。' }}
      </span>
      <div class="iq-btn-group">
        <button class="btn-soft iq-mini-btn" :disabled="playing || guess <= minGuess" @click="changeGuess(-1)">
          少 1 人
        </button>
        <button class="btn-soft iq-mini-btn" :disabled="playing || guess >= 20" @click="changeGuess(1)">
          <ControlIconSvg name="plus" :size="13" /> 多 1 人
        </button>
      </div>
    </div>
  </div>
</template>
