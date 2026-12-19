<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { DemoStep, QueueProblem } from '@/core/puzzles/types';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { solveQueue } from '@/core/puzzles/wordProblems';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import AnimatedNumber from '@/views/puzzles/AnimatedNumber.vue';

const props = defineProps<{
  problem: QueueProblem;
  step: DemoStep | null;
  playing: boolean;
}>();

const solved = computed(() => solveQueue(props.problem.mode, props.problem.numA, props.problem.numB));
const phase = computed(() => (props.step?.cue.type === 'queue' ? props.step.cue.phase : 'think'));
const isGuided = computed(() => props.step !== null);

// 允许孩子点击队伍里的任意位置，自己体验位置变化
const customHeroIdx = ref<number | null>(null);

watch(
  () => props.problem.id,
  () => {
    customHeroIdx.value = null;
  },
);

const totalPeople = computed(() => solved.value?.total ?? 8);
const activeHeroIdx = computed(() =>
  !props.playing && customHeroIdx.value !== null ? customHeroIdx.value : (solved.value?.heroIndex ?? 0),
);
const partnerIdx = computed(() => solved.value?.partnerIndex ?? -1);

const people = computed(() => Array.from({ length: totalPeople.value }, (_, i) => i));

const leftCount = computed(() => activeHeroIdx.value);
const rightCount = computed(() => totalPeople.value - 1 - activeHeroIdx.value);
const leftRank = computed(() => activeHeroIdx.value + 1);
const rightRank = computed(() => totalPeople.value - activeHeroIdx.value);

const showMarks = computed(() => (isGuided.value && phase.value !== 'intro') || customHeroIdx.value !== null);
const showFormula = computed(() => phase.value === 'adjust' || phase.value === 'answer');

function pickPerson(idx: number): void {
  if (props.playing || props.problem.mode === 'between') return;
  customHeroIdx.value = idx;
  soundEngine.playSelect();
}

function personRole(idx: number): string {
  if (props.problem.mode === 'between') {
    if (idx === activeHeroIdx.value) return 'hero';
    if (idx === partnerIdx.value) return 'partner';
    if (showMarks.value && idx > activeHeroIdx.value && idx < partnerIdx.value) return 'between';
    return 'dim';
  }
  if (idx === activeHeroIdx.value) return 'hero';
  if (!showMarks.value) return 'normal';
  return idx < activeHeroIdx.value ? 'left-group' : 'right-group';
}

const liveFormula = computed(() => {
  if (props.problem.mode === 'front-back') {
    return `前面 ${leftCount.value} + 后面 ${rightCount.value} + 自己 1 = ${totalPeople.value} 人`;
  }
  if (props.problem.mode === 'rank-both') {
    return `左数第 ${leftRank.value} + 右数第 ${rightRank.value} − 重复的自己 1 = ${totalPeople.value} 人`;
  }
  const betweenCount = Math.max(0, partnerIdx.value - activeHeroIdx.value - 1);
  return `${props.problem.numB} − ${props.problem.numA} − 1 = ${betweenCount} 人`;
});
</script>

<template>
  <div class="iq-stage">
    <!-- 顶部可视化括号标注 -->
    <div v-if="showMarks" class="iq-legend-row" data-attention="legend">
      <template v-if="problem.mode === 'front-back'">
        <span class="iq-pill blue">前面 <AnimatedNumber :value="leftCount" /> 人</span>
        <span class="iq-pill gold"><ControlIconSvg name="user" :size="12" /> {{ problem.heroName }} (+1)</span>
        <span class="iq-pill emerald">后面 <AnimatedNumber :value="rightCount" /> 人</span>
      </template>
      <template v-else-if="problem.mode === 'rank-both'">
        <span class="iq-pill blue">← 从左数到{{ problem.heroName }}：{{ leftRank }} 人</span>
        <span class="iq-pill coral"><ControlIconSvg name="user" :size="12" /> 被数了 2 次 (−1)</span>
        <span class="iq-pill amber">从右数到{{ problem.heroName }}：{{ rightRank }} 人 →</span>
      </template>
      <template v-else>
        <span class="iq-pill gold">第 {{ problem.numA }}：{{ problem.heroName }}</span>
        <span class="iq-pill emerald">中间隔着 {{ solved?.answer ?? 0 }} 人</span>
        <span class="iq-pill coral">第 {{ problem.numB }}：{{ problem.partnerName ?? '小红' }}</span>
      </template>
    </div>

    <!-- 卡通排队舞台 -->
    <div class="queue-track" data-attention="board">
      <button
        v-for="idx in people"
        :key="idx"
        :data-attention="`board ${personRole(idx)}`"
        class="queue-person"
        :class="[
          personRole(idx),
          {
            'overlap-hero': problem.mode === 'rank-both' && showMarks && idx === activeHeroIdx,
            clickable: !playing && problem.mode !== 'between',
          },
        ]"
        :title="problem.mode !== 'between' ? '点我试试站在这里' : undefined"
        :aria-label="`队列第 ${idx + 1} 位`"
        @click="pickPerson(idx)"
      >
        <span v-if="idx === activeHeroIdx" class="queue-crown">
          <template v-if="problem.mode === 'rank-both' && showMarks">×2</template>
          <ControlIconSvg v-else name="medal" :size="12" />
        </span>
        <span v-else-if="idx === partnerIdx" class="queue-crown partner">
          <ControlIconSvg name="flag" :size="12" />
        </span>
        <span
          v-else-if="problem.mode === 'between' && showMarks && idx > activeHeroIdx && idx < partnerIdx"
          class="queue-crown between-check"
        >
          <ControlIconSvg name="check" :size="12" />
        </span>

        <span class="queue-avatar">
          {{ idx === activeHeroIdx ? '🧒' : idx === partnerIdx ? '👧' : idx % 2 === 0 ? '🙂' : '😊' }}
        </span>
        <span class="queue-num">{{ idx + 1 }}</span>
      </button>
    </div>

    <!-- 实时算式黑板（仅引导到算式步骤才揭晓，不提前剧透） -->
    <div v-if="showFormula" data-attention="formula" class="iq-formula-box highlight">
      <span class="iq-formula-tag"><ControlIconSvg name="ruler" :size="13" /> 算式</span>
      <strong>{{ liveFormula }}</strong>
    </div>

    <div v-if="problem.mode !== 'between'" class="iq-interactive-tip">
      <span
        ><ControlIconSvg name="footprints" :size="12" /> 动手试一试：点击队列里的任意小朋友，看看{{
          problem.heroName
        }}换位置后算式怎么变！</span
      >
      <button v-if="customHeroIdx !== null" class="btn-soft iq-mini-btn" @click="customHeroIdx = null">还原原题</button>
    </div>
  </div>
</template>
