import type {
  AppContent,
  ContentModuleContent,
  ContentModuleKey,
  ContentRepository,
  CosmosContent,
  PuzzlesContent,
  ScienceContent,
  WorldContent,
} from '@/core/ports/contentRepository';
import { DIFFICULTY_LIST, DIFFICULTY_MAP } from '@/data/math24/difficulties';
import { FRACTION_PUZZLES } from '@/data/math24/fractionPuzzles';
import { ACHIEVEMENT_DEFS } from '@/data/math24/achievements';
import { AVATAR_OPTIONS } from '@/data/site/avatars';
import { ARCADE_GAMES } from '@/data/games/arcadeGames';
import {
  loadQuizBank,
  packagedToQuiz,
  quizToPackaged,
  type DataMode,
} from '../quizBankSource';
import type { EarthQuestion } from '@/data/science/types';
import type { WorldQuestion } from '@/data/world/quizTiers';
import type { CosmosQuestion } from '@/data/cosmos/quizTiers';

export interface MockContentRepositoryOptions {
  /** mock=打包题库（Pages 默认，永不联网）；api=自部署拉 /api，失败回退打包 */
  dataMode?: DataMode;
  apiBaseUrl?: string;
}

/**
 * 当前阶段的本地内容仓库：把静态题库包装成统一内容契约。
 *
 * 首屏减负：load() 只同步加载首屏必需的核心内容（24 点/站点/街机），
 * 科学/世界/宇宙题库与拼图题库改为 loadModule() 按模块动态 import()，
 * 进模块时再加载，不再打进主包。
 */
export class MockContentRepository implements ContentRepository {
  private readonly dataMode: DataMode;
  private readonly apiBaseUrl: string;

  constructor(options: MockContentRepositoryOptions = {}) {
    this.dataMode = options.dataMode ?? 'mock';
    this.apiBaseUrl = options.apiBaseUrl ?? '/api';
  }

  private readonly moduleCache = new Map<ContentModuleKey, Promise<ContentModuleContent[ContentModuleKey]>>();

  async load(): Promise<AppContent> {
    return {
      math24: {
        difficultyList: DIFFICULTY_LIST,
        difficultyMap: DIFFICULTY_MAP,
        fractionPuzzles: FRACTION_PUZZLES,
        achievements: ACHIEVEMENT_DEFS,
      },
      // 四个内容模块初始为空占位，进模块时由 loadModule() 补齐。
      puzzles: { bank: [], gradeMeta: [], figures: [] },
      science: { cities: [], questionBank: [], quizTiers: [], quizTierMap: {} as ScienceContent['quizTierMap'] },
      world: {
        extremes: [],
        verticalMilestones: [],
        comparisonGroups: [],
        questionBank: [],
        quizTiers: [],
        quizTierMap: {} as WorldContent['quizTierMap'],
      },
      cosmos: {
        solarBodies: [],
        deepSpaceTopics: [],
        questionBank: [],
        quizTiers: [],
        quizTierMap: {} as CosmosContent['quizTierMap'],
      },
      site: {
        avatars: AVATAR_OPTIONS,
      },
      arcade: {
        games: ARCADE_GAMES,
      },
    };
  }

  loadModule<K extends ContentModuleKey>(key: K): Promise<ContentModuleContent[K]> {
    const cached = this.moduleCache.get(key);
    if (cached) return cached as Promise<ContentModuleContent[K]>;
    const loading = this.fetchModule(key);
    this.moduleCache.set(key, loading);
    return loading as Promise<ContentModuleContent[K]>;
  }

  private async fetchModule(key: ContentModuleKey): Promise<ContentModuleContent[ContentModuleKey]> {
    switch (key) {
      case 'puzzles': {
        const [{ GRADE_META, PUZZLE_BANK }, { TRI_FIGURES }] = await Promise.all([
          import('@/data/puzzles/bank'),
          import('@/data/puzzles/figures'),
        ]);
        const content: PuzzlesContent = {
          bank: PUZZLE_BANK,
          gradeMeta: GRADE_META,
          figures: Object.values(TRI_FIGURES),
        };
        return content;
      }
      case 'science': {
        const [{ CHINA_CITIES }, { EARTH_QUESTION_BANK }, { EARTH_QUIZ_TIERS, EARTH_QUIZ_TIER_MAP }] =
          await Promise.all([
            import('@/data/science/cities'),
            import('@starsprout/content/earth'),
            import('@/data/science/quizTiers'),
          ]);
        const content: ScienceContent = {
          cities: CHINA_CITIES,
          questionBank: (
            await loadQuizBank('earth', EARTH_QUESTION_BANK.map((q) => packagedToQuiz('earth', q)), {
              mode: this.dataMode,
              apiBaseUrl: this.apiBaseUrl,
            })
          ).map((q) => quizToPackaged<EarthQuestion>(q)),
          quizTiers: EARTH_QUIZ_TIERS,
          quizTierMap: EARTH_QUIZ_TIER_MAP,
        };
        return content;
      }
      case 'world': {
        const [{ WORLD_EXTREMES, VERTICAL_MILESTONES, COMPARISON_GROUPS }, { WORLD_QUESTION_BANK }, { WORLD_QUIZ_TIERS, WORLD_QUIZ_TIER_MAP }] =
          await Promise.all([
            import('@/data/world/extremes'),
            import('@starsprout/content/world'),
            import('@/data/world/quizTiers'),
          ]);
        const content: WorldContent = {
          extremes: WORLD_EXTREMES,
          verticalMilestones: VERTICAL_MILESTONES,
          comparisonGroups: COMPARISON_GROUPS,
          questionBank: (
            await loadQuizBank('world', WORLD_QUESTION_BANK.map((q) => packagedToQuiz('world', q)), {
              mode: this.dataMode,
              apiBaseUrl: this.apiBaseUrl,
            })
          ).map((q) => quizToPackaged<WorldQuestion>(q)),
          quizTiers: WORLD_QUIZ_TIERS,
          quizTierMap: WORLD_QUIZ_TIER_MAP,
        };
        return content;
      }
      case 'cosmos': {
        const [{ COSMOS_QUESTION_BANK }, { COSMOS_QUIZ_TIERS, COSMOS_QUIZ_TIER_MAP }, { DEEP_SPACE_TOPICS, SOLAR_BODIES }] =
          await Promise.all([
            import('@starsprout/content/cosmos'),
            import('@/data/cosmos/quizTiers'),
            import('@/data/cosmos/solarBodies'),
          ]);
        const content: CosmosContent = {
          solarBodies: SOLAR_BODIES,
          deepSpaceTopics: DEEP_SPACE_TOPICS,
          questionBank: (
            await loadQuizBank('cosmos', COSMOS_QUESTION_BANK.map((q) => packagedToQuiz('cosmos', q)), {
              mode: this.dataMode,
              apiBaseUrl: this.apiBaseUrl,
            })
          ).map((q) => quizToPackaged<CosmosQuestion>(q)),
          quizTiers: COSMOS_QUIZ_TIERS,
          quizTierMap: COSMOS_QUIZ_TIER_MAP,
        };
        return content;
      }
    }
  }
}
