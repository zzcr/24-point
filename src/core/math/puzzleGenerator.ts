import { CURATED_SEEDS } from '../../data/math24/classicPuzzles';
import {
  classifySolveResult,
  puzzleKey,
  type DifficultyId,
} from './difficulty';
import { solve24, type SolveResult } from './solver';

export interface PuzzleItem {
  id: string;
  key: string;
  numbers: [number, number, number, number];
  difficulty: DifficultyId;
  requiresFraction: boolean;
  solutionCount: number;
  bestExpression: string;
}

interface CachedCatalog {
  byDifficulty: Record<DifficultyId, [number, number, number, number][]>;
}

let catalogCache: CachedCatalog | null = null;

/**
 * Lazily classifies the complete 1..13 4-card universe (1820 unordered combinations,
 * 1362 solvable) into all 5 difficulty buckets. Runs once in ~30-60ms and caches.
 */
export function getPuzzleCatalog(): CachedCatalog {
  if (catalogCache) return catalogCache;

  const byDifficulty: Record<DifficultyId, [number, number, number, number][]> = {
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
          const tuple: [number, number, number, number] = [a, b, c, d];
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
 * Generates a fresh deck of verified 24-point puzzles for a given difficulty,
 * prioritizing puzzles not recently solved by the student and shuffling card display order.
 */
export function generatePuzzleBatch(
  difficulty: DifficultyId,
  count: number,
  excludeKeys: ReadonlySet<string> = new Set(),
): PuzzleItem[] {
  const catalog = getPuzzleCatalog();
  const fullPool = catalog.byDifficulty[difficulty];

  // For 'pro', ensure ~50% of questions are genuine fraction-required classics if available
  let candidates = fullPool.filter((nums) => !excludeKeys.has(puzzleKey(nums)));
  if (candidates.length < count) {
    candidates = [...fullPool];
  }

  let selectedTuples: [number, number, number, number][];

  if (difficulty === 'pro') {
    const fractionSeeds = CURATED_SEEDS.pro.filter((t) => {
      const res = solve24(t, 4);
      return res.solvable && res.requiresFraction && !excludeKeys.has(puzzleKey(t));
    });
    const shuffledSeeds = shuffleInPlace([...fractionSeeds]);
    const shuffledRest = shuffleInPlace([...candidates]);
    const targetFractionCount = Math.min(Math.ceil(count * 0.45), shuffledSeeds.length);
    const chosen = new Map<string, [number, number, number, number]>();

    for (let i = 0; i < targetFractionCount; i++) {
      const t = shuffledSeeds[i]!;
      chosen.set(puzzleKey(t), t);
    }
    for (const t of shuffledRest) {
      if (chosen.size >= count) break;
      chosen.set(puzzleKey(t), t);
    }
    selectedTuples = shuffleInPlace(Array.from(chosen.values()));
  } else {
    selectedTuples = shuffleInPlace([...candidates]).slice(0, count);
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
