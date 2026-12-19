import { describe, expect, it } from 'vitest';
import { create2048Game, has2048Moves, highest2048Tile, move2048, type Game2048State } from '@/core/games/game2048';
import {
  assertValidKlotskiLayout,
  canMoveKlotskiPiece,
  createKlotskiGame,
  getKlotskiSlideRange,
  isKlotskiWon,
  listKlotskiLayouts,
  moveKlotskiPiece,
  slideKlotskiPiece,
} from '@/core/games/klotski';
import { KLOTSKI_LAYOUTS } from '@/core/games/klotskiLayouts.generated';
import {
  createMemoryGame,
  flipMemoryCard,
  getMemoryShape,
  isMemoryCardFaceUp,
  resolveMemoryMismatch,
} from '@/core/games/memory';
import {
  canSlideTile,
  createSlideGame,
  createSolvedSlideBoard,
  isSlideSolved,
  moveSlideBlank,
  slideTileAt,
} from '@/core/games/slide';
import {
  canPourWater,
  countWaterRuns,
  createWaterSortGame,
  getWaterSortShape,
  isWaterSortWon,
  pourWater,
  selectWaterTube,
  topRunLength,
} from '@/core/games/watersort';
import {
  countSudokuSolutions,
  createSudokuSeed,
  findSudokuConflicts,
  generateDistinctSudokuPuzzle,
  generateSudokuPuzzle,
  getSudokuLevelLabel,
  getSudokuRunClueTarget,
  getSudokuShape,
  isSudokuPlacementValid,
  isSudokuSolved,
  sameSudokuGrid,
  SUDOKU_RUN_LENGTH,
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
  it.each([
    ['easy', 4, 16],
    ['medium', 6, 36],
    ['hard', 9, 81],
  ] as const)('generates a unique-solution %s %s×%s puzzle', (difficulty, size, cellCount) => {
    const shape = getSudokuShape(difficulty);
    const puzzle = generateSudokuPuzzle(20261209, difficulty);
    const clues = puzzle.puzzle.filter((value) => value !== 0).length;

    expect(puzzle.size).toBe(size);
    expect(puzzle.puzzle).toHaveLength(cellCount);
    expect(countSudokuSolutions(puzzle.puzzle, 2)).toBe(1);
    expect(isSudokuSolved(puzzle.solution)).toBe(true);
    expect(clues).toBeGreaterThanOrEqual(shape.clueTarget);
    expect(clues).toBeLessThan(cellCount);
    for (let index = 0; index < cellCount; index += 1) {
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

  it('当连续开局时应该尽量避开上一题盘面', () => {
    const first = generateDistinctSudokuPuzzle('easy');
    const second = generateDistinctSudokuPuzzle('easy', first.puzzle);

    expect(sameSudokuGrid(first.puzzle, second.puzzle)).toBe(false);
    expect(createSudokuSeed(1, 0.1)).not.toBe(createSudokuSeed(1, 0.1));
  });

  it('当同尺寸赛题推进时应该线索目标逐题变少', () => {
    expect(SUDOKU_RUN_LENGTH).toBe(5);
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      for (let level = 1; level < SUDOKU_RUN_LENGTH; level += 1) {
        expect(getSudokuRunClueTarget(difficulty, level)).toBeLessThanOrEqual(
          getSudokuRunClueTarget(difficulty, level - 1),
        );
      }
    }
    expect(getSudokuLevelLabel(0)).toBe('偏易');
    expect(getSudokuLevelLabel(SUDOKU_RUN_LENGTH - 1)).toBe('挑战');

    const easier = generateSudokuPuzzle(42, 'easy', getSudokuRunClueTarget('easy', 0));
    const harder = generateSudokuPuzzle(42, 'easy', getSudokuRunClueTarget('easy', SUDOKU_RUN_LENGTH - 1));
    const easyClues = easier.puzzle.filter((value) => value !== 0).length;
    const hardClues = harder.puzzle.filter((value) => value !== 0).length;
    expect(easyClues).toBeGreaterThanOrEqual(hardClues);
  });

  it('grows board size from easy to hard', () => {
    const easy = generateSudokuPuzzle(99, 'easy');
    const medium = generateSudokuPuzzle(99, 'medium');
    const hard = generateSudokuPuzzle(99, 'hard');

    expect(easy.size).toBeLessThan(medium.size);
    expect(medium.size).toBeLessThan(hard.size);
  });

  it('finds row and column conflicts on a 4×4 board', () => {
    const grid = new Array<number>(16).fill(0);
    grid[0] = 2;
    grid[1] = 2;
    grid[4] = 2;

    const conflicts = findSudokuConflicts(grid);

    expect(conflicts.has(0)).toBe(true);
    expect(conflicts.has(1)).toBe(true);
    expect(conflicts.has(4)).toBe(true);
    expect(conflicts.has(2)).toBe(false);
  });

  it('validates placements against row, column and box peers', () => {
    const grid = new Array<number>(16).fill(0);

    expect(isSudokuPlacementValid(grid, 0, 2)).toBe(true);

    grid[1] = 2;
    expect(isSudokuPlacementValid(grid, 0, 2)).toBe(false);

    grid[1] = 0;
    grid[4] = 2;
    expect(isSudokuPlacementValid(grid, 0, 2)).toBe(false);

    grid[4] = 0;
    grid[5] = 2;
    expect(isSudokuPlacementValid(grid, 0, 2)).toBe(false);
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

    expect(state.layoutName).toBe('横刀立马');
    expect(state.pieces).toHaveLength(10);
    expect(occupied.size).toBe(18);
    expect(state.moves).toBe(0);
    expect(isKlotskiWon(state)).toBe(false);
  });

  it('当按难度分档时应该提供由易到难的经典名局', () => {
    for (const layout of KLOTSKI_LAYOUTS) {
      expect(() => assertValidKlotskiLayout(layout)).not.toThrow();
    }

    const easy = listKlotskiLayouts('easy');
    const medium = listKlotskiLayouts('medium');
    const hard = listKlotskiLayouts('hard');

    expect(easy.map((layout) => layout.name)).toEqual(['比翼横空', '捷足先登', '兵临曹营']);
    expect(medium[0]!.minSteps).toBeLessThanOrEqual(medium[1]!.minSteps);
    expect(medium[1]!.minSteps).toBeLessThanOrEqual(medium[2]!.minSteps);
    expect(easy[easy.length - 1]!.minSteps).toBeLessThanOrEqual(medium[0]!.minSteps);
    expect(medium[medium.length - 1]!.minSteps).toBeLessThanOrEqual(hard[0]!.minSteps);
    expect(hard.map((layout) => layout.name)).toContain('横刀立马');
    expect(createKlotskiGame('easy', 0).layoutName).toBe('比翼横空');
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

describe('memory engine', () => {
  it('creates a deterministic board sized by difficulty', () => {
    const easy = createMemoryGame(42, 'easy');
    const again = createMemoryGame(42, 'easy');
    const hard = createMemoryGame(7, 'hard');

    expect(easy).toEqual(again);
    expect(easy.cards).toHaveLength(getMemoryShape('easy').pairCount * 2);
    expect(easy.rows).toBe(3);
    expect(easy.cols).toBe(4);
    expect(hard.cards).toHaveLength(20);
    expect(hard.rows).toBe(4);
    expect(hard.cols).toBe(5);

    const counts = new Map<string, number>();
    for (const card of easy.cards) {
      counts.set(card.symbol, (counts.get(card.symbol) ?? 0) + 1);
    }
    expect([...counts.values()].every((count) => count === 2)).toBe(true);
  });

  it('matches identical pairs and ignores already matched cards', () => {
    let state = createMemoryGame(1, 'easy');
    const symbol = state.cards[0]!.symbol;
    const twin = state.cards.findIndex((card, index) => index > 0 && card.symbol === symbol);
    expect(twin).toBeGreaterThan(0);

    const first = flipMemoryCard(state, 0);
    expect(first.kind).toBe('flip');
    state = first.kind === 'flip' ? first.state : state;

    const matched = flipMemoryCard(state, twin);
    expect(matched.kind).toBe('match');
    if (matched.kind !== 'match') return;
    state = matched.state;
    expect(state.matchedPairs).toBe(1);
    expect(state.moves).toBe(1);
    expect(isMemoryCardFaceUp(state, 0)).toBe(true);
    expect(flipMemoryCard(state, 0).kind).toBe('ignored');
  });

  it('locks on mismatch until resolved, then can win by clearing the board', () => {
    let state = createMemoryGame(99, 'easy');
    const firstSymbol = state.cards[0]!.symbol;
    const mismatchIndex = state.cards.findIndex((card) => card.symbol !== firstSymbol);
    expect(mismatchIndex).toBeGreaterThan(0);

    const firstFlip = flipMemoryCard(state, 0);
    expect(firstFlip.kind).toBe('flip');
    if (firstFlip.kind !== 'flip') return;
    state = firstFlip.state;

    const mismatch = flipMemoryCard(state, mismatchIndex);
    expect(mismatch.kind).toBe('mismatch');
    if (mismatch.kind !== 'mismatch') return;
    expect(mismatch.state.locked).toBe(true);
    expect(flipMemoryCard(mismatch.state, 2).kind).toBe('ignored');

    state = resolveMemoryMismatch(mismatch.state);
    expect(state.locked).toBe(false);
    expect(state.flipped).toEqual([]);

    const pair = createMemoryGame(3, 'easy');
    const symbol = pair.cards[0]!.symbol;
    const twin = pair.cards.findIndex((card, index) => index > 0 && card.symbol === symbol);
    const almost = {
      ...pair,
      cards: pair.cards.map((card, index) => ({
        ...card,
        matched: index !== 0 && index !== twin,
      })),
      matchedPairs: getMemoryShape('easy').pairCount - 1,
      flipped: [] as number[],
      moves: 5,
      locked: false,
      won: false,
    };
    const open = flipMemoryCard(almost, 0);
    expect(open.kind).toBe('flip');
    if (open.kind !== 'flip') return;
    const won = flipMemoryCard(open.state, twin);
    expect(won.kind).toBe('won');
    if (won.kind !== 'won') return;
    expect(won.state.won).toBe(true);
  });
});

describe('slide engine', () => {
  it('creates solvable boards sized by difficulty and keeps seed stable', () => {
    const first = createSlideGame(21, 'easy');
    const second = createSlideGame(21, 'easy');
    const hard = createSlideGame(8, 'hard');

    expect(first).toEqual(second);
    expect(first.size).toBe(3);
    expect(first.tiles).toHaveLength(9);
    expect(hard.size).toBe(5);
    expect(hard.tiles).toHaveLength(25);
    expect(isSlideSolved(first.tiles, first.size)).toBe(false);
    expect(first.tiles.filter((value) => value === 0)).toHaveLength(1);
  });

  it('only slides tiles adjacent to the blank and marks a solved board', () => {
    const solved = createSolvedSlideBoard(3);
    expect(isSlideSolved(solved, 3)).toBe(true);

    const state = {
      difficulty: 'easy' as const,
      size: 3,
      tiles: [1, 2, 3, 4, 5, 6, 7, 0, 8],
      moves: 0,
      won: false,
    };

    expect(canSlideTile(state, 8)).toBe(true);
    expect(canSlideTile(state, 5)).toBe(false);

    const moved = slideTileAt(state, 8);
    expect(moved.moved).toBe(true);
    expect(moved.state.tiles).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 0]);
    expect(moved.state.won).toBe(true);
    expect(moved.state.moves).toBe(1);

    const byBlank = moveSlideBlank(state, 'right');
    expect(byBlank.moved).toBe(true);
    expect(byBlank.state.tiles).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 0]);
  });

  it('slides a whole row segment toward the blank in one tap', () => {
    // 空格 5 6 7 在一行：点 7，5/6/7 一起左移，空格到 7 原位置。
    const state = {
      difficulty: 'medium' as const,
      size: 4,
      tiles: [1, 2, 3, 4, 0, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
      moves: 0,
      won: false,
    };
    expect(canSlideTile(state, 7)).toBe(true);
    const moved = slideTileAt(state, 7);
    expect(moved.moved).toBe(true);
    expect(moved.state.tiles).toEqual([1, 2, 3, 4, 5, 6, 7, 0, 8, 9, 10, 11, 12, 13, 14, 15]);
    expect(moved.movedTiles).toEqual([5, 6, 7]);
    expect(moved.direction).toBe('left');
    // 计步按移动格数：整段滑一次 = 逐个滑三次，与旧最佳同口径。
    expect(moved.state.moves).toBe(3);
  });

  it('slides a column segment and only the part up to the tapped tile', () => {
    const state = {
      difficulty: 'medium' as const,
      size: 4,
      tiles: [1, 2, 3, 4, 5, 0, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
      moves: 0,
      won: false,
    };
    // 点空格正下方第二格（9）：只移 9 上面那段，13 不动。
    const partial = slideTileAt(state, 9);
    expect(partial.moved).toBe(true);
    expect(partial.state.tiles).toEqual([1, 2, 3, 4, 5, 9, 6, 7, 8, 0, 10, 11, 12, 13, 14, 15]);
    expect(partial.movedTiles).toEqual([9]);
    expect(partial.direction).toBe('up');
    expect(partial.state.moves).toBe(1);

    // 点同列最下方（13）：9/13 一起上移。
    const whole = slideTileAt(state, 13);
    expect(whole.state.tiles).toEqual([1, 2, 3, 4, 5, 9, 6, 7, 8, 13, 10, 11, 12, 0, 14, 15]);
    expect(whole.movedTiles).toEqual([9, 13]);
    expect(whole.state.moves).toBe(2);

    // 不在空格同行/同列的方块不可滑。
    expect(canSlideTile(state, 15)).toBe(false);
    expect(slideTileAt(state, 15).moved).toBe(false);
    expect(canSlideTile(state, 5)).toBe(false);
  });
});

describe('watersort engine', () => {
  it('creates a scrambled board sized by difficulty with two empty tubes', () => {
    const first = createWaterSortGame(11, 'easy');
    const again = createWaterSortGame(11, 'easy');
    const hard = createWaterSortGame(5, 'hard');
    const easyShape = getWaterSortShape('easy');
    const hardShape = getWaterSortShape('hard');

    expect(first).toEqual(again);
    expect(first.tubes).toHaveLength(easyShape.colors + easyShape.emptyTubes);
    expect(first.tubes.filter((tube) => tube.length === 0).length).toBeGreaterThanOrEqual(1);
    expect(hard.tubes).toHaveLength(hardShape.colors + hardShape.emptyTubes);
    expect(isWaterSortWon(first.tubes, first.capacity)).toBe(false);

    const layerCounts = new Map<number, number>();
    for (const tube of first.tubes) {
      for (const layer of tube) {
        layerCounts.set(layer, (layerCounts.get(layer) ?? 0) + 1);
      }
    }
    expect([...layerCounts.values()].every((count) => count === first.capacity)).toBe(true);
  });

  it('当按难度分级时应该拉开颜色数与乱序色段', () => {
    const easyRuns: number[] = [];
    const mediumRuns: number[] = [];
    const hardRuns: number[] = [];
    for (let seed = 1; seed <= 16; seed += 1) {
      const easy = createWaterSortGame(seed * 17, 'easy');
      const medium = createWaterSortGame(seed * 17, 'medium');
      const hard = createWaterSortGame(seed * 17, 'hard');
      expect(easy.colors).toBe(4);
      expect(medium.colors).toBe(6);
      expect(hard.colors).toBe(8);
      expect(easy.tubes).toHaveLength(6);
      expect(medium.tubes).toHaveLength(8);
      expect(hard.tubes).toHaveLength(10);
      expect(isWaterSortWon(easy.tubes, easy.capacity)).toBe(false);
      expect(isWaterSortWon(hard.tubes, hard.capacity)).toBe(false);
      easyRuns.push(countWaterRuns(easy.tubes));
      mediumRuns.push(countWaterRuns(medium.tubes));
      hardRuns.push(countWaterRuns(hard.tubes));
    }
    const avg = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
    expect(avg(mediumRuns)).toBeGreaterThan(avg(easyRuns));
    expect(avg(hardRuns)).toBeGreaterThan(avg(mediumRuns));
    expect(avg(hardRuns)).toBeGreaterThan(avg(easyRuns) + 5);
    // 16 个 seed × 3 档共 48 局，每局生成都要拒绝采样 + BFS 可解校验，
    // 单跑实测约 7.7 秒，全量并行跑时约 15.7 秒，超过 Vitest 默认 5 秒超时，
    // 故单独放宽到 60 秒。
  }, 60_000);

  it('pours matching top runs into empty or same-color tubes and can win', () => {
    const state = {
      difficulty: 'easy' as const,
      capacity: 4,
      colors: 2,
      tubes: [[1, 1, 2, 2], [2, 2, 1, 1], [], []],
      selected: null,
      moves: 0,
      won: false,
    };

    expect(topRunLength(state.tubes[0]!)).toBe(2);
    expect(canPourWater(state.tubes, 0, 2, 4)).toBe(true);
    expect(canPourWater(state.tubes, 0, 1, 4)).toBe(false);

    const selected = selectWaterTube(state, 0);
    expect(selected.kind).toBe('select');
    if (selected.kind !== 'select') return;

    const poured = selectWaterTube(selected.state, 2);
    expect(poured.kind).toBe('pour');
    if (poured.kind !== 'pour') return;
    expect(poured.amount).toBe(2);
    expect(poured.state.tubes[0]).toEqual([1, 1]);
    expect(poured.state.tubes[2]).toEqual([2, 2]);
    expect(poured.state.moves).toBe(1);

    const almost = {
      ...state,
      tubes: [[1, 1, 1, 1], [2, 2, 2], [2], []],
    };
    const finish = pourWater(almost, 2, 1);
    expect(finish.moved).toBe(true);
    expect(finish.state.won).toBe(true);
    expect(isWaterSortWon(finish.state.tubes, 4)).toBe(true);
  });
});
