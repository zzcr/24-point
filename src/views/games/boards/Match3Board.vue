<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import ControlIconSvg, { type ControlIconId } from '@/components/common/ControlIconSvg.vue';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { useArcadeProgress } from '@/composables/useArcadeProgress';
import { useArcadeConfirm } from '@/composables/useArcadeConfirm';
import type { ArcadeDifficulty } from '@/core/games/types';
import ArcadeConfirmDialog from '../ArcadeConfirmDialog.vue';
import GameCompletionOverlay from '../GameCompletionOverlay.vue';
import { validateMatch3Progress, type Match3Progress } from '@/core/games/arcadeProgress';
import {
  createMatch3Game,
  finalizeMatch3Win,
  findMatch3Hint,
  MATCH3_RAINBOW_KIND,
  match3TargetText,
  swapMatch3,
  type Match3Cell,
  type Match3Difficulty,
  type Match3State,
} from '@/core/games/match3';

const emit = defineEmits<{
  status: [
    payload: {
      score?: number;
      moves?: number;
      playing?: boolean;
      label?: string;
      elapsedSeconds?: number;
      restored?: boolean;
      difficulty?: ArcadeDifficulty;
    },
  ];
  result: [result: { won: boolean; score?: number; moves?: number; difficulty?: ArcadeDifficulty }];
  'new-game': [];
  leave: [];
}>();

const DIFFICULTY_OPTIONS: readonly {
  id: Match3Difficulty;
  label: string;
  sizeLabel: string;
  hint: string;
  icon: ControlIconId;
}[] = [
  { id: 'easy', label: '简单', sizeLabel: '7×7', hint: '5 种星果 · 26 步', icon: 'sparkle' },
  { id: 'medium', label: '中等', sizeLabel: '8×8', hint: '5 种星果 · 24 步', icon: 'target' },
  { id: 'hard', label: '困难', sizeLabel: '8×8', hint: '6 种星果 · 星云障碍', icon: 'flame' },
];

// 形状+颜色双编码，色弱也能靠形状区分。
const KIND_META = [
  { name: '星星果', path: 'M12 2.5l2.8 6 6.6.8-4.9 4.5 1.3 6.5L12 17.1l-5.8 3.2 1.3-6.5L2.6 9.3l6.6-.8z' },
  { name: '月亮果', path: 'M20 14.8A8.6 8.6 0 1 1 9.2 4a7.2 7.2 0 0 0 10.8 10.8z' },
  { name: '云朵果', path: 'M7 18.5h10.2a4.1 4.1 0 0 0 .7-8.1A6.2 6.2 0 0 0 5.9 12 3.6 3.6 0 0 0 7 18.5z' },
  { name: '叶子果', path: 'M5 19.5C5 10.5 10.8 4.5 20 4.5c0 9.2-5.5 15-13.5 15M5 19.5c1.8-5.8 5.6-9.8 10.8-11.8' },
  { name: '水滴果', path: 'M12 3c3.4 4.4 5.8 7.8 5.8 10.8a5.8 5.8 0 1 1-11.6 0C6.2 10.8 8.6 7.4 12 3z' },
  { name: '太阳果', path: 'M12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6zM12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.2 5.2l1.9 1.9M16.9 16.9l1.9 1.9M18.8 5.2l-1.9 1.9M7.1 16.9l-1.9 1.9' },
] as const;

interface DisplayItem {
  cell: Match3Cell;
  col: number;
  row: number;
}

const confirm = useArcadeConfirm();
const progress = useArcadeProgress<Match3Progress>('match3', validateMatch3Progress);
const restoredProgress = progress.restored;
const restoredData = restoredProgress?.data;

const started = ref(restoredData !== undefined);
const difficulty = ref<Match3Difficulty>(restoredData?.state.difficulty ?? 'easy');
const state = ref<Match3State>(restoredData?.state ?? createMatch3Game(Date.now(), 'easy'));
const resultEmitted = ref(restoredData?.resultEmitted ?? false);
const overlay = ref(false);
const animating = ref(false);
const selected = ref<number | null>(null);
const hintPair = ref<[number, number] | null>(null);
const clearingIds = ref<Set<number>>(new Set());
const burstingIds = ref<Set<number>>(new Set());
const shuffling = ref(false);
const shuffleHint = ref(false);
const floaters = ref<{ id: number; text: string }[]>([]);
const particleLayer = ref<HTMLElement | null>(null);
const displayScore = ref(state.value.score);

function toItems(cells: Match3Cell[], size: number): DisplayItem[] {
  return cells.map((cell, index) => ({ cell, col: index % size, row: Math.floor(index / size) }));
}
const items = ref<DisplayItem[]>(toItems(state.value.cells, state.value.size));
const displayClouds = ref<number[]>([...state.value.clouds]);

let idleTimer = 0;
let floaterSeq = 0;
let pendingSelect: number | null = null;
let destroyed = false;

const difficultyLabel = computed(
  () => DIFFICULTY_OPTIONS.find((option) => option.id === difficulty.value)?.label ?? '简单',
);
const targetText = computed(() => {
  if (state.value.target.type === 'collect') {
    return `收集 ${state.value.target.need} 颗${KIND_META[state.value.target.kind]!.name}`;
  }
  return match3TargetText(state.value);
});
const targetGot = computed(() =>
  state.value.target.type === 'score' ? displayScore.value : state.value.target.got,
);
const targetPercent = computed(() =>
  Math.min(100, Math.round((targetGot.value / state.value.target.need) * 100)),
);

function reducedMotion(): boolean {
  return (
    document.body.classList.contains('reduced-motion') ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, reducedMotion() ? Math.min(ms, 150) : ms));
}

function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(pattern);
  }
}

function emitStatus(): void {
  emit('status', {
    score: displayScore.value,
    moves: state.value.moves,
    playing: started.value && !overlay.value && !state.value.over,
    difficulty: difficulty.value,
    label: started.value
      ? `${difficultyLabel.value} · ${targetText.value} · 还剩 ${state.value.movesLeft} 步`
      : '完成收集目标',
  });
}

function progressSnapshot(): { data: Match3Progress; moves: number } | null {
  if (!started.value || state.value.over) return null;
  return {
    data: { state: state.value, resultEmitted: resultEmitted.value },
    moves: state.value.moves,
  };
}

function persistProgress(): void {
  const snapshot = progressSnapshot();
  if (snapshot) progress.save(snapshot.data, snapshot.moves);
  else progress.clear();
}

progress.bindSnapshot(progressSnapshot);

function addFloater(text: string): void {
  const id = ++floaterSeq;
  floaters.value = [...floaters.value.slice(-2), { id, text }];
  window.setTimeout(() => {
    floaters.value = floaters.value.filter((item) => item.id !== id);
  }, 1100);
}

function spawnParticles(indices: number[], size: number): void {
  if (reducedMotion() || !particleLayer.value) return;
  const layer = particleLayer.value;
  const capped = indices.slice(0, 16);
  for (const index of capped) {
    const col = index % size;
    const row = Math.floor(index / size);
    for (let i = 0; i < 5; i += 1) {
      const star = document.createElement('span');
      star.className = 'match3-particle';
      star.textContent = '✦';
      star.style.left = `${((col + 0.5) / size) * 100}%`;
      star.style.top = `${((row + 0.5) / size) * 100}%`;
      layer.appendChild(star);
      const angle = Math.random() * Math.PI * 2;
      const distance = 22 + Math.random() * 34;
      const anim = star.animate(
        [
          { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
          {
            transform: `translate(calc(-50% + ${Math.cos(angle) * distance}px), calc(-50% + ${Math.sin(angle) * distance}px)) scale(0.35)`,
            opacity: 0,
          },
        ],
        { duration: 420 + Math.random() * 200, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' },
      );
      anim.onfinish = () => star.remove();
    }
  }
}

function resetIdleHint(): void {
  hintPair.value = null;
  if (idleTimer) window.clearTimeout(idleTimer);
  idleTimer = window.setTimeout(() => {
    if (started.value && !animating.value && !state.value.over) {
      hintPair.value = findMatch3Hint(state.value.cells, state.value.size);
    }
  }, 6000);
}

function syncItems(cells: Match3Cell[], size: number, animateFall: boolean): void {
  const previous = new Map(items.value.map((item) => [item.cell.id, item]));
  const next = toItems(cells, size);
  if (!animateFall || reducedMotion()) {
    items.value = next;
    return;
  }
  // 先摆到旧位置（新元素从上方外），下一帧滑到新位置形成重力下落。
  items.value = next.map((item) => {
    const before = previous.get(item.cell.id);
    return before
      ? { cell: item.cell, col: item.col, row: before.row }
      : { cell: item.cell, col: item.col, row: item.row - size - 1 };
  });
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      if (!destroyed) items.value = next;
    });
  });
}

function startGame(nextDifficulty: Match3Difficulty, notify: boolean): void {
  difficulty.value = nextDifficulty;
  state.value = createMatch3Game(Date.now() ^ (Math.random() * 0x100000000), nextDifficulty);
  displayScore.value = 0;
  resultEmitted.value = false;
  overlay.value = false;
  selected.value = null;
  clearingIds.value = new Set();
  started.value = true;
  syncItems(state.value.cells, state.value.size, false);
  displayClouds.value = [...state.value.clouds];
  if (notify) emit('new-game');
  emitStatus();
  persistProgress();
  resetIdleHint();
}

function changeDifficulty(): void {
  progress.clear();
  started.value = false;
  overlay.value = false;
  resultEmitted.value = false;
  emitStatus();
}

function restart(): void {
  if (!started.value) return;
  startGame(difficulty.value, true);
}

async function finishRound(): Promise<void> {
  if (state.value.won && state.value.movesLeft > 0) {
    // 剩余步数逐个点爆收尾，再转奖励分。
    const bursts = Math.min(state.value.movesLeft, 6);
    for (let i = 0; i < bursts && !destroyed; i += 1) {
      const picks = new Set<number>();
      while (picks.size < 3) picks.add(Math.floor(Math.random() * state.value.cells.length));
      burstingIds.value = new Set([...picks].map((index) => state.value.cells[index]!.id));
      spawnParticles([...picks], state.value.size);
      soundEngine.playMerge('+');
      await wait(260);
    }
    burstingIds.value = new Set();
    const finalized = finalizeMatch3Win(state.value);
    state.value = finalized.state;
    displayScore.value = state.value.score;
    if (finalized.bonus > 0) addFloater(`剩余步数奖励 +${finalized.bonus}`);
    await wait(350);
  }
  persistProgress();
  if (!resultEmitted.value) {
    resultEmitted.value = true;
    emit('result', {
      won: state.value.won,
      score: state.value.score,
      moves: state.value.moves,
      difficulty: difficulty.value,
    });
  }
  overlay.value = true;
  emitStatus();
}

async function attemptSwap(a: number, b: number): Promise<void> {
  if (animating.value || state.value.over) return;
  const size = state.value.size;
  const result = swapMatch3(state.value, a, b);
  animating.value = true;
  selected.value = null;
  hintPair.value = null;
  // 交换动画：两格互换位置。
  const itemA = items.value.find((item) => item.row * size + item.col === a);
  const itemB = items.value.find((item) => item.row * size + item.col === b);
  if (itemA && itemB) {
    [itemA.col, itemB.col] = [itemB.col, itemA.col];
    [itemA.row, itemB.row] = [itemB.row, itemA.row];
    items.value = [...items.value];
  }
  await wait(160);
  if (!result) {
    // 无效交换弹回，不扣步。
    if (itemA && itemB) {
      [itemA.col, itemB.col] = [itemB.col, itemA.col];
      [itemA.row, itemB.row] = [itemB.row, itemA.row];
      items.value = [...items.value];
    }
    vibrate(6);
    await wait(170);
    animating.value = false;
    resetIdleHint();
    return;
  }
  soundEngine.playSelect();
  let runningScore = displayScore.value;
  for (const wave of result.waves) {
    if (destroyed) return;
    clearingIds.value = new Set(wave.clearedIds);
    spawnParticles(wave.clearedIndices, size);
    runningScore += wave.gained;
    displayScore.value = runningScore;
    if (wave.combo > 1) addFloater(`连锁 ×${wave.combo}！`);
    else if (wave.gained >= 360) addFloater(`+${wave.gained}`);
    soundEngine.playMerge(wave.combo > 1 ? '*' : '+');
    vibrate(wave.combo > 1 ? [10, 30, 10] : 10);
    await wait(330);
    clearingIds.value = new Set();
    displayClouds.value = [...wave.cloudsAfter];
    syncItems(wave.boardAfter, size, true);
    await wait(400);
  }
  state.value = result.state;
  displayScore.value = state.value.score;
  displayClouds.value = [...state.value.clouds];
  syncItems(state.value.cells, size, false);
  if (result.shuffled) {
    shuffling.value = true;
    shuffleHint.value = true;
    addFloater('重新排一排');
    await wait(600);
    shuffling.value = false;
    window.setTimeout(() => {
      shuffleHint.value = false;
    }, 2600);
  }
  emitStatus();
  persistProgress();
  animating.value = false;
  if (state.value.over) {
    await finishRound();
  } else {
    resetIdleHint();
    if (pendingSelect !== null) {
      const pending = pendingSelect;
      pendingSelect = null;
      selected.value = pending;
    }
  }
}

function indexOfItem(item: DisplayItem): number {
  return item.row * state.value.size + item.col;
}

function onCellTap(index: number): void {
  if (!started.value || overlay.value) return;
  if (animating.value) {
    pendingSelect = index;
    return;
  }
  resetIdleHint();
  if (selected.value === null) {
    selected.value = index;
    soundEngine.playSelect();
    return;
  }
  if (selected.value === index) {
    selected.value = null;
    return;
  }
  const size = state.value.size;
  const dx = Math.abs((selected.value % size) - (index % size));
  const dy = Math.abs(Math.floor(selected.value / size) - Math.floor(index / size));
  if (dx + dy === 1) {
    void attemptSwap(selected.value, index);
  } else {
    selected.value = index;
  }
}

// 滑动跟手：按下放大，12px 方向判定，拖动跟随、邻格让位，松手完成交换。
const drag = ref<{ index: number; dx: number; dy: number; neighbor: number | null } | null>(null);
let dragStart: { x: number; y: number; index: number } | null = null;

function onPointerDown(event: PointerEvent, item: DisplayItem): void {
  if (!started.value || overlay.value || animating.value) return;
  const index = indexOfItem(item);
  dragStart = { x: event.clientX, y: event.clientY, index };
  drag.value = { index, dx: 0, dy: 0, neighbor: null };
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
}

function onPointerMove(event: PointerEvent): void {
  if (!dragStart || !drag.value) return;
  const size = state.value.size;
  const boardEl = (event.currentTarget as HTMLElement).parentElement;
  const cellPx = boardEl ? boardEl.clientWidth / size : 44;
  let dx = event.clientX - dragStart.x;
  let dy = event.clientY - dragStart.y;
  const index = dragStart.index;
  const col = index % size;
  const row = Math.floor(index / size);
  let neighbor: number | null = null;
  if (Math.abs(dx) >= Math.abs(dy) && Math.abs(dx) > 12) {
    dy = 0;
    dx = Math.max(-cellPx, Math.min(cellPx, dx));
    if (dx > 0 && col < size - 1) neighbor = index + 1;
    if (dx < 0 && col > 0) neighbor = index - 1;
    if (!neighbor) dx = Math.max(-cellPx / 3, Math.min(cellPx / 3, dx));
  } else if (Math.abs(dy) > 12) {
    dx = 0;
    dy = Math.max(-cellPx, Math.min(cellPx, dy));
    if (dy > 0 && row < size - 1) neighbor = index + size;
    if (dy < 0 && row > 0) neighbor = index - size;
    if (!neighbor) dy = Math.max(-cellPx / 3, Math.min(cellPx / 3, dy));
  } else {
    dx = 0;
    dy = 0;
  }
  drag.value = { index, dx, dy, neighbor };
}

function onPointerUp(): void {
  if (!dragStart) return;
  const current = drag.value;
  const index = dragStart.index;
  dragStart = null;
  drag.value = null;
  if (current?.neighbor !== null && current?.neighbor !== undefined) {
    void attemptSwap(index, current.neighbor);
  } else {
    onCellTap(index);
  }
}

function itemStyle(item: DisplayItem): Record<string, string> {
  const size = state.value.size;
  let dx = 0;
  let dy = 0;
  const index = indexOfItem(item);
  if (drag.value) {
    if (drag.value.index === index) {
      dx = drag.value.dx;
      dy = drag.value.dy;
    } else if (drag.value.neighbor === index) {
      dx = -drag.value.dx;
      dy = -drag.value.dy;
    }
  }
  return {
    width: `calc(100% / ${size})`,
    height: `calc(100% / ${size})`,
    transform: `translate(calc(${item.col * 100}% + ${dx}px), calc(${item.row * 100}% + ${dy}px))`,
    zIndex: drag.value?.index === index || selected.value === index ? '3' : '1',
  };
}

function showHint(): void {
  if (animating.value || state.value.over) return;
  hintPair.value = findMatch3Hint(state.value.cells, state.value.size);
  if (idleTimer) window.clearTimeout(idleTimer);
}

function askRestart(): void {
  confirm.ask(
    { title: '重新开始这一局？', text: '现在的进度会清掉，从头开始这一局。', confirmLabel: '重新开始' },
    state.value.moves > 0,
    () => restart(),
  );
}

function askChangeDifficulty(): void {
  confirm.ask(
    { title: '换个难度？', text: '现在的进度会清掉，回到难度选择。', confirmLabel: '换难度' },
    state.value.moves > 0,
    () => changeDifficulty(),
  );
}

defineExpose({ restart });

onMounted(() => {
  if (restoredProgress) {
    emit('status', {
      score: state.value.score,
      moves: state.value.moves,
      playing: true,
      label: `${difficultyLabel.value} · ${targetText.value} · 还剩 ${state.value.movesLeft} 步`,
      elapsedSeconds: restoredProgress.elapsedSeconds,
      restored: true,
      difficulty: difficulty.value,
    });
    resetIdleHint();
  }
});

onBeforeUnmount(() => {
  destroyed = true;
  if (idleTimer) window.clearTimeout(idleTimer);
});
</script>

<template>
  <div class="focus-arena-main game-arena">
    <div class="game-board-card" :class="{ 'is-setup': !started }">
      <div v-if="!started" class="sudoku-start">
        <div class="sudoku-start-brand">
          <div class="sudoku-start-copy">
            <p class="sudoku-start-kicker">益智游戏馆</p>
            <h2>星芽消消乐</h2>
            <p>滑一滑把相同的星果凑成三个，连锁爆开超解压。</p>
          </div>
        </div>
        <div class="sudoku-difficulty-grid" role="group" aria-label="选择难度">
          <button
            v-for="option in DIFFICULTY_OPTIONS"
            :key="option.id"
            class="sudoku-difficulty-card"
            :class="`difficulty-${option.id}`"
            @click="startGame(option.id, true)"
          >
            <span class="sudoku-difficulty-icon" aria-hidden="true">
              <ControlIconSvg :name="option.icon" :size="18" />
            </span>
            <span class="sudoku-difficulty-body">
              <strong>{{ option.label }}</strong>
              <em>{{ option.hint }}</em>
            </span>
            <span class="sudoku-difficulty-clues">
              <b>{{ option.sizeLabel }}</b>
              <i>棋盘</i>
            </span>
            <ControlIconSvg class="sudoku-difficulty-arrow" name="chevron-right" :size="16" />
          </button>
        </div>
      </div>

      <template v-else>
        <div class="game-board-head">
          <div>
            <h2>星芽消消乐</h2>
            <p>{{ difficultyLabel }} · {{ targetText }}</p>
          </div>
          <div class="sudoku-head-chips">
            <span class="game-best-chip">
              <ControlIconSvg name="star" :size="12" />
              {{ displayScore }} 分
            </span>
            <span class="game-best-chip" :class="{ 'match3-moves-low': state.movesLeft <= 5 }">
              <ControlIconSvg name="footprints" :size="12" />
              还剩 {{ state.movesLeft }} 步
            </span>
          </div>
        </div>

        <div class="match3-target" role="status" :aria-label="`${targetText}，已完成 ${targetGot} / ${state.target.need}`">
          <span class="match3-target-label">{{ targetText }}</span>
          <span class="match3-target-track">
            <span class="match3-target-fill" :style="{ width: `${targetPercent}%` }"></span>
          </span>
          <strong class="match3-target-num">{{ targetGot }}/{{ state.target.need }}</strong>
        </div>

        <div class="game-board-stage">
          <div
            class="match3-board"
            :class="{ 'is-shuffling': shuffling }"
            role="group"
            aria-label="星芽消消乐棋盘，滑动交换相邻星果"
            data-match3-board
          >
            <span
              v-for="(cloud, index) in displayClouds"
              :key="`cloud-${index}`"
              v-show="cloud > 0"
              class="match3-cloud"
              :class="{ 'is-thick': cloud > 1 }"
              :style="{
                width: `calc(100% / ${state.size})`,
                height: `calc(100% / ${state.size})`,
                transform: `translate(${(index % state.size) * 100}%, ${Math.floor(index / state.size) * 100}%)`,
              }"
              aria-hidden="true"
            ></span>
            <button
              v-for="item in items"
              :key="item.cell.id"
              class="match3-cell"
              :class="[
                `match3-kind-${item.cell.kind}`,
                {
                  'is-selected': selected === indexOfItem(item),
                  'is-hint': hintPair?.includes(indexOfItem(item)),
                  'is-clearing': clearingIds.has(item.cell.id),
                  'is-bursting': burstingIds.has(item.cell.id),
                  'is-dragging': drag?.index === indexOfItem(item),
                  [`is-special-${item.cell.special}`]: item.cell.special !== 'none',
                },
              ]"
              :style="itemStyle(item)"
              :data-index="indexOfItem(item)"
              :data-kind="item.cell.kind"
              :aria-label="item.cell.kind === MATCH3_RAINBOW_KIND ? '彩虹星' : KIND_META[item.cell.kind]!.name"
              @pointerdown="onPointerDown($event, item)"
              @pointermove="onPointerMove"
              @pointerup="onPointerUp"
              @pointercancel="drag = null; dragStart = null"
            >
              <span class="match3-gem">
                <svg v-if="item.cell.kind !== MATCH3_RAINBOW_KIND" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    :d="KIND_META[item.cell.kind]!.path"
                    :fill="item.cell.kind === 3 || item.cell.kind === 5 ? 'none' : 'currentColor'"
                    :stroke="item.cell.kind === 3 || item.cell.kind === 5 ? 'currentColor' : 'none'"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
                <svg v-else viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 2.5l2.8 6 6.6.8-4.9 4.5 1.3 6.5L12 17.1l-5.8 3.2 1.3-6.5L2.6 9.3l6.6-.8z" fill="currentColor" />
                </svg>
                <i v-if="item.cell.special === 'row'" class="match3-stripe is-row" aria-hidden="true"></i>
                <i v-if="item.cell.special === 'col'" class="match3-stripe is-col" aria-hidden="true"></i>
                <i v-if="item.cell.special === 'bomb'" class="match3-bomb-ring" aria-hidden="true"></i>
              </span>
            </button>
            <div ref="particleLayer" class="match3-particles" aria-hidden="true"></div>
            <div class="match3-floaters" aria-hidden="true">
              <span v-for="floater in floaters" :key="floater.id" class="match3-floater">{{ floater.text }}</span>
            </div>
          </div>
        </div>

        <p v-if="shuffleHint" class="game-hint-line" role="status">没有能消的啦，帮你重新排一排，不扣步数</p>
        <p v-else class="game-hint-line">滑一滑交换星果，三个相同就消除，换错弹回不扣步</p>
      </template>

      <GameCompletionOverlay v-if="overlay">
        <span class="game-overlay-icon">
          <ControlIconSvg :name="state.won ? 'trophy' : 'sparkle'" :size="26" />
        </span>
        <h3 class="game-overlay-title">{{ state.won ? '目标完成啦！' : '就差一点点！' }}</h3>
        <p class="game-overlay-text">
          {{ difficultyLabel }} · {{ targetText }}，得了 {{ state.score }} 分，用了 {{ state.moves }} 步，成绩已记入游戏馆。
        </p>
        <div class="game-overlay-actions">
          <button class="btn-cosmic btn-gold" @click="startGame(difficulty, true)">再来一局</button>
          <button class="btn-soft" @click="changeDifficulty">换难度</button>
          <button class="btn-soft" @click="emit('leave')">返回大厅</button>
        </div>
      </GameCompletionOverlay>
    </div>
  </div>

  <footer v-if="started && !overlay" class="focus-bottom-dock game-dock">
    <div class="game-dock-inner">
      <div class="game-dock-side">
        <p class="game-dock-tip">{{ difficultyLabel }} · 提示免费，死局自动洗牌</p>
        <div class="game-dock-actions">
          <button class="btn-soft" @click="showHint">
            <ControlIconSvg name="lightbulb" :size="14" />
            提示
          </button>
          <button class="btn-soft" @click="askRestart">
            <ControlIconSvg name="refresh" :size="14" />
            重开
          </button>
          <button class="btn-soft" @click="askChangeDifficulty">
            <ControlIconSvg name="target" :size="14" />
            难度
          </button>
        </div>
      </div>
    </div>
  </footer>
  <ArcadeConfirmDialog :request="confirm.pending.value" @confirm="confirm.confirm" @cancel="confirm.cancel" />
</template>

<style scoped>
.match3-target {
  display: flex;
  align-items: center;
  gap: var(--ss-space-3);
  width: min(100%, 440px);
  margin: 0 auto var(--ss-space-3);
}
.match3-target-label {
  color: var(--text-secondary);
  font-size: var(--ss-font-size-sm);
  font-weight: var(--ss-weight-bold);
  white-space: nowrap;
}
.match3-target-track {
  flex: 1;
  height: 12px;
  border-radius: var(--ss-radius-pill);
  background: var(--surface-sunken-strong);
  border: 1px solid var(--border-faint);
  overflow: hidden;
}
.match3-target-fill {
  display: block;
  height: 100%;
  border-radius: var(--ss-radius-pill);
  background: var(--accent-gold);
  transition: width var(--ss-duration-slow) var(--ss-easing-out);
}
.match3-target-num {
  font-size: var(--ss-font-size-sm);
  color: var(--text-primary);
  white-space: nowrap;
}
.match3-moves-low {
  color: var(--accent-gold);
  border-color: color-mix(in srgb, var(--accent-gold) 60%, transparent);
}
.match3-board {
  position: relative;
  width: min(100cqw, 100cqh, 440px);
  margin: 0 auto;
  aspect-ratio: 1;
  border-radius: var(--ss-radius-lg);
  background: var(--surface-sunken-strong);
  border: 1px solid var(--border-faint);
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  overflow: hidden;
}
.match3-board.is-shuffling .match3-cell {
  animation: match3Shuffle 600ms var(--ss-easing-standard);
}
@keyframes match3Shuffle {
  0% { opacity: 1; }
  45% { opacity: 0.25; }
  100% { opacity: 1; }
}
.match3-cloud {
  position: absolute;
  top: 0;
  left: 0;
  border-radius: 42%;
  background: color-mix(in srgb, var(--text-secondary) 42%, transparent);
  box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--text-primary) 22%, transparent);
  pointer-events: none;
  z-index: 4;
}
.match3-cloud.is-thick {
  background: color-mix(in srgb, var(--text-secondary) 68%, transparent);
}
.match3-cell {
  position: absolute;
  top: 0;
  left: 0;
  display: grid;
  place-items: center;
  padding: 3px;
  border: 0;
  background: transparent;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: transform 300ms cubic-bezier(0.25, 0.9, 0.35, 1.15);
  will-change: transform;
}
.match3-cell.is-dragging {
  transition: none;
}
.match3-gem {
  position: relative;
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  border-radius: 30%;
  box-shadow: inset 0 -3px 0 color-mix(in srgb, var(--text-primary) 16%, transparent), var(--ss-shadow-flat);
  transition: transform 140ms var(--ss-easing-out), opacity 140ms linear;
}
.match3-gem svg {
  width: 68%;
  height: 68%;
  color: var(--text-on-brand);
}
.match3-kind-0 .match3-gem { background: var(--accent-gold); }
.match3-kind-1 .match3-gem { background: var(--accent-purple); }
.match3-kind-2 .match3-gem { background: var(--accent-cyan); }
.match3-kind-3 .match3-gem { background: var(--accent-emerald); }
.match3-kind-4 .match3-gem { background: var(--accent-orange); }
.match3-kind-5 .match3-gem { background: var(--accent-pink); }
.match3-kind-6 .match3-gem {
  background: conic-gradient(var(--accent-pink), var(--accent-gold), var(--accent-emerald), var(--accent-cyan), var(--accent-purple), var(--accent-pink));
}
.match3-cell.is-selected .match3-gem,
.match3-cell.is-dragging .match3-gem {
  transform: scale(1.1);
  box-shadow: 0 0 0 3px var(--accent-gold), var(--ss-shadow-flat);
}
.match3-cell.is-hint .match3-gem {
  animation: match3HintPulse 700ms var(--ss-easing-standard) infinite alternate;
}
@keyframes match3HintPulse {
  from { transform: scale(1); }
  to { transform: scale(1.12); }
}
.match3-cell.is-clearing .match3-gem,
.match3-cell.is-bursting .match3-gem {
  animation: match3ClearPop 330ms var(--ss-easing-out) forwards;
}
@keyframes match3ClearPop {
  0% { transform: scale(1); filter: brightness(1); opacity: 1; }
  35% { transform: scale(1.22); filter: brightness(1.9); opacity: 1; }
  100% { transform: scale(0.1); filter: brightness(1.6); opacity: 0; }
}
.match3-stripe {
  position: absolute;
  background: var(--text-on-brand);
  border-radius: var(--ss-radius-pill);
  opacity: 0.92;
  pointer-events: none;
}
.match3-stripe.is-row {
  left: 8%;
  right: 8%;
  top: calc(50% - 2px);
  height: 4px;
}
.match3-stripe.is-col {
  top: 8%;
  bottom: 8%;
  left: calc(50% - 2px);
  width: 4px;
}
.match3-bomb-ring {
  position: absolute;
  inset: 12%;
  border: 3px solid var(--text-on-brand);
  border-radius: 50%;
  opacity: 0.92;
  pointer-events: none;
}
.match3-particles {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  z-index: 5;
}
.match3-particle {
  position: absolute;
  color: var(--accent-gold);
  font-size: var(--ss-font-size-base);
  pointer-events: none;
}
.match3-floaters {
  position: absolute;
  top: 10%;
  left: 0;
  right: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--ss-space-1);
  pointer-events: none;
  z-index: 6;
}
.match3-floater {
  color: var(--accent-gold);
  font-size: var(--ss-font-size-2xl);
  font-weight: var(--ss-weight-extrabold);
  text-shadow: 0 1px 8px var(--surface-backdrop);
  animation: match3Floater 1.1s var(--ss-easing-out) forwards;
}
@keyframes match3Floater {
  0% { opacity: 0; transform: translateY(8px) scale(0.9); }
  20% { opacity: 1; transform: translateY(0) scale(1); }
  75% { opacity: 1; }
  100% { opacity: 0; transform: translateY(-12px); }
}
@media (prefers-reduced-motion: reduce) {
  .match3-cell {
    transition-duration: 150ms;
  }
  .match3-cell.is-hint .match3-gem,
  .match3-cell.is-clearing .match3-gem,
  .match3-board.is-shuffling .match3-cell,
  .match3-floater {
    animation-duration: 150ms;
    animation-iteration-count: 1;
  }
  .match3-target-fill {
    transition-duration: 150ms;
  }
}
</style>
