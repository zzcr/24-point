<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import ControlIconSvg, { type ControlIconId } from '@/components/common/ControlIconSvg.vue';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { useArcadeProgress } from '@/composables/useArcadeProgress';
import { useArcadeConfirm } from '@/composables/useArcadeConfirm';
import type { ArcadeDifficulty } from '@/core/games/types';
import ArcadeConfirmDialog from '../ArcadeConfirmDialog.vue';
import { validateSudokuProgress, type SudokuProgress } from '@/core/games/arcadeProgress';
import {
  findSudokuConflicts,
  generateDistinctSudokuPuzzle,
  getSudokuLevelLabel,
  getSudokuRunClueTarget,
  isSudokuPlacementValid,
  isSudokuSolved,
  SUDOKU_RUN_LENGTH,
  type SudokuDifficulty,
  type SudokuGrid,
} from '@/core/games/sudoku';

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

const SETUP_GLYPH = [5, 0, 3, 0, 8, 0, 2, 0, 9] as const;

const DIFFICULTY_OPTIONS: readonly {
  id: SudokuDifficulty;
  label: string;
  sizeLabel: string;
  hint: string;
  icon: ControlIconId;
}[] = [
  { id: 'easy', label: '简单', sizeLabel: '4×4', hint: '5 道赛题由易到难，可跳过', icon: 'sparkle' },
  { id: 'medium', label: '中等', sizeLabel: '6×6', hint: '5 道赛题由易到难，可跳过', icon: 'target' },
  { id: 'hard', label: '困难', sizeLabel: '9×9', hint: '5 道赛题由易到难，可跳过', icon: 'flame' },
];

type OverlayMode = 'none' | 'level' | 'run';

// 单局进度持久化：进局先读档，恢复系列进度与当前题面/笔记/提示/计时。
const confirm = useArcadeConfirm();
const progress = useArcadeProgress<SudokuProgress>('sudoku', validateSudokuProgress);
const restoredProgress = progress.restored;
const restoredData = restoredProgress?.data;

const difficulty = ref<SudokuDifficulty>(restoredData?.difficulty ?? 'easy');
const boardSize = ref(restoredData?.boardSize ?? 4);
const boxRows = ref(restoredData?.boxRows ?? 2);
const boxCols = ref(restoredData?.boxCols ?? 2);
const started = ref(restoredData !== undefined);
const puzzle = ref<SudokuGrid>(restoredData ? [...restoredData.puzzle] : new Array<number>(16).fill(0));
const solution = ref<SudokuGrid>(
  restoredData ? [...restoredData.solution] : new Array<number>(16).fill(0),
);
const grid = ref<SudokuGrid>(restoredData ? [...restoredData.grid] : new Array<number>(16).fill(0));
const notes = ref<Set<number>[]>(
  restoredData
    ? restoredData.notes.map((cellNotes) => new Set(cellNotes))
    : Array.from({ length: 16 }, () => new Set<number>()),
);
const selected = ref<number | null>(null);
const notesMode = ref(false);
const numberPadGrid = ref(false);
const hints = ref(restoredData?.hints ?? 3);
const moves = ref(restoredData?.moves ?? 0);
const overlayMode = ref<OverlayMode>(restoredData?.overlayMode ?? 'none');
const resultEmitted = ref(restoredData?.resultEmitted ?? false);
const levelIndex = ref(restoredData?.levelIndex ?? 0);
const solvedCount = ref(restoredData?.solvedCount ?? 0);
const skippedCount = ref(restoredData?.skippedCount ?? 0);

const conflicts = computed(() => findSudokuConflicts(grid.value));
const difficultyLabel = computed(
  () => DIFFICULTY_OPTIONS.find((option) => option.id === difficulty.value)?.label ?? '简单',
);
const sizeLabel = computed(() => `${boardSize.value}×${boardSize.value}`);
const levelLabel = computed(() => getSudokuLevelLabel(levelIndex.value));
const progressLabel = computed(() => `第 ${levelIndex.value + 1}/${SUDOKU_RUN_LENGTH} 题`);
const numberValues = computed(() => Array.from({ length: boardSize.value }, (_, index) => index + 1));
const padGridCols = computed(() => Math.ceil(Math.sqrt(boardSize.value)));
const noteCols = computed(() => (boardSize.value === 6 ? 3 : Math.ceil(Math.sqrt(boardSize.value))));
const boardStyle = computed(() => ({
  '--sudoku-size': String(boardSize.value),
}));
const notesStyle = computed(() => ({
  '--sudoku-note-cols': String(noteCols.value),
}));
const numbersStyle = computed(() => ({
  '--sudoku-pad-cols': String(boardSize.value),
  '--sudoku-pad-grid-cols': String(padGridCols.value),
}));
const overlayOpen = computed(() => overlayMode.value !== 'none');

function emitStatus(playing: boolean): void {
  emit('status', {
    moves: moves.value,
    playing,
    difficulty: difficulty.value,
    label: started.value ? `赛题 ${levelIndex.value + 1}/${SUDOKU_RUN_LENGTH}` : '填满棋盘',
  });
}

function hasNotes(index: number): boolean {
  return (notes.value[index]?.size ?? 0) > 0;
}

function isNumberComplete(value: number): boolean {
  return grid.value.filter((cell) => cell === value).length >= boardSize.value;
}

function cellClass(index: number): Record<string, boolean> {
  const size = boardSize.value;
  const row = Math.floor(index / size);
  const col = index % size;
  const sameValue =
    selected.value !== null && grid.value[selected.value] !== 0 && grid.value[index] === grid.value[selected.value];

  return {
    'is-clue': puzzle.value[index] !== 0,
    'is-selected': selected.value === index,
    'is-conflict': conflicts.value.has(index),
    'is-same': sameValue,
    'box-right': (col + 1) % boxCols.value === 0 && col !== size - 1,
    'box-bottom': (row + 1) % boxRows.value === 0 && row !== size - 1,
    'edge-right': col === size - 1,
    'edge-bottom': row === size - 1,
  };
}

function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(pattern);
  }
}

function selectCell(index: number): void {
  if (!started.value || overlayOpen.value) return;
  selected.value = index;
  soundEngine.playSelect();
}

function progressSnapshot(): { data: SudokuProgress; moves: number } | null {
  // 未开局或系列已结束不存档，刷新不复活旧局。
  if (!started.value || overlayMode.value === 'run') return null;
  return {
    data: {
      difficulty: difficulty.value,
      levelIndex: levelIndex.value,
      solvedCount: solvedCount.value,
      skippedCount: skippedCount.value,
      boardSize: boardSize.value,
      boxRows: boxRows.value,
      boxCols: boxCols.value,
      puzzle: [...puzzle.value],
      solution: [...solution.value],
      grid: [...grid.value],
      notes: notes.value.map((cellNotes) => [...cellNotes].sort((a, b) => a - b)),
      hints: hints.value,
      moves: moves.value,
      resultEmitted: resultEmitted.value,
      overlayMode: overlayMode.value === 'level' ? 'level' : 'none',
    },
    moves: moves.value,
  };
}

function persistProgress(): void {
  const snapshot = progressSnapshot();
  if (snapshot) progress.save(snapshot.data, snapshot.moves);
  else progress.clear();
}

progress.bindSnapshot(progressSnapshot);

function loadLevel(nextDifficulty: SudokuDifficulty, nextLevel: number, notify: boolean): void {
  difficulty.value = nextDifficulty;
  levelIndex.value = nextLevel;
  const clueTarget = getSudokuRunClueTarget(nextDifficulty, nextLevel);
  const previous = started.value ? puzzle.value : null;
  const next = generateDistinctSudokuPuzzle(nextDifficulty, previous, 8, clueTarget);
  const cellCount = next.size * next.size;
  boardSize.value = next.size;
  boxRows.value = next.boxRows;
  boxCols.value = next.boxCols;
  puzzle.value = [...next.puzzle];
  solution.value = [...next.solution];
  grid.value = [...next.puzzle];
  notes.value = Array.from({ length: cellCount }, () => new Set<number>());
  selected.value = null;
  notesMode.value = false;
  numberPadGrid.value = false;
  hints.value = 3;
  moves.value = 0;
  overlayMode.value = 'none';
  resultEmitted.value = false;
  started.value = true;
  if (notify) emit('new-game');
  emitStatus(true);
  // 新题一开局就落盘，系列进度刷新不丢（计时已随 new-game 归零）。
  persistProgress();
}

function startRun(nextDifficulty: SudokuDifficulty, notify: boolean): void {
  solvedCount.value = 0;
  skippedCount.value = 0;
  loadLevel(nextDifficulty, 0, notify);
}

function advanceToNextLevel(): void {
  if (levelIndex.value >= SUDOKU_RUN_LENGTH - 1) {
    overlayMode.value = 'run';
    progress.clear();
    emitStatus(false);
    return;
  }
  loadLevel(difficulty.value, levelIndex.value + 1, true);
}

function finishIfSolved(): void {
  if (!isSudokuSolved(grid.value) || resultEmitted.value) return;
  resultEmitted.value = true;
  solvedCount.value += 1;
  emitStatus(false);
  emit('result', { won: true, moves: moves.value, difficulty: difficulty.value });
  if (levelIndex.value >= SUDOKU_RUN_LENGTH - 1) {
    overlayMode.value = 'run';
    progress.clear();
    return;
  }
  overlayMode.value = 'level';
}

function skipCurrent(): void {
  if (!started.value || overlayOpen.value) return;
  skippedCount.value += 1;
  soundEngine.playUndo();
  if (levelIndex.value >= SUDOKU_RUN_LENGTH - 1) {
    overlayMode.value = 'run';
    progress.clear();
    emitStatus(false);
    return;
  }
  loadLevel(difficulty.value, levelIndex.value + 1, true);
}

function inputNumber(value: number): void {
  if (!started.value || overlayOpen.value || selected.value === null) return;
  if (value < 1 || value > boardSize.value) return;
  const index = selected.value;
  if (puzzle.value[index] !== 0) return;

  if (notesMode.value) {
    const nextNotes = new Set(notes.value[index]);
    if (nextNotes.has(value)) nextNotes.delete(value);
    else nextNotes.add(value);
    notes.value[index] = nextNotes;
    moves.value += 1;
    soundEngine.playSelect();
    persistProgress();
    emitStatus(true);
    return;
  }

  const current = grid.value[index] ?? 0;
  grid.value[index] = current === value ? 0 : value;
  notes.value[index] = new Set<number>();
  moves.value += 1;
  if (grid.value[index] !== 0 && !isSudokuPlacementValid(grid.value, index, grid.value[index]!)) {
    soundEngine.playWrong();
    vibrate([10, 30, 10]);
  } else {
    soundEngine.playSelect();
    vibrate(5);
  }
  emitStatus(true);
  finishIfSolved();
  persistProgress();
}

function eraseCell(): void {
  if (!started.value || overlayOpen.value || selected.value === null) return;
  const index = selected.value;
  if (puzzle.value[index] !== 0) return;
  if (grid.value[index] === 0 && notes.value[index]!.size === 0) return;

  grid.value[index] = 0;
  notes.value[index] = new Set<number>();
  moves.value += 1;
  soundEngine.playUndo();
  persistProgress();
  emitStatus(true);
}

function useHint(): void {
  if (!started.value || overlayOpen.value || hints.value <= 0) return;

  let target = -1;
  if (selected.value !== null && grid.value[selected.value] !== solution.value[selected.value]) {
    target = selected.value;
  }
  if (target === -1) {
    target = grid.value.findIndex((value, index) => value !== solution.value[index]);
  }
  if (target === -1) return;

  grid.value[target] = solution.value[target]!;
  notes.value[target] = new Set<number>();
  hints.value -= 1;
  moves.value += 1;
  soundEngine.playMerge('+');
  vibrate(8);
  emitStatus(true);
  finishIfSolved();
  persistProgress();
}

function changeDifficulty(): void {
  // 换难度即弃当前系列，清存档。
  progress.clear();
  started.value = false;
  overlayMode.value = 'none';
  selected.value = null;
  notesMode.value = false;
  numberPadGrid.value = false;
  moves.value = 0;
  levelIndex.value = 0;
  solvedCount.value = 0;
  skippedCount.value = 0;
  soundEngine.playUndo();
  emitStatus(false);
}

function handleKey(event: KeyboardEvent): void {
  if (!started.value || overlayOpen.value) return;
  if (event.key >= '1' && event.key <= String(boardSize.value)) {
    event.preventDefault();
    inputNumber(Number(event.key));
    return;
  }
  if (event.key === 'Backspace' || event.key === 'Delete' || event.key === '0') {
    event.preventDefault();
    eraseCell();
    return;
  }
  if (event.key === 'n' || event.key === 'N') {
    notesMode.value = !notesMode.value;
  }
  if (event.key === 'h' || event.key === 'H') {
    useHint();
  }
  if (event.key === 's' || event.key === 'S') {
    event.preventDefault();
    skipCurrent();
  }
}


// 防误触：有进度时重开/换难度先确认，没进度直接执行。
function askRestart(): void {
  confirm.ask(
    { title: '重新开始这一局？', text: '现在的进度会清掉，从头开始这一局。', confirmLabel: '重新开始' },
    moves.value > 0 || solvedCount.value > 0 || skippedCount.value > 0,
    () => restart(),
  );
}

function askChangeDifficulty(): void {
  confirm.ask(
    { title: '换个难度？', text: '现在的进度会清掉，回到难度选择。', confirmLabel: '换难度' },
    moves.value > 0 || solvedCount.value > 0 || skippedCount.value > 0,
    () => changeDifficulty(),
  );
}

// 顶栏/dock 重开语义统一为重开当前题（不清系列进度）；整轮重开只在结算页。
function restart(): void {
  if (!started.value) {
    startRun(difficulty.value, true);
    return;
  }
  grid.value = [...puzzle.value];
  notes.value = Array.from({ length: puzzle.value.length }, () => new Set<number>());
  selected.value = null;
  hints.value = 3;
  moves.value = 0;
  overlayMode.value = 'none';
  resultEmitted.value = false;
  soundEngine.playUndo();
  emit('new-game');
  emitStatus(true);
  persistProgress();
}

defineExpose({ restart });

onMounted(() => {
  window.addEventListener('keydown', handleKey);
  if (restoredProgress) {
    emit('status', {
      moves: moves.value,
      playing: overlayMode.value === 'none',
      label: `赛题 ${levelIndex.value + 1}/${SUDOKU_RUN_LENGTH}`,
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
});
</script>

<template>
  <div class="focus-arena-main game-arena">
    <div class="game-board-card" :class="{ 'is-setup': !started }">
      <div v-if="!started" class="sudoku-start">
        <div class="sudoku-start-brand">
          <div class="sudoku-start-glyph" aria-hidden="true">
            <span
              v-for="(value, index) in SETUP_GLYPH"
              :key="index"
              class="sudoku-start-glyph-cell"
              :class="{ 'is-filled': value > 0 }"
            >
              {{ value || '' }}
            </span>
          </div>
          <div class="sudoku-start-copy">
            <p class="sudoku-start-kicker">益智游戏馆</p>
            <h2>数独</h2>
            <p>选尺寸后进入 5 道赛题，由易到难；卡住了可以跳过。</p>
          </div>
        </div>

        <div class="sudoku-difficulty-grid" role="group" aria-label="选择难度">
          <button
            v-for="option in DIFFICULTY_OPTIONS"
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
            <h2>数独赛题</h2>
            <p>{{ difficultyLabel }} · {{ sizeLabel }} · {{ progressLabel }} · {{ levelLabel }}</p>
          </div>
          <div class="sudoku-head-chips">
            <span class="game-best-chip">
              <ControlIconSvg name="target" :size="12" />
              {{ progressLabel }}
            </span>
            <span class="game-best-chip">
              <ControlIconSvg name="lightbulb" :size="12" />
              提示 {{ hints }}
            </span>
          </div>
        </div>

        <div class="game-board-stage">
          <div class="sudoku-board" role="grid" aria-label="数独棋盘" :style="boardStyle">
            <button
              v-for="(value, index) in grid"
              :key="index"
              class="sudoku-cell"
              :class="cellClass(index)"
              role="gridcell"
              :aria-label="`第 ${Math.floor(index / boardSize) + 1} 行第 ${(index % boardSize) + 1} 列`"
              @click="selectCell(index)"
            >
              <span v-if="value" class="sudoku-value">{{ value }}</span>
              <span v-else-if="hasNotes(index)" class="sudoku-notes" :style="notesStyle">
                <i v-for="note in numberValues" :key="note">{{ notes[index]?.has(note) ? note : '' }}</i>
              </span>
            </button>
          </div>
        </div>
        <p class="game-hint-line">
          {{ notesMode ? '笔记模式：在格子里记录候选数字' : `本关${levelLabel} · 选中格子后填数，也可跳过进入下一题` }}
        </p>
      </template>

      <div v-if="overlayMode === 'level'" class="game-overlay">
        <div class="game-overlay-card">
          <span class="game-overlay-icon">
            <ControlIconSvg name="sparkle" :size="26" />
          </span>
          <h3 class="game-overlay-title">第 {{ levelIndex + 1 }} 题完成！</h3>
          <p class="game-overlay-text">
            {{ difficultyLabel }} · {{ sizeLabel }} · 用了 {{ moves }} 步。下一题会更难一点。
          </p>
          <div class="game-overlay-actions">
            <button class="btn-cosmic btn-gold" @click="advanceToNextLevel">下一题</button>
            <button class="btn-soft" @click="changeDifficulty">换难度</button>
          </div>
        </div>
      </div>

      <div v-else-if="overlayMode === 'run'" class="game-overlay">
        <div class="game-overlay-card">
          <span class="game-overlay-icon">
            <ControlIconSvg name="trophy" :size="26" />
          </span>
          <h3 class="game-overlay-title">本轮赛题完成！</h3>
          <p class="game-overlay-text">
            {{ difficultyLabel }} {{ sizeLabel }} · 答对 {{ solvedCount }} 题 · 跳过 {{ skippedCount }} 题
          </p>
          <div class="game-overlay-actions">
            <button class="btn-cosmic btn-gold" @click="startRun(difficulty, true)">再来一轮</button>
            <button class="btn-soft" @click="emit('leave')">返回大厅</button>
          </div>
        </div>
      </div>
    </div>
  </div>

  <footer v-if="started && !overlayOpen" class="focus-bottom-dock game-dock">
    <div class="game-dock-inner sudoku-dock-inner">
      <div
        class="sudoku-numbers"
        :class="{ 'is-grid': numberPadGrid }"
        role="group"
        aria-label="数字键盘"
        :style="numbersStyle"
      >
        <button
          v-for="number in numberValues"
          :key="number"
          class="sudoku-number-btn"
          :class="{ 'is-used': isNumberComplete(number) }"
          @click="inputNumber(number)"
        >
          {{ number }}
        </button>
      </div>
      <div class="sudoku-actions">
        <button
          class="btn-soft"
          :class="{ active: numberPadGrid }"
          :aria-pressed="numberPadGrid"
          @click="numberPadGrid = !numberPadGrid"
        >
          <ControlIconSvg name="grid-3" :size="14" />
          宫格
        </button>
        <button class="btn-soft" :class="{ active: notesMode }" @click="notesMode = !notesMode">
          <ControlIconSvg name="book" :size="14" />
          笔记
        </button>
        <button class="btn-soft" @click="eraseCell">
          <ControlIconSvg name="trash" :size="14" />
          擦除
        </button>
        <button class="btn-soft" :disabled="hints <= 0" @click="useHint">
          <ControlIconSvg name="lightbulb" :size="14" />
          提示 {{ hints }}
        </button>
        <button class="btn-soft" @click="skipCurrent">
          <ControlIconSvg name="chevron-right" :size="14" />
          跳过
        </button>
        <button class="btn-soft" @click="askRestart">
          <ControlIconSvg name="refresh" :size="14" />
          重开
        </button>
        <button class="btn-soft" @click="askChangeDifficulty">
          <ControlIconSvg name="grid-3" :size="14" />
          难度
        </button>
      </div>
    </div>
  </footer>
  <ArcadeConfirmDialog :request="confirm.pending.value" @confirm="confirm.confirm" @cancel="confirm.cancel" />
</template>
