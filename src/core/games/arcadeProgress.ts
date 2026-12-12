import type { Game2048State } from './game2048';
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
