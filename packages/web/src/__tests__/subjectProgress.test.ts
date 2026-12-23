import { describe, expect, it } from 'vitest';
import { groupTopics, recordRound, topicLabel } from '@/core/subjects/subjectProgress';

describe('subjectProgress', () => {
  it('recordRound 累计掌握与错题，答对移出错题集', () => {
    let map = recordRound({}, 'chemistry', [
      { id: 'c1', correct: true },
      { id: 'c2', correct: false },
    ], 100);
    expect(map.chemistry).toMatchObject({ rounds: 1, answered: 2, correct: 1, lastAt: 100 });
    expect(map.chemistry!.correctIds).toEqual(['c1']);
    expect(map.chemistry!.wrongIds).toEqual(['c2']);
    map = recordRound(map, 'chemistry', [{ id: 'c2', correct: true }], 200);
    expect(map.chemistry!.wrongIds).toEqual([]);
    expect(map.chemistry!.correctIds.sort()).toEqual(['c1', 'c2']);
  });

  it('groupTopics 按专题聚合掌握数且不含题干', () => {
    const groups = groupTopics(
      [
        { id: 'c1', kind: 'element' },
        { id: 'c2', kind: 'element' },
        { id: 'c3', kind: 'acid' },
      ],
      ['c1'],
    );
    expect(groups[0]).toEqual({ kind: 'element', label: '元素家族', total: 2, mastered: 1 });
    expect(topicLabel('unknown-kind')).toBe('unknown-kind');
  });
});
