<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { DemoStep, JourneyProblem } from '@/core/puzzles/types';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { solveJourney } from '@/core/puzzles/wordProblems';
import { useClock } from '@/views/puzzles/useClock';

const props = defineProps<{
  problem: JourneyProblem;
  step: DemoStep | null;
  playing: boolean;
  reduced: boolean;
  pace: number;
}>();

const clock = useClock();
// 当前展示的经过时间（小时），既可随动画推进，也可由小朋友拖动时间轴！
const currentHour = ref(0);
const headProgress = ref(0);
const manualScrub = ref(false);

const solved = computed(() => solveJourney(props.problem));
const totalHours = computed(() => solved.value?.hours ?? 1);
const phase = computed(() => (props.step?.cue.type === 'journey' ? props.step.cue.phase : 'think'));
const showAnswer = computed(
  () => phase.value === 'move' || phase.value === 'answer' || (manualScrub.value && metrics.value.remain === 0),
);

watch(
  () => props.problem.id,
  () => {
    manualScrub.value = false;
    currentHour.value = 0;
    headProgress.value = 0;
  },
);

watch(
  () => [props.step?.id, props.playing, props.pace] as const,
  () => {
    if (props.playing) manualScrub.value = false;
    if (manualScrub.value) return;
    const current = phase.value;
    const duration = (props.step?.motionMs ?? 1200) * props.pace;
    if (current === 'think' || current === 'intro') {
      clock.stop();
      headProgress.value = 0;
      currentHour.value = 0;
      return;
    }
    if (current === 'headstart') {
      currentHour.value = 0;
      if (props.playing) {
        clock.tween(
          duration,
          (p) => {
            headProgress.value = p;
          },
          props.reduced,
        );
      } else {
        headProgress.value = 1;
      }
      return;
    }
    headProgress.value = 1;
    if (current === 'move' && props.playing) {
      clock.tween(
        duration,
        (p) => {
          currentHour.value = p * totalHours.value;
        },
        props.reduced,
      );
      return;
    }
    clock.stop();
    currentHour.value = totalHours.value;
  },
  { immediate: true },
);

// 实时位置与距离计算（SVG 坐标系 x: 30 ~ 330，总宽 300）
const metrics = computed(() => {
  const t = currentHour.value;
  const sA = props.problem.speedA;
  const sB = props.problem.speedB;
  const gap = props.problem.gapKm;

  if (props.problem.mode === 'meet') {
    const distA = sA * t;
    const distB = sB * t;
    const remain = Math.max(0, Math.round(gap - distA - distB));
    const xA = 30 + (distA / gap) * 300;
    const xB = 330 - (distB / gap) * 300;
    const meetX = 30 + ((sA * totalHours.value) / gap) * 300;
    return { distA: Math.round(distA), distB: Math.round(distB), remain, xA, xB, meetX };
  }

  // chase: 总展示路程 = walkedA
  const maxDist = Math.max(gap, sA * totalHours.value);
  const startGap = props.problem.headStartHours > 0 ? gap * headProgress.value : gap;
  const distA = sA * t;
  const posB = startGap + sB * t;
  const remain = Math.max(0, Math.round(posB - distA));
  const xA = 30 + (distA / maxDist) * 300;
  const xB = 30 + (posB / maxDist) * 300;
  return { distA: Math.round(distA), distB: Math.round(posB), remain, xA, xB, meetX: 330 };
});

const hourTicks = computed(() => {
  const count = Math.max(1, Math.round(totalHours.value));
  return Array.from({ length: count }, (_, i) => i + 1);
});

function onScrub(val: number): void {
  if (props.playing) return;
  manualScrub.value = true;
  headProgress.value = 1;
  currentHour.value = val;
}
</script>

<template>
  <div v-if="solved" class="iq-stage">
    <div class="iq-legend-row" data-attention="legend">
      <span class="iq-pill blue">{{ problem.nameA }}：{{ problem.speedA }} km/时（已走 {{ metrics.distA }} km）</span>
      <span class="iq-pill coral">{{ problem.nameB }}：{{ problem.speedB }} km/时（已走 {{ metrics.distB }} km）</span>
      <span class="iq-pill" :class="metrics.remain === 0 ? 'emerald' : 'gold'">
        <template v-if="metrics.remain === 0">
          <ControlIconSvg name="check" :size="12" /> {{ problem.mode === 'meet' ? '相遇啦！' : '追上啦！' }}
        </template>
        <template v-else>相距 {{ metrics.remain }} km</template>
      </span>
    </div>

    <!-- 精致 SVG 行程线段图与公路 -->
    <div class="scenic-svg-box" data-attention="board">
      <svg viewBox="0 0 360 175" class="scenic-svg" role="img" aria-label="行程相遇追及动态图">
        <defs>
          <linearGradient id="roadSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#e0f2fe" />
            <stop offset="100%" stop-color="#f0fdf4" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="360" height="175" rx="16" fill="url(#roadSky)" data-attention="board scenery" />

        <!-- 公路底条 -->
        <rect x="24" y="96" width="312" height="22" rx="11" fill="#64748b" data-attention="board scenery" />
        <line
          x1="34"
          y1="107"
          x2="326"
          y2="107"
          stroke="#f8fafc"
          stroke-width="2"
          stroke-dasharray="10 8"
          opacity="0.85"
        />

        <!-- A 走过的蓝色轨迹带 -->
        <rect
          x="30"
          y="100"
          :width="Math.max(0, metrics.xA - 30)"
          height="14"
          rx="7"
          fill="#38bdf8"
          opacity="0.9"
          data-attention="board person-a"
        />

        <!-- B 走过的粉色轨迹带 -->
        <rect
          v-if="problem.mode === 'meet'"
          :x="metrics.xB"
          y="100"
          :width="Math.max(0, 330 - metrics.xB)"
          height="14"
          rx="7"
          fill="#f472b6"
          opacity="0.9"
          data-attention="board person-b"
        />
        <rect
          v-else
          x="30"
          y="112"
          :width="Math.max(0, metrics.xB - 30)"
          height="6"
          rx="3"
          fill="#f472b6"
          opacity="0.85"
          data-attention="board person-b"
        />

        <!-- 实时距离标注线 -->
        <g v-if="metrics.remain > 0 && Math.abs(metrics.xB - metrics.xA) > 14" data-attention="board gap">
          <line
            :x1="Math.min(metrics.xA, metrics.xB)"
            y1="38"
            :x2="Math.max(metrics.xA, metrics.xB)"
            y2="38"
            stroke="#f59e0b"
            stroke-width="2.5"
            stroke-dasharray="5 4"
          />
          <rect
            :x="(metrics.xA + metrics.xB) / 2 - 42"
            y="24"
            width="84"
            height="22"
            rx="11"
            fill="#fef3c7"
            stroke="#f59e0b"
            stroke-width="1.5"
          />
          <text
            :x="(metrics.xA + metrics.xB) / 2"
            y="39"
            text-anchor="middle"
            font-size="13.5"
            font-weight="900"
            fill="#b45309"
          >
            距 {{ metrics.remain }} km
          </text>
        </g>

        <!-- 相遇/追及旗帜（仅引导推进或到达后展示） -->
        <g v-if="showAnswer" :transform="`translate(${metrics.meetX}, 94)`" data-attention="board scenery">
          <line x1="0" y1="0" x2="0" y2="-26" stroke="#dc2626" stroke-width="2.5" />
          <polygon points="0,-26 16,-20 0,-14" fill="#ef4444" />
        </g>

        <!-- 人物 A -->
        <g :transform="`translate(${metrics.xA}, 88)`" data-attention="board person-a">
          <circle cx="0" cy="-12" r="15" fill="#0284c7" stroke="#ffffff" stroke-width="2.5" />
          <text x="0" y="-7" text-anchor="middle" font-size="15">🧒</text>
          <text x="0" y="16" text-anchor="middle" font-size="13.5" font-weight="900" fill="#0369a1">
            {{ problem.nameA }}
          </text>
        </g>

        <!-- 人物 B -->
        <g :transform="`translate(${metrics.xB}, 88)`" data-attention="board person-b">
          <circle cx="0" cy="-12" r="15" fill="#db2777" stroke="#ffffff" stroke-width="2.5" />
          <text x="0" y="-7" text-anchor="middle" font-size="15">👧</text>
          <text x="0" y="16" text-anchor="middle" font-size="13.5" font-weight="900" fill="#be185d">
            {{ problem.nameB }}
          </text>
        </g>

        <!-- 底部时间刻度尺（仅引导后显示总小时刻度，不提前剧透答案） -->
        <g v-if="showAnswer" transform="translate(0, 148)" data-attention="board scenery">
          <line x1="30" y1="0" x2="330" y2="0" stroke="#94a3b8" stroke-width="2" />
          <text x="30" y="16" text-anchor="middle" font-size="13.5" font-weight="800" fill="#475569">0h</text>
          <g v-for="h in hourTicks" :key="h">
            <line
              :x1="30 + (h / totalHours) * 300"
              y1="-4"
              :x2="30 + (h / totalHours) * 300"
              y2="4"
              stroke="#64748b"
              stroke-width="2"
            />
            <text
              :x="30 + (h / totalHours) * 300"
              y="16"
              text-anchor="middle"
              font-size="13.5"
              font-weight="800"
              fill="#475569"
            >
              {{ h }}h
            </text>
          </g>
        </g>
      </svg>
    </div>

    <!-- 交互式时间拖动条 -->
    <div class="try-panel iq-slider-panel">
      <div class="try-title">
        <ControlIconSvg name="timer" :size="13" /> 拖动时间滑块自己试一试：当前第
        <b>{{ currentHour.toFixed(1) }}</b> 小时
        <template v-if="showAnswer">（共 {{ totalHours }} 小时）</template>
      </div>
      <input
        :value="currentHour"
        class="try-range"
        type="range"
        min="0"
        :max="totalHours"
        step="0.25"
        :disabled="playing"
        @input="onScrub(Number(($event.target as HTMLInputElement).value))"
      />
    </div>

    <div v-if="showAnswer" data-attention="formula" class="iq-formula-box" :class="{ highlight: metrics.remain === 0 }">
      <span class="iq-formula-tag">
        <ControlIconSvg name="ruler" :size="13" /> {{ problem.mode === 'meet' ? '速度和' : '速度差' }}
      </span>
      <strong v-if="problem.mode === 'meet'">
        {{ problem.gapKm }} ÷ ({{ problem.speedA }} + {{ problem.speedB }}) = {{ solved.hours }} 小时
      </strong>
      <strong v-else>
        {{ problem.gapKm }} ÷ ({{ problem.speedA }} − {{ problem.speedB }}) = {{ solved.hours }} 小时
      </strong>
    </div>
  </div>
</template>
