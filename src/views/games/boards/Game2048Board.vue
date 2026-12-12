<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { useArcadeProgress } from '@/composables/useArcadeProgress';
import { useArcadeConfirm } from '@/composables/useArcadeConfirm';
import ArcadeConfirmDialog from '../ArcadeConfirmDialog.vue';
import { validateGame2048Progress, type Game2048Progress } from '@/core/games/arcadeProgress';
import type { ArcadeResult } from '@/core/games/arcadeStats';
import {
  create2048Game,
  highest2048Tile,
  move2048,
  type Direction2048,
  type Game2048State,
  type Move2048Result,
  type TileTransition2048,
} from '@/core/games/game2048';

const SIZE = 4;
const SWIPE_MOVE_THRESHOLD = 24;
const SWIPE_FLICK_THRESHOLD = 14;
const DRAG_PREVIEW_FACTOR = 0.24;
const DRAG_PREVIEW_MAX = 6;
const SLIDE_DURATION = 115;
const MAX_HISTORY = 100;

type TilePhase = 'idle' | 'new' | 'merged' | 'ghost';

interface TileVm {
  id: number;
  value: number;
  row: number;
  col: number;
  phase: TilePhase;
  pendingValue?: number;
}

const emit = defineEmits<{
  status: [
    payload: {
      score?: number;
      moves?: number;
      playing?: boolean;
      elapsedSeconds?: number;
      restored?: boolean;
    },
  ];
  result: [result: ArcadeResult];
  'new-game': [];
  leave: [];
}>();

const KEY_DIRECTIONS: Record<string, Direction2048> = {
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

// 单局进度持久化：进局先读档，恢复上次棋盘/分数/步数/撤销栈/计时。
const confirm = useArcadeConfirm();
const progress = useArcadeProgress<Game2048Progress>('2048', validateGame2048Progress);
const restoredProgress = progress.restored;

const state = ref<Game2048State>(
  restoredProgress ? cloneState(restoredProgress.data.state) : create2048Game(Date.now()),
);
const history = ref<Game2048State[]>(
  restoredProgress ? restoredProgress.data.history.map(cloneState) : [],
);
const tiles = ref<TileVm[]>([]);
const overlay = ref<'win' | 'over' | null>(
  restoredProgress && restoredProgress.data.state.won && !restoredProgress.data.continued
    ? 'win'
    : null,
);
const continued = ref(restoredProgress ? restoredProgress.data.continued : false);
const resultEmitted = ref(restoredProgress ? restoredProgress.data.resultEmitted : false);
const denied = ref(false);
const roundEnding = ref(false);
const dpadExpanded = ref(false);
const boardEl = ref<HTMLElement | null>(null);
const boardDrag = ref<{ x: number; y: number } | null>(null);

let nextTileId = 0;
let pendingSpawn: TileVm | null = null;
let animationTimer = 0;
let deniedTimer = 0;
let swipeStart: { x: number; y: number } | null = null;
let swipePointerId: number | null = null;
let swipeConsumed = false;

const highest = computed(() => highest2048Tile(state.value.board));
const tilesLayerStyle = computed<Record<string, string>>(() => ({
  '--board-drag-x': `${boardDrag.value ? boardDrag.value.x : 0}px`,
  '--board-drag-y': `${boardDrag.value ? boardDrag.value.y : 0}px`,
}));

function cloneState(value: Game2048State): Game2048State {
  return {
    ...value,
    board: [...value.board],
  };
}

function makeTile(index: number, value: number, phase: TilePhase = 'idle'): TileVm {
  return {
    id: nextTileId++,
    value,
    row: Math.floor(index / SIZE),
    col: index % SIZE,
    phase,
  };
}

function syncTilesFromBoard(nextState: Game2048State, phase: TilePhase = 'idle'): void {
  tiles.value = nextState.board
    .map((value, index) => (value ? makeTile(index, value, phase) : null))
    .filter((tile): tile is TileVm => tile !== null);
}

function tileClass(tile: TileVm): Record<string, boolean> {
  return {
    'is-new': tile.phase === 'new',
    'is-merged': tile.phase === 'merged',
    'is-ghost': tile.phase === 'ghost',
    [tile.value > 2048 ? 'tile-super' : `tile-${tile.value}`]: true,
  };
}

function tileStyle(tile: TileVm): Record<string, string> {
  return {
    '--tile-x': `calc(${tile.col} * (100% + var(--board-gap)))`,
    '--tile-y': `calc(${tile.row} * (100% + var(--board-gap)))`,
  };
}

function progressSnapshot(): { data: Game2048Progress; moves: number } | null {
  // 已结束的局不存档，刷新不复活旧局。
  if (state.value.over) return null;
  return {
    data: {
      state: cloneState(state.value),
      history: history.value.map(cloneState),
      continued: continued.value,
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

function emitStatus(playing: boolean): void {
  emit('status', {
    score: state.value.score,
    moves: state.value.moves,
    playing,
  });
}

function emitResult(won: boolean): void {
  if (resultEmitted.value) return;
  resultEmitted.value = true;
  emit('result', { won, score: state.value.score, moves: state.value.moves });
}

function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(pattern);
  }
}

function finalizeMove(): void {
  if (animationTimer) {
    window.clearTimeout(animationTimer);
    animationTimer = 0;
  }

  tiles.value = tiles.value
    .filter((tile) => tile.phase !== 'ghost')
    .map((tile) => {
      if (tile.pendingValue === undefined) return tile;
      return {
        ...tile,
        value: tile.pendingValue,
        pendingValue: undefined,
        phase: 'merged' as const,
      };
    });

  if (pendingSpawn) {
    tiles.value = [...tiles.value, pendingSpawn];
    pendingSpawn = null;
  }
}

function syncTilesAfterMove(result: Move2048Result): void {
  const transitionsByFrom = new Map<number, TileTransition2048>();
  for (const transition of result.transitions) {
    transitionsByFrom.set(transition.from, transition);
  }

  const nextTiles: TileVm[] = [];
  for (const tile of tiles.value) {
    if (tile.phase === 'ghost') continue;

    const transition = transitionsByFrom.get(tile.row * SIZE + tile.col);
    if (!transition) {
      nextTiles.push(tile);
      continue;
    }

    const row = Math.floor(transition.to / SIZE);
    const col = transition.to % SIZE;
    if (transition.removed) {
      nextTiles.push({ ...tile, row, col, phase: 'ghost' });
    } else if (transition.merged) {
      nextTiles.push({
        ...tile,
        row,
        col,
        phase: 'idle',
        pendingValue: result.state.board[transition.to] ?? tile.value,
      });
    } else {
      nextTiles.push({ ...tile, row, col });
    }
  }

  tiles.value = nextTiles;
  pendingSpawn = result.spawn
    ? {
        id: nextTileId++,
        value: result.spawn.value,
        row: Math.floor(result.spawn.index / SIZE),
        col: result.spawn.index % SIZE,
        phase: 'new',
      }
    : null;
}

function nudgeBoard(): void {
  if (denied.value) return;
  denied.value = true;
  vibrate(6);
  deniedTimer = window.setTimeout(() => {
    denied.value = false;
    deniedTimer = 0;
  }, 280);
}

function applyMove(direction: Direction2048): void {
  if (overlay.value || roundEnding.value) return;
  finalizeMove();

  const result = move2048(state.value, direction);
  if (!result.moved) {
    soundEngine.playWrong();
    nudgeBoard();
    return;
  }

  history.value.push(cloneState(state.value));
  if (history.value.length > MAX_HISTORY) {
    history.value.shift();
  }

  state.value = result.state;
  syncTilesAfterMove(result);

  if (result.gained > 0) {
    soundEngine.playMerge('+');
    vibrate(8);
  } else {
    soundEngine.playSelect();
  }

  const ended = state.value.won && !continued.value ? 'win' : state.value.over ? 'over' : null;
  if (ended) {
    roundEnding.value = true;
    emitStatus(false);
    if (ended === 'win') {
      vibrate([12, 40, 12]);
      emitResult(true);
    } else {
      emitResult(state.value.won);
    }
    // win 时保留存档（刷新回来还能继续挑战），over 时清槽位不复活。
    persistProgress();
    animationTimer = window.setTimeout(() => {
      finalizeMove();
      overlay.value = ended;
    }, SLIDE_DURATION + 60);
    return;
  }

  persistProgress();
  emitStatus(true);
  animationTimer = window.setTimeout(finalizeMove, SLIDE_DURATION);
}

function undo(): void {
  const previous = history.value.pop();
  if (!previous) return;
  if (animationTimer) {
    window.clearTimeout(animationTimer);
    animationTimer = 0;
  }
  pendingSpawn = null;
  roundEnding.value = false;
  overlay.value = null;
  boardDrag.value = null;
  state.value = previous;
  syncTilesFromBoard(previous, 'idle');
  soundEngine.playUndo();
  persistProgress();
  emitStatus(true);
}

function continueGame(): void {
  continued.value = true;
  overlay.value = null;
  roundEnding.value = false;
  if (state.value.over) {
    roundEnding.value = true;
    overlay.value = 'over';
    progress.clear();
    emitStatus(false);
    return;
  }
  persistProgress();
  emitStatus(true);
}

function newGame(notify = true): void {
  if (animationTimer) window.clearTimeout(animationTimer);
  if (deniedTimer) window.clearTimeout(deniedTimer);
  animationTimer = 0;
  deniedTimer = 0;
  pendingSpawn = null;
  denied.value = false;
  roundEnding.value = false;
  boardDrag.value = null;
  swipeStart = null;
  swipePointerId = null;
  swipeConsumed = false;

  state.value = create2048Game(Date.now());
  history.value = [];
  overlay.value = null;
  continued.value = false;
  resultEmitted.value = false;
  // 重开即弃旧局：清存档，刷新后是新局。
  progress.clear();
  syncTilesFromBoard(state.value, 'new');

  if (notify) emit('new-game');
  emitStatus(true);
}

function handleKey(event: KeyboardEvent): void {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const direction = KEY_DIRECTIONS[event.key];
  if (!direction) return;
  event.preventDefault();
  applyMove(direction);
}

function clampPreview(delta: number): number {
  const scaled = delta * DRAG_PREVIEW_FACTOR;
  return Math.max(-DRAG_PREVIEW_MAX, Math.min(DRAG_PREVIEW_MAX, scaled));
}

function resolveSwipeDirection(deltaX: number, deltaY: number): Direction2048 {
  if (Math.abs(deltaX) > Math.abs(deltaY)) {
    return deltaX > 0 ? 'right' : 'left';
  }
  return deltaY > 0 ? 'down' : 'up';
}

function onPointerDown(event: PointerEvent): void {
  if (overlay.value || roundEnding.value) return;
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  if (swipePointerId !== null) return;
  swipePointerId = event.pointerId;
  swipeStart = { x: event.clientX, y: event.clientY };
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
    applyMove(resolveSwipeDirection(deltaX, deltaY));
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
  const consumed = swipeConsumed;
  swipeStart = null;
  swipePointerId = null;
  swipeConsumed = false;
  boardDrag.value = null;

  if (consumed) return;
  if (Math.max(Math.abs(deltaX), Math.abs(deltaY)) < SWIPE_FLICK_THRESHOLD) return;
  applyMove(resolveSwipeDirection(deltaX, deltaY));
}

function onPointerCancel(event: PointerEvent): void {
  if (event.pointerId !== swipePointerId) return;
  swipeStart = null;
  swipePointerId = null;
  swipeConsumed = false;
  boardDrag.value = null;
}

syncTilesFromBoard(state.value, restoredProgress ? 'idle' : 'new');

function askRestart(): void {
  confirm.ask(
    { title: '重新开始这一局？', text: '现在的进度会清掉，从头开始这一局。', confirmLabel: '重新开始' },
    state.value.moves > 0,
    () => newGame(),
  );
}

defineExpose({ restart: () => newGame(false) });

onMounted(() => {
  window.addEventListener('keydown', handleKey);
  if (restoredProgress) {
    emit('status', {
      score: state.value.score,
      moves: state.value.moves,
      playing: overlay.value === null,
      elapsedSeconds: restoredProgress.elapsedSeconds,
      restored: true,
    });
  } else {
    emitStatus(true);
  }
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKey);
  if (animationTimer) window.clearTimeout(animationTimer);
  if (deniedTimer) window.clearTimeout(deniedTimer);
});
</script>

<template>
  <div class="focus-arena-main game-arena">
    <div class="game-board-card">
      <div class="game-board-head">
        <div>
          <h2>2048</h2>
          <p>相同数字碰撞合并，看看能走多远</p>
        </div>
        <span class="game-best-chip">
          <ControlIconSvg name="star" :size="12" />
          最高 {{ highest }}
        </span>
      </div>

      <div class="game-board-stage">
        <div
          ref="boardEl"
          class="board-2048"
          :class="{ 'is-denied': denied }"
          role="application"
          aria-label="2048 棋盘，使用方向键或滑动操作"
          @pointerdown="onPointerDown"
          @pointermove="onPointerMove"
          @pointerup="onPointerUp"
          @pointercancel="onPointerCancel"
        >
          <div class="board-2048-cells" aria-hidden="true">
            <div v-for="index in 16" :key="index" class="board-2048-cell"></div>
          </div>
          <div class="board-2048-tiles" :class="{ 'is-dragging': boardDrag !== null }" :style="tilesLayerStyle">
            <span
              v-for="tile in tiles"
              :key="tile.id"
              class="game-tile"
              :class="tileClass(tile)"
              :style="tileStyle(tile)"
              @animationend="tile.phase = 'idle'"
            >
              {{ tile.value }}
            </span>
          </div>
        </div>
      </div>

      <p class="game-hint-line">方向键 / WASD / 在棋盘上滑动 · 每次有效移动都会出现新数字</p>

      <div v-if="overlay" class="game-overlay">
        <div class="game-overlay-card">
          <span class="game-overlay-icon">
            <ControlIconSvg :name="overlay === 'win' ? 'trophy' : 'hourglass'" :size="26" />
          </span>
          <h3 class="game-overlay-title">
            {{ overlay === 'win' ? '合成 2048！' : '没有可移动的数字了' }}
          </h3>
          <p class="game-overlay-text">
            本局得分 {{ state.score }} · 共走 {{ state.moves }} 步
            <template v-if="overlay === 'win'">，成绩已记录到游戏馆。</template>
          </p>
          <div class="game-overlay-actions">
            <button v-if="overlay === 'win'" class="btn-cosmic btn-gold" @click="continueGame">继续挑战</button>
            <button v-else class="btn-cosmic btn-gold" @click="newGame()">再来一局</button>
            <button class="btn-soft" @click="emit('leave')">返回大厅</button>
          </div>
        </div>
      </div>
    </div>
  </div>

  <footer class="focus-bottom-dock game-dock" :class="{ 'is-dpad-open': dpadExpanded }">
    <div class="game-dock-inner">
      <div class="game-dpad" role="group" aria-label="方向控制">
        <button class="game-dpad-btn dpad-up" aria-label="向上移动" @click="applyMove('up')">
          <ControlIconSvg name="chevron-up" :size="18" />
        </button>
        <button class="game-dpad-btn dpad-left" aria-label="向左移动" @click="applyMove('left')">
          <ControlIconSvg name="chevron-left" :size="18" />
        </button>
        <button class="game-dpad-btn dpad-down" aria-label="向下移动" @click="applyMove('down')">
          <ControlIconSvg name="chevron-down" :size="18" />
        </button>
        <button class="game-dpad-btn dpad-right" aria-label="向右移动" @click="applyMove('right')">
          <ControlIconSvg name="chevron-right" :size="18" />
        </button>
      </div>
      <div class="game-dock-side">
        <p class="game-dock-tip">把大数字集中在角落，冲向 2048</p>
        <div class="game-dock-actions">
          <button class="btn-soft" :disabled="history.length === 0" @click="undo">
            <ControlIconSvg name="arrow-left" :size="14" />
            撤销
          </button>
          <button class="btn-soft" @click="askRestart">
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
  <ArcadeConfirmDialog :request="confirm.pending.value" @confirm="confirm.confirm" @cancel="confirm.cancel" />
</template>
