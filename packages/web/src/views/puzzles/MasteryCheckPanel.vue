<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import type { TriFigure } from '@/data/puzzles/figures';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { buildMasteryChecks, isFirstTryAllCorrect, type MasteryScaffoldRequest } from '@/core/puzzles/masteryCheck';
import type { PuzzleProblem } from '@/core/puzzles/types';

/**
 * 讲后理解检验面板（第二批第 8 项）：3 道变式小题，首答全对才标掌握。
 * 答错无惩罚、无红叉：温和提示 + scaffoldHint，可重试；
 * 「拆小步帮帮我」通过 request-scaffold 把题目与检查题信息
 * 传给第 9 项拆解支架（本项只预留接口，支架本身不在本项实现）。
 */
const props = defineProps<{
  problem: PuzzleProblem;
  figures: readonly TriFigure[];
  mastered: boolean;
}>();

const emit = defineEmits<{
  mastered: [];
  'request-scaffold': [request: MasteryScaffoldRequest];
}>();

const checks = computed(() => buildMasteryChecks(props.problem, props.figures));
const started = ref(false);
const index = ref(0);
const firstTryCorrect = ref<boolean[]>([]);
const attemptedCurrent = ref(false);
const feedback = ref('');
const wrongChoice = ref<number | null>(null);
const finished = ref(false);
const scaffoldRequested = ref(false);
const panelRef = ref<HTMLElement | null>(null);

const current = computed(() => checks.value[index.value] ?? null);
const allFirstTry = computed(() => isFirstTryAllCorrect(firstTryCorrect.value));

watch(
  () => props.problem.id,
  () => reset(),
);

function reset(): void {
  started.value = false;
  index.value = 0;
  firstTryCorrect.value = [];
  attemptedCurrent.value = false;
  feedback.value = '';
  wrongChoice.value = null;
  finished.value = false;
  scaffoldRequested.value = false;
}

async function start(): Promise<void> {
  reset();
  started.value = true;
  soundEngine.playSelect();
  // 面板展开后把题目与选项滚进视口（scroll-margin-bottom 已留 dock 高度），
  // 免得选项藏在底部 dock 下面还要孩子自己找。
  await nextTick();
  panelRef.value?.scrollIntoView({ block: 'end', behavior: 'auto' });
}

function choose(option: number): void {
  const check = current.value;
  if (!check || finished.value) return;
  if (option === check.answer) {
    if (!attemptedCurrent.value) firstTryCorrect.value = [...firstTryCorrect.value, true];
    attemptedCurrent.value = false;
    wrongChoice.value = null;
    feedback.value = '';
    scaffoldRequested.value = false;
    soundEngine.playMerge('+');
    if (index.value >= checks.value.length - 1) {
      finished.value = true;
      if (allFirstTry.value) {
        soundEngine.playSolved();
        emit('mastered');
      }
    } else {
      index.value += 1;
    }
    return;
  }
  // 答错：记下首答不对（本轮不标掌握），但不惩罚、不红叉，可继续试。
  if (!attemptedCurrent.value) firstTryCorrect.value = [...firstTryCorrect.value, false];
  attemptedCurrent.value = true;
  wrongChoice.value = option;
  feedback.value = `差一点点，再想想。${check.scaffoldHint}`;
}

function requestScaffold(): void {
  const check = current.value;
  if (!check || wrongChoice.value === null) return;
  scaffoldRequested.value = true;
  emit('request-scaffold', {
    problem: props.problem,
    check,
    chosenAnswer: wrongChoice.value,
  });
}
</script>

<template>
  <section ref="panelRef" class="mastery-panel" :class="{ 'mastery-panel-idle': !started }" aria-label="讲后小检验">
    <div class="mastery-head">
      <span class="mastery-title">
        <ControlIconSvg name="target" :size="15" />
        讲后小检验
      </span>
      <span v-if="mastered" class="puzzle-mastered-pill" data-mastered-badge>
        <ControlIconSvg name="medal" :size="11" /> 已掌握
      </span>
      <span v-else class="mastery-subtitle">3 道小题，首答全对就标「已掌握」</span>
    </div>

    <template v-if="!started">
      <button class="btn-cosmic btn-gold mastery-start-btn" @click="start">
        <ControlIconSvg name="sparkle" :size="14" />
        {{ mastered ? '再检验一次' : '开始小检验' }}
      </button>
    </template>

    <template v-else-if="finished">
      <p v-if="allFirstTry" class="mastery-result mastery-result-good" aria-live="polite">
        <ControlIconSvg name="medal" :size="16" />
        3 道首答全对，这道题已经掌握啦！
      </p>
      <template v-else>
        <p class="mastery-result">都答完啦！刚才有题目想了两次，再检验一次就能标「已掌握」。</p>
        <button class="btn-soft mastery-retry-btn" @click="start">
          <ControlIconSvg name="refresh" :size="14" />
          再检验一次
        </button>
      </template>
    </template>

    <template v-else-if="current">
      <div class="mastery-progress" aria-hidden="true">
        <span
          v-for="(check, checkIndex) in checks"
          :key="check.id"
          class="mastery-dot"
          :class="{ active: checkIndex === index, passed: checkIndex < index }"
        ></span>
      </div>
      <p class="mastery-question">
        <span class="mastery-variant-label"
          >第 {{ index + 1 }} / {{ checks.length }} 题 · {{ current.variantLabel }}</span
        >
        {{ current.prompt }}
      </p>
      <div class="mastery-options">
        <button
          v-for="option in current.options"
          :key="option"
          class="mastery-option-btn"
          :class="{ 'mastery-option-tried': wrongChoice === option }"
          :data-mastery-option="option"
          @click="choose(option)"
        >
          {{ option }}{{ current.unit }}
        </button>
      </div>
      <template v-if="feedback">
        <p class="mastery-feedback" aria-live="polite">{{ feedback }}</p>
        <button v-if="!scaffoldRequested" class="btn-soft mastery-scaffold-btn" @click="requestScaffold">
          <ControlIconSvg name="footprints" :size="14" />
          拆小步帮帮我
        </button>
        <p v-else class="mastery-feedback">好，我们把这道题拆成小步，一步一步来。</p>
      </template>
    </template>
  </section>
</template>
