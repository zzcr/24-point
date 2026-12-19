<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import ControlIconSvg, { type ControlIconId } from '@/components/common/ControlIconSvg.vue';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { useArcadeProgress } from '@/composables/useArcadeProgress';
import { useArcadeConfirm } from '@/composables/useArcadeConfirm';
import type { ArcadeDifficulty } from '@/core/games/types';
import ArcadeConfirmDialog from '../ArcadeConfirmDialog.vue';
import GameCompletionOverlay from '../GameCompletionOverlay.vue';
import {
  ARCADE_PROGRESS_MAX_HISTORY,
  validateRainbowProgress,
  type RainbowProgress,
} from '@/core/games/arcadeProgress';
import {
  areRainbowCellsAdjacent,
  createRainbowGame,
  extendRainbowPath,
  isRainbowColorComplete,
  rainbowCoverage,
  rainbowEndpointAt,
  startRainbowPath,
  type RainbowDifficulty,
  type RainbowState,
} from '@/core/games/rainbow';

const WIN_OVERLAY_MS = 520;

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
  id: RainbowDifficulty;
  label: string;
  sizeLabel: string;
  hint: string;
  icon: ControlIconId;
}[] = [
  { id: 'easy', label: '简单', sizeLabel: '5×5', hint: '4 种颜色', icon: 'sparkle' },
  { id: 'medium', label: '中等', sizeLabel: '7×7', hint: '6 种颜色', icon: 'target' },
  { id: 'hard', label: '困难', sizeLabel: '8×8', hint: '7 种颜色', icon: 'flame' },
];

// 单局进度持久化：进局先读档，恢复各色路径/步数/撤销栈/计时。
const confirm = useArcadeConfirm();
const progress = useArcadeProgress<RainbowProgress>('rainbow', validateRainbowProgress);
const restoredProgress = progress.restored;
const restoredData = restoredProgress?.data;

const started = ref(restoredData !== undefined);
const difficulty = ref<RainbowDifficulty>(restoredData?.state.difficulty ?? 'easy');
const state = ref<RainbowState>(restoredData?.state ?? createRainbowGame(Date.now(), 'easy'));
const history = ref<RainbowState[]>(restoredData?.history ?? []);
const overlay = ref(false);
const resultEmitted = ref(restoredData?.resultEmitted ?? false);
const activeColor = ref<number | null>(null);
const completedFlash = ref<number | null>(null);
const boardRef = ref<HTMLElement | null>(null);

let winTimer = 0;
let flashTimer = 0;
let strokePointerId = -1;
let strokeChanged = false;

const difficultyLabel = computed(
  () => DIFFICULTY_OPTIONS.find((option) => option.id === difficulty.value)?.label ?? '简单',
);
const boardStyle = computed(() => ({ '--rainbow-size': String(state.value.size) }));
const coverage = computed(() => rainbowCoverage(state.value));
const connectedCount = computed(
  () => state.value.endpoints.filter((_, color) => isRainbowColorComplete(state.value, color)).length,
);

/** 每格所属颜色（路径或圆点），0 表示未铺。 */
const cellColors = computed(() => {
  const colors = new Array<number>(state.value.size * state.value.size).fill(0);
  state.value.paths.forEach((path, color) => {
    for (const cell of path) colors[cell] = color + 1;
  });
  state.value.endpoints.forEach(([a, b], color) => {
    colors[a] = color + 1;
    colors[b] = color + 1;
  });
  return colors;
});

function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(pattern);
  }
}

function emitStatus(playing: boolean): void {
  emit('status', {
    score: coverage.value.percent,
    moves: state.value.moves,
    playing,
    difficulty: difficulty.value,
    label: started.value
      ? `${difficultyLabel.value} · 已连 ${connectedCount.value}/${state.value.colorCount} 色`
      : '连通并铺满棋盘',
  });
}

function progressSnapshot(): { data: RainbowProgress; moves: number } | null {
  if (!started.value || state.value.won) return null;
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

function pushHistory(previous: RainbowState): void {
  history.value = [...history.value, previous].slice(-ARCADE_PROGRESS_MAX_HISTORY);
}

function startGame(nextDifficulty: RainbowDifficulty, notify: boolean): void {
  if (winTimer) window.clearTimeout(winTimer);
  difficulty.value = nextDifficulty;
  state.value = createRainbowGame(Date.now() ^ (Math.random() * 0x100000000), nextDifficulty);
  history.value = [];
  overlay.value = false;
  resultEmitted.value = false;
  activeColor.value = null;
  completedFlash.value = null;
  started.value = true;
  if (notify) emit('new-game');
  emitStatus(true);
  persistProgress();
}

function changeDifficulty(): void {
  progress.clear();
  if (winTimer) window.clearTimeout(winTimer);
  started.value = false;
  overlay.value = false;
  resultEmitted.value = false;
  history.value = [];
  activeColor.value = null;
  emitStatus(false);
}

function restart(): void {
  if (!started.value) return;
  startGame(difficulty.value, true);
}

function undo(): void {
  const previous = history.value[history.value.length - 1];
  if (!previous) return;
  if (winTimer) window.clearTimeout(winTimer);
  history.value = history.value.slice(0, -1);
  state.value = previous;
  overlay.value = false;
  activeColor.value = null;
  soundEngine.playUndo();
  vibrate(6);
  emitStatus(true);
  persistProgress();
}

function onWon(): void {
  emitStatus(false);
  persistProgress();
  if (!resultEmitted.value) {
    resultEmitted.value = true;
    emit('result', { won: true, moves: state.value.moves, difficulty: difficulty.value });
  }
  winTimer = window.setTimeout(() => {
    overlay.value = true;
    winTimer = 0;
  }, WIN_OVERLAY_MS);
}

function applyExtend(cell: number): void {
  if (activeColor.value === null) return;
  const result = extendRainbowPath(state.value, activeColor.value, cell);
  if (!result) return;
  state.value = result.state;
  strokeChanged = true;
  if (result.completed) {
    soundEngine.playMerge('+');
    vibrate(12);
    completedFlash.value = activeColor.value;
    if (flashTimer) window.clearTimeout(flashTimer);
    flashTimer = window.setTimeout(() => {
      completedFlash.value = null;
      flashTimer = 0;
    }, 600);
  }
  emitStatus(!state.value.won);
  persistProgress();
  if (state.value.won) onWon();
}

/** 从当前线尾逐格走向目标格（拖动太快时补齐中间格）。 */
function extendToward(target: number): void {
  if (activeColor.value === null) return;
  const size = state.value.size;
  for (let guard = 0; guard < size * 2; guard += 1) {
    const path = state.value.paths[activeColor.value]!;
    const tail = path[path.length - 1];
    if (tail === undefined || tail === target) return;
    const tailRow = Math.floor(tail / size);
    const tailCol = tail % size;
    const targetRow = Math.floor(target / size);
    const targetCol = target % size;
    const dr = Math.sign(targetRow - tailRow);
    const dc = Math.sign(targetCol - tailCol);
    // 优先走距离更大的方向；一步被挡住就换另一方向，再不行就停。
    const steps =
      Math.abs(targetRow - tailRow) >= Math.abs(targetCol - tailCol)
        ? [
            [dr, 0],
            [0, dc],
          ]
        : [
            [0, dc],
            [dr, 0],
          ];
    let moved = false;
    for (const [stepRow, stepCol] of steps) {
      if (stepRow === 0 && stepCol === 0) continue;
      const next = (tailRow + stepRow!) * size + (tailCol + stepCol!);
      const before = state.value;
      applyExtend(next);
      if (state.value !== before) {
        moved = true;
        break;
      }
    }
    if (!moved) return;
  }
}

function cellFromPointer(event: PointerEvent): number | null {
  const boardEl = boardRef.value;
  if (!boardEl) return null;
  const rect = boardEl.getBoundingClientRect();
  const size = state.value.size;
  const col = Math.floor(((event.clientX - rect.left) / rect.width) * size);
  const row = Math.floor(((event.clientY - rect.top) / rect.height) * size);
  if (row < 0 || row >= size || col < 0 || col >= size) return null;
  return row * size + col;
}

function onBoardPointerDown(event: PointerEvent): void {
  if (!started.value || overlay.value || state.value.won) return;
  const cell = cellFromPointer(event);
  if (cell === null) return;
  event.preventDefault();
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  strokePointerId = event.pointerId;
  strokeChanged = false;
  const before = state.value;

  // 点选续画：已选中一色且点到线尾相邻格（包括自家另一端圆点）时先延伸，
  // 避免点端点被误判为重画这一色。
  if (activeColor.value !== null) {
    const path = state.value.paths[activeColor.value]!;
    const tail = path[path.length - 1];
    const endpoint = rainbowEndpointAt(state.value, cell);
    const isOwnStart = endpoint?.color === activeColor.value && cell === path[0];
    if (tail !== undefined && !isOwnStart && areRainbowCellsAdjacent(tail, cell, state.value.size)) {
      extendToward(cell);
      if (state.value !== before) return;
    }
  }

  const startedPath = startRainbowPath(state.value, cell);
  if (startedPath) {
    state.value = startedPath.state;
    activeColor.value = startedPath.color;
    strokeChanged = state.value !== before;
    soundEngine.playSelect();
    vibrate(6);
    emitStatus(true);
    persistProgress();
    return;
  }
  // 点选续画：已选中一色时，点它线尾相邻的格子延伸一格。
  if (activeColor.value !== null) {
    extendToward(cell);
  }
}

function onBoardPointerMove(event: PointerEvent): void {
  if (event.pointerId !== strokePointerId || activeColor.value === null) return;
  const cell = cellFromPointer(event);
  if (cell === null) return;
  extendToward(cell);
}

function onBoardPointerUp(event: PointerEvent): void {
  if (event.pointerId !== strokePointerId) return;
  strokePointerId = -1;
  // 一笔拖动画完才记一步撤销，避免每格都进撤销栈。
  if (strokeChanged) {
    // history 在笔画开始时已由下方逻辑记录，见 onBoardPointerDownCapture。
  }
  strokeChanged = false;
}

/**
 * 笔画开始前先把当前状态压入撤销栈（捕获阶段），
 * 这样一整笔拖动只占一步撤销。
 */
let strokeSnapshot: RainbowState | null = null;
function onBoardPointerDownCapture(event: PointerEvent): void {
  if (!started.value || overlay.value || state.value.won) return;
  if (cellFromPointer(event) === null) return;
  strokeSnapshot = state.value;
}

function commitStrokeHistory(): void {
  if (strokeSnapshot && strokeSnapshot !== state.value) {
    pushHistory(strokeSnapshot);
    persistProgress();
  }
  strokeSnapshot = null;
}

function onBoardPointerUpCommit(event: PointerEvent): void {
  onBoardPointerUp(event);
  commitStrokeHistory();
}

function cellClass(index: number): Record<string, boolean> {
  const color = cellColors.value[index] ?? 0;
  const endpoint = rainbowEndpointAt(state.value, index);
  return {
    'is-path': color !== 0 && !endpoint,
    'is-endpoint': Boolean(endpoint),
    [`rainbow-color-${color}`]: color !== 0,
    'is-complete': color !== 0 && isRainbowColorComplete(state.value, color - 1),
    'is-flash': color !== 0 && completedFlash.value === color - 1,
    'is-active': color !== 0 && activeColor.value === color - 1,
  };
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
      score: coverage.value.percent,
      moves: state.value.moves,
      playing: true,
      label: `${difficultyLabel.value} · 已连 ${connectedCount.value}/${state.value.colorCount} 色`,
      elapsedSeconds: restoredProgress.elapsedSeconds,
      restored: true,
      difficulty: difficulty.value,
    });
  }
});

onBeforeUnmount(() => {
  if (winTimer) window.clearTimeout(winTimer);
  if (flashTimer) window.clearTimeout(flashTimer);
});
</script>

<template>
  <div class="focus-arena-main game-arena">
    <div class="game-board-card" :class="{ 'is-setup': !started }">
      <div v-if="!started" class="sudoku-start">
        <div class="sudoku-start-brand">
          <div class="sudoku-start-copy">
            <p class="sudoku-start-kicker">益智游戏馆</p>
            <h2>彩虹连线</h2>
            <p>把相同颜色的圆点连起来，铺满整个棋盘。</p>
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
            <h2>彩虹连线</h2>
            <p>{{ difficultyLabel }} · {{ state.size }}×{{ state.size }}</p>
          </div>
          <div class="sudoku-head-chips">
            <span class="game-best-chip">
              <ControlIconSvg name="target" :size="12" />
              已连 {{ connectedCount }}/{{ state.colorCount }} 色
            </span>
            <span class="game-best-chip">
              <ControlIconSvg name="sparkle" :size="12" />
              铺满 {{ coverage.percent }}%
            </span>
          </div>
        </div>

        <div class="rainbow-progress" aria-hidden="true">
          <span :style="{ width: `${coverage.percent}%` }"></span>
        </div>

        <div class="game-board-stage">
          <div
            ref="boardRef"
            class="rainbow-board"
            role="grid"
            aria-label="彩虹连线棋盘"
            :style="boardStyle"
            @pointerdown.capture="onBoardPointerDownCapture"
            @pointerdown="onBoardPointerDown"
            @pointermove="onBoardPointerMove"
            @pointerup="onBoardPointerUpCommit"
            @pointercancel="onBoardPointerUpCommit"
          >
            <div
              v-for="(_, index) in state.size * state.size"
              :key="index"
              class="rainbow-cell"
              :class="cellClass(index)"
              role="gridcell"
              :data-cell="index"
              :data-color="cellColors[index] || undefined"
              :aria-label="`第 ${Math.floor(index / state.size) + 1} 行第 ${(index % state.size) + 1} 列`"
            >
              <i aria-hidden="true"></i>
            </div>
          </div>
        </div>
        <p class="game-hint-line">按住圆点拖线去找同色伙伴，全部连通并铺满棋盘</p>
      </template>

      <GameCompletionOverlay v-if="overlay">
        <span class="game-overlay-icon">
          <ControlIconSvg name="trophy" :size="26" />
        </span>
        <h3 class="game-overlay-title">彩虹铺满啦！</h3>
        <p class="game-overlay-text">
          {{ difficultyLabel }} · {{ state.colorCount }} 种颜色全部连通，用了 {{ state.moves }} 步，成绩已记入游戏馆。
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
        <p class="game-dock-tip">{{ difficultyLabel }} · 已铺满 {{ coverage.percent }}%，连通并铺满才通关</p>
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
