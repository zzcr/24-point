<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { DemoStep, TankProblem } from '@/core/puzzles/types';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { fracText, solveTank } from '@/core/puzzles/wordProblems';
import { useClock } from '@/views/puzzles/useClock';

const props = defineProps<{
  problem: TankProblem;
  step: DemoStep | null;
  playing: boolean;
  reduced: boolean;
  pace: number;
}>();

const clock = useClock();
const level = ref(0);
const scrubHour = ref(0);
const manualScrub = ref(false);

const solved = computed(() => solveTank(props.problem.mode, props.problem.hoursA, props.problem.hoursB));
const phase = computed(() => (props.step?.cue.type === 'tank' ? props.step.cue.phase : 'think'));
const totalHours = computed(() => solved.value?.hours ?? 1);
const gridSlices = computed(() => solved.value?.ticks ?? 6);
const showAnswer = computed(
  () => phase.value === 'together' || phase.value === 'answer' || (manualScrub.value && level.value >= 0.99),
);

const slices = computed(() =>
  Array.from({ length: gridSlices.value }, (_, i) => ({
    index: i,
    y: 26 + ((gridSlices.value - 1 - i) / gridSlices.value) * 168,
    h: 168 / gridSlices.value,
  })),
);

function targetLevel(): number {
  const hoursA = props.problem.hoursA;
  const hoursB = props.problem.hoursB;
  switch (phase.value) {
    case 'think':
    case 'intro':
      return 0;
    case 'a':
      return 1 / hoursA;
    case 'b':
      return props.problem.mode === 'two-fill' ? 1 / hoursB : 1 - 1 / hoursB;
    default:
      return 1;
  }
}

watch(
  () => props.problem.id,
  () => {
    manualScrub.value = false;
    scrubHour.value = 0;
    level.value = 0;
  },
);

watch(
  () => [props.step?.id, props.playing, props.pace] as const,
  () => {
    if (props.playing) manualScrub.value = false;
    if (manualScrub.value) return;
    const goal = targetLevel();
    const from =
      phase.value === 'b' && props.problem.mode === 'fill-drain' ? 1 : phase.value === 'together' ? 0 : level.value;
    if (
      !props.playing ||
      props.reduced ||
      phase.value === 'think' ||
      phase.value === 'intro' ||
      phase.value === 'answer'
    ) {
      clock.stop();
      level.value = goal;
      scrubHour.value = phase.value === 'answer' ? totalHours.value : 0;
      return;
    }
    level.value = from;
    clock.tween(
      (props.step?.motionMs ?? 900) * props.pace,
      (progress) => {
        level.value = from + (goal - from) * progress;
        if (phase.value === 'together') {
          scrubHour.value = progress * totalHours.value;
        }
      },
      false,
    );
  },
  { immediate: true },
);

const waterH = computed(() => Math.max(0, Math.min(1, level.value)) * 168);
const waterY = computed(() => 194 - waterH.value);
const pipeAOn = computed(
  () => manualScrub.value || phase.value === 'a' || phase.value === 'together' || phase.value === 'answer',
);
const pipeBOn = computed(
  () => manualScrub.value || phase.value === 'b' || phase.value === 'together' || phase.value === 'answer',
);
const pctText = computed(() => `${Math.round(Math.min(1, Math.max(0, level.value)) * 100)}%`);

function onScrub(h: number): void {
  if (props.playing) return;
  manualScrub.value = true;
  scrubHour.value = h;
  level.value = Math.min(1, h / Math.max(1, totalHours.value));
}
</script>

<template>
  <div v-if="solved" class="iq-stage">
    <div class="iq-legend-row" data-attention="legend">
      <span class="iq-pill blue">甲进水：每小时 1/{{ problem.hoursA }}（{{ gridSlices / problem.hoursA }} 格）</span>
      <span class="iq-pill" :class="problem.mode === 'two-fill' ? 'emerald' : 'coral'">
        乙{{ problem.mode === 'two-fill' ? '进水' : '排水' }}：每小时 {{ problem.mode === 'two-fill' ? '+' : '−' }}1/{{
          problem.hoursB
        }}（{{ gridSlices / problem.hoursB }}
        格）
      </span>
      <span class="iq-pill gold">当前水位：{{ pctText }}</span>
    </div>

    <div class="scenic-svg-box" data-attention="board">
      <svg viewBox="0 0 360 220" class="scenic-svg" role="img" aria-label="工程水池分数网格动画">
        <defs>
          <linearGradient id="tankWater" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#38bdf8" />
            <stop offset="100%" stop-color="#0284c7" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="360" height="220" rx="16" fill="#f0f9ff" data-attention="board scenery" />

        <!-- 左进水管 甲 -->
        <rect
          x="16"
          y="42"
          width="84"
          height="16"
          rx="8"
          :fill="pipeAOn ? '#0ea5e9' : '#94a3b8'"
          data-attention="board pipe-a"
        />
        <rect
          v-if="pipeAOn"
          x="96"
          y="54"
          width="12"
          :height="Math.max(10, waterY - 54)"
          fill="#38bdf8"
          opacity="0.7"
          data-attention="board pipe-a"
        />
        <text x="20" y="34" font-size="11.5" font-weight="900" fill="#0369a1" data-attention="board pipe-a">
          甲管 (+1/{{ problem.hoursA }})
        </text>

        <!-- 右管 乙（进水或排水） -->
        <rect
          x="260"
          :y="problem.mode === 'two-fill' ? 42 : 172"
          width="84"
          height="16"
          rx="8"
          :fill="pipeBOn ? (problem.mode === 'two-fill' ? '#10b981' : '#f43f5e') : '#94a3b8'"
          data-attention="board pipe-b"
        />
        <rect
          v-if="pipeBOn && problem.mode === 'two-fill'"
          x="252"
          y="54"
          width="12"
          :height="Math.max(10, waterY - 54)"
          fill="#34d399"
          opacity="0.7"
          data-attention="board pipe-b"
        />
        <text
          x="260"
          :y="problem.mode === 'two-fill' ? 34 : 164"
          font-size="11.5"
          font-weight="900"
          :fill="problem.mode === 'two-fill' ? '#047857' : '#be123c'"
          data-attention="board pipe-b"
        >
          乙管 ({{ problem.mode === 'two-fill' ? `+1/${problem.hoursB}` : `−1/${problem.hoursB}` }})
        </text>

        <!-- 玻璃水池本体 -->
        <rect
          x="104"
          y="26"
          width="152"
          height="168"
          rx="14"
          fill="#ffffff"
          stroke="#0369a1"
          stroke-width="4"
          data-attention="board tank"
        />

        <!-- 水体 -->
        <rect
          x="108"
          :y="waterY"
          width="144"
          :height="waterH"
          rx="8"
          fill="url(#tankWater)"
          data-attention="board tank"
        />

        <!-- 分数等分网格线（让孩子直观看到“整池分成 N 格”） -->
        <g v-for="s in slices" :key="s.index" data-attention="board tank">
          <line
            x1="108"
            :y1="s.y"
            x2="252"
            :y2="s.y"
            stroke="#0f172a"
            stroke-width="1"
            stroke-dasharray="4 3"
            opacity="0.35"
          />
        </g>

        <!-- 整池 = 1 标注 -->
        <text
          x="180"
          y="212"
          text-anchor="middle"
          font-size="11.5"
          font-weight="900"
          fill="#0f172a"
          data-attention="board tank"
        >
          把整池水看作「1」（平均分成 {{ gridSlices }} 等份）
        </text>
      </svg>
    </div>

    <!-- 交互式小时拖动条 -->
    <div class="try-panel iq-slider-panel">
      <div class="try-title">
        <ControlIconSvg name="water-drop" :size="13" /> 拖动滑块自己试试水位变化：第
        <b>{{ scrubHour.toFixed(1) }}</b> 小时（水位 {{ pctText }}）
      </div>
      <input
        :value="scrubHour"
        class="try-range"
        type="range"
        min="0"
        :max="totalHours"
        step="0.5"
        :disabled="playing"
        @input="onScrub(Number(($event.target as HTMLInputElement).value))"
      />
    </div>

    <div v-if="showAnswer" data-attention="formula" class="iq-formula-box" :class="{ highlight: level >= 0.99 }">
      <span class="iq-formula-tag"><ControlIconSvg name="ruler" :size="13" /> 工程效率</span>
      <strong>
        合开每小时 {{ fracText(solved.net[0], solved.net[1]) }} 池 → 1 ÷ {{ fracText(solved.net[0], solved.net[1]) }} =
        {{ solved.hours }} 小时灌满
      </strong>
    </div>
  </div>
</template>
