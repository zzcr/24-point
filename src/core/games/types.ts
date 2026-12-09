export const ARCADE_GAME_IDS = ['2048', 'sudoku', 'klotski', 'memory', 'slide', 'watersort'] as const;

export type ArcadeGameId = (typeof ARCADE_GAME_IDS)[number];

export function isArcadeGameId(value: string): value is ArcadeGameId {
  return (ARCADE_GAME_IDS as readonly string[]).includes(value);
}

export type ArcadeAccent = 'cyan' | 'emerald' | 'gold' | 'purple' | 'pink' | 'orange';

/** 益智游戏馆的内容元数据，由 contentCatalog 提供。 */
export interface ArcadeGameDef {
  id: ArcadeGameId;
  name: string;
  tagline: string;
  description: string;
  rules: readonly string[];
  accent: ArcadeAccent;
}

export interface ArcadeContent {
  games: readonly ArcadeGameDef[];
}
