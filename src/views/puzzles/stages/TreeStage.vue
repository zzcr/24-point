<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { DemoStep, TreeMode, TreeProblem } from '@/core/puzzles/types';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { treeCount, treeModeLabel, treeSegments } from '@/core/puzzles/wordProblems';
import { soundEngine } from '@/infrastructure/audio/soundEngine';

const props = defineProps<{
  problem: TreeProblem;
  step: DemoStep | null;
  playing: boolean;
  reduced: boolean;
}>();

const explore = ref<TreeMode>(props.problem.mode);
// 支持小朋友亲手点击树坑种树/拔树（仅在直线段数 <= 10 时开放手动点坑）
const customPlanted = ref<number[] | null>(null);

const segments = computed(() => treeSegments(props.problem.lengthMeters, props.problem.gapMeters) ?? 0);
const phase = computed(() => (props.step?.cue.type === 'trees' ? props.step.cue.phase : 'think'));
const isGuided = computed(() => props.step !== null);
const shownMode = computed(() => (props.playing ? props.problem.mode : explore.value));
const targetTrees = computed(() => treeCount(segments.value, shownMode.value));
const showTrees = computed(() => phase.value === 'plant' || phase.value === 'answer' || customPlanted.value !== null);
const showSegments = computed(() => (isGuided.value && phase.value !== 'intro') || customPlanted.value !== null);
const showAnswer = computed(() => phase.value === 'plant' || phase.value === 'answer');

// 展示段数上限（如 100m/5m=20段 时紧凑绘制，保留清晰可视化）
const displaySegments = computed(() => Math.min(segments.value, 10));
const isCompressed = computed(() => segments.value > 10);
const canClickPits = computed(() => !props.playing && !isCompressed.value && shownMode.value !== 'loop');

const pitIndexes = computed(() => Array.from({ length: displaySegments.value + 1 }, (_, i) => i));
const segIndexes = computed(() => Array.from({ length: displaySegments.value }, (_, i) => i));

function defaultPlantedPits(mode: TreeMode, count: number): number[] {
  const res: number[] = [];
  for (let i = 0; i <= count; i += 1) {
    if (mode === 'both') res.push(i);
    else if (mode === 'one' && i < count) res.push(i);
    else if (mode === 'none' && i > 0 && i < count) res.push(i);
  }
  return res;
}

const activePits = computed(() => {
  if (!showTrees.value) return new Set<number>();
  if (customPlanted.value !== null) return new Set(customPlanted.value);
  return new Set(defaultPlantedPits(shownMode.value, displaySegments.value));
});

const loopSpots = computed(() => {
  const count = Math.min(targetTrees.value, 12);
  return Array.from({ length: count }, (_, i) => {
    const angle = -Math.PI / 2 + (i / Math.max(1, count)) * Math.PI * 2;
    return {
      x: 180 + Math.cos(angle) * 92,
      y: 105 + Math.sin(angle) * 68,
    };
  });
});

function pitX(idx: number): number {
  return 34 + (idx / Math.max(1, displaySegments.value)) * 292;
}

function togglePit(idx: number): void {
  if (!canClickPits.value) return;
  const cur = new Set(customPlanted.value ?? defaultPlantedPits(shownMode.value, displaySegments.value));
  if (cur.has(idx)) {
    cur.delete(idx);
    soundEngine.playUndo();
  } else {
    cur.add(idx);
    soundEngine.playMerge('+');
  }
  customPlanted.value = Array.from(cur);
}

function selectMode(m: TreeMode): void {
  explore.value = m;
  customPlanted.value = null;
  soundEngine.playSelect();
}

watch(
  () => props.problem.id,
  () => {
    explore.value = props.problem.mode;
    customPlanted.value = null;
  },
);

const modes: TreeMode[] = ['both', 'one', 'none', 'loop'];

const formulaText = computed(() => {
  const seg = segments.value;
  if (shownMode.value === 'both') return `段数 ${seg} + 1 = ${seg + 1} 棵（两端都种多 1 棵）`;
  if (shownMode.value === 'one') return `棵数 = 段数 = ${seg} 棵（只种一端）`;
  if (shownMode.value === 'none') return `段数 ${seg} − 1 = ${Math.max(0, seg - 1)} 棵（两端不种少 1 棵）`;
  return `封闭圆圈：棵数 = 段数 = ${seg} 棵`;
});
</script>

<template>
  <div class="iq-stage">
    <div class="iq-legend-row" data-attention="legend">
      <span class="iq-pill blue">
        总长 {{ problem.lengthMeters }}m · 间隔 {{ problem.gapMeters }}m{{ showSegments ? ` = ${segments} 段` : '' }}
      </span>
      <span v-if="showAnswer" class="iq-pill emerald">{{ treeModeLabel(shownMode) }}：{{ targetTrees }} 棵</span>
      <span v-else class="iq-pill gold">
        <template v-if="customPlanted !== null">
          <ControlIconSvg name="check" :size="12" /> 你种了 {{ customPlanted.length }} 棵
        </template>
        <template v-else-if="canClickPits">
          <ControlIconSvg name="footprints" :size="12" /> 点击路上的圆点，亲手种种看！
        </template>
        <template v-else>
          <ControlIconSvg name="help" :size="12" /> 模式：{{ treeModeLabel(shownMode) }}（想想种几棵？）
        </template>
      </span>
    </div>

    <!-- 精致 SVG 植树场景 -->
    <div class="scenic-svg-box" data-attention="board">
      <svg v-if="shownMode !== 'loop'" viewBox="0 0 360 190" class="scenic-svg" role="img" aria-label="植树问题交互图">
        <defs>
          <linearGradient id="treeSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#bae6fd" />
            <stop offset="100%" stop-color="#ecfccb" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="360" height="190" rx="16" fill="url(#treeSky)" data-attention="board scenery" />
        <!-- 远景草坡 -->
        <path
          d="M0 135 Q90 115 180 132 T360 128 L360 190 L0 190 Z"
          fill="#86efac"
          opacity="0.6"
          data-attention="board scenery"
        />
        <!-- 小路 -->
        <rect x="24" y="122" width="312" height="16" rx="8" fill="#a8a29e" data-attention="board scenery" />
        <line x1="34" y1="130" x2="326" y2="130" stroke="#e7e5e4" stroke-width="2" stroke-dasharray="8 6" />

        <!-- 彩色弧线标注每一段 -->
        <g v-if="showSegments" data-attention="board segments">
          <g v-for="s in segIndexes" :key="`seg-${s}`">
            <path
              :d="`M ${pitX(s)} 142 Q ${(pitX(s) + pitX(s + 1)) / 2} 164 ${pitX(s + 1)} 142`"
              fill="none"
              stroke="#0284c7"
              stroke-width="2.2"
            />
            <text
              :x="(pitX(s) + pitX(s + 1)) / 2"
              y="174"
              text-anchor="middle"
              font-size="10.5"
              font-weight="800"
              fill="#0369a1"
            >
              {{ isCompressed && s === displaySegments - 1 ? `…第${segments}段` : `第${s + 1}段` }}
            </text>
          </g>
        </g>

        <!-- 树坑与矢量卡通小树 -->
        <g
          v-for="idx in pitIndexes"
          :key="`pit-${idx}`"
          :style="{ cursor: canClickPits ? 'pointer' : 'default' }"
          data-attention="board pits"
          @click="togglePit(idx)"
        >
          <!-- 树坑圆点 -->
          <circle
            :cx="pitX(idx)"
            cy="126"
            r="6"
            :fill="activePits.has(idx) ? '#15803d' : '#fef3c7'"
            :stroke="idx === 0 || idx === displaySegments ? '#ea580c' : '#78716c'"
            stroke-width="2"
          />
          <!-- 卡通矢量小树 -->
          <g v-if="activePits.has(idx)" :transform="`translate(${pitX(idx)}, 122)`">
            <rect x="-3.5" y="-26" width="7" height="26" rx="3" fill="#92400e" />
            <circle cx="0" cy="-34" r="15" fill="#16a34a" />
            <circle cx="-8" cy="-27" r="10" fill="#22c55e" />
            <circle cx="8" cy="-27" r="10" fill="#15803d" />
            <circle cx="-4" cy="-39" r="5" fill="#86efac" opacity="0.6" />
          </g>
          <!-- 两端标记 -->
          <text
            v-if="idx === 0"
            :x="pitX(idx)"
            y="24"
            text-anchor="middle"
            font-size="10.5"
            font-weight="900"
            fill="#c2410c"
          >
            起点
          </text>
          <text
            v-if="idx === displaySegments"
            :x="pitX(idx)"
            y="24"
            text-anchor="middle"
            font-size="10.5"
            font-weight="900"
            fill="#c2410c"
          >
            终点
          </text>
        </g>
      </svg>

      <!-- 环形花坛 SVG -->
      <svg v-else viewBox="0 0 360 210" class="scenic-svg" role="img" aria-label="环形植树图">
        <rect x="0" y="0" width="360" height="210" rx="16" fill="#dcfce7" />
        <ellipse cx="180" cy="105" rx="92" ry="68" fill="#bbf7d0" stroke="#78716c" stroke-width="10" />
        <ellipse
          cx="180"
          cy="105"
          rx="92"
          ry="68"
          fill="none"
          stroke="#e7e5e4"
          stroke-width="2"
          stroke-dasharray="6 5"
        />
        <text x="180" y="102" text-anchor="middle" font-size="13" font-weight="900" fill="#166534">
          周长 {{ problem.lengthMeters }}m
        </text>
        <text x="180" y="120" text-anchor="middle" font-size="11.5" font-weight="800" fill="#0369a1">
          首尾相连：{{ segments }} 段 = {{ targetTrees }} 棵
        </text>
        <g v-if="showTrees">
          <g v-for="(sp, i) in loopSpots" :key="i" :transform="`translate(${sp.x}, ${sp.y})`">
            <rect x="-2.5" y="-14" width="5" height="14" rx="2" fill="#92400e" />
            <circle cx="0" cy="-19" r="10" fill="#16a34a" />
            <circle cx="-3" cy="-22" r="3.5" fill="#86efac" opacity="0.65" />
          </g>
        </g>
      </svg>
    </div>

    <!-- 4 种模式一键对比（引导揭晓后展示，避免提前剧透） -->
    <div v-if="showAnswer" class="mode-row">
      <button
        v-for="mode in modes"
        :key="mode"
        class="btn-soft iq-mini-btn"
        :class="{ 'active-chip': explore === mode }"
        :disabled="playing"
        @click="selectMode(mode)"
      >
        {{ treeModeLabel(mode) }}（{{ treeCount(segments, mode) }} 棵）
      </button>
    </div>

    <div v-if="showAnswer" data-attention="formula" class="iq-formula-box highlight">
      <span class="iq-formula-tag"><ControlIconSvg name="book" :size="13" /> 口诀</span>
      <strong>{{ formulaText }}</strong>
    </div>
  </div>
</template>
