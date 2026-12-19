import { ARCADE_DIFFICULTIES, ARCADE_GAME_IDS, type ArcadeDifficulty, type ArcadeGameId } from './types';

export interface ArcadeBestStats {
  bestScore: number;
  bestTimeSeconds: number | null;
  bestMoves: number | null;
}

export interface ArcadeGameStats extends ArcadeBestStats {
  plays: number;
  wins: number;
  /** 按难度拆分的最佳成绩；顶层 best* 为全难度聚合（兼容旧存档与展示）。 */
  byDifficulty: Record<ArcadeDifficulty, ArcadeBestStats>;
}

export interface ArcadeStatsRecord {
  id: 'default';
  games: Record<ArcadeGameId, ArcadeGameStats>;
  updatedAt: number;
}

export interface ArcadeResult {
  won: boolean;
  score?: number;
  timeSeconds?: number;
  moves?: number;
  /** 本局难度；无难度游戏不传，记入 easy 槽。 */
  difficulty?: ArcadeDifficulty;
}

function emptyBest(): ArcadeBestStats {
  return { bestScore: 0, bestTimeSeconds: null, bestMoves: null };
}

function emptyByDifficulty(): Record<ArcadeDifficulty, ArcadeBestStats> {
  return { easy: emptyBest(), medium: emptyBest(), hard: emptyBest() };
}

function emptyGameStats(): ArcadeGameStats {
  return {
    plays: 0,
    wins: 0,
    ...emptyBest(),
    byDifficulty: emptyByDifficulty(),
  };
}

export function createDefaultArcadeStats(): ArcadeStatsRecord {
  const games = {} as Record<ArcadeGameId, ArcadeGameStats>;
  for (const id of ARCADE_GAME_IDS) {
    games[id] = emptyGameStats();
  }
  return { id: 'default', games, updatedAt: 0 };
}

function normalizeBest(raw: Partial<ArcadeBestStats> | undefined): ArcadeBestStats {
  return {
    bestScore: typeof raw?.bestScore === 'number' ? raw.bestScore : 0,
    bestTimeSeconds: typeof raw?.bestTimeSeconds === 'number' ? raw.bestTimeSeconds : null,
    bestMoves: typeof raw?.bestMoves === 'number' ? raw.bestMoves : null,
  };
}

/**
 * 补齐新增游戏键与 byDifficulty，兼容旧存档。
 * 旧存档只有聚合 best*、无法归属难度：聚合保留，byDifficulty 从空开始累积，
 * 展示时按难度查不到就回退聚合，不会把旧成绩算到错误难度头上。
 */
export function normalizeArcadeStats(record: ArcadeStatsRecord): ArcadeStatsRecord {
  const games = { ...createDefaultArcadeStats().games };
  for (const id of ARCADE_GAME_IDS) {
    const existing = record.games[id] as Partial<ArcadeGameStats> | undefined;
    if (!existing) continue;
    const byDifficulty = emptyByDifficulty();
    for (const difficulty of ARCADE_DIFFICULTIES) {
      byDifficulty[difficulty] = normalizeBest(existing.byDifficulty?.[difficulty]);
    }
    games[id] = {
      plays: typeof existing.plays === 'number' ? existing.plays : 0,
      wins: typeof existing.wins === 'number' ? existing.wins : 0,
      ...normalizeBest(existing),
      byDifficulty,
    };
  }
  return { id: 'default', games, updatedAt: record.updatedAt ?? 0 };
}

function mergeBest(current: ArcadeBestStats, result: ArcadeResult): ArcadeBestStats {
  return {
    bestScore: result.score === undefined ? current.bestScore : Math.max(current.bestScore, result.score),
    bestTimeSeconds:
      result.won && result.timeSeconds !== undefined
        ? current.bestTimeSeconds === null
          ? result.timeSeconds
          : Math.min(current.bestTimeSeconds, result.timeSeconds)
        : current.bestTimeSeconds,
    bestMoves:
      result.won && result.moves !== undefined
        ? current.bestMoves === null
          ? result.moves
          : Math.min(current.bestMoves, result.moves)
        : current.bestMoves,
  };
}

export function recordArcadeResult(
  record: ArcadeStatsRecord,
  gameId: ArcadeGameId,
  result: ArcadeResult,
): ArcadeStatsRecord {
  const current = record.games[gameId] ?? emptyGameStats();
  const difficulty = result.difficulty ?? 'easy';
  const byDifficulty = { ...emptyByDifficulty(), ...current.byDifficulty };
  byDifficulty[difficulty] = mergeBest(byDifficulty[difficulty] ?? emptyBest(), result);
  const nextGame: ArcadeGameStats = {
    plays: current.plays + 1,
    wins: current.wins + (result.won ? 1 : 0),
    ...mergeBest(current, result),
    byDifficulty,
  };

  return {
    ...record,
    games: { ...record.games, [gameId]: nextGame },
    updatedAt: Date.now(),
  };
}

/** 取某难度的最佳成绩；该难度尚无记录时回退聚合（旧存档兼容）。 */
export function bestStatsForDifficulty(
  stats: ArcadeGameStats,
  difficulty: ArcadeDifficulty | undefined,
): ArcadeBestStats {
  if (!difficulty) return stats;
  const scoped = stats.byDifficulty?.[difficulty];
  if (scoped && (scoped.bestScore > 0 || scoped.bestTimeSeconds !== null || scoped.bestMoves !== null)) {
    return scoped;
  }
  return stats;
}
