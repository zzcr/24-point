import { describe, expect, it, vi } from 'vitest';
import { isDoubleTap, isZoomShieldExempt } from '../utils/zoomShield';

describe('全站双击放大屏蔽判定', () => {
  it('350ms 内同位置第二次点按算双击，超时或移远不算', () => {
    const first = { time: 1000, x: 100, y: 200 };
    expect(isDoubleTap(first, { time: 1200, x: 104, y: 203 })).toBe(true);
    expect(isDoubleTap(first, { time: 1400, x: 100, y: 200 })).toBe(false);
    expect(isDoubleTap(first, { time: 1200, x: 220, y: 200 })).toBe(false);
    expect(isDoubleTap(null, { time: 1200, x: 100, y: 200 })).toBe(false);
  });

  it('历史地图画布豁免，普通区域不豁免', () => {
    class FakeElement {
      constructor(private cls: string) {}
      closest(selector: string) {
        return selector.includes(this.cls) ? this : null;
      }
    }
    vi.stubGlobal('Element', FakeElement);
    const canvas = new FakeElement('.history-map-canvas');
    const plain = new FakeElement('.plain');
    expect(isZoomShieldExempt(canvas as unknown as EventTarget)).toBe(true);
    expect(isZoomShieldExempt(plain as unknown as EventTarget)).toBe(false);
    vi.unstubAllGlobals();
  });
});
