import { describe, expect, it } from 'vitest';
import { FRACTION_PUZZLES } from '../data/math24/fractionPuzzles';
import { DIFFICULTY_LIST } from '../data/math24/difficulties';
import { classifyPuzzle, puzzleKey } from '../core/math/difficulty';
import { Fraction } from '../core/math/fraction';
import { generatePuzzleBatch, getPuzzleCatalog } from '../core/math/puzzleGenerator';
import { buildProgressiveHint, solve24 } from '../core/math/solver';

describe('Fraction exact arithmetic', () => {
  it('reduces fractions and normalizes signs', () => {
    const f = new Fraction(6, -9);
    expect(f.n).toBe(-2);
    expect(f.d).toBe(3);
    expect(f.toString()).toBe('-2/3');
  });

  it('computes 8 / (3 - 8/3) === 24 exactly without floating point drift', () => {
    const eight = Fraction.fromInt(8);
    const three = Fraction.fromInt(3);
    const eightThirds = eight.div(three)!;
    const diff = three.sub(eightThirds);
    const result = eight.div(diff)!;
    expect(result.equalsInt(24)).toBe(true);
    expect(result.isInteger()).toBe(true);
  });

  it('returns null when dividing by zero', () => {
    expect(Fraction.fromInt(5).div(Fraction.fromInt(0))).toBeNull();
  });
});

describe('24-point solver & 5-tier difficulty classifier', () => {
  it('solves classic starter puzzle [1, 2, 3, 4] and classifies as starter', () => {
    const solved = solve24([1, 2, 3, 4]);
    expect(solved.solvable).toBe(true);
    expect(solved.requiresFraction).toBe(false);
    expect(solved.bestSolution).not.toBeNull();

    const classified = classifyPuzzle([1, 2, 3, 4]);
    expect(classified?.difficulty).toBe('starter');
  });

  it('identifies unsolvable puzzle [1, 1, 1, 1]', () => {
    const solved = solve24([1, 1, 1, 1]);
    expect(solved.solvable).toBe(false);
    expect(solved.solutions).toHaveLength(0);
  });

  it('solves classic fraction-required Pro puzzles accurately', () => {
    const proClassics: [number, number, number, number][] = [
      [3, 3, 8, 8],
      [1, 5, 5, 5],
      [3, 3, 7, 7],
      [1, 3, 4, 6],
      [4, 4, 7, 7],
    ];

    for (const nums of proClassics) {
      const solved = solve24(nums);
      expect(solved.solvable).toBe(true);
      expect(solved.requiresFraction).toBe(true);
      expect(classifyPuzzle(nums)?.difficulty).toBe('pro');

      const hint1 = buildProgressiveHint(solved.bestSolution!, 1);
      const hint3 = buildProgressiveHint(solved.bestSolution!, 3);
      expect(hint1.message).toContain('=');
      expect(hint3.message).toContain('= 24');
    }
  });

  it('populates all 5 difficulty buckets with verified solvable puzzles', () => {
    const catalog = getPuzzleCatalog();
    for (const cfg of DIFFICULTY_LIST) {
      const bucket = catalog.byDifficulty[cfg.id];
      expect(bucket.length).toBeGreaterThan(40);

      const batch = generatePuzzleBatch(cfg.id, 10, [], FRACTION_PUZZLES);
      expect(batch).toHaveLength(10);
      for (const p of batch) {
        const check = solve24(p.numbers, 4);
        expect(check.solvable).toBe(true);
      }
    }
  });

  it('configures 25 questions for every standard session', () => {
    for (const cfg of DIFFICULTY_LIST) {
      expect(cfg.defaultQuestionCount).toBe(25);
    }
  });

  it('keeps the 42-puzzle pro fraction bank verified and unique', () => {
    expect(FRACTION_PUZZLES).toHaveLength(42);
    const keys = new Set<string>();
    for (const nums of FRACTION_PUZZLES) {
      const solved = solve24(nums, 2);
      expect(solved.solvable).toBe(true);
      expect(solved.requiresFraction).toBe(true);
      const key = puzzleKey(nums);
      expect(keys.has(key)).toBe(false);
      keys.add(key);
    }
  });

  it('draws unique questions and avoids recently served ones', () => {
    const pool = getPuzzleCatalog().byDifficulty.starter;
    const recent = pool.slice(0, 100).map((nums) => puzzleKey(nums));
    const batch = generatePuzzleBatch('starter', 25, recent);

    expect(batch).toHaveLength(25);
    expect(new Set(batch.map((p) => p.key)).size).toBe(25);
    for (const puzzle of batch) {
      expect(recent).not.toContain(puzzle.key);
    }
  });

  it('falls back without duplicates when the whole pool was recently served', () => {
    const pool = getPuzzleCatalog().byDifficulty.hard;
    const recent = pool.map((nums) => puzzleKey(nums));
    const batch = generatePuzzleBatch('hard', 25, recent);

    expect(batch).toHaveLength(25);
    expect(new Set(batch.map((p) => p.key)).size).toBe(25);
  });

  it('rotates pro fraction classics across consecutive sessions', () => {
    const first = generatePuzzleBatch('pro', 25, [], FRACTION_PUZZLES);
    const firstFractionKeys = first.filter((p) => p.requiresFraction).map((p) => p.key);
    expect(firstFractionKeys.length).toBeGreaterThanOrEqual(4);

    const second = generatePuzzleBatch(
      'pro',
      25,
      first.map((p) => p.key),
      FRACTION_PUZZLES,
    );
    const secondFractionKeys = second.filter((p) => p.requiresFraction).map((p) => p.key);
    expect(secondFractionKeys.some((key) => !firstFractionKeys.includes(key))).toBe(true);
  });
});
