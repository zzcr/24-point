import { normalizeUserProfile, normalizeUserSettings } from '@/core/game/defaults';
import { normalizeReviewRecord } from '@/core/game/mistakeReview';
import type {
  ActiveSession,
  ReviewPuzzleRecord,
  SessionHistoryRecord,
  SolvedPuzzleRecord,
  UnlockedAchievement,
  UserProfile,
  UserSettings,
} from '@/core/game/types';
import { createDefaultCosmosQuizStats, type CosmosQuizStatsRecord } from '@/core/cosmos/cosmosQuizBank';
import { createDefaultEarthQuizStats, type EarthQuizStatsRecord } from '@/core/science/earthQuizBank';
import { createDefaultWorldQuizStats, type WorldQuizStatsRecord } from '@/core/world/worldQuizBank';
import { createDefaultArcadeStats, type ArcadeStatsRecord } from '@/core/games/arcadeStats';
import type { GameRepositoryPort, HydratedData } from '@/core/ports/gameRepository';
import { STORES, Star24Database } from '@/infrastructure/storage/db';

/** 基于 IndexedDB 的玩家权威数据仓库。 */
export class IndexedDbGameRepository implements GameRepositoryPort {
  readonly db: Star24Database;

  constructor(db = new Star24Database()) {
    this.db = db;
  }

  async hydrateAll(): Promise<HydratedData> {
    const [existingProfile, existingSettings, activeSession, history, solvedPuzzles, reviewBank, achievements] =
      await Promise.all([
        this.db.get<UserProfile>(STORES.PROFILE, 'default'),
        this.db.get<Partial<UserSettings>>(STORES.SETTINGS, 'default'),
        this.db.get<ActiveSession>(STORES.ACTIVE_SESSION, 'current'),
        this.db.getAll<SessionHistoryRecord>(STORES.SESSION_HISTORY),
        this.db.getAll<SolvedPuzzleRecord>(STORES.SOLVED_PUZZLES),
        this.db.getAll<ReviewPuzzleRecord>(STORES.REVIEW_BANK),
        this.db.getAll<UnlockedAchievement>(STORES.ACHIEVEMENTS),
      ]);

    // 老存档没有打卡字段时用归一化补齐（IndexedDB 版本不升级，只做字段加法），
    // 补齐后写回一次，后续读取即为新结构。
    const profile = normalizeUserProfile(existingProfile);
    const needsProfileMigration =
      !existingProfile ||
      (['lastActiveDate', 'activeDates', 'streakDays', 'dailyGoal', 'todayDate', 'todaySolved', 'makeupAvailable'] as const).some(
        (key) => !(key in existingProfile),
      );
    if (needsProfileMigration) {
      await this.db.put(STORES.PROFILE, profile);
    }

    const settings = normalizeUserSettings(existingSettings);
    if (!existingSettings || existingSettings.themeId === undefined || existingSettings.eyeCareMode === undefined) {
      await this.db.put(STORES.SETTINGS, settings);
    }

    history.sort((a, b) => b.completedAt - a.completedAt);
    // 老存档的错题缺 nextReviewAt/correctReviews 时归一化补齐
    // （错题按 addedAt + 1 天，收藏补 null；IndexedDB 版本不升级），补齐后写回一次。
    const normalizedReviewBank = reviewBank.map((record) => normalizeReviewRecord(record));
    const needsReviewMigration = normalizedReviewBank.some((record, index) => record !== reviewBank[index]);
    if (needsReviewMigration) {
      await Promise.all(normalizedReviewBank.map((record) => this.db.put(STORES.REVIEW_BANK, record)));
    }
    normalizedReviewBank.sort((a, b) => b.updatedAt - a.updatedAt);

    return {
      profile,
      settings,
      activeSession: activeSession ?? null,
      history,
      solvedPuzzles,
      reviewBank: normalizedReviewBank,
      achievements,
    };
  }

  saveProfile(profile: UserProfile): Promise<void> {
    return this.db.put(STORES.PROFILE, profile);
  }

  saveSettings(settings: UserSettings): Promise<void> {
    return this.db.put(STORES.SETTINGS, settings);
  }

  saveActiveSession(session: ActiveSession): Promise<void> {
    return this.db.put(STORES.ACTIVE_SESSION, session);
  }

  clearActiveSession(): Promise<void> {
    return this.db.delete(STORES.ACTIVE_SESSION, 'current');
  }

  addSessionHistory(record: SessionHistoryRecord): Promise<void> {
    return this.db.put(STORES.SESSION_HISTORY, record);
  }

  saveSolvedPuzzle(record: SolvedPuzzleRecord): Promise<void> {
    return this.db.put(STORES.SOLVED_PUZZLES, record);
  }

  saveReviewPuzzle(record: ReviewPuzzleRecord): Promise<void> {
    return this.db.put(STORES.REVIEW_BANK, record);
  }

  deleteReviewPuzzle(key: string): Promise<void> {
    return this.db.delete(STORES.REVIEW_BANK, key);
  }

  saveAchievement(record: UnlockedAchievement): Promise<void> {
    return this.db.put(STORES.ACHIEVEMENTS, record);
  }

  async loadWorldQuizStats(): Promise<WorldQuizStatsRecord> {
    const existing = await this.db.get<WorldQuizStatsRecord>(STORES.WORLD_QUIZ, 'default');
    if (existing) return existing;
    const fresh = createDefaultWorldQuizStats();
    await this.db.put(STORES.WORLD_QUIZ, fresh);
    return fresh;
  }

  saveWorldQuizStats(record: WorldQuizStatsRecord): Promise<void> {
    return this.db.put(STORES.WORLD_QUIZ, record);
  }

  async loadEarthQuizStats(): Promise<EarthQuizStatsRecord> {
    const existing = await this.db.get<EarthQuizStatsRecord>(STORES.WORLD_QUIZ, 'earth_science');
    if (existing) return existing;
    const fresh = createDefaultEarthQuizStats();
    await this.db.put(STORES.WORLD_QUIZ, fresh);
    return fresh;
  }

  saveEarthQuizStats(record: EarthQuizStatsRecord): Promise<void> {
    return this.db.put(STORES.WORLD_QUIZ, record);
  }

  async loadCosmosQuizStats(): Promise<CosmosQuizStatsRecord> {
    const existing = await this.db.get<CosmosQuizStatsRecord>(STORES.WORLD_QUIZ, 'cosmos_extremes');
    if (existing) return existing;
    const fresh = createDefaultCosmosQuizStats();
    await this.db.put(STORES.WORLD_QUIZ, fresh);
    return fresh;
  }

  saveCosmosQuizStats(record: CosmosQuizStatsRecord): Promise<void> {
    return this.db.put(STORES.WORLD_QUIZ, record);
  }

  async loadArcadeStats(): Promise<ArcadeStatsRecord> {
    const existing = await this.db.get<ArcadeStatsRecord>(STORES.ARCADE_STATS, 'default');
    if (existing) return existing;
    const fresh = createDefaultArcadeStats();
    await this.db.put(STORES.ARCADE_STATS, fresh);
    return fresh;
  }

  saveArcadeStats(record: ArcadeStatsRecord): Promise<void> {
    return this.db.put(STORES.ARCADE_STATS, record);
  }

  async resetAllData(): Promise<HydratedData> {
    await Promise.all([
      this.db.clear(STORES.PROFILE),
      this.db.clear(STORES.SETTINGS),
      this.db.clear(STORES.ACTIVE_SESSION),
      this.db.clear(STORES.SESSION_HISTORY),
      this.db.clear(STORES.SOLVED_PUZZLES),
      this.db.clear(STORES.REVIEW_BANK),
      this.db.clear(STORES.ACHIEVEMENTS),
      this.db.clear(STORES.WORLD_QUIZ),
      this.db.clear(STORES.ARCADE_STATS),
    ]);
    return this.hydrateAll();
  }
}
