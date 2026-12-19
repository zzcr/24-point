<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import type { CheckpointOption, PuzzleCheckpoint } from '@/core/puzzles/checkpoint';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { soundEngine } from '@/infrastructure/audio/soundEngine';

/**
 * 讲中检查点「你来做一步」卡片（第二批第 7 项）。
 * 答错只摇一摇温和退回（减弱动效改短淡入），无红叉、无惩罚音效；
 * 答错 2 次后给方法提示；「先看讲解」随时可跳过兜底；
 * 答对短暂表扬后自动继续揭晓步。
 */
const props = defineProps<{
  checkpoint: PuzzleCheckpoint;
  reduced: boolean;
}>();

const emit = defineEmits<{
  resolved: [result: 'correct' | 'skipped'];
}>();

const root = ref<HTMLElement | null>(null);
const attempts = ref(0);
const wrongId = ref<string | null>(null);
const shakeTick = ref(0);
const praised = ref(false);
const feedback = ref('');
let praiseTimer = 0;

function pick(option: CheckpointOption): void {
  if (praised.value) return;
  if (option.correct) {
    praised.value = true;
    wrongId.value = null;
    feedback.value = '答对啦，就是这样！接着看讲解。';
    soundEngine.playMerge('+');
    praiseTimer = window.setTimeout(() => emit('resolved', 'correct'), props.reduced ? 500 : 1000);
    return;
  }
  attempts.value += 1;
  wrongId.value = option.id;
  shakeTick.value += 1;
  feedback.value = attempts.value >= 2 ? '没关系，看看下面的小提示再试试。' : '再想想，你可以的。';
}

function skip(): void {
  if (praised.value) return;
  emit('resolved', 'skipped');
}

onMounted(() => {
  root.value?.focus({ preventScroll: true });
});

onBeforeUnmount(() => {
  if (praiseTimer) window.clearTimeout(praiseTimer);
});
</script>

<template>
  <section
    ref="root"
    class="puzzle-checkpoint"
    data-checkpoint
    tabindex="-1"
    aria-label="你来做一步"
    :data-attempts="attempts"
  >
    <div class="puzzle-checkpoint-head">
      <span class="puzzle-checkpoint-label">
        <ControlIconSvg name="sparkle" :size="14" />
        你来做一步
      </span>
      <button class="btn-soft puzzle-checkpoint-skip" :disabled="praised" @click="skip">先看讲解</button>
    </div>
    <p class="puzzle-checkpoint-prompt">{{ checkpoint.prompt }}</p>
    <div class="puzzle-checkpoint-options" role="group" aria-label="检查点选项">
      <button
        v-for="option in checkpoint.options"
        :key="option.id"
        class="btn-soft puzzle-checkpoint-option"
        :class="{
          'is-correct': praised && option.correct,
          'is-shaking-a': !reduced && wrongId === option.id && shakeTick % 2 === 1,
          'is-shaking-b': !reduced && wrongId === option.id && shakeTick % 2 === 0,
          'is-fading-a': reduced && wrongId === option.id && shakeTick % 2 === 1,
          'is-fading-b': reduced && wrongId === option.id && shakeTick % 2 === 0,
        }"
        :disabled="praised"
        @click="pick(option)"
      >
        <ControlIconSvg v-if="praised && option.correct" name="check" :size="15" />
        {{ option.label }}
        <span v-if="praised && option.correct && !reduced" class="checkpoint-sparkles" aria-hidden="true">
          <i v-for="n in 8" :key="n" :style="{ '--spark-i': n }"></i>
        </span>
      </button>
    </div>
    <p v-if="feedback" class="puzzle-checkpoint-feedback" :class="{ 'is-praise': praised }" aria-live="polite">
      {{ feedback }}
    </p>
    <p v-if="attempts >= 2 && !praised" class="puzzle-checkpoint-hint">
      <ControlIconSvg name="lightbulb" :size="14" />
      小提示：{{ checkpoint.hint }}
    </p>
  </section>
</template>
