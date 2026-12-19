<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { animate, createDrawable } from 'animejs';
import { gridBounds, squareFormulaLines, tallyShapes, type FoundRect, type GridCell } from '@/core/puzzles/geometry';
import type { ShapeAsk } from '@/core/puzzles/types';

const CELL = 58;
const PAD = 18;

const props = defineProps<{
  cells: GridCell[];
  phase: 'intro' | 'sweep' | 'summary';
  ask: ShapeAsk;
  grade: number;
  active: FoundRect | null;
  found: FoundRect[];
  preview: { rect: FoundRect; solid: boolean } | null;
  hint: FoundRect | null;
  anchorKey: string | null;
  sweepText: string;
  reduced: boolean;
  pace: number;
}>();

const emit = defineEmits<{
  pick: [cell: GridCell];
  hover: [cell: GridCell | null];
}>();

const bounds = computed(() => gridBounds(props.cells));
const width = computed(() => PAD * 2 + bounds.value.cols * CELL);
const height = computed(() => PAD * 2 + bounds.value.rows * CELL);
const occupied = computed(() => new Set(props.cells.map((cell) => `${cell.r},${cell.c}`)));
const tally = computed(() => tallyShapes(props.cells));
const hlRef = ref<SVGRectElement | null>(null);
let drawJob: { cancel: () => void } | null = null;

const slots = computed(() => {
  const items: { r: number; c: number; on: boolean; key: string }[] = [];
  for (let r = 0; r < bounds.value.rows; r += 1) {
    for (let c = 0; c < bounds.value.cols; c += 1) {
      items.push({ r, c, on: occupied.value.has(`${r},${c}`), key: `${r},${c}` });
    }
  }
  return items;
});

const formula = computed(() => {
  if (props.grade < 4 || props.phase !== 'summary') return [];
  const full = props.cells.length === bounds.value.rows * bounds.value.cols;
  if (!full) return [];
  return squareFormulaLines(bounds.value.rows, bounds.value.cols);
});

const breakdown = computed(() =>
  tally.value.groups.filter((group) => {
    if (props.ask === 'squares') return group.square;
    if (props.ask === 'longs') return !group.square;
    return true;
  }),
);

function box(rect: FoundRect): { x: number; y: number; width: number; height: number } {
  return {
    x: PAD + rect.c1 * CELL + 3,
    y: PAD + rect.r1 * CELL + 3,
    width: rect.cols * CELL - 6,
    height: rect.rows * CELL - 6,
  };
}

function tile(r: number, c: number): { x: number; y: number; size: number } {
  return { x: PAD + c * CELL + 5, y: PAD + r * CELL + 5, size: CELL - 10 };
}

const activeBox = computed(() => (props.active ? box(props.active) : null));

watch(
  () => [props.active?.key, props.pace] as const,
  async () => {
    await nextTick();
    drawJob?.cancel();
    const el = hlRef.value;
    if (!el || !props.active) return;
    el.removeAttribute('pathLength');
    const drawable = createDrawable(el)[0];
    if (!drawable) return;
    drawJob = animate(drawable, {
      draw: '0 1',
      // 减弱动效保留 150ms 淡入式描画；慢放档描画时长随 pace 拉长。
      duration: props.reduced ? 150 : 320 * props.pace,
      ease: 'outQuad',
    });
  },
);

function onKey(event: KeyboardEvent, cell: GridCell): void {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  emit('pick', cell);
}
</script>

<template>
  <div class="shape-layout">
    <svg
      class="shape-svg"
      data-attention="board"
      :viewBox="`0 0 ${width} ${height}`"
      role="img"
      aria-label="方格图，可以点格子圈出长方形"
    >
      <rect
        v-for="slot in slots"
        :key="slot.key"
        class="shape-cell"
        data-attention="board cell"
        :class="{ on: slot.on, hole: !slot.on, anchor: anchorKey === slot.key }"
        :x="tile(slot.r, slot.c).x"
        :y="tile(slot.r, slot.c).y"
        :width="tile(slot.r, slot.c).size"
        :height="tile(slot.r, slot.c).size"
        rx="8"
        :tabindex="slot.on ? 0 : -1"
        :role="slot.on ? 'button' : 'presentation'"
        @click="slot.on && emit('pick', { r: slot.r, c: slot.c })"
        @keydown="slot.on && onKey($event, { r: slot.r, c: slot.c })"
        @pointerenter="slot.on && emit('hover', { r: slot.r, c: slot.c })"
        @pointerleave="emit('hover', null)"
      />
      <rect
        v-for="rect in found"
        :key="rect.key"
        class="shape-found"
        data-attention="board found"
        :class="{ square: rect.square }"
        v-bind="box(rect)"
        rx="10"
      />
      <rect v-if="preview" class="shape-preview" :class="{ bad: !preview.solid }" v-bind="box(preview.rect)" rx="10" />
      <rect v-if="hint" class="shape-hint" v-bind="box(hint)" rx="10" />
      <rect
        v-show="activeBox"
        ref="hlRef"
        class="shape-hl"
        data-attention="board active-shape"
        :class="{ square: active?.square }"
        :x="activeBox?.x ?? 0"
        :y="activeBox?.y ?? 0"
        :width="activeBox?.width ?? 0"
        :height="activeBox?.height ?? 0"
        rx="10"
      />
    </svg>

    <div class="shape-side" data-attention="side">
      <p v-if="phase === 'sweep'" class="shape-live">{{ sweepText }}</p>
      <p v-else-if="phase === 'intro'" class="shape-live">点一个角，再点对角，就能圈出一个图形。</p>
      <div v-else class="shape-card">
        <div v-if="ask !== 'longs'" class="shape-stat">
          <b>{{ tally.squares }}</b><span>正方形</span>
        </div>
        <div v-if="ask !== 'squares'" class="shape-stat">
          <b>{{ tally.longs }}</b><span>长方形</span>
        </div>
        <div v-if="ask === 'both'" class="shape-stat gold">
          <b>{{ tally.total }}</b><span>矩形合计</span>
        </div>
        <ul>
          <li v-for="group in breakdown" :key="`${group.rows}-${group.cols}`">
            {{ group.square ? `边长 ${group.rows} 的正方形` : `高 ${group.rows} 宽 ${group.cols} 的长方形` }}
            · {{ group.count }} 个
          </li>
        </ul>
        <ul v-if="formula.length" class="formula">
          <li v-for="line in formula" :key="line">{{ line }}</li>
        </ul>
      </div>
    </div>
  </div>
</template>
