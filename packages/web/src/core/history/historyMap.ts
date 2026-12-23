/**
 * 历史地图疆域示意数据（自绘简化多边形）。
 * 底图轮廓为手工简化的教学示意，疆域依据通识史实粗粒度绘制，
 * 不作为精确边界；不导入任何受版权/受限许可的历史疆界数据集。
 * 坐标系：viewBox 0 0 100 72，x 向东、y 向南。
 */

export type RegionTone = 'main' | 'rival' | 'ally' | 'far';

export interface MapRegion {
  label: string;
  /** SVG polygon points 字符串 */
  points: string;
  tone: RegionTone;
}

export interface DynastyNode {
  id: string;
  name: string;
  years: string;
  capital: { name: string; x: number; y: number; lon: number; lat: number };
  /** 地图代表年份（疆域数据取样年） */
  mapYear: string;
  extent: string;
  story: string;
  events: [string, string, string];
  regions: MapRegion[];
  /** 与现有历史题库联动的关键词（PR B 答题闭环使用） */
  quizKeywords: string[];
}

/** 简化陆地底图轮廓（东亚一带教学示意，非测绘数据） */
export const CHINA_BASE_LAND =
  '8,30 14,18 26,10 40,6 55,5 68,8 78,6 86,12 90,20 86,26 90,32 86,40 88,48 82,56 74,60 66,66 56,64 48,68 40,62 32,64 24,58 16,56 10,46 6,38';

/** 现代中国大致轮廓参照线（帮助孩子建立方位感，同样为简化示意） */
export const MODERN_REFERENCE =
  '22,26 30,16 42,12 54,12 64,14 74,12 82,18 84,26 80,32 84,40 80,48 72,54 64,60 54,58 46,62 38,56 30,58 24,50 20,42 18,34';

export const DYNASTIES: DynastyNode[] = [
  {
    id: 'xia-shang-zhou',
    name: '夏商周',
    years: '约前2070—前771',
    capital: { name: '镐京（今西安附近）', x: 47, y: 34 , lon: 108.9, lat: 34.3 },
    mapYear: '约前900年西周',
    extent: '主要在黄河中下游一带，是中华文明早期王朝的活动中心。',
    story: '从大禹治水的传说，到商朝的甲骨文，再到周朝分封诸侯，文明的种子在这里发芽。',
    events: ['大禹治水，夏朝建立', '商朝人把文字刻在甲骨上', '周武王伐纣，分封诸侯'],
    regions: [
      { label: '夏商周', points: '40,28 52,26 58,32 56,42 46,44 38,38', tone: 'main' },
    ],
    quizKeywords: ['大禹', '甲骨', '周'],
  },
  {
    id: 'warring-states',
    name: '春秋战国',
    years: '前770—前221',
    capital: { name: '各国都城林立', x: 56, y: 34 , lon: 112.5, lat: 34.6 },
    mapYear: '约前300年七雄',
    extent: '诸侯国遍布黄河、长江流域，战国七雄并立。',
    story: '诸侯争霸、思想家百家争鸣，孔子、孟子、墨子都在这个时代讲学。',
    events: ['孔子周游列国，创办私学', '商鞅变法，秦国变强', '长平之战，赵国大败'],
    regions: [
      { label: '秦', points: '34,30 44,28 46,38 36,40', tone: 'rival' },
      { label: '赵', points: '46,24 56,24 56,32 46,32', tone: 'ally' },
      { label: '燕', points: '58,20 68,20 66,28 57,28', tone: 'far' },
      { label: '齐', points: '62,30 72,30 72,38 62,38', tone: 'main' },
      { label: '魏', points: '46,33 56,33 56,40 46,40', tone: 'rival' },
      { label: '韩', points: '46,41 54,41 54,46 46,46', tone: 'ally' },
      { label: '楚', points: '40,42 58,42 62,52 48,56 38,50', tone: 'far' },
    ],
    quizKeywords: ['孔子', '商鞅', '战国', '屈原'],
  },
  {
    id: 'qin',
    name: '秦',
    years: '前221—前207',
    capital: { name: '咸阳', x: 45, y: 35 , lon: 108.7, lat: 34.4 },
    mapYear: '约前215年',
    extent: '第一次统一六国，疆域东到大海，西到陇西，南到岭南，北到长城一带。',
    story: '秦始皇统一文字、货币和度量衡，还修建了长城与驰道。',
    events: ['秦始皇统一六国', '统一文字、货币、度量衡', '修建万里长城'],
    regions: [
      { label: '秦', points: '32,28 58,22 72,28 74,40 64,54 46,58 34,48 30,36', tone: 'main' },
    ],
    quizKeywords: ['秦始皇', '长城', '统一'],
  },
  {
    id: 'han',
    name: '汉',
    years: '前202—220',
    capital: { name: '长安 / 洛阳', x: 47, y: 35 , lon: 108.9, lat: 34.3 },
    mapYear: '约前100年',
    extent: '疆域向西扩展到西域，丝绸之路通向中亚。',
    story: '张骞出使西域开辟丝绸之路，造纸术改进，汉朝成为当时世界大国之一。',
    events: ['张骞出使西域', '蔡伦改进造纸术', '班超经营西域'],
    regions: [
      { label: '汉', points: '14,30 34,24 58,20 74,26 76,40 64,56 44,60 26,52 16,42', tone: 'main' },
    ],
    quizKeywords: ['张骞', '丝绸之路', '造纸'],
  },
  {
    id: 'three-kingdoms',
    name: '三国',
    years: '220—280',
    capital: { name: '洛阳 / 成都 / 建业', x: 52, y: 36 , lon: 112.5, lat: 34.6 },
    mapYear: '约250年',
    extent: '魏、蜀、吴三国鼎立，魏在北方，蜀在西南，吴在东南。',
    story: '赤壁之战后三国鼎立，诸葛亮、曹操、孙权、刘备的故事流传至今。',
    events: ['赤壁之战', '刘备建立蜀汉', '诸葛亮北伐'],
    regions: [
      { label: '魏', points: '34,24 62,22 74,30 70,40 44,40 34,34', tone: 'main' },
      { label: '蜀', points: '30,40 44,40 46,52 34,56 28,48', tone: 'rival' },
      { label: '吴', points: '46,42 70,42 72,52 58,60 46,54', tone: 'ally' },
    ],
    quizKeywords: ['诸葛亮', '赤壁', '三国'],
  },
  {
    id: 'sui-tang',
    name: '隋唐',
    years: '581—907',
    capital: { name: '长安（今西安）', x: 45, y: 34 , lon: 108.9, lat: 34.3 },
    mapYear: '约660年唐',
    extent: '重新统一南北，唐朝极盛时疆域辽阔，长安是国际大都市。',
    story: '大运河贯通南北，玄奘西行取经，李白杜甫写下千古诗篇。',
    events: ['隋朝开凿大运河', '唐太宗开创贞观之治', '玄奘西行取经'],
    regions: [
      { label: '隋唐', points: '16,28 38,18 62,16 78,24 78,40 64,58 42,62 24,52 14,40', tone: 'main' },
    ],
    quizKeywords: ['大运河', '玄奘', '李白', '唐'],
  },
  {
    id: 'song',
    name: '宋辽夏金',
    years: '960—1279',
    capital: { name: '开封 / 临安', x: 56, y: 40 , lon: 114.3, lat: 34.8 },
    mapYear: '约1140年南宋与金、西夏',
    extent: '宋与辽、西夏、金等政权对峙，南方经济文化繁荣。',
    story: '活字印刷、指南针、火药广泛应用，岳飞、文天祥的故事激励后人。',
    events: ['毕昇发明活字印刷', '岳飞抗金', '文天祥宁死不屈'],
    regions: [
      { label: '辽/金', points: '40,16 66,14 78,22 72,32 48,32 38,24', tone: 'rival' },
      { label: '西夏', points: '26,28 40,28 40,38 28,38', tone: 'ally' },
      { label: '宋', points: '38,34 68,34 72,46 58,60 40,58 34,44', tone: 'main' },
    ],
    quizKeywords: ['活字', '岳飞', '宋'],
  },
  {
    id: 'yuan',
    name: '元',
    years: '1271—1368',
    capital: { name: '大都（今北京）', x: 62, y: 26 , lon: 116.4, lat: 39.9 },
    mapYear: '约1300年',
    extent: '疆域空前辽阔，是中国历史上疆域最大的朝代之一。',
    story: '忽必烈建立元朝，马可·波罗来到中国，行省制度影响至今。',
    events: ['忽必烈建立元朝', '设行省管理地方', '马可·波罗来华'],
    regions: [
      { label: '元', points: '10,26 30,12 58,8 82,14 86,30 74,52 52,64 30,60 14,44', tone: 'main' },
    ],
    quizKeywords: ['元', '忽必烈', '行省'],
  },
  {
    id: 'ming',
    name: '明',
    years: '1368—1644',
    capital: { name: '南京 / 北京', x: 62, y: 28 , lon: 116.4, lat: 39.9 },
    mapYear: '约1500年',
    extent: '疆域北抵长城一带，南到南海诸岛，郑和船队远航西洋。',
    story: '郑和七下西洋，李时珍写《本草纲目》，紫禁城建成。',
    events: ['郑和下西洋', '李时珍著《本草纲目》', '戚继光抗倭'],
    regions: [
      { label: '明', points: '24,28 46,20 70,20 80,30 76,46 62,60 42,62 28,50 22,38', tone: 'main' },
    ],
    quizKeywords: ['郑和', '李时珍', '明'],
  },
  {
    id: 'qing',
    name: '清',
    years: '1644—1912',
    capital: { name: '北京', x: 62, y: 26 , lon: 116.4, lat: 39.9 },
    mapYear: '约1800年',
    extent: '疆域西到葱岭，北到外兴安岭，东到大海，南到南海诸岛，奠定现代中国版图基础。',
    story: '康熙、雍正、乾隆时期国力强盛，后期经历了鸦片战争等重大变局。',
    events: ['郑成功收复台湾', '康熙平定三藩', '鸦片战争爆发'],
    regions: [
      { label: '清', points: '12,28 32,14 58,10 82,16 86,32 76,52 54,64 32,60 16,46', tone: 'main' },
    ],
    quizKeywords: ['郑成功', '康熙', '清'],
  },
];

export const HISTORY_MAP_LIT_KEY = 'starsprout.history.map.v1';

export function loadLitDynasties(): string[] {
  try {
    const raw = localStorage.getItem(HISTORY_MAP_LIT_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid = new Set(DYNASTIES.map((d) => d.id));
    return parsed.filter((x): x is string => typeof x === 'string' && valid.has(x));
  } catch {
    return [];
  }
}

export function saveLitDynasties(ids: string[]): void {
  try {
    localStorage.setItem(HISTORY_MAP_LIT_KEY, JSON.stringify([...new Set(ids)]));
  } catch {
    /* 存储不可用时静默降级 */
  }
}

/** 多边形面积（鞋带公式，示意坐标单位），用于双朝代疆域大小对比 */
export function regionArea(points: string): number {
  const pts = points.trim().split(/\s+/).map((p) => p.split(',').map(Number));
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % pts.length]!;
    sum += (a[0] ?? 0) * (b[1] ?? 0) - (b[0] ?? 0) * (a[1] ?? 0);
  }
  return Math.abs(sum / 2);
}

export function dynastyArea(d: DynastyNode): number {
  return d.regions.reduce((acc, r) => acc + regionArea(r.points), 0);
}

/* 世界历史：古代文明区域（自绘简化示意，坐标 viewBox 0 0 100 60） */
export const WORLD_BASE_LAND: string[] = [
  // 北美
  '4,16 14,8 26,10 28,18 22,26 16,30 10,26 5,22',
  // 南美
  '20,34 28,34 30,44 25,56 20,50 18,40',
  // 欧洲
  '44,14 52,10 58,14 56,20 48,22 43,19',
  // 非洲
  '44,26 56,24 60,32 55,48 48,50 43,38',
  // 亚洲
  '56,12 76,8 90,14 92,24 82,30 74,26 68,34 62,28 56,22',
  // 大洋洲
  '80,42 90,42 92,50 84,52 79,48',
];

export interface CivilizationNode {
  id: string;
  name: string;
  years: string;
  center: { name: string; x: number; y: number; lon: number; lat: number };
  story: string;
  events: [string, string, string];
  regions: MapRegion[];
}

export const CIVILIZATIONS: CivilizationNode[] = [
  {
    id: 'egypt',
    name: '古埃及',
    years: '约前3100—前30',
    center: { name: '尼罗河畔', x: 53, y: 29 , lon: 31.2, lat: 29.9 },
    story: '尼罗河每年泛滥带来肥沃泥土，古埃及人在河畔建起金字塔，发明象形文字。',
    events: ['金字塔建成', '象形文字出现', '太阳历用于农业'],
    regions: [{ label: '古埃及', points: '50,25 57,25 57,34 51,35 49,30', tone: 'main' }],
  },
  {
    id: 'mesopotamia',
    name: '两河流域',
    years: '约前3500—前539',
    center: { name: '底格里斯河与幼发拉底河之间', x: 59, y: 24 , lon: 44.4, lat: 32.5 },
    story: '两河流域的苏美尔人发明楔形文字，汉谟拉比颁布了著名的法典。',
    events: ['楔形文字出现', '《汉谟拉比法典》颁布', '空中花园传说'],
    regions: [{ label: '两河流域', points: '56,20 63,20 63,27 57,28 55,24', tone: 'rival' }],
  },
  {
    id: 'india',
    name: '古印度',
    years: '约前2600—前600',
    center: { name: '印度河流域', x: 68, y: 30 , lon: 85.1, lat: 25.6 },
    story: '印度河流域出现早期城市，古印度人发明了包括 0 在内的数字符号。',
    events: ['摩亨佐达罗古城', '数字 0 的概念出现', '佛教兴起'],
    regions: [{ label: '古印度', points: '64,26 72,26 71,36 66,40 63,32', tone: 'ally' }],
  },
  {
    id: 'greece',
    name: '古希腊',
    years: '约前800—前146',
    center: { name: '雅典', x: 50, y: 20 , lon: 23.7, lat: 38.0 },
    story: '古希腊城邦林立，雅典发展民主政治，奥林匹克运动会从这里起源。',
    events: ['第一届古代奥运会', '雅典民主政治', '亚历山大东征'],
    regions: [{ label: '古希腊', points: '47,17 54,17 54,23 48,23', tone: 'far' }],
  },
  {
    id: 'rome',
    name: '罗马帝国',
    years: '前27—476',
    center: { name: '罗马', x: 48, y: 19 , lon: 12.5, lat: 41.9 },
    story: '罗马从小城邦成长为横跨欧亚非的帝国，修建道路、引水渠和斗兽场。',
    events: ['屋大维建立帝国', '罗马法影响深远', '帝国分裂为东西两部分'],
    regions: [
      { label: '罗马帝国', points: '42,15 58,14 62,20 56,27 46,27 41,21', tone: 'main' },
    ],
  },
];
