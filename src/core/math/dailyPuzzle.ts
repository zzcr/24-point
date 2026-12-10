import { getPuzzleCatalog } from './puzzleGenerator';

type PuzzleTuple = [number, number, number, number];

/** 新手引导演示题：只用加法，8+8=16，4+4=8，16+8=24。 */
export const TUTORIAL_PUZZLE_NUMBERS: PuzzleTuple = [8, 8, 4, 4];

const MS_PER_DAY = 86_400_000;

/**
 * 按 UTC 日期固定取一道上手题：同一天永远是同一题，换天就换题。
 * 只从已验证可解的上手题库里取，不读写任何存档。
 */
export function dailyPuzzleNumbers(date: Date): PuzzleTuple {
  const pool = getPuzzleCatalog().byDifficulty.starter;
  const dayNumber = Math.floor(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / MS_PER_DAY,
  );
  const tuple = pool[((dayNumber % pool.length) + pool.length) % pool.length]!;
  return [...tuple] as PuzzleTuple;
}

const TUTORIAL_SORTED = [...TUTORIAL_PUZZLE_NUMBERS].sort((a, b) => a - b);

/** 顺序无关地判断一组数字是否为新手引导演示题。 */
export function isTutorialPuzzleNumbers(numbers: readonly number[]): boolean {
  const sorted = [...numbers].sort((a, b) => a - b);
  return sorted.length === TUTORIAL_SORTED.length && sorted.every((n, i) => n === TUTORIAL_SORTED[i]);
}
