import { describe, expect, it } from 'vitest';
import { projectLatLonToUnitSphere } from '@/infrastructure/canvas/earth3d';
import { advanceAutoSpin } from '@/infrastructure/canvas/worldGlobeCanvas';

describe('世界之最地球自转方向', () => {
  it('当自转推进时应该让地表地标在屏幕上自西向东（从左向右）移动', () => {
    // A landmark on the equator, slightly east of the meridian facing the viewer.
    const landmarkLon = 20;
    const spinBefore = 0;
    const spinAfter = advanceAutoSpin(spinBefore, 1);

    const before = projectLatLonToUnitSphere(0, landmarkLon, spinBefore);
    const after = projectLatLonToUnitSphere(0, landmarkLon, spinAfter);

    // Screen-right is east, so the landmark starts right of the globe center.
    expect(before.x).toBeGreaterThan(0);
    // Real Earth rotates west -> east: the landmark must drift further right over time.
    expect(after.x).toBeGreaterThan(before.x);
  });
});
