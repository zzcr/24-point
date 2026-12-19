<script setup lang="ts">
import { computed } from 'vue';
import type { ThinkingHint } from '@/core/puzzles/thinkingHints';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';

/**
 * 思考态脚手架统一提示组件（第二批第 10 项）：16 类共用。
 * 一次给一点——点一次展开一级（方向 → 关键关系 → 接近答案），
 * 已展开的提示留着可回看；求助无惩罚、不记分，也可随时收起自己想。
 * 高亮由父级把当前级 signal 传给 AttentionFrame，本组件只管文案与按钮。
 */
const props = defineProps<{
  hints: ThinkingHint[];
  /** 已展开级数，0 表示还没点过。 */
  level: number;
}>();

const emit = defineEmits<{
  reveal: [];
  reset: [];
}>();

const revealed = computed(() => props.hints.slice(0, props.level));
const exhausted = computed(() => props.level >= props.hints.length);
const buttonText = computed(() =>
  props.level === 0 ? '给我一点提示' : exhausted.value ? '提示看完了' : '再给一点提示',
);
</script>

<template>
  <div class="thinking-hint" data-thinking-hint :data-hint-level="level">
    <div class="thinking-hint-head">
      <span class="thinking-hint-title">
        <ControlIconSvg name="lightbulb" :size="14" />
        卡住了？一次给一点提示
      </span>
      <span class="thinking-hint-actions">
        <button
          class="btn-soft thinking-hint-btn"
          :disabled="exhausted"
          :aria-label="exhausted ? '提示已经全部展开' : buttonText"
          @click="emit('reveal')"
        >
          <ControlIconSvg name="lightbulb" :size="15" />
          {{ buttonText }}
        </button>
        <button v-if="level > 0" class="btn-soft thinking-hint-btn" @click="emit('reset')">收起提示</button>
      </span>
    </div>
    <ol v-if="revealed.length" class="thinking-hint-list" aria-live="polite">
      <li v-for="hint in revealed" :key="hint.level" class="thinking-hint-item">
        <span class="thinking-hint-chip">{{ hint.level }} · {{ hint.label }}</span>
        <span class="thinking-hint-text">{{ hint.text }}</span>
      </li>
    </ol>
    <p v-if="exhausted" class="thinking-hint-done">想好了就自己试试，或者点下面「开始分步引导」一起看。</p>
  </div>
</template>
