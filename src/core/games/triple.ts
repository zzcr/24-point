import { createSeededRandom } from './random';

/**
 * 星芽三图消：点选堆叠图案入槽，三个相同自动消除（温和版）。
 * 逆向生成保证可解：先定每格堆叠层数，再按「层数从高到低」的
 * 可取顺序把图案三个一组赋型——沿这个顺序点选，槽里永远是
 * 三个相同凑齐即消，不会爆槽，所以每局必有解。
 * 工具（撤销/洗牌/移出）全部免费不限次，不做地狱难度与广告复活。
 */

export type TripleDifficulty = 'easy' | 'medium' | 'hard';

export interface TripleShape {
  cols: number;
  rows: number;
  /** 图案种类数；每种恰好 3 张。 */
  typeCount: number;
  maxLayer: number;
  slotCapacity: number;
}

export const TRIPLE_SHAPE_BY_DIFFICULTY: Record<TripleDifficulty, TripleShape> = {
  easy: { cols: 5, rows: 4, typeCount: 6, maxLayer: 2, slotCapacity: 9 },
  medium: { cols: 6, rows: 5, typeCount: 10, maxLayer: 3, slotCapacity: 8 },
  hard: { cols: 6, rows: 6, typeCount: 14, maxLayer: 4, slotCapacity: 7 },
};

export function getTripleShape(difficulty: TripleDifficulty): TripleShape {
  return TRIPLE_SHAPE_BY_DIFFICULTY[difficulty];
}

/** 自创主题图案（通用 emoji 组合，不用任何现成游戏素材）。 */
export const TRIPLE_ICONS = [
  '⭐', '🌙', '🚀', '🪐', '🌍', '🍎', '🍓',
  '🍇', '🐶', '🐱', '🐰', '🦊', '🌸', '🎈',
] as const;

export type TripleTileStatus = 'board' | 'slot' | 'holding' | 'cleared';

export interface TripleTile {
  id: number;
  /** 图案下标 0..typeCount-1。 */
  type: number;
  row: number;
  col: number;
  /** 堆叠层，0 为最底层；同格高层未取走时低层被盖住不可点。 */
  layer: number;
  status: TripleTileStatus;
}

export interface TripleState {
  difficulty: TripleDifficulty;
  cols: number;
  rows: number;
  typeCount: number;
  slotCapacity: number;
  tiles: TripleTile[];
  /** 槽中牌 id（顺序即展示顺序，同图案相邻）。 */
  slot: number[];
  /** 移出区牌 id，点选可放回槽。 */
  holding: number[];
  moves: number;
  won: boolean;
  rngSeed: number;
}

export function tripleTileCount(difficulty: TripleDifficulty): number {
  return getTripleShape(difficulty).typeCount * 3;
}

/** 牌是否被同格更高层的牌盖住（还在牌堆里且层更高）。 */
export function isTripleTileCovered(state: TripleState, tile: TripleTile): boolean {
  return state.tiles.some(
    (other) =>
      other.status === 'board' &&
      other.row === tile.row &&
      other.col === tile.col &&
      other.layer > tile.layer,
  );
}

export function isTripleTilePickable(state: TripleState, tile: TripleTile): boolean {
  return tile.status === 'board' && !isTripleTileCovered(state, tile);
}

export function tripleClearedCount(state: TripleState): number {
  return state.tiles.filter((tile) => tile.status === 'cleared').length;
}

export function tripleRemainingCount(state: TripleState): number {
  return state.tiles.length - tripleClearedCount(state);
}

/** 槽满且未通关：温和提示用工具，不判负。 */
export function isTripleStuck(state: TripleState): boolean {
  return !state.won && state.slot.length >= state.slotCapacity;
}

export function isTripleWon(state: TripleState): boolean {
  return state.tiles.every((tile) => tile.status === 'cleared');
}

export function createTripleGame(seed: number, difficulty: TripleDifficulty = 'easy'): TripleState {
  const shape = getTripleShape(difficulty);
  const rng = createSeededRandom(seed);
  const total = shape.typeCount * 3;
  const cells = shape.cols * shape.rows;

  // 每格堆高：只占约三分之二格子，其余张数往上叠，形成真正的堆叠。
  const heights = new Array<number>(cells).fill(0);
  const order = rng.shuffle(Array.from({ length: cells }, (_, index) => index));
  const occupiedCount = Math.min(cells, Math.max(Math.ceil(total / shape.maxLayer), Math.round(total * 0.65)));
  const occupied = order.slice(0, occupiedCount);
  for (const cell of occupied) heights[cell] = 1;
  let placed = occupiedCount;
  while (placed < total) {
    const candidates = occupied.filter((cell) => heights[cell]! < shape.maxLayer);
    const cell = candidates[rng.int(candidates.length)]!;
    heights[cell]! += 1;
    placed += 1;
  }

  const tiles: TripleTile[] = [];
  heights.forEach((height, cell) => {
    const row = Math.floor(cell / shape.cols);
    const col = cell % shape.cols;
    for (let layer = 0; layer < height; layer += 1) {
      tiles.push({ id: tiles.length, type: 0, row, col, layer, status: 'board' });
    }
  });

  // 逆向赋型：按层从高到低（同层随机）的可取顺序，三个一组同图案。
  const pickOrder = rng
    .shuffle(tiles)
    .sort((a, b) => b.layer - a.layer);
  const typeSequence = rng.shuffle(
    Array.from({ length: shape.typeCount }, (_, type) => type),
  );
  pickOrder.forEach((tile, index) => {
    tile.type = typeSequence[Math.floor(index / 3)]!;
  });

  return {
    difficulty,
    cols: shape.cols,
    rows: shape.rows,
    typeCount: shape.typeCount,
    slotCapacity: shape.slotCapacity,
    tiles,
    slot: [],
    holding: [],
    moves: 0,
    won: false,
    rngSeed: rng.state,
  };
}

function cloneState(state: TripleState): TripleState {
  return {
    ...state,
    tiles: state.tiles.map((tile) => ({ ...tile })),
    slot: [...state.slot],
    holding: [...state.holding],
  };
}

/** 把牌插入槽中同图案旁边；凑齐三张立即消除。返回是否刚消除一组。 */
function insertIntoSlot(state: TripleState, tileId: number): boolean {
  const tile = state.tiles[tileId]!;
  tile.status = 'slot';
  const sameIndexes = state.slot.filter((id) => state.tiles[id]!.type === tile.type);
  if (sameIndexes.length > 0) {
    const insertAt = state.slot.indexOf(sameIndexes[sameIndexes.length - 1]!) + 1;
    state.slot.splice(insertAt, 0, tileId);
  } else {
    state.slot.push(tileId);
  }
  const group = state.slot.filter((id) => state.tiles[id]!.type === tile.type);
  if (group.length >= 3) {
    for (const id of group.slice(0, 3)) state.tiles[id]!.status = 'cleared';
    state.slot = state.slot.filter((id) => state.tiles[id]!.status === 'slot');
    return true;
  }
  return false;
}

export interface TriplePickResult {
  state: TripleState;
  /** 本步是否刚消除一组。 */
  cleared: boolean;
}

/** 点选牌堆里一张可取的牌入槽。被盖住/已不在牌堆/槽满时返回 null。 */
export function pickTripleTile(state: TripleState, tileId: number): TriplePickResult | null {
  if (state.won || isTripleStuck(state)) return null;
  const tile = state.tiles[tileId];
  if (!tile || !isTripleTilePickable(state, tile)) return null;
  const next = cloneState(state);
  const cleared = insertIntoSlot(next, tileId);
  next.moves = state.moves + 1;
  next.won = isTripleWon(next);
  return { state: next, cleared };
}

/** 把移出区一张牌放回槽（槽满时返回 null）。 */
export function returnTripleHolding(state: TripleState, tileId: number): TriplePickResult | null {
  if (state.won || isTripleStuck(state)) return null;
  const tile = state.tiles[tileId];
  if (!tile || tile.status !== 'holding') return null;
  const next = cloneState(state);
  next.holding = next.holding.filter((id) => id !== tileId);
  const cleared = insertIntoSlot(next, tileId);
  next.won = isTripleWon(next);
  return { state: next, cleared };
}

/** 移出工具：把槽中前 3 张移到移出区腾位置，免费不限次。 */
export function moveOutTripleSlot(state: TripleState): TripleState | null {
  if (state.won || state.slot.length === 0) return null;
  const next = cloneState(state);
  const moved = next.slot.splice(0, 3);
  for (const id of moved) next.tiles[id]!.status = 'holding';
  next.holding = [...next.holding, ...moved];
  return next;
}

/**
 * 洗牌工具：把牌堆里剩余牌的图案重新赋型，免费不限次。
 * 仍按层从高到低的可取顺序赋型，并优先补齐槽中已有的图案，
 * 尽量保持可解；图案总数不变。
 */
export function shuffleTripleBoard(state: TripleState, seed: number): TripleState | null {
  if (state.won) return null;
  const boardTiles = state.tiles.filter((tile) => tile.status === 'board');
  if (boardTiles.length < 2) return null;
  const rng = createSeededRandom(seed);

  const remainingByType = new Array<number>(state.typeCount).fill(0);
  for (const tile of boardTiles) remainingByType[tile.type]! += 1;
  const slotByType = new Array<number>(state.typeCount).fill(0);
  for (const id of state.slot) slotByType[state.tiles[id]!.type]! += 1;

  // 赋型序列：先补槽中缺的张数，其余按图案成组打散组序。
  // 序列是牌堆剩余图案的一个排列，总数不变（移出区/已消不参与）。
  const sequence: number[] = [];
  const remainingByTypeCopy = [...remainingByType];
  for (let type = 0; type < state.typeCount; type += 1) {
    const need = slotByType[type]! > 0 ? 3 - slotByType[type]! : 0;
    const fill = Math.min(need, remainingByTypeCopy[type]!);
    for (let i = 0; i < fill; i += 1) sequence.push(type);
    remainingByTypeCopy[type]! -= fill;
  }
  const groups: number[][] = [];
  for (let type = 0; type < state.typeCount; type += 1) {
    if (remainingByTypeCopy[type]! > 0) {
      groups.push(new Array<number>(remainingByTypeCopy[type]!).fill(type));
    }
  }
  for (const group of rng.shuffle(groups)) sequence.push(...group);

  const next = cloneState(state);
  const pickOrder = rng
    .shuffle(next.tiles.filter((tile) => tile.status === 'board'))
    .sort((a, b) => b.layer - a.layer);
  pickOrder.forEach((tile, index) => {
    tile.type = sequence[index]!;
  });
  next.rngSeed = rng.state;
  return next;
}
