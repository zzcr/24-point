/**
 * 入口路由识别（任意页面首次直达优化 A）：
 * index.html 内联脚本在主包执行前按 location.hash 匹配本表，
 * 并行 modulepreload 入口 chunk 并显示目标模块骨架标签，
 * 消除「主包执行完守卫才下入口 chunk」的串行瀑布与假首页骨架。
 * 本表是单一源头：构建插件序列化注入 index.html，App 骨架标签共用。
 */
export interface EntryRouteDef {
  /** 路由名，与 router/index.ts 的 name 对齐 */
  name: string;
  /** 匹配 hash 路径（不含 # 与 query）的正则源串 */
  pattern: string;
  /** 入口视图组件文件名（不含扩展名），构建期据此定位 chunk */
  view: string;
  /** 骨架标签；{subject} 占位按学科名替换 */
  label: string;
}

export const SUBJECT_LABELS: Record<string, string> = {
  math: '数学',
  chinese: '语文',
  english: '英语',
  geography: '地理',
  history: '历史',
  chemistry: '化学',
  biology: '生物',
};

/** 顺序即优先级：具体路由在前，通配学科在后，兜底首页。 */
export const ENTRY_ROUTES: readonly EntryRouteDef[] = [
  { name: 'history-map', pattern: '^/subjects/history/map$', view: 'HistoryMapView', label: '历史地图' },
  { name: 'life-theatre', pattern: '^/subjects/([^/]+)/life$', view: 'LifeTheatreView', label: '生活小剧场' },
  { name: 'subject', pattern: '^/subjects/([^/]+)$', view: 'SubjectHubView', label: '{subject}学科' },
  { name: 'game', pattern: '^/math24/play$', view: 'Math24PlayView', label: '速算 24 点' },
  { name: 'summary', pattern: '^/math24/summary$', view: 'Math24SummaryView', label: '速算 24 点' },
  { name: 'math24', pattern: '^/math24$', view: 'Math24LobbyView', label: '速算 24 点' },
  { name: 'science-quiz', pattern: '^/science/quiz$', view: 'QuizFocusView', label: '地球课堂' },
  { name: 'world-quiz', pattern: '^/world/quiz$', view: 'QuizFocusView', label: '世界之最' },
  { name: 'cosmos-quiz', pattern: '^/cosmos/quiz$', view: 'QuizFocusView', label: '宇宙科普' },
  { name: 'science', pattern: '^/science$', view: 'ScienceView', label: '地球课堂' },
  { name: 'world', pattern: '^/world$', view: 'WorldView', label: '世界之最' },
  { name: 'cosmos', pattern: '^/cosmos$', view: 'CosmosView', label: '宇宙科普' },
  { name: 'puzzle-play', pattern: '^/puzzles/[^/]+$', view: 'PuzzleFocusView', label: '思维动画馆' },
  { name: 'puzzles', pattern: '^/puzzles$', view: 'PuzzleLabView', label: '思维动画馆' },
  { name: 'arcade-play', pattern: '^/games/[^/]+$', view: 'GamePlayView', label: '益智游戏馆' },
  { name: 'games', pattern: '^/games$', view: 'GameLobbyView', label: '益智游戏馆' },
  { name: 'login', pattern: '^/login$', view: 'LoginGateView', label: '星芽探知馆' },
  { name: 'privacy', pattern: '^/privacy$', view: 'PrivacyView', label: '隐私说明' },
  { name: 'me', pattern: '^/me$', view: 'MeView', label: '个人中心' },
  { name: 'archive', pattern: '^/archive$', view: 'MeView', label: '个人中心' },
  { name: 'home', pattern: '^/?$', view: 'PortalHomeView', label: '星芽探知馆' },
];

export interface EntryRouteMatch {
  name: string;
  view: string;
  label: string;
}

/** 按 hash 路径（可带 # 与 query）识别入口路由；未知路径兜底首页。 */
export function matchEntryRoute(hashOrPath: string): EntryRouteMatch {
  const path = hashOrPath.replace(/^#/, '').split('?')[0] || '/';
  for (const def of ENTRY_ROUTES) {
    const matched = new RegExp(def.pattern).exec(path);
    if (!matched) continue;
    const subject = matched[1] ? (SUBJECT_LABELS[matched[1]] ?? '学科') : '';
    return { name: def.name, view: def.view, label: def.label.replace('{subject}', subject) };
  }
  return { name: 'home', view: 'PortalHomeView', label: '星芽探知馆' };
}

export function entryLabelForPath(path: string): string {
  return matchEntryRoute(path).label;
}
