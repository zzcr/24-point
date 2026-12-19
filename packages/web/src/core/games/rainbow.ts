import { createSeededRandom } from './random';

/**
 * 彩虹连线：把相同颜色的两个圆点用线连起来，并铺满整个棋盘。
 * 关卡由哈密顿路径切分生成：先随机化一条铺满全盘的路径，
 * 再切成若干段，每段两端就是一对同色圆点——所以每关必有解。
 */

export type RainbowDifficulty = 'easy' | 'medium' | 'hard';

export interface RainbowShape {
  size: number;
  colorCount: number;
}

export const RAINBOW_SHAPE_BY_DIFFICULTY: Record<RainbowDifficulty, RainbowShape> = {
  easy: { size: 5, colorCount: 4 },
  medium: { size: 7, colorCount: 6 },
  hard: { size: 8, colorCount: 7 },
};

export function getRainbowShape(difficulty: RainbowDifficulty): RainbowShape {
  return RAINBOW_SHAPE_BY_DIFFICULTY[difficulty];
}

export interface RainbowState {
  difficulty: RainbowDifficulty;
  size: number;
  colorCount: number;
  /** 每种颜色的两个端点格子下标（行优先）。 */
  endpoints: [number, number][];
  /** 生成时的解（每色一段路径），仅用于存档校验，不展示。 */
  solution: number[][];
  /** 每种颜色当前已画的路径（从一端出发的格子序列）。 */
  paths: number[][];
  moves: number;
  won: boolean;
  rngSeed: number;
}

function neighborsOf(cell: number, size: number): number[] {
  const row = Math.floor(cell / size);
  const col = cell % size;
  const result: number[] = [];
  if (row > 0) result.push(cell - size);
  if (row < size - 1) result.push(cell + size);
  if (col > 0) result.push(cell - 1);
  if (col < size - 1) result.push(cell + 1);
  return result;
}

export function areRainbowCellsAdjacent(a: number, b: number, size: number): boolean {
  return neighborsOf(a, size).includes(b);
}

/**
 * 随机哈密顿路径：从蛇形路径出发，用 backbite 变换反复随机化。
 * 每次取路径一端，连到它在棋盘上的一个邻居格，再翻转中间一段，
 * 得到的仍是一条铺满全盘的路径。
 */
function randomHamiltonianPath(size: number, seed: number): { path: number[]; rngState: number } {
  const rng = createSeededRandom(seed);
  const path: number[] = [];
  for (let row = 0; row < size; row += 1) {
    if (row % 2 === 0) {
      for (let col = 0; col < size; col += 1) path.push(row * size + col);
    } else {
      for (let col = size - 1; col >= 0; col -= 1) path.push(row * size + col);
    }
  }
  const position = new Map(path.map((cell, index) => [cell, index]));
  const iterations = size * size * 30;
  for (let i = 0; i < iterations; i += 1) {
    const fromHead = rng.next() < 0.5;
    const endpoint = fromHead ? path[0]! : path[path.length - 1]!;
    const options = neighborsOf(endpoint, size).filter((cell) => {
      const index = position.get(cell)!;
      // 不能连到路径上相邻的那一格（无变化），其余都可以翻转。
      return fromHead ? index > 1 : index < path.length - 2;
    });
    if (options.length === 0) continue;
    const target = options[rng.int(options.length)]!;
    const index = position.get(target)!;
    const segment = fromHead ? path.slice(0, index) : path.slice(index + 1);
    segment.reverse();
    const next = fromHead
      ? [...segment, ...path.slice(index)]
      : [...path.slice(0, index + 1), ...segment];
    path.splice(0, path.length, ...next);
    path.forEach((cell, idx) => position.set(cell, idx));
  }
  return { path, rngState: rng.state };
}

/** 把总格数随机切成 colorCount 段，每段至少 3 格。 */
function cutLengths(total: number, colorCount: number, seed: number): number[] {
  const rng = createSeededRandom(seed);
  const min = 3;
  const lengths = new Array<number>(colorCount).fill(min);
  let rest = total - min * colorCount;
  while (rest > 0) {
    lengths[rng.int(colorCount)]! += 1;
    rest -= 1;
  }
  return rng.shuffle(lengths);
}

export function createRainbowGame(seed: number, difficulty: RainbowDifficulty = 'easy'): RainbowState {
  const shape = getRainbowShape(difficulty);
  const { path, rngState } = randomHamiltonianPath(shape.size, seed);
  const lengths = cutLengths(shape.size * shape.size, shape.colorCount, rngState);
  const solution: number[][] = [];
  let offset = 0;
  for (const length of lengths) {
    solution.push(path.slice(offset, offset + length));
    offset += length;
  }
  return {
    difficulty,
    size: shape.size,
    colorCount: shape.colorCount,
    endpoints: solution.map((segment) => [segment[0]!, segment[segment.length - 1]!] as [number, number]),
    solution,
    paths: solution.map(() => []),
    moves: 0,
    won: false,
    rngSeed: rngState,
  };
}

export function rainbowEndpointAt(
  state: RainbowState,
  cell: number,
): { color: number; which: 0 | 1 } | null {
  for (let color = 0; color < state.endpoints.length; color += 1) {
    const [a, b] = state.endpoints[color]!;
    if (cell === a) return { color, which: 0 };
    if (cell === b) return { color, which: 1 };
  }
  return null;
}

export function isRainbowColorComplete(state: RainbowState, color: number): boolean {
  const path = state.paths[color] ?? [];
  if (path.length < 2) return false;
  const [a, b] = state.endpoints[color]!;
  return (
    (path[0] === a && path[path.length - 1] === b) ||
    (path[0] === b && path[path.length - 1] === a)
  );
}

export function rainbowCoverage(state: RainbowState): { filled: number; total: number; percent: number } {
  const filled = new Set(state.paths.flat()).size;
  const total = state.size * state.size;
  return { filled, total, percent: Math.round((filled / total) * 100) };
}

export function isRainbowWon(state: RainbowState): boolean {
  const { filled, total } = rainbowCoverage(state);
  return (
    filled === total &&
    state.endpoints.every((_, color) => isRainbowColorComplete(state, color))
  );
}

function clonePaths(state: RainbowState): number[][] {
  return state.paths.map((path) => [...path]);
}

function withPaths(state: RainbowState, paths: number[][], moves: number): RainbowState {
  const next: RainbowState = { ...state, paths, moves, won: false };
  next.won = isRainbowWon(next);
  return next;
}

/**
 * 按下某格开始/继续一条线：
 * - 按在圆点上：从该圆点重新画这一色；
 * - 按在已有路径上：截断到该格，从那里继续。
 * 返回 null 表示该格不能起笔。
 */
export function startRainbowPath(state: RainbowState, cell: number): { state: RainbowState; color: number } | null {
  if (state.won) return null;
  const endpoint = rainbowEndpointAt(state, cell);
  if (endpoint) {
    const paths = clonePaths(state);
    paths[endpoint.color] = [cell];
    return { state: withPaths(state, paths, state.moves), color: endpoint.color };
  }
  for (let color = 0; color < state.paths.length; color += 1) {
    const index = state.paths[color]!.indexOf(cell);
    if (index >= 0) {
      const paths = clonePaths(state);
      paths[color] = paths[color]!.slice(0, index + 1);
      return { state: withPaths(state, paths, state.moves), color };
    }
  }
  return null;
}

export interface RainbowExtendResult {
  state: RainbowState;
  /** 本步是否刚连通这一色。 */
  completed: boolean;
}

/**
 * 把 color 的线延伸一格到 cell（必须与当前线尾相邻）：
 * - 退回上一格：擦除最后一格；
 * - 碰到自己的线：截断到那里；
 * - 碰到别色的线：别色的线被截断到交叉点之前；
 * - 别色的圆点不能进入；自己的另一端圆点进入即连通。
 */
export function extendRainbowPath(
  state: RainbowState,
  color: number,
  cell: number,
): RainbowExtendResult | null {
  if (state.won) return null;
  const path = state.paths[color];
  if (!path || path.length === 0) return null;
  if (isRainbowColorComplete(state, color)) return null;
  const tail = path[path.length - 1]!;
  if (cell === tail) return null;
  if (!areRainbowCellsAdjacent(tail, cell, state.size)) return null;

  const paths = clonePaths(state);

  // 回退擦除。
  if (path.length >= 2 && cell === path[path.length - 2]) {
    paths[color] = path.slice(0, -1);
    return { state: withPaths(state, paths, state.moves), completed: false };
  }
  // 碰到自己的线：截断。
  const ownIndex = path.indexOf(cell);
  if (ownIndex >= 0) {
    paths[color] = path.slice(0, ownIndex + 1);
    return { state: withPaths(state, paths, state.moves), completed: false };
  }
  // 别色圆点不可进入；自己另一端圆点进入即连通。
  const endpoint = rainbowEndpointAt(state, cell);
  if (endpoint && endpoint.color !== color) return null;

  // 交叉别色的线：对方截断到交叉点之前（保留其起始圆点）。
  for (let other = 0; other < paths.length; other += 1) {
    if (other === color) continue;
    const index = paths[other]!.indexOf(cell);
    if (index >= 0) {
      paths[other] = paths[other]!.slice(0, index);
    }
  }

  paths[color] = [...path, cell];
  const next = withPaths(state, paths, state.moves + 1);
  return { state: next, completed: isRainbowColorComplete(next, color) };
}
