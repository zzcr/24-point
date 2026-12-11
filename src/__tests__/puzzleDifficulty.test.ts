import { describe, expect, it } from 'vitest';
import {
  applyPuzzleMeta,
  normalizeDifficulty,
  normalizeKnowledgePoints,
  problemMeta,
  recommendProblems,
  sortWithinTopicByDifficulty,
} from '../core/puzzles/difficulty';
import { buildVariant } from '../core/puzzles/variants';
import { PUZZLE_BANK, problemsByGrade } from '../data/puzzles/bank';
import { PUZZLE_METADATA } from '../data/puzzles/metadata';
import { TRI_FIGURES } from '../data/puzzles/figures';
import type { PuzzleProblem } from '../core/puzzles/types';

/**
 * 难度分层（第三批第 13 项）：每题有难度与知识点、专题内基础在前、
 * 大厅按掌握情况推荐、老数据/新题缺字段归一化不崩。
 * 注意：后续扩题的新题 id 必须补进 metadata.ts，
 * 否则下面「元数据完整性」用例会红——这是有意的守卫。
 */

describe('puzzle difficulty metadata', () => {
  it('every bank problem has explicit difficulty and knowledge points', () => {
    expect(PUZZLE_BANK).toHaveLength(122);
    for (const problem of PUZZLE_BANK) {
      const meta = PUZZLE_METADATA[problem.id];
      expect(meta, `missing metadata for ${problem.id}`).toBeDefined();
      expect(['basic', 'advanced']).toContain(problem.difficulty);
      expect(problem.difficulty).toBe(meta?.difficulty);
      expect(problem.knowledgePoints?.length).toBeGreaterThan(0);
      expect(problem.knowledgePoints).toEqual(meta?.knowledgePoints);
      for (const point of problem.knowledgePoints ?? []) {
        expect(point.trim().length).toBeGreaterThan(0);
      }
    }
    // 元数据表不留孤儿条目（id 写错/题目删除时能发现）。
    const bankIds = new Set(PUZZLE_BANK.map((problem) => problem.id));
    for (const id of Object.keys(PUZZLE_METADATA)) {
      expect(bankIds.has(id), `orphan metadata ${id}`).toBe(true);
    }
  });

  it('each grade has both basic and advanced problems', () => {
    for (const grade of [1, 2, 3, 4, 5, 6] as const) {
      const difficulties = new Set(problemsByGrade(grade).map((problem) => problem.difficulty));
      expect(difficulties).toEqual(new Set(['basic', 'advanced']));
    }
  });

  it('variants inherit difficulty and knowledge points from the example', () => {
    for (const example of PUZZLE_BANK) {
      const variant = buildVariant(example, 1, Object.values(TRI_FIGURES));
      if (!variant) continue;
      expect(variant.difficulty).toBe(example.difficulty);
      expect(variant.knowledgePoints).toEqual(example.knowledgePoints);
    }
  });
});

describe('difficulty normalization (old data / new problems without metadata)', () => {
  it('normalizeDifficulty only accepts explicit advanced', () => {
    expect(normalizeDifficulty('advanced')).toBe('advanced');
    expect(normalizeDifficulty('basic')).toBe('basic');
    expect(normalizeDifficulty(undefined)).toBe('basic');
    expect(normalizeDifficulty(null)).toBe('basic');
    expect(normalizeDifficulty('hard')).toBe('basic');
    expect(normalizeDifficulty(2)).toBe('basic');
  });

  it('normalizeKnowledgePoints cleans dirty values and falls back to topic', () => {
    expect(normalizeKnowledgePoints([' 假设法 ', '', '假设法', 3, null], '鸡兔同笼')).toEqual(['假设法']);
    expect(normalizeKnowledgePoints(undefined, '鸡兔同笼')).toEqual(['鸡兔同笼']);
    expect(normalizeKnowledgePoints([], '植树间隔')).toEqual(['植树间隔']);
    expect(normalizeKnowledgePoints('假设法', '鸡兔同笼')).toEqual(['鸡兔同笼']);
  });

  it('applyPuzzleMeta defaults missing metadata instead of crashing', () => {
    const base = PUZZLE_BANK[0] as PuzzleProblem;
    const { difficulty: _d, knowledgePoints: _k, ...rest } = base;
    const bare = rest as PuzzleProblem;
    const applied = applyPuzzleMeta(bare, undefined);
    expect(applied.difficulty).toBe('basic');
    expect(applied.knowledgePoints).toEqual([base.topic]);
    // 不改原对象、不动题面。
    expect(bare.difficulty).toBeUndefined();
    expect(applied.question).toBe(base.question);
    expect(problemMeta(bare)).toEqual({ difficulty: 'basic', knowledgePoints: [base.topic] });
  });
});

describe('sortWithinTopicByDifficulty', () => {
  it('basic comes before advanced inside every topic of every grade', () => {
    for (const grade of [1, 2, 3, 4, 5, 6] as const) {
      const sorted = problemsByGrade(grade);
      const byTopic = new Map<string, string[]>();
      for (const problem of sorted) {
        const list = byTopic.get(problem.topic) ?? [];
        list.push(problem.difficulty as string);
        byTopic.set(problem.topic, list);
      }
      for (const [topic, difficulties] of byTopic) {
        const firstAdvanced = difficulties.indexOf('advanced');
        if (firstAdvanced === -1) continue;
        expect(
          difficulties.slice(firstAdvanced).every((d) => d === 'advanced'),
          `grade ${grade} topic ${topic}: ${difficulties.join(',')}`,
        ).toBe(true);
      }
    }
  });

  it('keeps topic slots and same-difficulty order stable', () => {
    const mk = (id: string, topic: string, difficulty: 'basic' | 'advanced') =>
      ({ id, topic, difficulty, grade: 1, title: id, question: id, kind: 'queue' }) as unknown as PuzzleProblem;
    const input = [
      mk('a-adv', '排队问题', 'advanced'),
      mk('b-basic', '移多补少', 'basic'),
      mk('a-basic', '排队问题', 'basic'),
      mk('a-adv-2', '排队问题', 'advanced'),
    ];
    const sorted = sortWithinTopicByDifficulty(input);
    expect(sorted.map((p) => p.id)).toEqual(['a-basic', 'b-basic', 'a-adv', 'a-adv-2']);
    // 原数组不被修改。
    expect(input.map((p) => p.id)).toEqual(['a-adv', 'b-basic', 'a-basic', 'a-adv-2']);
  });
});

describe('recommendProblems', () => {
  const grade1 = problemsByGrade(1);

  it('with no history recommends unseen basic problems first', () => {
    const recs = recommendProblems(grade1, { seenIds: [], masteredIds: [], limit: 3 });
    expect(recs).toHaveLength(3);
    for (const rec of recs) {
      expect(rec.reason).toBe('start-basic');
      expect(rec.problem.difficulty).toBe('basic');
    }
  });

  it('seen but not mastered comes first for consolidation', () => {
    const advanced = grade1.find((p) => p.difficulty === 'advanced') as PuzzleProblem;
    const recs = recommendProblems(grade1, { seenIds: [advanced.id], masteredIds: [], limit: 3 });
    expect(recs[0]?.problem.id).toBe(advanced.id);
    expect(recs[0]?.reason).toBe('consolidate');
  });

  it('mastered basics unlock same-topic advanced as challenge, mastered never re-recommended', () => {
    // 排队问题：基础题全部掌握后，未听的进阶排队题应以 challenge 出现。
    const queue = grade1.filter((p) => p.topic === '排队问题');
    const queueBasics = queue.filter((p) => p.difficulty === 'basic');
    const queueAdvanced = queue.filter((p) => p.difficulty === 'advanced');
    expect(queueBasics.length).toBeGreaterThan(0);
    expect(queueAdvanced.length).toBeGreaterThan(0);
    const masteredIds = queueBasics.map((p) => p.id);
    const recs = recommendProblems(grade1, { seenIds: masteredIds, masteredIds, limit: 16 });
    for (const rec of recs) expect(masteredIds).not.toContain(rec.problem.id);
    const challenge = recs.find((rec) => rec.problem.id === queueAdvanced[0]?.id);
    expect(challenge?.reason).toBe('challenge');
    // challenge 排在 start-basic 之前。
    const firstStartBasic = recs.findIndex((rec) => rec.reason === 'start-basic');
    expect(recs.indexOf(challenge as never)).toBeLessThan(firstStartBasic === -1 ? recs.length : firstStartBasic);
  });

  it('advanced without mastered topic basics waits behind unseen basics', () => {
    const recs = recommendProblems(grade1, { seenIds: [], masteredIds: [], limit: 16 });
    const reasons = recs.map((rec) => rec.reason);
    const firstAdvancedNext = reasons.indexOf('advanced-next');
    const lastStartBasic = reasons.lastIndexOf('start-basic');
    expect(firstAdvancedNext).toBeGreaterThan(lastStartBasic);
    expect(recs).toHaveLength(16);
  });

  it('returns empty when everything is mastered, and respects limit 0', () => {
    const allIds = grade1.map((p) => p.id);
    expect(recommendProblems(grade1, { seenIds: allIds, masteredIds: allIds })).toEqual([]);
    expect(recommendProblems(grade1, { seenIds: [], masteredIds: [], limit: 0 })).toEqual([]);
  });

  it('problems without metadata still recommend safely (default basic)', () => {
    const bare = grade1.map((p) => {
      const { difficulty: _d, knowledgePoints: _k, ...rest } = p;
      return rest as PuzzleProblem;
    });
    const recs = recommendProblems(bare, { seenIds: [], masteredIds: [], limit: 3 });
    expect(recs).toHaveLength(3);
    expect(recs.every((rec) => rec.reason === 'start-basic')).toBe(true);
  });
});
