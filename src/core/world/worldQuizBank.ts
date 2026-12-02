import type { RankGrade } from '../game/types';

export type WorldQuizTier = 'starter' | 'medium' | 'master';
export type WorldQuizMode = 'training' | 'competition';

export interface WorldQuestion {
  id: string;
  tier: WorldQuizTier;
  kind: 'photo' | 'fact' | 'compare' | 'reason';
  landmarkId: string;
  prompt: string;
  image?: string;
  options: readonly [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  hint: string;
  explanation: string;
}

export interface WorldQuizTierConfig {
  id: WorldQuizTier;
  label: string;
  badge: string;
  subtitle: string;
  color: string;
  trainingCount: number;
  competitionCount: number;
  competitionTimeSec: number;
  basePoints: number;
}

export const WORLD_QUIZ_TIERS: readonly WorldQuizTierConfig[] = [
  {
    id: 'starter',
    label: '入门启蒙',
    badge: '🌱 上手',
    subtitle: '实景识图 + 最经典世界之最（珠峰/太平洋/长江/撒哈拉）',
    color: '#34d399',
    trainingCount: 6,
    competitionCount: 8,
    competitionTimeSec: 90,
    basePoints: 100,
  },
  {
    id: 'medium',
    label: '进阶探险',
    badge: '🚀 中等',
    subtitle: '江河湖海对比 + 高低极点 + 原理理解',
    color: '#38bdf8',
    trainingCount: 8,
    competitionCount: 10,
    competitionTimeSec: 100,
    basePoints: 140,
  },
  {
    id: 'master',
    label: '地理大师',
    badge: '👑 专业',
    subtitle: '精准数据换算 + 大洲经纬 + 全图鉴高难综合赛题',
    color: '#a78bfa',
    trainingCount: 10,
    competitionCount: 12,
    competitionTimeSec: 120,
    basePoints: 200,
  },
];

export const WORLD_QUIZ_TIER_MAP: Record<WorldQuizTier, WorldQuizTierConfig> = {
  starter: WORLD_QUIZ_TIERS[0]!,
  medium: WORLD_QUIZ_TIERS[1]!,
  master: WORLD_QUIZ_TIERS[2]!,
};

/**
 * 28 carefully crafted, scientifically accurate World Extremes questions
 * spanning visual photo recognition, facts, magnitude comparisons, and reasoning.
 */
export const WORLD_QUESTION_BANK: readonly WorldQuestion[] = [
  // ================= STARTER (入门启蒙 · 10题) =================
  {
    id: 'wq_s1',
    tier: 'starter',
    kind: 'fact',
    landmarkId: 'everest',
    prompt: '地球上海拔最高的山峰（世界最高峰）是哪一座？',
    options: ['珠穆朗玛峰', '泰山', '乞力马扎罗山', '深圳梧桐山'],
    correctIndex: 0,
    hint: '它位于中国西藏与尼泊尔交界的喜马拉雅山脉，海拔超过 8,848 米！',
    explanation: '珠穆朗玛峰海拔 8,848.86 米，是世界第一高峰，藏语意为“大地之母”。',
  },
  {
    id: 'wq_s2',
    tier: 'starter',
    kind: 'photo',
    landmarkId: 'everest',
    prompt: '【实景猜一猜】图中这座白雪皑皑、刺破云层的世界最高峰是？',
    image: './images/world/everest.jpg',
    options: ['珠穆朗玛峰', '青藏高原', '格陵兰岛', '安赫尔瀑布'],
    correctIndex: 0,
    hint: '它是喜马拉雅山脉的主峰，被称为地球之巅！',
    explanation: '这是喜马拉雅山脉的珠穆朗玛峰，海拔 8,848.86 米，约等于近 3,000 层楼高。',
  },
  {
    id: 'wq_s3',
    tier: 'starter',
    kind: 'fact',
    landmarkId: 'pacific',
    prompt: '地球四大洋中，面积最大、海水最深的大洋是？',
    options: ['大西洋', '印度洋', '太平洋', '北冰洋'],
    correctIndex: 2,
    hint: '它就在中国东面，名字里有“太平”两个字，面积占地球表面近三分之一！',
    explanation: '太平洋面积约 1.65 亿平方公里，比地球上所有陆地加起来还要大！',
  },
  {
    id: 'wq_s4',
    tier: 'starter',
    kind: 'fact',
    landmarkId: 'yangtze',
    prompt: '中国第一长河、同时也是亚洲第一长河的是哪一条河？',
    options: ['黄河', '长江', '珠江', '尼罗河'],
    correctIndex: 1,
    hint: '它全长约 6,300 公里，从青藏高原出发，在上海汇入东海！',
    explanation: '长江全长约 6,300 公里，是中国与亚洲第一长河，世界第三长河。',
  },
  {
    id: 'wq_s5',
    tier: 'starter',
    kind: 'photo',
    landmarkId: 'sahara',
    prompt: '【实景猜一猜】图中这片一望无际的金色沙海是世界最大的热带沙漠，它叫？',
    image: './images/world/sahara.jpg',
    options: ['撒哈拉沙漠', '青藏高原', '亚马逊雨林', '死海'],
    correctIndex: 0,
    hint: '它位于非洲北部，面积几乎和整个中国差不多大！',
    explanation: '撒哈拉沙漠面积约 920 万平方公里，是世界最大的热带沙漠。',
  },
  {
    id: 'wq_s6',
    tier: 'starter',
    kind: 'fact',
    landmarkId: 'nile',
    prompt: '世界上最长的河流（全长约 6,650 公里）是哪一条？',
    options: ['亚马逊河', '长江', '尼罗河', '黄河'],
    correctIndex: 2,
    hint: '它位于非洲东北部，孕育了古老的埃及金字塔文明！',
    explanation: '尼罗河全长约 6,650 公里，流经非洲 11 个国家，是世界第一长河。',
  },
  {
    id: 'wq_s7',
    tier: 'starter',
    kind: 'fact',
    landmarkId: 'qinghai_tibet',
    prompt: '被称为「世界屋脊」的世界最高高原位于中国，它的名字是？',
    options: ['黄土高原', '青藏高原', '云贵高原', '内蒙古高原'],
    correctIndex: 1,
    hint: '它平均海拔 4,000 米以上，长江和黄河都从这里发源！',
    explanation: '青藏高原平均海拔超过 4,000 米，是地球最高的大高原，也是“亚洲水塔”。',
  },
  {
    id: 'wq_s8',
    tier: 'starter',
    kind: 'photo',
    landmarkId: 'dead_sea',
    prompt: '【实景猜一猜】图中岸边布满雪白盐结晶、人躺着就能浮起来的陆地最低点是？',
    image: './images/world/dead_sea.jpg',
    options: ['贝加尔湖', '死海', '太平洋', '长江'],
    correctIndex: 1,
    hint: '它海拔 −430 米，其实是一个超级咸的内陆咸水湖！',
    explanation: '死海海拔 −430 米，含盐量是普通海水的近 10 倍，浮力极大。',
  },
  {
    id: 'wq_s9',
    tier: 'starter',
    kind: 'fact',
    landmarkId: 'mariana',
    prompt: '地球上海洋最深的地方（水深约 10,984 米）叫什么名字？',
    options: ['死海', '贝加尔湖', '马里亚纳海沟', '长江三峡'],
    correctIndex: 2,
    hint: '它位于西太平洋，我国「奋斗者」号载人潜水器曾成功潜到底部！',
    explanation: '马里亚纳海沟的“挑战者深渊”水深约 10,984 米，是地球已知最深点。',
  },
  {
    id: 'wq_s10',
    tier: 'starter',
    kind: 'photo',
    landmarkId: 'angel_falls',
    prompt: '【实景猜一猜】图中这座落差近 1 公里、飞流直下的世界第一高瀑布是？',
    image: './images/world/angel_falls.jpg',
    options: ['安赫尔瀑布（天使瀑布）', '黄果树瀑布', '贝加尔湖', '亚马逊河'],
    correctIndex: 0,
    hint: '它位于南美洲委内瑞拉，落差高达 979 米！',
    explanation: '安赫尔瀑布落差 979 米，是世界落差最大的瀑布，水流还没落地就被风吹成漫天雾气。',
  },

  // ================= MEDIUM (进阶探险 · 10题) =================
  {
    id: 'wq_m1',
    tier: 'medium',
    kind: 'compare',
    landmarkId: 'mariana',
    prompt: '如果把 8,849 米的珠穆朗玛峰放进马里亚纳海沟，峰顶会怎样？',
    options: [
      '露出海面 2,000 多米',
      '刚好和海平面齐平',
      '被完全淹没，离海面还差 2,100 多米',
      '会浮在水面上',
    ],
    correctIndex: 2,
    hint: '算一算：马里亚纳海沟深约 10,984 米，比珠峰 8,849 米深多少？',
    explanation: '10,984 − 8,849 = 2,135 米，珠峰会被海水完全淹没，峰顶上方还有两千多米深的海水！',
  },
  {
    id: 'wq_m2',
    tier: 'medium',
    kind: 'fact',
    landmarkId: 'amazon',
    prompt: '虽然长度排第二，但每秒河水流量稳居世界第一的大河是？',
    options: ['尼罗河', '长江', '亚马逊河', '黄河'],
    correctIndex: 2,
    hint: '它流经南美洲热带雨林，每秒流进大海的水能装满 83 个奥运泳池！',
    explanation: '亚马逊河每秒流量高达 20.9 万立方米，占全球所有河流总入海流量的约五分之一！',
  },
  {
    id: 'wq_m3',
    tier: 'medium',
    kind: 'reason',
    landmarkId: 'dead_sea',
    prompt: '不会游泳的小朋友在「死海」里也能轻松漂浮看书，主要原因是？',
    options: [
      '死海湖水非常浅',
      '死海含盐量极高、水的密度大，浮力特别强',
      '湖底有喷泉把人托起来',
      '死海没有重力',
    ],
    correctIndex: 1,
    hint: '想想在清水中加很多盐后，鸡蛋为什么会浮起来？',
    explanation: '死海含盐量高达 34%（约为普通海水的 10 倍），水的密度大于人体密度，产生超强浮力！',
  },
  {
    id: 'wq_m4',
    tier: 'medium',
    kind: 'fact',
    landmarkId: 'baikal',
    prompt: '世界上最深的淡水湖（最深 1,642 米、占全球液态淡水约 1/5）是？',
    options: ['洞庭湖', '青海湖', '死海', '贝加尔湖'],
    correctIndex: 3,
    hint: '它位于俄罗斯西伯利亚，冬天会结出晶莹剔透的蓝冰和气泡冰！',
    explanation: '贝加尔湖最深 1,642 米，是世界最深、蓄水量最大的淡水湖。',
  },
  {
    id: 'wq_m5',
    tier: 'medium',
    kind: 'photo',
    landmarkId: 'greenland',
    prompt: '【实景猜一猜】图中漂浮着巨型蓝白冰山的世界最大岛屿是哪里？',
    image: './images/world/greenland.jpg',
    options: ['格陵兰岛', '台湾岛', '海南岛', '马达加斯加岛'],
    correctIndex: 0,
    hint: '它位于北美洲东北部，全岛约 80% 被厚厚的冰盖覆盖！',
    explanation: '格陵兰岛面积约 216 万平方公里，是世界第一大岛（约等于 60 个台湾岛）。',
  },
  {
    id: 'wq_m6',
    tier: 'medium',
    kind: 'compare',
    landmarkId: 'pacific',
    prompt: '关于「太平洋」与地球全部陆地面积的大小比较，哪句话是对的？',
    options: [
      '太平洋比所有陆地加起来还要大',
      '太平洋只和亚洲差不多大',
      '太平洋比大西洋小一点',
      '太平洋是四个大洋里最小的',
    ],
    correctIndex: 0,
    hint: '太平洋约 1.65 亿 km²，全球七大洲陆地总面积约 1.49 亿 km²！',
    explanation: '太平洋面积约 1.65 亿 km²，确实超过地球上全部七大洲陆地面积之和！',
  },
  {
    id: 'wq_m7',
    tier: 'medium',
    kind: 'photo',
    landmarkId: 'amazon',
    prompt: '【实景猜一猜】卫星俯瞰中蜿蜒穿过世界最大热带雨林的河流是？',
    image: './images/world/amazon.jpg',
    options: ['尼罗河', '亚马逊河', '黄河', '珠江'],
    correctIndex: 1,
    hint: '它在南美洲，流域藏着地球之肺——热带雨林！',
    explanation: '这是南美洲的亚马逊河，河道宽阔曲折，是世界水量最大的河流。',
  },
  {
    id: 'wq_m8',
    tier: 'medium',
    kind: 'compare',
    landmarkId: 'everest',
    prompt: '把以下四座山按海拔从高到低排列，排在第一名的是？',
    options: ['泰山 (1,545m)', '乞力马扎罗山 (5,895m)', '珠穆朗玛峰 (8,849m)', '乔戈里峰 K2 (8,611m)'],
    correctIndex: 2,
    hint: '珠穆朗玛峰海拔 8,848.86 米，比第二名乔戈里峰 K2 还高 238 米！',
    explanation: '珠穆朗玛峰（8,849m）> 乔戈里峰 K2（8,611m）> 乞力马扎罗山（5,895m）> 泰山（1,545m）。',
  },
  {
    id: 'wq_m9',
    tier: 'medium',
    kind: 'photo',
    landmarkId: 'baikal',
    prompt: '【实景猜一猜】图中这片碧蓝清澈、被称为“西伯利亚蓝眼睛”的最深淡水湖是？',
    image: './images/world/baikal.jpg',
    options: ['死海', '贝加尔湖', '太平洋', '撒哈拉绿洲'],
    correctIndex: 1,
    hint: '它最深达 1,642 米，装下了全球地表约五分之一的液态淡水！',
    explanation: '这是俄罗斯西伯利亚的贝加尔湖（奥尔洪岛实景），它是地球最深的淡水湖。',
  },
  {
    id: 'wq_m10',
    tier: 'medium',
    kind: 'fact',
    landmarkId: 'qinghai_tibet',
    prompt: '为什么青藏高原除了叫「世界屋脊」，还被称为「亚洲水塔」？',
    options: [
      '因为上面修了很多高高的水塔',
      '因为长江、黄河、雅鲁藏布江等许多亚洲大河都发源于此',
      '因为青藏高原在海底',
      '因为青藏高原每天都在下暴雨',
    ],
    correctIndex: 1,
    hint: '高原上的雪山冰川融水，是许多亚洲大江大河的源头！',
    explanation: '青藏高原冰川广布，孕育了长江、黄河、澜沧江等众多大河，滋养了亚洲数十亿人！',
  },

  // ================= MASTER (地理大师 · 8题) =================
  {
    id: 'wq_h1',
    tier: 'master',
    kind: 'compare',
    landmarkId: 'everest',
    prompt: '从马里亚纳海沟最深处（−10,984m）到珠峰峰顶（+8,849m），地球最大高低落差大约是多少？',
    options: ['约 2,135 米', '约 10,000 米', '约 19,833 米（近 20 公里）', '约 50,000 米'],
    correctIndex: 2,
    hint: '一个在海平面以上（正数），一个在海平面以下（负数），总落差要把两个绝对值相加哦！',
    explanation: '8,849 − (−10,984) = 19,833 米，地球表面的最高点与最深点相差接近 20 公里！',
  },
  {
    id: 'wq_h2',
    tier: 'master',
    kind: 'reason',
    landmarkId: 'everest',
    prompt: '科学家精准测量发现，珠穆朗玛峰每年还在悄悄长高几毫米，原因是？',
    options: [
      '山顶积雪越堆越厚',
      '印度洋板块不断向亚欧板块挤压碰撞',
      '登山的人越来越多',
      '地球自转把它甩高了',
    ],
    correctIndex: 1,
    hint: '喜马拉雅山脉是两大地球板块碰撞隆起形成的！',
    explanation: '印度洋板块持续向北推挤亚欧板块，使喜马拉雅山脉和珠穆朗玛峰至今仍在缓慢抬升。',
  },
  {
    id: 'wq_h3',
    tier: 'master',
    kind: 'fact',
    landmarkId: 'dead_sea',
    prompt: '地球陆地最低点「死海」的海拔大约是多少？',
    options: ['+430 米', '0 米', '−430 米', '−10,984 米'],
    correctIndex: 2,
    hint: '低于海平面要用负数表示，它比海平面低了四百多米！',
    explanation: '死海湖面海拔约 −430 米，是地球陆地表面最低的地方；−10,984 米是海洋里的马里亚纳海沟。',
  },
  {
    id: 'wq_h4',
    tier: 'master',
    kind: 'compare',
    landmarkId: 'nile',
    prompt: '如果乘时速 300 公里的高铁沿着 6,650 公里的尼罗河不停行驶，大约需要多久？',
    options: ['约 5 小时', '约 12 小时', '约 22 小时', '约 100 小时'],
    correctIndex: 2,
    hint: '试试心算除法：6,650 ÷ 300 ≈ ？',
    explanation: '6,650 ÷ 300 ≈ 22.2 小时，几乎要连续坐一整天高铁才能从源头开到入海口！',
  },
  {
    id: 'wq_h5',
    tier: 'master',
    kind: 'fact',
    landmarkId: 'greenland',
    prompt: '澳大利亚的面积比格陵兰岛大得多，为什么「世界最大岛屿」是格陵兰岛而不是澳大利亚？',
    options: [
      '因为格陵兰岛冰层更厚',
      '因为地理学把面积更大的澳大利亚划为“大陆”而不是岛屿',
      '因为澳大利亚四面不环海',
      '因为格陵兰岛人口更多',
    ],
    correctIndex: 1,
    hint: '七大洲里包含“大洋洲（澳大利亚大陆）”！',
    explanation: '澳大利亚面积达 769 万 km²，在地理学中属于独立的大陆（最小的大陆），因此格陵兰岛是最大岛屿。',
  },
  {
    id: 'wq_h6',
    tier: 'master',
    kind: 'compare',
    landmarkId: 'angel_falls',
    prompt: '安赫尔瀑布落差 979 米，深圳最高楼平安金融中心高 599 米，安赫尔瀑布比它高出多少？',
    options: ['高出 380 米', '高出 100 米', '矮了 200 米', '一样高'],
    correctIndex: 0,
    hint: '快速心算减法：979 − 599 = ？',
    explanation: '979 − 599 = 380 米！安赫尔瀑布比 118 层的平安金融中心还要高出一大截！',
  },
  {
    id: 'wq_h7',
    tier: 'master',
    kind: 'photo',
    landmarkId: 'mariana',
    prompt: '【实景猜一猜】图中漆黑深海海底冒出滚烫热液的“黑烟囱”奇观，最可能出现在？',
    image: './images/world/mariana.jpg',
    options: ['死海浅滩', '青藏高原湖泊', '数千米以下的深海海底（如海沟/洋中脊）', '撒哈拉沙漠'],
    correctIndex: 2,
    hint: '深海暗黑带没有阳光，海底火山热液滋养了奇特的深海生物！',
    explanation: '海底热液喷口（黑烟囱）位于数千米深的黑暗大洋底部，那里虽然没有阳光却存在神奇的深海生态系统。',
  },
  {
    id: 'wq_h8',
    tier: 'master',
    kind: 'compare',
    landmarkId: 'yangtze',
    prompt: '世界四大长河中，按长度从长到短排名前三依次是？',
    options: [
      '长江 → 尼罗河 → 亚马逊河',
      '尼罗河 → 亚马逊河 → 长江',
      '亚马逊河 → 黄河 → 长江',
      '尼罗河 → 黄河 → 珠江',
    ],
    correctIndex: 1,
    hint: '非洲尼罗河（6,650km）、南美亚马逊河（6,400km）、中国长江（6,300km）！',
    explanation: '世界前三长河依次是：尼罗河（约 6,650km）> 亚马逊河（约 6,400km）> 长江（约 6,300km）。',
  },
];

export interface WorldQuizRecord {
  questionId: string;
  selectedIndex: number;
  isCorrect: boolean;
  elapsedMs: number;
  pointsEarned: number;
}

export interface WorldQuizSession {
  mode: WorldQuizMode;
  tier: WorldQuizTier;
  isReviewRound: boolean;
  questions: WorldQuestion[];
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
  results: WorldQuizRecord[];
}

export interface WorldQuizStatsRecord {
  id: 'default';
  totalCorrect: number;
  totalAnswered: number;
  bestScores: Record<WorldQuizTier, number>;
  bestRanks: Record<WorldQuizTier, RankGrade | null>;
  wrongQuestionIds: string[];
  activeSession: WorldQuizSession | null;
  updatedAt: number;
}

export function createDefaultWorldQuizStats(): WorldQuizStatsRecord {
  return {
    id: 'default',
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

export function generateWorldQuizSession(params: {
  mode: WorldQuizMode;
  tier: WorldQuizTier;
  reviewIds?: readonly string[];
}): WorldQuizSession {
  const cfg = WORLD_QUIZ_TIER_MAP[params.tier];

  let questions: WorldQuestion[];
  let isReviewRound = false;

  if (params.reviewIds && params.reviewIds.length > 0) {
    const idSet = new Set(params.reviewIds);
    const matched = WORLD_QUESTION_BANK.filter((q) => idSet.has(q.id));
    if (matched.length > 0) {
      questions = shuffle(matched).slice(0, 10);
      isReviewRound = true;
    } else {
      questions = pickQuestionsForTier(params.tier, params.mode);
    }
  } else {
    questions = pickQuestionsForTier(params.tier, params.mode);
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

function pickQuestionsForTier(tier: WorldQuizTier, mode: WorldQuizMode): WorldQuestion[] {
  const cfg = WORLD_QUIZ_TIER_MAP[tier];
  const count = mode === 'competition' ? cfg.competitionCount : cfg.trainingCount;
  const primary = shuffle(WORLD_QUESTION_BANK.filter((q) => q.tier === tier));
  if (primary.length >= count) {
    return primary.slice(0, count);
  }
  // Master or competition rounds can blend adjacent tiers cleanly to reach count
  const others = shuffle(WORLD_QUESTION_BANK.filter((q) => q.tier !== tier));
  return [...primary, ...others].slice(0, count);
}

export function scoreWorldQuizAnswer(params: {
  tier: WorldQuizTier;
  mode: WorldQuizMode;
  isCorrect: boolean;
  elapsedMs: number;
  comboAfter: number;
  usedHint: boolean;
}): number {
  if (!params.isCorrect) return 0;
  const cfg = WORLD_QUIZ_TIER_MAP[params.tier];
  const speedRatio = Math.max(0, 1 - params.elapsedMs / 15_000);
  const speedBonus = params.mode === 'competition' ? Math.round(cfg.basePoints * 0.45 * speedRatio) : 0;
  const comboBonus = Math.min(100, Math.max(0, params.comboAfter - 1) * 15);
  const mult = params.usedHint ? 0.7 : 1;
  return Math.round((cfg.basePoints + speedBonus + comboBonus) * mult);
}

export function gradeWorldQuiz(results: readonly WorldQuizRecord[], total: number): {
  stars: number;
  rank: RankGrade;
} {
  const correct = results.filter((r) => r.isCorrect).length;
  const acc = correct / Math.max(1, total);
  const stars = acc >= 0.9 ? 3 : acc >= 0.65 ? 2 : correct > 0 ? 1 : 0;
  const rank: RankGrade = acc >= 0.95 ? 'S' : acc >= 0.8 ? 'A' : acc >= 0.55 ? 'B' : 'C';
  return { stars, rank };
}
