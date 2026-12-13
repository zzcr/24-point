import type { Game2048State } from './game2048';
import {
  getKlotskiLayout,
  isKlotskiWon,
  KLOTSKI_RUN_LENGTH,
  type KlotskiDifficulty,
  type KlotskiPiece,
  type KlotskiState,
} from './klotski';
import {
  getSudokuShape,
  isSudokuSolved,
  SUDOKU_RUN_LENGTH,
  type SudokuDifficulty,
  type SudokuGrid,
} from './sudoku';
import {
  getMemoryShape,
  MEMORY_SYMBOLS,
  type MemoryCard,
  type MemoryState,
} from './memory';
import { getSlideSize, isSlideSolved, type SlideState } from './slide';
import {
  getWaterSortShape,
  isWaterSortWon,
  type WaterSortState,
  type WaterTube,
} from './watersort';
import {
  BLOCK_COLOR_COUNT,
  getBlockShape,
  getBlockSize,
  isBlockOver,
  type BlockPiece,
  type BlockState,
} from './block';
import {
  areRainbowCellsAdjacent,
  getRainbowShape,
  isRainbowWon,
  rainbowEndpointAt,
  type RainbowState,
} from './rainbow';
import {
  getTripleShape,
  isTripleWon,
  type TripleState,
  type TripleTile,
  type TripleTileStatus,
} from './triple';
import {
  getNonogramShape,
  isNonogramWon,
  NONOGRAM_PATTERNS,
  type NonogramState,
} from './nonogram';
import {
  canPlaceFalling,
  FALLING_COLS,
  FALLING_PIECE_TYPES,
  FALLING_ROWS,
  type FallingPieceType,
  type FallingState,
} from './falling';
import {
  findMatch3Groups,
  getMatch3Shape,
  MATCH3_RAINBOW_KIND,
  type Match3Cell,
  type Match3State,
} from './match3';
import { isArcadeGameId, type ArcadeGameId } from './types';

/**
 * 益智游戏馆单局进度持久化。
 *
 * 存 localStorage（同步写入、每步落盘），刷新/关页不丢最后一步；
 * 不用 IndexedDB，避免异步写 + 防抖在刷新瞬间丢进度，也不改 IndexedDB v4。
 * 每游戏一个槽位，同时各保留一局，互不覆盖。
 * 读档严格校验，损坏/不匹配静默丢弃回新局，绝不白屏。
 */
export const ARCADE_PROGRESS_KEY = 'starsprout.arcade.progress.v1';
export const ARCADE_PROGRESS_VERSION = 1;

/** 撤销栈存档封顶步数，避免 localStorage 膨胀。 */
export const ARCADE_PROGRESS_MAX_HISTORY = 100;

export interface ArcadeProgressSlot<T = unknown> {
  /** 落盘时间戳（ms），仅作诊断用。 */
  savedAt: number;
  /** 已用秒数；离开期间不计时，恢复后从该值继续。 */
  elapsedSeconds: number;
  /** 已走步数，供大厅「继续 · 已走 X 步」徽标使用。 */
  moves: number;
  /** 各游戏自己的棋盘状态，读档时由对应校验函数把关。 */
  data: T;
}

export interface ArcadeProgressRecord {
  version: typeof ARCADE_PROGRESS_VERSION;
  games: Partial<Record<ArcadeGameId, ArcadeProgressSlot>>;
}

export interface ArcadeProgressStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

function defaultStorage(): ArcadeProgressStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isNonNegativeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

export function isIntInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

export function isIntArray(value: unknown, length: number, min: number, max: number): value is number[] {
  return (
    Array.isArray(value) &&
    value.length === length &&
    value.every((item) => isIntInRange(item, min, max))
  );
}

function normalizeSlot(value: unknown): ArcadeProgressSlot | null {
  if (!isRecord(value)) return null;
  if (!isNonNegativeInt(value.elapsedSeconds)) return null;
  if (!isNonNegativeInt(value.moves)) return null;
  if (!('data' in value)) return null;
  return {
    savedAt: isNonNegativeInt(value.savedAt) ? value.savedAt : 0,
    elapsedSeconds: value.elapsedSeconds,
    moves: value.moves,
    data: value.data,
  };
}

/** 解析存档信封；任何损坏都回空记录，单个槽位损坏只丢该槽位。 */
export function parseArcadeProgress(raw: string | null): ArcadeProgressRecord {
  const empty: ArcadeProgressRecord = { version: ARCADE_PROGRESS_VERSION, games: {} };
  if (!raw) return empty;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return empty;
  }
  if (!isRecord(parsed) || parsed.version !== ARCADE_PROGRESS_VERSION || !isRecord(parsed.games)) {
    return empty;
  }
  const games: ArcadeProgressRecord['games'] = {};
  for (const [gameId, slot] of Object.entries(parsed.games)) {
    if (!isArcadeGameId(gameId)) continue;
    const normalized = normalizeSlot(slot);
    if (normalized) games[gameId] = normalized;
  }
  return { version: ARCADE_PROGRESS_VERSION, games };
}

export function loadArcadeProgress(
  storage: ArcadeProgressStorage | null = defaultStorage(),
): ArcadeProgressRecord {
  if (!storage) return { version: ARCADE_PROGRESS_VERSION, games: {} };
  try {
    return parseArcadeProgress(storage.getItem(ARCADE_PROGRESS_KEY));
  } catch {
    return { version: ARCADE_PROGRESS_VERSION, games: {} };
  }
}

function writeArcadeProgress(
  record: ArcadeProgressRecord,
  storage: ArcadeProgressStorage | null,
): void {
  if (!storage) return;
  try {
    if (Object.keys(record.games).length === 0) {
      storage.removeItem(ARCADE_PROGRESS_KEY);
    } else {
      storage.setItem(ARCADE_PROGRESS_KEY, JSON.stringify(record));
    }
  } catch {
    // 存储不可用（隐私模式/配额）时静默放弃，游戏本身照常玩。
  }
}

/**
 * 读取某游戏的存档槽位并校验棋盘数据。
 * 数据损坏时清掉该槽位并返回 null，调用方回新局。
 */
export function readArcadeProgressSlot<T>(
  gameId: ArcadeGameId,
  validate: (data: unknown) => T | null,
  storage: ArcadeProgressStorage | null = defaultStorage(),
): ArcadeProgressSlot<T> | null {
  const record = loadArcadeProgress(storage);
  const slot = record.games[gameId];
  if (!slot) return null;
  const data = validate(slot.data);
  if (data === null) {
    clearArcadeProgressSlot(gameId, storage);
    return null;
  }
  return { ...slot, data };
}

export function saveArcadeProgressSlot<T>(
  gameId: ArcadeGameId,
  slot: Omit<ArcadeProgressSlot<T>, 'savedAt'>,
  storage: ArcadeProgressStorage | null = defaultStorage(),
): void {
  const record = loadArcadeProgress(storage);
  record.games[gameId] = { ...slot, savedAt: Date.now() };
  writeArcadeProgress(record, storage);
}

export function clearArcadeProgressSlot(
  gameId: ArcadeGameId,
  storage: ArcadeProgressStorage | null = defaultStorage(),
): void {
  const record = loadArcadeProgress(storage);
  if (!(gameId in record.games)) return;
  delete record.games[gameId];
  writeArcadeProgress(record, storage);
}

/** 大厅徽标用：只读信封层信息，不校验各游戏棋盘数据。 */
export function listArcadeProgressSlots(
  storage: ArcadeProgressStorage | null = defaultStorage(),
): Partial<Record<ArcadeGameId, ArcadeProgressSlot>> {
  return loadArcadeProgress(storage).games;
}

/* ------------------------------------------------------------------ */
/* 2048                                                                */
/* ------------------------------------------------------------------ */

export interface Game2048Progress {
  state: Game2048State;
  history: Game2048State[];
  /** 合成 2048 后点了「继续挑战」。 */
  continued: boolean;
  /** 本局成绩是否已上报，避免恢复后重复记录。 */
  resultEmitted: boolean;
}

function isTileValue(value: number): boolean {
  if (value === 0) return true;
  if (value < 2 || value > 131072) return false;
  return (value & (value - 1)) === 0;
}

function validateGame2048State(value: unknown): Game2048State | null {
  if (!isRecord(value)) return null;
  if (!Array.isArray(value.board) || value.board.length !== 16) return null;
  if (!value.board.every((tile) => typeof tile === 'number' && Number.isInteger(tile) && isTileValue(tile))) {
    return null;
  }
  if (!isNonNegativeInt(value.score) || !isNonNegativeInt(value.moves)) return null;
  if (typeof value.won !== 'boolean' || typeof value.over !== 'boolean') return null;
  if (typeof value.rngSeed !== 'number' || !Number.isFinite(value.rngSeed)) return null;
  return {
    board: [...value.board],
    score: value.score,
    moves: value.moves,
    won: value.won,
    over: value.over,
    rngSeed: value.rngSeed,
  };
}

export function validateGame2048Progress(data: unknown): Game2048Progress | null {
  if (!isRecord(data)) return null;
  const state = validateGame2048State(data.state);
  // 已结束（无路可走）的局不恢复，结算时本应已清槽位，这里兜底。
  if (!state || state.over) return null;
  if (!Array.isArray(data.history) || data.history.length > ARCADE_PROGRESS_MAX_HISTORY) return null;
  const history: Game2048State[] = [];
  for (const entry of data.history) {
    const validated = validateGame2048State(entry);
    if (!validated) return null;
    history.push(validated);
  }
  if (typeof data.continued !== 'boolean' || typeof data.resultEmitted !== 'boolean') return null;
  return { state, history, continued: data.continued, resultEmitted: data.resultEmitted };
}

/* ------------------------------------------------------------------ */
/* 华容道（3 局系列）                                                  */
/* ------------------------------------------------------------------ */

export interface KlotskiProgress {
  difficulty: KlotskiDifficulty;
  levelIndex: number;
  solvedCount: number;
  skippedCount: number;
  state: KlotskiState;
  history: KlotskiState[];
  /** 本局成绩是否已上报，避免恢复后重复记录。 */
  resultEmitted: boolean;
  /** 通关弹层（非最后一局）恢复时继续展示，可点「下一局」。 */
  overlayMode: 'none' | 'level';
}

const DIFFICULTIES = ['easy', 'medium', 'hard'] as const;

function isDifficulty(value: unknown): value is (typeof DIFFICULTIES)[number] {
  return value === 'easy' || value === 'medium' || value === 'hard';
}

function validateKlotskiState(
  value: unknown,
  difficulty: KlotskiDifficulty,
  levelIndex: number,
): KlotskiState | null {
  if (!isRecord(value)) return null;
  const layout = getKlotskiLayout(difficulty, levelIndex);
  if (
    value.layoutId !== layout.id ||
    value.layoutName !== layout.name ||
    value.difficulty !== difficulty ||
    value.minSteps !== layout.minSteps
  ) {
    return null;
  }
  if (!isNonNegativeInt(value.moves) || typeof value.won !== 'boolean') return null;
  if (!Array.isArray(value.pieces) || value.pieces.length !== layout.pieces.length) return null;

  const expected = new Map(layout.pieces.map((piece) => [piece.id, piece]));
  const occupied = new Set<string>();
  const pieces: KlotskiPiece[] = [];
  for (const raw of value.pieces) {
    if (!isRecord(raw) || typeof raw.id !== 'string') return null;
    const base = expected.get(raw.id);
    if (!base) return null;
    if (
      raw.label !== base.label ||
      raw.kind !== base.kind ||
      raw.rows !== base.rows ||
      raw.cols !== base.cols ||
      !isIntInRange(raw.row, 0, 5 - base.rows) ||
      !isIntInRange(raw.col, 0, 4 - base.cols)
    ) {
      return null;
    }
    for (let r = raw.row; r < raw.row + base.rows; r += 1) {
      for (let c = raw.col; c < raw.col + base.cols; c += 1) {
        const key = `${r},${c}`;
        if (occupied.has(key)) return null;
        occupied.add(key);
      }
    }
    expected.delete(raw.id);
    pieces.push({ ...base, row: raw.row, col: raw.col });
  }
  if (expected.size !== 0) return null;

  const state: KlotskiState = {
    layoutId: layout.id,
    layoutName: layout.name,
    difficulty,
    minSteps: layout.minSteps,
    pieces,
    moves: value.moves,
    won: value.won,
  };
  if (state.won !== isKlotskiWon(state)) return null;
  return state;
}

export function validateKlotskiProgress(data: unknown): KlotskiProgress | null {
  if (!isRecord(data) || !isDifficulty(data.difficulty)) return null;
  const difficulty = data.difficulty;
  if (!isIntInRange(data.levelIndex, 0, KLOTSKI_RUN_LENGTH - 1)) return null;
  if (!isIntInRange(data.solvedCount, 0, KLOTSKI_RUN_LENGTH)) return null;
  if (!isIntInRange(data.skippedCount, 0, KLOTSKI_RUN_LENGTH)) return null;
  if (data.solvedCount + data.skippedCount > data.levelIndex + 1) return null;
  const state = validateKlotskiState(data.state, difficulty, data.levelIndex);
  if (!state) return null;
  if (!Array.isArray(data.history) || data.history.length > ARCADE_PROGRESS_MAX_HISTORY) return null;
  const history: KlotskiState[] = [];
  for (const entry of data.history) {
    const validated = validateKlotskiState(entry, difficulty, data.levelIndex);
    if (!validated || validated.won) return null;
    history.push(validated);
  }
  if (typeof data.resultEmitted !== 'boolean') return null;
  if (data.overlayMode !== 'none' && data.overlayMode !== 'level') return null;
  // 通关状态与弹层/上报必须自洽；最后一局通关即系列结束，结算时已清槽位。
  if (state.won) {
    if (data.levelIndex >= KLOTSKI_RUN_LENGTH - 1) return null;
    if (data.overlayMode !== 'level' || !data.resultEmitted) return null;
  } else if (data.overlayMode !== 'none' || data.resultEmitted) {
    return null;
  }
  return {
    difficulty,
    levelIndex: data.levelIndex,
    solvedCount: data.solvedCount,
    skippedCount: data.skippedCount,
    state,
    history,
    resultEmitted: data.resultEmitted,
    overlayMode: data.overlayMode,
  };
}

/* ------------------------------------------------------------------ */
/* 数独（5 题系列）                                                    */
/* ------------------------------------------------------------------ */

export interface SudokuProgress {
  difficulty: SudokuDifficulty;
  levelIndex: number;
  solvedCount: number;
  skippedCount: number;
  boardSize: number;
  boxRows: number;
  boxCols: number;
  puzzle: SudokuGrid;
  solution: SudokuGrid;
  grid: SudokuGrid;
  /** 笔记：每格候选数字数组（组件内 Set 的序列化形态）。 */
  notes: number[][];
  hints: number;
  moves: number;
  resultEmitted: boolean;
  overlayMode: 'none' | 'level';
}

export function validateSudokuProgress(data: unknown): SudokuProgress | null {
  if (!isRecord(data) || !isDifficulty(data.difficulty)) return null;
  const difficulty = data.difficulty;
  const shape = getSudokuShape(difficulty);
  const cellCount = shape.size * shape.size;
  if (!isIntInRange(data.levelIndex, 0, SUDOKU_RUN_LENGTH - 1)) return null;
  if (!isIntInRange(data.solvedCount, 0, SUDOKU_RUN_LENGTH)) return null;
  if (!isIntInRange(data.skippedCount, 0, SUDOKU_RUN_LENGTH)) return null;
  if (data.solvedCount + data.skippedCount > data.levelIndex + 1) return null;
  if (
    data.boardSize !== shape.size ||
    data.boxRows !== shape.boxRows ||
    data.boxCols !== shape.boxCols
  ) {
    return null;
  }
  if (!isIntArray(data.puzzle, cellCount, 0, shape.size)) return null;
  if (!isIntArray(data.solution, cellCount, 1, shape.size)) return null;
  if (!isIntArray(data.grid, cellCount, 0, shape.size)) return null;
  // 答案必须是完整合法解；题目线索与已填线索格必须与答案一致。
  if (!isSudokuSolved(data.solution)) return null;
  for (let i = 0; i < cellCount; i += 1) {
    if (data.puzzle[i] !== 0 && data.puzzle[i] !== data.solution[i]) return null;
    if (data.puzzle[i] !== 0 && data.grid[i] !== data.puzzle[i]) return null;
  }
  if (!Array.isArray(data.notes) || data.notes.length !== cellCount) return null;
  const notes: number[][] = [];
  for (let i = 0; i < cellCount; i += 1) {
    const cellNotes: unknown = data.notes[i];
    if (!Array.isArray(cellNotes) || cellNotes.length > shape.size) return null;
    if (!cellNotes.every((note) => isIntInRange(note, 1, shape.size))) return null;
    if (new Set(cellNotes).size !== cellNotes.length) return null;
    // 已填数字的格子不应残留笔记。
    if (data.grid[i] !== 0 && cellNotes.length !== 0) return null;
    notes.push([...cellNotes].sort((a, b) => a - b));
  }
  if (!isIntInRange(data.hints, 0, 3) || !isNonNegativeInt(data.moves)) return null;
  if (typeof data.resultEmitted !== 'boolean') return null;
  if (data.overlayMode !== 'none' && data.overlayMode !== 'level') return null;
  const solved = isSudokuSolved(data.grid);
  if (solved) {
    if (data.levelIndex >= SUDOKU_RUN_LENGTH - 1) return null;
    if (data.overlayMode !== 'level' || !data.resultEmitted) return null;
  } else if (data.overlayMode !== 'none' || data.resultEmitted) {
    return null;
  }
  return {
    difficulty,
    levelIndex: data.levelIndex,
    solvedCount: data.solvedCount,
    skippedCount: data.skippedCount,
    boardSize: shape.size,
    boxRows: shape.boxRows,
    boxCols: shape.boxCols,
    puzzle: [...data.puzzle],
    solution: [...data.solution],
    grid: [...data.grid],
    notes,
    hints: data.hints,
    moves: data.moves,
    resultEmitted: data.resultEmitted,
    overlayMode: data.overlayMode,
  };
}

/* ------------------------------------------------------------------ */
/* 颜色排序                                                            */
/* ------------------------------------------------------------------ */

export interface WaterSortProgress {
  state: WaterSortState;
  history: WaterSortState[];
}

function validateWaterSortState(value: unknown): WaterSortState | null {
  if (!isRecord(value) || !isDifficulty(value.difficulty)) return null;
  const shape = getWaterSortShape(value.difficulty);
  if (value.capacity !== shape.capacity || value.colors !== shape.colors) return null;
  if (!isNonNegativeInt(value.moves) || typeof value.won !== 'boolean') return null;
  if (!Array.isArray(value.tubes) || value.tubes.length !== shape.colors + shape.emptyTubes) {
    return null;
  }
  const counts = new Array<number>(shape.colors + 1).fill(0);
  const tubes: WaterTube[] = [];
  for (const tube of value.tubes) {
    if (!Array.isArray(tube) || tube.length > shape.capacity) return null;
    if (!tube.every((color) => isIntInRange(color, 1, shape.colors))) return null;
    for (const color of tube) counts[color] = (counts[color] ?? 0) + 1;
    tubes.push([...tube]);
  }
  // 每种颜色总量恒为一满瓶，少了/多了都是损坏存档。
  for (let color = 1; color <= shape.colors; color += 1) {
    if (counts[color] !== shape.capacity) return null;
  }
  const state: WaterSortState = {
    difficulty: value.difficulty,
    capacity: shape.capacity,
    colors: shape.colors,
    tubes,
    // 选中瓶是瞬态，不存档，恢复时未选中。
    selected: null,
    moves: value.moves,
    won: value.won,
  };
  if (state.won !== isWaterSortWon(tubes, shape.capacity)) return null;
  return state;
}

export function validateWaterSortProgress(data: unknown): WaterSortProgress | null {
  if (!isRecord(data)) return null;
  const state = validateWaterSortState(data.state);
  // 已通关的局不恢复，结算时本应已清槽位，这里兜底。
  if (!state || state.won) return null;
  if (!Array.isArray(data.history) || data.history.length > ARCADE_PROGRESS_MAX_HISTORY) return null;
  const history: WaterSortState[] = [];
  for (const entry of data.history) {
    const validated = validateWaterSortState(entry);
    if (!validated || validated.won) return null;
    history.push(validated);
  }
  return { state, history };
}

/* ------------------------------------------------------------------ */
/* 数字华容道                                                          */
/* ------------------------------------------------------------------ */

export interface SlideProgress {
  state: SlideState;
  history: SlideState[];
}

function validateSlideState(value: unknown): SlideState | null {
  if (!isRecord(value) || !isDifficulty(value.difficulty)) return null;
  const size = getSlideSize(value.difficulty);
  if (value.size !== size) return null;
  if (!isNonNegativeInt(value.moves) || typeof value.won !== 'boolean') return null;
  if (!isIntArray(value.tiles, size * size, 0, size * size - 1)) return null;
  if (new Set(value.tiles).size !== size * size) return null;
  const state: SlideState = {
    difficulty: value.difficulty,
    size,
    tiles: [...value.tiles],
    moves: value.moves,
    won: value.won,
  };
  if (state.won !== isSlideSolved(state.tiles, size)) return null;
  return state;
}

export function validateSlideProgress(data: unknown): SlideProgress | null {
  if (!isRecord(data)) return null;
  const state = validateSlideState(data.state);
  if (!state || state.won) return null;
  if (!Array.isArray(data.history) || data.history.length > ARCADE_PROGRESS_MAX_HISTORY) return null;
  const history: SlideState[] = [];
  for (const entry of data.history) {
    const validated = validateSlideState(entry);
    if (!validated || validated.won) return null;
    history.push(validated);
  }
  return { state, history };
}

/* ------------------------------------------------------------------ */
/* 记忆翻牌                                                            */
/* ------------------------------------------------------------------ */

export interface MemoryProgress {
  state: MemoryState;
}

export function validateMemoryProgress(data: unknown): MemoryProgress | null {
  if (!isRecord(data) || !isRecord(data.state)) return null;
  const raw = data.state;
  if (!isDifficulty(raw.difficulty)) return null;
  const shape = getMemoryShape(raw.difficulty);
  if (raw.rows !== shape.rows || raw.cols !== shape.cols) return null;
  if (!isNonNegativeInt(raw.moves) || !isIntInRange(raw.matchedPairs, 0, shape.pairCount)) {
    return null;
  }
  if (typeof raw.won !== 'boolean') return null;
  if (!Array.isArray(raw.cards) || raw.cards.length !== shape.pairCount * 2) return null;

  const symbolCounts = new Map<string, { total: number; matched: number }>();
  const cards: MemoryCard[] = [];
  for (let index = 0; index < raw.cards.length; index += 1) {
    const card: unknown = raw.cards[index];
    if (!isRecord(card)) return null;
    if (card.id !== index || typeof card.matched !== 'boolean') return null;
    if (typeof card.symbol !== 'string' || !(MEMORY_SYMBOLS as readonly string[]).includes(card.symbol)) {
      return null;
    }
    const entry = symbolCounts.get(card.symbol) ?? { total: 0, matched: 0 };
    entry.total += 1;
    if (card.matched) entry.matched += 1;
    symbolCounts.set(card.symbol, entry);
    cards.push({ id: index, symbol: card.symbol, matched: card.matched });
  }
  // 每种图案恰好一对，且配对状态必须成对出现。
  if (symbolCounts.size !== shape.pairCount) return null;
  for (const entry of symbolCounts.values()) {
    if (entry.total !== 2 || (entry.matched !== 0 && entry.matched !== 2)) return null;
  }
  const matchedPairs = cards.filter((card) => card.matched).length / 2;
  if (raw.matchedPairs !== matchedPairs) return null;
  if (raw.moves < matchedPairs) return null;

  const state: MemoryState = {
    difficulty: raw.difficulty,
    rows: shape.rows,
    cols: shape.cols,
    cards,
    // 半翻/锁定是瞬态，不存档，恢复时全盖住、已配对保留。
    flipped: [],
    moves: raw.moves,
    matchedPairs,
    locked: false,
    won: raw.won,
  };
  if (state.won !== (matchedPairs >= shape.pairCount)) return null;
  if (state.won) return null;
  return { state };
}

/* ------------------------------------------------------------------ */
/* 星芽方块                                                            */
/* ------------------------------------------------------------------ */

export interface BlockProgress {
  state: BlockState;
  history: BlockState[];
  /** 本局成绩是否已上报，避免恢复后重复记录。 */
  resultEmitted: boolean;
}

function validateBlockPiece(value: unknown): BlockPiece | null {
  if (!isRecord(value) || typeof value.shapeId !== 'string') return null;
  if (!getBlockShape(value.shapeId)) return null;
  if (!isIntInRange(value.color, 1, BLOCK_COLOR_COUNT)) return null;
  return { shapeId: value.shapeId, color: value.color };
}

function validateBlockState(value: unknown): BlockState | null {
  if (!isRecord(value) || !isDifficulty(value.difficulty)) return null;
  const size = getBlockSize(value.difficulty);
  if (value.size !== size) return null;
  if (!isIntArray(value.board, size * size, 0, BLOCK_COLOR_COUNT)) return null;
  if (!Array.isArray(value.tray) || value.tray.length !== 3) return null;
  const tray: (BlockPiece | null)[] = [];
  for (const item of value.tray) {
    if (item === null) {
      tray.push(null);
      continue;
    }
    const piece = validateBlockPiece(item);
    if (!piece) return null;
    tray.push(piece);
  }
  // 三块放完会立刻重新发，存档里不会出现待放区全空。
  if (tray.every((item) => item === null)) return null;
  if (!isNonNegativeInt(value.score) || !isNonNegativeInt(value.moves)) return null;
  if (!isNonNegativeInt(value.streak) || typeof value.over !== 'boolean') return null;
  if (typeof value.rngSeed !== 'number' || !Number.isFinite(value.rngSeed)) return null;
  const state: BlockState = {
    difficulty: value.difficulty,
    size,
    board: [...value.board],
    tray,
    score: value.score,
    moves: value.moves,
    streak: value.streak,
    over: value.over,
    rngSeed: value.rngSeed,
  };
  if (state.over !== isBlockOver(state)) return null;
  return state;
}

export function validateBlockProgress(data: unknown): BlockProgress | null {
  if (!isRecord(data)) return null;
  const state = validateBlockState(data.state);
  // 已满局（死局）的存档不恢复，结算时本应已清槽位，这里兜底。
  if (!state || state.over) return null;
  if (!Array.isArray(data.history) || data.history.length > ARCADE_PROGRESS_MAX_HISTORY) return null;
  const history: BlockState[] = [];
  for (const entry of data.history) {
    const validated = validateBlockState(entry);
    if (!validated || validated.over || validated.difficulty !== state.difficulty) return null;
    history.push(validated);
  }
  if (typeof data.resultEmitted !== 'boolean') return null;
  return { state, history, resultEmitted: data.resultEmitted };
}

/* ------------------------------------------------------------------ */
/* 彩虹连线                                                            */
/* ------------------------------------------------------------------ */

export interface RainbowProgress {
  state: RainbowState;
  history: RainbowState[];
  /** 本局成绩是否已上报，避免恢复后重复记录。 */
  resultEmitted: boolean;
}

function validateRainbowState(value: unknown): RainbowState | null {
  if (!isRecord(value) || !isDifficulty(value.difficulty)) return null;
  const shape = getRainbowShape(value.difficulty);
  const total = shape.size * shape.size;
  if (value.size !== shape.size || value.colorCount !== shape.colorCount) return null;
  if (!isNonNegativeInt(value.moves) || typeof value.won !== 'boolean') return null;
  if (typeof value.rngSeed !== 'number' || !Number.isFinite(value.rngSeed)) return null;

  // 解必须把全盘切成 colorCount 段相邻路径，端点与每段两端一致，保证必有解。
  if (!Array.isArray(value.solution) || value.solution.length !== shape.colorCount) return null;
  if (!Array.isArray(value.endpoints) || value.endpoints.length !== shape.colorCount) return null;
  const solution: number[][] = [];
  const endpoints: [number, number][] = [];
  const covered = new Set<number>();
  for (let color = 0; color < shape.colorCount; color += 1) {
    const segment: unknown = value.solution[color];
    if (!Array.isArray(segment) || segment.length < 2) return null;
    if (!segment.every((cell) => isIntInRange(cell, 0, total - 1))) return null;
    for (let i = 0; i < segment.length; i += 1) {
      if (covered.has(segment[i]!)) return null;
      covered.add(segment[i]!);
      if (i > 0 && !areRainbowCellsAdjacent(segment[i - 1]!, segment[i]!, shape.size)) return null;
    }
    const pair: unknown = value.endpoints[color];
    if (!Array.isArray(pair) || pair.length !== 2) return null;
    if (pair[0] !== segment[0] || pair[1] !== segment[segment.length - 1]) return null;
    solution.push([...segment]);
    endpoints.push([pair[0]!, pair[1]!]);
  }
  if (covered.size !== total) return null;

  // 当前路径：从本色一端出发、格子相邻、不重叠、不进入别色圆点。
  if (!Array.isArray(value.paths) || value.paths.length !== shape.colorCount) return null;
  const paths: number[][] = [];
  const used = new Set<number>();
  const draft: RainbowState = {
    difficulty: value.difficulty,
    size: shape.size,
    colorCount: shape.colorCount,
    endpoints,
    solution,
    paths: [],
    moves: value.moves,
    won: value.won,
    rngSeed: value.rngSeed,
  };
  for (let color = 0; color < shape.colorCount; color += 1) {
    const rawPath: unknown = value.paths[color];
    if (!Array.isArray(rawPath) || rawPath.length > total) return null;
    if (!rawPath.every((cell) => isIntInRange(cell, 0, total - 1))) return null;
    if (rawPath.length > 0) {
      const [a, b] = endpoints[color]!;
      if (rawPath[0] !== a && rawPath[0] !== b) return null;
      for (let i = 0; i < rawPath.length; i += 1) {
        const cell = rawPath[i]!;
        if (used.has(cell)) return null;
        used.add(cell);
        if (i > 0 && !areRainbowCellsAdjacent(rawPath[i - 1]!, cell, shape.size)) return null;
        const endpoint = rainbowEndpointAt(draft, cell);
        if (endpoint && endpoint.color !== color) return null;
        if (endpoint && endpoint.color === color && i > 0 && i < rawPath.length - 1) return null;
      }
    }
    paths.push([...rawPath]);
  }

  const state: RainbowState = { ...draft, paths };
  if (state.won !== isRainbowWon(state)) return null;
  return state;
}

export function validateRainbowProgress(data: unknown): RainbowProgress | null {
  if (!isRecord(data)) return null;
  const state = validateRainbowState(data.state);
  // 已通关的局不恢复，结算时本应已清槽位，这里兜底。
  if (!state || state.won) return null;
  if (!Array.isArray(data.history) || data.history.length > ARCADE_PROGRESS_MAX_HISTORY) return null;
  const history: RainbowState[] = [];
  for (const entry of data.history) {
    const validated = validateRainbowState(entry);
    if (!validated || validated.won || validated.difficulty !== state.difficulty) return null;
    history.push(validated);
  }
  if (typeof data.resultEmitted !== 'boolean') return null;
  return { state, history, resultEmitted: data.resultEmitted };
}

/* ------------------------------------------------------------------ */
/* 星芽三图消                                                          */
/* ------------------------------------------------------------------ */

export interface TripleProgress {
  state: TripleState;
  history: TripleState[];
  /** 本局成绩是否已上报，避免恢复后重复记录。 */
  resultEmitted: boolean;
}

function validateTripleState(value: unknown): TripleState | null {
  if (!isRecord(value) || !isDifficulty(value.difficulty)) return null;
  const shape = getTripleShape(value.difficulty);
  const total = shape.typeCount * 3;
  if (
    value.cols !== shape.cols ||
    value.rows !== shape.rows ||
    value.typeCount !== shape.typeCount ||
    value.slotCapacity !== shape.slotCapacity
  ) {
    return null;
  }
  if (!isNonNegativeInt(value.moves) || typeof value.won !== 'boolean') return null;
  if (typeof value.rngSeed !== 'number' || !Number.isFinite(value.rngSeed)) return null;
  if (!Array.isArray(value.tiles) || value.tiles.length !== total) return null;
  if (!Array.isArray(value.slot) || value.slot.length > shape.slotCapacity) return null;
  if (!Array.isArray(value.holding) || value.holding.length > total) return null;

  const tiles: TripleTile[] = [];
  const typeCounts = new Array<number>(shape.typeCount).fill(0);
  const clearedByType = new Array<number>(shape.typeCount).fill(0);
  const stackLayers = new Map<string, number[]>();
  for (let index = 0; index < value.tiles.length; index += 1) {
    const raw: unknown = value.tiles[index];
    if (!isRecord(raw) || raw.id !== index) return null;
    if (!isIntInRange(raw.type, 0, shape.typeCount - 1)) return null;
    if (!isIntInRange(raw.row, 0, shape.rows - 1)) return null;
    if (!isIntInRange(raw.col, 0, shape.cols - 1)) return null;
    if (!isIntInRange(raw.layer, 0, shape.maxLayer - 1)) return null;
    if (
      raw.status !== 'board' &&
      raw.status !== 'slot' &&
      raw.status !== 'holding' &&
      raw.status !== 'cleared'
    ) {
      return null;
    }
    typeCounts[raw.type]! += 1;
    if (raw.status === 'cleared') clearedByType[raw.type]! += 1;
    const key = `${raw.row},${raw.col}`;
    const layers = stackLayers.get(key) ?? [];
    if (layers.includes(raw.layer)) return null;
    layers.push(raw.layer);
    stackLayers.set(key, layers);
    tiles.push({
      id: index,
      type: raw.type,
      row: raw.row,
      col: raw.col,
      layer: raw.layer,
      status: raw.status,
    });
  }
  // 每种图案恰好 3 张；已消除的按组出现；每格堆叠层连续不缺层。
  for (let type = 0; type < shape.typeCount; type += 1) {
    if (typeCounts[type] !== 3 || clearedByType[type]! % 3 !== 0) return null;
  }
  for (const layers of stackLayers.values()) {
    const sorted = [...layers].sort((a, b) => a - b);
    if (sorted.some((layer, index) => layer !== index)) return null;
  }
  // 槽/移出区 id 必须与牌状态一一对应，槽中同图案至多 2 张（3 张即消）。
  const checkTray = (ids: unknown[], status: TripleTileStatus): number[] | null => {
    const seen = new Set<number>();
    for (const id of ids) {
      if (!isIntInRange(id, 0, total - 1) || seen.has(id)) return null;
      if (tiles[id]!.status !== status) return null;
      seen.add(id);
    }
    return ids as number[];
  };
  const slot = checkTray(value.slot, 'slot');
  const holding = checkTray(value.holding, 'holding');
  if (!slot || !holding) return null;
  if (tiles.some((tile) => tile.status === 'slot' && !slot.includes(tile.id))) return null;
  if (tiles.some((tile) => tile.status === 'holding' && !holding.includes(tile.id))) return null;
  const slotByType = new Array<number>(shape.typeCount).fill(0);
  for (const id of slot) slotByType[tiles[id]!.type]! += 1;
  if (slotByType.some((count) => count > 2)) return null;

  const state: TripleState = {
    difficulty: value.difficulty,
    cols: shape.cols,
    rows: shape.rows,
    typeCount: shape.typeCount,
    slotCapacity: shape.slotCapacity,
    tiles,
    slot: [...slot],
    holding: [...holding],
    moves: value.moves,
    won: value.won,
    rngSeed: value.rngSeed,
  };
  if (state.won !== isTripleWon(state)) return null;
  return state;
}

export function validateTripleProgress(data: unknown): TripleProgress | null {
  if (!isRecord(data)) return null;
  const state = validateTripleState(data.state);
  // 已通关的局不恢复，结算时本应已清槽位，这里兜底。
  if (!state || state.won) return null;
  if (!Array.isArray(data.history) || data.history.length > ARCADE_PROGRESS_MAX_HISTORY) return null;
  const history: TripleState[] = [];
  for (const entry of data.history) {
    const validated = validateTripleState(entry);
    if (!validated || validated.won || validated.difficulty !== state.difficulty) return null;
    history.push(validated);
  }
  if (typeof data.resultEmitted !== 'boolean') return null;
  return { state, history, resultEmitted: data.resultEmitted };
}

/* ------------------------------------------------------------------ */
/* 数织涂画                                                            */
/* ------------------------------------------------------------------ */

export interface NonogramProgress {
  state: NonogramState;
  history: NonogramState[];
  /** 本局成绩是否已上报，避免恢复后重复记录。 */
  resultEmitted: boolean;
}

function validateNonogramState(value: unknown): NonogramState | null {
  if (!isRecord(value) || !isDifficulty(value.difficulty)) return null;
  const shape = getNonogramShape(value.difficulty);
  const total = shape.size * shape.size;
  if (value.size !== shape.size) return null;
  if (typeof value.patternName !== 'string') return null;
  // 图案必须来自题库，线索唯一解才有保证。
  const pattern = NONOGRAM_PATTERNS[value.difficulty].find(
    (item) => item.name === value.patternName,
  );
  if (!pattern) return null;
  const expectedSolution = pattern.rows.flatMap((row) =>
    [...row].map((char) => (char === '#' ? 1 : 0)),
  );
  if (!isIntArray(value.solution, total, 0, 1)) return null;
  if (value.solution.some((cell, index) => cell !== expectedSolution[index])) return null;
  if (!isIntArray(value.cells, total, 0, 2)) return null;
  if (value.mode !== 'fill' && value.mode !== 'cross') return null;
  if (!isNonNegativeInt(value.moves) || typeof value.won !== 'boolean') return null;
  if (typeof value.rngSeed !== 'number' || !Number.isFinite(value.rngSeed)) return null;
  const state: NonogramState = {
    difficulty: value.difficulty,
    size: shape.size,
    patternName: value.patternName,
    solution: [...value.solution],
    cells: [...value.cells],
    mode: value.mode,
    moves: value.moves,
    won: value.won,
    rngSeed: value.rngSeed,
  };
  if (state.won !== isNonogramWon(state)) return null;
  return state;
}

export function validateNonogramProgress(data: unknown): NonogramProgress | null {
  if (!isRecord(data)) return null;
  const state = validateNonogramState(data.state);
  // 已通关的局不恢复，结算时本应已清槽位，这里兜底。
  if (!state || state.won) return null;
  if (!Array.isArray(data.history) || data.history.length > ARCADE_PROGRESS_MAX_HISTORY) return null;
  const history: NonogramState[] = [];
  for (const entry of data.history) {
    const validated = validateNonogramState(entry);
    if (!validated || validated.won || validated.difficulty !== state.difficulty) return null;
    history.push(validated);
  }
  if (typeof data.resultEmitted !== 'boolean') return null;
  return { state, history, resultEmitted: data.resultEmitted };
}

/* ------------------------------------------------------------------ */
/* 星块下落                                                            */
/* ------------------------------------------------------------------ */

export interface FallingProgress {
  state: FallingState;
  /** 本局成绩是否已上报，避免恢复后重复记录。 */
  resultEmitted: boolean;
}

function isFallingPieceType(value: unknown): value is FallingPieceType {
  return typeof value === 'string' && (FALLING_PIECE_TYPES as readonly string[]).includes(value);
}

export function validateFallingProgress(data: unknown): FallingProgress | null {
  if (!isRecord(data) || !isRecord(data.state)) return null;
  const value = data.state;
  if (!isDifficulty(value.difficulty)) return null;
  if (!isIntArray(value.board, FALLING_ROWS * FALLING_COLS, 0, 7)) return null;
  if (!isRecord(value.active) || !isFallingPieceType(value.active.type)) return null;
  if (!isIntInRange(value.active.x, -3, FALLING_COLS - 1)) return null;
  if (!isIntInRange(value.active.y, -2, FALLING_ROWS - 1)) return null;
  if (!isIntInRange(value.active.rotation, 0, 3)) return null;
  if (value.hold !== null && !isFallingPieceType(value.hold)) return null;
  if (typeof value.holdUsed !== 'boolean' || typeof value.over !== 'boolean') return null;
  if (!Array.isArray(value.queue) || value.queue.length < 1 || value.queue.length > 14) return null;
  if (!value.queue.every(isFallingPieceType)) return null;
  if (!isNonNegativeInt(value.score) || !isNonNegativeInt(value.lines)) return null;
  if (!isNonNegativeInt(value.moves) || !isIntInRange(value.combo, -1, 999)) return null;
  if (typeof value.backToBack !== 'boolean') return null;
  if (value.level !== Math.floor(value.lines / 10) + 1) return null;
  if (typeof value.rngSeed !== 'number' || !Number.isFinite(value.rngSeed)) return null;
  const state: FallingState = {
    difficulty: value.difficulty,
    board: [...value.board],
    active: {
      type: value.active.type,
      x: value.active.x,
      y: value.active.y,
      rotation: value.active.rotation,
    },
    hold: value.hold,
    holdUsed: value.holdUsed,
    queue: [...value.queue],
    score: value.score,
    lines: value.lines,
    level: value.level,
    combo: value.combo,
    backToBack: value.backToBack,
    moves: value.moves,
    over: value.over,
    rngSeed: value.rngSeed,
  };
  // 已结束的局不恢复；活动块必须能合法放置（不与堆叠重叠）。
  if (state.over || !canPlaceFalling(state.board, state.active)) return null;
  if (typeof data.resultEmitted !== 'boolean') return null;
  return { state, resultEmitted: data.resultEmitted };
}

/* ------------------------------------------------------------------ */
/* 星芽消消乐                                                          */
/* ------------------------------------------------------------------ */

export interface Match3Progress {
  state: Match3State;
  /** 本局成绩是否已上报，避免恢复后重复记录。 */
  resultEmitted: boolean;
}

const MATCH3_SPECIALS = ['none', 'row', 'col', 'bomb', 'rainbow'];

export function validateMatch3Progress(data: unknown): Match3Progress | null {
  if (!isRecord(data) || !isRecord(data.state)) return null;
  const value = data.state;
  if (!isDifficulty(value.difficulty)) return null;
  const shape = getMatch3Shape(value.difficulty);
  if (value.size !== shape.size || value.kindCount !== shape.kindCount) return null;
  const total = shape.size * shape.size;
  if (!Array.isArray(value.cells) || value.cells.length !== total) return null;
  const ids = new Set<number>();
  const cells: Match3Cell[] = [];
  for (const raw of value.cells) {
    if (!isRecord(raw) || !isNonNegativeInt(raw.id) || ids.has(raw.id)) return null;
    if (!isIntInRange(raw.kind, 0, MATCH3_RAINBOW_KIND)) return null;
    if (typeof raw.special !== 'string' || !MATCH3_SPECIALS.includes(raw.special)) return null;
    if ((raw.kind === MATCH3_RAINBOW_KIND) !== (raw.special === 'rainbow')) return null;
    ids.add(raw.id);
    cells.push({ id: raw.id, kind: raw.kind, special: raw.special as Match3Cell['special'] });
  }
  if (!isIntArray(value.clouds, total, 0, 2)) return null;
  if (!isRecord(value.target)) return null;
  const target = value.target;
  if (target.type !== 'collect' && target.type !== 'score' && target.type !== 'cloud') return null;
  if (!isIntInRange(target.kind, -1, shape.kindCount - 1)) return null;
  if (!isNonNegativeInt(target.need) || target.need === 0 || !isNonNegativeInt(target.got)) return null;
  if (!isIntInRange(value.movesLeft, 0, shape.moves)) return null;
  if (!isNonNegativeInt(value.moves) || !isNonNegativeInt(value.score)) return null;
  if (typeof value.won !== 'boolean' || typeof value.over !== 'boolean') return null;
  if (!isNonNegativeInt(value.nextId)) return null;
  if (typeof value.rngSeed !== 'number' || !Number.isFinite(value.rngSeed)) return null;
  const state: Match3State = {
    difficulty: value.difficulty,
    size: shape.size,
    kindCount: shape.kindCount,
    cells,
    clouds: [...value.clouds],
    target: { type: target.type, kind: target.kind, need: target.need, got: target.got },
    movesLeft: value.movesLeft,
    moves: value.moves,
    score: value.score,
    won: value.won,
    over: value.over,
    nextId: value.nextId,
    rngSeed: value.rngSeed,
  };
  // 已结束的局不恢复；落定棋盘不应有现成三连。
  if (state.over || state.won) return null;
  if (findMatch3Groups(state.cells, state.size).length > 0) return null;
  if (typeof data.resultEmitted !== 'boolean') return null;
  return { state, resultEmitted: data.resultEmitted };
}
