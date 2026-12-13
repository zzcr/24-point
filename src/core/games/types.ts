export const ARCADE_GAME_IDS = ['2048', 'sudoku', 'klotski', 'memory', 'slide', 'watersort', 'block', 'rainbow', 'triple', 'nonogram', 'falling', 'match3'] as const;

export type ArcadeGameId = (typeof ARCADE_GAME_IDS)[number];

export function isArcadeGameId(value: string): value is ArcadeGameId {
  return (ARCADE_GAME_IDS as readonly string[]).includes(value);
}

export type ArcadeAccent = 'cyan' | 'emerald' | 'gold' | 'purple' | 'pink' | 'orange';

/** 全馆统一难度档（2048 无难度，用 easy 槽位记录）。 */
export const ARCADE_DIFFICULTIES = ['easy', 'medium', 'hard'] as const;
export type ArcadeDifficulty = (typeof ARCADE_DIFFICULTIES)[number];

export const ARCADE_DIFFICULTY_LABELS: Record<ArcadeDifficulty, string> = {
  easy: '简单',
  medium: '中等',
  hard: '困难',
};

/** 每款游戏在大厅/顶栏展示的最佳成绩指标。 */
export type ArcadeBestMetric = 'score' | 'time' | 'moves';

/** 大厅卡片预览图种类；新游戏在此登记，未登记时大厅显示通用占位。 */
export type ArcadePreviewKind = '2048' | 'sudoku' | 'klotski' | 'memory' | 'slide' | 'watersort' | 'block' | 'rainbow' | 'triple' | 'nonogram' | 'falling' | 'match3';

/** 益智游戏馆的内容元数据，由 contentCatalog 提供。 */
export interface ArcadeGameDef {
  id: ArcadeGameId;
  name: string;
  tagline: string;
  description: string;
  rules: readonly string[];
  accent: ArcadeAccent;
  /** 游戏页顶栏目标文案（棋盘未报 label 时的兜底）。 */
  goalText: string;
  /** 最佳成绩展示指标。 */
  bestMetric: ArcadeBestMetric;
  /** 是否有难度分级（无难度时成绩记入 easy 槽）。 */
  hasDifficulty: boolean;
  preview: ArcadePreviewKind;
}

export interface ArcadeContent {
  games: readonly ArcadeGameDef[];
}
