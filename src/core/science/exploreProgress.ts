/**
 * 科普三模块探索进度（引导路线 + 点亮图鉴 + 首访引导）。
 * 只存本机 localStorage，同步写入，刷新不丢；损坏存档静默回默认。
 * 不动 IndexedDB（v4），旧存档 normalize 补默认值。
 */
export const SCIENCE_EXPLORE_KEY = 'starsprout.science.explore.v1';

export type ScienceModuleId = 'earth' | 'world' | 'cosmos';

export interface ExploreTarget {
  id: string;
  name: string;
  hint: string;
  color: string;
  icon: string;
}

export interface RouteStation {
  targetId: string;
  title: string;
  story: string;
}

export interface GuidedRoute {
  id: string;
  title: string;
  intro: string;
  stations: readonly RouteStation[];
}

export interface ScienceExploreState {
  version: 1;
  explored: Record<ScienceModuleId, string[]>;
  routeIndex: Record<ScienceModuleId, number>;
  routeDone: Record<ScienceModuleId, boolean>;
  guideSeen: Record<ScienceModuleId, boolean>;
}

/**
 * 图鉴目标清单（轻量元数据，勿 import 三模块数据文件：
 * 那些走动态分包，静态引用会把数据拖进首屏包。
 * id 与数据文件一致性由单测守住。）
 */
export const EXPLORE_TARGETS: Record<ScienceModuleId, readonly ExploreTarget[]> = {
  earth: [
    { id: 'shenzhen', name: '深圳', hint: '北回归线旁', color: '#38bdf8', icon: 'map-pin' },
    { id: 'beijing', name: '北京', hint: '四季分明', color: '#38bdf8', icon: 'map-pin' },
    { id: 'shanghai', name: '上海', hint: '东海之滨', color: '#38bdf8', icon: 'map-pin' },
    { id: 'harbin', name: '哈尔滨', hint: '北国冰城', color: '#38bdf8', icon: 'map-pin' },
    { id: 'chengdu', name: '成都', hint: '天府之国', color: '#38bdf8', icon: 'map-pin' },
    { id: 'lhasa', name: '拉萨', hint: '日光之城', color: '#38bdf8', icon: 'map-pin' },
    { id: 'urumqi', name: '乌鲁木齐', hint: '最晚日落', color: '#38bdf8', icon: 'map-pin' },
    { id: 'sanya', name: '三亚', hint: '热带海滨', color: '#38bdf8', icon: 'map-pin' },
  ],
  world: [
    { id: 'everest', name: '珠穆朗玛峰', hint: '世界最高峰', color: '#38bdf8', icon: 'mountain' },
    { id: 'mariana', name: '马里亚纳海沟', hint: '地球最深点', color: '#6366f1', icon: 'wave' },
    { id: 'dead_sea', name: '死海', hint: '陆地最低点', color: '#06b6d4', icon: 'water-drop' },
    { id: 'pacific', name: '太平洋', hint: '最大最深大洋', color: '#0ea5e9', icon: 'wave' },
    { id: 'nile', name: '尼罗河', hint: '世界最长河流', color: '#10b981', icon: 'wave' },
    { id: 'amazon', name: '亚马逊河', hint: '水量最大河流', color: '#22c55e', icon: 'tree' },
    { id: 'yangtze', name: '长江', hint: '亚洲第一长河', color: '#34d399', icon: 'wave' },
    { id: 'qinghai_tibet', name: '青藏高原', hint: '世界最高高原', color: '#a78bfa', icon: 'mountain' },
    { id: 'sahara', name: '撒哈拉沙漠', hint: '最大热带沙漠', color: '#f59e0b', icon: 'desert' },
    { id: 'baikal', name: '贝加尔湖', hint: '世界最深淡水湖', color: '#3b82f6', icon: 'water-drop' },
    { id: 'greenland', name: '格陵兰岛', hint: '世界最大岛屿', color: '#60a5fa', icon: 'snowflake' },
    { id: 'angel_falls', name: '安赫尔瀑布（天使瀑布）', hint: '落差最大瀑布', color: '#ec4899', icon: 'wave' },
  ],
  cosmos: [
    { id: 'sun', name: '太阳', hint: '太阳系绝对王者', color: '#fbbf24', icon: 'sun' },
    { id: 'mercury', name: '水星', hint: '最小 · 离太阳最近', color: '#a8a29e', icon: 'planet' },
    { id: 'venus', name: '金星', hint: '最热 · 夜空最亮', color: '#f59e0b', icon: 'planet' },
    { id: 'earth', name: '地球', hint: '唯一已知孕育生命的蓝色星球', color: '#38bdf8', icon: 'globe' },
    { id: 'mars', name: '火星', hint: '拥有太阳系最高火山', color: '#ef4444', icon: 'planet' },
    { id: 'jupiter', name: '木星', hint: '最大 · 最重 · 自转最快', color: '#d97706', icon: 'planet' },
    { id: 'saturn', name: '土星', hint: '最华丽光环 · 密度最低', color: '#eab308', icon: 'planet' },
    { id: 'uranus', name: '天王星', hint: '几乎躺着绕太阳滚动', color: '#22d3ee', icon: 'planet' },
    { id: 'neptune', name: '海王星', hint: '离太阳最远 · 狂风最猛', color: '#3b82f6', icon: 'planet' },
  ],
};

export const GUIDED_ROUTES: Record<ScienceModuleId, GuidedRoute> = {
  earth: {
    id: 'earth-day-trip',
    title: '跟着太阳去旅行',
    intro: '从南到北、从东到西，看看同一天里不同城市的白天有什么不一样。',
    stations: [
      { targetId: 'sanya', title: '第一站 · 热带三亚', story: '三亚在北回归线以南，一年有两次太阳正头顶，白天热得像夏天常驻。' },
      { targetId: 'shenzhen', title: '第二站 · 北回归线旁的深圳', story: '深圳靠近北回归线，夏至正午影子短到快看不见，冬天也温暖。' },
      { targetId: 'shanghai', title: '第三站 · 东海之滨上海', story: '上海经度偏东，每天比西边的城市更早迎来第一缕阳光。' },
      { targetId: 'beijing', title: '第四站 · 四季分明的北京', story: '北京夏至白天约 15 小时、冬至约 9 小时，四季的差别在这里最明显。' },
      { targetId: 'harbin', title: '第五站 · 北国冰城哈尔滨', story: '纬度越高，夏天白天越长、冬天白天越短，哈尔滨就是好例子。' },
      { targetId: 'urumqi', title: '终点站 · 最晚日落乌鲁木齐', story: '乌鲁木齐经度最西，夏天晚上快 10 点太阳才落山，旅行结束啦！' },
    ],
  },
  world: {
    id: 'world-extremes-tour',
    title: '环球之最探险队',
    intro: '从世界屋脊到最深海沟，一站看一个地球的“最”字。',
    stations: [
      { targetId: 'everest', title: '第一站 · 世界最高峰', story: '珠穆朗玛峰海拔约 8849 米，云朵都在它的半山腰飘。' },
      { targetId: 'qinghai_tibet', title: '第二站 · 世界屋脊', story: '青藏高原平均海拔超过 4000 米，是地球上最高的高原。' },
      { targetId: 'yangtze', title: '第三站 · 中国第一长河', story: '长江全长约 6300 千米，流过许多城市，养育了无数人。' },
      { targetId: 'nile', title: '第四站 · 世界最长河', story: '尼罗河约 6650 千米，流经非洲东北部，孕育了古埃及文明。' },
      { targetId: 'sahara', title: '第五站 · 世界最大热沙漠', story: '撒哈拉沙漠面积和美国差不多大，白天热、夜里凉。' },
      { targetId: 'mariana', title: '终点站 · 世界最深海沟', story: '马里亚纳海沟深约 10984 米，把珠峰放进去也露不出头！' },
    ],
  },
  cosmos: {
    id: 'cosmos-grand-tour',
    title: '太阳系大巡游',
    intro: '从太阳出发，一颗一颗拜访行星朋友，看看谁最特别。',
    stations: [
      { targetId: 'sun', title: '第一站 · 太阳', story: '太阳自己发光发热，占了太阳系 99.86% 的重量，是绝对的王者。' },
      { targetId: 'venus', title: '第二站 · 最热的金星', story: '金星被厚厚的大气裹着，是八大行星里表面最热的一颗。' },
      { targetId: 'earth', title: '第三站 · 我们的地球', story: '地球是已知唯一有生命的星球，蓝色海洋占了表面大部分。' },
      { targetId: 'mars', title: '第四站 · 红色的火星', story: '火星表面有铁锈色的土壤，还有太阳系最高的火山。' },
      { targetId: 'jupiter', title: '第五站 · 最大的木星', story: '木星大到能装下 1000 多个地球，大红斑是一场刮了几百年的风暴。' },
      { targetId: 'saturn', title: '终点站 · 带光环的土星', story: '土星的光环由无数冰块和碎石组成，轻到理论上能浮在水面上！' },
    ],
  },
};

const MODULES: readonly ScienceModuleId[] = ['earth', 'world', 'cosmos'];

export function createDefaultExploreState(): ScienceExploreState {
  return {
    version: 1,
    explored: { earth: [], world: ['everest'], cosmos: [] },
    routeIndex: { earth: 0, world: 0, cosmos: 0 },
    routeDone: { earth: false, world: false, cosmos: false },
    guideSeen: { earth: false, world: false, cosmos: false },
  };
}

function validIds(module: ScienceModuleId, raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const known = new Set(EXPLORE_TARGETS[module].map((t) => t.id));
  return [...new Set(raw.filter((v): v is string => typeof v === 'string' && known.has(v)))];
}

/** 旧/损坏存档 normalize：未知字段丢弃、缺失字段补默认、id 只留已知目标。 */
export function normalizeExploreState(raw: unknown): ScienceExploreState {
  const base = createDefaultExploreState();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, unknown>;
  const explored = (r.explored ?? {}) as Record<string, unknown>;
  const routeIndex = (r.routeIndex ?? {}) as Record<string, unknown>;
  const routeDone = (r.routeDone ?? {}) as Record<string, unknown>;
  const guideSeen = (r.guideSeen ?? {}) as Record<string, unknown>;
  for (const m of MODULES) {
    const ids = validIds(m, explored[m]);
    // 世界图鉴历史默认已探索珠峰，旧存档无记录时保留该默认。
    base.explored[m] = m === 'world' && ids.length === 0 ? ['everest'] : ids;
    const idx = routeIndex[m];
    base.routeIndex[m] =
      typeof idx === 'number' && Number.isFinite(idx)
        ? Math.min(Math.max(0, Math.floor(idx)), GUIDED_ROUTES[m].stations.length - 1)
        : 0;
    base.routeDone[m] = routeDone[m] === true;
    base.guideSeen[m] = guideSeen[m] === true;
  }
  return base;
}

export function markExplored(
  state: ScienceExploreState,
  module: ScienceModuleId,
  targetId: string,
): ScienceExploreState {
  if (!EXPLORE_TARGETS[module].some((t) => t.id === targetId)) return state;
  if (state.explored[module].includes(targetId)) return state;
  return {
    ...state,
    explored: { ...state.explored, [module]: [...state.explored[module], targetId] },
  };
}

export function setRouteProgress(
  state: ScienceExploreState,
  module: ScienceModuleId,
  index: number,
  done: boolean,
): ScienceExploreState {
  const clamped = Math.min(
    Math.max(0, Math.floor(index)),
    GUIDED_ROUTES[module].stations.length - 1,
  );
  return {
    ...state,
    routeIndex: { ...state.routeIndex, [module]: clamped },
    routeDone: { ...state.routeDone, [module]: done },
  };
}

export function markGuideSeen(
  state: ScienceExploreState,
  module: ScienceModuleId,
): ScienceExploreState {
  if (state.guideSeen[module]) return state;
  return { ...state, guideSeen: { ...state.guideSeen, [module]: true } };
}

/** 骰子随机发现：优先未探索；全部点亮后从全部里随机。rng 可注入便于单测。 */
export function pickRandomTarget(
  state: ScienceExploreState,
  module: ScienceModuleId,
  rng: () => number = Math.random,
): ExploreTarget {
  const all = EXPLORE_TARGETS[module];
  const unexplored = all.filter((t) => !state.explored[module].includes(t.id));
  const pool = unexplored.length > 0 ? unexplored : all;
  const idx = Math.min(pool.length - 1, Math.max(0, Math.floor(rng() * pool.length)));
  return pool[idx]!;
}

export interface ExploreStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function defaultStorage(): ExploreStorage | null {
  return typeof localStorage === 'undefined' ? null : localStorage;
}

export function loadExploreState(storage: ExploreStorage | null = defaultStorage()): ScienceExploreState {
  if (!storage) return createDefaultExploreState();
  try {
    const raw = storage.getItem(SCIENCE_EXPLORE_KEY);
    return raw ? normalizeExploreState(JSON.parse(raw)) : createDefaultExploreState();
  } catch {
    return createDefaultExploreState();
  }
}

export function saveExploreState(
  state: ScienceExploreState,
  storage: ExploreStorage | null = defaultStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(SCIENCE_EXPLORE_KEY, JSON.stringify(state));
  } catch {
    // 存储不可用时静默，探索体验不受影响。
  }
}
