<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import ControlIconSvg, { type ControlIconId } from '@/components/common/ControlIconSvg.vue';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { useArcadeProgress } from '@/composables/useArcadeProgress';
import { useArcadeConfirm } from '@/composables/useArcadeConfirm';
import type { ArcadeDifficulty } from '@/core/games/types';
import ArcadeConfirmDialog from '../ArcadeConfirmDialog.vue';
import {
  ARCADE_PROGRESS_MAX_HISTORY,
  validateKlotskiProgress,
  type KlotskiProgress,
} from '@/core/games/arcadeProgress';
import {
  createKlotskiGame,
  getKlotskiSlideRange,
  KLOTSKI_RUN_LENGTH,
  listKlotskiLayouts,
  moveKlotskiPiece,
  slideKlotskiPiece,
  type KlotskiDifficulty,
  type KlotskiDirection,
  type KlotskiPiece,
  type KlotskiSlideRange,
  type KlotskiState,
} from '@/core/games/klotski';

const FLICK_THRESHOLD = 14;
const BLOCKED_SWIPE_THRESHOLD = 18;
const AXIS_DEADZONE = 4;
const RUBBER_BAND_FACTOR = 0.16;
const RUBBER_BAND_MAX = 6;
const KLOTSKI_GAP_PX = 4;

interface PieceDragSession {
  id: string;
  pointerId: number;
  startX: number;
  startY: number;
  cellStepX: number;
  cellStepY: number;
  range: KlotskiSlideRange;
  axis: 'x' | 'y' | null;
  maxDistance: number;
}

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
  result: [result: { won: boolean; moves?: number; difficulty?: ArcadeDifficulty }];
  'new-game': [];
  leave: [];
}>();

const DIFFICULTY_OPTIONS: readonly {
  id: KlotskiDifficulty;
  label: string;
  hint: string;
  icon: ControlIconId;
  badge: string;
}[] = [
  { id: 'easy', label: '简单', hint: '比翼横空等名局，约 28–34 步', icon: 'sparkle', badge: '入门' },
  { id: 'medium', label: '中等', hint: '齐头并进等名局，约 40–70 步', icon: 'target', badge: '进阶' },
  { id: 'hard', label: '困难', hint: '横刀立马到峰回路转', icon: 'flame', badge: '挑战' },
];

type OverlayMode = 'none' | 'level' | 'run';

const KEY_DIRECTIONS: Record<string, KlotskiDirection> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'up',
  W: 'up',
  s: 'down',
  S: 'down',
  a: 'left',
  A: 'left',
  d: 'right',
  D: 'right',
};

// 单局进度持久化：进局先读档，恢复系列进度与当前棋盘/撤销栈/计时。
const confirm = useArcadeConfirm();
const progress = useArcadeProgress<KlotskiProgress>('klotski', validateKlotskiProgress);
const restoredProgress = progress.restored;
const restoredData = restoredProgress?.data;

const started = ref(restoredData !== undefined);
const difficulty = ref<KlotskiDifficulty>(restoredData?.difficulty ?? 'easy');
const levelIndex = ref(restoredData?.levelIndex ?? 0);
const solvedCount = ref(restoredData?.solvedCount ?? 0);
const skippedCount = ref(restoredData?.skippedCount ?? 0);
const state = ref<KlotskiState>(
  restoredData ? cloneState(restoredData.state) : createKlotskiGame('easy', 0),
);
const selectedId = ref('caocao');
const history = ref<KlotskiState[]>(restoredData ? restoredData.history.map(cloneState) : []);
const overlayMode = ref<OverlayMode>(restoredData?.overlayMode ?? 'none');
const resultEmitted = ref(restoredData?.resultEmitted ?? false);
const shakingId = ref<string | null>(null);
const dpadExpanded = ref(false);
const piecesEl = ref<HTMLElement | null>(null);
const activeDrag = ref<{ id: string; x: number; y: number } | null>(null);

const difficultyLabel = computed(
  () => DIFFICULTY_OPTIONS.find((option) => option.id === difficulty.value)?.label ?? '简单',
);
const progressLabel = computed(() => `第 ${levelIndex.value + 1}/${KLOTSKI_RUN_LENGTH} 局`);
const overlayOpen = computed(() => overlayMode.value !== 'none');
const layoutPreview = computed(() =>
  DIFFICULTY_OPTIONS.map((option) => ({
    ...option,
    layouts: listKlotskiLayouts(option.id),
  })),
);

let shakeTimer = 0;
let pieceDrag: PieceDragSession | null = null;

function emitStatus(playing: boolean): void {
  emit('status', {
    moves: state.value.moves,
    playing,
    difficulty: difficulty.value,
    label: started.value ? `${state.value.layoutName} · ${progressLabel.value}` : '曹操抵达出口',
  });
}

function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(pattern);
  }
}

function cloneState(value: KlotskiState): KlotskiState {
  return {
    ...value,
    pieces: value.pieces.map((piece) => ({ ...piece })),
  };
}

function clampWithResistance(value: number, min: number, max: number): number {
  if (value < min) {
    return min + Math.max(-RUBBER_BAND_MAX, (value - min) * RUBBER_BAND_FACTOR);
  }
  if (value > max) {
    return max + Math.min(RUBBER_BAND_MAX, (value - max) * RUBBER_BAND_FACTOR);
  }
  return value;
}

function selectPiece(id: string, playSound = true): void {
  if (!started.value || overlayOpen.value) return;
  const changed = selectedId.value !== id;
  selectedId.value = id;
  if (playSound && changed) soundEngine.playSelect();
}

function resetDragUi(): void {
  if (shakeTimer) window.clearTimeout(shakeTimer);
  shakeTimer = 0;
  shakingId.value = null;
  pieceDrag = null;
  activeDrag.value = null;
}

function progressSnapshot(): { data: KlotskiProgress; moves: number } | null {
  // 未开局或系列已结束不存档，刷新不复活旧局。
  if (!started.value || overlayMode.value === 'run') return null;
  return {
    data: {
      difficulty: difficulty.value,
      levelIndex: levelIndex.value,
      solvedCount: solvedCount.value,
      skippedCount: skippedCount.value,
      state: cloneState(state.value),
      history: history.value.map(cloneState),
      resultEmitted: resultEmitted.value,
      overlayMode: overlayMode.value === 'level' ? 'level' : 'none',
    },
    moves: state.value.moves,
  };
}

function persistProgress(): void {
  const snapshot = progressSnapshot();
  if (snapshot) progress.save(snapshot.data, snapshot.moves);
  else progress.clear();
}

progress.bindSnapshot(progressSnapshot);

function loadLevel(nextDifficulty: KlotskiDifficulty, nextLevel: number, notify: boolean): void {
  difficulty.value = nextDifficulty;
  levelIndex.value = nextLevel;
  resetDragUi();
  state.value = createKlotskiGame(nextDifficulty, nextLevel);
  selectedId.value = 'caocao';
  history.value = [];
  overlayMode.value = 'none';
  resultEmitted.value = false;
  started.value = true;
  if (notify) emit('new-game');
  emitStatus(true);
  // 新局/下一局一开局就落盘，系列进度刷新不丢（计时已随 new-game 归零）。
  persistProgress();
}

function startRun(nextDifficulty: KlotskiDifficulty, notify: boolean): void {
  solvedCount.value = 0;
  skippedCount.value = 0;
  loadLevel(nextDifficulty, 0, notify);
}

function advanceToNextLevel(): void {
  if (levelIndex.value >= KLOTSKI_RUN_LENGTH - 1) {
    overlayMode.value = 'run';
    progress.clear();
    emitStatus(false);
    return;
  }
  loadLevel(difficulty.value, levelIndex.value + 1, true);
}

function skipCurrent(): void {
  if (!started.value || overlayOpen.value) return;
  skippedCount.value += 1;
  soundEngine.playUndo();
  if (levelIndex.value >= KLOTSKI_RUN_LENGTH - 1) {
    overlayMode.value = 'run';
    progress.clear();
    emitStatus(false);
    return;
  }
  loadLevel(difficulty.value, levelIndex.value + 1, true);
}

function changeDifficulty(): void {
  // 换难度即弃当前系列，清存档。
  progress.clear();
  resetDragUi();
  started.value = false;
  overlayMode.value = 'none';
  history.value = [];
  levelIndex.value = 0;
  solvedCount.value = 0;
  skippedCount.value = 0;
  soundEngine.playUndo();
  emitStatus(false);
}

function restartCurrentLayout(notify = true): void {
  loadLevel(difficulty.value, levelIndex.value, notify);
}

function commitMove(pieceId: string, direction: KlotskiDirection, steps = 1): boolean {
  if (!started.value || overlayOpen.value) return false;
  const result =
    steps === 1
      ? moveKlotskiPiece(state.value, pieceId, direction)
      : slideKlotskiPiece(state.value, pieceId, direction, steps);
  if (!result.moved) {
    soundEngine.playWrong();
    vibrate(6);
    shakePiece(pieceId);
    return false;
  }

  history.value.push(cloneState(state.value));
  if (history.value.length > ARCADE_PROGRESS_MAX_HISTORY) history.value.shift();
  state.value = result.state;
  soundEngine.playSelect();
  vibrate(5);
  emitStatus(true);

  if (state.value.won) {
    vibrate([12, 40, 12]);
    emitStatus(false);
    if (!resultEmitted.value) {
      resultEmitted.value = true;
      solvedCount.value += 1;
      emit('result', { won: true, moves: state.value.moves, difficulty: difficulty.value });
    }
    overlayMode.value = levelIndex.value >= KLOTSKI_RUN_LENGTH - 1 ? 'run' : 'level';
  }
  // 每步落盘；系列结束（run）清槽位，通关弹层（level）保留可恢复。
  persistProgress();
  return true;
}

function moveSelected(direction: KlotskiDirection): void {
  if (!started.value || overlayOpen.value || !selectedId.value) return;
  commitMove(selectedId.value, direction, 1);
}

function undo(): void {
  if (!started.value || overlayOpen.value) return;
  const previous = history.value.pop();
  if (!previous) return;
  pieceDrag = null;
  activeDrag.value = null;
  state.value = previous;
  soundEngine.playUndo();
  persistProgress();
  emitStatus(true);
}

function handleKey(event: KeyboardEvent): void {
  if (!started.value || overlayOpen.value) return;
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.key === 's' || event.key === 'S') {
    event.preventDefault();
    skipCurrent();
    return;
  }
  const direction = KEY_DIRECTIONS[event.key];
  if (!direction) return;
  event.preventDefault();
  moveSelected(direction);
}

function shakePiece(id: string): void {
  if (shakeTimer) window.clearTimeout(shakeTimer);
  shakingId.value = id;
  shakeTimer = window.setTimeout(() => {
    shakingId.value = null;
    shakeTimer = 0;
  }, 300);
}

function pieceStyle(piece: KlotskiPiece): Record<string, string> {
  const isDragging = activeDrag.value?.id === piece.id;
  return {
    '--piece-row': String(piece.row),
    '--piece-col': String(piece.col),
    '--piece-rows': String(piece.rows),
    '--piece-cols': String(piece.cols),
    '--drag-x': `${isDragging ? activeDrag.value!.x : 0}px`,
    '--drag-y': `${isDragging ? activeDrag.value!.y : 0}px`,
  };
}

function measureCellStep(): { x: number; y: number } {
  const rect = piecesEl.value?.getBoundingClientRect();
  if (!rect || rect.width <= 0 || rect.height <= 0) {
    return { x: 64, y: 64 };
  }
  return {
    x: (rect.width + KLOTSKI_GAP_PX) / 4,
    y: (rect.height + KLOTSKI_GAP_PX) / 5,
  };
}

function onPiecePointerDown(event: PointerEvent, piece: KlotskiPiece): void {
  if (!started.value || overlayOpen.value) return;
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  if (pieceDrag !== null) return;

  selectedId.value = piece.id;
  const step = measureCellStep();
  const range = getKlotskiSlideRange(state.value, piece.id);
  const canX = range.left > 0 || range.right > 0;
  const canY = range.up > 0 || range.down > 0;

  pieceDrag = {
    id: piece.id,
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    cellStepX: step.x,
    cellStepY: step.y,
    range,
    axis: canX && !canY ? 'x' : canY && !canX ? 'y' : null,
    maxDistance: 0,
  };
  activeDrag.value = { id: piece.id, x: 0, y: 0 };
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
}

function onPiecePointerMove(event: PointerEvent, piece: KlotskiPiece): void {
  if (!pieceDrag || pieceDrag.id !== piece.id || pieceDrag.pointerId !== event.pointerId) return;

  const rawX = event.clientX - pieceDrag.startX;
  const rawY = event.clientY - pieceDrag.startY;
  const dist = Math.hypot(rawX, rawY);
  if (dist > pieceDrag.maxDistance) pieceDrag.maxDistance = dist;

  const { range, cellStepX, cellStepY } = pieceDrag;
  const canX = range.left > 0 || range.right > 0;
  const canY = range.up > 0 || range.down > 0;

  if (canX && canY) {
    if (dist < AXIS_DEADZONE) {
      pieceDrag.axis = null;
    } else if (!pieceDrag.axis) {
      pieceDrag.axis = Math.abs(rawX) >= Math.abs(rawY) ? 'x' : 'y';
    }
  }

  let offsetX = 0;
  let offsetY = 0;

  if (pieceDrag.axis === 'x') {
    offsetX = clampWithResistance(rawX, -range.left * cellStepX, range.right * cellStepX);
  } else if (pieceDrag.axis === 'y') {
    offsetY = clampWithResistance(rawY, -range.up * cellStepY, range.down * cellStepY);
  } else if (!canX && !canY) {
    if (Math.abs(rawX) >= Math.abs(rawY)) {
      offsetX = clampWithResistance(rawX, 0, 0);
    } else {
      offsetY = clampWithResistance(rawY, 0, 0);
    }
  }

  activeDrag.value = { id: piece.id, x: offsetX, y: offsetY };
}

function onPieceClick(event: MouseEvent, piece: KlotskiPiece): void {
  if (event.detail === 0) selectPiece(piece.id);
}

function finishPieceDrag(clientX: number, clientY: number): void {
  if (!pieceDrag) return;

  const session = pieceDrag;
  const rawX = clientX - session.startX;
  const rawY = clientY - session.startY;
  pieceDrag = null;
  activeDrag.value = null;

  const { range, cellStepX, cellStepY } = session;
  const axis = session.axis ?? (Math.abs(rawX) >= Math.abs(rawY) ? 'x' : 'y');
  const rawDelta = axis === 'x' ? rawX : rawY;
  const stepSize = axis === 'x' ? cellStepX : cellStepY;
  const direction: KlotskiDirection = axis === 'x' ? (rawDelta >= 0 ? 'right' : 'left') : rawDelta >= 0 ? 'down' : 'up';
  const maxSteps = range[direction];

  if (maxSteps > 0 && Math.abs(rawDelta) >= FLICK_THRESHOLD) {
    const rounded = Math.round(Math.abs(rawDelta) / stepSize);
    const steps = Math.max(1, Math.min(maxSteps, rounded));
    commitMove(session.id, direction, steps);
    return;
  }

  if (Math.max(Math.abs(rawX), Math.abs(rawY)) >= BLOCKED_SWIPE_THRESHOLD && maxSteps === 0) {
    soundEngine.playWrong();
    vibrate(6);
    shakePiece(session.id);
    return;
  }

  if (session.maxDistance < 8) {
    soundEngine.playSelect();
  }
}

function onPiecePointerUp(event: PointerEvent, piece: KlotskiPiece): void {
  if (!pieceDrag || pieceDrag.id !== piece.id || pieceDrag.pointerId !== event.pointerId) return;
  finishPieceDrag(event.clientX, event.clientY);
}

// 兜底：拖拽全靠棋子上的指针捕获，万一 pointerup 没落到棋子元素上
// （捕获丢失、元素重渲染），这次 window 级监听仍能把拖拽提交掉，
// 避免松手后步数不变。棋子自己的 pointerup 先触发并清掉拖拽会话，
// 冒泡到 window 时已是空操作，不会重复提交。
function handleWindowPointerUp(event: PointerEvent): void {
  if (!pieceDrag || pieceDrag.pointerId !== event.pointerId) return;
  finishPieceDrag(event.clientX, event.clientY);
}

function onPiecePointerCancel(event: PointerEvent): void {
  if (pieceDrag?.pointerId === event.pointerId) {
    pieceDrag = null;
    activeDrag.value = null;
  }
}


// 防误触：有进度时重开/换难度先确认，没进度直接执行。
function askRestart(): void {
  confirm.ask(
    { title: '重新开始这一局？', text: '现在的进度会清掉，从头开始这一局。', confirmLabel: '重新开始' },
    state.value.moves > 0 || solvedCount.value > 0 || skippedCount.value > 0,
    () => restartCurrentLayout(),
  );
}

function askChangeDifficulty(): void {
  confirm.ask(
    { title: '换个难度？', text: '现在的进度会清掉，回到难度选择。', confirmLabel: '换难度' },
    state.value.moves > 0 || solvedCount.value > 0 || skippedCount.value > 0,
    () => changeDifficulty(),
  );
}

// 顶栏/dock 重开语义统一为重开当前局；整轮重开只在结算页。
defineExpose({ restart: () => restartCurrentLayout(false) });

onMounted(() => {
  window.addEventListener('keydown', handleKey);
  window.addEventListener('pointerup', handleWindowPointerUp);
  if (restoredProgress) {
    emit('status', {
      moves: state.value.moves,
      playing: overlayMode.value === 'none',
      label: `${state.value.layoutName} · ${progressLabel.value}`,
      elapsedSeconds: restoredProgress.elapsedSeconds,
      restored: true,
      difficulty: difficulty.value,
    });
  } else {
    emitStatus(false);
  }
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKey);
  window.removeEventListener('pointerup', handleWindowPointerUp);
  if (shakeTimer) window.clearTimeout(shakeTimer);
});
</script>

<template>
  <div class="focus-arena-main game-arena">
    <div class="game-board-card" :class="{ 'is-setup': !started }">
      <div v-if="!started" class="sudoku-start">
        <div class="sudoku-start-brand">
          <div class="sudoku-start-copy">
            <p class="sudoku-start-kicker">益智游戏馆</p>
            <h2>华容道</h2>
            <p>先选难度，再闯 3 局经典名局；卡住了可以跳过。</p>
          </div>
        </div>

        <div class="sudoku-difficulty-grid" role="group" aria-label="选择难度">
          <button
            v-for="option in layoutPreview"
            :key="option.id"
            class="sudoku-difficulty-card"
            :class="`difficulty-${option.id}`"
            @click="startRun(option.id, true)"
          >
            <span class="sudoku-difficulty-icon" aria-hidden="true">
              <ControlIconSvg :name="option.icon" :size="18" />
            </span>
            <span class="sudoku-difficulty-body">
              <strong>{{ option.label }}</strong>
              <em>{{ option.hint }}</em>
            </span>
            <span class="sudoku-difficulty-clues">
              <b>{{ option.layouts.length }} 局</b>
              <i>{{ option.badge }}</i>
            </span>
            <ControlIconSvg class="sudoku-difficulty-arrow" name="chevron-right" :size="16" />
          </button>
        </div>
      </div>

      <template v-else>
        <div class="game-board-head">
          <div>
            <h2>{{ state.layoutName }}</h2>
            <p>{{ difficultyLabel }} · {{ progressLabel }} · 参考最少 {{ state.minSteps }} 步</p>
          </div>
          <div class="sudoku-head-chips">
            <span class="game-best-chip">
              <ControlIconSvg name="target" :size="12" />
              {{ progressLabel }}
            </span>
            <span class="game-best-chip">
              <ControlIconSvg name="footprints" :size="12" />
              已走 {{ state.moves }} 步
            </span>
          </div>
        </div>

        <div class="klotski-board-wrap">
          <div class="klotski-board" role="group" aria-label="华容道棋盘">
            <div class="klotski-cells" aria-hidden="true">
              <div v-for="index in 20" :key="index" class="klotski-cell"></div>
            </div>
            <div ref="piecesEl" class="klotski-pieces">
              <button
                v-for="piece in state.pieces"
                :key="piece.id"
                class="klotski-piece"
                :class="[
                  `kind-${piece.kind}`,
                  {
                    'is-selected': selectedId === piece.id,
                    'is-dragging': activeDrag?.id === piece.id,
                    'is-shaking': shakingId === piece.id,
                  },
                ]"
                :style="pieceStyle(piece)"
                :aria-label="`${piece.label}，${piece.rows} 乘 ${piece.cols} 棋子`"
                @pointerdown="onPiecePointerDown($event, piece)"
                @pointermove="onPiecePointerMove($event, piece)"
                @pointerup="onPiecePointerUp($event, piece)"
                @pointercancel="onPiecePointerCancel"
                @click="onPieceClick($event, piece)"
              >
                {{ piece.label }}
              </button>
            </div>
          </div>
          <div class="klotski-exit" aria-hidden="true">出口</div>
        </div>

        <p class="game-hint-line">拖动棋子滑动，把曹操送到底部中间出口；也可跳过本局</p>
      </template>

      <div v-if="overlayMode === 'level'" class="game-overlay">
        <div class="game-overlay-card">
          <span class="game-overlay-icon">
            <ControlIconSvg name="sparkle" :size="26" />
          </span>
          <h3 class="game-overlay-title">{{ state.layoutName }} 突围！</h3>
          <p class="game-overlay-text">
            用了 {{ state.moves }} 步（参考最少 {{ state.minSteps }} 步）。下一局会更难一点。
          </p>
          <div class="game-overlay-actions">
            <button class="btn-cosmic btn-gold" @click="advanceToNextLevel">下一局</button>
            <button class="btn-soft" @click="changeDifficulty">换难度</button>
          </div>
        </div>
      </div>

      <div v-else-if="overlayMode === 'run'" class="game-overlay">
        <div class="game-overlay-card">
          <span class="game-overlay-icon">
            <ControlIconSvg name="trophy" :size="26" />
          </span>
          <h3 class="game-overlay-title">本轮名局完成！</h3>
          <p class="game-overlay-text">
            {{ difficultyLabel }} · 通关 {{ solvedCount }} 局 · 跳过 {{ skippedCount }} 局
          </p>
          <div class="game-overlay-actions">
            <button class="btn-cosmic btn-gold" @click="startRun(difficulty, true)">再来一轮</button>
            <button class="btn-soft" @click="emit('leave')">返回大厅</button>
          </div>
        </div>
      </div>
    </div>
  </div>

  <footer v-if="started && !overlayOpen" class="focus-bottom-dock game-dock" :class="{ 'is-dpad-open': dpadExpanded }">
    <div class="game-dock-inner">
      <div class="game-dpad" role="group" aria-label="方向控制">
        <button class="game-dpad-btn dpad-up" aria-label="向上移动" @click="moveSelected('up')">
          <ControlIconSvg name="chevron-up" :size="18" />
        </button>
        <button class="game-dpad-btn dpad-left" aria-label="向左移动" @click="moveSelected('left')">
          <ControlIconSvg name="chevron-left" :size="18" />
        </button>
        <button class="game-dpad-btn dpad-down" aria-label="向下移动" @click="moveSelected('down')">
          <ControlIconSvg name="chevron-down" :size="18" />
        </button>
        <button class="game-dpad-btn dpad-right" aria-label="向右移动" @click="moveSelected('right')">
          <ControlIconSvg name="chevron-right" :size="18" />
        </button>
      </div>
      <div class="game-dock-side">
        <p class="game-dock-tip">{{ state.layoutName }} · 把曹操送到底部中间出口</p>
        <div class="game-dock-actions">
          <button class="btn-soft" :disabled="history.length === 0" @click="undo">
            <ControlIconSvg name="arrow-left" :size="14" />
            撤销
          </button>
          <button class="btn-soft" @click="askRestart">
            <ControlIconSvg name="refresh" :size="14" />
            重开
          </button>
          <button class="btn-soft" @click="skipCurrent">
            <ControlIconSvg name="chevron-right" :size="14" />
            跳过
          </button>
          <button class="btn-soft" @click="askChangeDifficulty">
            <ControlIconSvg name="refresh" :size="14" />
            难度
          </button>
          <button
            class="btn-soft game-dpad-toggle"
            :class="{ 'is-active': dpadExpanded }"
            :aria-expanded="dpadExpanded"
            aria-label="展开或收起方向按键"
            @click="dpadExpanded = !dpadExpanded"
          >
            <ControlIconSvg :name="dpadExpanded ? 'chevron-down' : 'keyboard'" :size="14" />
            {{ dpadExpanded ? '收起按键' : '方向键' }}
          </button>
        </div>
      </div>
    </div>
  </footer>
  <ArcadeConfirmDialog :request="confirm.pending.value" @confirm="confirm.confirm" @cancel="confirm.cancel" />
</template>
