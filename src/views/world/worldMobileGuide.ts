import type { ControlIconId } from '@/components/common/ControlIconSvg.vue';

export type WorldGuideChapter = 'spot' | 'gallery' | 'depth' | 'compare' | 'arena';

export interface WorldGuideChapterMeta {
  id: WorldGuideChapter;
  title: string;
  icon: ControlIconId;
}

export const WORLD_GUIDE_CHAPTERS: readonly WorldGuideChapterMeta[] = [
  { id: 'spot', title: '地点', icon: 'map-pin' },
  { id: 'gallery', title: '图鉴', icon: 'camera' },
  { id: 'depth', title: '纵深', icon: 'ruler' },
  { id: 'compare', title: '对比', icon: 'chart' },
  { id: 'arena', title: '赛题', icon: 'trophy' },
];
