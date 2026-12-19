<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import ControlIconSvg, { type ControlIconId } from '@/components/common/ControlIconSvg.vue';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { useArcadeProgress } from '@/composables/useArcadeProgress';
import { useArcadeConfirm } from '@/composables/useArcadeConfirm';
import type { ArcadeDifficulty } from '@/core/games/types';
import ArcadeConfirmDialog from '../ArcadeConfirmDialog.vue';
import GameCompletionOverlay from '../GameCompletionOverlay.vue';
import { ARCADE_PROGRESS_MAX_HISTORY, validateSlideProgress, type SlideProgress } from '@/core/games/arcadeProgress';
import {
  canSlideTile,
  createSlideGame,
  moveSlideBlank,
  slideTileAt,
  type SlideDifficulty,
  type SlideDirection,
  type SlideMoveResult,
  type SlideState,
} from '@/core/games/slide';

const SWIPE_MOVE_THRESHOLD = 24;
const SWIPE_FLICK_THRESHOLD = 14;
const DRAG_PREVIEW_FACTOR = 0.24;
const DRAG_PREVIEW_MAX = 6;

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
  id: SlideDifficulty;
  label: string;
  sizeLabel: string;
  hint: string;
  icon: ControlIconId;
}[] = [
  { id: 'easy', label: '简单', sizeLabel: '3×3', hint: '八数码入门', icon: 'sparkle' },
  { id: 'medium', label: '中等', sizeLabel: '4×4', hint: '经典十五数码', icon: 'target' },
  { id: 'hard', label: '困难', sizeLabel: '5×5', hint: '更大棋盘挑战', icon: 'flame' },
];

/** 手指 / 方向键按「数字往该方向滑」理解：空白往相反方向移。 */
const KEY_BLANK_MOVE: Record<string, SlideDirection> = {
  ArrowUp: 'down',
  ArrowDown: 'up',
  ArrowLeft: 'right',
  ArrowRight: 'left',
  w: 'down',
  W: 'down',
  s: 'up',
  S: 'up',
  a: 'right',
  A: 'right',
  d: 'left',
  D: 'left',
};

// 单局进度持久化：进局先读档，恢复棋盘/步数/撤销栈/计时。
const confirm = useArcadeConfirm();
const progress = useArcadeProgress<SlideProgress>('slide', validateSlideProgress);
const restoredProgress = progress.restored;
const restoredData = restoredProgress?.data;

const started = ref(restoredData !== undefined);
const difficulty = ref<SlideDifficulty>(restoredData?.state.difficulty ?? 'easy');
const state = ref<SlideState>(
  restoredData ? cloneState(restoredData.state) : createSlideGame(Date.now(), 'easy'),
);
const history = ref<SlideState[]>(restoredData ? restoredData.history.map(cloneState) : []);
const overlay = ref(false);
const resultEmitted = ref(false);
const dpadExpanded = ref(false);
const denied = ref(false);
const boardEl = ref<HTMLElement | null>(null);
const boardDrag = ref<{ x: number; y: number } | null>(null);
// 整段滑动动画：移动中的数字先偏移回旧位置，再同步平移到新位置；
// 动画期间锁定输入，防重复触发把段滑乱。
const animValues = ref<ReadonlySet<number>>(new Set());
const animOffsets = ref<ReadonlyMap<number, string>>(new Map());
const moveLocked = ref(false);

let swipeStart: { x: number; y: number; tileIndex: number | null } | null = null;
let swipePointerId: number | null = null;
let swipeConsumed = false;
let deniedTimer = 0;
let animTimer = 0;

const difficultyLabel = computed(
  () => DIFFICULTY_OPTIONS.find((option) => option.id === difficulty.value)?.label ?? '简单',
);
const boardStyle = computed(() => ({
  '--slide-size': String(state.value.size),
  '--board-drag-x': `${boardDrag.value ? boardDrag.value.x : 0}px`,
  '--board-drag-y': `${boardDrag.value ? boardDrag.value.y : 0}px`,
}));

function cloneState(value: SlideState): SlideState {
  return { ...value, tiles: [...value.tiles] };
}

function emitStatus(playing: boolean): void {
  emit('status', {
    moves: state.value.moves,
    playing,
    difficulty: difficulty.value,
    label: started.value ? `${difficultyLabel.value} · ${state.value.size}×${state.value.size}` : '按顺序排好数字',
  });
}

function clearSwipe(): void {
  swipeStart = null;
  swipePointerId = null;
  swipeConsumed = false;
  boardDrag.value = null;
}

function progressSnapshot(): { data: SlideProgress; moves: number } | null {
  // 未开局或已通关不存档，刷新不复活旧局。
  if (!started.value || state.value.won) return null;
  return {
    data: { state: cloneState(state.value), history: history.value.map(cloneState) },
    moves: state.value.moves,
  };
}

function persistProgress(): void {
  const snapshot = progressSnapshot();
  if (snapshot) progress.save(snapshot.data, snapshot.moves);
  else progress.clear();
}

progress.bindSnapshot(progressSnapshot);

function startGame(nextDifficulty: SlideDifficulty, notify: boolean): void {
  if (deniedTimer) window.clearTimeout(deniedTimer);
  deniedTimer = 0;
  denied.value = false;
  animValues.value = new Set();
  animOffsets.value = new Map();
  moveLocked.value = false;
  clearSwipe();
  difficulty.value = nextDifficulty;
  state.value = createSlideGame(Date.now() ^ (Math.random() * 0x100000000), nextDifficulty);
  history.value = [];
  overlay.value = false;
  resultEmitted.value = false;
  started.value = true;
  if (notify) emit('new-game');
  emitStatus(true);
  persistProgress();
}

function changeDifficulty(): void {
  progress.clear();
  clearSwipe();
  started.value = false;
  overlay.value = false;
  resultEmitted.value = false;
  history.value = [];
  emitStatus(false);
}

function restart(): void {
  if (!started.value) return;
  startGame(difficulty.value, true);
}

function finishIfWon(next: SlideState): void {
  if (!next.won || resultEmitted.value) return;
  resultEmitted.value = true;
  overlay.value = true;
  emitStatus(false);
  emit('result', { won: true, moves: next.moves, difficulty: difficulty.value });
}

function nudgeBoard(): void {
  if (denied.value) return;
  denied.value = true;
  deniedTimer = window.setTimeout(() => {
    denied.value = false;
    deniedTimer = 0;
  }, 280);
}

function reducedMotion(): boolean {
  return (
    document.body.classList.contains('reduced-motion') ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

const SLIDE_ANIM_MS = 170;

/** 整段同步平移：先把移动的数字偏移回滑动前的位置，下一帧过渡到新位置。 */
function animateSegment(result: SlideMoveResult): void {
  const values = result.movedTiles ?? [];
  if (values.length === 0 || !result.direction || reducedMotion()) return;
  const cell = 'calc(100% + var(--ss-space-2))';
  const negCell = 'calc(-100% - var(--ss-space-2))';
  const offset =
    result.direction === 'left'
      ? `translate3d(${cell}, 0, 0)`
      : result.direction === 'right'
        ? `translate3d(${negCell}, 0, 0)`
        : result.direction === 'up'
          ? `translate3d(0, ${cell}, 0)`
          : `translate3d(0, ${negCell}, 0)`;
  animValues.value = new Set(values);
  animOffsets.value = new Map(values.map((value) => [value, offset]));
  moveLocked.value = true;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      animOffsets.value = new Map();
    });
  });
  if (animTimer) window.clearTimeout(animTimer);
  animTimer = window.setTimeout(() => {
    animTimer = 0;
    animValues.value = new Set();
    moveLocked.value = false;
  }, SLIDE_ANIM_MS + 40);
}

function tileAnimStyle(value: number): Record<string, string> | undefined {
  if (!animValues.value.has(value)) return undefined;
  const offset = animOffsets.value.get(value);
  if (offset) return { transform: offset, transition: 'none' };
  return { transition: `transform ${SLIDE_ANIM_MS}ms var(--ss-easing-out)` };
}

function applyMove(result: SlideMoveResult): boolean {
  if (!result.moved) {
    soundEngine.playWrong();
    nudgeBoard();
    return false;
  }
  history.value = [...history.value, cloneState(state.value)].slice(-ARCADE_PROGRESS_MAX_HISTORY);
  state.value = result.state;
  animateSegment(result);
  soundEngine.playSelect();
  emitStatus(true);
  finishIfWon(result.state);
  persistProgress();
  return true;
}

function applyBlankMove(direction: SlideDirection): boolean {
  if (!started.value || overlay.value || state.value.won || moveLocked.value) return false;
  return applyMove(moveSlideBlank(state.value, direction));
}

function applyTileTap(index: number): void {
  if (!started.value || overlay.value || state.value.won || moveLocked.value) return;
  applyMove(slideTileAt(state.value, index));
}

function undo(): void {
  const previous = history.value[history.value.length - 1];
  if (!previous || overlay.value || moveLocked.value) return;
  history.value = history.value.slice(0, -1);
  state.value = previous;
  soundEngine.playUndo();
  persistProgress();
  emitStatus(true);
}

function onKeyDown(event: KeyboardEvent): void {
  if (!started.value || overlay.value) return;
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const direction = KEY_BLANK_MOVE[event.key];
  if (!direction) return;
  event.preventDefault();
  applyBlankMove(direction);
}

function clampPreview(delta: number): number {
  const scaled = delta * DRAG_PREVIEW_FACTOR;
  return Math.max(-DRAG_PREVIEW_MAX, Math.min(DRAG_PREVIEW_MAX, scaled));
}

/** 手指滑动方向 → 空白移动方向（与方向键一致）。 */
function resolveBlankDirection(deltaX: number, deltaY: number): SlideDirection {
  if (Math.abs(deltaX) > Math.abs(deltaY)) {
    return deltaX > 0 ? 'left' : 'right';
  }
  return deltaY > 0 ? 'up' : 'down';
}

function tileIndexFromPoint(clientX: number, clientY: number): number | null {
  const board = boardEl.value;
  if (!board) return null;
  const rect = board.getBoundingClientRect();
  if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) {
    return null;
  }
  const size = state.value.size;
  const col = Math.min(size - 1, Math.max(0, Math.floor(((clientX - rect.left) / rect.width) * size)));
  const row = Math.min(size - 1, Math.max(0, Math.floor(((clientY - rect.top) / rect.height) * size)));
  return row * size + col;
}

/**
 * 拖动整段：从与空格同行/同列的数字起拖、朝空格方向滑，
 * 空格到该数字之间的整段一起移动；其余情况保持原有整板滑动。
 */
function applySwipe(deltaX: number, deltaY: number, startIndex: number | null): void {
  if (startIndex !== null && canSlideTile(state.value, startIndex)) {
    const size = state.value.size;
    const blank = state.value.tiles.indexOf(0);
    const tileRow = Math.floor(startIndex / size);
    const tileCol = startIndex % size;
    const blankRow = Math.floor(blank / size);
    const blankCol = blank % size;
    const towardBlank: SlideDirection =
      tileRow === blankRow ? (blankCol < tileCol ? 'left' : 'right') : blankRow < tileRow ? 'up' : 'down';
    const blankDirection = resolveBlankDirection(deltaX, deltaY);
    const tileDirection: SlideDirection =
      blankDirection === 'left' ? 'right' : blankDirection === 'right' ? 'left' : blankDirection === 'up' ? 'down' : 'up';
    if (tileDirection === towardBlank) {
      applyTileTap(startIndex);
      return;
    }
  }
  applyBlankMove(resolveBlankDirection(deltaX, deltaY));
}

function onPointerDown(event: PointerEvent): void {
  if (!started.value || overlay.value || state.value.won) return;
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  if (swipePointerId !== null) return;
  swipePointerId = event.pointerId;
  swipeStart = {
    x: event.clientX,
    y: event.clientY,
    tileIndex: tileIndexFromPoint(event.clientX, event.clientY),
  };
  swipeConsumed = false;
  boardDrag.value = { x: 0, y: 0 };
  boardEl.value?.setPointerCapture(event.pointerId);
}

function onPointerMove(event: PointerEvent): void {
  if (event.pointerId !== swipePointerId || !swipeStart || swipeConsumed) return;
  const deltaX = event.clientX - swipeStart.x;
  const deltaY = event.clientY - swipeStart.y;
  const maxDelta = Math.max(Math.abs(deltaX), Math.abs(deltaY));

  if (maxDelta >= SWIPE_MOVE_THRESHOLD) {
    swipeConsumed = true;
    boardDrag.value = null;
    applySwipe(deltaX, deltaY, swipeStart.tileIndex);
    return;
  }

  if (Math.abs(deltaX) >= Math.abs(deltaY)) {
    boardDrag.value = { x: clampPreview(deltaX), y: 0 };
  } else {
    boardDrag.value = { x: 0, y: clampPreview(deltaY) };
  }
}

function onPointerUp(event: PointerEvent): void {
  if (event.pointerId !== swipePointerId || !swipeStart) return;
  const deltaX = event.clientX - swipeStart.x;
  const deltaY = event.clientY - swipeStart.y;
  const tapIndex = swipeStart.tileIndex;
  const consumed = swipeConsumed;
  clearSwipe();

  if (consumed) return;
  if (Math.max(Math.abs(deltaX), Math.abs(deltaY)) >= SWIPE_FLICK_THRESHOLD) {
    applySwipe(deltaX, deltaY, tapIndex);
    return;
  }
  if (tapIndex !== null && state.value.tiles[tapIndex] !== 0) {
    applyTileTap(tapIndex);
  }
}

function onPointerCancel(event: PointerEvent): void {
  if (event.pointerId !== swipePointerId) return;
  clearSwipe();
}


// 防误触：有进度时重开/换难度先确认，没进度直接执行。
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
  window.addEventListener('keydown', onKeyDown);
  if (restoredProgress) {
    emit('status', {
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
  window.removeEventListener('keydown', onKeyDown);
  if (deniedTimer) window.clearTimeout(deniedTimer);
  if (animTimer) window.clearTimeout(animTimer);
});
</script>

<template>
  <div class="focus-arena-main game-arena">
    <div class="game-board-card" :class="{ 'is-setup': !started }">
      <div v-if="!started" class="sudoku-start">
        <div class="sudoku-start-brand">
          <div class="sudoku-start-copy">
            <p class="sudoku-start-kicker">益智游戏馆</p>
            <h2>数字华容道</h2>
            <p>滑动数字，把它们按顺序排整齐，空格留在右下角。</p>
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
            <h2>数字华容道</h2>
            <p>{{ difficultyLabel }} · {{ state.size }}×{{ state.size }}</p>
          </div>
          <div class="sudoku-head-chips">
            <span class="game-best-chip">
              <ControlIconSvg name="footprints" :size="12" />
              已走 {{ state.moves }} 步
            </span>
          </div>
        </div>

        <div class="game-board-stage">
          <div
            ref="boardEl"
            class="slide-board"
            :class="{ 'is-dragging': boardDrag !== null, 'is-denied': denied }"
            role="application"
            aria-label="数字华容道棋盘，使用方向键或滑动操作"
            :style="boardStyle"
            @pointerdown="onPointerDown"
            @pointermove="onPointerMove"
            @pointerup="onPointerUp"
            @pointercancel="onPointerCancel"
          >
            <div
              v-for="(value, index) in state.tiles"
              :key="`${state.size}-${index}-${value}`"
              class="slide-tile"
              :class="{ 'is-blank': value === 0, 'is-home': value > 0 && value === index + 1 }"
              role="gridcell"
              :style="tileAnimStyle(value)"
              :aria-label="value === 0 ? '空格' : `数字 ${value}`"
            >
              <span v-if="value">{{ value }}</span>
            </div>
          </div>
        </div>
        <p class="game-hint-line">点同一行/列的数字，整段一起滑向空格；也可滑动棋盘</p>
      </template>

      <GameCompletionOverlay v-if="overlay">
        <span class="game-overlay-icon">
          <ControlIconSvg name="trophy" :size="26" />
        </span>
        <h3 class="game-overlay-title">排好啦！</h3>
        <p class="game-overlay-text">
          {{ difficultyLabel }} {{ state.size }}×{{ state.size }} · 用了 {{ state.moves }} 步。
        </p>
        <div class="game-overlay-actions">
          <button class="btn-cosmic btn-gold" @click="startGame(difficulty, true)">再来一局</button>
          <button class="btn-soft" @click="changeDifficulty">换难度</button>
          <button class="btn-soft" @click="emit('leave')">返回大厅</button>
        </div>
      </GameCompletionOverlay>
    </div>
  </div>

  <footer v-if="started && !overlay" class="focus-bottom-dock game-dock" :class="{ 'is-dpad-open': dpadExpanded }">
    <div class="game-dock-inner">
      <div class="game-dpad" role="group" aria-label="方向控制">
        <button class="game-dpad-btn dpad-up" aria-label="向上滑动" @click="applyBlankMove('down')">
          <ControlIconSvg name="chevron-up" :size="18" />
        </button>
        <button class="game-dpad-btn dpad-left" aria-label="向左滑动" @click="applyBlankMove('right')">
          <ControlIconSvg name="chevron-left" :size="18" />
        </button>
        <button class="game-dpad-btn dpad-down" aria-label="向下滑动" @click="applyBlankMove('up')">
          <ControlIconSvg name="chevron-down" :size="18" />
        </button>
        <button class="game-dpad-btn dpad-right" aria-label="向右滑动" @click="applyBlankMove('left')">
          <ControlIconSvg name="chevron-right" :size="18" />
        </button>
      </div>
      <div class="game-dock-side">
        <p class="game-dock-tip">{{ difficultyLabel }} · 把数字按顺序排好</p>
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
