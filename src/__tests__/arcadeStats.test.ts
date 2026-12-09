import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import {
  createDefaultArcadeStats,
  normalizeArcadeStats,
  recordArcadeResult,
  type ArcadeStatsRecord,
} from '@/core/games/arcadeStats';
import { IndexedDbGameRepository } from '@/infrastructure/data/indexeddb/IndexedDbGameRepository';
import { Star24Database } from '@/infrastructure/storage/db';

describe('arcade stats reducer', () => {
  it('creates zeroed stats for every arcade game', () => {
    const stats = createDefaultArcadeStats();

    expect(Object.keys(stats.games).sort()).toEqual(['2048', 'klotski', 'memory', 'slide', 'sudoku', 'watersort']);
    for (const game of Object.values(stats.games)) {
      expect(game).toEqual({
        plays: 0,
        wins: 0,
        bestScore: 0,
        bestTimeSeconds: null,
        bestMoves: null,
      });
    }
  });

  it('fills missing memory and slide keys when loading legacy arcade saves', () => {
    const legacy = {
      id: 'default' as const,
      updatedAt: 1,
      games: {
        '2048': { plays: 2, wins: 1, bestScore: 512, bestTimeSeconds: 90, bestMoves: 40 },
        sudoku: { plays: 0, wins: 0, bestScore: 0, bestTimeSeconds: null, bestMoves: null },
        klotski: { plays: 1, wins: 0, bestScore: 0, bestTimeSeconds: null, bestMoves: 12 },
      },
    };

    const normalized = normalizeArcadeStats(legacy as ArcadeStatsRecord);
    expect(normalized.games['2048'].bestScore).toBe(512);
    expect(normalized.games.memory).toEqual({
      plays: 0,
      wins: 0,
      bestScore: 0,
      bestTimeSeconds: null,
      bestMoves: null,
    });
    expect(normalized.games.slide.plays).toBe(0);
    expect(normalized.games.watersort.plays).toBe(0);
  });

  it('records wins and keeps only the best score, time and move count', () => {
    let stats: ArcadeStatsRecord = createDefaultArcadeStats();

    stats = recordArcadeResult(stats, '2048', { won: true, score: 2048, moves: 120, timeSeconds: 300 });
    expect(stats.games['2048']).toEqual({
      plays: 1,
      wins: 1,
      bestScore: 2048,
      bestTimeSeconds: 300,
      bestMoves: 120,
    });

    stats = recordArcadeResult(stats, '2048', { won: false, score: 512, moves: 60, timeSeconds: 100 });
    expect(stats.games['2048'].plays).toBe(2);
    expect(stats.games['2048'].wins).toBe(1);
    expect(stats.games['2048'].bestScore).toBe(2048);
    expect(stats.games['2048'].bestTimeSeconds).toBe(300);
    expect(stats.games['2048'].bestMoves).toBe(120);

    stats = recordArcadeResult(stats, '2048', { won: true, score: 4096, moves: 200, timeSeconds: 400 });
    expect(stats.games['2048'].wins).toBe(2);
    expect(stats.games['2048'].bestScore).toBe(4096);
    expect(stats.games['2048'].bestTimeSeconds).toBe(300);
    expect(stats.games['2048'].bestMoves).toBe(120);
  });
});

describe('arcade stats persistence', () => {
  it('saves, reloads and resets arcade stats through the IndexedDB repository', async () => {
    const dbName = `star24_arcade_test_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const db = new Star24Database(dbName);
    const repo = new IndexedDbGameRepository(db);

    const fresh = await repo.loadArcadeStats();
    expect(fresh).toEqual(createDefaultArcadeStats());

    const updated = recordArcadeResult(fresh, 'sudoku', { won: true, timeSeconds: 245, moves: 50 });
    await repo.saveArcadeStats(updated);

    const reloaded = await repo.loadArcadeStats();
    expect(reloaded.games.sudoku.plays).toBe(1);
    expect(reloaded.games.sudoku.wins).toBe(1);
    expect(reloaded.games.sudoku.bestTimeSeconds).toBe(245);
    expect(reloaded.games.sudoku.bestMoves).toBe(50);

    await repo.resetAllData();
    const afterReset = await repo.loadArcadeStats();
    expect(afterReset).toEqual(createDefaultArcadeStats());

    await db.close();
  });
});
