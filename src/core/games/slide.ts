import { createSeededRandom } from './random';

export type SlideDifficulty = 'easy' | 'medium' | 'hard';
export type SlideDirection = 'up' | 'down' | 'left' | 'right';

export interface SlideState {
  difficulty: SlideDifficulty;
  size: number;
  /** 行优先一维数组，0 表示空格。 */
  tiles: number[];
  moves: number;
  won: boolean;
}

export interface SlideMoveResult {
  state: SlideState;
  moved: boolean;
}

export const SLIDE_SIZE_BY_DIFFICULTY: Record<SlideDifficulty, number> = {
  easy: 3,
  medium: 4,
  hard: 5,
};

const DELTAS: Record<SlideDirection, readonly [number, number]> = {
  up: [-1, 0],
  down: [1, 0],
  left: [0, -1],
  right: [0, 1],
};

export function getSlideSize(difficulty: SlideDifficulty): number {
  return SLIDE_SIZE_BY_DIFFICULTY[difficulty];
}

export function createSolvedSlideBoard(size: number): number[] {
  const total = size * size;
  return Array.from({ length: total }, (_, index) => (index === total - 1 ? 0 : index + 1));
}

export function isSlideSolved(tiles: readonly number[], size = Math.round(Math.sqrt(tiles.length))): boolean {
  const solved = createSolvedSlideBoard(size);
  return tiles.length === solved.length && tiles.every((value, index) => value === solved[index]);
}

function blankIndex(tiles: readonly number[]): number {
  return tiles.indexOf(0);
}

export function canSlideTile(state: SlideState, tileIndex: number): boolean {
  if (tileIndex < 0 || tileIndex >= state.tiles.length) return false;
  if (state.tiles[tileIndex] === 0) return false;
  const blank = blankIndex(state.tiles);
  const size = state.size;
  const tileRow = Math.floor(tileIndex / size);
  const tileCol = tileIndex % size;
  const blankRow = Math.floor(blank / size);
  const blankCol = blank % size;
  return (
    (tileRow === blankRow && Math.abs(tileCol - blankCol) === 1) ||
    (tileCol === blankCol && Math.abs(tileRow - blankRow) === 1)
  );
}

export function slideTileAt(state: SlideState, tileIndex: number): SlideMoveResult {
  if (state.won || !canSlideTile(state, tileIndex)) {
    return { state, moved: false };
  }
  const blank = blankIndex(state.tiles);
  const tiles = [...state.tiles];
  tiles[blank] = tiles[tileIndex]!;
  tiles[tileIndex] = 0;
  const next: SlideState = {
    ...state,
    tiles,
    moves: state.moves + 1,
    won: isSlideSolved(tiles, state.size),
  };
  return { state: next, moved: true };
}

/** 把空格往指定方向移动（等价于邻格滑入空格）。 */
export function moveSlideBlank(state: SlideState, direction: SlideDirection): SlideMoveResult {
  const blank = blankIndex(state.tiles);
  const size = state.size;
  const row = Math.floor(blank / size);
  const col = blank % size;
  const [deltaRow, deltaCol] = DELTAS[direction];
  const nextRow = row + deltaRow;
  const nextCol = col + deltaCol;
  if (nextRow < 0 || nextRow >= size || nextCol < 0 || nextCol >= size) {
    return { state, moved: false };
  }
  return slideTileAt(state, nextRow * size + nextCol);
}

export function createSlideGame(
  seed: number,
  difficulty: SlideDifficulty = 'easy',
  scrambleMoves?: number,
): SlideState {
  const size = getSlideSize(difficulty);
  const rng = createSeededRandom(seed);
  const tiles = createSolvedSlideBoard(size);
  const steps = scrambleMoves ?? size * size * 8;
  let blank = blankIndex(tiles);
  let lastDirection: SlideDirection | null = null;

  for (let step = 0; step < steps; step += 1) {
    const row = Math.floor(blank / size);
    const col = blank % size;
    const options: SlideDirection[] = [];
    if (row > 0 && lastDirection !== 'down') options.push('up');
    if (row < size - 1 && lastDirection !== 'up') options.push('down');
    if (col > 0 && lastDirection !== 'right') options.push('left');
    if (col < size - 1 && lastDirection !== 'left') options.push('right');
    if (options.length === 0) continue;
    const direction = options[rng.int(options.length)]!;
    const [deltaRow, deltaCol] = DELTAS[direction];
    const swap = (row + deltaRow) * size + (col + deltaCol);
    tiles[blank] = tiles[swap]!;
    tiles[swap] = 0;
    blank = swap;
    lastDirection = direction;
  }

  // 极小概率洗回已解，再扰一步
  if (isSlideSolved(tiles, size)) {
    const row = Math.floor(blank / size);
    const col = blank % size;
    const direction: SlideDirection = col > 0 ? 'left' : 'right';
    const [deltaRow, deltaCol] = DELTAS[direction];
    const swap = (row + deltaRow) * size + (col + deltaCol);
    tiles[blank] = tiles[swap]!;
    tiles[swap] = 0;
  }

  return {
    difficulty,
    size,
    tiles,
    moves: 0,
    won: false,
  };
}
