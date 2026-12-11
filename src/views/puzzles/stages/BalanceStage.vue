<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import type { BalanceProblem, DemoStep } from '@/core/puzzles/types';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { solveBalance } from '@/core/puzzles/wordProblems';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { captureFlipRects, playFlip } from '@/views/puzzles/useFlip';

const props = withDefaults(
  defineProps<{
    problem: BalanceProblem;
    step: DemoStep | null;
    playing: boolean;
    /** 减弱动效：token 不飞，150ms 淡入。 */
    reduced?: boolean;
    /** 讲解速度倍率：飞行时长随 pace 拉长（慢放档同步变慢）。 */
    pace?: number;
  }>(),
  { reduced: false, pace: 1 },
);

const stageRef = ref<HTMLElement | null>(null);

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

/**
 * token 稳定身份（第二批第 11 项真实位移）：每个 token 有固定 id，
 * 上排原有 id 0..countA-1、下排原有 id countA..countA+countB-1。
 * 多出来的部分是上排 id >= countB 的 token；「飞一半」飞的是其中
 * 靠前的一半（id countB..countB+moved-1），它们跨排落到下排末尾，
 * 其余多出 token 在上排左移补位。身份不变，FLIP 才能让同一颗
 * 苹果真的从上排飞到下排，而不是在下排瞬间多出一颗。
 */
interface BalanceToken {
  id: number;
  pos: number;
  moved: boolean;
}

// 离队顺序：先多出来的部分（id countB..countA-1），手动搬过头时再轮到
// 与下排对齐的 token（id 0..countB-1），保证任意 movedCount 下两排数量都对。
const departedIds = computed<number[]>(() => {
  const { countA, countB } = props.problem;
  const order: number[] = [];
  for (let id = countB; id < countA; id += 1) order.push(id);
  for (let id = 0; id < countB; id += 1) order.push(id);
  return order.slice(0, Math.min(movedCount.value, countA));
});

const rowATokens = computed<BalanceToken[]>(() => {
  const departed = new Set(departedIds.value);
  const ids: number[] = [];
  for (let id = 0; id < props.problem.countA; id += 1) {
    if (!departed.has(id)) ids.push(id);
  }
  return ids.map((id, pos) => ({ id, pos, moved: false }));
});

const rowBTokens = computed<BalanceToken[]>(() => {
  const { countA, countB } = props.problem;
  const ids: number[] = [];
  for (let id = countA; id < countA + countB; id += 1) ids.push(id);
  ids.push(...departedIds.value);
  return ids.map((id, pos) => ({ id, pos, moved: id < countA }));
});

// movedCount 变化前（flush: 'pre'，DOM 还是旧排布）先记下每个 token 的
// 位置，DOM 更新后让换排/补位的 token 用 FLIP 飞过去。切题（problem.id
// 变化）不飞：那是换了一道题，不是同一颗苹果在移动。
// 单步重播时播放器先回到 diff 步（moved=0）再演 move 步，这里自然重演飞行。
watch(
  () => [movedCount.value, props.problem.id] as const,
  ([moved, problemId], [prevMoved, prevProblemId]) => {
    if (problemId !== prevProblemId || moved === prevMoved || !stageRef.value) return;
    const before = captureFlipRects(stageRef.value);
    // 只演上排原有的 token：飞走的、飞回的、在上排补位的都在其中；
    // 位置没变的（位移 <2px）playFlip 会自动跳过，下排原有 token 不打扰。
    const ids = new Set<string>();
    for (let id = 0; id < props.problem.countA; id += 1) ids.add(`token-${id}`);
    void nextTick(() => {
      if (stageRef.value) {
        playFlip(stageRef.value, before, { ids, pace: props.pace, reduced: props.reduced });
      }
    });
  },
  { flush: 'pre' },
);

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
  <div ref="stageRef" class="iq-stage">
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
            v-for="token in rowATokens"
            :key="token.id"
            :data-flip-id="`token-${token.id}`"
            :data-attention="
              showDiffGuide && token.pos >= problem.countB && !isBalanced ? 'board excess' : 'board row-a'
            "
            class="balance-token row-a"
            :class="{
              'is-excess': showDiffGuide && token.pos >= problem.countB && !isBalanced,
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
            v-for="token in rowBTokens"
            :key="token.id"
            :data-flip-id="`token-${token.id}`"
            :data-attention="token.moved ? 'board moved' : 'board row-b'"
            class="balance-token row-b"
            :class="{
              'is-moved': token.moved,
              clickable: !playing && token.moved,
            }"
            :title="token.moved ? '点我放回上面' : undefined"
            @click="token.moved && moveOneUp()"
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
