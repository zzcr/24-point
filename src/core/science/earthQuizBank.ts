import type { RankGrade } from '../game/types';
import type { EarthLabMode } from '../../ui/canvas/earthLabCanvas';

export type EarthQuizTier = 'starter' | 'medium' | 'master';
export type EarthQuizMode = 'training' | 'competition';

export interface EarthDemoPreset {
  mode: EarthLabMode;
  cityId?: string;
  hour?: number;
  orbitDeg?: number;
  tiltDeg?: number;
}

export interface EarthQuestion {
  id: string;
  tier: EarthQuizTier;
  kind: 'daynight' | 'seasons' | 'experiment' | 'city';
  prompt: string;
  options: readonly [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  hint: string;
  explanation: string;
  demoPreset: EarthDemoPreset;
}

export interface EarthQuizTierConfig {
  id: EarthQuizTier;
  label: string;
  badge: string;
  subtitle: string;
  color: string;
  trainingCount: number;
  competitionCount: number;
  competitionTimeSec: number;
  basePoints: number;
}

export const EARTH_QUIZ_TIERS: readonly EarthQuizTierConfig[] = [
  {
    id: 'starter',
    label: '天文启蒙',
    badge: '🌱 上手',
    subtitle: '昼夜交替、地球自转 24 小时、春夏秋冬基本规律',
    color: '#34d399',
    trainingCount: 6,
    competitionCount: 8,
    competitionTimeSec: 90,
    basePoints: 100,
  },
  {
    id: 'medium',
    label: '星际探索',
    badge: '🚀 中等',
    subtitle: '地轴 23.5° 倾斜、二分二至昼夜长短、0° 对比实验',
    color: '#38bdf8',
    trainingCount: 8,
    competitionCount: 10,
    competitionTimeSec: 100,
    basePoints: 140,
  },
  {
    id: 'master',
    label: '天文大师',
    badge: '👑 专业',
    subtitle: '深圳/哈尔滨/乌鲁木齐经纬度时差、太阳高度角与极昼极夜',
    color: '#a78bfa',
    trainingCount: 8,
    competitionCount: 12,
    competitionTimeSec: 120,
    basePoints: 200,
  },
];

export const EARTH_QUIZ_TIER_MAP: Record<EarthQuizTier, EarthQuizTierConfig> = {
  starter: EARTH_QUIZ_TIERS[0]!,
  medium: EARTH_QUIZ_TIERS[1]!,
  master: EARTH_QUIZ_TIERS[2]!,
};

/**
 * 24 curated Elementary Astronomy questions covering Day/Night, Four Seasons,
 * 0° Tilt Experiment, and Chinese city longitude/latitude observations.
 */
export const EARTH_QUESTION_BANK: readonly EarthQuestion[] = [
  // ================= STARTER (天文启蒙 · 8题) =================
  {
    id: 'eq_s1',
    tier: 'starter',
    kind: 'daynight',
    prompt: '地球上每天都会交替出现白天和黑夜，根本原因是？',
    options: [
      '太阳每天晚上会熄灭休息',
      '地球自己绕着地轴不停地自转',
      '月亮每天晚上把太阳遮住了',
      '乌云把太阳藏起来了',
    ],
    correctIndex: 1,
    hint: '地球本身不发光，像大陀螺一样转动，朝向太阳的一面亮、背向太阳的一面暗！',
    explanation: '地球绕地轴自转，向阳面是白天、背阳面是黑夜，所以每天都会昼夜交替。',
    demoPreset: { mode: 'daynight', cityId: 'shenzhen', hour: 8.5 },
  },
  {
    id: 'eq_s2',
    tier: 'starter',
    kind: 'daynight',
    prompt: '地球绕着自己的地轴自转一圈，大约需要多长时间？',
    options: ['12 小时', '24 小时（一天）', '30 天（一个月）', '365 天（一年）'],
    correctIndex: 1,
    hint: '刚好和我们玩的「速算 24 点」里的 24 是一样的数字哦！',
    explanation: '地球自转一圈约 24 小时，这就是一天有 24 小时的天文由来！',
    demoPreset: { mode: 'daynight', cityId: 'shenzhen', hour: 12 },
  },
  {
    id: 'eq_s3',
    tier: 'starter',
    kind: 'daynight',
    prompt: '地球自转的方向是怎样的？所以我们每天看到太阳从东方升起！',
    options: ['自东向西', '自西向东', '自南向北', '忽左忽右随机转'],
    correctIndex: 1,
    hint: '坐在向东行驶的列车里，窗外的树会看起来往西退；地球向东转，太阳就看起来从东边升起！',
    explanation: '地球自西向东自转，因此站在地球上看，太阳总是东升西落。',
    demoPreset: { mode: 'daynight', cityId: 'shenzhen', hour: 6 },
  },
  {
    id: 'eq_s4',
    tier: 'starter',
    kind: 'daynight',
    prompt: '一天当中，通常在什么时候太阳挂得最高、我们的影子最短？',
    options: ['清晨 6:00', '正午 12:00 左右', '傍晚 18:00', '午夜 0:00'],
    correctIndex: 1,
    hint: '当我们的城市正对着太阳时，阳光从头顶高处照下来，影子缩得最短！',
    explanation: '当地正午 12:00 左右太阳高度角达到一天最大，物体影子最短。',
    demoPreset: { mode: 'daynight', cityId: 'shenzhen', hour: 12 },
  },
  {
    id: 'eq_s5',
    tier: 'starter',
    kind: 'seasons',
    prompt: '地球绕着太阳公转一圈，大约需要多长时间？',
    options: ['24 小时', '7 天', '30 天', '约 365 天（一年）'],
    correctIndex: 3,
    hint: '地球公转一圈刚好走完春、夏、秋、冬四个季节！',
    explanation: '地球绕太阳公转一周约需 365.25 天，也就是我们的一年！',
    demoPreset: { mode: 'seasons', cityId: 'shenzhen', orbitDeg: 0, tiltDeg: 23.5 },
  },
  {
    id: 'eq_s6',
    tier: 'starter',
    kind: 'seasons',
    prompt: '当中国（北半球）处于炎热的 7 月夏天时，南半球的澳大利亚是什么季节？',
    options: ['也是夏天', '春天', '秋天', '寒冷的冬天'],
    correctIndex: 3,
    hint: '地球南北两半球的季节永远是完全相反的哦！',
    explanation: '7 月太阳直射北半球，北半球是夏季，而背离太阳的南半球正好是冬季！',
    demoPreset: { mode: 'seasons', cityId: 'shenzhen', orbitDeg: 90, tiltDeg: 23.5 },
  },
  {
    id: 'eq_s7',
    tier: 'starter',
    kind: 'daynight',
    prompt: '地球上划分「白天（向阳面）」和「黑夜（背阳面）」的那条神奇分界线叫什么？',
    options: ['赤道线', '晨昏线', '回归线', '国界线'],
    correctIndex: 1,
    hint: '穿过它就会迎来「清晨」或「黄昏」，名字就藏在这两个词里！',
    explanation: '晨昏线是地球昼半球与夜半球的分界线，转入亮面是晨线（日出），转入暗面是昏线（日落）。',
    demoPreset: { mode: 'daynight', cityId: 'shenzhen', hour: 6 },
  },
  {
    id: 'eq_s8',
    tier: 'starter',
    kind: 'seasons',
    prompt: '一年当中，北半球白天最长、太阳照射最充足的节气是？',
    options: ['春分', '夏至', '秋分', '冬至'],
    correctIndex: 1,
    hint: '在每年 6 月 21 日左右，名字里带有“夏”字！',
    explanation: '夏至日（6 月 21 日前后）太阳直射北回归线，北半球迎来一年中白昼最长的一天！',
    demoPreset: { mode: 'seasons', cityId: 'beijing', orbitDeg: 90, tiltDeg: 23.5 },
  },

  // ================= MEDIUM (星际探索 · 8题) =================
  {
    id: 'eq_m1',
    tier: 'medium',
    kind: 'seasons',
    prompt: '地球有春夏秋冬四季变化，最关键的科学原因是什么？',
    options: [
      '夏天地球离太阳近、冬天离太阳远',
      '地球地轴倾斜约 23.5° 并绕太阳公转，导致阳光直射点南北移动',
      '太阳在夏天燃烧得更旺',
      '冬天月亮把热量吸走了',
    ],
    correctIndex: 1,
    hint: '其实北半球冬天地球反而离太阳更近！真正决定冷暖的是地轴倾斜带来的太阳直射/斜射角度！',
    explanation: '地轴倾斜约 23.5° 且方向不变地绕日公转，让南北半球轮流接受阳光直射与斜射，从而产生四季！',
    demoPreset: { mode: 'seasons', cityId: 'shenzhen', orbitDeg: 90, tiltDeg: 23.5 },
  },
  {
    id: 'eq_m2',
    tier: 'medium',
    kind: 'experiment',
    prompt: '【地轴实验】如果把地球的地轴摆正成 0°（完全垂直于公转轨道），会发生什么？',
    options: [
      '一年会变成八个季节',
      '地球会立刻停止自转',
      '太阳全年直射赤道，地球不再有春夏秋冬交替',
      '每天会变成 48 小时',
    ],
    correctIndex: 2,
    hint: '你可以去 3D 实验室点一下「摆正成 0°」按钮亲眼看看！',
    explanation: '地轴为 0° 时，太阳光终年直射赤道，各地每天白昼都是 12 小时，再也没有四季更替！',
    demoPreset: { mode: 'seasons', cityId: 'shenzhen', orbitDeg: 90, tiltDeg: 0 },
  },
  {
    id: 'eq_m3',
    tier: 'medium',
    kind: 'seasons',
    prompt: '地球绕太阳公转一整年的过程中，北极的地轴尖端始终指向天空中的哪颗星星附近？',
    options: ['太阳', '月亮', '北极星', '火星'],
    correctIndex: 2,
    hint: '古代航海家在黑夜里也是靠这颗几乎不动的星星辨认正北方向！',
    explanation: '地球公转时地轴保持平行倾斜，北端始终稳定指向北极星附近。',
    demoPreset: { mode: 'seasons', cityId: 'beijing', orbitDeg: 180, tiltDeg: 23.5 },
  },
  {
    id: 'eq_m4',
    tier: 'medium',
    kind: 'seasons',
    prompt: '哪两个节气太阳正好直射赤道，全球各地白天和黑夜几乎一样长（各约 12 小时）？',
    options: ['夏至和冬至', '春分和秋分', '立春和立冬', '大暑和大寒'],
    correctIndex: 1,
    hint: '这两个节气名字里都带有一个“分”字，意思是昼夜平分！',
    explanation: '春分（3 月 21 日左右）与秋分（9 月 23 日左右）太阳直射赤道，全球昼夜平分。',
    demoPreset: { mode: 'seasons', cityId: 'shenzhen', orbitDeg: 0, tiltDeg: 23.5 },
  },
  {
    id: 'eq_m5',
    tier: 'medium',
    kind: 'city',
    prompt: '同样在北京时间早上 6:30，上海、深圳、乌鲁木齐三座城市中，哪座城市最早天亮？',
    options: ['上海（东经 121.5°）', '深圳（东经 114.1°）', '乌鲁木齐（东经 87.6°）', '三座城市同时天亮'],
    correctIndex: 0,
    hint: '地球自西向东转，越靠东边的城市越先转入太阳光照区！',
    explanation: '上海经度最靠东（121.5°E），最早转过晨线迎来日出；乌鲁木齐最靠西，最晚天亮。',
    demoPreset: { mode: 'daynight', cityId: 'shanghai', hour: 6.5 },
  },
  {
    id: 'eq_m6',
    tier: 'medium',
    kind: 'seasons',
    prompt: '为什么同样是太阳光，「直射」比「斜射」让地面暖和得多？',
    options: [
      '直射的阳光跑得更快',
      '直射时同样一束阳光集中在更小的面积上，单位面积获得热量更多',
      '斜射的阳光没有温度',
      '直射时天空没有空气',
    ],
    correctIndex: 1,
    hint: '拿手电筒垂直照桌面和斜着照桌面比一比：垂直照光斑小而亮，斜照光斑大而暗！',
    explanation: '阳光直射时能量集中、穿过大气层路径短，因此地面升温快；斜射时能量分散在更大面积上，温度更低。',
    demoPreset: { mode: 'seasons', cityId: 'shenzhen', orbitDeg: 90, tiltDeg: 23.5 },
  },
  {
    id: 'eq_m7',
    tier: 'medium',
    kind: 'seasons',
    prompt: '北半球冬至（12 月 22 日左右）这一天，以下哪种现象是正确的？',
    options: [
      '北半球白昼最短、黑夜最长',
      '北半球白昼最长',
      '太阳直射北回归线',
      '南半球进入最寒冷的冬天',
    ],
    correctIndex: 0,
    hint: '冬至时北半球背离太阳，天亮得最晚、天黑得最早！',
    explanation: '冬至日太阳直射南回归线，北半球迎来一年中白昼最短、黑夜最长的一天。',
    demoPreset: { mode: 'seasons', cityId: 'beijing', orbitDeg: 270, tiltDeg: 23.5 },
  },
  {
    id: 'eq_m8',
    tier: 'medium',
    kind: 'city',
    prompt: '中国深圳位于北纬 22.5°，非常靠近北回归线（23.5°N）。夏至正午时，深圳的太阳几乎在？',
    options: ['地平线上很低的位置', '正头顶上方，几乎没有影子', '完全看不到太阳', '只在南极出现'],
    correctIndex: 1,
    hint: '夏至太阳直射北纬 23.5°，和深圳北纬 22.5° 只差 1 度！',
    explanation: '夏至正午深圳太阳高度角高达 89°，几乎垂直直射头顶，“立竿无影”超级神奇！',
    demoPreset: { mode: 'seasons', cityId: 'shenzhen', orbitDeg: 90, tiltDeg: 23.5 },
  },

  // ================= MASTER (天文大师 · 8题) =================
  {
    id: 'eq_h1',
    tier: 'master',
    kind: 'city',
    prompt: '地球 24 小时自转 360°，每转 15° 经度相差 1 小时。乌鲁木齐（约东经 88°）比北京（东经 120°）太阳时晚约？',
    options: ['晚约 15 分钟', '晚约 2 小时', '早约 2 小时', '完全一样'],
    correctIndex: 1,
    hint: '算一算：(120 − 88) ÷ 15 ≈ 32 ÷ 15 ≈ ？小时！',
    explanation: '两地经度相差约 32°，太阳时相差约 2 小时多，所以夏天北京时间晚上 10 点乌鲁木齐才日落！',
    demoPreset: { mode: 'daynight', cityId: 'urumqi', hour: 21 },
  },
  {
    id: 'eq_h2',
    tier: 'master',
    kind: 'city',
    prompt: '夏至这一天，比较「深圳（22.5°N）」和「哈尔滨（45.8°N）」的白昼时间，哪座城市白天更长？',
    options: [
      '哈尔滨白天更长（接近 16 小时）',
      '深圳白天更长',
      '两座城市都是 12 小时',
      '哈尔滨这一天没有白天',
    ],
    correctIndex: 0,
    hint: '北半球夏季时，纬度越往北（越靠近北极），白昼越长！',
    explanation: '夏至北半球越往北白昼越长：深圳约 13.5 小时，而高纬度的哈尔滨可达近 16 小时！',
    demoPreset: { mode: 'seasons', cityId: 'harbin', orbitDeg: 90, tiltDeg: 23.5 },
  },
  {
    id: 'eq_h3',
    tier: 'master',
    kind: 'city',
    prompt: '冬至这一天，再比较「深圳（22.5°N）」和「哈尔滨（45.8°N）」，哪座城市天黑得更早、白天更短？',
    options: [
      '深圳白天更短',
      '哈尔滨白天更短（只有 8 个多小时，下午 4 点左右就天黑了）',
      '两座城市白天一样长',
      '哈尔滨白天长达 20 小时',
    ],
    correctIndex: 1,
    hint: '北半球冬季恰好相反：越往北白昼越短，北极圈内甚至出现“极夜”！',
    explanation: '冬至越往北白昼越短：哈尔滨白昼仅约 8.5 小时，而深圳仍有约 10.7 小时。',
    demoPreset: { mode: 'seasons', cityId: 'harbin', orbitDeg: 270, tiltDeg: 23.5 },
  },
  {
    id: 'eq_h4',
    tier: 'master',
    kind: 'city',
    prompt: '海南三亚（北纬 18.2°）位于北回归线以南的热带地区，一年当中太阳正头顶垂直直射三亚几次？',
    options: ['0 次', '1 次', '2 次', '365 次'],
    correctIndex: 2,
    hint: '太阳直射点在南北回归线（23.5°N ~ 23.5°S）之间来回移动，向北经过一次、向南回来再经过一次！',
    explanation: '位于南北回归线之间的热带城市（如三亚），每年太阳直射点北移和南移时会各直射一次，共 2 次！',
    demoPreset: { mode: 'seasons', cityId: 'sanya', orbitDeg: 60, tiltDeg: 23.5 },
  },
  {
    id: 'eq_h5',
    tier: 'master',
    kind: 'experiment',
    prompt: '【极限实验】如果地球的地轴倾角从 23.5° 增大到 40°，地球的四季会变成什么样？',
    options: [
      '四季完全消失',
      '夏天会变得更酷热、冬天会变得更严寒，温差更加极端',
      '全球变成温暖的春天',
      '地球不再绕太阳公转',
    ],
    correctIndex: 1,
    hint: '可以去 3D 实验室把倾角滑块拉到 40° 亲自观察！',
    explanation: '倾角越大，太阳直射点南北移动范围越广，导致寒带和热带扩大、冬夏温差变得极其剧烈！',
    demoPreset: { mode: 'seasons', cityId: 'beijing', orbitDeg: 90, tiltDeg: 40 },
  },
  {
    id: 'eq_h6',
    tier: 'master',
    kind: 'seasons',
    prompt: '在北极圈（北纬 66.5° 以北）附近，夏至前后会出现一整天 24 小时太阳都不落山的奇观，这叫什么？',
    options: ['日全食', '极昼（午夜太阳）', '极夜', '流星雨'],
    correctIndex: 1,
    hint: '整整 24 小时都是白昼（白天），名字叫「极__」！',
    explanation: '由于地轴倾斜 23.5°，夏至前后北极圈内全部处于向阳面，太阳 24 小时不落，称为“极昼”！',
    demoPreset: { mode: 'seasons', cityId: 'harbin', orbitDeg: 90, tiltDeg: 23.5 },
  },
  {
    id: 'eq_h7',
    tier: 'master',
    kind: 'seasons',
    prompt: '你知道吗：地球公转轨道是微椭圆形的，地球离太阳「最近（近日点）」的时候其实是在每年的几月？',
    options: ['1 月初（北半球正值寒冬！）', '7 月初（北半球正值盛夏）', '4 月初', '10 月初'],
    correctIndex: 0,
    hint: '这正好证明了“夏天热冬天冷”不是因为离太阳远近，而是因为地轴倾斜！',
    explanation: '地球每年 1 月初经过近日点，这时北半球却是隆冬！说明决定四季冷暖的是地轴倾斜而不是日地距离。',
    demoPreset: { mode: 'seasons', cityId: 'beijing', orbitDeg: 270, tiltDeg: 23.5 },
  },
  {
    id: 'eq_h8',
    tier: 'master',
    kind: 'daynight',
    prompt: '当中国深圳（东经 114°）正好是正午 12:00 吃午饭时，地球另一面的美国纽约（约西经 74°）大约是？',
    options: ['也是正午 12:00', '深夜 / 午夜前后（正在睡觉！）', '刚刚下午 2:00', '太阳正挂在头顶'],
    correctIndex: 1,
    hint: '两地经度相差将近 188°（半个地球！），一个在向阳面，另一个就在背阳面！',
    explanation: '中国与美国东部隔着约半个地球（时差约 12~13 小时），我们吃午饭时，纽约小朋友正在深夜熟睡！',
    demoPreset: { mode: 'daynight', cityId: 'shenzhen', hour: 12 },
  },
];

export interface EarthQuizRecord {
  questionId: string;
  selectedIndex: number;
  isCorrect: boolean;
  elapsedMs: number;
  pointsEarned: number;
}

export interface EarthQuizSession {
  mode: EarthQuizMode;
  tier: EarthQuizTier;
  isReviewRound: boolean;
  questions: EarthQuestion[];
  currentIndex: number;
  selectedOption: number | null;
  showHint: boolean;
  score: number;
  combo: number;
  maxCombo: number;
  totalElapsedMs: number;
  questionElapsedMs: number;
  timeLimitMs: number | null;
  status: 'playing' | 'summary';
  results: EarthQuizRecord[];
}

export interface EarthQuizStatsRecord {
  id: 'earth_science';
  totalCorrect: number;
  totalAnswered: number;
  bestScores: Record<EarthQuizTier, number>;
  bestRanks: Record<EarthQuizTier, RankGrade | null>;
  wrongQuestionIds: string[];
  activeSession: EarthQuizSession | null;
  updatedAt: number;
}

export function createDefaultEarthQuizStats(): EarthQuizStatsRecord {
  return {
    id: 'earth_science',
    totalCorrect: 0,
    totalAnswered: 0,
    bestScores: { starter: 0, medium: 0, master: 0 },
    bestRanks: { starter: null, medium: null, master: null },
    wrongQuestionIds: [],
    activeSession: null,
    updatedAt: Date.now(),
  };
}

function shuffle<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

export function generateEarthQuizSession(params: {
  mode: EarthQuizMode;
  tier: EarthQuizTier;
  reviewIds?: readonly string[];
}): EarthQuizSession {
  const cfg = EARTH_QUIZ_TIER_MAP[params.tier];
  let questions: EarthQuestion[];
  let isReviewRound = false;

  if (params.reviewIds && params.reviewIds.length > 0) {
    const idSet = new Set(params.reviewIds);
    const matched = EARTH_QUESTION_BANK.filter((q) => idSet.has(q.id));
    if (matched.length > 0) {
      questions = shuffle(matched).slice(0, 10);
      isReviewRound = true;
    } else {
      questions = pickQuestions(params.tier, params.mode);
    }
  } else {
    questions = pickQuestions(params.tier, params.mode);
  }

  return {
    mode: params.mode,
    tier: params.tier,
    isReviewRound,
    questions,
    currentIndex: 0,
    selectedOption: null,
    showHint: false,
    score: 0,
    combo: 0,
    maxCombo: 0,
    totalElapsedMs: 0,
    questionElapsedMs: 0,
    timeLimitMs: params.mode === 'competition' ? cfg.competitionTimeSec * 1000 : null,
    status: 'playing',
    results: [],
  };
}

function pickQuestions(tier: EarthQuizTier, mode: EarthQuizMode): EarthQuestion[] {
  const cfg = EARTH_QUIZ_TIER_MAP[tier];
  const count = mode === 'competition' ? cfg.competitionCount : cfg.trainingCount;
  const primary = shuffle(EARTH_QUESTION_BANK.filter((q) => q.tier === tier));
  if (primary.length >= count) {
    return primary.slice(0, count);
  }
  const others = shuffle(EARTH_QUESTION_BANK.filter((q) => q.tier !== tier));
  return [...primary, ...others].slice(0, count);
}

export function scoreEarthQuizAnswer(params: {
  tier: EarthQuizTier;
  mode: EarthQuizMode;
  isCorrect: boolean;
  elapsedMs: number;
  comboAfter: number;
  usedHint: boolean;
}): number {
  if (!params.isCorrect) return 0;
  const cfg = EARTH_QUIZ_TIER_MAP[params.tier];
  const speedRatio = Math.max(0, 1 - params.elapsedMs / 15_000);
  const speedBonus =
    params.mode === 'competition' ? Math.round(cfg.basePoints * 0.45 * speedRatio) : 0;
  const comboBonus = Math.min(100, Math.max(0, params.comboAfter - 1) * 15);
  const mult = params.usedHint ? 0.7 : 1;
  return Math.round((cfg.basePoints + speedBonus + comboBonus) * mult);
}

export function gradeEarthQuiz(
  results: readonly EarthQuizRecord[],
  total: number,
): { stars: number; rank: RankGrade } {
  const correct = results.filter((r) => r.isCorrect).length;
  const acc = correct / Math.max(1, total);
  const stars = acc >= 0.9 ? 3 : acc >= 0.65 ? 2 : correct > 0 ? 1 : 0;
  const rank: RankGrade = acc >= 0.95 ? 'S' : acc >= 0.8 ? 'A' : acc >= 0.55 ? 'B' : 'C';
  return { stars, rank };
}
