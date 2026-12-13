import { describe, expect, it } from 'vitest';
import { MockContentRepository } from '@/infrastructure/data/mock/mockContentRepository';

describe('MockContentRepository', () => {
  it('loads only the first-screen core content on load()', async () => {
    const content = await new MockContentRepository().load();

    expect(content.math24.difficultyList.length).toBeGreaterThan(0);
    expect(Object.keys(content.math24.difficultyMap)).toEqual(
      expect.arrayContaining(content.math24.difficultyList.map((item) => item.id)),
    );
    expect(content.math24.achievements.length).toBeGreaterThan(0);
    expect(content.math24.fractionPuzzles.length).toBeGreaterThan(0);
    expect(content.site.avatars.length).toBeGreaterThan(0);
    expect(content.arcade.games.map((game) => game.id)).toEqual([
      '2048',
      'sudoku',
      'klotski',
      'memory',
      'slide',
      'watersort',
      'block',
      'rainbow',
      'triple',
      'nonogram',
      'falling',
      'match3',
    ]);

    // 四个内容模块不在首屏加载：load() 只给空占位。
    expect(content.puzzles.bank).toEqual([]);
    expect(content.puzzles.gradeMeta).toEqual([]);
    expect(content.science.questionBank).toEqual([]);
    expect(content.science.cities).toEqual([]);
    expect(content.world.questionBank).toEqual([]);
    expect(content.world.extremes).toEqual([]);
    expect(content.cosmos.questionBank).toEqual([]);
    expect(content.cosmos.solarBodies).toEqual([]);
  });

  it('loads each module catalog on demand via loadModule()', async () => {
    const repo = new MockContentRepository();

    const puzzles = await repo.loadModule('puzzles');
    expect(puzzles.bank.length).toBeGreaterThan(0);
    expect(puzzles.gradeMeta.length).toBe(6);
    expect(puzzles.figures.length).toBeGreaterThan(0);

    for (const module of ['science', 'world', 'cosmos'] as const) {
      const content = await repo.loadModule(module);
      expect(content.questionBank.length).toBeGreaterThan(0);
      expect(Object.keys(content.quizTierMap).length).toBeGreaterThan(0);
      expect(content.quizTiers.length).toBeGreaterThan(0);
    }

    const world = await repo.loadModule('world');
    expect(world.extremes.length).toBeGreaterThan(0);
    const cosmos = await repo.loadModule('cosmos');
    expect(cosmos.solarBodies.length).toBeGreaterThan(0);
  });

  it('returns the same cached module on repeated loadModule() calls', async () => {
    const repo = new MockContentRepository();
    const first = await repo.loadModule('science');
    const second = await repo.loadModule('science');
    expect(second).toBe(first);
  });

  it('keeps question tier references consistent with the tier map', async () => {
    const repo = new MockContentRepository();

    for (const module of ['science', 'world', 'cosmos'] as const) {
      const content = await repo.loadModule(module);
      const tierIds = new Set(content.quizTiers.map((tier) => tier.id));
      for (const question of content.questionBank) {
        expect(tierIds.has(question.tier)).toBe(true);
      }
    }
  });
});
