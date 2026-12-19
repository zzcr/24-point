import { createSeededRandom } from './random';

export type SudokuDifficulty = 'easy' | 'medium' | 'hard';
export type SudokuGrid = number[];

export interface SudokuShape {
  size: number;
  boxRows: number;
  boxCols: number;
  clueTarget: number;
}

export interface SudokuPuzzle {
  puzzle: SudokuGrid;
  solution: SudokuGrid;
  difficulty: SudokuDifficulty;
  size: number;
  boxRows: number;
  boxCols: number;
}

/** 三档难度对应循序渐进的棋盘：4×4 → 6×6 → 9×9。 */
export const SUDOKU_SHAPE_BY_DIFFICULTY: Record<SudokuDifficulty, SudokuShape> = {
  easy: { size: 4, boxRows: 2, boxCols: 2, clueTarget: 10 },
  medium: { size: 6, boxRows: 2, boxCols: 3, clueTarget: 18 },
  hard: { size: 9, boxRows: 3, boxCols: 3, clueTarget: 28 },
};

/** 同尺寸赛题轮长度；线索目标从多到少（由易到难）。 */
export const SUDOKU_RUN_LENGTH = 5;

export const SUDOKU_RUN_CLUE_TARGETS: Record<SudokuDifficulty, readonly number[]> = {
  easy: [12, 11, 10, 9, 8],
  medium: [24, 21, 18, 16, 14],
  hard: [40, 34, 30, 28, 24],
};

export function getSudokuShape(difficulty: SudokuDifficulty): SudokuShape {
  return SUDOKU_SHAPE_BY_DIFFICULTY[difficulty];
}

export function getSudokuRunClueTarget(difficulty: SudokuDifficulty, levelIndex: number): number {
  const targets = SUDOKU_RUN_CLUE_TARGETS[difficulty];
  const index = Math.min(Math.max(levelIndex, 0), targets.length - 1);
  return targets[index]!;
}

export function getSudokuLevelLabel(levelIndex: number, total = SUDOKU_RUN_LENGTH): string {
  const ratio = levelIndex / Math.max(total - 1, 1);
  if (ratio <= 0.25) return '偏易';
  if (ratio <= 0.5) return '适中';
  if (ratio <= 0.75) return '偏难';
  return '挑战';
}

let sudokuSeedSalt = 0;

/** 混合时间与计数器，避免连点同一毫秒时种子撞车。 */
export function createSudokuSeed(now = Date.now(), entropy = Math.random()): number {
  sudokuSeedSalt = (sudokuSeedSalt + 1) >>> 0;
  return (Math.imul(sudokuSeedSalt, 0x9e3779b9) ^ now ^ Math.floor(entropy * 0x100000000)) >>> 0;
}

export function sameSudokuGrid(left: SudokuGrid, right: SudokuGrid): boolean {
  if (left.length !== right.length) return false;
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) return false;
  }
  return true;
}

/** 按难度随机出题；若提供上一局盘面，尽量避开立刻重复。 */
export function generateDistinctSudokuPuzzle(
  difficulty: SudokuDifficulty,
  previous: SudokuGrid | null = null,
  maxAttempts = 8,
  clueTarget?: number,
): SudokuPuzzle {
  const target = clueTarget ?? getSudokuShape(difficulty).clueTarget;
  let puzzle = generateSudokuPuzzle(createSudokuSeed(), difficulty, target);
  for (let attempt = 1; attempt < maxAttempts; attempt += 1) {
    if (!previous || !sameSudokuGrid(puzzle.puzzle, previous)) return puzzle;
    puzzle = generateSudokuPuzzle(createSudokuSeed(), difficulty, target);
  }
  return puzzle;
}

export function resolveSudokuShape(grid: SudokuGrid): Pick<SudokuShape, 'size' | 'boxRows' | 'boxCols'> {
  const size = Math.round(Math.sqrt(grid.length));
  if (size * size !== grid.length) {
    throw new Error(`Invalid sudoku grid length: ${grid.length}`);
  }
  if (size === 4) return { size: 4, boxRows: 2, boxCols: 2 };
  if (size === 6) return { size: 6, boxRows: 2, boxCols: 3 };
  if (size === 9) return { size: 9, boxRows: 3, boxCols: 3 };
  throw new Error(`Unsupported sudoku size: ${size}`);
}

function rowOf(index: number, size: number): number {
  return Math.floor(index / size);
}

function colOf(index: number, size: number): number {
  return index % size;
}

function boxOf(index: number, size: number, boxRows: number, boxCols: number): number {
  const row = rowOf(index, size);
  const col = colOf(index, size);
  const boxesPerRow = size / boxCols;
  return Math.floor(row / boxRows) * boxesPerRow + Math.floor(col / boxCols);
}

function buildSolution(
  rng: ReturnType<typeof createSeededRandom>,
  shape: Pick<SudokuShape, 'size' | 'boxRows' | 'boxCols'>,
): SudokuGrid {
  const { size, boxRows, boxCols } = shape;
  const cellCount = size * size;
  const grid = new Array<number>(cellCount).fill(0);
  const rows = new Array<number>(size).fill(0);
  const cols = new Array<number>(size).fill(0);
  const boxes = new Array<number>(size).fill(0);
  const values = Array.from({ length: size }, (_, index) => index + 1);

  function canPlace(index: number, value: number): boolean {
    const bit = 1 << value;
    return (
      (rows[rowOf(index, size)]! & bit) === 0 &&
      (cols[colOf(index, size)]! & bit) === 0 &&
      (boxes[boxOf(index, size, boxRows, boxCols)]! & bit) === 0
    );
  }

  function place(index: number, value: number): void {
    const bit = 1 << value;
    grid[index] = value;
    rows[rowOf(index, size)]! |= bit;
    cols[colOf(index, size)]! |= bit;
    boxes[boxOf(index, size, boxRows, boxCols)]! |= bit;
  }

  function remove(index: number, value: number): void {
    const bit = 1 << value;
    grid[index] = 0;
    rows[rowOf(index, size)]! &= ~bit;
    cols[colOf(index, size)]! &= ~bit;
    boxes[boxOf(index, size, boxRows, boxCols)]! &= ~bit;
  }

  function fill(position: number): boolean {
    if (position === cellCount) return true;
    for (const value of rng.shuffle([...values])) {
      if (!canPlace(position, value)) continue;
      place(position, value);
      if (fill(position + 1)) return true;
      remove(position, value);
    }
    return false;
  }

  fill(0);
  return grid;
}

/** 统计解的数量，达到 limit 后提前返回，用于唯一解校验。 */
export function countSudokuSolutions(grid: SudokuGrid, limit = 2): number {
  const { size, boxRows, boxCols } = resolveSudokuShape(grid);
  const cellCount = size * size;
  const working = [...grid];
  const rows = new Array<number>(size).fill(0);
  const cols = new Array<number>(size).fill(0);
  const boxes = new Array<number>(size).fill(0);

  for (let index = 0; index < cellCount; index += 1) {
    const value = working[index]!;
    if (value === 0) continue;
    const bit = 1 << value;
    const row = rowOf(index, size);
    const col = colOf(index, size);
    const box = boxOf(index, size, boxRows, boxCols);
    if (rows[row]! & bit || cols[col]! & bit || boxes[box]! & bit) return 0;
    rows[row]! |= bit;
    cols[col]! |= bit;
    boxes[box]! |= bit;
  }

  let count = 0;

  function search(): boolean {
    let bestIndex = -1;
    let bestMask = 0;
    let bestCount = size + 1;

    for (let index = 0; index < cellCount; index += 1) {
      if (working[index] !== 0) continue;
      const occupied =
        rows[rowOf(index, size)]! | cols[colOf(index, size)]! | boxes[boxOf(index, size, boxRows, boxCols)]!;
      let candidates = 0;
      let candidateCount = 0;
      for (let value = 1; value <= size; value += 1) {
        if ((occupied & (1 << value)) === 0) {
          candidates |= 1 << value;
          candidateCount += 1;
        }
      }
      if (candidateCount === 0) return false;
      if (candidateCount < bestCount) {
        bestIndex = index;
        bestMask = candidates;
        bestCount = candidateCount;
        if (candidateCount === 1) break;
      }
    }

    if (bestIndex === -1) {
      count += 1;
      return count >= limit;
    }

    const row = rowOf(bestIndex, size);
    const col = colOf(bestIndex, size);
    const box = boxOf(bestIndex, size, boxRows, boxCols);

    for (let value = 1; value <= size; value += 1) {
      const bit = 1 << value;
      if ((bestMask & bit) === 0) continue;
      working[bestIndex] = value;
      rows[row]! |= bit;
      cols[col]! |= bit;
      boxes[box]! |= bit;
      if (search()) return true;
      working[bestIndex] = 0;
      rows[row]! &= ~bit;
      cols[col]! &= ~bit;
      boxes[box]! &= ~bit;
    }

    return false;
  }

  search();
  return count;
}

export function generateSudokuPuzzle(
  seed: number,
  difficulty: SudokuDifficulty = 'easy',
  clueTarget = getSudokuShape(difficulty).clueTarget,
): SudokuPuzzle {
  const shape = getSudokuShape(difficulty);
  const { size, boxRows, boxCols } = shape;
  const cellCount = size * size;
  const rng = createSeededRandom(seed);
  const solution = buildSolution(rng, shape);
  const puzzle = [...solution];
  const order = rng.shuffle(Array.from({ length: cellCount }, (_, index) => index));
  let clues = cellCount;
  const target = Math.min(Math.max(clueTarget, size), cellCount - 1);

  for (const index of order) {
    if (clues <= target) break;
    const backup = puzzle[index]!;
    puzzle[index] = 0;
    if (countSudokuSolutions(puzzle, 2) === 1) {
      clues -= 1;
    } else {
      puzzle[index] = backup;
    }
  }

  return { puzzle, solution, difficulty, size, boxRows, boxCols };
}

export function findSudokuConflicts(grid: SudokuGrid): Set<number> {
  const { size, boxRows, boxCols } = resolveSudokuShape(grid);
  const conflicts = new Set<number>();
  const groups: number[][] = [];
  const boxesPerRow = size / boxCols;

  for (let row = 0; row < size; row += 1) {
    groups.push(Array.from({ length: size }, (_, col) => row * size + col));
  }
  for (let col = 0; col < size; col += 1) {
    groups.push(Array.from({ length: size }, (_, row) => row * size + col));
  }
  for (let box = 0; box < size; box += 1) {
    const startRow = Math.floor(box / boxesPerRow) * boxRows;
    const startCol = (box % boxesPerRow) * boxCols;
    groups.push(
      Array.from({ length: size }, (_, offset) => {
        const row = startRow + Math.floor(offset / boxCols);
        const col = startCol + (offset % boxCols);
        return row * size + col;
      }),
    );
  }

  for (const group of groups) {
    const byValue = new Map<number, number[]>();
    for (const index of group) {
      const value = grid[index]!;
      if (value === 0) continue;
      const bucket = byValue.get(value) ?? [];
      bucket.push(index);
      byValue.set(value, bucket);
    }
    for (const indexes of byValue.values()) {
      if (indexes.length > 1) {
        for (const index of indexes) conflicts.add(index);
      }
    }
  }

  return conflicts;
}

export function isSudokuPlacementValid(grid: SudokuGrid, index: number, value: number): boolean {
  if (value === 0) return true;
  const { size, boxRows, boxCols } = resolveSudokuShape(grid);
  const row = rowOf(index, size);
  const col = colOf(index, size);
  const box = boxOf(index, size, boxRows, boxCols);
  const cellCount = size * size;

  for (let peer = 0; peer < cellCount; peer += 1) {
    if (peer === index || grid[peer] !== value) continue;
    if (rowOf(peer, size) === row || colOf(peer, size) === col || boxOf(peer, size, boxRows, boxCols) === box) {
      return false;
    }
  }
  return true;
}

export function isSudokuSolved(grid: SudokuGrid): boolean {
  return grid.every((value) => value !== 0) && findSudokuConflicts(grid).size === 0;
}
