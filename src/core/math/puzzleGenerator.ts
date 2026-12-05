import { FRACTION_PUZZLES } from '../../data/math24/fractionPuzzles';
import {
  classifySolveResult,
  puzzleKey,
  type DifficultyId,
} from './difficulty';
import { solve24, type SolveResult } from './solver';

type PuzzleTuple = [number, number, number, number];

export interface PuzzleItem {
  id: string;
  key: string;
  numbers: PuzzleTuple;
  difficulty: DifficultyId;
  requiresFraction: boolean;
  solutionCount: number;
  bestExpression: string;
}

interface CachedCatalog {
  byDifficulty: Record<DifficultyId, PuzzleTuple[]>;
}

let catalogCache: CachedCatalog | null = null;
let fractionPoolCache: PuzzleTuple[] | null = null;

/**
 * Lazily classifies the complete 1..13 4-card universe (1820 unordered combinations,
 * 1362 solvable) into all 5 difficulty buckets. Runs once in ~30-60ms and caches.
 */
export function getPuzzleCatalog(): CachedCatalog {
  if (catalogCache) return catalogCache;

  const byDifficulty: Record<DifficultyId, PuzzleTuple[]> = {
    starter: [],
    easy: [],
    medium: [],
    hard: [],
    pro: [],
  };

  for (let a = 1; a <= 13; a++) {
    for (let b = a; b <= 13; b++) {
      for (let c = b; c <= 13; c++) {
        for (let d = c; d <= 13; d++) {
          const tuple: PuzzleTuple = [a, b, c, d];
          const res = solve24(tuple, 8);
          const tier = classifySolveResult(res);
          if (tier) {
            byDifficulty[tier].push(tuple);
          }
        }
      }
    }
  }

  catalogCache = { byDifficulty };
  return catalogCache;
}

function shuffleInPlace<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Verified fraction-only puzzles used by the pro tier.
 * The list mixes the 16 classic 1..13 puzzles with 26 extended 14..16 puzzles,
 * so a 25-question pro session can rotate instead of repeating the same classics.
 */
function getFractionPool(): PuzzleTuple[] {
  if (fractionPoolCache) return fractionPoolCache;
  fractionPoolCache = FRACTION_PUZZLES.filter((tuple) => solve24(tuple, 2).requiresFraction);
  return fractionPoolCache;
}

/**
 * Generates a fresh deck of verified 24-point puzzles for a given difficulty,
 * preferring puzzles that were not solved or served recently.
 *
 * `avoidKeys` is ordered from oldest to newest. When the fresh pool is too small,
 * the least recently used puzzles are used as a fallback so the batch still
 * reaches the requested size without duplicates.
 */
export function generatePuzzleBatch(
  difficulty: DifficultyId,
  count: number,
  avoidKeys: readonly string[] = [],
): PuzzleItem[] {
  const catalog = getPuzzleCatalog();
  const fullPool = catalog.byDifficulty[difficulty];
  const avoidSet = new Set(avoidKeys);
  const avoidRank = new Map<string, number>();
  avoidKeys.forEach((key, index) => {
    avoidRank.set(key, index);
  });

  function pick(pool: readonly PuzzleTuple[], amount: number): PuzzleTuple[] {
    if (amount <= 0) return [];

    const fresh: PuzzleTuple[] = [];
    const avoided: PuzzleTuple[] = [];
    for (const tuple of pool) {
      if (avoidSet.has(puzzleKey(tuple))) {
        avoided.push(tuple);
      } else {
        fresh.push(tuple);
      }
    }

    shuffleInPlace(fresh);
    avoided.sort(
      (a, b) => (avoidRank.get(puzzleKey(a)) ?? 0) - (avoidRank.get(puzzleKey(b)) ?? 0),
    );

    return [...fresh, ...avoided].slice(0, amount);
  }

  let selectedTuples: PuzzleTuple[];

  if (difficulty === 'pro') {
    const fractionPool = getFractionPool();
    const freshFractionCount = fractionPool.filter(
      (tuple) => !avoidSet.has(puzzleKey(tuple)),
    ).length;
    // Keep fraction magic in every pro session, but adapt the quota when the
    // verified fraction pool is running low so recent classics can rotate.
    const targetFractionCount = Math.min(
      Math.ceil(count * 0.4),
      Math.max(4, freshFractionCount),
    );
    const fractionPicked = pick(fractionPool, targetFractionCount);
    const fractionKeys = new Set(fractionPicked.map((tuple) => puzzleKey(tuple)));
    const restPool = fullPool.filter((tuple) => !fractionKeys.has(puzzleKey(tuple)));
    const restPicked = pick(restPool, count - fractionPicked.length);
    selectedTuples = shuffleInPlace([...fractionPicked, ...restPicked]);
  } else {
    selectedTuples = pick(fullPool, count);
  }

  return selectedTuples.map((tuple, idx) => {
    const solved: SolveResult = solve24(tuple, 12);
    const displayOrder = shuffleInPlace([...tuple]) as [number, number, number, number];
    return {
      id: `q_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      key: puzzleKey(tuple),
      numbers: displayOrder,
      difficulty,
      requiresFraction: solved.requiresFraction,
      solutionCount: solved.solutions.length,
      bestExpression: solved.bestSolution?.expression ?? '',
    };
  });
}

export function createSinglePuzzleFromNumbers(
  numbers: [number, number, number, number],
  difficulty: DifficultyId,
): PuzzleItem {
  const solved = solve24(numbers, 12);
  return {
    id: `q_review_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    key: puzzleKey(numbers),
    numbers: [...numbers] as [number, number, number, number],
    difficulty,
    requiresFraction: solved.requiresFraction,
    solutionCount: solved.solutions.length,
    bestExpression: solved.bestSolution?.expression ?? '',
  };
}
