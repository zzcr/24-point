import { createSeededRandom } from './random';
import type { ArcadeDifficulty } from './types';

/**
 * 星芽消消乐引擎（纯函数）：滑动交换三消 + 目标制关卡。
 * 引擎产出连锁事件序列（每波清除集合/特殊生成/落定棋盘快照），
 * 组件只按事件播动画，规则与动画解耦。元素为自创星球/星石，
 * 形状+颜色双编码；名称素材文案不抄任何商业产品。
 */

export type Match3Difficulty = ArcadeDifficulty;
export type Match3Special = 'none' | 'row' | 'col' | 'bomb' | 'rainbow';
export type Match3TargetType = 'collect' | 'score' | 'cloud';

/** 元素种数上限 6；kind 6 为彩虹星专用。 */
export const MATCH3_RAINBOW_KIND = 6;

export interface Match3Cell {
  id: number;
  kind: number;
  special: Match3Special;
}

export interface Match3Target {
  type: Match3TargetType;
  /** collect 目标的元素种；其余为 -1。 */
  kind: number;
  need: number;
  got: number;
}

export interface Match3State {
  difficulty: Match3Difficulty;
  size: number;
  kindCount: number;
  cells: Match3Cell[];
  /** 星云层数（按位置，不随元素下落），0 无、1 一层、2 两层。 */
  clouds: number[];
  target: Match3Target;
  movesLeft: number;
  moves: number;
  score: number;
  won: boolean;
  over: boolean;
  nextId: number;
  rngSeed: number;
}

export interface Match3Wave {
  clearedIndices: number[];
  clearedIds: number[];
  spawnedIndex: number | null;
  /** 本波触发的特殊元素（组件播光束/波纹/牵引用）。 */
  triggeredSpecials: { index: number; special: Match3Special; kind: number }[];
  spawnedSpecial: Match3Special | null;
  boardAfter: Match3Cell[];
  cloudsAfter: number[];
  gained: number;
  combo: number;
}

export interface Match3SwapResult {
  state: Match3State;
  waves: Match3Wave[];
  gained: number;
  shuffled: boolean;
  shuffleBoard: Match3Cell[] | null;
}

export interface Match3Shape {
  size: number;
  kindCount: number;
  moves: number;
}

export function getMatch3Shape(difficulty: Match3Difficulty): Match3Shape {
  if (difficulty === 'easy') return { size: 7, kindCount: 5, moves: 26 };
  if (difficulty === 'medium') return { size: 8, kindCount: 5, moves: 24 };
  return { size: 8, kindCount: 6, moves: 22 };
}

interface MatchGroup {
  indices: number[];
  kind: number;
  orientation: 'row' | 'col';
}

export function findMatch3Groups(cells: readonly Match3Cell[], size: number): MatchGroup[] {
  const groups: MatchGroup[] = [];
  for (let row = 0; row < size; row += 1) {
    let runStart = 0;
    for (let col = 1; col <= size; col += 1) {
      const kind = cells[row * size + runStart]!.kind;
      const current = col < size ? cells[row * size + col]!.kind : -1;
      if (current !== kind) {
        if (kind !== MATCH3_RAINBOW_KIND && col - runStart >= 3) {
          groups.push({
            indices: Array.from({ length: col - runStart }, (_, i) => row * size + runStart + i),
            kind,
            orientation: 'row',
          });
        }
        runStart = col;
      }
    }
  }
  for (let col = 0; col < size; col += 1) {
    let runStart = 0;
    for (let row = 1; row <= size; row += 1) {
      const kind = cells[runStart * size + col]!.kind;
      const current = row < size ? cells[row * size + col]!.kind : -1;
      if (current !== kind) {
        if (kind !== MATCH3_RAINBOW_KIND && row - runStart >= 3) {
          groups.push({
            indices: Array.from({ length: row - runStart }, (_, i) => (runStart + i) * size + col),
            kind,
            orientation: 'col',
          });
        }
        runStart = row;
      }
    }
  }
  return groups;
}

function areAdjacent(a: number, b: number, size: number): boolean {
  const ax = a % size;
  const ay = Math.floor(a / size);
  const bx = b % size;
  const by = Math.floor(b / size);
  return Math.abs(ax - bx) + Math.abs(ay - by) === 1;
}

export function findMatch3Hint(cells: readonly Match3Cell[], size: number): [number, number] | null {
  for (let index = 0; index < cells.length; index += 1) {
    if (cells[index]!.special === 'rainbow') {
      const right = index % size < size - 1 ? index + 1 : index - 1;
      return [index, right];
    }
  }
  for (let index = 0; index < cells.length; index += 1) {
    const neighbors = [index % size < size - 1 ? index + 1 : -1, index + size < cells.length ? index + size : -1];
    for (const next of neighbors) {
      if (next < 0) continue;
      const swapped = [...cells];
      [swapped[index], swapped[next]] = [swapped[next]!, swapped[index]!];
      if (findMatch3Groups(swapped, size).length > 0) return [index, next];
      if (cells[index]!.special !== 'none' || cells[next]!.special !== 'none') return [index, next];
    }
  }
  return null;
}

function generateBoard(
  seed: number,
  size: number,
  kindCount: number,
  startId: number,
): { cells: Match3Cell[]; rngSeed: number; nextId: number } {
  let rngSeed = seed;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const rng = createSeededRandom(rngSeed);
    const cells: Match3Cell[] = [];
    let id = startId;
    for (let row = 0; row < size; row += 1) {
      for (let col = 0; col < size; col += 1) {
        let kind = rng.int(kindCount);
        // 避免生成即三连：与左二/上二同种则换一种。
        for (let guard = 0; guard < 12; guard += 1) {
          const leftTwo =
            col >= 2 && cells[row * size + col - 1]!.kind === kind && cells[row * size + col - 2]!.kind === kind;
          const upTwo =
            row >= 2 && cells[(row - 1) * size + col]!.kind === kind && cells[(row - 2) * size + col]!.kind === kind;
          if (!leftTwo && !upTwo) break;
          kind = (kind + 1 + rng.int(kindCount - 1)) % kindCount;
        }
        cells.push({ id: id++, kind, special: 'none' });
      }
    }
    rngSeed = rng.state;
    if (findMatch3Groups(cells, size).length === 0 && findMatch3Hint(cells, size)) {
      return { cells, rngSeed, nextId: id };
    }
  }
  // 极端兜底：棋盘格花纹必然无三连且有解法附近交换，理论不可达。
  const cells = Array.from({ length: size * size }, (_, index) => ({
    id: startId + index,
    kind: (Math.floor(index / size) + (index % size) * 2) % kindCount,
    special: 'none' as Match3Special,
  }));
  return { cells, rngSeed, nextId: startId + size * size };
}

export function createMatch3Game(seed: number, difficulty: Match3Difficulty): Match3State {
  const shape = getMatch3Shape(difficulty);
  const generated = generateBoard(seed, shape.size, shape.kindCount, 1);
  const rng = createSeededRandom(generated.rngSeed);
  const clouds = Array(shape.size * shape.size).fill(0);
  let target: Match3Target;
  const roll = rng.next();
  if (difficulty === 'hard' && roll < 0.4) {
    // 星云障碍只在困难档出现：散布 8 朵，2 朵双层。
    const positions = rng.shuffle(Array.from({ length: shape.size * shape.size }, (_, i) => i)).slice(0, 8);
    let layers = 0;
    positions.forEach((position, index) => {
      clouds[position] = index < 2 ? 2 : 1;
      layers += clouds[position];
    });
    target = { type: 'cloud', kind: -1, need: layers, got: 0 };
  } else if (roll < 0.65) {
    const kind = rng.int(shape.kindCount);
    const need = difficulty === 'easy' ? 18 : difficulty === 'medium' ? 22 : 24;
    target = { type: 'collect', kind, need, got: 0 };
  } else {
    const need = difficulty === 'easy' ? 4500 : difficulty === 'medium' ? 6000 : 7000;
    target = { type: 'score', kind: -1, need, got: 0 };
  }
  return {
    difficulty,
    size: shape.size,
    kindCount: shape.kindCount,
    cells: generated.cells,
    clouds,
    target,
    movesLeft: shape.moves,
    moves: 0,
    score: 0,
    won: false,
    over: false,
    nextId: generated.nextId,
    rngSeed: rng.state,
  };
}

/** 展开特殊元素触发：清除集合迭代扩张（行/列/3×3/彩虹清同色）。 */
function expandSpecials(cells: readonly Match3Cell[], size: number, initial: ReadonlySet<number>): Set<number> {
  const cleared = new Set(initial);
  const queue = [...initial];
  while (queue.length > 0) {
    const index = queue.pop()!;
    const cell = cells[index]!;
    const col = index % size;
    const row = Math.floor(index / size);
    const add = (target: number) => {
      if (!cleared.has(target)) {
        cleared.add(target);
        queue.push(target);
      }
    };
    if (cell.special === 'row') {
      for (let c = 0; c < size; c += 1) add(row * size + c);
    } else if (cell.special === 'col') {
      for (let r = 0; r < size; r += 1) add(r * size + col);
    } else if (cell.special === 'bomb') {
      for (let r = Math.max(0, row - 1); r <= Math.min(size - 1, row + 1); r += 1) {
        for (let c = Math.max(0, col - 1); c <= Math.min(size - 1, col + 1); c += 1) {
          add(r * size + c);
        }
      }
    } else if (cell.special === 'rainbow') {
      // 被波及的彩虹星清除全屏最常见的一种。
      const counts = new Map<number, number>();
      for (const item of cells) {
        if (item.kind !== MATCH3_RAINBOW_KIND) counts.set(item.kind, (counts.get(item.kind) ?? 0) + 1);
      }
      let bestKind = 0;
      let bestCount = -1;
      for (const [kind, count] of counts) {
        if (count > bestCount) {
          bestKind = kind;
          bestCount = count;
        }
      }
      cells.forEach((item, i) => {
        if (item.kind === bestKind) add(i);
      });
    }
  }
  return cleared;
}

interface SpawnPlan {
  index: number;
  kind: number;
  special: Match3Special;
}

function planSpecialSpawn(groups: MatchGroup[], swapTarget: number): SpawnPlan | null {
  // L/T 形：横竖组共享格 → 星爆果。
  const membership = new Map<number, MatchGroup[]>();
  for (const group of groups) {
    for (const index of group.indices) {
      membership.set(index, [...(membership.get(index) ?? []), group]);
    }
  }
  for (const [index, owners] of membership) {
    if (owners.length >= 2) return { index, kind: owners[0]!.kind, special: 'bomb' };
  }
  const longest = [...groups].sort((a, b) => b.indices.length - a.indices.length)[0];
  if (!longest || longest.indices.length < 4) return null;
  const index = longest.indices.includes(swapTarget)
    ? swapTarget
    : longest.indices[Math.floor(longest.indices.length / 2)]!;
  if (longest.indices.length >= 5) return { index, kind: MATCH3_RAINBOW_KIND, special: 'rainbow' };
  return { index, kind: longest.kind, special: longest.orientation === 'row' ? 'row' : 'col' };
}

function applyGravity(
  cells: Match3Cell[],
  size: number,
  kindCount: number,
  cleared: ReadonlySet<number>,
  spawn: SpawnPlan | null,
  nextId: number,
  rngSeed: number,
): { cells: Match3Cell[]; nextId: number; rngSeed: number; spawnedIndex: number | null } {
  const rng = createSeededRandom(rngSeed);
  const next: (Match3Cell | null)[] = cells.map((cell, index) =>
    cleared.has(index) && index !== spawn?.index ? null : cell,
  );
  let spawnedId: number | null = null;
  if (spawn) {
    next[spawn.index] = { id: nextId, kind: spawn.kind, special: spawn.special };
    spawnedId = nextId;
    nextId += 1;
  }
  for (let col = 0; col < size; col += 1) {
    const stack: Match3Cell[] = [];
    for (let row = size - 1; row >= 0; row -= 1) {
      const cell = next[row * size + col];
      if (cell) stack.push(cell);
    }
    for (let row = size - 1; row >= 0; row -= 1) {
      const cell = stack[size - 1 - row];
      next[row * size + col] = cell ?? { id: nextId++, kind: rng.int(kindCount), special: 'none' };
    }
  }
  const finalCells = next as Match3Cell[];
  return {
    cells: finalCells,
    nextId,
    rngSeed: rng.state,
    spawnedIndex: spawnedId === null ? null : finalCells.findIndex((cell) => cell.id === spawnedId),
  };
}

function shuffleKinds(cells: Match3Cell[], size: number, rngSeed: number): { cells: Match3Cell[]; rngSeed: number } {
  let seed = rngSeed;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const rng = createSeededRandom(seed);
    const movable = cells.filter((cell) => cell.special === 'none');
    const kinds = rng.shuffle(movable.map((cell) => cell.kind));
    let cursor = 0;
    const shuffled = cells.map((cell) => (cell.special === 'none' ? { ...cell, kind: kinds[cursor++]! } : cell));
    seed = rng.state;
    if (findMatch3Groups(shuffled, size).length === 0 && findMatch3Hint(shuffled, size)) {
      return { cells: shuffled, rngSeed: seed };
    }
  }
  return { cells, rngSeed: seed };
}

export function swapMatch3(state: Match3State, a: number, b: number): Match3SwapResult | null {
  const { size, kindCount } = state;
  if (state.over || state.won || a === b || !areAdjacent(a, b, size)) return null;
  let cells = [...state.cells];
  [cells[a], cells[b]] = [cells[b]!, cells[a]!];
  const cellA = cells[a]!;
  const cellB = cells[b]!;

  // 彩虹星交换：清全屏对方种（双彩虹清屏）。
  let forcedClear: Set<number> | null = null;
  if (cellA.special === 'rainbow' || cellB.special === 'rainbow') {
    forcedClear = new Set([a, b]);
    if (cellA.special === 'rainbow' && cellB.special === 'rainbow') {
      cells.forEach((_, index) => forcedClear!.add(index));
    } else {
      const targetKind = cellA.special === 'rainbow' ? cellB.kind : cellA.kind;
      cells.forEach((cell, index) => {
        if (cell.kind === targetKind) forcedClear!.add(index);
      });
    }
  }

  const firstGroups = findMatch3Groups(cells, size);
  const specialSwap = cellA.special !== 'none' || cellB.special !== 'none';
  if (!forcedClear && firstGroups.length === 0 && !specialSwap) return null;
  if (!forcedClear && firstGroups.length === 0 && specialSwap) {
    forcedClear = new Set([a, b].filter((index) => cells[index]!.special !== 'none'));
  }

  let clouds = [...state.clouds];
  let nextId = state.nextId;
  let rngSeed = state.rngSeed;
  let score = state.score;
  let gainedTotal = 0;
  const target = { ...state.target };
  const waves: Match3Wave[] = [];
  let combo = 0;
  let pendingForced = forcedClear;
  let swapTarget = b;

  for (let guard = 0; guard < 30; guard += 1) {
    const groups = pendingForced ? [] : findMatch3Groups(cells, size);
    if (!pendingForced && groups.length === 0) break;
    combo += 1;
    const spawn = pendingForced ? null : planSpecialSpawn(groups, swapTarget);
    const initial = pendingForced ?? new Set(groups.flatMap((group) => group.indices));
    const cleared = expandSpecials(cells, size, initial);
    if (spawn) cleared.delete(spawn.index);
    const gained = cleared.size * 60 * combo;
    gainedTotal += gained;
    score += gained;
    if (target.type === 'collect') {
      for (const index of cleared) {
        if (cells[index]!.kind === target.kind) target.got += 1;
      }
    }
    // 星云：与清除格相邻的位置散一层。
    if (target.type === 'cloud') {
      const touched = new Set<number>();
      for (const index of cleared) {
        const col = index % size;
        const row = Math.floor(index / size);
        const neighbors = [
          col > 0 ? index - 1 : -1,
          col < size - 1 ? index + 1 : -1,
          row > 0 ? index - size : -1,
          row < size - 1 ? index + size : -1,
          index,
        ];
        for (const neighbor of neighbors) {
          if (neighbor >= 0 && clouds[neighbor]! > 0 && !touched.has(neighbor)) {
            touched.add(neighbor);
            clouds[neighbor] = clouds[neighbor]! - 1;
            target.got += 1;
          }
        }
      }
    }
    const clearedIds = [...cleared].map((index) => cells[index]!.id);
    const triggeredSpecials = [...cleared]
      .filter((index) => cells[index]!.special !== 'none')
      .map((index) => ({ index, special: cells[index]!.special, kind: cells[index]!.kind }));
    const gravity = applyGravity(cells, size, kindCount, cleared, spawn, nextId, rngSeed);
    cells = gravity.cells;
    nextId = gravity.nextId;
    rngSeed = gravity.rngSeed;
    waves.push({
      clearedIndices: [...cleared],
      clearedIds,
      spawnedIndex: gravity.spawnedIndex,
      triggeredSpecials,
      spawnedSpecial: spawn?.special ?? null,
      boardAfter: cells.map((cell) => ({ ...cell })),
      cloudsAfter: [...clouds],
      gained,
      combo,
    });
    pendingForced = null;
    swapTarget = -1;
  }

  if (target.type === 'score') target.got = score;
  const movesLeft = state.movesLeft - 1;
  const won = target.got >= target.need;
  let shuffled = false;
  let shuffleBoard: Match3Cell[] | null = null;
  if (!won && movesLeft > 0 && !findMatch3Hint(cells, size)) {
    const result = shuffleKinds(cells, size, rngSeed);
    cells = result.cells;
    rngSeed = result.rngSeed;
    shuffled = true;
    shuffleBoard = cells.map((cell) => ({ ...cell }));
  }

  const nextState: Match3State = {
    ...state,
    cells,
    clouds,
    target,
    movesLeft,
    moves: state.moves + 1,
    score,
    won,
    over: won || movesLeft <= 0,
    nextId,
    rngSeed,
  };
  return { state: nextState, waves, gained: gainedTotal, shuffled, shuffleBoard };
}

/** 达标后剩余步数转奖励分（组件逐个点爆动画后调用）。 */
export function finalizeMatch3Win(state: Match3State): { state: Match3State; bonus: number } {
  if (!state.won) return { state, bonus: 0 };
  const bonus = state.movesLeft * 180;
  return {
    state: { ...state, score: state.score + bonus, movesLeft: 0 },
    bonus,
  };
}

export function match3TargetText(state: Match3State): string {
  if (state.target.type === 'collect') return `收集 ${state.target.need} 颗星球`;
  if (state.target.type === 'cloud') return `吹散 ${state.target.need} 层星云`;
  return `达到 ${state.target.need} 分`;
}

/** 交换手感纯函数（组件动画与单测共用，避免时序数字散落）。 */
export function match3DragCommits(offsetPx: number, cellPx: number, velocityPxPerMs: number): boolean {
  if (cellPx <= 0) return false;
  return Math.abs(offsetPx) >= cellPx * 0.32 || Math.abs(velocityPxPerMs) >= 0.35;
}

/** 成交吸附时长：按剩余距离 110–170ms。remainingRatio 0=已到邻格，1=整格未动。 */
export function match3SwapDuration(remainingRatio: number): number {
  const ratio = Math.max(0, Math.min(1, remainingRatio));
  return Math.round(110 + ratio * 60);
}

/**
 * 拖动视觉位移（死区补偿）：原始位移先扣 4px 死区，4–12px 区间平滑放大到 1:1，
 * 起拖第一帧位移 ≤2px，不再跨阈值跳满 8px；12px 后恒差约 2px 跟手。
 */
export function match3DragVisualOffset(rawPx: number): number {
  const abs = Math.abs(rawPx);
  if (abs <= 4) return 0;
  const over = abs - 4;
  const ramp = over >= 8 ? 1 : 0.5 + (over / 8) * 0.5;
  return Math.sign(rawPx) * over * ramp;
}

/** 成交吸附时长按松手速度连续计算：慢拖不被吸走，快甩不被拖慢，90–180ms。 */
export function match3SnapDuration(remainingPx: number, velocityPxPerMs: number): number {
  const speed = Math.max(Math.abs(velocityPxPerMs), 0.25);
  return Math.round(Math.max(90, Math.min(180, Math.abs(remainingPx) / speed)));
}

/** 未成交弹回时长按位移 120–160ms。 */
export function match3SnapBackDuration(offsetPx: number, cellPx: number): number {
  const ratio = cellPx > 0 ? Math.min(1, Math.abs(offsetPx) / cellPx) : 0;
  return Math.round(120 + ratio * 40);
}

/** 下落时长按距离：150ms + 每格 45ms，上限 380ms（重力加速曲线砍长尾）。 */
export function match3FallDuration(distanceCells: number): number {
  if (distanceCells <= 0) return 0;
  return Math.min(380, 150 + Math.round(distanceCells) * 45);
}

/** 连锁节拍：每波目标总时长随连锁递减（消除段 + 下落段）。 */
export function match3WaveMs(combo: number): number {
  if (combo <= 1) return 520;
  if (combo === 2) return 460;
  return 400;
}

export function match3ClearMs(combo: number): number {
  if (combo <= 1) return 200;
  if (combo === 2) return 185;
  return 170;
}

/** 称赞等级：0 无、1 小（消除处小字）、2 中、3 大、4 顶格（棋盘中央大字）。 */
export type Match3PraiseLevel = 0 | 1 | 2 | 3 | 4;

/** 原创星空主题称赞台词（分级轮换防重复，不催促不攀比，每句至多一个感叹号）。 */
export const MATCH3_PRAISE_LINES: Record<1 | 2 | 3 | 4, readonly string[]> = {
  1: ['星光一闪', '亮起来啦', '好眼力', '星星眨眼啦'],
  2: ['星星连成线', '闪闪发光', '连上了', '星光小爆发'],
  3: ['星河大爆发', '满天星光', '太闪亮啦', '星星开派对'],
  4: ['星辰大海', '银河都亮啦', '满天都是星星'],
};

export interface Match3PraiseEvent {
  combo: number;
  clearedCount: number;
  spawnedSpecial: Match3Special | null;
  triggeredCount: number;
}

/**
 * 称赞引擎纯函数：普通三消不喊话，反馈强度随成就逐级放大。
 * 4 连/生成特殊→小；连锁×2/5 连/特殊触发/单波≥8→中；
 * 连锁×3/单波≥10→大；连锁×4+/双特殊→顶格。pickIndex 轮换台词。
 */
export function match3PraiseForWave(
  event: Match3PraiseEvent,
  pickIndex: number,
): { level: Exclude<Match3PraiseLevel, 0>; text: string } | null {
  let level: Match3PraiseLevel = 0;
  if (event.spawnedSpecial && event.spawnedSpecial !== 'none') {
    level = event.spawnedSpecial === 'rainbow' ? 2 : 1;
  }
  if (event.clearedCount >= 8) level = Math.max(level, 2) as Match3PraiseLevel;
  if (event.clearedCount >= 10) level = Math.max(level, 3) as Match3PraiseLevel;
  if (event.triggeredCount >= 1) level = Math.max(level, 2) as Match3PraiseLevel;
  if (event.triggeredCount >= 2) level = 4;
  if (event.combo === 2) level = Math.max(level, 2) as Match3PraiseLevel;
  if (event.combo === 3) level = Math.max(level, 3) as Match3PraiseLevel;
  if (event.combo >= 4) level = 4;
  if (level === 0) return null;
  const lines = MATCH3_PRAISE_LINES[level as 1 | 2 | 3 | 4];
  return { level: level as Exclude<Match3PraiseLevel, 0>, text: lines[Math.abs(pickIndex) % lines.length]! };
}

/** 中央大字总时长：级别越高停留越久（入场弹跳 260ms + 停留 + 上浮淡出）。 */
export function match3PraiseDurationMs(level: Match3PraiseLevel): number {
  if (level >= 4) return 1300;
  if (level === 3) return 1100;
  if (level === 2) return 900;
  return 800;
}

/**
 * 称赞冷却：中称赞两次间隔 ≥1.2s 防刷屏，期间同级不重复、只允许升级；
 * 大/顶格稀有不受冷却限制。
 */
export function match3PraiseCooldownOk(
  lastAtMs: number,
  lastLevel: Match3PraiseLevel,
  nextLevel: Match3PraiseLevel,
  nowMs: number,
): boolean {
  if (nextLevel >= 3) return true;
  if (nextLevel > lastLevel) return true;
  return nowMs - lastAtMs >= 1200;
}

/**
 * 结算星星评级：达标保底 1 星，剩余步数越多星越多（≥18% 两星、≥38% 三星）。
 * 未达标 0 星温和鼓励、不撒彩带。剩余步数须在 finalizeMatch3Win 清零前取。
 */
export function match3SettlementStars(won: boolean, movesLeft: number, movesTotal: number): 0 | 1 | 2 | 3 {
  if (!won) return 0;
  const ratio = movesTotal > 0 ? Math.max(0, movesLeft) / movesTotal : 0;
  if (ratio >= 0.38) return 3;
  if (ratio >= 0.18) return 2;
  return 1;
}

/** 结算分档称赞语（原创星空主题，低档温和不催促）。 */
export const MATCH3_SETTLEMENT_LINES: Record<0 | 1 | 2 | 3, string> = {
  0: '就差一点点，再试一次',
  1: '稳稳拿下啦',
  2: '闪闪发光的一局',
  3: '星光满满的一局',
};

/** 单波粒子节点预算：普通三消小而快，特殊/大连锁才放大，上限 64。 */
export function match3ParticleBudget(clearedCount: number, combo: number, hasSpecial: boolean): { perCell: number; rings: number } {
  const rings = hasSpecial || combo >= 3 ? 1 : 0;
  const desired = clearedCount >= 4 || hasSpecial ? 6 : 4;
  const perCell = Math.max(2, Math.min(desired, Math.floor((64 - rings) / Math.max(1, clearedCount))));
  return { perCell, rings };
}
