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
