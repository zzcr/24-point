import { createSeededRandom } from './random';

/**
 * 数织涂画：按行列数字线索涂格，涂出隐藏图案（3~6 年级）。
 * 预制像素图案反推线索，题库经求解器验唯一解（单测覆盖全部图案）。
 * 错误不判负：涂错只是温和提示数量，可随时改；完成的行列自动打叉。
 */

export type NonogramDifficulty = 'easy' | 'medium' | 'hard';

export interface NonogramShape {
  size: number;
}

export const NONOGRAM_SHAPE_BY_DIFFICULTY: Record<NonogramDifficulty, NonogramShape> = {
  easy: { size: 5 },
  medium: { size: 8 },
  hard: { size: 10 },
};

export function getNonogramShape(difficulty: NonogramDifficulty): NonogramShape {
  return NONOGRAM_SHAPE_BY_DIFFICULTY[difficulty];
}

export interface NonogramPattern {
  name: string;
  rows: readonly string[];
}

/** 预制图案（自创像素画），全部经求解器验唯一解。 */
export const NONOGRAM_PATTERNS: Record<NonogramDifficulty, readonly NonogramPattern[]> = {
  easy: [
    { name: '爱心', rows: ['.##.#', '#####', '#####', '.###.', '..#..'] },
    { name: '星星', rows: ['..#..', '.###.', '#####', '.#.#.', '#...#'] },
    { name: '苹果', rows: ['..#..', '.###.', '#####', '#####', '.###.'] },
    { name: '小屋', rows: ['..#..', '.###.', '#####', '.#.#.', '#####'] },
    { name: '小鱼', rows: ['..##.', '.####', '#####', '.####', '..##.'] },
    { name: '帆船', rows: ['..#..', '..##.', '..#..', '#####', '.###.'] },
  ],
  medium: [
    {
      name: '火箭',
      rows: ['...##...', '..####..', '..#..#..', '..####..', '.######.', '.##..##.', '##....##', '.#....#.'],
    },
    {
      name: '蘑菇',
      rows: ['..####..', '.######.', '##.##.##', '########', '...##...', '...##...', '..####..', '########'],
    },
    {
      name: '蝴蝶',
      rows: ['##....##', '###..###', '.######.', '..####..', '.######.', '###..###', '##....##', '.#....#.'],
    },
    {
      name: '松树',
      rows: ['...##...', '..####..', '.######.', '########', '..####..', '.######.', '...##...', '..####..'],
    },
    {
      name: '鲸鱼',
      rows: ['...#....', '...###..', '.######.', '########', '.#######', '..#####.', '.#...#..', '########'],
    },
    {
      name: '猫咪',
      rows: ['#......#', '##....##', '########', '##.##.##', '########', '.######.', '..####..', '.#....#.'],
    },
  ],
  hard: [
    {
      name: '城堡',
      rows: [
        '#..#..#..#', '#..#..#..#', '##########', '##########', '##..##..##',
        '##..##..##', '##########', '####..####', '####..####', '##########',
      ],
    },
    {
      name: '向日葵',
      rows: [
        '..#....#..', '.###..###.', '..######..', '.########.', '.##.##.##.',
        '.########.', '..######..', '....##....', '.#..##....', '..#####...',
      ],
    },
    {
      name: '火车',
      rows: [
        '..######..', '..#....#..', '..######..', '.########.', '##########',
        '##.####.##', '##########', '..##..##..', '.##....##.', '##########',
      ],
    },
    {
      name: '大象',
      rows: [
        '..######..', '.########.', '##.####.##', '##########', '.########.',
        '..######..', '..##..##..', '..##..##..', '.###..###.', '##########',
      ],
    },
    {
      name: '灯塔',
      rows: [
        '....##....', '...####...', '..######..', '...####...', '....##....',
        '...####...', '..######..', '.########.', '##########', '##########',
      ],
    },
    {
      name: '雪人',
      rows: [
        '...####...', '..#....#..', '..#.##.#..', '...####...', '.########.',
        '##.####.##', '##.####.##', '.########.', '..######..', '##########',
      ],
    },
  ],
};

/** 格子状态：0 未定，1 已涂，2 打叉。 */
export type NonogramCell = 0 | 1 | 2;
export type NonogramMode = 'fill' | 'cross';

export interface NonogramState {
  difficulty: NonogramDifficulty;
  size: number;
  patternName: string;
  /** 隐藏图案，1 为应涂格（行优先）。 */
  solution: number[];
  cells: number[];
  mode: NonogramMode;
  moves: number;
  won: boolean;
  rngSeed: number;
}

/** 一行/列的线索：连续涂格段长度，空行记 [0]。 */
export function nonogramLineClues(line: readonly number[]): number[] {
  const clues: number[] = [];
  let run = 0;
  for (const value of line) {
    if (value) run += 1;
    else if (run > 0) {
      clues.push(run);
      run = 0;
    }
  }
  if (run > 0) clues.push(run);
  return clues.length > 0 ? clues : [0];
}

export function nonogramClues(state: NonogramState): { rows: number[][]; cols: number[][] } {
  const { size, solution } = state;
  const rows: number[][] = [];
  const cols: number[][] = [];
  for (let r = 0; r < size; r += 1) {
    rows.push(nonogramLineClues(solution.slice(r * size, r * size + size)));
  }
  for (let c = 0; c < size; c += 1) {
    cols.push(nonogramLineClues(Array.from({ length: size }, (_, r) => solution[r * size + c]!)));
  }
  return { rows, cols };
}

export function createNonogramGame(
  seed: number,
  difficulty: NonogramDifficulty = 'easy',
): NonogramState {
  const shape = getNonogramShape(difficulty);
  const rng = createSeededRandom(seed);
  const patterns = NONOGRAM_PATTERNS[difficulty];
  const pattern = patterns[rng.int(patterns.length)]!;
  const solution = pattern.rows.flatMap((row) => [...row].map((char) => (char === '#' ? 1 : 0)));
  return {
    difficulty,
    size: shape.size,
    patternName: pattern.name,
    solution,
    cells: new Array<number>(shape.size * shape.size).fill(0),
    mode: 'fill',
    moves: 0,
    won: false,
    rngSeed: rng.state,
  };
}

export function isNonogramWon(state: NonogramState): boolean {
  return state.solution.every((expected, index) =>
    expected === 1 ? state.cells[index] === 1 : state.cells[index] !== 1,
  );
}

/** 涂错的格数（温和提示用，不判负）。 */
export function nonogramMistakes(state: NonogramState): number {
  return state.cells.filter(
    (cell, index) => cell === 1 && state.solution[index] === 0,
  ).length;
}

export function nonogramFilledCorrect(state: NonogramState): { filled: number; total: number } {
  const total = state.solution.filter((value) => value === 1).length;
  const filled = state.cells.filter(
    (cell, index) => cell === 1 && state.solution[index] === 1,
  ).length;
  return { filled, total };
}

/** 完成的行/列（涂格与图案完全一致）自动把剩余未定格打叉。 */
function autoCrossCompletedLines(state: NonogramState): void {
  const { size, solution, cells } = state;
  for (let r = 0; r < size; r += 1) {
    const done = Array.from({ length: size }, (_, c) => r * size + c).every(
      (index) => (solution[index] === 1) === (cells[index] === 1),
    );
    if (done) {
      for (let c = 0; c < size; c += 1) {
        if (cells[r * size + c] === 0) cells[r * size + c] = 2;
      }
    }
  }
  for (let c = 0; c < size; c += 1) {
    const done = Array.from({ length: size }, (_, r) => r * size + c).every(
      (index) => (solution[index] === 1) === (cells[index] === 1),
    );
    if (done) {
      for (let r = 0; r < size; r += 1) {
        if (cells[r * size + c] === 0) cells[r * size + c] = 2;
      }
    }
  }
}

export interface NonogramPaintResult {
  state: NonogramState;
  /** 本次涂的格是否涂对了（打叉/擦除时为 false）。 */
  correctFill: boolean;
}

/**
 * 把一格涂成 value（0 擦除/1 涂格/2 打叉）。
 * 无变化返回 null；涂后自动打叉完成行列并判定通关。
 */
export function paintNonogramCell(
  state: NonogramState,
  index: number,
  value: NonogramCell,
): NonogramPaintResult | null {
  if (state.won) return null;
  if (index < 0 || index >= state.cells.length) return null;
  if (state.cells[index] === value) return null;
  const next: NonogramState = { ...state, cells: [...state.cells], moves: state.moves + 1 };
  next.cells[index] = value;
  autoCrossCompletedLines(next);
  next.won = isNonogramWon(next);
  return { state: next, correctFill: value === 1 && state.solution[index] === 1 };
}

export function setNonogramMode(state: NonogramState, mode: NonogramMode): NonogramState {
  return state.mode === mode ? state : { ...state, mode };
}

/* ------------------------------------------------------------------ */
/* 求解器（题库唯一解校验）                                            */
/* ------------------------------------------------------------------ */

function linePlacements(size: number, clue: readonly number[]): number[][] {
  if (clue.length === 1 && clue[0] === 0) return [new Array<number>(size).fill(0)];
  const results: number[][] = [];
  const rec = (pos: number, clueIndex: number, current: number[]): void => {
    if (clueIndex === clue.length) {
      results.push([...current, ...new Array<number>(size - current.length).fill(0)]);
      return;
    }
    const length = clue[clueIndex]!;
    const rest =
      clue.slice(clueIndex + 1).reduce((sum, value) => sum + value, 0) +
      (clue.length - clueIndex - 1);
    for (let start = pos; start + length + rest <= size; start += 1) {
      const next = [
        ...current,
        ...new Array<number>(start - current.length).fill(0),
        ...new Array<number>(length).fill(1),
      ];
      if (clueIndex < clue.length - 1) next.push(0);
      rec(next.length, clueIndex + 1, next);
    }
  };
  rec(0, 0, []);
  return results;
}

/** 数线索的解个数（封顶 limit），题库图案应恰好 1 解。 */
export function countNonogramSolutions(
  rowClues: readonly (readonly number[])[],
  colClues: readonly (readonly number[])[],
  limit = 2,
): number {
  const size = rowClues.length;
  const rowOptions = rowClues.map((clue) => linePlacements(size, clue));
  const colOptions = colClues.map((clue) => linePlacements(size, clue));
  const order = Array.from({ length: size }, (_, row) => row).sort(
    (a, b) => rowOptions[a]!.length - rowOptions[b]!.length,
  );
  const chosen: { row: number; cells: number[] }[] = [];
  let count = 0;

  const feasible = (): boolean => {
    for (let col = 0; col < size; col += 1) {
      const ok = colOptions[col]!.some((placement) =>
        chosen.every(({ row, cells }) => placement[row] === cells[col]),
      );
      if (!ok) return false;
    }
    return true;
  };
  const rec = (index: number): void => {
    if (count >= limit) return;
    if (index === size) {
      count += 1;
      return;
    }
    const row = order[index]!;
    for (const option of rowOptions[row]!) {
      chosen.push({ row, cells: option });
      if (feasible()) rec(index + 1);
      chosen.pop();
      if (count >= limit) return;
    }
  };
  rec(0);
  return count;
}
