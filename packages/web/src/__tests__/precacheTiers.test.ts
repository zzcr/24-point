import { describe, expect, it } from 'vitest';
import { buildPrecacheManifest, precacheTierOf } from '@/infrastructure/pwa/precacheTiers';

describe('precacheTiers 离线包分级', () => {
  it('T0 只含外壳必需主包，首页/登录门/弹窗空闲补下不抢入口带宽', () => {
    expect(precacheTierOf('./assets/index-abc.js')).toBe('t0');
    expect(precacheTierOf('./assets/index-abc.css')).toBe('t0');
    expect(precacheTierOf('./assets/PortalHomeView-abc.js')).toBe('t1');
    expect(precacheTierOf('./assets/LoginGateView-abc.css')).toBe('t1');
    expect(precacheTierOf('./assets/AppModals-abc.js')).toBe('t1');
  });

  it('T1 核心玩法、T2 大资源，JPG 不进离线包只下 WebP', () => {
    expect(precacheTierOf('./assets/SubjectHubView-abc.js')).toBe('t1');
    expect(precacheTierOf('./assets/GamePlayView-abc.js')).toBe('t1');
    expect(precacheTierOf('./assets/HistoryMapView-abc.js')).toBe('t2');
    expect(precacheTierOf('./assets/china-terrain-abc.webp')).toBe('t2');
    expect(precacheTierOf('./images/world/everest-800.webp')).toBe('t2');
    expect(precacheTierOf('./images/world/everest.jpg')).toBeNull();
  });

  it('清单去重排序且版本号随内容变化', () => {
    const a = buildPrecacheManifest(['./assets/b.js', './assets/a.js', './assets/a.js'], ['./index.html']);
    expect(a.tiers.t1).toEqual(['./assets/a.js', './assets/b.js']);
    const b = buildPrecacheManifest(['./assets/c.js'], ['./index.html']);
    expect(b.version).not.toBe(a.version);
  });
});
