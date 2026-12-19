import { createSeededRandom, type SeededRandom } from './random';

/**
 * 星芽方块：把待放区的方块拖进棋盘，填满整行或整列就消除得分。
 * 无下落、无计时压力；友好发块保证待放区至少有一块能放下，
 * 三块都放不下时温和收尾（不是失败，只是这一局满啦）。
 */

export type BlockDifficulty = 'easy' | 'medium' | 'hard';

export const BLOCK_SIZE_BY_DIFFICULTY: Record<BlockDifficulty, number> = {
  easy: 6,
  medium: 7,
  hard: 8,
};

/** 方块颜色编号 1~6（0 表示空格），与样式里的 block-color-N 对应。 */
export const BLOCK_COLOR_COUNT = 6;

export interface BlockShape {
  id: string;
  /** 归一化格子坐标（最小行/列为 0），[row, col]。 */
  cells: readonly (readonly [number, number])[];
  rows: number;
  cols: number;
}

function shape(id: string, cells: readonly (readonly [number, number])[]): BlockShape {
  const rows = Math.max(...cells.map(([row]) => row)) + 1;
  const cols = Math.max(...cells.map(([, col]) => col)) + 1;
  return { id, cells, rows, cols };
}

export const BLOCK_SHAPES: readonly BlockShape[] = [
  shape('single', [[0, 0]]),
  shape('domino-h', [[0, 0], [0, 1]]),
  shape('domino-v', [[0, 0], [1, 0]]),
  shape('line3-h', [[0, 0], [0, 1], [0, 2]]),
  shape('line3-v', [[0, 0], [1, 0], [2, 0]]),
  shape('corner-a', [[0, 0], [1, 0], [1, 1]]),
  shape('corner-b', [[0, 1], [1, 0], [1, 1]]),
  shape('corner-c', [[0, 0], [0, 1], [1, 0]]),
  shape('corner-d', [[0, 0], [0, 1], [1, 1]]),
  shape('square2', [[0, 0], [0, 1], [1, 0], [1, 1]]),
  shape('line4-h', [[0, 0], [0, 1], [0, 2], [0, 3]]),
  shape('line4-v', [[0, 0], [1, 0], [2, 0], [3, 0]]),
  shape('tee-a', [[0, 0], [0, 1], [0, 2], [1, 1]]),
  shape('tee-b', [[1, 0], [1, 1], [1, 2], [0, 1]]),
  shape('tee-c', [[0, 0], [1, 0], [2, 0], [1, 1]]),
  shape('tee-d', [[0, 1], [1, 1], [2, 1], [1, 0]]),
  shape('ell-a', [[0, 0], [1, 0], [2, 0], [2, 1]]),
  shape('ell-b', [[0, 1], [1, 1], [2, 1], [2, 0]]),
  shape('ell-c', [[0, 0], [0, 1], [0, 2], [1, 0]]),
  shape('ell-d', [[0, 0], [0, 1], [0, 2], [1, 2]]),
  shape('rect-h', [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]]),
  shape('rect-v', [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]]),
  shape('line5-h', [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]]),
  shape('line5-v', [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]]),
  shape('square3', [
    [0, 0], [0, 1], [0, 2],
    [1, 0], [1, 1], [1, 2],
    [2, 0], [2, 1], [2, 2],
  ]),
];

const SHAPE_BY_ID = new Map(BLOCK_SHAPES.map((item) => [item.id, item]));

export function getBlockShape(shapeId: string): BlockShape | null {
  return SHAPE_BY_ID.get(shapeId) ?? null;
}

export function getBlockSize(difficulty: BlockDifficulty): number {
  return BLOCK_SIZE_BY_DIFFICULTY[difficulty];
}

export interface BlockPiece {
  shapeId: string;
  color: number;
}

export interface BlockState {
  difficulty: BlockDifficulty;
  size: number;
  /** 行优先棋盘，0 空、1~6 颜色。 */
  board: number[];
  /** 待放区 3 块，放掉后为 null，三块放完重新发。 */
  tray: (BlockPiece | null)[];
  score: number;
  moves: number;
  /** 连续消除次数（连消），没消除的放置会清零。 */
  streak: number;
  over: boolean;
  rngSeed: number;
}

export interface BlockPlaceResult {
  state: BlockState;
  /** 本步得分。 */
  gained: number;
  clearedRows: number[];
  clearedCols: number[];
}

/** 各难度可发形状池：简单多小块，困难才出大块。 */
function shapePool(difficulty: BlockDifficulty): BlockShape[] {
  if (difficulty === 'easy') return BLOCK_SHAPES.filter((item) => item.cells.length <= 4);
  if (difficulty === 'medium') return BLOCK_SHAPES.filter((item) => item.cells.length <= 6 && item.id !== 'square3');
  return [...BLOCK_SHAPES];
}

export function canPlaceBlock(
  board: readonly number[],
  size: number,
  shapeDef: BlockShape,
  row: number,
  col: number,
): boolean {
  for (const [dr, dc] of shapeDef.cells) {
    const r = row + dr;
    const c = col + dc;
    if (r < 0 || r >= size || c < 0 || c >= size) return false;
    if (board[r * size + c] !== 0) return false;
  }
  return true;
}

export function hasBlockPlacement(board: readonly number[], size: number, shapeDef: BlockShape): boolean {
  for (let row = 0; row <= size - shapeDef.rows; row += 1) {
    for (let col = 0; col <= size - shapeDef.cols; col += 1) {
      if (canPlaceBlock(board, size, shapeDef, row, col)) return true;
    }
  }
  return false;
}

export function isBlockOver(state: Pick<BlockState, 'board' | 'size' | 'tray'>): boolean {
  return state.tray.every((piece) => {
    if (!piece) return true;
    const shapeDef = getBlockShape(piece.shapeId);
    return !shapeDef || !hasBlockPlacement(state.board, state.size, shapeDef);
  });
}

function randomPiece(rng: SeededRandom, difficulty: BlockDifficulty): BlockPiece {
  const pool = shapePool(difficulty);
  // 小块权重更高，孩子更容易找到落点。
  const weighted: BlockShape[] = [];
  for (const item of pool) {
    const weight = item.cells.length <= 2 ? 3 : item.cells.length <= 4 ? 2 : 1;
    for (let i = 0; i < weight; i += 1) weighted.push(item);
  }
  const picked = weighted[rng.int(weighted.length)]!;
  return { shapeId: picked.id, color: 1 + rng.int(BLOCK_COLOR_COUNT) };
}

/**
 * 发 3 块。友好保底：只要棋盘还有空格，保证至少一块能放下
 * （实在不行就把第一块换成能放下的最小形状，单格永远能放）。
 */
function dealTray(
  rng: SeededRandom,
  difficulty: BlockDifficulty,
  board: readonly number[],
  size: number,
): (BlockPiece | null)[] {
  const tray: (BlockPiece | null)[] = [
    randomPiece(rng, difficulty),
    randomPiece(rng, difficulty),
    randomPiece(rng, difficulty),
  ];
  const anyPlaceable = tray.some((piece) => {
    const shapeDef = piece ? getBlockShape(piece.shapeId) : null;
    return shapeDef ? hasBlockPlacement(board, size, shapeDef) : false;
  });
  if (!anyPlaceable && board.some((cell) => cell === 0)) {
    const fallback = [...BLOCK_SHAPES]
      .sort((a, b) => a.cells.length - b.cells.length)
      .find((item) => hasBlockPlacement(board, size, item));
    if (fallback) {
      tray[0] = { shapeId: fallback.id, color: 1 + rng.int(BLOCK_COLOR_COUNT) };
    }
  }
  return tray;
}

export function createBlockGame(seed: number, difficulty: BlockDifficulty = 'easy'): BlockState {
  const size = getBlockSize(difficulty);
  const board = new Array<number>(size * size).fill(0);
  const rng = createSeededRandom(seed);
  const tray = dealTray(rng, difficulty, board, size);
  return {
    difficulty,
    size,
    board,
    tray,
    score: 0,
    moves: 0,
    streak: 0,
    over: false,
    rngSeed: rng.state,
  };
}

/**
 * 把待放区第 trayIndex 块放到 (row, col)（形状归一化原点）。
 * 放不下返回 null。计分：放置每格 1 分，消除每格 2 分，
 * 多行列同消每多一条 +10，连消每连一次 +5×连数。
 */
export function placeBlock(
  state: BlockState,
  trayIndex: number,
  row: number,
  col: number,
): BlockPlaceResult | null {
  if (state.over) return null;
  const piece = state.tray[trayIndex];
  if (!piece) return null;
  const shapeDef = getBlockShape(piece.shapeId);
  if (!shapeDef || !canPlaceBlock(state.board, state.size, shapeDef, row, col)) return null;

  const size = state.size;
  const board = [...state.board];
  for (const [dr, dc] of shapeDef.cells) {
    board[(row + dr) * size + (col + dc)] = piece.color;
  }

  const clearedRows: number[] = [];
  const clearedCols: number[] = [];
  for (let r = 0; r < size; r += 1) {
    if (board.slice(r * size, r * size + size).every((cell) => cell !== 0)) clearedRows.push(r);
  }
  for (let c = 0; c < size; c += 1) {
    let full = true;
    for (let r = 0; r < size; r += 1) {
      if (board[r * size + c] === 0) {
        full = false;
        break;
      }
    }
    if (full) clearedCols.push(c);
  }

  const clearedCells = new Set<number>();
  for (const r of clearedRows) {
    for (let c = 0; c < size; c += 1) clearedCells.add(r * size + c);
  }
  for (const c of clearedCols) {
    for (let r = 0; r < size; r += 1) clearedCells.add(r * size + c);
  }
  for (const index of clearedCells) board[index] = 0;

  const lines = clearedRows.length + clearedCols.length;
  const streak = lines > 0 ? state.streak + 1 : 0;
  const gained =
    shapeDef.cells.length +
    clearedCells.size * 2 +
    Math.max(0, lines - 1) * 10 +
    (lines > 0 ? (streak - 1) * 5 : 0);

  let tray = state.tray.map((item, index) => (index === trayIndex ? null : item));
  let rngSeed = state.rngSeed;
  if (tray.every((item) => item === null)) {
    const rng = createSeededRandom(rngSeed);
    tray = dealTray(rng, state.difficulty, board, size);
    rngSeed = rng.state;
  }

  const next: BlockState = {
    ...state,
    board,
    tray,
    score: state.score + gained,
    moves: state.moves + 1,
    streak,
    over: false,
    rngSeed,
  };
  next.over = isBlockOver(next);
  return { state: next, gained, clearedRows, clearedCols };
}
