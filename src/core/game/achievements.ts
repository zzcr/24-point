import { ACHIEVEMENT_DEFS, type AchievementDef } from '../../data/math24/achievements';
import type {
  DifficultyStats,
  SessionHistoryRecord,
  UserProfile,
} from './types';

export { ACHIEVEMENT_DEFS, type AchievementDef };

export function evaluateNewAchievements(params: {
  alreadyUnlocked: ReadonlySet<string>;
  profile: UserProfile;
  difficultyStats: readonly DifficultyStats[];
  lastSession?: SessionHistoryRecord;
  lastQuestionSolvedMs?: number;
  lastQuestionRequiresFraction?: boolean;
}): string[] {
  const newlyUnlocked: string[] = [];
  const check = (id: string, condition: boolean) => {
    if (condition && !params.alreadyUnlocked.has(id)) {
      newlyUnlocked.push(id);
    }
  };

  check('first_launch', params.profile.totalSolved >= 1);
  check('combo_5', params.profile.bestCombo >= 5);
  check(
    'speed_demon',
    (params.lastQuestionSolvedMs !== undefined && params.lastQuestionSolvedMs <= 8000) ||
      (params.profile.fastestSolveMs !== null && params.profile.fastestSolveMs <= 8000),
  );
  check(
    'fraction_wizard',
    params.profile.fractionSolvedCount >= 1 || Boolean(params.lastQuestionRequiresFraction),
  );
  check('solver_50', params.profile.totalSolved >= 50);

  if (params.lastSession) {
    const s = params.lastSession;
    check(
      'perfect_session',
      s.totalQuestions >= 8 && s.solvedCount === s.totalQuestions && s.hintsUsedTotal === 0,
    );
    check('competition_s', s.mode === 'competition' && s.rank === 'S');
  }

  const allTiersTouched =
    params.difficultyStats.length >= 5 &&
    params.difficultyStats.every((d) => d.uniqueSolved >= 1);
  check('galaxy_explorer', allTiersTouched);

  return newlyUnlocked;
}
