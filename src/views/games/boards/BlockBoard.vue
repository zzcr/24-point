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
  validateBlockProgress,
  type BlockProgress,
} from '@/core/games/arcadeProgress';
import {
  canPlaceBlock,
  createBlockGame,
  getBlockShape,
  placeBlock,
  type BlockDifficulty,
  type BlockState,
} from '@/core/games/block';

const OVER_OVERLAY_MS = 520;
const CLEAR_FLASH_MS = 460;
const DRAG_THRESHOLD_PX = 8;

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
  id: BlockDifficulty;
  label: string;
  sizeLabel: string;
  hint: string;
  icon: ControlIconId;
}[] = [
  { id: 'easy', label: '简单', sizeLabel: '6×6', hint: '小棋盘多小块', icon: 'sparkle' },
  { id: 'medium', label: '中等', sizeLabel: '7×7', hint: '方块开始变大', icon: 'target' },
  { id: 'hard', label: '困难', sizeLabel: '8×8', hint: '大块也要找落点', icon: 'flame' },
];

// 单局进度持久化：进局先读档，恢复棋盘/待放块/分数/撤销栈/计时。
const confirm = useArcadeConfirm();
const progress = useArcadeProgress<BlockProgress>('block', validateBlockProgress);
const restoredProgress = progress.restored;
const restoredData = restoredProgress?.data;

const started = ref(restoredData !== undefined);
const difficulty = ref<BlockDifficulty>(restoredData?.state.difficulty ?? 'easy');
const state = ref<BlockState>(restoredData?.state ?? createBlockGame(Date.now(), 'easy'));
const history = ref<BlockState[]>(restoredData?.history ?? []);
const overlay = ref(false);
const resultEmitted = ref(restoredData?.resultEmitted ?? false);
const selectedTray = ref<number | null>(null);
const previewAnchor = ref<{ row: number; col: number } | null>(null);
const clearFlash = ref<number[]>([]);
const gainedFloat = ref<{ value: number; streak: number; key: number } | null>(null);
const boardRef = ref<HTMLElement | null>(null);

let overTimer = 0;
let clearTimer = 0;
let gainedTimer = 0;

// 拖拽状态：跟手幽灵 + 落点预览；松手放不下就回弹（取消）。
const drag = ref<{
  trayIndex: number;
  x: number;
  y: number;
  active: boolean;
} | null>(null);
let dragStart = { x: 0, y: 0, pointerId: -1 };
let trayWasSelected = false;

const difficultyLabel = computed(
  () => DIFFICULTY_OPTIONS.find((option) => option.id === difficulty.value)?.label ?? '简单',
);
const boardStyle = computed(() => ({ '--block-size': String(state.value.size) }));

const selectedPiece = computed(() =>
  selectedTray.value === null ? null : (state.value.tray[selectedTray.value] ?? null),
);
const selectedShape = computed(() =>
  selectedPiece.value ? getBlockShape(selectedPiece.value.shapeId) : null,
);
const previewCells = computed(() => {
  const cells = new Set<number>();
  if (!selectedShape.value || !previewAnchor.value) return cells;
  for (const [dr, dc] of selectedShape.value.cells) {
    const r = previewAnchor.value.row + dr;
    const c = previewAnchor.value.col + dc;
    if (r >= 0 && r < state.value.size && c >= 0 && c < state.value.size) {
      cells.add(r * state.value.size + c);
    }
  }
  return cells;
});
const previewValid = computed(() => {
  if (!selectedShape.value || !previewAnchor.value) return false;
  return canPlaceBlock(
    state.value.board,
    state.value.size,
    selectedShape.value,
    previewAnchor.value.row,
    previewAnchor.value.col,
  );
});
/** 预览落下后会被消除的行/列，提前高亮给孩子看。 */
const previewClearLines = computed(() => {
  const rows = new Set<number>();
  const cols = new Set<number>();
  if (!previewValid.value) return { rows, cols };
  const size = state.value.size;
  const board = [...state.value.board];
  for (const index of previewCells.value) board[index] = 1;
  for (let r = 0; r < size; r += 1) {
    if (board.slice(r * size, r * size + size).every((cell) => cell !== 0)) rows.add(r);
  }
  for (let c = 0; c < size; c += 1) {
    let full = true;
    for (let r = 0; r < size; r += 1) {
      if (board[r * size + c] === 0) {
        full = false;
        break;
      }
    }
    if (full) cols.add(c);
  }
  return { rows, cols };
});

function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(pattern);
  }
}

function emitStatus(playing: boolean): void {
  emit('status', {
    score: state.value.score,
    moves: state.value.moves,
    playing,
    difficulty: difficulty.value,
    label: started.value
      ? `${difficultyLabel.value} · ${state.value.size}×${state.value.size}`
      : '满行满列消除',
  });
}

function progressSnapshot(): { data: BlockProgress; moves: number } | null {
  if (!started.value || state.value.over) return null;
  return {
    data: {
      state: state.value,
      history: history.value.slice(-ARCADE_PROGRESS_MAX_HISTORY),
      resultEmitted: resultEmitted.value,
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

function clearSelection(): void {
  selectedTray.value = null;
  previewAnchor.value = null;
  drag.value = null;
}

function startGame(nextDifficulty: BlockDifficulty, notify: boolean): void {
  if (overTimer) window.clearTimeout(overTimer);
  difficulty.value = nextDifficulty;
  state.value = createBlockGame(Date.now() ^ (Math.random() * 0x100000000), nextDifficulty);
  history.value = [];
  overlay.value = false;
  resultEmitted.value = false;
  clearFlash.value = [];
  gainedFloat.value = null;
  clearSelection();
  started.value = true;
  if (notify) emit('new-game');
  emitStatus(true);
  persistProgress();
}

function changeDifficulty(): void {
  progress.clear();
  if (overTimer) window.clearTimeout(overTimer);
  started.value = false;
  overlay.value = false;
  resultEmitted.value = false;
  history.value = [];
  clearSelection();
  emitStatus(false);
}

function restart(): void {
  if (!started.value) return;
  startGame(difficulty.value, true);
}

function applyPlace(trayIndex: number, row: number, col: number): boolean {
  const result = placeBlock(state.value, trayIndex, row, col);
  if (!result) {
    soundEngine.playWrong();
    vibrate([8, 30, 8]);
    return false;
  }
  history.value = [...history.value, state.value].slice(-ARCADE_PROGRESS_MAX_HISTORY);
  state.value = result.state;
  clearSelection();

  const lines = result.clearedRows.length + result.clearedCols.length;
  if (lines > 0) {
    soundEngine.playMerge('+');
    vibrate(state.value.streak >= 2 ? [12, 40, 12] : 12);
    const size = state.value.size;
    const flash = new Set<number>();
    for (const r of result.clearedRows) for (let c = 0; c < size; c += 1) flash.add(r * size + c);
    for (const c of result.clearedCols) for (let r = 0; r < size; r += 1) flash.add(r * size + c);
    clearFlash.value = [...flash];
    if (clearTimer) window.clearTimeout(clearTimer);
    clearTimer = window.setTimeout(() => {
      clearFlash.value = [];
      clearTimer = 0;
    }, CLEAR_FLASH_MS);
    gainedFloat.value = { value: result.gained, streak: state.value.streak, key: Date.now() };
    if (gainedTimer) window.clearTimeout(gainedTimer);
    gainedTimer = window.setTimeout(() => {
      gainedFloat.value = null;
      gainedTimer = 0;
    }, 1100);
  } else {
    soundEngine.playSelect();
    vibrate(6);
  }

  emitStatus(!state.value.over);
  persistProgress();

  if (state.value.over) {
    if (!resultEmitted.value) {
      resultEmitted.value = true;
      emit('result', {
        won: false,
        score: state.value.score,
        moves: state.value.moves,
        difficulty: difficulty.value,
      });
    }
    overTimer = window.setTimeout(() => {
      overlay.value = true;
      overTimer = 0;
    }, OVER_OVERLAY_MS);
  }
  return true;
}

function undo(): void {
  const previous = history.value[history.value.length - 1];
  if (!previous) return;
  if (overTimer) window.clearTimeout(overTimer);
  history.value = history.value.slice(0, -1);
  state.value = previous;
  overlay.value = false;
  clearSelection();
  clearFlash.value = [];
  soundEngine.playUndo();
  vibrate(6);
  emitStatus(true);
  persistProgress();
}

/* 点选模式：点待放块选中，再点棋盘格预览，再点同一格放下。 */
function onTrayClick(event: MouseEvent, index: number): void {
  if (!started.value || overlay.value || state.value.over) return;
  if (drag.value?.active) return;
  if (!state.value.tray[index]) return;
  // pointerdown 已先选中，click 只在按下前就已选中（或键盘触发）时才取消选中。
  const wasSelected = event.detail === 0 ? selectedTray.value === index : trayWasSelected;
  trayWasSelected = false;
  if (wasSelected && selectedTray.value === index) {
    clearSelection();
    return;
  }
  selectedTray.value = index;
  previewAnchor.value = null;
  soundEngine.playSelect();
  vibrate(6);
}

function clampAnchor(row: number, col: number): { row: number; col: number } {
  const shapeDef = selectedShape.value;
  const size = state.value.size;
  if (!shapeDef) return { row, col };
  return {
    row: Math.min(Math.max(row, 0), size - shapeDef.rows),
    col: Math.min(Math.max(col, 0), size - shapeDef.cols),
  };
}

function onCellClick(row: number, col: number): void {
  if (!started.value || overlay.value || state.value.over) return;
  if (selectedTray.value === null || !selectedShape.value) return;
  const anchor = clampAnchor(row, col);
  if (
    previewAnchor.value &&
    previewAnchor.value.row === anchor.row &&
    previewAnchor.value.col === anchor.col &&
    previewValid.value
  ) {
    applyPlace(selectedTray.value, anchor.row, anchor.col);
    return;
  }
  previewAnchor.value = anchor;
  if (previewValid.value) {
    soundEngine.playSelect();
  } else {
    vibrate([8, 30, 8]);
  }
}

/* 拖拽模式：按住待放块拖到棋盘，落点预览跟手，松手放下/回弹。 */
function anchorFromPointer(clientX: number, clientY: number): { row: number; col: number } | null {
  const boardEl = boardRef.value;
  const shapeDef = selectedShape.value;
  if (!boardEl || !shapeDef) return null;
  const rect = boardEl.getBoundingClientRect();
  const cell = rect.width / state.value.size;
  const col = Math.floor((clientX - rect.left) / cell) - Math.floor(shapeDef.cols / 2);
  const row = Math.floor((clientY - rect.top) / cell) - Math.floor(shapeDef.rows / 2);
  return clampAnchor(row, col);
}

function onTrayPointerDown(event: PointerEvent, index: number): void {
  if (!started.value || overlay.value || state.value.over) return;
  if (!state.value.tray[index]) return;
  dragStart = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
  trayWasSelected = selectedTray.value === index;
  selectedTray.value = index;
  drag.value = { trayIndex: index, x: event.clientX, y: event.clientY, active: false };
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
}

function onTrayPointerMove(event: PointerEvent): void {
  if (!drag.value || event.pointerId !== dragStart.pointerId) return;
  const dx = event.clientX - dragStart.x;
  const dy = event.clientY - dragStart.y;
  if (!drag.value.active && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
  drag.value = { ...drag.value, x: event.clientX, y: event.clientY, active: true };
  previewAnchor.value = anchorFromPointer(event.clientX, event.clientY);
}

function onTrayPointerUp(event: PointerEvent): void {
  if (!drag.value || event.pointerId !== dragStart.pointerId) return;
  const wasActive = drag.value.active;
  const trayIndex = drag.value.trayIndex;
  drag.value = null;
  if (!wasActive) return; // 当作点选，交给 click 处理选中/取消。
  if (previewAnchor.value && previewValid.value) {
    applyPlace(trayIndex, previewAnchor.value.row, previewAnchor.value.col);
  } else {
    // 放不下回弹：取消预览，保留选中让孩子换个位置再试。
    previewAnchor.value = null;
    soundEngine.playWrong();
    vibrate([8, 30, 8]);
  }
}

function onTrayPointerCancel(): void {
  drag.value = null;
  previewAnchor.value = null;
}

function cellClass(index: number): Record<string, boolean> {
  const size = state.value.size;
  const row = Math.floor(index / size);
  const col = index % size;
  const value = state.value.board[index] ?? 0;
  const inPreview = previewCells.value.has(index);
  return {
    'is-filled': value !== 0,
    [`block-color-${value}`]: value !== 0,
    'is-preview': inPreview,
    'is-preview-valid': inPreview && previewValid.value,
    'is-preview-invalid': inPreview && !previewValid.value,
    'is-will-clear':
      previewValid.value &&
      (previewClearLines.value.rows.has(row) || previewClearLines.value.cols.has(col)),
    'is-clear-flash': clearFlash.value.includes(index),
  };
}

function trayPieceStyle(index: number): Record<string, string> {
  const piece = state.value.tray[index];
  const shapeDef = piece ? getBlockShape(piece.shapeId) : null;
  return {
    '--tray-rows': String(shapeDef?.rows ?? 1),
    '--tray-cols': String(shapeDef?.cols ?? 1),
  };
}

function trayCells(index: number): { filled: boolean; color: number }[] {
  const piece = state.value.tray[index];
  const shapeDef = piece ? getBlockShape(piece.shapeId) : null;
  if (!piece || !shapeDef) return [];
  const filled = new Set(shapeDef.cells.map(([r, c]) => r * shapeDef.cols + c));
  return Array.from({ length: shapeDef.rows * shapeDef.cols }, (_, i) => ({
    filled: filled.has(i),
    color: piece.color,
  }));
}

const dragGhostStyle = computed(() => {
  if (!drag.value?.active || !selectedShape.value) return {};
  return {
    left: `${drag.value.x}px`,
    top: `${drag.value.y}px`,
    '--tray-rows': String(selectedShape.value.rows),
    '--tray-cols': String(selectedShape.value.cols),
  };
});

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
      label: `${difficultyLabel.value} · ${state.value.size}×${state.value.size}`,
      elapsedSeconds: restoredProgress.elapsedSeconds,
      restored: true,
      difficulty: difficulty.value,
    });
  }
});

onBeforeUnmount(() => {
  if (overTimer) window.clearTimeout(overTimer);
  if (clearTimer) window.clearTimeout(clearTimer);
  if (gainedTimer) window.clearTimeout(gainedTimer);
});
</script>

<template>
  <div class="focus-arena-main game-arena">
    <div class="game-board-card" :class="{ 'is-setup': !started }">
      <div v-if="!started" class="sudoku-start">
        <div class="sudoku-start-brand">
          <div class="sudoku-start-copy">
            <p class="sudoku-start-kicker">益智游戏馆</p>
            <h2>星芽方块</h2>
            <p>把方块拖进棋盘，填满一整行或一整列就会消除。</p>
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
            <h2>星芽方块</h2>
            <p>{{ difficultyLabel }} · {{ state.size }}×{{ state.size }}</p>
          </div>
          <div class="sudoku-head-chips">
            <span class="game-best-chip">
              <ControlIconSvg name="star" :size="12" />
              {{ state.score }} 分
            </span>
            <span v-if="state.streak >= 2" class="game-best-chip is-streak">
              <ControlIconSvg name="flame" :size="12" />
              连消 ×{{ state.streak }}
            </span>
            <span class="game-best-chip">
              <ControlIconSvg name="footprints" :size="12" />
              {{ state.moves }} 步
            </span>
          </div>
        </div>

        <div class="game-board-stage block-stage">
          <div
            ref="boardRef"
            class="block-board"
            role="grid"
            aria-label="星芽方块棋盘"
            :style="boardStyle"
          >
            <button
              v-for="(cell, index) in state.board"
              :key="index"
              class="block-cell"
              :class="cellClass(index)"
              role="gridcell"
              :aria-label="`第 ${Math.floor(index / state.size) + 1} 行第 ${(index % state.size) + 1} 列${cell ? '已填' : '空'}`"
              @click="onCellClick(Math.floor(index / state.size), index % state.size)"
            ></button>
            <span
              v-if="gainedFloat"
              :key="gainedFloat.key"
              class="block-gained"
              aria-hidden="true"
            >
              +{{ gainedFloat.value }}<em v-if="gainedFloat.streak >= 2">连消 ×{{ gainedFloat.streak }}</em>
            </span>
          </div>
        </div>

        <div class="block-tray" role="group" aria-label="待放方块">
          <button
            v-for="(piece, index) in state.tray"
            :key="index"
            class="block-tray-piece"
            :class="{
              'is-selected': selectedTray === index,
              'is-used': !piece,
              'is-dragging': drag?.active && drag.trayIndex === index,
            }"
            :disabled="!piece || overlay"
            :aria-label="piece ? `待放方块 ${index + 1}，拖动或点选后点棋盘放下` : '这一块已经放好了'"
            @click="onTrayClick($event, index)"
            @pointerdown="onTrayPointerDown($event, index)"
            @pointermove="onTrayPointerMove"
            @pointerup="onTrayPointerUp"
            @pointercancel="onTrayPointerCancel"
          >
            <span v-if="piece" class="block-tray-shape" :style="trayPieceStyle(index)" aria-hidden="true">
              <i
                v-for="(trayCell, cellIndex) in trayCells(index)"
                :key="cellIndex"
                :class="trayCell.filled ? `is-filled block-color-${trayCell.color}` : ''"
              ></i>
            </span>
            <span v-else class="block-tray-done" aria-hidden="true">已放好</span>
          </button>
        </div>
        <p class="game-hint-line">拖方块进棋盘，或点选方块再点格子；满行满列就消除</p>
      </template>

      <div v-if="overlay" class="game-overlay">
        <div class="game-overlay-card">
          <span class="game-overlay-icon">
            <ControlIconSvg name="trophy" :size="26" />
          </span>
          <h3 class="game-overlay-title">棋盘满啦！</h3>
          <p class="game-overlay-text">
            {{ difficultyLabel }} · 得了 {{ state.score }} 分，走了 {{ state.moves }} 步，成绩已记入游戏馆。
          </p>
          <div class="game-overlay-actions">
            <button class="btn-cosmic btn-gold" @click="startGame(difficulty, true)">再来一局</button>
            <button v-if="history.length > 0" class="btn-soft" @click="undo">撤销一步</button>
            <button class="btn-soft" @click="changeDifficulty">换难度</button>
            <button class="btn-soft" @click="emit('leave')">返回大厅</button>
          </div>
        </div>
      </div>
    </div>
  </div>

  <div
    v-if="drag?.active && selectedPiece"
    class="block-drag-ghost"
    :style="dragGhostStyle"
    aria-hidden="true"
  >
    <span class="block-tray-shape" :style="trayPieceStyle(drag.trayIndex)">
      <i
        v-for="(trayCell, cellIndex) in trayCells(drag.trayIndex)"
        :key="cellIndex"
        :class="trayCell.filled ? `is-filled block-color-${trayCell.color}` : ''"
      ></i>
    </span>
  </div>

  <footer v-if="started && !overlay" class="focus-bottom-dock game-dock">
    <div class="game-dock-inner">
      <div class="game-dock-side">
        <p class="game-dock-tip">{{ difficultyLabel }} · 满行满列消除，连消有奖励</p>
        <div class="game-dock-actions">
          <button class="btn-soft" :disabled="history.length === 0" @click="undo">
            <ControlIconSvg name="arrow-left" :size="14" />
            撤销
          </button>
          <button class="btn-soft" @click="askRestart">
            <ControlIconSvg name="refresh" :size="14" />
            重开
          </button>
          <button class="btn-soft" @click="askChangeDifficulty">
            <ControlIconSvg name="refresh" :size="14" />
            难度
          </button>
        </div>
      </div>
    </div>
  </footer>
  <ArcadeConfirmDialog :request="confirm.pending.value" @confirm="confirm.confirm" @cancel="confirm.cancel" />
</template>
