import type {
  DifficultyStats,
  SessionHistoryRecord,
  UserProfile,
} from './types';

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: string;
  color: string;
}

export const ACHIEVEMENT_DEFS: readonly AchievementDef[] = [
  {
    id: 'first_launch',
    title: '初次升空',
    description: '成功算出你的第 1 道 24 点题目！',
    icon: '🚀',
    color: '#38bdf8',
  },
  {
    id: 'combo_5',
    title: '连击流星',
    description: '在一次任务中达成 5 连胜！',
    icon: '☄️',
    color: '#fbbf24',
  },
  {
    id: 'speed_demon',
    title: '光速破题',
    description: '在 8 秒内解出一道 24 点题目！',
    icon: '⚡',
    color: '#f472b6',
  },
  {
    id: 'perfect_session',
    title: '零失误船长',
    description: '零提示、全对完成一次至少 8 题的任务或比赛！',
    icon: '👑',
    color: '#fde047',
  },
  {
    id: 'fraction_wizard',
    title: '分数魔法师',
    description: '解出一道需要分数中间结果的专业级 24 点！',
    icon: '🔮',
    color: '#a78bfa',
  },
  {
    id: 'competition_s',
    title: '银河金牌',
    description: '在任意难度的比赛模式中获得 S 级评价！',
    icon: '🏆',
    color: '#fb923c',
  },
  {
    id: 'galaxy_explorer',
    title: '全星系探索者',
    description: '在全部 5 个难度星球都至少解出过 1 道题！',
    icon: '🌌',
    color: '#34d399',
  },
  {
    id: 'solver_50',
    title: '星际速算家',
    description: '累计解出 50 道 24 点题目！',
    icon: '🌟',
    color: '#60a5fa',
  },
];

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
