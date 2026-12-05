export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: string;
  color: string;
}

/** 宇宙勋章定义列表 */
export const ACHIEVEMENT_DEFS: readonly AchievementDef[] = [
  {
    id: 'first_launch',
    title: '初次升空',
    description: '成功算出你的第 1 道 24 点题目！',
    icon: 'rocket',
    color: '#38bdf8',
  },
  {
    id: 'combo_5',
    title: '连击流星',
    description: '在一次任务中达成 5 连胜！',
    icon: 'sparkle',
    color: '#fbbf24',
  },
  {
    id: 'speed_demon',
    title: '光速破题',
    description: '在 8 秒内解出一道 24 点题目！',
    icon: 'bolt',
    color: '#f472b6',
  },
  {
    id: 'perfect_session',
    title: '零失误船长',
    description: '零提示、全对完成一次至少 8 题的任务或比赛！',
    icon: 'medal',
    color: '#fde047',
  },
  {
    id: 'fraction_wizard',
    title: '分数魔法师',
    description: '解出一道需要分数中间结果的专业级 24 点！',
    icon: 'infinity',
    color: '#a78bfa',
  },
  {
    id: 'competition_s',
    title: '银河金牌',
    description: '在任意难度的比赛模式中获得 S 级评价！',
    icon: 'trophy',
    color: '#fb923c',
  },
  {
    id: 'galaxy_explorer',
    title: '全星系探索者',
    description: '在全部 5 个难度星球都至少解出过 1 道题！',
    icon: 'globe',
    color: '#34d399',
  },
  {
    id: 'solver_50',
    title: '星际速算家',
    description: '累计解出 50 道 24 点题目！',
    icon: 'star',
    color: '#60a5fa',
  },
];
