import { describe, expect, it } from 'vitest';
import { collectUncelebratedIds } from '../core/game/achievementCelebration';

describe('collectUncelebratedIds（成就庆祝排队）', () => {
  it('按解锁顺序挑出尚未庆祝过的 id', () => {
    expect(collectUncelebratedIds(['first_launch', 'speed_demon'], new Set(), null, [])).toEqual([
      'first_launch',
      'speed_demon',
    ]);
  });

  it('跳过已庆祝、正在展示与已在队里的 id', () => {
    expect(
      collectUncelebratedIds(
        ['first_launch', 'combo_5', 'speed_demon', 'solver_50'],
        new Set(['first_launch']),
        'combo_5',
        ['speed_demon'],
      ),
    ).toEqual(['solver_50']);
  });

  it('同一批里重复出现的 id 只入队一次', () => {
    expect(collectUncelebratedIds(['combo_5', 'combo_5'], new Set(), null, [])).toEqual(['combo_5']);
  });

  it('没有新解锁时返回空数组', () => {
    expect(collectUncelebratedIds([], new Set(), null, [])).toEqual([]);
    expect(collectUncelebratedIds(['first_launch'], new Set(['first_launch']), null, [])).toEqual([]);
  });

  it('8 枚勋章可以一次性全部排队（逐一触发的上限）', () => {
    const all = [
      'first_launch',
      'combo_5',
      'speed_demon',
      'perfect_session',
      'fraction_wizard',
      'competition_s',
      'galaxy_explorer',
      'solver_50',
    ];
    expect(collectUncelebratedIds(all, new Set(), null, [])).toEqual(all);
  });
});
