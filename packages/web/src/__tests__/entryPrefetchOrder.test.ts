import { describe, expect, it } from 'vitest';
import { idlePrefetchDelayForEntry, idlePrefetchOrderForEntry } from '@/router/prefetch';

describe('idle 预取入口感知', () => {
  it('同域优先且不重复不丢项', () => {
    const subject = idlePrefetchOrderForEntry('subject');
    expect(subject.slice(0, 3)).toEqual(['subject', 'life-theatre', 'history-map']);
    expect(new Set(subject).size).toBe(subject.length);
    expect(idlePrefetchOrderForEntry('arcade-play').slice(0, 2)).toEqual(['games', 'arcade-play']);
    expect(idlePrefetchOrderForEntry('home')[0]).toBe('subject');
  });
  it('专注页直达延后预取，普通页不延后', () => {
    expect(idlePrefetchDelayForEntry('arcade-play')).toBe(30_000);
    expect(idlePrefetchDelayForEntry('game')).toBe(30_000);
    expect(idlePrefetchDelayForEntry('subject')).toBe(900);
  });
});
