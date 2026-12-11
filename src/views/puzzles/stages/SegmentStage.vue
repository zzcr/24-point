<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { DemoStep, SegmentProblem } from '@/core/puzzles/types';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { solveSegment } from '@/core/puzzles/wordProblems';
import { soundEngine } from '@/infrastructure/audio/soundEngine';

const props = defineProps<{
  problem: SegmentProblem;
  step: DemoStep | null;
  playing: boolean;
}>();

const solved = computed(() => solveSegment(props.problem));
const phase = computed(() => (props.step?.cue.type === 'segment' ? props.step.cue.phase : 'think'));
const isGuided = computed(() => props.step !== null);

// sum-diff 支持切换「截长法」和「补短法」
const sumDiffMethod = ref<'cut' | 'pad'>('cut');
// age-diff 支持拖动年份滑块
const tryYears = ref(0);

watch(
  () => props.problem.id,
  () => {
    sumDiffMethod.value = 'cut';
    tryYears.value = 0;
  },
);

watch(
  () => [props.step?.id, props.problem.id] as const,
  () => {
    if (props.problem.mode !== 'age-diff') return;
    if (phase.value === 'solve' || phase.value === 'answer') {
      tryYears.value = solved.value?.yearsLater ?? 0;
    } else if (phase.value === 'intro') {
      tryYears.value = 0;
    }
  },
  { immediate: true },
);

const showAligned = computed(() => isGuided.value && phase.value !== 'intro');
const showNumbers = computed(() => phase.value === 'solve' || phase.value === 'answer');

// age-diff 实时年龄
const maxSliderYears = computed(() => Math.max(10, (solved.value?.yearsLater ?? 6) + 4));
const ageSmall = computed(() => props.problem.valA + tryYears.value);
const ageLarge = computed(() => props.problem.valB + tryYears.value);
const ageDiff = computed(() => props.problem.valB - props.problem.valA);
const ageRatio = computed(() => ageLarge.value / Math.max(1, ageSmall.value));
const ageMatched = computed(
  () => props.problem.mode === 'age-diff' && tryYears.value === (solved.value?.yearsLater ?? -1),
);

const partCount = computed(() => Math.max(2, Math.round(solved.value?.mult ?? 2)));
const partsList = computed(() => Array.from({ length: partCount.value }, (_, i) => i));

function setMethod(m: 'cut' | 'pad'): void {
  sumDiffMethod.value = m;
  soundEngine.playSelect();
}
</script>

<template>
  <div v-if="solved" class="iq-stage">
    <!-- 1. 和差问题线段图 -->
    <template v-if="problem.mode === 'sum-diff'">
      <div class="iq-legend-row">
        <span class="iq-pill blue" data-attention="legend">两数总和：{{ solved.sum }} {{ problem.unitLabel }}</span>
        <span class="iq-pill coral" data-attention="legend">两数相差：{{ solved.diff }} {{ problem.unitLabel }}</span>
        <div class="iq-btn-group">
          <button
            class="btn-soft iq-mini-btn"
            :class="{ 'active-chip': sumDiffMethod === 'cut' }"
            @click="setMethod('cut')"
          >
            <ControlIconSvg name="minus" :size="13" /> 截长法
          </button>
          <button
            class="btn-soft iq-mini-btn"
            :class="{ 'active-chip': sumDiffMethod === 'pad' }"
            @click="setMethod('pad')"
          >
            <ControlIconSvg name="plus" :size="13" /> 补短法
          </button>
        </div>
      </div>

      <div class="seg-board" data-attention="board">
        <div class="seg-row">
          <div class="seg-name" data-attention="board label">{{ problem.labelSmall }}</div>
          <div class="seg-track">
            <div
              class="seg-bar bar-small"
              data-attention="board small"
              :style="{ width: `${(solved.small / solved.large) * 86}%` }"
            >
              <span>{{ showNumbers ? `${solved.small} ${problem.unitLabel}` : '1 段' }}</span>
            </div>
            <div
              v-if="showAligned && sumDiffMethod === 'pad'"
              class="seg-bar bar-pad"
              data-attention="board diff"
              :style="{ width: `${(solved.diff / solved.large) * 86}%` }"
            >
              <span>+{{ solved.diff }}</span>
            </div>
          </div>
        </div>

        <div class="seg-row">
          <div class="seg-name" data-attention="board label">{{ problem.labelLarge }}</div>
          <div class="seg-track">
            <div
              class="seg-bar bar-large"
              data-attention="board large"
              :style="{ width: `${(solved.small / solved.large) * 86}%` }"
            >
              <span>{{ showNumbers ? `${solved.small} ${problem.unitLabel}` : '同样长' }}</span>
            </div>
            <div
              class="seg-bar bar-diff"
              data-attention="board diff"
              :class="{ 'is-cut': showAligned && sumDiffMethod === 'cut' }"
              :style="{ width: `${(solved.diff / solved.large) * 86}%` }"
            >
              <span>多 {{ solved.diff }}</span>
            </div>
          </div>
        </div>
      </div>

      <div v-if="showNumbers" data-attention="formula" class="iq-formula-box highlight">
        <span class="iq-formula-tag">
          <ControlIconSvg name="ruler" :size="13" /> {{ sumDiffMethod === 'cut' ? '截长法' : '补短法' }}
        </span>
        <strong v-if="sumDiffMethod === 'cut'">
          ({{ solved.sum }} − {{ solved.diff }}) ÷ 2 = {{ solved.small }}（{{ problem.labelSmall }}），
          {{ solved.small }} + {{ solved.diff }} = {{ solved.large }}（{{ problem.labelLarge }}）
        </strong>
        <strong v-else>
          ({{ solved.sum }} + {{ solved.diff }}) ÷ 2 = {{ solved.large }}（{{ problem.labelLarge }}），
          {{ solved.large }} − {{ solved.diff }} = {{ solved.small }}（{{ problem.labelSmall }}）
        </strong>
      </div>
    </template>

    <!-- 2. 和倍 / 差倍问题线段图 -->
    <template v-else-if="problem.mode === 'sum-mult' || problem.mode === 'diff-mult'">
      <div class="iq-legend-row">
        <span class="iq-pill blue" data-attention="legend"
          >{{ problem.labelLarge }} = {{ problem.labelSmall }} × {{ solved.mult }}</span
        >
        <span v-if="problem.mode === 'sum-mult'" class="iq-pill emerald" data-attention="legend">
          一共 1 + {{ solved.mult }} = {{ solved.mult + 1 }} 份 = {{ solved.sum }} {{ problem.unitLabel }}
        </span>
        <span v-else class="iq-pill coral" data-attention="legend">
          多出 {{ solved.mult }} − 1 = {{ solved.mult - 1 }} 份 = {{ solved.diff }} {{ problem.unitLabel }}
        </span>
      </div>

      <div class="seg-board" data-attention="board">
        <div class="seg-row">
          <div class="seg-name" data-attention="board label">{{ problem.labelSmall }} (1份)</div>
          <div class="seg-parts-track" :style="{ '--parts': partCount }">
            <div class="seg-unit-block block-small" data-attention="board unit">
              {{ showNumbers ? `${solved.small}${problem.unitLabel}` : '1份' }}
            </div>
          </div>
        </div>

        <div class="seg-row">
          <div class="seg-name" data-attention="board label">{{ problem.labelLarge }} ({{ partCount }}份)</div>
          <div class="seg-parts-track" :style="{ '--parts': partCount }">
            <div
              v-for="idx in partsList"
              :key="idx"
              :data-attention="idx > 0 ? 'board extra-unit' : 'board unit'"
              class="seg-unit-block"
              :class="{
                'block-match': idx === 0,
                'block-extra': problem.mode === 'diff-mult' && idx > 0 && showAligned,
                'block-sum': problem.mode === 'sum-mult' && idx > 0,
              }"
            >
              {{ showNumbers ? `${solved.small}${problem.unitLabel}` : '1份' }}
            </div>
          </div>
        </div>
      </div>

      <div v-if="showNumbers" data-attention="formula" class="iq-formula-box highlight">
        <span class="iq-formula-tag">
          <ControlIconSvg name="ruler" :size="13" /> {{ problem.mode === 'sum-mult' ? '和倍' : '差倍' }}
        </span>
        <strong v-if="problem.mode === 'sum-mult'">
          1 份 = {{ solved.sum }} ÷ ({{ solved.mult }} + 1) = {{ solved.small }} {{ problem.unitLabel }}；
          {{ problem.labelLarge }} = {{ solved.small }} × {{ solved.mult }} = {{ solved.large }} {{ problem.unitLabel }}
        </strong>
        <strong v-else>
          1 份 = {{ solved.diff }} ÷ ({{ solved.mult }} − 1) = {{ solved.small }} {{ problem.unitLabel }}；
          {{ problem.labelLarge }} = {{ solved.small }} × {{ solved.mult }} = {{ solved.large }} {{ problem.unitLabel }}
        </strong>
      </div>
    </template>

    <!-- 3. 年龄问题（差不变动态滑块） -->
    <template v-else>
      <div class="iq-legend-row">
        <span class="iq-pill gold" data-attention="legend">
          <ControlIconSvg name="lock" :size="12" /> 年龄差永远 = {{ ageDiff }} 岁
        </span>
        <span class="iq-pill" data-attention="legend" :class="ageMatched ? 'emerald' : 'blue'">
          当前倍数：{{ Number.isInteger(ageRatio) ? `${ageRatio} 倍` : `${ageRatio.toFixed(1)} 倍` }}
          <template v-if="ageMatched"> · <ControlIconSvg name="target" :size="12" /> 正好达标！</template>
        </span>
      </div>

      <div class="seg-board" data-attention="board">
        <div class="seg-row">
          <div class="seg-name" data-attention="board label">{{ problem.labelSmall }}</div>
          <div class="seg-track">
            <div
              class="seg-bar bar-small"
              data-attention="board small"
              :style="{ width: `${Math.min(92, (ageSmall / Math.max(ageLarge, solved.large)) * 88)}%` }"
            >
              <span>{{ ageSmall }} 岁</span>
            </div>
          </div>
        </div>

        <div class="seg-row">
          <div class="seg-name" data-attention="board label">{{ problem.labelLarge }}</div>
          <div class="seg-track">
            <div
              class="seg-bar bar-large"
              data-attention="board large"
              :style="{ width: `${Math.min(92, (ageSmall / Math.max(ageLarge, solved.large)) * 88)}%` }"
            >
              <span>{{ ageSmall }} 岁</span>
            </div>
            <div
              class="seg-bar bar-diff age-locked"
              data-attention="board diff"
              :style="{ width: `${Math.min(80, (ageDiff / Math.max(ageLarge, solved.large)) * 88)}%` }"
            >
              <span>差 {{ ageDiff }} 岁</span>
            </div>
          </div>
        </div>
      </div>

      <div class="try-panel iq-slider-panel">
        <div class="try-title">
          <ControlIconSvg name="hourglass" :size="13" /> 拖动时间滑块：<b>{{
            tryYears === 0 ? '今年（0年后）' : `${tryYears} 年后`
          }}</b>
          （{{ problem.labelSmall }} {{ ageSmall }} 岁，{{ problem.labelLarge }} {{ ageLarge }} 岁）
        </div>
        <input v-model.number="tryYears" class="try-range" type="range" min="0" :max="maxSliderYears" />
      </div>

      <div v-if="ageMatched || showNumbers" data-attention="formula" class="iq-formula-box highlight">
        <span class="iq-formula-tag"><ControlIconSvg name="ruler" :size="13" /> 差不变</span>
        <strong>
          差 {{ ageDiff }} ÷ ({{ solved.mult }} − 1) = {{ solved.small }} 岁 → {{ solved.small }} − {{ problem.valA }} =
          {{ solved.yearsLater }} 年后
        </strong>
      </div>
    </template>
  </div>
</template>
