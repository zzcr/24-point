import { createSeededRandom } from './random';

export type WaterSortDifficulty = 'easy' | 'medium' | 'hard';

/** 颜色编号从 1 起；瓶内数组 index 0 为底部。 */
export type WaterTube = number[];

export interface WaterSortShape {
  colors: number;
  capacity: number;
  emptyTubes: number;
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

export const WATER_SORT_SHAPE_BY_DIFFICULTY: Record<WaterSortDifficulty, WaterSortShape> = {
  easy: { colors: 4, capacity: WATER_SORT_CAPACITY, emptyTubes: 2 },
  medium: { colors: 5, capacity: WATER_SORT_CAPACITY, emptyTubes: 2 },
  hard: { colors: 6, capacity: WATER_SORT_CAPACITY, emptyTubes: 2 },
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
    // 目标非法时，改选有液体的新源瓶；空瓶保持原选中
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

function createSolvedTubes(colors: number, capacity: number, emptyTubes: number): WaterTube[] {
  const tubes: WaterTube[] = [];
  for (let color = 1; color <= colors; color += 1) {
    tubes.push(Array.from({ length: capacity }, () => color));
  }
  for (let index = 0; index < emptyTubes; index += 1) {
    tubes.push([]);
  }
  return tubes;
}

function listScramblePours(tubes: readonly WaterTube[], capacity: number): Array<[number, number]> {
  const options: Array<[number, number]> = [];
  for (let from = 0; from < tubes.length; from += 1) {
    for (let to = 0; to < tubes.length; to += 1) {
      if (!canPourWater(tubes, from, to, capacity)) continue;
      options.push([from, to]);
    }
  }
  return options;
}

/** 洗牌时每次只倒 1 层，避免整管同色对倒导致局面仍算已解。 */
function applyScramblePourInPlace(tubes: WaterTube[], from: number, to: number, capacity: number): void {
  if (!canPourWater(tubes, from, to, capacity)) return;
  const color = topColor(tubes[from]!)!;
  tubes[from]!.pop();
  tubes[to]!.push(color);
}

export function createWaterSortGame(
  seed: number,
  difficulty: WaterSortDifficulty = 'easy',
  scrambleMoves?: number,
): WaterSortState {
  const shape = getWaterSortShape(difficulty);
  const rng = createSeededRandom(seed);
  const tubes = createSolvedTubes(shape.colors, shape.capacity, shape.emptyTubes);
  const steps = scrambleMoves ?? shape.colors * shape.capacity * 6;

  for (let step = 0; step < steps; step += 1) {
    const emptyCount = tubes.filter((tube) => tube.length === 0).length;
    let options = listScramblePours(tubes, shape.capacity);
    if (emptyCount <= 1) {
      const keepEmpty = options.filter(([from, to]) => {
        const target = tubes[to]!;
        const source = tubes[from]!;
        const fillsLastEmpty = target.length === 0;
        const freesSource = source.length === 1;
        if (fillsLastEmpty && !freesSource) return false;
        return true;
      });
      if (keepEmpty.length > 0) options = keepEmpty;
    }
    if (options.length === 0) break;
    const [from, to] = options[rng.int(options.length)]!;
    applyScramblePourInPlace(tubes, from, to, shape.capacity);
  }

  // 极小概率仍已解，再拆几步
  let guard = 0;
  while (isWaterSortWon(tubes, shape.capacity) && guard < 40) {
    const options = listScramblePours(tubes, shape.capacity);
    if (options.length === 0) break;
    const [from, to] = options[rng.int(options.length)]!;
    applyScramblePourInPlace(tubes, from, to, shape.capacity);
    guard += 1;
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
