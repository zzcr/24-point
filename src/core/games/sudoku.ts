import { createSeededRandom } from './random';

export type SudokuDifficulty = 'easy' | 'medium' | 'hard';
export type SudokuGrid = number[];

export interface SudokuPuzzle {
  puzzle: SudokuGrid;
  solution: SudokuGrid;
  difficulty: SudokuDifficulty;
}

const CLUE_TARGETS: Record<SudokuDifficulty, number> = {
  easy: 38,
  medium: 32,
  hard: 26,
};

function rowOf(index: number): number {
  return Math.floor(index / 9);
}

function colOf(index: number): number {
  return index % 9;
}

function boxOf(index: number): number {
  return Math.floor(rowOf(index) / 3) * 3 + Math.floor(colOf(index) / 3);
}

function buildSolution(rng: ReturnType<typeof createSeededRandom>): SudokuGrid {
  const grid = new Array<number>(81).fill(0);
  const rows = new Array<number>(9).fill(0);
  const cols = new Array<number>(9).fill(0);
  const boxes = new Array<number>(9).fill(0);

  function canPlace(index: number, value: number): boolean {
    const bit = 1 << value;
    return (rows[rowOf(index)]! & bit) === 0 && (cols[colOf(index)]! & bit) === 0 && (boxes[boxOf(index)]! & bit) === 0;
  }

  function place(index: number, value: number): void {
    const bit = 1 << value;
    grid[index] = value;
    rows[rowOf(index)]! |= bit;
    cols[colOf(index)]! |= bit;
    boxes[boxOf(index)]! |= bit;
  }

  function remove(index: number, value: number): void {
    const bit = 1 << value;
    grid[index] = 0;
    rows[rowOf(index)]! &= ~bit;
    cols[colOf(index)]! &= ~bit;
    boxes[boxOf(index)]! &= ~bit;
  }

  function fill(position: number): boolean {
    if (position === 81) return true;
    for (const value of rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9])) {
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
  const working = [...grid];
  const rows = new Array<number>(9).fill(0);
  const cols = new Array<number>(9).fill(0);
  const boxes = new Array<number>(9).fill(0);

  for (let index = 0; index < 81; index += 1) {
    const value = working[index]!;
    if (value === 0) continue;
    const bit = 1 << value;
    const row = rowOf(index);
    const col = colOf(index);
    const box = boxOf(index);
    if (rows[row]! & bit || cols[col]! & bit || boxes[box]! & bit) return 0;
    rows[row]! |= bit;
    cols[col]! |= bit;
    boxes[box]! |= bit;
  }

  let count = 0;

  function search(): boolean {
    let bestIndex = -1;
    let bestMask = 0;
    let bestCount = 10;

    for (let index = 0; index < 81; index += 1) {
      if (working[index] !== 0) continue;
      const occupied = rows[rowOf(index)]! | cols[colOf(index)]! | boxes[boxOf(index)]!;
      let candidates = 0;
      let candidateCount = 0;
      for (let value = 1; value <= 9; value += 1) {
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

    const row = rowOf(bestIndex);
    const col = colOf(bestIndex);
    const box = boxOf(bestIndex);

    for (let value = 1; value <= 9; value += 1) {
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

export function generateSudokuPuzzle(seed: number, difficulty: SudokuDifficulty = 'easy'): SudokuPuzzle {
  const rng = createSeededRandom(seed);
  const solution = buildSolution(rng);
  const puzzle = [...solution];
  const target = CLUE_TARGETS[difficulty];
  const order = rng.shuffle(Array.from({ length: 81 }, (_, index) => index));
  let clues = 81;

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

  return { puzzle, solution, difficulty };
}

export function findSudokuConflicts(grid: SudokuGrid): Set<number> {
  const conflicts = new Set<number>();
  const groups: number[][] = [];

  for (let row = 0; row < 9; row += 1) {
    groups.push(Array.from({ length: 9 }, (_, col) => row * 9 + col));
  }
  for (let col = 0; col < 9; col += 1) {
    groups.push(Array.from({ length: 9 }, (_, row) => row * 9 + col));
  }
  for (let box = 0; box < 9; box += 1) {
    const startRow = Math.floor(box / 3) * 3;
    const startCol = (box % 3) * 3;
    groups.push(
      Array.from({ length: 9 }, (_, offset) => {
        const row = startRow + Math.floor(offset / 3);
        const col = startCol + (offset % 3);
        return row * 9 + col;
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
  const row = rowOf(index);
  const col = colOf(index);
  const box = boxOf(index);

  for (let peer = 0; peer < 81; peer += 1) {
    if (peer === index || grid[peer] !== value) continue;
    if (rowOf(peer) === row || colOf(peer) === col || boxOf(peer) === box) return false;
  }
  return true;
}

export function isSudokuSolved(grid: SudokuGrid): boolean {
  return grid.every((value) => value !== 0) && findSudokuConflicts(grid).size === 0;
}
