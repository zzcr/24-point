import { describe, expect, it } from 'vitest';
import {
  ensureContentModule,
  isContentModuleLoaded,
  loadContentCatalog,
  resetContentCatalog,
  contentCatalog,
} from '@/application/contentCatalog';
import { MockContentRepository } from '@/infrastructure/data/mock/mockContentRepository';

describe('contentCatalog lazy modules', () => {
  it('starts with empty module slices and fills them on ensureContentModule()', async () => {
    resetContentCatalog();
    await loadContentCatalog(new MockContentRepository());

    expect(isContentModuleLoaded('science')).toBe(false);
    expect(contentCatalog.science.questionBank).toEqual([]);
    expect(contentCatalog.world.extremes).toEqual([]);
    expect(contentCatalog.puzzles.bank).toEqual([]);

    // 核心内容不受影响：首页与 24 点可直接读。
    expect(contentCatalog.math24.difficultyList.length).toBeGreaterThan(0);

    await ensureContentModule('science');
    expect(isContentModuleLoaded('science')).toBe(true);
    expect(contentCatalog.science.questionBank.length).toBeGreaterThan(0);
    expect(Object.keys(contentCatalog.science.quizTierMap).length).toBeGreaterThan(0);

    // 其他模块仍为空：按需加载不牵连无关模块。
    expect(isContentModuleLoaded('world')).toBe(false);
    expect(contentCatalog.world.questionBank).toEqual([]);

    await ensureContentModule('world');
    await ensureContentModule('cosmos');
    await ensureContentModule('puzzles');
    expect(contentCatalog.world.extremes.length).toBeGreaterThan(0);
    expect(contentCatalog.cosmos.solarBodies.length).toBeGreaterThan(0);
    expect(contentCatalog.puzzles.bank.length).toBeGreaterThan(0);
    expect(contentCatalog.problemsByGrade(1).length).toBeGreaterThan(0);

    resetContentCatalog();
  });

  it('shares one in-flight load between concurrent ensureContentModule() calls', async () => {
    resetContentCatalog();
    await loadContentCatalog(new MockContentRepository());

    await Promise.all([ensureContentModule('cosmos'), ensureContentModule('cosmos')]);
    expect(isContentModuleLoaded('cosmos')).toBe(true);
    expect(contentCatalog.cosmos.questionBank.length).toBeGreaterThan(0);

    resetContentCatalog();
  });
});
