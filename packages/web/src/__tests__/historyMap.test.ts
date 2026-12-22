import { describe, expect, it } from 'vitest';
import { CIVILIZATIONS, DYNASTIES, dynastyArea } from '@/core/history/historyMap';

describe('history map dynasties', () => {
  it('has 10 nodes in chronological order with unique ids', () => {
    expect(DYNASTIES).toHaveLength(10);
    expect(new Set(DYNASTIES.map((d) => d.id)).size).toBe(10);
    expect(DYNASTIES[0]!.name).toBe('夏商周');
    expect(DYNASTIES[9]!.name).toBe('清');
  });

  it('every node has regions, capital, extent and three events', () => {
    for (const d of DYNASTIES) {
      expect(d.regions.length).toBeGreaterThan(0);
      expect(d.capital.name.length).toBeGreaterThan(0);
      expect(d.extent.length).toBeGreaterThan(10);
      expect(d.events).toHaveLength(3);
      for (const r of d.regions) {
        const pts = r.points.trim().split(/\s+/);
        expect(pts.length).toBeGreaterThanOrEqual(4);
        for (const p of pts) {
          const [x, y] = p.split(',').map(Number);
          expect(x).toBeGreaterThanOrEqual(0);
          expect(x).toBeLessThanOrEqual(100);
          expect(y).toBeGreaterThanOrEqual(0);
          expect(y).toBeLessThanOrEqual(72);
        }
      }
    }
  });

  it('area comparison: Yuan larger than Song, Qin larger than Xia-Shang-Zhou', () => {
    const byId = (id: string) => DYNASTIES.find((d) => d.id === id)!;
    expect(dynastyArea(byId('yuan'))).toBeGreaterThan(dynastyArea(byId('song')));
    expect(dynastyArea(byId('qin'))).toBeGreaterThan(dynastyArea(byId('xia-shang-zhou')));
  });

  it('world civilizations: five ancient civs with regions and events', () => {
    expect(CIVILIZATIONS.map((c) => c.name)).toEqual([
      '古埃及', '两河流域', '古印度', '古希腊', '罗马帝国',
    ]);
    for (const c of CIVILIZATIONS) {
      expect(c.regions.length).toBeGreaterThan(0);
      expect(c.events).toHaveLength(3);
      expect(c.story.length).toBeGreaterThan(10);
    }
  });

  it('multi-regime nodes show rival regimes with labels', () => {
    const song = DYNASTIES.find((d) => d.id === 'song');
    expect(song?.regions.map((r) => r.label)).toContain('宋');
    expect(song?.regions.length).toBeGreaterThanOrEqual(3);
    const warring = DYNASTIES.find((d) => d.id === 'warring-states');
    expect(warring?.regions).toHaveLength(7);
  });
});
