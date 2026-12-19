import { createSeededRandom } from './random';

export type MemoryDifficulty = 'easy' | 'medium' | 'hard';

export interface MemoryShape {
  rows: number;
  cols: number;
  pairCount: number;
}

export interface MemoryCard {
  id: number;
  symbol: string;
  matched: boolean;
}

export interface MemoryState {
  difficulty: MemoryDifficulty;
  rows: number;
  cols: number;
  cards: MemoryCard[];
  flipped: number[];
  moves: number;
  matchedPairs: number;
  locked: boolean;
  won: boolean;
}

export type MemoryFlipResult =
  | { kind: 'ignored' }
  | { kind: 'flip'; state: MemoryState }
  | { kind: 'mismatch'; state: MemoryState; first: number; second: number }
  | { kind: 'match'; state: MemoryState; first: number; second: number }
  | { kind: 'won'; state: MemoryState; first: number; second: number };

/** 儿童友好汉字符号，避免 emoji。 */
export const MEMORY_SYMBOLS = [
  '星',
  '月',
  '云',
  '花',
  '鸟',
  '鱼',
  '山',
  '木',
  '火',
  '水',
  '风',
  '雨',
  '雪',
  '日',
  '石',
  '叶',
] as const;

export const MEMORY_SHAPE_BY_DIFFICULTY: Record<MemoryDifficulty, MemoryShape> = {
  easy: { rows: 3, cols: 4, pairCount: 6 },
  medium: { rows: 4, cols: 4, pairCount: 8 },
  hard: { rows: 4, cols: 5, pairCount: 10 },
};

export function getMemoryShape(difficulty: MemoryDifficulty): MemoryShape {
  return MEMORY_SHAPE_BY_DIFFICULTY[difficulty];
}

export function createMemoryGame(seed: number, difficulty: MemoryDifficulty = 'easy'): MemoryState {
  const shape = getMemoryShape(difficulty);
  const rng = createSeededRandom(seed);
  const symbols = rng.shuffle([...MEMORY_SYMBOLS]).slice(0, shape.pairCount);
  const deck = rng.shuffle([...symbols, ...symbols]);
  const cards = deck.map((symbol, index) => ({ id: index, symbol, matched: false }));

  return {
    difficulty,
    rows: shape.rows,
    cols: shape.cols,
    cards,
    flipped: [],
    moves: 0,
    matchedPairs: 0,
    locked: false,
    won: false,
  };
}

export function flipMemoryCard(state: MemoryState, index: number): MemoryFlipResult {
  if (state.won || state.locked) return { kind: 'ignored' };
  if (index < 0 || index >= state.cards.length) return { kind: 'ignored' };
  const card = state.cards[index]!;
  if (card.matched || state.flipped.includes(index)) return { kind: 'ignored' };
  if (state.flipped.length >= 2) return { kind: 'ignored' };

  const flipped = [...state.flipped, index];
  let next: MemoryState = { ...state, flipped, cards: state.cards.map((item) => ({ ...item })) };

  if (flipped.length < 2) {
    return { kind: 'flip', state: next };
  }

  const [first, second] = flipped as [number, number];
  const left = next.cards[first]!;
  const right = next.cards[second]!;
  next = { ...next, moves: next.moves + 1, locked: true };

  if (left.symbol === right.symbol) {
    next.cards[first] = { ...left, matched: true };
    next.cards[second] = { ...right, matched: true };
    next.matchedPairs += 1;
    next.flipped = [];
    next.locked = false;
    next.won = next.matchedPairs >= getMemoryShape(next.difficulty).pairCount;
    return { kind: next.won ? 'won' : 'match', state: next, first, second };
  }

  return { kind: 'mismatch', state: next, first, second };
}

/** 翻错后收起两张牌。 */
export function resolveMemoryMismatch(state: MemoryState): MemoryState {
  if (!state.locked || state.flipped.length !== 2) return state;
  return { ...state, flipped: [], locked: false, cards: state.cards.map((item) => ({ ...item })) };
}

export function isMemoryCardFaceUp(state: MemoryState, index: number): boolean {
  const card = state.cards[index];
  if (!card) return false;
  return card.matched || state.flipped.includes(index);
}
