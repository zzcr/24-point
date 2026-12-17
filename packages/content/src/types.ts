/**
 * 三套科普赛题的原始类型（与前端 src/data 中的类型结构一致）。
 * 题库数据单一数据源在本包：mock 直接用、server 种子导入、admin 改题后以数据库为准。
 * 迁移只搬运不改字：题干/选项/答案与抽包前逐字一致。
 */

export type EarthQuizTier = 'starter' | 'medium' | 'master';
export type EarthQuestionKind = 'daynight' | 'seasons' | 'experiment' | 'city';

export interface EarthDemoPreset {
  mode: 'daynight' | 'seasons';
  cityId?: string;
  hour?: number;
  orbitDeg?: number;
  tiltDeg?: number;
}

export interface EarthQuestion {
  id: string;
  tier: EarthQuizTier;
  kind: EarthQuestionKind;
  prompt: string;
  options: readonly [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  hint: string;
  explanation: string;
  demoPreset: EarthDemoPreset;
}

export type WorldQuizTier = 'starter' | 'medium' | 'master';
export type WorldQuestionKind = 'photo' | 'fact' | 'compare' | 'reason';

export interface WorldQuestion {
  id: string;
  tier: WorldQuizTier;
  kind: WorldQuestionKind;
  landmarkId: string;
  prompt: string;
  image?: string;
  options: readonly [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  hint: string;
  explanation: string;
}

export type CosmosQuizTier = 'starter' | 'medium' | 'master';
export type CosmosQuestionKind = 'planets' | 'extremes' | 'galaxy' | 'blackhole';

export interface CosmosQuestion {
  id: string;
  tier: CosmosQuizTier;
  kind: CosmosQuestionKind;
  focusBodyId?: string;
  prompt: string;
  options: readonly [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  hint: string;
  explanation: string;
}
