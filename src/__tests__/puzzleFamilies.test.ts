import { describe, expect, it } from 'vitest';
import { familyOfTopic, isKnownTopic, PUZZLE_FAMILIES } from '../core/puzzles/families';
import { PUZZLE_BANK } from '../data/puzzles/bank';

describe('思维动画馆学习家族映射', () => {
  it('覆盖全部 136 题专题，无遗漏', () => {
    expect(PUZZLE_BANK).toHaveLength(136);
    for (const problem of PUZZLE_BANK) {
      expect(isKnownTopic(problem.topic), `${problem.id} 专题 ${problem.topic} 未映射`).toBe(true);
    }
  });

  it('三家族专题互不重复', () => {
    const topics = PUZZLE_FAMILIES.flatMap((family) => family.topics);
    expect(new Set(topics).size).toBe(topics.length);
    expect(PUZZLE_FAMILIES).toHaveLength(3);
  });

  it('未知专题兜底生活应用', () => {
    expect(familyOfTopic('不存在的专题')).toBe('life');
    expect(familyOfTopic('鸡兔同笼')).toBe('life');
    expect(familyOfTopic('数三角形')).toBe('shapes');
    expect(familyOfTopic('和差问题')).toBe('numbers');
  });
});
