import { createSeededRandom, type SeededRandom } from './random';

export type WaterSortDifficulty = 'easy' | 'medium' | 'hard';

/** 颜色编号从 1 起；瓶内数组 index 0 为底部。 */
export type WaterTube = number[];

export interface WaterSortShape {
  colors: number;
  capacity: number;
  emptyTubes: number;
  /** 开局至少要有这么多连续同色段，越高越碎。 */
  minRuns: number;
}

export interface WaterSortState {
  difficulty: WaterSortDifficulty;
  capacity: number;
  colors: number;
  tubes: WaterTube[];
  selected: number | null;
  moves: number;
  won: boolean;
}

export type WaterSortSelectResult =
  | { kind: 'ignored' }
  | { kind: 'select'; state: WaterSortState }
  | { kind: 'deselect'; state: WaterSortState }
  | { kind: 'pour'; state: WaterSortState; from: number; to: number; amount: number }
  | { kind: 'blocked'; state: WaterSortState };

export const WATER_SORT_CAPACITY = 4;

/**
 * 三档拉开：颜色数 + 开局色段碎片度。
 * 注意：混色瓶不能靠「合法倾倒」从已解生成，必须直接发层。
 */
export const WATER_SORT_SHAPE_BY_DIFFICULTY: Record<WaterSortDifficulty, WaterSortShape> = {
  easy: { colors: 4, capacity: WATER_SORT_CAPACITY, emptyTubes: 2, minRuns: 8 },
  medium: { colors: 6, capacity: WATER_SORT_CAPACITY, emptyTubes: 2, minRuns: 14 },
  hard: { colors: 8, capacity: WATER_SORT_CAPACITY, emptyTubes: 2, minRuns: 22 },
};

export function getWaterSortShape(difficulty: WaterSortDifficulty): WaterSortShape {
  return WATER_SORT_SHAPE_BY_DIFFICULTY[difficulty];
}

export function cloneWaterTubes(tubes: readonly WaterTube[]): WaterTube[] {
  return tubes.map((tube) => [...tube]);
}

export function topColor(tube: readonly number[]): number | null {
  if (tube.length === 0) return null;
  return tube[tube.length - 1]!;
}

export function topRunLength(tube: readonly number[]): number {
  if (tube.length === 0) return 0;
  const color = tube[tube.length - 1]!;
  let count = 0;
  for (let index = tube.length - 1; index >= 0; index -= 1) {
    if (tube[index] !== color) break;
    count += 1;
  }
  return count;
}

/** 全盘连续同色段数量，用于衡量开局乱度。 */
export function countWaterRuns(tubes: readonly WaterTube[]): number {
  let runs = 0;
  for (const tube of tubes) {
    for (let index = 0; index < tube.length; index += 1) {
      if (index === 0 || tube[index] !== tube[index - 1]) runs += 1;
    }
  }
  return runs;
}

export function isTubeComplete(tube: readonly number[], capacity: number): boolean {
  if (tube.length === 0) return true;
  if (tube.length !== capacity) return false;
  const color = tube[0]!;
  return tube.every((layer) => layer === color);
}

export function isWaterSortWon(tubes: readonly WaterTube[], capacity: number): boolean {
  return tubes.every((tube) => isTubeComplete(tube, capacity));
}

export function canPourWater(tubes: readonly WaterTube[], from: number, to: number, capacity: number): boolean {
  if (from === to) return false;
  if (from < 0 || to < 0 || from >= tubes.length || to >= tubes.length) return false;
  const source = tubes[from]!;
  const target = tubes[to]!;
  if (source.length === 0) return false;
  if (target.length >= capacity) return false;
  const color = topColor(source);
  if (color === null) return false;
  const targetTop = topColor(target);
  if (targetTop !== null && targetTop !== color) return false;
  return true;
}

export function pourAmount(tubes: readonly WaterTube[], from: number, to: number, capacity: number): number {
  if (!canPourWater(tubes, from, to, capacity)) return 0;
  const source = tubes[from]!;
  const target = tubes[to]!;
  const space = capacity - target.length;
  return Math.min(topRunLength(source), space);
}

export function pourWater(
  state: WaterSortState,
  from: number,
  to: number,
): { state: WaterSortState; moved: boolean; amount: number } {
  const amount = pourAmount(state.tubes, from, to, state.capacity);
  if (amount <= 0 || state.won) {
    return { state, moved: false, amount: 0 };
  }

  const tubes = cloneWaterTubes(state.tubes);
  const source = tubes[from]!;
  const target = tubes[to]!;
  const color = source[source.length - 1]!;
  for (let step = 0; step < amount; step += 1) {
    source.pop();
    target.push(color);
  }

  const next: WaterSortState = {
    ...state,
    tubes,
    selected: null,
    moves: state.moves + 1,
    won: isWaterSortWon(tubes, state.capacity),
  };
  return { state: next, moved: true, amount };
}

export function selectWaterTube(state: WaterSortState, index: number): WaterSortSelectResult {
  if (state.won) return { kind: 'ignored' };
  if (index < 0 || index >= state.tubes.length) return { kind: 'ignored' };

  if (state.selected === null) {
    if (state.tubes[index]!.length === 0) return { kind: 'ignored' };
    return { kind: 'select', state: { ...state, selected: index, tubes: cloneWaterTubes(state.tubes) } };
  }

  if (state.selected === index) {
    return { kind: 'deselect', state: { ...state, selected: null, tubes: cloneWaterTubes(state.tubes) } };
  }

  const poured = pourWater(state, state.selected, index);
  if (!poured.moved) {
    if (state.tubes[index]!.length > 0) {
      return { kind: 'select', state: { ...state, selected: index, tubes: cloneWaterTubes(state.tubes) } };
    }
    return { kind: 'blocked', state };
  }

  return {
    kind: 'pour',
    state: poured.state,
    from: state.selected,
    to: index,
    amount: poured.amount,
  };
}

function encodeTubes(tubes: readonly WaterTube[]): string {
  return tubes.map((tube) => tube.join(',')).join('|');
}

function listLegalPours(tubes: readonly WaterTube[], capacity: number): Array<[number, number]> {
  const options: Array<[number, number]> = [];
  for (let from = 0; from < tubes.length; from += 1) {
    for (let to = 0; to < tubes.length; to += 1) {
      if (canPourWater(tubes, from, to, capacity)) options.push([from, to]);
    }
  }
  return options;
}

function applyPourClone(tubes: readonly WaterTube[], from: number, to: number, capacity: number): WaterTube[] {
  const next = cloneWaterTubes(tubes);
  const amount = pourAmount(next, from, to, capacity);
  const color = topColor(next[from]!)!;
  for (let step = 0; step < amount; step += 1) {
    next[from]!.pop();
    next[to]!.push(color);
  }
  return next;
}

/** 有限 BFS：两空瓶下绝大多数随机构局可解；超限时当作可解，避免卡死开局。 */
export function isWaterSortSolvable(tubes: readonly WaterTube[], capacity: number, limit = 25000): boolean {
  if (isWaterSortWon(tubes, capacity)) return true;
  const start = cloneWaterTubes(tubes);
  const queue: WaterTube[][] = [start];
  const seen = new Set<string>([encodeTubes(start)]);
  let head = 0;

  while (head < queue.length && seen.size < limit) {
    const current = queue[head++]!;
    for (const [from, to] of listLegalPours(current, capacity)) {
      const next = applyPourClone(current, from, to, capacity);
      const key = encodeTubes(next);
      if (seen.has(key)) continue;
      if (isWaterSortWon(next, capacity)) return true;
      seen.add(key);
      queue.push(next);
    }
  }

  return seen.size >= limit;
}

function buildLayerBag(colors: number, capacity: number): number[] {
  const layers: number[] = [];
  for (let color = 1; color <= colors; color += 1) {
    for (let layer = 0; layer < capacity; layer += 1) {
      layers.push(color);
    }
  }
  return layers;
}

function dealTubes(layers: readonly number[], colors: number, capacity: number, emptyTubes: number): WaterTube[] {
  const tubes: WaterTube[] = Array.from({ length: colors }, () => []);
  let cursor = 0;
  for (const tube of tubes) {
    for (let slot = 0; slot < capacity; slot += 1) {
      tube.push(layers[cursor++]!);
    }
  }
  for (let index = 0; index < emptyTubes; index += 1) {
    tubes.push([]);
  }
  return tubes;
}

function tryDealPuzzle(rng: SeededRandom, shape: WaterSortShape): WaterTube[] | null {
  const layers = rng.shuffle(buildLayerBag(shape.colors, shape.capacity));
  const tubes = dealTubes(layers, shape.colors, shape.capacity, shape.emptyTubes);
  if (isWaterSortWon(tubes, shape.capacity)) return null;
  if (countWaterRuns(tubes) < shape.minRuns) return null;
  if (!isWaterSortSolvable(tubes, shape.capacity)) return null;
  return tubes;
}

export function createWaterSortGame(seed: number, difficulty: WaterSortDifficulty = 'easy'): WaterSortState {
  const shape = getWaterSortShape(difficulty);
  const rng = createSeededRandom(seed);

  let tubes: WaterTube[] | null = null;
  for (let attempt = 0; attempt < 80; attempt += 1) {
    tubes = tryDealPuzzle(rng, shape);
    if (tubes) break;
  }

  // 极端情况下放宽乱度，仍尽量保证可解
  if (!tubes) {
    for (let attempt = 0; attempt < 80; attempt += 1) {
      const layers = rng.shuffle(buildLayerBag(shape.colors, shape.capacity));
      const candidate = dealTubes(layers, shape.colors, shape.capacity, shape.emptyTubes);
      if (isWaterSortWon(candidate, shape.capacity)) continue;
      if (!isWaterSortSolvable(candidate, shape.capacity)) continue;
      tubes = candidate;
      break;
    }
  }

  if (!tubes) {
    const layers = rng.shuffle(buildLayerBag(shape.colors, shape.capacity));
    tubes = dealTubes(layers, shape.colors, shape.capacity, shape.emptyTubes);
  }

  return {
    difficulty,
    capacity: shape.capacity,
    colors: shape.colors,
    tubes,
    selected: null,
    moves: 0,
    won: false,
  };
}
