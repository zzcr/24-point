import type { AvatarId } from '../game/types';
import type { GradeId, PuzzleProblem } from '../puzzles/types';
import type { AchievementDef } from '../../data/math24/achievements';
import type { DifficultyConfig, DifficultyId } from '../../data/math24/difficulties';
import type { TriFigure } from '../../data/puzzles/figures';
import type { ChinaCity } from '../../data/science/cities';
import type { EarthQuestion, EarthQuizTier, EarthQuizTierConfig } from '../../data/science/types';
import type { WorldQuestion, WorldQuizTier, WorldQuizTierConfig } from '../../data/world/quizTiers';
import type { ComparisonGroup, VerticalMilestone, WorldExtremeItem } from '../../data/world/extremes';
import type { CosmosQuestion, CosmosQuizTier, CosmosQuizTierConfig } from '../../data/cosmos/quizTiers';
import type { DeepSpaceTopic, SolarBody } from '../../data/cosmos/solarBodies';
import type { ArcadeContent } from '../games/types';

export interface GradeMeta {
  id: GradeId;
  label: string;
  hint: string;
}

export interface Math24Content {
  difficultyList: readonly DifficultyConfig[];
  difficultyMap: Record<DifficultyId, DifficultyConfig>;
  fractionPuzzles: readonly [number, number, number, number][];
  achievements: readonly AchievementDef[];
}

export interface PuzzlesContent {
  bank: readonly PuzzleProblem[];
  gradeMeta: readonly GradeMeta[];
  figures: readonly TriFigure[];
}

export interface ScienceContent {
  cities: readonly ChinaCity[];
  questionBank: readonly EarthQuestion[];
  quizTiers: readonly EarthQuizTierConfig[];
  quizTierMap: Record<EarthQuizTier, EarthQuizTierConfig>;
}

export interface WorldContent {
  extremes: readonly WorldExtremeItem[];
  verticalMilestones: readonly VerticalMilestone[];
  comparisonGroups: readonly ComparisonGroup[];
  questionBank: readonly WorldQuestion[];
  quizTiers: readonly WorldQuizTierConfig[];
  quizTierMap: Record<WorldQuizTier, WorldQuizTierConfig>;
}

export interface CosmosContent {
  solarBodies: readonly SolarBody[];
  deepSpaceTopics: readonly DeepSpaceTopic[];
  questionBank: readonly CosmosQuestion[];
  quizTiers: readonly CosmosQuizTierConfig[];
  quizTierMap: Record<CosmosQuizTier, CosmosQuizTierConfig>;
}

export interface SiteContent {
  avatars: readonly { id: AvatarId; label: string }[];
}

/** 全量可变内容，由内容仓库一次性加载。 */
export interface AppContent {
  math24: Math24Content;
  puzzles: PuzzlesContent;
  science: ScienceContent;
  world: WorldContent;
  cosmos: CosmosContent;
  site: SiteContent;
  arcade: ArcadeContent;
}

/** 内容数据访问端口，mock / IndexedDB / HTTP 实现必须遵循同一契约。 */
export interface ContentRepository {
  load(): Promise<AppContent>;
}
