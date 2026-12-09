import { ARCADE_GAME_IDS, type ArcadeGameId } from './types';

export interface ArcadeGameStats {
  plays: number;
  wins: number;
  bestScore: number;
  bestTimeSeconds: number | null;
  bestMoves: number | null;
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
}

function emptyGameStats(): ArcadeGameStats {
  return {
    plays: 0,
    wins: 0,
    bestScore: 0,
    bestTimeSeconds: null,
    bestMoves: null,
  };
}

export function createDefaultArcadeStats(): ArcadeStatsRecord {
  const games = {} as Record<ArcadeGameId, ArcadeGameStats>;
  for (const id of ARCADE_GAME_IDS) {
    games[id] = emptyGameStats();
  }
  return { id: 'default', games, updatedAt: 0 };
}

/** 补齐新增游戏键，兼容旧存档。 */
export function normalizeArcadeStats(record: ArcadeStatsRecord): ArcadeStatsRecord {
  const games = { ...createDefaultArcadeStats().games };
  for (const id of ARCADE_GAME_IDS) {
    const existing = record.games[id];
    if (existing) games[id] = existing;
  }
  return { id: 'default', games, updatedAt: record.updatedAt ?? 0 };
}

export function recordArcadeResult(
  record: ArcadeStatsRecord,
  gameId: ArcadeGameId,
  result: ArcadeResult,
): ArcadeStatsRecord {
  const current = record.games[gameId] ?? emptyGameStats();
  const nextGame: ArcadeGameStats = {
    plays: current.plays + 1,
    wins: current.wins + (result.won ? 1 : 0),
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

  return {
    ...record,
    games: { ...record.games, [gameId]: nextGame },
    updatedAt: Date.now(),
  };
}
