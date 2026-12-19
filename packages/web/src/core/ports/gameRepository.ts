import type { DifficultyId } from '../../data/math24/difficulties';
import type {
  ActiveSession,
  ReviewPuzzleRecord,
  SessionHistoryRecord,
  SolvedPuzzleRecord,
  UnlockedAchievement,
  UserProfile,
  UserSettings,
} from '../game/types';
import type { CosmosQuizStatsRecord } from '../cosmos/cosmosQuizBank';
import type { EarthQuizStatsRecord } from '../science/earthQuizBank';
import type { WorldQuizStatsRecord } from '../world/worldQuizBank';
import type { ArcadeStatsRecord } from '../games/arcadeStats';

export type RecentPuzzleMap = Record<DifficultyId, string[]>;

export interface HydratedData {
  profile: UserProfile;
  settings: UserSettings;
  activeSession: ActiveSession | null;
  history: SessionHistoryRecord[];
  solvedPuzzles: SolvedPuzzleRecord[];
  reviewBank: ReviewPuzzleRecord[];
  achievements: UnlockedAchievement[];
}

/** 玩家权威进度端口。 */
export interface GameRepositoryPort {
  hydrateAll(): Promise<HydratedData>;
  saveProfile(profile: UserProfile): Promise<void>;
  saveSettings(settings: UserSettings): Promise<void>;
  saveActiveSession(session: ActiveSession): Promise<void>;
  clearActiveSession(): Promise<void>;
  addSessionHistory(record: SessionHistoryRecord): Promise<void>;
  saveSolvedPuzzle(record: SolvedPuzzleRecord): Promise<void>;
  saveReviewPuzzle(record: ReviewPuzzleRecord): Promise<void>;
  deleteReviewPuzzle(key: string): Promise<void>;
  saveAchievement(record: UnlockedAchievement): Promise<void>;
  loadWorldQuizStats(): Promise<WorldQuizStatsRecord>;
  saveWorldQuizStats(record: WorldQuizStatsRecord): Promise<void>;
  loadEarthQuizStats(): Promise<EarthQuizStatsRecord>;
  saveEarthQuizStats(record: EarthQuizStatsRecord): Promise<void>;
  loadCosmosQuizStats(): Promise<CosmosQuizStatsRecord>;
  saveCosmosQuizStats(record: CosmosQuizStatsRecord): Promise<void>;
  loadArcadeStats(): Promise<ArcadeStatsRecord>;
  saveArcadeStats(record: ArcadeStatsRecord): Promise<void>;
  resetAllData(): Promise<HydratedData>;
}

/** 可丢失的本地活动缓存端口，例如最近出题与已听题目。 */
export interface ActivityCacheRepository {
  loadRecentPuzzleKeys(): Promise<RecentPuzzleMap>;
  rememberServedPuzzles(difficulty: DifficultyId, keys: readonly string[]): Promise<void>;
  clearRecentPuzzleKeys(): Promise<void>;
  loadSeenPuzzleIds(): Promise<string[]>;
  saveSeenPuzzleIds(ids: readonly string[]): Promise<void>;
}
