<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import {
  createKlotskiGame,
  moveKlotskiPiece,
  type KlotskiDirection,
  type KlotskiPiece,
  type KlotskiState,
} from '@/core/games/klotski';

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

let shakeTimer = 0;
let pieceDrag: { id: string; pointerId: number; x: number; y: number } | null = null;

function emitStatus(playing: boolean): void {
  emit('status', { moves: state.value.moves, playing });
}

function cloneState(value: KlotskiState): KlotskiState {
  return {
    ...value,
    pieces: value.pieces.map((piece) => ({ ...piece })),
  };
}

function selectPiece(id: string): void {
  if (overlay.value) return;
  selectedId.value = id;
  soundEngine.playSelect();
}

function moveSelected(direction: KlotskiDirection): void {
  if (overlay.value || !selectedId.value) return;
  const result = moveKlotskiPiece(state.value, selectedId.value, direction);
  if (!result.moved) {
    soundEngine.playWrong();
    shakePiece(selectedId.value);
    return;
  }

  history.value.push(cloneState(state.value));
  state.value = result.state;
  soundEngine.playSelect();
  emitStatus(true);

  if (state.value.won) {
    overlay.value = true;
    emitStatus(false);
    if (!resultEmitted.value) {
      resultEmitted.value = true;
      emit('result', { won: true, moves: state.value.moves });
    }
  }
}

function undo(): void {
  const previous = history.value.pop();
  if (!previous) return;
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

function onPiecePointerDown(event: PointerEvent, piece: KlotskiPiece): void {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  selectPiece(piece.id);
  pieceDrag = { id: piece.id, pointerId: event.pointerId, x: event.clientX, y: event.clientY };
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
}

function onPieceClick(event: MouseEvent, piece: KlotskiPiece): void {
  if (event.detail === 0) selectPiece(piece.id);
}

function onPiecePointerUp(event: PointerEvent, piece: KlotskiPiece): void {
  if (!pieceDrag || pieceDrag.id !== piece.id || pieceDrag.pointerId !== event.pointerId) return;
  const deltaX = event.clientX - pieceDrag.x;
  const deltaY = event.clientY - pieceDrag.y;
  pieceDrag = null;
  if (Math.max(Math.abs(deltaX), Math.abs(deltaY)) < 16) return;

  if (Math.abs(deltaX) > Math.abs(deltaY)) {
    moveSelected(deltaX > 0 ? 'right' : 'left');
  } else {
    moveSelected(deltaY > 0 ? 'down' : 'up');
  }
}

function onPiecePointerCancel(event: PointerEvent): void {
  if (pieceDrag?.pointerId === event.pointerId) pieceDrag = null;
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
        <TransitionGroup tag="div" name="klotski" class="klotski-board" role="group" aria-label="华容道棋盘">
          <button
            v-for="piece in state.pieces"
            :key="piece.id"
            class="klotski-piece"
            :class="[
              `kind-${piece.kind}`,
              {
                'is-selected': selectedId === piece.id,
                'is-shaking': shakingId === piece.id,
              },
            ]"
            :style="{
              gridArea: `${piece.row + 1} / ${piece.col + 1} / span ${piece.rows} / span ${piece.cols}`,
            }"
            :aria-label="`${piece.label}，${piece.rows} 乘 ${piece.cols} 棋子`"
            @pointerdown="onPiecePointerDown($event, piece)"
            @pointerup="onPiecePointerUp($event, piece)"
            @pointercancel="onPiecePointerCancel"
            @click="onPieceClick($event, piece)"
          >
            {{ piece.label }}
          </button>
        </TransitionGroup>
        <div class="klotski-exit" aria-hidden="true">出口</div>
      </div>

      <p class="game-hint-line">在棋子上滑动或点选后用方向键，每次移动一格</p>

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

  <footer class="focus-bottom-dock game-dock">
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
        </div>
      </div>
    </div>
  </footer>
</template>
