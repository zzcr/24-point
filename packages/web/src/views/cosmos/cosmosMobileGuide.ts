import type { ControlIconId } from '@/components/common/ControlIconSvg.vue';

export type CosmosGuideChapter = 'body' | 'bodies' | 'deep' | 'compare' | 'arena';

export interface CosmosGuideChapterMeta {
  id: CosmosGuideChapter;
  title: string;
  icon: ControlIconId;
}

export const COSMOS_GUIDE_CHAPTERS: readonly CosmosGuideChapterMeta[] = [
  { id: 'body', title: '天体', icon: 'planet' },
  { id: 'bodies', title: '图鉴', icon: 'camera' },
  { id: 'deep', title: '深空', icon: 'galaxy' },
  { id: 'compare', title: '对比', icon: 'chart' },
  { id: 'arena', title: '赛题', icon: 'trophy' },
];
