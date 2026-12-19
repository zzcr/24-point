import { describe, expect, it } from 'vitest';
import { isDoubleTap } from '../utils/zoomShield';

describe('全站双击放大屏蔽判定', () => {
  it('350ms 内同位置第二次点按算双击，超时或移远不算', () => {
    const first = { time: 1000, x: 100, y: 200 };
    expect(isDoubleTap(first, { time: 1200, x: 104, y: 203 })).toBe(true);
    expect(isDoubleTap(first, { time: 1400, x: 100, y: 200 })).toBe(false);
    expect(isDoubleTap(first, { time: 1200, x: 220, y: 200 })).toBe(false);
    expect(isDoubleTap(null, { time: 1200, x: 100, y: 200 })).toBe(false);
  });

});
