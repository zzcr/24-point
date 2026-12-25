import { describe, expect, it } from 'vitest';
import { autoDownloadTiers } from '@/infrastructure/pwa/offlinePack';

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
