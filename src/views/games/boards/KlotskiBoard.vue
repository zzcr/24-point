<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import {
  createKlotskiGame,
  getKlotskiSlideRange,
  moveKlotskiPiece,
  slideKlotskiPiece,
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
  status: [payload: { score?: number; moves?: number; playing?: boolean }];
  result: [result: { won: boolean; moves?: number }];
  'new-game': [];
  leave: [];
}>();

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

const state = ref<KlotskiState>(createKlotskiGame());
const selectedId = ref('caocao');
const history = ref<KlotskiState[]>([]);
const overlay = ref(false);
const resultEmitted = ref(false);
const shakingId = ref<string | null>(null);
const dpadExpanded = ref(false);
const piecesEl = ref<HTMLElement | null>(null);
const activeDrag = ref<{ id: string; x: number; y: number } | null>(null);

let shakeTimer = 0;
let pieceDrag: PieceDragSession | null = null;

function emitStatus(playing: boolean): void {
  emit('status', { moves: state.value.moves, playing });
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
  if (overlay.value) return;
  const changed = selectedId.value !== id;
  selectedId.value = id;
  if (playSound && changed) soundEngine.playSelect();
}

function commitMove(pieceId: string, direction: KlotskiDirection, steps = 1): boolean {
  if (overlay.value) return false;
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
  state.value = result.state;
  soundEngine.playSelect();
  vibrate(5);
  emitStatus(true);

  if (state.value.won) {
    overlay.value = true;
    vibrate([12, 40, 12]);
    emitStatus(false);
    if (!resultEmitted.value) {
      resultEmitted.value = true;
      emit('result', { won: true, moves: state.value.moves });
    }
  }
  return true;
}

function moveSelected(direction: KlotskiDirection): void {
  if (overlay.value || !selectedId.value) return;
  commitMove(selectedId.value, direction, 1);
}

function undo(): void {
  const previous = history.value.pop();
  if (!previous) return;
  pieceDrag = null;
  activeDrag.value = null;
  state.value = previous;
  overlay.value = false;
  soundEngine.playUndo();
  emitStatus(true);
}

function newGame(notify = true): void {
  if (shakeTimer) window.clearTimeout(shakeTimer);
  shakeTimer = 0;
  shakingId.value = null;
  pieceDrag = null;
  activeDrag.value = null;
  state.value = createKlotskiGame();
  selectedId.value = 'caocao';
  history.value = [];
  overlay.value = false;
  resultEmitted.value = false;
  if (notify) emit('new-game');
  emitStatus(true);
}

function handleKey(event: KeyboardEvent): void {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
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
  if (overlay.value) return;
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

function onPiecePointerUp(event: PointerEvent, piece: KlotskiPiece): void {
  if (!pieceDrag || pieceDrag.id !== piece.id || pieceDrag.pointerId !== event.pointerId) return;

  const session = pieceDrag;
  const rawX = event.clientX - session.startX;
  const rawY = event.clientY - session.startY;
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
    commitMove(piece.id, direction, steps);
    return;
  }

  if (Math.max(Math.abs(rawX), Math.abs(rawY)) >= BLOCKED_SWIPE_THRESHOLD && maxSteps === 0) {
    soundEngine.playWrong();
    vibrate(6);
    shakePiece(piece.id);
    return;
  }

  if (session.maxDistance < 8) {
    soundEngine.playSelect();
  }
}

function onPiecePointerCancel(event: PointerEvent): void {
  if (pieceDrag?.pointerId === event.pointerId) {
    pieceDrag = null;
    activeDrag.value = null;
  }
}

defineExpose({ restart: () => newGame(false) });

onMounted(() => {
  window.addEventListener('keydown', handleKey);
  emitStatus(true);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKey);
  if (shakeTimer) window.clearTimeout(shakeTimer);
});
</script>

<template>
  <div class="focus-arena-main game-arena">
    <div class="game-board-card">
      <div class="game-board-head">
        <div>
          <h2>华容道</h2>
          <p>经典「横刀立马」布局 · 步数越少越好</p>
        </div>
        <span class="game-best-chip">
          <ControlIconSvg name="footprints" :size="12" />
          已走 {{ state.moves }} 步
        </span>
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

      <p class="game-hint-line">直接拖动棋子滑动，或点选后用方向键移动</p>

      <div v-if="overlay" class="game-overlay">
        <div class="game-overlay-card">
          <span class="game-overlay-icon">
            <ControlIconSvg name="trophy" :size="26" />
          </span>
          <h3 class="game-overlay-title">曹操突围！</h3>
          <p class="game-overlay-text">本局用了 {{ state.moves }} 步，成绩已记录到游戏馆。</p>
          <div class="game-overlay-actions">
            <button class="btn-cosmic btn-gold" @click="newGame()">再来一局</button>
            <button class="btn-soft" @click="emit('leave')">返回大厅</button>
          </div>
        </div>
      </div>
    </div>
  </div>

  <footer class="focus-bottom-dock game-dock" :class="{ 'is-dpad-open': dpadExpanded }">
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
        <p class="game-dock-tip">把曹操送到棋盘底部中间的出口</p>
        <div class="game-dock-actions">
          <button class="btn-soft" :disabled="history.length === 0" @click="undo">
            <ControlIconSvg name="arrow-left" :size="14" />
            撤销
          </button>
          <button class="btn-soft" @click="newGame()">
            <ControlIconSvg name="refresh" :size="14" />
            重开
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
</template>
