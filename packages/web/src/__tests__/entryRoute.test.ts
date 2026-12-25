import { describe, expect, it } from 'vitest';
import { ENTRY_ROUTES, matchEntryRoute } from '@/router/entryRoute';

describe('entryRoute 入口路由识别', () => {
  it('全部主要路由冷直达识别到对应视图与标签', () => {
    const cases: Array<[string, string, string]> = [
      ['#/', 'PortalHomeView', '星芽探知馆'],
      ['#/subjects/chemistry', 'SubjectHubView', '化学学科'],
      ['#/subjects/history/map', 'HistoryMapView', '历史地图'],
      ['#/subjects/chinese/life', 'LifeTheatreView', '生活小剧场'],
      ['#/math24', 'Math24LobbyView', '速算 24 点'],
      ['#/math24/play', 'Math24PlayView', '速算 24 点'],
      ['#/science/quiz', 'QuizFocusView', '地球课堂'],
      ['#/world', 'WorldView', '世界之最'],
      ['#/cosmos/quiz', 'QuizFocusView', '宇宙科普'],
      ['#/puzzles', 'PuzzleLabView', '思维动画馆'],
      ['#/puzzles/abc', 'PuzzleFocusView', '思维动画馆'],
      ['#/games', 'GameLobbyView', '益智游戏馆'],
      ['#/games/g2048', 'GamePlayView', '益智游戏馆'],
      ['#/login?redirect=/me', 'LoginGateView', '星芽探知馆'],
      ['#/privacy', 'PrivacyView', '隐私说明'],
      ['#/me', 'MeView', '个人中心'],
      ['#/archive?tab=report', 'MeView', '个人中心'],
    ];
    for (const [hash, view, label] of cases) {
      const matched = matchEntryRoute(hash);
      expect(matched.view, hash).toBe(view);
      expect(matched.label, hash).toBe(label);
    }
  });

  it('未知路径兜底首页，路由表视图不重复定义模式', () => {
    expect(matchEntryRoute('#/no-such-page').view).toBe('PortalHomeView');
    expect(new Set(ENTRY_ROUTES.map((r) => r.pattern)).size).toBe(ENTRY_ROUTES.length);
  });
});
