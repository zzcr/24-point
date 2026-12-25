import { describe, expect, it } from 'vitest';
import { autoDownloadTiers, orderOfflineUrls } from '@/infrastructure/pwa/offlinePack';

describe('offlinePack 自动下载档位', () => {
  it('Wi-Fi/4G 空闲自动下 T1+T2', () => {
    expect(autoDownloadTiers(undefined)).toEqual(['t1', 't2']);
    expect(autoDownloadTiers({ effectiveType: '4g' })).toEqual(['t1', 't2']);
  });
  it('saveData/2g 不自动，设置页手动；3g 只下 T1', () => {
    expect(autoDownloadTiers({ saveData: true, effectiveType: '4g' })).toEqual([]);
    expect(autoDownloadTiers({ effectiveType: '2g' })).toEqual([]);
    expect(autoDownloadTiers({ effectiveType: 'slow-2g' })).toEqual([]);
    expect(autoDownloadTiers({ effectiveType: '3g' })).toEqual(['t1']);
  });
});

describe('orderOfflineUrls 入口同域优先', () => {
  it('直达学科先下学科/小剧场/地图，未命中保持原序', () => {
    const urls = ['./assets/GameLobbyView-a.js', './assets/HistoryMapView-b.js', './assets/SubjectHubView-c.js', './assets/LifeTheatreView-d.js', './assets/PuzzleLabView-e.js'];
    expect(orderOfflineUrls(urls, 'subject')).toEqual([
      './assets/SubjectHubView-c.js',
      './assets/LifeTheatreView-d.js',
      './assets/HistoryMapView-b.js',
      './assets/GameLobbyView-a.js',
      './assets/PuzzleLabView-e.js',
    ]);
  });
  it('直达对局先下游戏馆，首页先下首页/登录', () => {
    expect(orderOfflineUrls(['./assets/SubjectHubView-a.js', './assets/GameLobbyView-b.js'], 'arcade-play')[0]).toContain('GameLobbyView');
    expect(orderOfflineUrls(['./assets/SubjectHubView-a.js', './assets/PortalHomeView-b.js'], 'home')[0]).toContain('PortalHomeView');
  });
});
