<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import ControlIconSvg, { type ControlIconId } from '@/components/common/ControlIconSvg.vue';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import {
  findSudokuConflicts,
  generateSudokuPuzzle,
  isSudokuPlacementValid,
  isSudokuSolved,
  type SudokuDifficulty,
  type SudokuGrid,
} from '@/core/games/sudoku';

const emit = defineEmits<{
  status: [payload: { score?: number; moves?: number; playing?: boolean }];
  result: [result: { won: boolean; moves?: number }];
  'new-game': [];
  leave: [];
}>();

const SETUP_GLYPH = [5, 0, 3, 0, 8, 0, 2, 0, 9] as const;

const DIFFICULTY_OPTIONS: readonly {
  id: SudokuDifficulty;
  label: string;
  clues: number;
  hint: string;
  icon: ControlIconId;
}[] = [
  { id: 'easy', label: '简单', clues: 38, hint: '适合刚认识数独', icon: 'sparkle' },
  { id: 'medium', label: '中等', clues: 32, hint: '开始需要推理', icon: 'target' },
  { id: 'hard', label: '困难', clues: 26, hint: '挑战唯一解', icon: 'flame' },
];

const difficulty = ref<SudokuDifficulty>('easy');
const started = ref(false);
const puzzle = ref<SudokuGrid>(new Array<number>(81).fill(0));
const solution = ref<SudokuGrid>(new Array<number>(81).fill(0));
const grid = ref<SudokuGrid>(new Array<number>(81).fill(0));
const notes = ref<Set<number>[]>(Array.from({ length: 81 }, () => new Set<number>()));
const selected = ref<number | null>(null);
const notesMode = ref(false);
const numberPadGrid = ref(false);
const hints = ref(3);
const moves = ref(0);
const overlay = ref(false);
const resultEmitted = ref(false);

const conflicts = computed(() => findSudokuConflicts(grid.value));
const difficultyLabel = computed(
  () => DIFFICULTY_OPTIONS.find((option) => option.id === difficulty.value)?.label ?? '简单',
);

function emitStatus(playing: boolean): void {
  emit('status', { moves: moves.value, playing });
}

function hasNotes(index: number): boolean {
  return (notes.value[index]?.size ?? 0) > 0;
}

function isNumberComplete(value: number): boolean {
  return grid.value.filter((cell) => cell === value).length >= 9;
}

function cellClass(index: number): Record<string, boolean> {
  const row = Math.floor(index / 9);
  const col = index % 9;
  const sameValue =
    selected.value !== null && grid.value[selected.value] !== 0 && grid.value[index] === grid.value[selected.value];

  return {
    'is-clue': puzzle.value[index] !== 0,
    'is-selected': selected.value === index,
    'is-conflict': conflicts.value.has(index),
    'is-same': sameValue,
    'box-right': col % 3 === 2 && col !== 8,
    'box-bottom': row % 3 === 2 && row !== 8,
  };
}

function selectCell(index: number): void {
  if (!started.value || overlay.value) return;
  selected.value = index;
  soundEngine.playSelect();
}

function finishIfSolved(): void {
  if (!isSudokuSolved(grid.value) || resultEmitted.value) return;
  resultEmitted.value = true;
  overlay.value = true;
  emitStatus(false);
  emit('result', { won: true, moves: moves.value });
}

function inputNumber(value: number): void {
  if (!started.value || overlay.value || selected.value === null) return;
  const index = selected.value;
  if (puzzle.value[index] !== 0) return;

  if (notesMode.value) {
    const nextNotes = new Set(notes.value[index]);
    if (nextNotes.has(value)) nextNotes.delete(value);
    else nextNotes.add(value);
    notes.value[index] = nextNotes;
    moves.value += 1;
    soundEngine.playSelect();
    emitStatus(true);
    return;
  }

  const current = grid.value[index] ?? 0;
  grid.value[index] = current === value ? 0 : value;
  notes.value[index] = new Set<number>();
  moves.value += 1;
  if (grid.value[index] !== 0 && !isSudokuPlacementValid(grid.value, index, grid.value[index]!)) {
    soundEngine.playWrong();
  } else {
    soundEngine.playSelect();
  }
  emitStatus(true);
  finishIfSolved();
}

function eraseCell(): void {
  if (!started.value || overlay.value || selected.value === null) return;
  const index = selected.value;
  if (puzzle.value[index] !== 0) return;
  if (grid.value[index] === 0 && notes.value[index]!.size === 0) return;

  grid.value[index] = 0;
  notes.value[index] = new Set<number>();
  moves.value += 1;
  soundEngine.playUndo();
  emitStatus(true);
}

function useHint(): void {
  if (!started.value || overlay.value || hints.value <= 0) return;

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
  emitStatus(true);
  finishIfSolved();
}

function startPuzzle(nextDifficulty: SudokuDifficulty, notify: boolean): void {
  difficulty.value = nextDifficulty;
  const next = generateSudokuPuzzle(Date.now(), nextDifficulty);
  puzzle.value = [...next.puzzle];
  solution.value = [...next.solution];
  grid.value = [...next.puzzle];
  notes.value = Array.from({ length: 81 }, () => new Set<number>());
  selected.value = null;
  notesMode.value = false;
  hints.value = 3;
  moves.value = 0;
  overlay.value = false;
  resultEmitted.value = false;
  started.value = true;
  if (notify) emit('new-game');
  emitStatus(true);
}

function changeDifficulty(): void {
  started.value = false;
  overlay.value = false;
  selected.value = null;
  notesMode.value = false;
  moves.value = 0;
  soundEngine.playUndo();
  emitStatus(false);
}

function handleKey(event: KeyboardEvent): void {
  if (!started.value || overlay.value) return;
  if (event.key >= '1' && event.key <= '9') {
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
}

defineExpose({ restart: () => startPuzzle(difficulty.value, false) });

onMounted(() => {
  window.addEventListener('keydown', handleKey);
  emitStatus(false);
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
            <p>三个难度都保证只有一个答案，先从简单开始也可以。</p>
          </div>
        </div>

        <div class="sudoku-difficulty-grid" role="group" aria-label="选择难度">
          <button
            v-for="option in DIFFICULTY_OPTIONS"
            :key="option.id"
            class="sudoku-difficulty-card"
            :class="`difficulty-${option.id}`"
            @click="startPuzzle(option.id, true)"
          >
            <span class="sudoku-difficulty-icon" aria-hidden="true">
              <ControlIconSvg :name="option.icon" :size="18" />
            </span>
            <span class="sudoku-difficulty-body">
              <strong>{{ option.label }}</strong>
              <em>{{ option.hint }}</em>
            </span>
            <span class="sudoku-difficulty-clues">
              <b>{{ option.clues }}</b>
              <i>提示数</i>
            </span>
            <ControlIconSvg class="sudoku-difficulty-arrow" name="chevron-right" :size="16" />
          </button>
        </div>
      </div>

      <template v-else>
        <div class="game-board-head">
          <div>
            <h2>数独</h2>
            <p>{{ difficultyLabel }} · 每行每列每宫不重复</p>
          </div>
          <span class="game-best-chip">
            <ControlIconSvg name="lightbulb" :size="12" />
            剩余提示 {{ hints }}
          </span>
        </div>

        <div class="game-board-stage">
          <div class="sudoku-board" role="grid" aria-label="数独棋盘">
            <button
              v-for="(value, index) in grid"
              :key="index"
              class="sudoku-cell"
              :class="cellClass(index)"
              role="gridcell"
              :aria-label="`第 ${Math.floor(index / 9) + 1} 行第 ${(index % 9) + 1} 列`"
              @click="selectCell(index)"
            >
              <span v-if="value" class="sudoku-value">{{ value }}</span>
              <span v-else-if="hasNotes(index)" class="sudoku-notes">
                <i v-for="note in 9" :key="note">{{ notes[index]?.has(note) ? note : '' }}</i>
              </span>
            </button>
          </div>
        </div>
        <p class="game-hint-line">
          {{ notesMode ? '笔记模式：在格子里记录候选数字' : '选中格子后填数，冲突的数字会标红' }}
        </p>
      </template>

      <div v-if="overlay" class="game-overlay">
        <div class="game-overlay-card">
          <span class="game-overlay-icon">
            <ControlIconSvg name="trophy" :size="26" />
          </span>
          <h3 class="game-overlay-title">九宫格完成！</h3>
          <p class="game-overlay-text">{{ difficultyLabel }}难度 · 用时 {{ moves }} 步填完，成绩已记录到游戏馆。</p>
          <div class="game-overlay-actions">
            <button class="btn-cosmic btn-gold" @click="startPuzzle(difficulty, true)">再来一局</button>
            <button class="btn-soft" @click="emit('leave')">返回大厅</button>
          </div>
        </div>
      </div>
    </div>
  </div>

  <footer v-if="started" class="focus-bottom-dock game-dock">
    <div class="game-dock-inner sudoku-dock-inner">
      <div class="sudoku-numbers" :class="{ 'is-grid': numberPadGrid }" role="group" aria-label="数字键盘">
        <button
          v-for="number in 9"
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
          九宫格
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
        <button class="btn-soft" @click="changeDifficulty">
          <ControlIconSvg name="refresh" :size="14" />
          难度
        </button>
      </div>
    </div>
  </footer>
</template>
