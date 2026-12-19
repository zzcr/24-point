import { KLOTSKI_LAYOUTS } from './klotskiLayouts.generated';

export type KlotskiDirection = 'up' | 'down' | 'left' | 'right';
export type KlotskiPieceKind = 'hero' | 'general' | 'horizontal' | 'soldier';
export type KlotskiDifficulty = 'easy' | 'medium' | 'hard';

export interface KlotskiPiece {
  id: string;
  label: string;
  kind: KlotskiPieceKind;
  rows: number;
  cols: number;
  row: number;
  col: number;
}

export interface KlotskiLayout {
  id: string;
  name: string;
  difficulty: KlotskiDifficulty;
  /** 参考最少步数（连续滑动含拐弯口径）。 */
  minSteps: number;
  pieces: readonly KlotskiPiece[];
}

export interface KlotskiState {
  layoutId: string;
  layoutName: string;
  difficulty: KlotskiDifficulty;
  minSteps: number;
  pieces: KlotskiPiece[];
  moves: number;
  won: boolean;
}

export interface KlotskiMoveResult {
  state: KlotskiState;
  moved: boolean;
}

export type KlotskiSlideRange = Record<KlotskiDirection, number>;

export const KLOTSKI_DIFFICULTIES: readonly KlotskiDifficulty[] = ['easy', 'medium', 'hard'];

export const KLOTSKI_RUN_LENGTH = 3;

const BOARD_ROWS = 5;
const BOARD_COLS = 4;
const DELTAS: Record<KlotskiDirection, readonly [number, number]> = {
  up: [-1, 0],
  down: [1, 0],
  left: [0, -1],
  right: [0, 1],
};

export function listKlotskiLayouts(difficulty?: KlotskiDifficulty): readonly KlotskiLayout[] {
  if (!difficulty) return KLOTSKI_LAYOUTS;
  return KLOTSKI_LAYOUTS.filter((layout) => layout.difficulty === difficulty);
}

export function getKlotskiLayout(difficulty: KlotskiDifficulty, levelIndex: number): KlotskiLayout {
  const layouts = listKlotskiLayouts(difficulty);
  if (layouts.length === 0) {
    throw new Error(`No klotski layouts for difficulty: ${difficulty}`);
  }
  const index = Math.min(Math.max(levelIndex, 0), layouts.length - 1);
  return layouts[index]!;
}

function clonePieces(pieces: readonly KlotskiPiece[]): KlotskiPiece[] {
  return pieces.map((piece) => ({ ...piece }));
}

function createStateFromLayout(layout: KlotskiLayout): KlotskiState {
  return {
    layoutId: layout.id,
    layoutName: layout.name,
    difficulty: layout.difficulty,
    minSteps: layout.minSteps,
    pieces: clonePieces(layout.pieces),
    moves: 0,
    won: false,
  };
}

/** 按难度与关卡创建华容道；无参时仍为经典「横刀立马」，兼容旧调用。 */
export function createKlotskiGame(difficulty?: KlotskiDifficulty, levelIndex = 0): KlotskiState {
  if (difficulty === undefined) {
    return createStateFromLayout(getKlotskiLayout('hard', 1));
  }
  return createStateFromLayout(getKlotskiLayout(difficulty, levelIndex));
}

export function isKlotskiWon(state: KlotskiState): boolean {
  const hero = state.pieces.find((piece) => piece.id === 'caocao');
  return hero?.row === 3 && hero.col === 1;
}

function pieceOccupies(piece: KlotskiPiece, row: number, col: number): boolean {
  return row >= piece.row && row < piece.row + piece.rows && col >= piece.col && col < piece.col + piece.cols;
}

export function canMoveKlotskiPiece(
  state: KlotskiState,
  pieceId: string,
  direction: KlotskiDirection,
  steps = 1,
): boolean {
  if (steps < 1) return false;
  const piece = state.pieces.find((item) => item.id === pieceId);
  if (!piece) return false;
  const [deltaRow, deltaCol] = DELTAS[direction];

  for (let step = 1; step <= steps; step += 1) {
    for (let row = piece.row; row < piece.row + piece.rows; row += 1) {
      for (let col = piece.col; col < piece.col + piece.cols; col += 1) {
        const nextRow = row + deltaRow * step;
        const nextCol = col + deltaCol * step;
        if (nextRow < 0 || nextRow >= BOARD_ROWS || nextCol < 0 || nextCol >= BOARD_COLS) return false;
        const blocker = state.pieces.some((other) => other.id !== piece.id && pieceOccupies(other, nextRow, nextCol));
        if (blocker) return false;
      }
    }
  }
  return true;
}

export function getKlotskiSlideRange(state: KlotskiState, pieceId: string): KlotskiSlideRange {
  const range: KlotskiSlideRange = { up: 0, down: 0, left: 0, right: 0 };
  for (const direction of ['up', 'down', 'left', 'right'] as const) {
    let steps = 0;
    while (canMoveKlotskiPiece(state, pieceId, direction, steps + 1)) {
      steps += 1;
    }
    range[direction] = steps;
  }
  return range;
}

export function slideKlotskiPiece(
  state: KlotskiState,
  pieceId: string,
  direction: KlotskiDirection,
  steps = 1,
): KlotskiMoveResult {
  if (!canMoveKlotskiPiece(state, pieceId, direction, steps)) {
    return { state, moved: false };
  }

  const [deltaRow, deltaCol] = DELTAS[direction];
  const pieces = state.pieces.map((piece) =>
    piece.id === pieceId ? { ...piece, row: piece.row + deltaRow * steps, col: piece.col + deltaCol * steps } : piece,
  );
  const next: KlotskiState = { ...state, pieces, moves: state.moves + 1, won: false };
  next.won = isKlotskiWon(next);
  return { state: next, moved: true };
}

export function moveKlotskiPiece(state: KlotskiState, pieceId: string, direction: KlotskiDirection): KlotskiMoveResult {
  return slideKlotskiPiece(state, pieceId, direction, 1);
}

/** 校验布局：10 子、无重叠、占 18 格、开局未通关。 */
export function assertValidKlotskiLayout(layout: KlotskiLayout): void {
  const occupied = new Set<string>();
  for (const piece of layout.pieces) {
    for (let row = piece.row; row < piece.row + piece.rows; row += 1) {
      for (let col = piece.col; col < piece.col + piece.cols; col += 1) {
        if (row < 0 || row >= BOARD_ROWS || col < 0 || col >= BOARD_COLS) {
          throw new Error(`${layout.id} out of bounds`);
        }
        const key = `${row}:${col}`;
        if (occupied.has(key)) throw new Error(`${layout.id} overlap at ${key}`);
        occupied.add(key);
      }
    }
  }
  if (layout.pieces.length !== 10) throw new Error(`${layout.id} expects 10 pieces`);
  if (occupied.size !== 18) throw new Error(`${layout.id} expects 18 occupied cells`);
  if (isKlotskiWon(createStateFromLayout(layout))) throw new Error(`${layout.id} already won`);
}
