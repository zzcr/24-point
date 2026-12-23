/**
 * 历史地图地理引擎（纯函数）：经纬度投影、疆域面积、命中测试。
 * 数据见 chinaGeo.ts / worldGeo.ts（Natural Earth 公有领域底图 +
 * Cliopatria CC BY 4.0 疆域子集，坐标为经纬度 ×100 的扁平数组）。
 */
export type GeoRing = readonly number[];
export type GeoTone = 'main' | 'rival' | 'ally' | 'far';

export interface GeoRegion {
  label: string;
  tone: GeoTone;
  rings: readonly GeoRing[];
}

export interface GeoDataset {
  /** [lon0, lat0, lon1, lat1] */
  box: readonly [number, number, number, number];
  land: readonly GeoRing[];
  coast: readonly GeoRing[];
  rivers: readonly GeoRing[];
  lakes: readonly GeoRing[];
  modern: readonly GeoRing[];
  regions: Readonly<Record<string, readonly GeoRegion[]>>;
}

export interface MapView {
  /** 缩放倍数 1–4 */
  scale: number;
  /** 平移（世界坐标单位，见 project） */
  tx: number;
  ty: number;
}

/** 等距圆柱投影并按中心纬度压缩经度，世界坐标单位为度。 */
export function project(lon: number, lat: number, centerLat: number): [number, number] {
  return [lon * Math.cos((centerLat * Math.PI) / 180), -lat];
}

export function datasetCenterLat(ds: GeoDataset): number {
  return (ds.box[1] + ds.box[3]) / 2;
}

/** 数据范围在世界坐标下的宽高。 */
export function worldSize(ds: GeoDataset): { w: number; h: number; x0: number; y0: number } {
  const c = datasetCenterLat(ds);
  const [x0, y1] = project(ds.box[0], ds.box[1], c);
  const [x1, y0] = project(ds.box[2], ds.box[3], c);
  return { w: x1 - x0, h: y1 - y0, x0, y0 };
}

/** 鞋带公式面积（平方度，示意口径用于大小对比）。 */
export function ringAreaDeg(ring: GeoRing): number {
  let sum = 0;
  const n = ring.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    sum += (ring[i * 2]! / 100) * (ring[j * 2 + 1]! / 100) -
      (ring[j * 2]! / 100) * (ring[i * 2 + 1]! / 100);
  }
  return Math.abs(sum / 2);
}

export function regionsArea(regions: readonly GeoRegion[]): number {
  return regions.reduce((acc, r) => acc + r.rings.reduce((a, ring) => a + ringAreaDeg(ring), 0), 0);
}

/** 射线法点在环内（经纬度）。 */
export function pointInRing(lon: number, lat: number, ring: GeoRing): boolean {
  let inside = false;
  const n = ring.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = ring[i * 2]! / 100, yi = ring[i * 2 + 1]! / 100;
    const xj = ring[j * 2]! / 100, yj = ring[j * 2 + 1]! / 100;
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

export function hitRegion(
  lon: number, lat: number, regions: readonly GeoRegion[],
): GeoRegion | null {
  for (const r of regions) {
    if (r.rings.some((ring) => pointInRing(lon, lat, ring))) return r;
  }
  return null;
}

/** 环的质心（顶点平均，标注锚点用），取面积最大的环。 */
export function regionAnchor(region: GeoRegion): [number, number] {
  let best: GeoRing = region.rings[0] ?? [];
  let bestArea = -1;
  for (const ring of region.rings) {
    const a = ringAreaDeg(ring);
    if (a > bestArea) { bestArea = a; best = ring; }
  }
  const n = Math.max(best.length / 2, 1);
  let sx = 0, sy = 0;
  for (let i = 0; i < n; i++) { sx += best[i * 2]! / 100; sy += best[i * 2 + 1]! / 100; }
  return [sx / n, sy / n];
}

export function clampView(view: MapView, ds: GeoDataset): MapView {
  const scale = Math.min(4, Math.max(1, view.scale));
  const { w, h } = worldSize(ds);
  const maxTx = (w * (scale - 1)) / 2 + w * 0.08;
  const maxTy = (h * (scale - 1)) / 2 + h * 0.08;
  return {
    scale,
    tx: Math.min(maxTx, Math.max(-maxTx, view.tx)),
    ty: Math.min(maxTy, Math.max(-maxTy, view.ty)),
  };
}
