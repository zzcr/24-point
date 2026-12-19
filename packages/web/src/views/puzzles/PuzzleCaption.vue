<script setup lang="ts">
import { computed } from 'vue';
import { captionLines } from '@/core/puzzles/caption';
import type { PuzzleProblem } from '@/core/puzzles/types';

/**
 * 讲解字幕（第一批第 3 项）：关键词加粗、长句分行。
 * 分词在 core/puzzles/caption.ts 集中维护；这里只用文本节点渲染片段，
 * 不用 v-html，旁白里的任何字符都不会被当成标记解析。
 * 屏幕上仍是同一份旁白（不扩大堆字），只是把关键词和断句标出来。
 */
const props = withDefaults(defineProps<{
  tag: string;
  text: string;
  kind: PuzzleProblem['kind'];
  /** 播放中时关键词随步内进度逐个点亮；motionMs 为本步画面时长。 */
  playing?: boolean;
  motionMs?: number;
  reduced?: boolean;
}>(), { playing: false, motionMs: 600, reduced: false });

const lines = computed(() => captionLines(props.text, props.kind));
const keywordCount = computed(() => lines.value.flat().filter((s) => s.strong).length);
function keywordStyle(lineIndex: number, segIndex: number): Record<string, string> {
  let order = 0;
  for (let l = 0; l < lineIndex; l += 1) order += lines.value[l]!.filter((s) => s.strong).length;
  order += lines.value[lineIndex]!.slice(0, segIndex).filter((s) => s.strong).length;
  const delay = props.playing && !props.reduced && keywordCount.value > 1
    ? Math.round((order / keywordCount.value) * props.motionMs * 0.8) : 0;
  return { '--kw-delay': `${delay}ms` };
}
</script>

<template>
  <p class="dock-caption mini-dock-caption puzzle-caption">
    <span class="mini-step-tag">{{ tag }}</span>
    <template v-for="(line, lineIndex) in lines" :key="lineIndex">
      <br v-if="lineIndex > 0" />
      <span class="puzzle-caption-line">
        <template v-for="(segment, segIndex) in line" :key="segIndex">
          <strong v-if="segment.strong" class="puzzle-caption-key" :class="{ lit: playing && !reduced }" :style="keywordStyle(lineIndex, segIndex)">{{ segment.text }}</strong>
          <template v-else>{{ segment.text }}</template>
        </template>
      </span>
    </template>
  </p>
</template>
