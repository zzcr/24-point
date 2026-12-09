import { describe, expect, it } from 'vitest';
import { MockContentRepository } from '@/infrastructure/data/mock/mockContentRepository';

describe('MockContentRepository', () => {
  it('loads a complete content catalog for every module', async () => {
    const content = await new MockContentRepository().load();

    expect(content.math24.difficultyList.length).toBeGreaterThan(0);
    expect(Object.keys(content.math24.difficultyMap)).toEqual(
      expect.arrayContaining(content.math24.difficultyList.map((item) => item.id)),
    );
    expect(content.math24.achievements.length).toBeGreaterThan(0);
    expect(content.math24.fractionPuzzles.length).toBeGreaterThan(0);

    expect(content.puzzles.bank.length).toBeGreaterThan(0);
    expect(content.puzzles.gradeMeta.length).toBe(6);
    expect(content.puzzles.figures.length).toBeGreaterThan(0);

    for (const module of ['science', 'world', 'cosmos'] as const) {
      expect(content[module].questionBank.length).toBeGreaterThan(0);
      expect(Object.keys(content[module].quizTierMap).length).toBeGreaterThan(0);
      expect(content[module].quizTiers.length).toBeGreaterThan(0);
    }

    expect(content.world.extremes.length).toBeGreaterThan(0);
    expect(content.cosmos.solarBodies.length).toBeGreaterThan(0);
    expect(content.site.avatars.length).toBeGreaterThan(0);
    expect(content.arcade.games.map((game) => game.id)).toEqual([
      '2048',
      'sudoku',
      'klotski',
      'memory',
      'slide',
      'watersort',
    ]);
  });

  it('keeps question tier references consistent with the tier map', async () => {
    const content = await new MockContentRepository().load();

    for (const module of ['science', 'world', 'cosmos'] as const) {
      const tierIds = new Set(content[module].quizTiers.map((tier) => tier.id));
      for (const question of content[module].questionBank) {
        expect(tierIds.has(question.tier)).toBe(true);
      }
    }
  });
});
