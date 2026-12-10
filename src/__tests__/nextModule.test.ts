import { describe, expect, it } from 'vitest';
import { pickNextModule, type ModulePlayCounts } from '../core/recommendation/nextModule';

const zero: ModulePlayCounts = { science: 0, world: 0, cosmos: 0, games: 0 };

describe('跨模块推荐（第三批第 17 项）', () => {
  it('都没玩过时按固定顺序推荐地球课堂', () => {
    expect(pickNextModule(zero).id).toBe('science');
    expect(pickNextModule(zero).title).toBe('地球课堂');
  });

  it('推荐玩得最少的模块', () => {
    expect(pickNextModule({ science: 5, world: 0, cosmos: 3, games: 2 }).id).toBe('world');
    expect(pickNextModule({ science: 5, world: 4, cosmos: 1, games: 2 }).id).toBe('cosmos');
    expect(pickNextModule({ science: 5, world: 4, cosmos: 3, games: 0 }).id).toBe('games');
  });

  it('并列最少时按 science → world → cosmos → games 的顺序取第一个', () => {
    expect(pickNextModule({ science: 2, world: 2, cosmos: 2, games: 2 }).id).toBe('science');
    expect(pickNextModule({ science: 9, world: 1, cosmos: 1, games: 3 }).id).toBe('world');
  });

  it('推荐带上跳转路由与按钮文案', () => {
    const rec = pickNextModule(zero);
    expect(rec.routeName).toBe('science');
    expect(rec.cta).toBe('去地球课堂看看');
  });
});
