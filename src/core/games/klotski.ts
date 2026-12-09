export type KlotskiDirection = 'up' | 'down' | 'left' | 'right';
export type KlotskiPieceKind = 'hero' | 'general' | 'horizontal' | 'soldier';

export interface KlotskiPiece {
  id: string;
  label: string;
  kind: KlotskiPieceKind;
  rows: number;
  cols: number;
  row: number;
  col: number;
}

export interface KlotskiState {
  pieces: KlotskiPiece[];
  moves: number;
  won: boolean;
}

export interface KlotskiMoveResult {
  state: KlotskiState;
  moved: boolean;
}

export type KlotskiSlideRange = Record<KlotskiDirection, number>;

const BOARD_ROWS = 5;
const BOARD_COLS = 4;
const DELTAS: Record<KlotskiDirection, readonly [number, number]> = {
  up: [-1, 0],
  down: [1, 0],
  left: [0, -1],
  right: [0, 1],
};

/** 经典「横刀立马」布局：曹操 2x2，四将 1x2，关羽 2x1，四兵 1x1。 */
export function createKlotskiGame(): KlotskiState {
  return {
    moves: 0,
    won: false,
    pieces: [
      { id: 'caocao', label: '曹操', kind: 'hero', rows: 2, cols: 2, row: 0, col: 1 },
      { id: 'zhangfei', label: '张飞', kind: 'general', rows: 2, cols: 1, row: 0, col: 0 },
      { id: 'zhaoyun', label: '赵云', kind: 'general', rows: 2, cols: 1, row: 0, col: 3 },
      { id: 'machao', label: '马超', kind: 'general', rows: 2, cols: 1, row: 2, col: 0 },
      { id: 'huangzhong', label: '黄忠', kind: 'general', rows: 2, cols: 1, row: 2, col: 3 },
      { id: 'guanyu', label: '关羽', kind: 'horizontal', rows: 1, cols: 2, row: 2, col: 1 },
      { id: 'soldier-1', label: '兵', kind: 'soldier', rows: 1, cols: 1, row: 3, col: 1 },
      { id: 'soldier-2', label: '兵', kind: 'soldier', rows: 1, cols: 1, row: 3, col: 2 },
      { id: 'soldier-3', label: '兵', kind: 'soldier', rows: 1, cols: 1, row: 4, col: 0 },
      { id: 'soldier-4', label: '兵', kind: 'soldier', rows: 1, cols: 1, row: 4, col: 3 },
    ],
  };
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
  const next: KlotskiState = { pieces, moves: state.moves + 1, won: false };
  next.won = isKlotskiWon(next);
  return { state: next, moved: true };
}

export function moveKlotskiPiece(state: KlotskiState, pieceId: string, direction: KlotskiDirection): KlotskiMoveResult {
  return slideKlotskiPiece(state, pieceId, direction, 1);
}
