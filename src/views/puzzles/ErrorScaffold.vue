<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { buildErrorScaffold } from '@/core/puzzles/errorScaffold';
import type { PuzzleProblem } from '@/core/puzzles/types';
import type { TriFigure } from '@/data/puzzles/figures';

/**
 * 错题拆解支架（第二批第 9 项）：答错/卡住时先拆小步，不直接给答案。
 *
 * 与第 8 项（讲后理解检验）的接口对齐：
 * - 第 8 项答错时向 PuzzleFocusView emit `request-scaffold`（可带 scaffoldHint 文案），
 *   父组件打开本组件并把文案经 `scaffoldHint` prop 传进来展示；
 * - 孩子点「还是卡住」时本组件也 emit `request-scaffold` 请求更多支架，
 *   父组件回填一句安抚性的 scaffoldHint；反复卡住（>= 2 次）后本组件展示策略提示。
 * 全程无红叉、无惩罚，随时可退出回原题自己试。
 */
const props = defineProps<{
  problem: PuzzleProblem;
  figures?: readonly TriFigure[];
  /** 当前题的例题（身在变式时传），保证同类题展示与打开一致。 */
  baseProblem?: PuzzleProblem;
  /** 父组件（第 8 项答错回调）传入的提示文案，展示在拆解顶部。 */
  scaffoldHint?: string;
  reduced?: boolean;
}>();

const emit = defineEmits<{
  close: [];
  'open-similar': [id: string];
  'request-scaffold': [];
}>();

const scaffold = computed(() => buildErrorScaffold(props.problem, props.figures ?? [], props.baseProblem));

/** 已揭示的拆解步数（1..3），一步一步来，不一次全摊开。 */
const revealed = ref(1);
const stuckCount = ref(0);
const showSimilar = ref(false);

/** 反复卡住才出策略提示，先给孩子自己想的空间。 */
const showStrategy = computed(() => stuckCount.value >= 2);
const allRevealed = computed(() => revealed.value >= scaffold.value.steps.length);

watch(
  () => props.problem.id,
  () => {
    revealed.value = 1;
    stuckCount.value = 0;
    showSimilar.value = false;
  },
);

function nextStep(): void {
  if (revealed.value < scaffold.value.steps.length) revealed.value += 1;
}

function stillStuck(): void {
  stuckCount.value += 1;
  // 请求父组件回填 scaffoldHint（第 8 项接入后同一条通道）。
  emit('request-scaffold');
}

function trySimilar(): void {
  showSimilar.value = true;
}
</script>

<template>
  <section
    class="error-scaffold"
    :class="{ 'error-scaffold-reduced': reduced }"
    aria-label="拆成小步"
    data-error-scaffold
  >
    <header class="error-scaffold-head">
      <span class="error-scaffold-title">
        <ControlIconSvg name="footprints" :size="16" />
        拆成小步，慢慢来
      </span>
      <button class="btn-soft error-scaffold-exit" @click="emit('close')">
        <ControlIconSvg name="eye-off" :size="14" />
        先自己想想
      </button>
    </header>
    <p class="error-scaffold-hint">{{ scaffoldHint || '不着急，我们一小步一小步看，先不看答案。' }}</p>

    <ol class="error-scaffold-steps">
      <li
        v-for="(step, index) in scaffold.steps.slice(0, revealed)"
        :key="step.id"
        class="error-scaffold-step"
        :data-scaffold-step="step.id"
      >
        <span class="error-scaffold-step-no" aria-hidden="true">{{ index + 1 }}</span>
        <div class="error-scaffold-step-copy">
          <strong>{{ step.title }}</strong>
          <p>{{ step.say }}</p>
        </div>
      </li>
    </ol>

    <p v-if="showStrategy" class="error-scaffold-strategy" data-scaffold-strategy>
      <ControlIconSvg name="lightbulb" :size="15" />
      <span>{{ scaffold.strategyHint }}</span>
    </p>

    <div v-if="showSimilar && scaffold.similar" class="error-scaffold-similar" data-scaffold-similar>
      <span class="error-scaffold-similar-label">
        <ControlIconSvg name="book" :size="14" />
        试试这道同类题
      </span>
      <strong>{{ scaffold.similar.title }}</strong>
      <p>{{ scaffold.similar.question }}</p>
      <div class="error-scaffold-actions">
        <button class="btn-cosmic error-scaffold-primary" @click="emit('open-similar', scaffold.similar.id)">
          去做这道同类题
        </button>
        <button class="btn-soft" @click="emit('close')">回到原题试试</button>
      </div>
    </div>

    <div v-else class="error-scaffold-actions">
      <button v-if="!allRevealed" class="btn-cosmic error-scaffold-primary" @click="nextStep">下一小步</button>
      <button v-else-if="scaffold.similar" class="btn-cosmic error-scaffold-primary" @click="trySimilar">
        试试同类题
      </button>
      <button v-else class="btn-cosmic error-scaffold-primary" @click="emit('close')">回到原题试试</button>
      <button class="btn-soft" @click="stillStuck">还是卡住</button>
    </div>
  </section>
</template>
