<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { animate } from 'animejs';
import type { ChickenProblem, DemoStep } from '@/core/puzzles/types';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { solveByAssumption } from '@/core/puzzles/wordProblems';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { useClock } from '@/views/puzzles/useClock';

const props = defineProps<{
  problem: ChickenProblem;
  step: DemoStep | null;
  playing: boolean;
  reduced: boolean;
  pace: number;
}>();

const clock = useClock();
const root = ref<HTMLElement | null>(null);
const revealed = ref(0);
// 孩子可以点击单只动物翻牌，或拖动滑块
const manualBCount = ref<number | null>(null);

const solved = computed(() =>
  solveByAssumption(props.problem.heads, props.problem.legs, props.problem.animalA.legs, props.problem.animalB.legs),
);

const phase = computed(() => (props.step?.cue.type === 'chicken' ? props.step.cue.phase : 'think'));
const showFormula = computed(() => matched.value || phase.value === 'swap' || phase.value === 'answer');
const indexes = computed(() => Array.from({ length: props.problem.heads }, (_, index) => index));

const shownBCount = computed(() => (manualBCount.value !== null ? manualBCount.value : revealed.value));
const shownACount = computed(() => props.problem.heads - shownBCount.value);
const currentLegs = computed(
  () => shownACount.value * props.problem.animalA.legs + shownBCount.value * props.problem.animalB.legs,
);
const legDiff = computed(() => props.problem.legs - currentLegs.value);
const matched = computed(() => currentLegs.value === props.problem.legs);
const meterPct = computed(() => Math.min(100, Math.round((currentLegs.value / Math.max(1, props.problem.legs)) * 100)));

watch(
  () => [props.step?.id, props.playing, props.pace] as const,
  async () => {
    if (props.playing) manualBCount.value = null;
    const answer = solved.value?.countB ?? 0;
    const showAll = phase.value === 'answer' || (phase.value === 'swap' && !props.playing);
    if (phase.value !== 'swap' || showAll) {
      clock.stop();
      revealed.value = showAll ? answer : 0;
      return;
    }
    await nextTick();
    revealed.value = 0;
    clock.tween(
      (props.step?.motionMs ?? 900) * props.pace,
      (progress) => {
        const next = Math.round(progress * answer);
        if (next > revealed.value) hop(next - 1);
        revealed.value = next;
      },
      props.reduced,
    );
  },
  { immediate: true },
);

watch(
  () => props.problem.id,
  () => {
    manualBCount.value = null;
  },
);

function hop(index: number): void {
  const el = root.value?.querySelector<HTMLElement>(`[data-i="${index}"]`);
  if (!el || props.reduced) return;
  animate(el, {
    y: [0, -14, 0],
    scale: [0.86, 1.18, 1],
    duration: 340 * props.pace,
    ease: 'outBack',
  });
}

function toggleAnimal(index: number): void {
  if (props.playing) return;
  const cur = shownBCount.value;
  const isCurrentlyB = index < cur;
  const next = isCurrentlyB ? Math.max(0, cur - 1) : Math.min(props.problem.heads, cur + 1);
  manualBCount.value = next;
  hop(index);
  const nextLegs = (props.problem.heads - next) * props.problem.animalA.legs + next * props.problem.animalB.legs;
  if (nextLegs === props.problem.legs) soundEngine.playSolved();
  else soundEngine.playMerge('+');
}

function onSliderInput(val: number): void {
  if (props.playing) return;
  manualBCount.value = val;
}

const isCompact = computed(() => props.problem.heads > 14);
</script>

<template>
  <div ref="root" class="iq-stage">
    <!-- 顶部实时腿数对比仪表盘 -->
    <div class="chicken-meter-card" data-attention="meter" :class="{ matched }">
      <div class="chicken-meter-head">
        <span>
          {{ problem.animalA.emoji }} {{ problem.animalA.name }} <b>{{ shownACount }}</b> · {{ problem.animalB.emoji }}
          {{ problem.animalB.name }} <b>{{ shownBCount }}</b>
        </span>
        <span class="chicken-meter-val">
          当前 <b>{{ currentLegs }}</b> / 目标 <b>{{ problem.legs }}</b>
          <template v-if="matched"> · <ControlIconSvg name="check" :size="12" /> 刚刚好！</template>
          <template v-else-if="legDiff > 0">（还差 {{ legDiff }}）</template>
          <template v-else>（多了 {{ -legDiff }}）</template>
        </span>
      </div>
      <div class="chicken-meter-track">
        <div
          class="chicken-meter-fill"
          :class="{ matched, over: legDiff < 0 }"
          :style="{ width: `${meterPct}%` }"
        ></div>
      </div>
    </div>

    <!-- 可点击翻牌的动物卡片网格 -->
    <div class="zoo-grid" data-attention="board" :class="{ compact: isCompact }">
      <button
        v-for="index in indexes"
        :key="index"
        :data-i="index"
        :data-attention="index < shownBCount ? 'board animal-b' : 'board animal-a'"
        class="zoo-card"
        :class="{ 'is-b': index < shownBCount, clickable: !playing }"
        :title="`点我切换成${index < shownBCount ? problem.animalA.name : problem.animalB.name}`"
        @click="toggleAnimal(index)"
      >
        <span class="zoo-card-emoji">
          {{ index < shownBCount ? problem.animalB.emoji : problem.animalA.emoji }}
        </span>
        <span v-if="!isCompact" class="zoo-card-legs">
          <i
            v-for="l in index < shownBCount ? problem.animalB.legs : problem.animalA.legs"
            :key="l"
            class="leg-dot"
          ></i>
        </span>
      </button>
    </div>

    <!-- 互动滑块 -->
    <div class="try-panel iq-slider-panel">
      <div class="try-title">
        <ControlIconSvg name="footprints" :size="12" /> 直接点上方卡片变身，或拖动滑块调整{{
          problem.animalB.name
        }}数量（每多 1 {{ problem.countUnit ?? '只' }}，总数 +{{ problem.animalB.legs - problem.animalA.legs }}）
      </div>
      <input
        :value="shownBCount"
        class="try-range"
        type="range"
        min="0"
        :max="problem.heads"
        :disabled="playing"
        @input="onSliderInput(Number(($event.target as HTMLInputElement).value))"
      />
    </div>

    <!-- 实时算式黑板（引导到替换/揭晓步骤或自己配平后展示，不提前剧透） -->
    <div v-if="solved && showFormula" data-attention="formula" class="iq-formula-box highlight">
      <span class="iq-formula-tag"><ControlIconSvg name="flask" :size="13" /> 假设法</span>
      <strong>
        ({{ problem.legs }} − {{ problem.heads }}×{{ problem.animalA.legs }}) ÷ ({{ problem.animalB.legs }} −
        {{ problem.animalA.legs }}) = {{ solved.countB }}（{{ problem.animalB.name }}），{{ problem.animalA.name }} =
        {{ solved.countA }}
      </strong>
    </div>
    <div v-else-if="solved && phase === 'assume'" data-attention="formula" class="iq-formula-box">
      <span class="iq-formula-tag"><ControlIconSvg name="lightbulb" :size="13" /> 第 1 步</span>
      <strong
        >假设全是{{ problem.animalA.name }}：{{ problem.heads }} × {{ problem.animalA.legs }} =
        {{ solved.assumedLegs }}</strong
      >
    </div>
    <div v-else-if="solved && phase === 'extra'" data-attention="formula" class="iq-formula-box">
      <span class="iq-formula-tag"><ControlIconSvg name="lightbulb" :size="13" /> 第 2 步</span>
      <strong
        >比题目少了：{{ problem.legs }} − {{ solved.assumedLegs }} = {{ solved.extraLegs }}（想想该换几{{
          problem.countUnit ?? '只'
        }}{{ problem.animalB.name }}？）</strong
      >
    </div>
  </div>
</template>
