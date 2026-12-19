import { createSeededRandom } from './random';

export type Direction2048 = 'up' | 'down' | 'left' | 'right';

export interface Game2048State {
  board: number[];
  score: number;
  moves: number;
  won: boolean;
  over: boolean;
  rngSeed: number;
}

export interface Move2048Result {
  state: Game2048State;
  moved: boolean;
  gained: number;
  transitions: TileTransition2048[];
  spawn: { index: number; value: number } | null;
}

export interface TileTransition2048 {
  from: number;
  to: number;
  removed: boolean;
  merged: boolean;
}

const SIZE = 4;
const WINNING_TILE = 2048;

interface SlideEntry extends TileTransition2048 {
  value: number;
}

function spawnTile(
  board: readonly number[],
  rng: ReturnType<typeof createSeededRandom>,
): { board: number[]; index: number } {
  const emptyIndexes: number[] = [];
  for (let index = 0; index < board.length; index += 1) {
    if (board[index] === 0) emptyIndexes.push(index);
  }
  if (emptyIndexes.length === 0) return { board: [...board], index: -1 };

  const target = emptyIndexes[rng.int(emptyIndexes.length)]!;
  const next = [...board];
  next[target] = rng.next() < 0.9 ? 2 : 4;
  return { board: next, index: target };
}

function lineIndex(line: number, cell: number, direction: Direction2048): number {
  switch (direction) {
    case 'left':
      return line * SIZE + cell;
    case 'right':
      return line * SIZE + (SIZE - 1 - cell);
    case 'up':
      return cell * SIZE + line;
    case 'down':
      return (SIZE - 1 - cell) * SIZE + line;
  }
}

function slideLine(
  values: readonly number[],
  line: number,
  direction: Direction2048,
): { values: number[]; entries: SlideEntry[]; gained: number; moved: boolean } {
  const compact: Array<{ value: number; from: number }> = [];
  for (let cell = 0; cell < SIZE; cell += 1) {
    const value = values[cell]!;
    if (value !== 0) compact.push({ value, from: lineIndex(line, cell, direction) });
  }

  const slid: number[] = new Array<number>(SIZE).fill(0);
  const entries: SlideEntry[] = [];
  let gained = 0;
  let outCell = 0;

  for (let index = 0; index < compact.length; index += 1) {
    const current = compact[index]!;
    const next = compact[index + 1];
    const to = lineIndex(line, outCell, direction);

    if (next && current.value === next.value) {
      const combined = current.value * 2;
      slid[outCell] = combined;
      entries.push({ value: combined, from: current.from, to, removed: false, merged: true });
      entries.push({ value: current.value, from: next.from, to, removed: true, merged: true });
      gained += combined;
      index += 1;
    } else {
      slid[outCell] = current.value;
      entries.push({ value: current.value, from: current.from, to, removed: false, merged: false });
    }
    outCell += 1;
  }

  return {
    values: slid,
    entries,
    gained,
    moved: slid.some((value, index) => value !== values[index]),
  };
}

export function has2048Moves(board: readonly number[]): boolean {
  for (let index = 0; index < board.length; index += 1) {
    const value = board[index]!;
    if (value === 0) return true;
    if (index % SIZE < SIZE - 1 && board[index + 1] === value) return true;
    if (index < board.length - SIZE && board[index + SIZE] === value) return true;
  }
  return false;
}

export function highest2048Tile(board: readonly number[]): number {
  return board.reduce((highest, value) => Math.max(highest, value), 0);
}

export function create2048Game(seed = Date.now()): Game2048State {
  const rng = createSeededRandom(seed);
  let board = new Array<number>(SIZE * SIZE).fill(0);
  board = spawnTile(board, rng).board;
  board = spawnTile(board, rng).board;

  return {
    board,
    score: 0,
    moves: 0,
    won: false,
    over: false,
    rngSeed: rng.state,
  };
}

export function move2048(state: Game2048State, direction: Direction2048): Move2048Result {
  const board = [...state.board];
  const transitions: TileTransition2048[] = [];
  let gained = 0;
  let moved = false;

  for (let line = 0; line < SIZE; line += 1) {
    const values = Array.from({ length: SIZE }, (_, cell) => board[lineIndex(line, cell, direction)]!);
    const slid = slideLine(values, line, direction);
    gained += slid.gained;
    if (!slid.moved) continue;

    moved = true;
    for (const entry of slid.entries) {
      transitions.push({ from: entry.from, to: entry.to, removed: entry.removed, merged: entry.merged });
    }
    for (let cell = 0; cell < SIZE; cell += 1) {
      board[lineIndex(line, cell, direction)] = slid.values[cell]!;
    }
  }

  if (!moved) {
    return { state, moved: false, gained: 0, transitions: [], spawn: null };
  }

  const rng = createSeededRandom(state.rngSeed);
  const spawned = spawnTile(board, rng);
  const won = state.won || spawned.board.includes(WINNING_TILE);
  const spawn = spawned.index >= 0 ? { index: spawned.index, value: spawned.board[spawned.index]! } : null;

  return {
    state: {
      ...state,
      board: spawned.board,
      score: state.score + gained,
      moves: state.moves + 1,
      won,
      over: !has2048Moves(spawned.board),
      rngSeed: rng.state,
    },
    moved: true,
    gained,
    transitions,
    spawn,
  };
}
