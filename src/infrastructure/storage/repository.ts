import type {
  ActiveSession,
  ReviewPuzzleRecord,
  SessionHistoryRecord,
  SolvedPuzzleRecord,
  UnlockedAchievement,
  UserProfile,
  UserSettings,
} from '../../core/game/types';
import {
  createDefaultCosmosQuizStats,
  type CosmosQuizStatsRecord,
} from '../../core/cosmos/cosmosQuizBank';
import {
  createDefaultEarthQuizStats,
  type EarthQuizStatsRecord,
} from '../../core/science/earthQuizBank';
import {
  createDefaultWorldQuizStats,
  type WorldQuizStatsRecord,
} from '../../core/world/worldQuizBank';
import { STORES, Star24Database } from './db';

export interface HydratedData {
  profile: UserProfile;
  settings: UserSettings;
  activeSession: ActiveSession | null;
  history: SessionHistoryRecord[];
  solvedPuzzles: SolvedPuzzleRecord[];
  reviewBank: ReviewPuzzleRecord[];
  achievements: UnlockedAchievement[];
}

export function createDefaultProfile(): UserProfile {
  const now = Date.now();
  return {
    id: 'default',
    nickname: '星际小船长',
    avatarId: 'astronaut',
    xp: 0,
    totalStars: 0,
    totalSolved: 0,
    totalMatches: 0,
    bestCombo: 0,
    fractionSolvedCount: 0,
    fastestSolveMs: null,
    createdAt: now,
    updatedAt: now,
  };
}

export function createDefaultSettings(): UserSettings {
  return {
    id: 'default',
    soundEnabled: true,
    reducedMotion: false,
    eyeCareMode: false,
    showPokerLabels: false,
    autoAdvance: false,
  };
}

export class GameRepository {
  readonly db: Star24Database;

  constructor(db = new Star24Database()) {
    this.db = db;
  }

  async hydrateAll(): Promise<HydratedData> {
    const [
      existingProfile,
      existingSettings,
      activeSession,
      history,
      solvedPuzzles,
      reviewBank,
      achievements,
    ] = await Promise.all([
      this.db.get<UserProfile>(STORES.PROFILE, 'default'),
      this.db.get<UserSettings>(STORES.SETTINGS, 'default'),
      this.db.get<ActiveSession>(STORES.ACTIVE_SESSION, 'current'),
      this.db.getAll<SessionHistoryRecord>(STORES.SESSION_HISTORY),
      this.db.getAll<SolvedPuzzleRecord>(STORES.SOLVED_PUZZLES),
      this.db.getAll<ReviewPuzzleRecord>(STORES.REVIEW_BANK),
      this.db.getAll<UnlockedAchievement>(STORES.ACHIEVEMENTS),
    ]);

    let profile = existingProfile;
    if (!profile) {
      profile = createDefaultProfile();
      await this.db.put(STORES.PROFILE, profile);
    }

    let settings = existingSettings;
    if (!settings) {
      settings = createDefaultSettings();
      await this.db.put(STORES.SETTINGS, settings);
    } else if (settings.eyeCareMode === undefined) {
      settings = { ...createDefaultSettings(), ...settings };
      await this.db.put(STORES.SETTINGS, settings);
    }

    history.sort((a, b) => b.completedAt - a.completedAt);
    reviewBank.sort((a, b) => b.updatedAt - a.updatedAt);

    return {
      profile,
      settings,
      activeSession: activeSession ?? null,
      history,
      solvedPuzzles,
      reviewBank,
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
    ]);
    return this.hydrateAll();
  }
}
