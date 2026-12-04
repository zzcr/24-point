import {
  DIFFICULTY_LIST,
  DIFFICULTY_MAP,
  type DifficultyConfig,
  type DifficultyId,
} from '../../data/math24/difficulties';
import { solve24, type SolveResult } from './solver';

export { DIFFICULTY_LIST, DIFFICULTY_MAP, type DifficultyConfig, type DifficultyId };

export interface ClassifiedPuzzle {
  key: string;
  numbers: [number, number, number, number];
  difficulty: DifficultyId;
  solutionCount: number;
  requiresFraction: boolean;
  bestExpression: string;
}

export function puzzleKey(numbers: readonly [number, number, number, number]): string {
  return [...numbers].sort((a, b) => a - b).join('-');
}

/**
 * Scientifically classifies a solved 24-point puzzle into one of the 5 tiers.
 */
export function classifySolveResult(result: SolveResult): DifficultyId | null {
  if (!result.solvable || !result.bestSolution) return null;

  const best = result.bestSolution;
  const maxCard = Math.max(...result.numbers);
  const count = result.solutions.length;

  // 1. Pro (专业): Mandatory fractions, mandatory negatives, or single-solution ultra-tricky puzzles
  if (result.requiresFraction || result.requiresNegative) {
    return 'pro';
  }
  if (
    count === 1 &&
    (best.usesDivision || best.maxIntermediate >= 48 || (maxCard >= 11 && best.maxIntermediate >= 32))
  ) {
    return 'pro';
  }

  // 2. Starter (上手): Small cards (1..9), many solutions, simple ops, small intermediates
  if (
    maxCard <= 9 &&
    count >= 6 &&
    !best.usesFraction &&
    !best.usesNegative &&
    !best.usesDivision &&
    best.maxIntermediate <= 28
  ) {
    return 'starter';
  }

  // 3. Easy (容易): Cards 1..10, plenty of integer solutions, clean intermediates
  if (
    maxCard <= 10 &&
    count >= 3 &&
    !best.usesFraction &&
    !best.usesNegative &&
    best.maxIntermediate <= 40
  ) {
    return 'easy';
  }

  // 4. Medium (中等): Cards 1..13, multiple integer solutions or gentle single solution
  if (
    count >= 2 &&
    !best.usesFraction &&
    !best.usesNegative &&
    best.maxIntermediate <= 60
  ) {
    return 'medium';
  }

  // 5. Hard (困难): Rare solutions (1-2), big intermediates, or tricky integer pathways
  return 'hard';
}

export function classifyPuzzle(
  numbers: readonly [number, number, number, number],
): ClassifiedPuzzle | null {
  const result = solve24(numbers, 16);
  const difficulty = classifySolveResult(result);
  if (!difficulty || !result.bestSolution) return null;
  return {
    key: puzzleKey(result.numbers),
    numbers: result.numbers,
    difficulty,
    solutionCount: result.solutions.length,
    requiresFraction: result.requiresFraction,
    bestExpression: result.bestSolution.expression,
  };
}
