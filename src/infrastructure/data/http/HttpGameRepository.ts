import type {
  ActiveSession,
  ReviewPuzzleRecord,
  SessionHistoryRecord,
  SolvedPuzzleRecord,
  UnlockedAchievement,
  UserProfile,
  UserSettings,
} from '@/core/game/types';
import type { CosmosQuizStatsRecord } from '@/core/cosmos/cosmosQuizBank';
import type { EarthQuizStatsRecord } from '@/core/science/earthQuizBank';
import type { WorldQuizStatsRecord } from '@/core/world/worldQuizBank';
import type { ArcadeStatsRecord } from '@/core/games/arcadeStats';
import type { GameRepositoryPort, HydratedData } from '@/core/ports/gameRepository';
import { request, type RequestFn } from './request';

export interface HttpAdapterOptions {
  baseUrl: string;
  requestFn?: RequestFn;
}

/** 远端玩家数据仓库：把端口方法映射到后台 REST 路径。 */
export class HttpGameRepository implements GameRepositoryPort {
  private readonly baseUrl: string;
  private readonly requestFn: RequestFn;

  constructor(options: HttpAdapterOptions) {
    this.baseUrl = options.baseUrl.replace(/\/$/, '');
    this.requestFn = options.requestFn ?? request;
  }

  hydrateAll(): Promise<HydratedData> {
    return this.requestFn<HydratedData>(`${this.baseUrl}/game/state`);
  }

  saveProfile(profile: UserProfile): Promise<void> {
    return this.requestFn(`${this.baseUrl}/game/profile`, { method: 'PUT', body: profile });
  }

  saveSettings(settings: UserSettings): Promise<void> {
    return this.requestFn(`${this.baseUrl}/game/settings`, { method: 'PUT', body: settings });
  }

  saveActiveSession(session: ActiveSession): Promise<void> {
    return this.requestFn(`${this.baseUrl}/game/session`, { method: 'PUT', body: session });
  }

  clearActiveSession(): Promise<void> {
    return this.requestFn(`${this.baseUrl}/game/session`, { method: 'DELETE' });
  }

  addSessionHistory(record: SessionHistoryRecord): Promise<void> {
    return this.requestFn(`${this.baseUrl}/game/history`, { method: 'POST', body: record });
  }

  saveSolvedPuzzle(record: SolvedPuzzleRecord): Promise<void> {
    return this.requestFn(`${this.baseUrl}/game/solved-puzzles`, { method: 'PUT', body: record });
  }

  saveReviewPuzzle(record: ReviewPuzzleRecord): Promise<void> {
    return this.requestFn(`${this.baseUrl}/game/review-puzzles`, { method: 'PUT', body: record });
  }

  deleteReviewPuzzle(key: string): Promise<void> {
    return this.requestFn(`${this.baseUrl}/game/review-puzzles/${encodeURIComponent(key)}`, {
      method: 'DELETE',
    });
  }

  saveAchievement(record: UnlockedAchievement): Promise<void> {
    return this.requestFn(`${this.baseUrl}/game/achievements`, { method: 'PUT', body: record });
  }

  loadWorldQuizStats(): Promise<WorldQuizStatsRecord> {
    return this.requestFn<WorldQuizStatsRecord>(`${this.baseUrl}/game/quiz/world`);
  }

  saveWorldQuizStats(record: WorldQuizStatsRecord): Promise<void> {
    return this.requestFn(`${this.baseUrl}/game/quiz/world`, { method: 'PUT', body: record });
  }

  loadEarthQuizStats(): Promise<EarthQuizStatsRecord> {
    return this.requestFn<EarthQuizStatsRecord>(`${this.baseUrl}/game/quiz/earth`);
  }

  saveEarthQuizStats(record: EarthQuizStatsRecord): Promise<void> {
    return this.requestFn(`${this.baseUrl}/game/quiz/earth`, { method: 'PUT', body: record });
  }

  loadCosmosQuizStats(): Promise<CosmosQuizStatsRecord> {
    return this.requestFn<CosmosQuizStatsRecord>(`${this.baseUrl}/game/quiz/cosmos`);
  }

  saveCosmosQuizStats(record: CosmosQuizStatsRecord): Promise<void> {
    return this.requestFn(`${this.baseUrl}/game/quiz/cosmos`, { method: 'PUT', body: record });
  }

  loadArcadeStats(): Promise<ArcadeStatsRecord> {
    return this.requestFn<ArcadeStatsRecord>(`${this.baseUrl}/game/arcade`);
  }

  saveArcadeStats(record: ArcadeStatsRecord): Promise<void> {
    return this.requestFn(`${this.baseUrl}/game/arcade`, { method: 'PUT', body: record });
  }

  resetAllData(): Promise<HydratedData> {
    return this.requestFn<HydratedData>(`${this.baseUrl}/game/reset`, { method: 'POST' });
  }
}
