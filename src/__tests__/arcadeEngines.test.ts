import { describe, expect, it } from 'vitest';
import { create2048Game, has2048Moves, highest2048Tile, move2048, type Game2048State } from '@/core/games/game2048';
import {
  canMoveKlotskiPiece,
  createKlotskiGame,
  getKlotskiSlideRange,
  isKlotskiWon,
  moveKlotskiPiece,
  slideKlotskiPiece,
} from '@/core/games/klotski';
import {
  countSudokuSolutions,
  findSudokuConflicts,
  generateSudokuPuzzle,
  isSudokuPlacementValid,
  isSudokuSolved,
} from '@/core/games/sudoku';

function stateWith(board: number[], overrides: Partial<Game2048State> = {}): Game2048State {
  return {
    board: [...board],
    score: 0,
    moves: 0,
    won: false,
    over: false,
    rngSeed: 20261209,
    ...overrides,
  };
}

function emptyBoard(): number[] {
  return new Array<number>(16).fill(0);
}

describe('2048 engine', () => {
  it('creates a deterministic board with exactly two tiles', () => {
    const first = create2048Game(42);
    const second = create2048Game(42);

    expect(first).toEqual(second);
    expect(first.board.filter((value) => value !== 0)).toHaveLength(2);
    expect(first.board.every((value) => value === 0 || value === 2 || value === 4)).toBe(true);
  });

  it('merges each pair once, scores the merged values and spawns a tile', () => {
    const board = emptyBoard();
    board[0] = 2;
    board[1] = 2;
    board[2] = 4;
    board[3] = 4;

    const result = move2048(stateWith(board), 'left');

    expect(result.moved).toBe(true);
    expect(result.state.board[0]).toBe(4);
    expect(result.state.board[1]).toBe(8);
    expect(result.state.score).toBe(12);
    expect(result.state.moves).toBe(1);
    expect(result.state.board.filter((value) => value !== 0)).toHaveLength(3);
  });

  it('reports slide transitions and the spawned cell for tile animation', () => {
    const board = emptyBoard();
    board[0] = 2;
    board[1] = 2;
    board[2] = 4;
    board[3] = 4;

    const result = move2048(stateWith(board), 'left');

    expect(result.transitions).toEqual([
      { from: 0, to: 0, removed: false, merged: true },
      { from: 1, to: 0, removed: true, merged: true },
      { from: 2, to: 1, removed: false, merged: true },
      { from: 3, to: 1, removed: true, merged: true },
    ]);
    expect(result.spawn).not.toBeNull();
    expect(result.spawn!.index).toBeGreaterThanOrEqual(2);
    expect(result.state.board[result.spawn!.index]).toBe(result.spawn!.value);
  });

  it('reports a plain slide without merge metadata', () => {
    const board = emptyBoard();
    board[1] = 2;
    board[2] = 4;

    const result = move2048(stateWith(board), 'left');

    expect(result.transitions).toEqual([
      { from: 1, to: 0, removed: false, merged: false },
      { from: 2, to: 1, removed: false, merged: false },
    ]);
    expect(result.spawn).not.toBeNull();
  });

  it('does not spawn or count a move when nothing changes', () => {
    const board = emptyBoard();
    board[0] = 2;

    const result = move2048(stateWith(board), 'left');

    expect(result.moved).toBe(false);
    expect(result.state.board).toEqual(board);
    expect(result.state.moves).toBe(0);
    expect(result.state.score).toBe(0);
    expect(result.transitions).toEqual([]);
    expect(result.spawn).toBeNull();
  });

  it('detects a blocked board as game over', () => {
    const board = [2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2];

    expect(has2048Moves(board)).toBe(false);

    const result = move2048(stateWith(board, { over: true }), 'left');
    expect(result.moved).toBe(false);
    expect(result.state.over).toBe(true);
  });

  it('flags a win when two 1024 tiles merge', () => {
    const board = emptyBoard();
    board[0] = 1024;
    board[1] = 1024;

    const result = move2048(stateWith(board), 'left');

    expect(result.state.won).toBe(true);
    expect(highest2048Tile(result.state.board)).toBe(2048);
    expect(result.state.score).toBe(2048);
  });
});

describe('sudoku engine', () => {
  it.each(['easy', 'medium', 'hard'] as const)('generates a unique-solution %s puzzle', (difficulty) => {
    const puzzle = generateSudokuPuzzle(20261209, difficulty);
    const clues = puzzle.puzzle.filter((value) => value !== 0).length;

    expect(countSudokuSolutions(puzzle.puzzle, 2)).toBe(1);
    expect(isSudokuSolved(puzzle.solution)).toBe(true);
    expect(puzzle.puzzle).toHaveLength(81);
    expect(clues).toBeGreaterThan(20);
    expect(clues).toBeLessThan(50);
    for (let index = 0; index < 81; index += 1) {
      if (puzzle.puzzle[index] !== 0) {
        expect(puzzle.solution[index]).toBe(puzzle.puzzle[index]);
      }
    }
  });

  it('keeps generation deterministic per seed and varied across seeds', () => {
    const first = generateSudokuPuzzle(7, 'medium');
    const second = generateSudokuPuzzle(7, 'medium');
    const other = generateSudokuPuzzle(8, 'medium');

    expect(first).toEqual(second);
    expect(first.puzzle).not.toEqual(other.puzzle);
  });

  it('keeps more clues on easy than on hard', () => {
    const easy = generateSudokuPuzzle(99, 'easy').puzzle.filter((value) => value !== 0).length;
    const hard = generateSudokuPuzzle(99, 'hard').puzzle.filter((value) => value !== 0).length;

    expect(easy).toBeGreaterThan(hard);
  });

  it('finds row and column conflicts', () => {
    const grid = new Array<number>(81).fill(0);
    grid[0] = 5;
    grid[1] = 5;
    grid[9] = 5;

    const conflicts = findSudokuConflicts(grid);

    expect(conflicts.has(0)).toBe(true);
    expect(conflicts.has(1)).toBe(true);
    expect(conflicts.has(9)).toBe(true);
    expect(conflicts.has(2)).toBe(false);
  });

  it('validates placements against row, column and box peers', () => {
    const grid = new Array<number>(81).fill(0);

    expect(isSudokuPlacementValid(grid, 0, 5)).toBe(true);

    grid[1] = 5;
    expect(isSudokuPlacementValid(grid, 0, 5)).toBe(false);

    grid[1] = 0;
    grid[9] = 5;
    expect(isSudokuPlacementValid(grid, 0, 5)).toBe(false);

    grid[9] = 0;
    grid[10] = 5;
    expect(isSudokuPlacementValid(grid, 0, 5)).toBe(false);
  });
});

describe('klotski engine', () => {
  it('creates the classic ten-piece layout with two empty cells', () => {
    const state = createKlotskiGame();
    const occupied = new Set<string>();

    for (const piece of state.pieces) {
      for (let row = piece.row; row < piece.row + piece.rows; row += 1) {
        for (let col = piece.col; col < piece.col + piece.cols; col += 1) {
          const key = `${row}:${col}`;
          expect(occupied.has(key)).toBe(false);
          occupied.add(key);
        }
      }
    }

    expect(state.pieces).toHaveLength(10);
    expect(occupied.size).toBe(18);
    expect(state.moves).toBe(0);
    expect(isKlotskiWon(state)).toBe(false);
  });

  it('only allows single-step moves into empty cells', () => {
    const state = createKlotskiGame();

    expect(canMoveKlotskiPiece(state, 'caocao', 'down')).toBe(false);
    expect(canMoveKlotskiPiece(state, 'soldier-1', 'up')).toBe(false);
    expect(canMoveKlotskiPiece(state, 'soldier-1', 'left')).toBe(false);
    expect(canMoveKlotskiPiece(state, 'soldier-1', 'right')).toBe(false);
    expect(canMoveKlotskiPiece(state, 'soldier-3', 'left')).toBe(false);
    expect(canMoveKlotskiPiece(state, 'soldier-1', 'down')).toBe(true);

    const moved = moveKlotskiPiece(state, 'soldier-1', 'down');

    expect(moved.moved).toBe(true);
    expect(moved.state.moves).toBe(1);
    expect(moved.state.pieces.find((piece) => piece.id === 'soldier-1')?.row).toBe(4);
    expect(moved.state.pieces.find((piece) => piece.id === 'soldier-1')?.col).toBe(1);
  });

  it('does not change the state when a move is illegal', () => {
    const state = createKlotskiGame();
    const blocked = moveKlotskiPiece(state, 'caocao', 'down');

    expect(blocked.moved).toBe(false);
    expect(blocked.state).toBe(state);
    expect(blocked.state.moves).toBe(0);
  });

  it('declares victory when Cao Cao reaches the bottom-center exit', () => {
    const state = createKlotskiGame();
    const wonState = {
      ...state,
      pieces: state.pieces.map((piece) => (piece.id === 'caocao' ? { ...piece, row: 3, col: 1 } : piece)),
    };

    expect(isKlotskiWon(wonState)).toBe(true);
  });

  it('computes legal slide range and supports multi-cell straight slides', () => {
    const initial = createKlotskiGame();
    expect(getKlotskiSlideRange(initial, 'soldier-1')).toEqual({ up: 0, down: 1, left: 0, right: 0 });
    expect(getKlotskiSlideRange(initial, 'soldier-3')).toEqual({ up: 0, down: 0, left: 0, right: 2 });

    const slid = slideKlotskiPiece(initial, 'soldier-3', 'right', 2);
    expect(slid.moved).toBe(true);
    expect(slid.state.moves).toBe(1);
    expect(slid.state.pieces.find((piece) => piece.id === 'soldier-3')).toMatchObject({ row: 4, col: 2 });

    const invalid = slideKlotskiPiece(initial, 'soldier-3', 'right', 3);
    expect(invalid.moved).toBe(false);
    expect(invalid.state).toBe(initial);
  });
});
