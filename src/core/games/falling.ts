import { createSeededRandom } from './random';
import type { ArcadeDifficulty } from './types';

/**
 * 星块下落引擎（纯函数）：10×20 可见棋盘 + 2 行隐藏出生区。
 * 机制借鉴现代下落方块通行规则集（7-bag、hold、ghost、lock delay、踢墙），
 * 名称、配色、文案自创；儿童调参：lock delay 600ms、起始速度较慢。
 */

export const FALLING_COLS = 10;
export const FALLING_VISIBLE_ROWS = 20;
export const FALLING_HIDDEN_ROWS = 2;
export const FALLING_ROWS = FALLING_VISIBLE_ROWS + FALLING_HIDDEN_ROWS;
export const FALLING_LOCK_DELAY_MS = 600;
export const FALLING_LOCK_RESET_LIMIT = 15;

export type FallingDifficulty = ArcadeDifficulty;
export type FallingPieceType = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';
export const FALLING_PIECE_TYPES: readonly FallingPieceType[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

/** 棋盘格值：0 空，1..7 对应 FALLING_PIECE_TYPES 下标 + 1。 */
export type FallingCell = number;

export interface FallingActive {
  type: FallingPieceType;
  /** 包围盒左上角列。 */
  x: number;
  /** 包围盒左上角行（含隐藏行）。 */
  y: number;
  rotation: number;
}

export interface FallingState {
  difficulty: FallingDifficulty;
  board: FallingCell[];
  active: FallingActive;
  hold: FallingPieceType | null;
  holdUsed: boolean;
  /** 接下来要发的块（bag 剩余队列，队首为下一个）。 */
  queue: FallingPieceType[];
  score: number;
  lines: number;
  level: number;
  combo: number;
  backToBack: boolean;
  /** 已落定块数。 */
  moves: number;
  over: boolean;
  rngSeed: number;
}

export interface FallingLockResult {
  state: FallingState;
  clearedRows: number[];
  /** 消行前（含刚落定块）的棋盘，供消行动画展示。 */
  placedBoard: FallingCell[];
  gained: number;
  leveledUp: boolean;
  fourLine: boolean;
}

// 每种块 4 个旋转态的格坐标（包围盒内），O 块四态相同。
const SHAPES: Record<FallingPieceType, readonly (readonly (readonly [number, number])[])[]> = {
  I: [
    [[0, 1], [1, 1], [2, 1], [3, 1]],
    [[2, 0], [2, 1], [2, 2], [2, 3]],
    [[0, 2], [1, 2], [2, 2], [3, 2]],
    [[1, 0], [1, 1], [1, 2], [1, 3]],
  ],
  O: [
    [[0, 0], [1, 0], [0, 1], [1, 1]],
    [[0, 0], [1, 0], [0, 1], [1, 1]],
    [[0, 0], [1, 0], [0, 1], [1, 1]],
    [[0, 0], [1, 0], [0, 1], [1, 1]],
  ],
  T: [
    [[1, 0], [0, 1], [1, 1], [2, 1]],
    [[1, 0], [1, 1], [2, 1], [1, 2]],
    [[0, 1], [1, 1], [2, 1], [1, 2]],
    [[1, 0], [0, 1], [1, 1], [1, 2]],
  ],
  S: [
    [[1, 0], [2, 0], [0, 1], [1, 1]],
    [[1, 0], [1, 1], [2, 1], [2, 2]],
    [[1, 1], [2, 1], [0, 2], [1, 2]],
    [[0, 0], [0, 1], [1, 1], [1, 2]],
  ],
  Z: [
    [[0, 0], [1, 0], [1, 1], [2, 1]],
    [[2, 0], [1, 1], [2, 1], [1, 2]],
    [[0, 1], [1, 1], [1, 2], [2, 2]],
    [[1, 0], [0, 1], [1, 1], [0, 2]],
  ],
  J: [
    [[0, 0], [0, 1], [1, 1], [2, 1]],
    [[1, 0], [2, 0], [1, 1], [1, 2]],
    [[0, 1], [1, 1], [2, 1], [2, 2]],
    [[1, 0], [1, 1], [0, 2], [1, 2]],
  ],
  L: [
    [[2, 0], [0, 1], [1, 1], [2, 1]],
    [[1, 0], [1, 1], [1, 2], [2, 2]],
    [[0, 1], [1, 1], [2, 1], [0, 2]],
    [[0, 0], [1, 0], [1, 1], [1, 2]],
  ],
};

const KICKS: readonly (readonly [number, number])[] = [
  [0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0], [0, -1], [-1, -1], [1, -1], [0, 1],
];

const LINE_SCORES = [0, 100, 300, 500, 800] as const;

const SPEED: Record<FallingDifficulty, { start: number; factor: number; floor: number }> = {
  easy: { start: 1000, factor: 0.92, floor: 350 },
  medium: { start: 700, factor: 0.9, floor: 220 },
  hard: { start: 450, factor: 0.88, floor: 120 },
};

export function fallingIntervalMs(difficulty: FallingDifficulty, level: number): number {
  const speed = SPEED[difficulty];
  return Math.max(speed.floor, Math.round(speed.start * speed.factor ** (level - 1)));
}

export function fallingPieceValue(type: FallingPieceType): number {
  return FALLING_PIECE_TYPES.indexOf(type) + 1;
}

export function fallingCells(active: FallingActive): { x: number; y: number }[] {
  return SHAPES[active.type][active.rotation % 4]!.map(([dx, dy]) => ({
    x: active.x + dx,
    y: active.y + dy,
  }));
}

export function canPlaceFalling(board: readonly FallingCell[], active: FallingActive): boolean {
  return fallingCells(active).every(({ x, y }) => {
    if (x < 0 || x >= FALLING_COLS || y >= FALLING_ROWS) return false;
    if (y < 0) return true;
    return board[y * FALLING_COLS + x] === 0;
  });
}

function spawnActive(type: FallingPieceType): FallingActive {
  return { type, x: type === 'O' ? 4 : 3, y: 0, rotation: 0 };
}

function refillQueue(queue: FallingPieceType[], rngSeed: number): { queue: FallingPieceType[]; rngSeed: number } {
  const next = [...queue];
  let seed = rngSeed;
  while (next.length < 7) {
    const rng = createSeededRandom(seed);
    next.push(...rng.shuffle(FALLING_PIECE_TYPES));
    seed = rng.state;
  }
  return { queue: next, rngSeed: seed };
}

export function createFallingGame(seed: number, difficulty: FallingDifficulty): FallingState {
  const filled = refillQueue([], seed);
  const [first, ...rest] = filled.queue;
  const topped = refillQueue(rest, filled.rngSeed);
  return {
    difficulty,
    board: Array(FALLING_ROWS * FALLING_COLS).fill(0),
    active: spawnActive(first!),
    hold: null,
    holdUsed: false,
    queue: topped.queue,
    score: 0,
    lines: 0,
    level: 1,
    combo: -1,
    backToBack: false,
    moves: 0,
    over: false,
    rngSeed: topped.rngSeed,
  };
}

export function isFallingGrounded(state: FallingState): boolean {
  return !canPlaceFalling(state.board, { ...state.active, y: state.active.y + 1 });
}

export function fallingGhostY(state: FallingState): number {
  let y = state.active.y;
  while (canPlaceFalling(state.board, { ...state.active, y: y + 1 })) y += 1;
  return y;
}

export function moveFalling(state: FallingState, dx: number, dy: number): FallingState | null {
  if (state.over) return null;
  const active = { ...state.active, x: state.active.x + dx, y: state.active.y + dy };
  if (!canPlaceFalling(state.board, active)) return null;
  return { ...state, active };
}

export function rotateFalling(state: FallingState, dir: 1 | -1): FallingState | null {
  if (state.over || state.active.type === 'O') return null;
  const rotation = (state.active.rotation + dir + 4) % 4;
  for (const [kx, ky] of KICKS) {
    const active = { ...state.active, rotation, x: state.active.x + kx, y: state.active.y + ky };
    if (canPlaceFalling(state.board, active)) return { ...state, active };
  }
  return null;
}

export function holdFalling(state: FallingState): FallingState | null {
  if (state.over || state.holdUsed) return null;
  if (state.hold === null) {
    const [next, ...rest] = state.queue;
    const filled = refillQueue(rest, state.rngSeed);
    const active = spawnActive(next!);
    return {
      ...state,
      hold: state.active.type,
      holdUsed: true,
      active,
      queue: filled.queue,
      rngSeed: filled.rngSeed,
      over: !canPlaceFalling(state.board, active),
    };
  }
  const active = spawnActive(state.hold);
  return {
    ...state,
    hold: state.active.type,
    holdUsed: true,
    active,
    over: !canPlaceFalling(state.board, active),
  };
}

export function lockFalling(state: FallingState): FallingLockResult {
  const placedBoard = [...state.board];
  const value = fallingPieceValue(state.active.type);
  for (const { x, y } of fallingCells(state.active)) {
    if (y >= 0 && y < FALLING_ROWS) placedBoard[y * FALLING_COLS + x] = value;
  }
  const clearedRows: number[] = [];
  for (let row = 0; row < FALLING_ROWS; row += 1) {
    let full = true;
    for (let col = 0; col < FALLING_COLS; col += 1) {
      if (placedBoard[row * FALLING_COLS + col] === 0) { full = false; break; }
    }
    if (full) clearedRows.push(row);
  }
  const board = [...placedBoard];
  for (const row of clearedRows) {
    board.splice(row * FALLING_COLS, FALLING_COLS);
    board.unshift(...Array(FALLING_COLS).fill(0));
  }
  const cleared = clearedRows.length;
  const combo = cleared > 0 ? state.combo + 1 : -1;
  let gained = LINE_SCORES[cleared]! * state.level;
  if (cleared === 4 && state.backToBack) gained += Math.round(gained / 2);
  if (combo > 0) gained += 50 * combo * state.level;
  const lines = state.lines + cleared;
  const level = Math.floor(lines / 10) + 1;
  const [next, ...rest] = state.queue;
  const filled = refillQueue(rest, state.rngSeed);
  const active = spawnActive(next!);
  const nextState: FallingState = {
    ...state,
    board,
    active,
    holdUsed: false,
    queue: filled.queue,
    rngSeed: filled.rngSeed,
    score: state.score + gained,
    lines,
    level,
    combo,
    backToBack: cleared === 4 ? true : cleared > 0 ? false : state.backToBack,
    moves: state.moves + 1,
    // 出生被堵，或整块锁在隐藏出生区内，都判定堆满结束。
    over: !canPlaceFalling(board, active) || fallingCells(state.active).every((cell) => cell.y < FALLING_HIDDEN_ROWS),
  };
  return {
    state: nextState,
    clearedRows,
    placedBoard,
    gained,
    leveledUp: level > state.level,
    fourLine: cleared === 4,
  };
}

export function hardDropFalling(state: FallingState): { result: FallingLockResult; distance: number } {
  const ghostY = fallingGhostY(state);
  const distance = ghostY - state.active.y;
  const dropped: FallingState = {
    ...state,
    active: { ...state.active, y: ghostY },
    score: state.score + distance * 2,
  };
  return { result: lockFalling(dropped), distance };
}

/** 预览小图用的归一化格坐标（包围盒裁剪到实际占格）。 */
export function fallingPreviewCells(type: FallingPieceType): { x: number; y: number; cols: number; rows: number }[] {
  const cells = SHAPES[type][0]!.map(([x, y]) => ({ x, y }));
  const minX = Math.min(...cells.map((c) => c.x));
  const minY = Math.min(...cells.map((c) => c.y));
  const cols = Math.max(...cells.map((c) => c.x)) - minX + 1;
  const rows = Math.max(...cells.map((c) => c.y)) - minY + 1;
  return cells.map((c) => ({ x: c.x - minX, y: c.y - minY, cols, rows }));
}
