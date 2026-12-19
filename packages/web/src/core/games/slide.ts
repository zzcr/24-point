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
  /** 本次一起滑动的数字（整段滑动时多个），供整段同步动画。 */
  movedTiles?: number[];
  /** 数字的滑动方向（与空格移动方向相反）。 */
  direction?: SlideDirection;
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

/**
 * 与空格同行/同列的方块可整段滑动：返回空格与该方块之间
 * （含该方块）的一段格子下标，按从空格邻格到该方块的顺序；
 * 不在同一行/列或点的是空格时返回空数组。
 */
export function slideSegmentIndices(state: SlideState, tileIndex: number): number[] {
  if (tileIndex < 0 || tileIndex >= state.tiles.length) return [];
  if (state.tiles[tileIndex] === 0) return [];
  const blank = blankIndex(state.tiles);
  const size = state.size;
  const tileRow = Math.floor(tileIndex / size);
  const tileCol = tileIndex % size;
  const blankRow = Math.floor(blank / size);
  const blankCol = blank % size;
  if (tileRow !== blankRow && tileCol !== blankCol) return [];
  const step = tileRow === blankRow ? Math.sign(tileCol - blankCol) : Math.sign(tileRow - blankRow) * size;
  const indices: number[] = [];
  for (let index = blank + step; ; index += step) {
    indices.push(index);
    if (index === tileIndex) break;
  }
  return indices;
}

export function canSlideTile(state: SlideState, tileIndex: number): boolean {
  return slideSegmentIndices(state, tileIndex).length > 0;
}

export function slideTileAt(state: SlideState, tileIndex: number): SlideMoveResult {
  const segment = state.won ? [] : slideSegmentIndices(state, tileIndex);
  if (segment.length === 0) {
    return { state, moved: false };
  }
  const blank = blankIndex(state.tiles);
  const size = state.size;
  const tiles = [...state.tiles];
  // 整段朝空格平移一格，空格落到被点方块的原位置。
  let cursor = blank;
  for (const index of segment) {
    tiles[cursor] = tiles[index]!;
    cursor = index;
  }
  tiles[tileIndex] = 0;
  const tileRow = Math.floor(tileIndex / size);
  const blankRow = Math.floor(blank / size);
  const direction: SlideDirection =
    tileRow === blankRow
      ? tileIndex % size > blank % size
        ? 'left'
        : 'right'
      : tileRow > blankRow
        ? 'up'
        : 'down';
  const next: SlideState = {
    ...state,
    tiles,
    // 计步按移动格数计：整段滑一次等于逐个滑的步数总和，
    // 与旧最佳成绩同一口径、可直接比较，只是少点几次。
    moves: state.moves + segment.length,
    won: isSlideSolved(tiles, state.size),
  };
  return {
    state: next,
    moved: true,
    movedTiles: segment.map((index) => state.tiles[index]!),
    direction,
  };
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
