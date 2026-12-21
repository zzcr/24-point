import { describe, expect, it } from 'vitest';
import { QuizQuestionSchema } from '@starsprout/shared';
import {
  BIOLOGY_QUESTION_BANK,
  CHEMISTRY_QUESTION_BANK,
  CHINESE_QUESTION_BANK,
  COSMOS_QUESTION_BANK,
  DEFAULT_MODULES,
  DEFAULT_SUBJECTS,
  EARTH_QUESTION_BANK,
  ENGLISH_QUESTION_BANK,
  HISTORY_QUESTION_BANK,
  QUIZ_BANKS,
  WORLD_QUESTION_BANK,
  bankMetas,
  buildTaxonomyTree,
  quizToEarth,
  quizToWorld,
} from '../index';

describe('content banks', () => {
  it('keeps geography counts 56/60/56 and adds new subject banks', () => {
    expect(EARTH_QUESTION_BANK).toHaveLength(56);
    expect(WORLD_QUESTION_BANK).toHaveLength(60);
    expect(COSMOS_QUESTION_BANK).toHaveLength(56);
    expect(CHINESE_QUESTION_BANK).toHaveLength(60);
    expect(ENGLISH_QUESTION_BANK).toHaveLength(60);
    expect(CHEMISTRY_QUESTION_BANK).toHaveLength(48);
    expect(BIOLOGY_QUESTION_BANK).toHaveLength(48);
    expect(HISTORY_QUESTION_BANK).toHaveLength(72);
  });

  it('history bank covers low/mid/high/junior bands 8/12/16/36 with unique options', () => {
    const counts = { low: 0, mid: 0, high: 0, junior: 0 };
    for (const q of HISTORY_QUESTION_BANK) {
      expect(new Set(q.options).size).toBe(4);
      expect(q.hint.length).toBeGreaterThan(0);
      expect(q.explanation.length).toBeGreaterThan(0);
      counts[q.gradeBands![0] as keyof typeof counts] += 1;
    }
    expect(counts).toEqual({ low: 8, mid: 12, high: 16, junior: 36 });
  });

  it('chinese/english/biology/chemistry banks expanded with every band covered and unique options', () => {
    for (const bank of [CHINESE_QUESTION_BANK, ENGLISH_QUESTION_BANK, BIOLOGY_QUESTION_BANK, CHEMISTRY_QUESTION_BANK]) {
      const bands = new Set<string>();
      for (const q of bank) {
        expect(new Set(q.options).size).toBe(4);
        for (const b of q.gradeBands ?? []) bands.add(b);
      }
      expect([...bands].sort()).toEqual(['high', 'junior', 'low', 'mid']);
    }
  });

  it('geography junior depth questions are junior-only', () => {
    const junior = [...QUIZ_BANKS.earth, ...QUIZ_BANKS.world, ...QUIZ_BANKS.cosmos].filter((q) => q.id.includes('_j'));
    expect(junior).toHaveLength(24);
    for (const q of junior) expect(q.gradeBands).toEqual(['junior']);
  });

  it('every question passes the shared contract with globally unique ids', () => {
    const ids = new Set<string>();
    for (const bank of Object.values(QUIZ_BANKS)) {
      for (const q of bank) {
        expect(QuizQuestionSchema.safeParse(q).success).toBe(true);
        expect(ids.has(q.id)).toBe(false);
        ids.add(q.id);
      }
    }
  });

  it('round-trips bank-specific extra fields', () => {
    const earth = quizToEarth(QUIZ_BANKS.earth[0]!);
    expect(earth.demoPreset).toEqual(EARTH_QUESTION_BANK[0]!.demoPreset);
    expect(earth.prompt).toBe(EARTH_QUESTION_BANK[0]!.prompt);
    const world = quizToWorld(QUIZ_BANKS.world[0]!);
    expect(world.landmarkId).toBe(WORLD_QUESTION_BANK[0]!.landmarkId);
  });

  it('bank metas sum to bank sizes', () => {
    for (const meta of bankMetas()) {
      expect(meta.tiers.reduce((n, t) => n + t.questionCount, 0)).toBe(meta.questionCount);
    }
  });

  it('builds taxonomy tree grouping earth/world/cosmos under geography', () => {
    const tree = buildTaxonomyTree(DEFAULT_SUBJECTS, DEFAULT_MODULES, QUIZ_BANKS);
    expect(tree.map((s) => s.code)).toEqual([
      'math',
      'chinese',
      'english',
      'geography',
      'history',
      'chemistry',
      'biology',
    ]);
    const geo = tree.find((s) => s.code === 'geography');
    expect(geo?.modules.map((m) => m.code)).toEqual(['earth', 'world', 'cosmos']);
    expect(geo?.questionCount).toBe(56 + 60 + 56);
  });
});
