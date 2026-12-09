import type { AppContent, ContentRepository } from '@/core/ports/contentRepository';
import { DIFFICULTY_LIST, DIFFICULTY_MAP } from '@/data/math24/difficulties';
import { FRACTION_PUZZLES } from '@/data/math24/fractionPuzzles';
import { ACHIEVEMENT_DEFS } from '@/data/math24/achievements';
import { GRADE_META, PUZZLE_BANK } from '@/data/puzzles/bank';
import { TRI_FIGURES } from '@/data/puzzles/figures';
import { CHINA_CITIES } from '@/data/science/cities';
import { EARTH_QUESTION_BANK } from '@/data/science/questions';
import { EARTH_QUIZ_TIERS, EARTH_QUIZ_TIER_MAP } from '@/data/science/quizTiers';
import { WORLD_EXTREMES, VERTICAL_MILESTONES, COMPARISON_GROUPS } from '@/data/world/extremes';
import { WORLD_QUESTION_BANK } from '@/data/world/questions';
import { WORLD_QUIZ_TIERS, WORLD_QUIZ_TIER_MAP } from '@/data/world/quizTiers';
import { COSMOS_QUESTION_BANK } from '@/data/cosmos/questions';
import { COSMOS_QUIZ_TIERS, COSMOS_QUIZ_TIER_MAP } from '@/data/cosmos/quizTiers';
import { DEEP_SPACE_TOPICS, SOLAR_BODIES } from '@/data/cosmos/solarBodies';
import { AVATAR_OPTIONS } from '@/data/site/avatars';
import { ARCADE_GAMES } from '@/data/games/arcadeGames';

function createMockContent(): AppContent {
  return {
    math24: {
      difficultyList: DIFFICULTY_LIST,
      difficultyMap: DIFFICULTY_MAP,
      fractionPuzzles: FRACTION_PUZZLES,
      achievements: ACHIEVEMENT_DEFS,
    },
    puzzles: {
      bank: PUZZLE_BANK,
      gradeMeta: GRADE_META,
      figures: Object.values(TRI_FIGURES),
    },
    science: {
      cities: CHINA_CITIES,
      questionBank: EARTH_QUESTION_BANK,
      quizTiers: EARTH_QUIZ_TIERS,
      quizTierMap: EARTH_QUIZ_TIER_MAP,
    },
    world: {
      extremes: WORLD_EXTREMES,
      verticalMilestones: VERTICAL_MILESTONES,
      comparisonGroups: COMPARISON_GROUPS,
      questionBank: WORLD_QUESTION_BANK,
      quizTiers: WORLD_QUIZ_TIERS,
      quizTierMap: WORLD_QUIZ_TIER_MAP,
    },
    cosmos: {
      solarBodies: SOLAR_BODIES,
      deepSpaceTopics: DEEP_SPACE_TOPICS,
      questionBank: COSMOS_QUESTION_BANK,
      quizTiers: COSMOS_QUIZ_TIERS,
      quizTierMap: COSMOS_QUIZ_TIER_MAP,
    },
    site: {
      avatars: AVATAR_OPTIONS,
    },
    arcade: {
      games: ARCADE_GAMES,
    },
  };
}

/** 当前阶段的本地内容仓库：把静态题库包装成统一内容契约。 */
export class MockContentRepository implements ContentRepository {
  async load(): Promise<AppContent> {
    return createMockContent();
  }
}
