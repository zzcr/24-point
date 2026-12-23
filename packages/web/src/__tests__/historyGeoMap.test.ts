import { describe, expect, it } from 'vitest';
import { CHINA_GEO } from '../core/history/chinaGeo';
import { WORLD_GEO } from '../core/history/worldGeo';
import {
  clampView,
  hitRegion,
  pointInRing,
  regionsArea,
  type GeoDataset,
} from '../core/history/geoMap';
import { CIVILIZATIONS, DYNASTIES } from '../core/history/historyMap';

const china = CHINA_GEO as unknown as GeoDataset;

describe('history geo map data', () => {
  it('covers all 10 dynasty nodes with detailed rings', () => {
    for (const d of DYNASTIES) {
      const regions = china.regions[d.id];
      expect(regions, d.id).toBeTruthy();
      const pts = regions!.reduce(
        (acc, r) => acc + r.rings.reduce((a, ring) => a + ring.length / 2, 0),
        0,
      );
      expect(pts, d.id).toBeGreaterThan(40);
    }
  });

  it('capital of Qin/Han/Tang falls inside its territory', () => {
    for (const id of ['qin', 'han', 'sui-tang', 'yuan', 'ming', 'qing']) {
      const d = DYNASTIES.find((x) => x.id === id)!;
      expect(hitRegion(d.capital.lon, d.capital.lat, china.regions[id]!), id).toBeTruthy();
    }
  });

  it('area ordering: Yuan/Qing larger than Qin, Qin larger than Xia-Shang-Zhou', () => {
    const area = (id: string) => regionsArea(china.regions[id]!);
    expect(area('yuan')).toBeGreaterThan(area('qin'));
    expect(area('qing')).toBeGreaterThan(area('qin'));
    expect(area('qin')).toBeGreaterThan(area('xia-shang-zhou'));
  });

  it('pointInRing and clampView behave', () => {
    const ring = [0, 0, 1000, 0, 1000, 1000, 0, 1000];
    expect(pointInRing(5, 5, ring)).toBe(true);
    expect(pointInRing(15, 5, ring)).toBe(false);
    expect(clampView({ scale: 9, tx: 9999, ty: -9999 }, china).scale).toBe(4);
    expect(clampView({ scale: 0.2, tx: 0, ty: 0 }, china).scale).toBe(1);
  });

  it('covers all 5 civilizations with detailed rings', () => {
    const world = WORLD_GEO as unknown as GeoDataset;
    for (const c of CIVILIZATIONS) {
      const regions = world.regions[c.id];
      expect(regions, c.id).toBeTruthy();
      const pts = regions!.reduce(
        (acc, r) => acc + r.rings.reduce((a, ring) => a + ring.length / 2, 0), 0);
      expect(pts, c.id).toBeGreaterThan(80);
    }
    expect(world.rivers.length).toBeGreaterThan(20);
  });

  it('base layers present', () => {
    expect(china.land.length).toBeGreaterThan(10);
    expect(china.rivers.length).toBeGreaterThan(20);
    expect(china.lakes.length).toBeGreaterThan(5);
    expect(china.modern.length).toBeGreaterThan(0);
  });
});
