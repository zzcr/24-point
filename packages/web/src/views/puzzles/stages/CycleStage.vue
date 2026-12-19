<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { solveCycle } from '@/core/puzzles/wordProblems';
import type { DemoStep, CycleProblem } from '@/core/puzzles/types';
import { soundEngine } from '@/infrastructure/audio/soundEngine';

/**
 * 周期规律舞台：顶部圈出一组图案，下面按组摆开（整组 + 零头），
 * 思考态可一个一个往后摆；讲解时余数指的位置被圈出来。
 */
const props = defineProps<{
  problem: CycleProblem;
  step: DemoStep | null;
  playing: boolean;
}>();

const shown = ref(props.problem.items.length);
const solved = computed(() =>
  solveCycle(props.problem.items.length, props.problem.target, props.problem.countIndex ?? 0),
);
const phase = computed(() => (props.step?.cue.type === 'cycle' ? props.step.cue.phase : 'think'));
const displayCount = computed(() => (props.step ? props.problem.target : shown.value));
const displayGroups = computed(() => Math.floor(displayCount.value / props.problem.items.length));
const displayRemainder = computed(() => displayCount.value % props.problem.items.length);
/** 整组太多时只摆前几组和后两组，中间用省略 pill 表示，零头永远摆出来。 */
const visibleGroupIndexes = computed<number[]>(() => {
  const total = displayGroups.value;
  if (total <= 8) return Array.from({ length: total }, (_, index) => index);
  return [0, 1, 2, 3, -1, total - 2, total - 1];
});
const hiddenGroups = computed(() => Math.max(0, displayGroups.value - 6));
const revealAnswer = computed(() => phase.value === 'remainder' || phase.value === 'answer');
const answerItem = computed(() => props.problem.items[solved.value?.answerIndex ?? 0]);
const countItem = computed(() => props.problem.items[props.problem.countIndex ?? 0]);

watch(
  () => props.problem.id,
  () => {
    shown.value = props.problem.items.length;
  },
);

function addOne(): void {
  if (props.playing || shown.value >= props.problem.target) return;
  shown.value += 1;
  soundEngine.playSelect();
}

function resetShown(): void {
  if (props.playing) return;
  shown.value = props.problem.items.length;
  soundEngine.playUndo();
}

function cellClass(itemIndex: number, inRemainder: boolean): Record<string, boolean> {
  return {
    'cycle-cell': true,
    counted: revealAnswer.value && props.problem.mode === 'count' && itemIndex === (props.problem.countIndex ?? 0),
    'target-hit':
      revealAnswer.value &&
      props.problem.mode === 'nth' &&
      inRemainder &&
      itemIndex === (solved.value?.answerIndex ?? -1),
  };
}
</script>

<template>
  <div class="iq-stage">
    <div class="iq-legend-row" data-attention="legend">
      <span class="iq-pill blue">一组 {{ problem.items.length }} 个，一直重复</span>
      <span class="iq-pill emerald">
        {{ problem.mode === 'nth' ? `第 ${problem.target} 个是什么？` : `前 ${problem.target} 个里数一数` }}
      </span>
      <span v-if="phase === 'answer' && solved" class="iq-pill gold">
        <ControlIconSvg name="check" :size="12" />
        <template v-if="problem.mode === 'nth'">第 {{ problem.target }} 个是{{ answerItem?.label }}</template>
        <template v-else>{{ countItem?.label }}一共 {{ solved.count }} 个</template>
      </span>
    </div>

    <div class="cycle-pattern" data-attention="pattern">
      <span class="cycle-pattern-label">一组</span>
      <span
        v-for="(item, index) in problem.items"
        :key="`pattern-${index}`"
        class="cycle-pattern-item"
        :class="{ 'target-hit': revealAnswer && problem.mode === 'nth' && index === solved?.answerIndex }"
      >
        <i>{{ item.emoji }}</i>
        <small>{{ index + 1 }} · {{ item.label }}</small>
      </span>
    </div>

    <div class="cycle-sequence" data-attention="sequence">
      <template v-for="groupIndex in visibleGroupIndexes" :key="`group-${groupIndex}`">
        <span v-if="groupIndex === -1" class="cycle-ellipsis">…还有 {{ hiddenGroups }} 组…</span>
        <span v-else class="cycle-group">
          <i
            v-for="(item, itemIndex) in problem.items"
            :key="`g-${groupIndex}-${itemIndex}`"
            :class="cellClass(itemIndex, false)"
            >{{ item.emoji }}</i
          >
        </span>
      </template>
      <span v-if="displayRemainder > 0" class="cycle-group remainder">
        <i v-for="itemIndex in displayRemainder" :key="`rest-${itemIndex}`" :class="cellClass(itemIndex - 1, true)">{{
          problem.items[itemIndex - 1]?.emoji
        }}</i>
      </span>
      <span class="cycle-target" data-attention="target-item">
        <template v-if="revealAnswer && problem.mode === 'nth'">
          第 {{ problem.target }} 个：{{ answerItem?.emoji }} {{ answerItem?.label }}
        </template>
        <template v-else-if="revealAnswer && problem.mode === 'count' && solved">
          {{ countItem?.label }}：{{ solved.groups }} 组 + 零头 = {{ solved.count }} 个
        </template>
        <template v-else-if="problem.mode === 'count'">
          前 {{ problem.target }} 个里{{ countItem?.label }}有几个：？
        </template>
        <template v-else>第 {{ problem.target }} 个：？</template>
      </span>
    </div>

    <div v-if="phase === 'answer' && solved" data-attention="formula" class="iq-formula-box highlight">
      <span class="iq-formula-tag"><ControlIconSvg name="book" :size="13" /> 周期规律</span>
      <strong>
        {{ problem.target }} ÷ {{ problem.items.length }} = {{ solved.groups }} 组余
        {{ solved.remainder }}
        <template v-if="problem.mode === 'nth'">，第 {{ problem.target }} 个是{{ answerItem?.label }}</template>
        <template v-else>，{{ countItem?.label }}一共 {{ solved.count }} 个</template>
      </strong>
    </div>

    <div v-if="phase === 'think'" class="iq-interactive-tip">
      <span>
        <ControlIconSvg name="footprints" :size="12" />
        已经摆了 {{ shown }} 个（{{ displayGroups }} 整组{{
          displayRemainder ? `余 ${displayRemainder} 个` : ''
        }}），继续往后摆试试。
      </span>
      <div class="iq-btn-group">
        <button class="btn-soft iq-mini-btn" :disabled="playing || shown >= problem.target" @click="addOne">
          <ControlIconSvg name="plus" :size="13" /> 再摆一个
        </button>
        <button class="btn-soft iq-mini-btn" :disabled="playing" @click="resetShown">
          <ControlIconSvg name="refresh" :size="13" /> 回到一组
        </button>
      </div>
    </div>
  </div>
</template>
