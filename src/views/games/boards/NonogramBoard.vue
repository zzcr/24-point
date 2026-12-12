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
  validateNonogramProgress,
  type NonogramProgress,
} from '@/core/games/arcadeProgress';
import {
  createNonogramGame,
  nonogramClues,
  nonogramFilledCorrect,
  nonogramMistakes,
  paintNonogramCell,
  setNonogramMode,
  type NonogramCell,
  type NonogramDifficulty,
  type NonogramMode,
  type NonogramState,
} from '@/core/games/nonogram';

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
  id: NonogramDifficulty;
  label: string;
  sizeLabel: string;
  hint: string;
  icon: ControlIconId;
}[] = [
  { id: 'easy', label: '简单', sizeLabel: '5×5', hint: '入门图案', icon: 'sparkle' },
  { id: 'medium', label: '中等', sizeLabel: '8×8', hint: '进阶推理', icon: 'target' },
  { id: 'hard', label: '困难', sizeLabel: '10×10', hint: '高年级挑战', icon: 'flame' },
];

// 单局进度持久化：进局先读档，恢复涂格/模式/步数/撤销栈/计时。
const confirm = useArcadeConfirm();
const progress = useArcadeProgress<NonogramProgress>('nonogram', validateNonogramProgress);
const restoredProgress = progress.restored;
const restoredData = restoredProgress?.data;

const started = ref(restoredData !== undefined);
const difficulty = ref<NonogramDifficulty>(restoredData?.state.difficulty ?? 'easy');
const state = ref<NonogramState>(restoredData?.state ?? createNonogramGame(Date.now(), 'easy'));
const history = ref<NonogramState[]>(restoredData?.history ?? []);
const overlay = ref(false);
const resultEmitted = ref(restoredData?.resultEmitted ?? false);
const cellsRef = ref<HTMLElement | null>(null);

let winTimer = 0;
let strokePointerId = -1;
let strokeValue: NonogramCell = 1;
let strokeSnapshot: NonogramState | null = null;

const difficultyLabel = computed(
  () => DIFFICULTY_OPTIONS.find((option) => option.id === difficulty.value)?.label ?? '简单',
);
const clues = computed(() => nonogramClues(state.value));
const progressCount = computed(() => nonogramFilledCorrect(state.value));
const mistakes = computed(() => nonogramMistakes(state.value));
const percent = computed(() =>
  progressCount.value.total === 0
    ? 0
    : Math.round((progressCount.value.filled / progressCount.value.total) * 100),
);
const boardStyle = computed(() => ({ '--nonogram-size': String(state.value.size) }));

/** 某行/列是否已与图案一致（线索变淡提示）。 */
function rowDone(row: number): boolean {
  const { size, solution, cells } = state.value;
  return Array.from({ length: size }, (_, col) => row * size + col).every(
    (index) => (solution[index] === 1) === (cells[index] === 1),
  );
}
function colDone(col: number): boolean {
  const { size, solution, cells } = state.value;
  return Array.from({ length: size }, (_, row) => row * size + col).every(
    (index) => (solution[index] === 1) === (cells[index] === 1),
  );
}

function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(pattern);
  }
}

function emitStatus(playing: boolean): void {
  emit('status', {
    score: percent.value,
    moves: state.value.moves,
    playing,
    difficulty: difficulty.value,
    label: started.value
      ? `${difficultyLabel.value} · 已涂对 ${progressCount.value.filled}/${progressCount.value.total} 格`
      : '涂出隐藏图案',
  });
}

function progressSnapshot(): { data: NonogramProgress; moves: number } | null {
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

function startGame(nextDifficulty: NonogramDifficulty, notify: boolean): void {
  if (winTimer) window.clearTimeout(winTimer);
  difficulty.value = nextDifficulty;
  state.value = createNonogramGame(Date.now() ^ (Math.random() * 0x100000000), nextDifficulty);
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
  if (winTimer) window.clearTimeout(winTimer);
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

function undo(): void {
  const previous = history.value[history.value.length - 1];
  if (!previous) return;
  if (winTimer) window.clearTimeout(winTimer);
  history.value = history.value.slice(0, -1);
  state.value = previous;
  overlay.value = false;
  soundEngine.playUndo();
  vibrate(6);
  emitStatus(true);
  persistProgress();
}

function switchMode(mode: NonogramMode): void {
  if (state.value.mode === mode) return;
  state.value = setNonogramMode(state.value, mode);
  soundEngine.playSelect();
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

function applyPaint(index: number): void {
  const result = paintNonogramCell(state.value, index, strokeValue);
  if (!result) return;
  state.value = result.state;
  if (result.correctFill) {
    soundEngine.playMerge('+');
    vibrate(8);
  }
  emitStatus(!state.value.won);
  persistProgress();
  if (state.value.won) onWon();
}

function cellFromPointer(event: PointerEvent): number | null {
  const el = cellsRef.value;
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  const size = state.value.size;
  const col = Math.floor(((event.clientX - rect.left) / rect.width) * size);
  const row = Math.floor(((event.clientY - rect.top) / rect.height) * size);
  if (row < 0 || row >= size || col < 0 || col >= size) return null;
  return row * size + col;
}

function onCellsPointerDown(event: PointerEvent): void {
  if (!started.value || overlay.value || state.value.won) return;
  const index = cellFromPointer(event);
  if (index === null) return;
  event.preventDefault();
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  strokePointerId = event.pointerId;
  strokeSnapshot = state.value;
  const current = state.value.cells[index]!;
  // 点已涂格擦除、点已叉格取消，否则按当前模式涂/叉；拖动连涂同一值。
  strokeValue =
    state.value.mode === 'fill' ? (current === 1 ? 0 : 1) : current === 2 ? 0 : 2;
  applyPaint(index);
}

function onCellsPointerMove(event: PointerEvent): void {
  if (event.pointerId !== strokePointerId) return;
  const index = cellFromPointer(event);
  if (index === null) return;
  applyPaint(index);
}

function onCellsPointerUp(event: PointerEvent): void {
  if (event.pointerId !== strokePointerId) return;
  strokePointerId = -1;
  // 一笔拖涂只占一步撤销。
  if (strokeSnapshot && strokeSnapshot !== state.value) {
    history.value = [...history.value, strokeSnapshot].slice(-ARCADE_PROGRESS_MAX_HISTORY);
    persistProgress();
  }
  strokeSnapshot = null;
}

function cellClass(index: number): Record<string, boolean> {
  const size = state.value.size;
  const row = Math.floor(index / size);
  const col = index % size;
  return {
    'is-filled': state.value.cells[index] === 1,
    'is-crossed': state.value.cells[index] === 2,
    'is-wrong': state.value.cells[index] === 1 && state.value.solution[index] === 0,
    'is-group-right': col % 5 === 4 && col !== size - 1,
    'is-group-bottom': row % 5 === 4 && row !== size - 1,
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
      score: percent.value,
      moves: state.value.moves,
      playing: true,
      label: `${difficultyLabel.value} · 已涂对 ${progressCount.value.filled}/${progressCount.value.total} 格`,
      elapsedSeconds: restoredProgress.elapsedSeconds,
      restored: true,
      difficulty: difficulty.value,
    });
  }
});

onBeforeUnmount(() => {
  if (winTimer) window.clearTimeout(winTimer);
});
</script>

<template>
  <div class="focus-arena-main game-arena">
    <div class="game-board-card" :class="{ 'is-setup': !started }">
      <div v-if="!started" class="sudoku-start">
        <div class="sudoku-start-brand">
          <div class="sudoku-start-copy">
            <p class="sudoku-start-kicker">益智游戏馆</p>
            <h2>数织涂画</h2>
            <p>按行列数字线索涂格，涂出隐藏图案。</p>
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
            <h2>数织涂画</h2>
            <p>{{ difficultyLabel }} · {{ state.size }}×{{ state.size }}</p>
          </div>
          <div class="sudoku-head-chips">
            <span class="game-best-chip">
              <ControlIconSvg name="target" :size="12" />
              已涂对 {{ progressCount.filled }}/{{ progressCount.total }}
            </span>
            <span v-if="mistakes > 0" class="game-best-chip">
              <ControlIconSvg name="sparkle" :size="12" />
              有 {{ mistakes }} 格涂错啦
            </span>
          </div>
        </div>

        <div class="game-board-stage">
          <div class="nonogram-wrap" :style="boardStyle">
            <div class="nonogram-corner" aria-hidden="true"></div>
            <div class="nonogram-col-clues" aria-hidden="true">
              <span
                v-for="(clue, col) in clues.cols"
                :key="col"
                class="nonogram-col-clue"
                :class="{ 'is-done': colDone(col) }"
              >
                <i v-for="(value, i) in clue" :key="i">{{ value }}</i>
              </span>
            </div>
            <div class="nonogram-row-clues" aria-hidden="true">
              <span
                v-for="(clue, row) in clues.rows"
                :key="row"
                class="nonogram-row-clue"
                :class="{ 'is-done': rowDone(row) }"
              >
                <i v-for="(value, i) in clue" :key="i">{{ value }}</i>
              </span>
            </div>
            <div
              ref="cellsRef"
              class="nonogram-cells"
              role="grid"
              aria-label="数织涂画棋盘"
              @pointerdown="onCellsPointerDown"
              @pointermove="onCellsPointerMove"
              @pointerup="onCellsPointerUp"
              @pointercancel="onCellsPointerUp"
            >
              <div
                v-for="(_, index) in state.size * state.size"
                :key="index"
                class="nonogram-cell"
                :class="cellClass(index)"
                role="gridcell"
                :data-cell="index"
                :aria-label="`第 ${Math.floor(index / state.size) + 1} 行第 ${(index % state.size) + 1} 列`"
              >
                <span v-if="state.cells[index] === 2" aria-hidden="true">✕</span>
              </div>
            </div>
          </div>
        </div>
        <p class="game-hint-line">
          {{ state.mode === 'fill' ? '涂格模式：点格涂色，可拖动连涂' : '打叉模式：标记确定不涂的格' }}
        </p>
      </template>

      <div v-if="overlay" class="game-overlay">
        <div class="game-overlay-card">
          <span class="game-overlay-icon">
            <ControlIconSvg name="trophy" :size="26" />
          </span>
          <h3 class="game-overlay-title">图案揭晓：{{ state.patternName }}！</h3>
          <div class="nonogram-reveal" :style="boardStyle" aria-hidden="true">
            <span
              v-for="(value, index) in state.solution"
              :key="index"
              :class="{ 'is-on': value === 1 }"
            ></span>
          </div>
          <p class="game-overlay-text">
            {{ difficultyLabel }} · 用了 {{ state.moves }} 步，成绩已记入游戏馆。
          </p>
          <div class="game-overlay-actions">
            <button class="btn-cosmic btn-gold" @click="startGame(difficulty, true)">再来一局</button>
            <button class="btn-soft" @click="changeDifficulty">换难度</button>
            <button class="btn-soft" @click="emit('leave')">返回大厅</button>
          </div>
        </div>
      </div>
    </div>
  </div>

  <footer v-if="started && !overlay" class="focus-bottom-dock game-dock">
    <div class="game-dock-inner">
      <div class="game-dock-side">
        <p class="game-dock-tip">{{ difficultyLabel }} · 涂错不判负，完成的行列会自动打叉</p>
        <div class="game-dock-actions">
          <button
            class="btn-soft"
            :class="{ 'is-mode-active': state.mode === 'fill' }"
            :aria-pressed="state.mode === 'fill'"
            @click="switchMode('fill')"
          >
            涂格
          </button>
          <button
            class="btn-soft"
            :class="{ 'is-mode-active': state.mode === 'cross' }"
            :aria-pressed="state.mode === 'cross'"
            @click="switchMode('cross')"
          >
            打叉
          </button>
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
