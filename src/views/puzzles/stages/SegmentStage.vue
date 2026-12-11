<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import type { DemoStep, SegmentProblem } from '@/core/puzzles/types';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { solveSegment } from '@/core/puzzles/wordProblems';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { animateDisplacement, animateFlipElement, flyFlipGhost, type FlipRect } from '@/views/puzzles/useFlip';

const props = withDefaults(
  defineProps<{
    problem: SegmentProblem;
    step: DemoStep | null;
    playing: boolean;
    /** 减弱动效：差段不飞，150ms 淡入。 */
    reduced?: boolean;
    /** 讲解速度倍率：位移时长随 pace 拉长（慢放档同步变慢）。 */
    pace?: number;
  }>(),
  { reduced: false, pace: 1 },
);

const stageRef = ref<HTMLElement | null>(null);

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
    } else if (phase.value === 'concrete' || phase.value === 'morph' || phase.value === 'intro') {
      tryYears.value = 0;
    }
  },
  { immediate: true },
);

const isCpa = computed(() => phase.value === 'concrete' || phase.value === 'morph');
const showAligned = computed(() => isGuided.value && !isCpa.value && phase.value !== 'intro');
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

/**
 * CPA 过渡板（第三批第 16 项）：concrete 步把未知量摆成方块堆
 * （只画已知关系：同样一堆 + 多出的一截，或 1 堆对几堆，不报答案数），
 * morph 步方块堆连成实心线段。宽度口径与 intro 线段一致（大数占 86%），
 * 变形前后长短不变；单步重播 priming 回到 concrete 再演 morph。
 */
interface CpaPile {
  text: string;
  widthPct: number;
  tone: 'small' | 'large' | 'extra';
}
const cpaRows = computed<{ name: string; piles: CpaPile[] }[]>(() => {
  const s = solved.value;
  if (!s) return [];
  const p = props.problem;
  if (p.mode === 'sum-mult' || p.mode === 'diff-mult') {
    const unit = 86 / partCount.value;
    return [
      { name: p.labelSmall, piles: [{ text: '1 堆', widthPct: unit, tone: 'small' }] },
      {
        name: p.labelLarge,
        piles: partsList.value.map(() => ({ text: '1 堆', widthPct: unit, tone: 'large' as const })),
      },
    ];
  }
  if (p.mode === 'age-diff') {
    const base = (p.valA / p.valB) * 86;
    return [
      { name: p.labelSmall, piles: [{ text: `${p.valA} 岁`, widthPct: base, tone: 'small' }] },
      {
        name: p.labelLarge,
        piles: [
          { text: `${p.valA} 岁`, widthPct: base, tone: 'large' },
          { text: `差 ${s.diff} 岁`, widthPct: (s.diff / p.valB) * 86, tone: 'extra' },
        ],
      },
    ];
  }
  const base = (s.small / s.large) * 86;
  return [
    { name: p.labelSmall, piles: [{ text: '一堆', widthPct: base, tone: 'small' }] },
    {
      name: p.labelLarge,
      piles: [
        { text: '同样一堆', widthPct: base, tone: 'large' },
        { text: `多 ${s.diff}`, widthPct: (s.diff / s.large) * 86, tone: 'extra' },
      ],
    },
  ];
});

function setMethod(m: 'cut' | 'pad'): void {
  sumDiffMethod.value = m;
  soundEngine.playSelect();
}

/**
 * 和差模式真实位移（第二批第 11 项）：只做 sum-diff，其余 mode
 * （sum-mult / diff-mult / age-diff）没有「剪/补」动作，不做位移。
 * - 截长法：align 步差段被「剪掉」——向右上方飞离原位再落到虚线淡影；
 *   solve-large 步「加回剪掉的差」——差段飞回原位恢复实心。
 * - 补短法：align 步补上的 pad 段从大数差段的位置飞到小数末尾；
 *   切回截长法/退回 intro 时 pad 段以幽灵影子飞回差段处消失。
 * 只动 transform（opacity 交给注意力信号高亮/变淡），减弱动效改 150ms 淡入，
 * 时长随 pace 拉长；单步重播靠播放器 priming 回到上一步再演，本 watch 自然重演。
 */
const SEG_FLIP_MS = 620;
// 截长飞离路径：原位 → 右上抬起 → 落到 is-cut 的虚线淡影位置（translateX 8px）。
const CUT_AWAY = [
  { x: 0, y: 0 },
  { x: 36, y: -16 },
  { x: 8, y: 0 },
] as const;
// 飞回路径：从飞离的高点弧线落回原位。
const FLY_BACK = [
  { x: 30, y: -14 },
  { x: 14, y: -20 },
  { x: 0, y: 0 },
] as const;

/** 差段已「加回」：solve-large 及之后的 answer/insight 步恢复实心贴合。 */
const diffRestored = computed(
  () =>
    props.problem.mode === 'sum-diff' &&
    (props.step?.id === 'solve-large' || props.step?.id === 'answer' || props.step?.id === 'insight'),
);

interface SegFlipState {
  aligned: boolean;
  restored: boolean;
  method: 'cut' | 'pad';
}

function segState(phaseValue: string, stepId: string | null, method: 'cut' | 'pad'): SegFlipState {
  return {
    aligned: phaseValue !== 'think' && phaseValue !== 'concrete' && phaseValue !== 'morph' && phaseValue !== 'intro',
    restored: stepId === 'solve-large' || stepId === 'answer' || stepId === 'insight',
    method,
  };
}

function rectOfEl(el: HTMLElement | null): FlipRect | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height };
}

watch(
  () => [phase.value, props.step?.id ?? null, sumDiffMethod.value, props.problem.id] as const,
  ([nextPhase, nextStepId, nextMethod, problemId], [prevPhase, prevStepId, prevMethod, prevProblemId]) => {
    if (props.problem.mode !== 'sum-diff' || problemId !== prevProblemId || !stageRef.value) return;
    const prev = segState(prevPhase, prevStepId, prevMethod);
    const next = segState(nextPhase, nextStepId, nextMethod);
    if (prev.aligned === next.aligned && prev.restored === next.restored && prev.method === next.method) return;

    const root = stageRef.value;
    const diffEl = root.querySelector<HTMLElement>('.seg-bar.bar-diff');
    const padEl = root.querySelector<HTMLElement>('.seg-bar.bar-pad');
    const diffRect = rectOfEl(diffEl);
    const padRect = rectOfEl(padEl);
    const padClone = padEl?.cloneNode(true) as HTMLElement | undefined;
    const opts = { pace: props.pace, reduced: props.reduced, baseMs: SEG_FLIP_MS };

    void nextTick(() => {
      const board = root.querySelector<HTMLElement>('.seg-board');
      const diff = root.querySelector<HTMLElement>('.seg-bar.bar-diff');
      const pad = root.querySelector<HTMLElement>('.seg-bar.bar-pad');
      if (!board || !diff) return;

      // pad 段消失（切回截长 / 退回 intro）：幽灵影子飞回差段处；
      // 减弱动效不飞，改差段淡入。
      const flyPadBack = (): void => {
        if (padClone && padRect) {
          const target = rectOfEl(diff);
          if (target && flyFlipGhost(board, padClone, padRect, target, opts)) return;
        }
        if (props.reduced) animateDisplacement(diff, FLY_BACK, opts);
      };

      if (!prev.aligned && next.aligned) {
        // intro → align：截长飞离，或补短段从差段处飞到小数末尾。
        if (next.method === 'cut') animateDisplacement(diff, CUT_AWAY, opts);
        else if (pad && diffRect) animateFlipElement(pad, diffRect, opts);
      } else if (prev.aligned && !next.aligned) {
        // 退回 intro/思考态：差段飞回贴合，或 pad 段飞回消失。
        // 已加回（restored）的差段本就贴合，不用再飞。
        if (prev.method === 'pad') flyPadBack();
        else if (!prev.restored) animateDisplacement(diff, FLY_BACK, opts);
      } else if (prev.method !== next.method && next.aligned) {
        // 已对齐时切换截长/补短：pad 段飞入或飞回。
        if (next.method === 'pad') {
          if (pad && diffRect) animateFlipElement(pad, diffRect, opts);
        } else {
          flyPadBack();
          if (!next.restored) animateDisplacement(diff, CUT_AWAY, opts);
        }
      } else if (!prev.restored && next.restored && next.method === 'cut') {
        // solve-large「加回剪掉的差」：差段飞回原位恢复实心。
        animateDisplacement(diff, FLY_BACK, opts);
      } else if (prev.restored && !next.restored && next.method === 'cut') {
        // 从 solve-large 退回 solve（或单步重播 priming）：差段再被剪掉。
        animateDisplacement(diff, CUT_AWAY, opts);
      }
    });
  },
  { flush: 'pre' },
);
</script>

<template>
  <div v-if="solved" ref="stageRef" class="iq-stage">
    <!-- 0. CPA 过渡：实物方块堆 → 线段（intro 之前两步，四种 mode 共用） -->
    <template v-if="isCpa">
      <div class="seg-board cpa-board" data-attention="board">
        <div class="cpa-caption">
          <span class="cpa-caption-chip" :class="{ morph: phase === 'morph' }">
            {{
              phase === 'morph'
                ? '变形：方块连成线段'
                : problem.mode === 'age-diff'
                  ? '具体量：岁数'
                  : '实物：一堆一堆摆好'
            }}
          </span>
        </div>
        <div v-for="row in cpaRows" :key="row.name" class="seg-row">
          <div class="seg-name" data-attention="board label">{{ row.name }}</div>
          <div class="seg-track">
            <div
              v-for="(pile, index) in row.piles"
              :key="index"
              class="cpa-pile"
              :class="[`tone-${pile.tone}`, { morph: phase === 'morph' }]"
              data-attention="board cpa-pile cpa-bar"
              :style="{ width: `${pile.widthPct}%` }"
            >
              <span class="cpa-pile-blocks"></span>
              <span class="cpa-pile-solid"></span>
              <span class="cpa-pile-label">{{ pile.text }}</span>
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- 1. 和差问题线段图 -->
    <template v-else-if="problem.mode === 'sum-diff'">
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
              data-flip-id="segment-pad"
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
              data-flip-id="segment-diff"
              data-attention="board diff"
              :class="{ 'is-cut': showAligned && sumDiffMethod === 'cut' && !diffRestored }"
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
