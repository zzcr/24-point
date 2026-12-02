import type { RankGrade } from '../game/types';

export interface SolarBody {
  id: string;
  order: number;
  name: string;
  enName: string;
  icon: string;
  superlative: string;
  type: 'star' | 'terrestrial' | 'gas' | 'ice';
  color: string;
  accentColor: string;
  hasRings?: boolean;
  ringColor?: string;
  hasRedSpot?: boolean;
  axialTiltDeg: number;
  diameterKm: number;
  diameterVsEarth: string;
  orbitPeriod: string;
  dayLength: string;
  avgTemp: string;
  orbitRadiusFactor: number; // visual spacing 0..1 on canvas
  orbitSpeed: number; // relative angular speed
  visualRadius: number;
  summary: string;
  kidMetaphor: string;
  mathFunFact: string;
}

export interface DeepSpaceTopic {
  id: string;
  icon: string;
  badge: string;
  title: string;
  scaleText: string;
  accent: string;
  summary: string;
  highlights: readonly string[];
  funFact: string;
}

export const SOLAR_BODIES: readonly SolarBody[] = [
  {
    id: 'sun',
    order: 0,
    name: '太阳',
    enName: 'Sun',
    icon: '☀️',
    superlative: '太阳系绝对王者（质量占 99.86%）',
    type: 'star',
    color: '#fbbf24',
    accentColor: '#f97316',
    axialTiltDeg: 7.25,
    diameterKm: 1392700,
    diameterVsEarth: '地球直径的 109 倍',
    orbitPeriod: '绕银河系中心约 2.3 亿年',
    dayLength: '赤道约 25 天',
    avgTemp: '表面约 5,500°C / 核心 1,500万°C',
    orbitRadiusFactor: 0,
    orbitSpeed: 0,
    visualRadius: 24,
    summary: '太阳系唯一自己发光发热的恒星，靠核心核聚变不断释放光和热，照耀着八大行星。',
    kidMetaphor: '太阳大到里面可以塞进大约 130 万个地球！我们晒到的阳光其实是在 8 分 20 秒前从太阳出发的！',
    mathFunFact: '如果把太阳系所有天体放进天平，太阳自己就占了 99.86% 的重量，八大行星加起来还不到 0.14%！',
  },
  {
    id: 'mercury',
    order: 1,
    name: '水星',
    enName: 'Mercury',
    icon: '🌑',
    superlative: '最小 · 离太阳最近 · 公转最快',
    type: 'terrestrial',
    color: '#a8a29e',
    accentColor: '#d6d3d1',
    axialTiltDeg: 0.03,
    diameterKm: 4879,
    diameterVsEarth: '约地球的 0.38 倍',
    orbitPeriod: '88 个地球日',
    dayLength: '约 59 个地球日',
    avgTemp: '白天 430°C / 夜晚 −180°C',
    orbitRadiusFactor: 0.17,
    orbitSpeed: 2.35,
    visualRadius: 5.5,
    summary: '八大行星中最小、跑得最快的一颗岩石行星，表面布满像月球一样的陨石坑，几乎没有大气层。',
    kidMetaphor: '水星上完全没有“水”！因为它没有大气层当棉被，白天热得能熔化铅，晚上却冷得像超级冰窖！',
    mathFunFact: '水星公转只要 88 天，如果你住在水星上，地球上过 1 年，你在水星已经过了 4 个多生日啦！',
  },
  {
    id: 'venus',
    order: 2,
    name: '金星',
    enName: 'Venus',
    icon: '🌕',
    superlative: '最热 · 夜空最亮 · 倒着自转',
    type: 'terrestrial',
    color: '#f59e0b',
    accentColor: '#fde68a',
    axialTiltDeg: 177.4,
    diameterKm: 12104,
    diameterVsEarth: '约地球的 0.95 倍（姐妹星）',
    orbitPeriod: '225 个地球日',
    dayLength: '243 个地球日（逆向自转！）',
    avgTemp: '高达 465°C（比水星还热！）',
    orbitRadiusFactor: 0.27,
    orbitSpeed: 1.65,
    visualRadius: 8,
    summary: '夜空中除月亮外最亮的「启明星/长庚星」，被超厚的二氧化碳云层包裹，产生失控温室效应。',
    kidMetaphor: '金星不仅比离太阳更近的水星还要热，还是唯一「自东向西倒着自转」的行星——在金星上太阳从西边升起！',
    mathFunFact: '神奇冷知识：金星自转一圈（243天）比绕太阳公转一圈（225天）还慢，也就是“一天比一年还长”！',
  },
  {
    id: 'earth',
    order: 3,
    name: '地球',
    enName: 'Earth',
    icon: '🌍',
    superlative: '唯一已知孕育生命的蓝色星球',
    type: 'terrestrial',
    color: '#38bdf8',
    accentColor: '#34d399',
    axialTiltDeg: 23.5,
    diameterKm: 12742,
    diameterVsEarth: '基准 1 倍',
    orbitPeriod: '365.25 天',
    dayLength: '24 小时',
    avgTemp: '平均约 15°C',
    orbitRadiusFactor: 0.38,
    orbitSpeed: 1.18,
    visualRadius: 8.6,
    summary: '我们的蓝色家园！位于太阳系恰到好处的「宜居带」，拥有液态海洋、氧气大气层和保护我们的磁场。',
    kidMetaphor: '地球表面 71% 被蓝色海洋覆盖，23.5° 的倾斜地轴还为我们带来了美丽的春夏秋冬！',
    mathFunFact: '地球正以约每秒 29.8 公里的超级速度带着我们绕太阳狂飙，比高铁快 350 倍以上！',
  },
  {
    id: 'mars',
    order: 4,
    name: '火星',
    enName: 'Mars',
    icon: '🔴',
    superlative: '拥有太阳系最高火山（奥林帕斯山）',
    type: 'terrestrial',
    color: '#ef4444',
    accentColor: '#fb923c',
    axialTiltDeg: 25.2,
    diameterKm: 6779,
    diameterVsEarth: '约地球的 0.53 倍',
    orbitPeriod: '687 个地球日',
    dayLength: '24 小时 37 分',
    avgTemp: '平均约 −63°C',
    orbitRadiusFactor: 0.49,
    orbitSpeed: 0.86,
    visualRadius: 7,
    summary: '表面富含氧化铁（铁锈）而呈现迷人橘红色！中国「祝融号」火星车曾成功登陆并探测这颗红色星球。',
    kidMetaphor: '火星上的奥林帕斯山高达 21.9 公里，相当于 2.5 座珠穆朗玛峰叠在一起，是太阳系最高山峰！',
    mathFunFact: '火星上的一天（24小时37分）和地球非常接近，也是人类未来最想建立太空基地的星球！',
  },
  {
    id: 'jupiter',
    order: 5,
    name: '木星',
    enName: 'Jupiter',
    icon: '🟠',
    superlative: '最大 · 最重 · 自转最快（约 10 小时）',
    type: 'gas',
    color: '#d97706',
    accentColor: '#fed7aa',
    hasRedSpot: true,
    axialTiltDeg: 3.1,
    diameterKm: 139820,
    diameterVsEarth: '地球直径的 11 倍！',
    orbitPeriod: '11.9 个地球年',
    dayLength: '仅 9 小时 55 分！',
    avgTemp: '云顶约 −110°C',
    orbitRadiusFactor: 0.64,
    orbitSpeed: 0.52,
    visualRadius: 16,
    summary: '太阳系八大行星中的超级巨无霸气态行星，表面有刮了数百年的巨型风暴「大红斑」，像地球的太空保镖一样吸引小行星。',
    kidMetaphor: '木星体积大到能装下 1,300 多个地球！就连它脸上的「大红斑」风暴都比整个地球还要宽！',
    mathFunFact: '木星个子最大却转得最快，不到 10 小时就自转一圈；它的卫星「木卫三」甚至比水星还要大！',
  },
  {
    id: 'saturn',
    order: 6,
    name: '土星',
    enName: 'Saturn',
    icon: '🪐',
    superlative: '最华丽光环 · 密度最低（能浮在水上！）',
    type: 'gas',
    color: '#eab308',
    accentColor: '#fef08a',
    hasRings: true,
    ringColor: 'rgba(253, 230, 138, 0.85)',
    axialTiltDeg: 26.7,
    diameterKm: 116460,
    diameterVsEarth: '地球直径的 9.1 倍',
    orbitPeriod: '29.5 个地球年',
    dayLength: '10 小时 33 分',
    avgTemp: '云顶约 −140°C',
    orbitRadiusFactor: 0.77,
    orbitSpeed: 0.36,
    visualRadius: 13.5,
    summary: '戴着最璀璨“星环草帽”的气态巨行星！美丽的光环其实是由亿万块冰块和岩石碎片组成的。',
    kidMetaphor: '土星的平均密度比水还要小（0.69 g/cm³）——如果宇宙中有一个超级大浴缸，土星真的会浮在水面上！',
    mathFunFact: '土星环宽达 28 万公里，却薄得惊人，平均厚度只有几十米，像一张宇宙级别的超薄黑胶唱片！',
  },
  {
    id: 'uranus',
    order: 7,
    name: '天王星',
    enName: 'Uranus',
    icon: '💎',
    superlative: '最调皮：几乎“躺着”绕太阳滚动！',
    type: 'ice',
    color: '#22d3ee',
    accentColor: '#a5f3fc',
    hasRings: true,
    ringColor: 'rgba(165, 243, 252, 0.45)',
    axialTiltDeg: 97.8,
    diameterKm: 50724,
    diameterVsEarth: '地球直径的 4 倍',
    orbitPeriod: '84 个地球年',
    dayLength: '17 小时 14 分',
    avgTemp: '低至 −224°C（最冷行星大气！）',
    orbitRadiusFactor: 0.88,
    orbitSpeed: 0.24,
    visualRadius: 10.5,
    summary: '淡青色的冰巨星，大气中的甲烷吸收红光反射青蓝光，最神奇的是它的地轴倾斜高达 97.8°！',
    kidMetaphor: '别的行星像陀螺一样直着转，只有天王星像一个在草地上打滚的皮球，“躺着”绕太阳公转！',
    mathFunFact: '因为躺着公转，天王星的北极和南极会轮流经历长达 42 年的连续白天和 42 年的连续黑夜！',
  },
  {
    id: 'neptune',
    order: 8,
    name: '海王星',
    enName: 'Neptune',
    icon: '🔵',
    superlative: '离太阳最远 · 狂风最猛（超音速风暴！）',
    type: 'ice',
    color: '#3b82f6',
    accentColor: '#93c5fd',
    axialTiltDeg: 28.3,
    diameterKm: 49244,
    diameterVsEarth: '地球直径的 3.9 倍',
    orbitPeriod: '165 个地球年！',
    dayLength: '16 小时 6 分',
    avgTemp: '云顶约 −200°C',
    orbitRadiusFactor: 0.98,
    orbitSpeed: 0.16,
    visualRadius: 10,
    summary: '八大行星中离太阳最远的深蓝色冰巨星，也是第一颗科学家先用「数学算出来」再被望远镜找到的行星！',
    kidMetaphor: '海王星上的狂风时速高达 2,100 公里，比超音速战斗机还要快，是太阳系名副其实的“风神”！',
    mathFunFact: '海王星绕太阳转一圈要 165 个地球年，自从 1846 年被发现以来，它才刚刚走完完整的一圈多！',
  },
];

export const DEEP_SPACE_TOPICS: readonly DeepSpaceTopic[] = [
  {
    id: 'solar_system',
    icon: '☀️',
    badge: '我们的恒星家园',
    title: '太阳系（Solar System）',
    scaleText: '八大行星 · 小行星带 · 柯伊伯带',
    accent: '#fbbf24',
    summary: '由太阳和受它引力束缚的八大行星（水、金、地、火、木、土、天、海）、数百颗卫星、小行星和彗星组成的大家庭。',
    highlights: [
      '内圈 4 颗岩石行星：水星、金星、地球、火星（有坚硬地面）',
      '外圈 4 颗巨行星：木星、土星（气态巨星）与天王星、海王星（冰巨星）',
      '火星与木星之间有一条由数百万块太空岩石组成的「小行星带」',
    ],
    funFact: '口诀秒记八大行星顺序：「水金地火木土天海」（从离太阳最近到最远）！',
  },
  {
    id: 'milky_way',
    icon: '🌌',
    badge: '千亿星辰旋涡',
    title: '银河系（Milky Way）',
    scaleText: '直径约 10 万光年 · 1000亿~4000亿颗恒星',
    accent: '#38bdf8',
    summary: '太阳系只是银河系巨大棒旋星盘边缘一条旋臂（猎户座旋臂）上的小小成员！夏夜抬头看到的乳白色光带就是银河的侧面。',
    highlights: [
      '光年是「距离单位」：光跑 1 年的距离约 9.46 万亿公里！',
      '就算坐光速飞船从银河系一头飞到另一头，也要飞整整 10 万年！',
      '太阳系距离银河系中心约 2.6 万光年，绕银心转一圈需要 2.3 亿年',
    ],
    funFact: '上次太阳系处在银河系今天这个位置时，地球上才刚刚出现第一批恐龙！',
  },
  {
    id: 'black_hole',
    icon: '🕳️',
    badge: '宇宙终极引力怪兽',
    title: '神秘黑洞（Black Hole）',
    scaleText: '逃逸速度 > 光速（30万 km/s）',
    accent: '#a78bfa',
    summary: '当质量超大（如太阳 20 倍以上）的恒星燃尽燃料发生超新星爆炸后，核心急剧坍缩就会形成黑洞——它的引力强到连光都逃不出去！',
    highlights: [
      '「事件视界」是黑洞的边界：一旦跨过这道边界，连光线都无法回头',
      '我们银河系正中心就坐镇着一颗 400 万倍太阳质量的超大黑洞——「人马座 A*」',
      '2019 年人类用地球一样大的望远镜阵列拍到了史上第一张黑洞“甜甜圈”照片（M87*）',
    ],
    funFact: '黑洞并不是吸尘器不会乱吸远处星球！只要保持安全距离，恒星也能像地球绕太阳一样安稳地绕黑洞公转！',
  },
  {
    id: 'observable_universe',
    icon: '✨',
    badge: '浩瀚星海尺度',
    title: '宇宙的超级尺度（星系团与大爆炸）',
    scaleText: '年龄约 138 亿年 · 可观测直径约 930 亿光年',
    accent: '#f472b6',
    summary: '在银河系之外，还有像「仙女座星系」这样超过 2 万亿个其他星系！整个宇宙诞生于约 138 亿年前的一次大爆炸，至今仍在加速膨胀。',
    highlights: [
      '宇宙中恒星的总数量，比地球上所有海滩加起来的沙粒总数还要多！',
      '距离银河系最近的大型邻居是「仙女座星系」，距离我们约 254 万光年',
      '宇宙中已知最快的速度就是真空光速（每秒约 30 万公里，1 秒绕地球 7.5 圈！）',
    ],
    funFact: '当我们仰望遥远星光时，其实正在看它们的“过去”——就像一台天然的宇宙时光机！',
  },
];

export type CosmosQuizTier = 'starter' | 'medium' | 'master';
export type CosmosQuizMode = 'training' | 'competition';

export interface CosmosQuestion {
  id: string;
  tier: CosmosQuizTier;
  kind: 'planets' | 'extremes' | 'galaxy' | 'blackhole';
  focusBodyId?: string;
  prompt: string;
  options: readonly [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  hint: string;
  explanation: string;
}

export interface CosmosQuizTierConfig {
  id: CosmosQuizTier;
  label: string;
  badge: string;
  subtitle: string;
  color: string;
  trainingCount: number;
  competitionCount: number;
  competitionTimeSec: number;
  basePoints: number;
}

export const COSMOS_QUIZ_TIERS: readonly CosmosQuizTierConfig[] = [
  {
    id: 'starter',
    label: '星际启蒙',
    badge: '🌱 上手',
    subtitle: '八大行星顺序与特征、最大/最小/最美光环行星、银河与黑洞入门',
    color: '#34d399',
    trainingCount: 6,
    competitionCount: 8,
    competitionTimeSec: 90,
    basePoints: 100,
  },
  {
    id: 'medium',
    label: '银河探险',
    badge: '🚀 中等',
    subtitle: '宇宙之最反常识知识：最热金星、火星最高山、躺着的天王星与光年',
    color: '#38bdf8',
    trainingCount: 8,
    competitionCount: 10,
    competitionTimeSec: 100,
    basePoints: 140,
  },
  {
    id: 'master',
    label: '黑洞大师',
    badge: '👑 专业',
    subtitle: '光速时间计算、人马座A*与M87*、木星极速自转与土星浮水原理',
    color: '#a78bfa',
    trainingCount: 8,
    competitionCount: 12,
    competitionTimeSec: 120,
    basePoints: 200,
  },
];

export const COSMOS_QUIZ_TIER_MAP: Record<CosmosQuizTier, CosmosQuizTierConfig> = {
  starter: COSMOS_QUIZ_TIERS[0]!,
  medium: COSMOS_QUIZ_TIERS[1]!,
  master: COSMOS_QUIZ_TIERS[2]!,
};

/**
 * 26 curated Cosmic Extremes (宇宙之最) questions for Training & Competition!
 */
export const COSMOS_QUESTION_BANK: readonly CosmosQuestion[] = [
  // ================= STARTER (星际启蒙 · 9题) =================
  {
    id: 'cq_s1',
    tier: 'starter',
    kind: 'planets',
    focusBodyId: 'mercury',
    prompt: '太阳系八大行星中，按离太阳「从近到远」的正确顺序是？',
    options: [
      '水、金、地、火、木、土、天、海',
      '金、水、地、火、土、木、天、海',
      '地、火、水、金、木、土、海、天',
      '水、地、金、火、木、天、土、海',
    ],
    correctIndex: 0,
    hint: '记住顺口溜：「水金地火，木土天海」！',
    explanation: '离太阳由近及远依次为：水星、金星、地球、火星、木星、土星、天王星、海王星！',
  },
  {
    id: 'cq_s2',
    tier: 'starter',
    kind: 'extremes',
    focusBodyId: 'jupiter',
    prompt: '太阳系八大行星中，体积最大、质量最重的「行星巨无霸」是哪一颗？',
    options: ['地球', '土星', '木星', '海王星'],
    correctIndex: 2,
    hint: '它的体积可以装下 1,300 多个地球，脸上还有个大红斑！',
    explanation: '木星直径约 14 万公里（地球的 11 倍），质量比其他七大行星加起来的两倍还重！',
  },
  {
    id: 'cq_s3',
    tier: 'starter',
    kind: 'extremes',
    focusBodyId: 'mercury',
    prompt: '太阳系八大行星中，个头最小、离太阳最近、公转最快的是？',
    options: ['水星', '火星', '金星', '地球'],
    correctIndex: 0,
    hint: '它排在八大行星第一位，绕太阳转一圈只要 88 天！',
    explanation: '水星是最小且离太阳最近的行星，公转速度最快，只需 88 个地球日就转完一圈。',
  },
  {
    id: 'cq_s4',
    tier: 'starter',
    kind: 'extremes',
    focusBodyId: 'saturn',
    prompt: '太阳系中戴着最宽大、最华丽冰晶光环的“草帽星球”是？',
    options: ['木星', '土星', '火星', '金星'],
    correctIndex: 1,
    hint: 'Emoji 里的 🪐 画的就是它！',
    explanation: '土星拥有太阳系最壮观的星环系统，由亿万块冰块和岩石构成。',
  },
  {
    id: 'cq_s5',
    tier: 'starter',
    kind: 'planets',
    focusBodyId: 'mars',
    prompt: '被称为「红色星球」、中国「祝融号」探测器曾成功登陆的是哪颗行星？',
    options: ['金星', '水星', '火星', '海王星'],
    correctIndex: 2,
    hint: '它表面覆盖着大量氧化铁（铁锈），在夜空中泛着红光！',
    explanation: '火星因地表富含氧化铁呈现橘红色，是我国首次火星探测任务“天问一号/祝融号”的目的地。',
  },
  {
    id: 'cq_s6',
    tier: 'starter',
    kind: 'planets',
    focusBodyId: 'sun',
    prompt: '太阳系中，哪一个天体能自己发出耀眼的光和热（属于“恒星”）？',
    options: ['月亮', '木星', '太阳', '金星'],
    correctIndex: 2,
    hint: '行星和卫星本身都不发光，只会反射恒星的光！',
    explanation: '太阳是太阳系唯一的恒星，靠内部核聚变发出光和热；月亮和金星都是反射太阳光才亮起来的。',
  },
  {
    id: 'cq_s7',
    tier: 'starter',
    kind: 'galaxy',
    focusBodyId: 'earth',
    prompt: '我们的太阳系位于哪一个庞大的星系之中？',
    options: ['仙女座星系', '银河系', '三角座星系', '大麦哲伦星系'],
    correctIndex: 1,
    hint: '夏天晴朗的夜晚，天空中那条像银色河流一样的光带就是它！',
    explanation: '太阳系位于棒旋星系——银河系的猎户座旋臂上，银河系里藏着上千亿颗恒星！',
  },
  {
    id: 'cq_s8',
    tier: 'starter',
    kind: 'blackhole',
    prompt: '宇宙中引力强大到连宇宙最快的光线都无法逃脱的神秘天体是？',
    options: ['彗星', '黑洞', '小行星', '月亮'],
    correctIndex: 1,
    hint: '因为连光都跑不出来，所以它看起来一片漆黑，名字就叫「__洞」！',
    explanation: '黑洞引力极强，一旦越过它的“事件视界”边界，连每秒 30 万公里的光都逃不出来。',
  },
  {
    id: 'cq_s9',
    tier: 'starter',
    kind: 'extremes',
    focusBodyId: 'neptune',
    prompt: '太阳系八大行星中，离太阳最远的那颗深蓝色星球是？',
    options: ['天王星', '海王星', '土星', '火星'],
    correctIndex: 1,
    hint: '顺口溜「水金地火木土天海」的最后一个字！',
    explanation: '海王星排在第八位，离太阳约 45 亿公里，是八大行星中最遥远的一颗。',
  },

  // ================= MEDIUM (银河探险 · 9题) =================
  {
    id: 'cq_m1',
    tier: 'medium',
    kind: 'extremes',
    focusBodyId: 'venus',
    prompt: '【宇宙反常识】太阳系八大行星中，表面温度「最热」（高达 465°C）的竟然不是水星，而是？',
    options: ['金星', '火星', '木星', '地球'],
    correctIndex: 0,
    hint: '它裹着超级厚重的二氧化碳“棉被”，温室效应把热量全锁在了里面！',
    explanation: '金星浓密的二氧化碳大气导致极端温室效应，表面高达 465°C，比更靠近太阳的水星还热！',
  },
  {
    id: 'cq_m2',
    tier: 'medium',
    kind: 'extremes',
    focusBodyId: 'mars',
    prompt: '太阳系已知最高的山峰是「奥林帕斯山」（高约 21.9 公里，是珠峰 2.5 倍），它位于哪颗行星？',
    options: ['地球', '火星', '水星', '金星'],
    correctIndex: 1,
    hint: '它在那颗橘红色的星球上，是一座超级巨大的盾状火山！',
    explanation: '火星上的奥林帕斯山海拔近 22 公里，是太阳系最高的行星山峰！',
  },
  {
    id: 'cq_m3',
    tier: 'medium',
    kind: 'extremes',
    focusBodyId: 'uranus',
    prompt: '八大行星中，哪一颗因为地轴倾斜高达 97.8°，就像皮球一样几乎「躺着」绕太阳滚动？',
    options: ['土星', '天王星', '海王星', '火星'],
    correctIndex: 1,
    hint: '它是淡青色的第七颗行星，两极会轮流经历 42 年的连续白天！',
    explanation: '天王星自转轴倾角高达 97.8°，几乎横卧在公转轨道平面上滚动前进。',
  },
  {
    id: 'cq_m4',
    tier: 'medium',
    kind: 'extremes',
    focusBodyId: 'neptune',
    prompt: '太阳系中风速最猛烈（超过每小时 2,100 公里，比超音速飞机还快！）的行星是？',
    options: ['地球', '水星', '海王星', '火星'],
    correctIndex: 2,
    hint: '它是第八颗深蓝色冰巨星，被称为太阳系的“风暴之王”！',
    explanation: '海王星大气中刮着太阳系最狂暴的超音速风暴，风速可达每小时 2,100 公里！',
  },
  {
    id: 'cq_m5',
    tier: 'medium',
    kind: 'galaxy',
    prompt: '天文学中经常说银河系宽 10 万「光年」，请问「光年」是什么单位？',
    options: ['时间单位', '距离（长度）单位', '重量单位', '温度单位'],
    correctIndex: 1,
    hint: '它指的是“光走一年的路程”，可别被名字里的“年”字骗了哦！',
    explanation: '光年是长度/距离单位！1 光年约等于 9.46 万亿公里，用来测量浩瀚的星际距离。',
  },
  {
    id: 'cq_m6',
    tier: 'medium',
    kind: 'extremes',
    focusBodyId: 'sun',
    prompt: '太阳占据了整个太阳系所有天体总质量的多少？',
    options: ['约 50%（一半）', '约 75%', '约 99.86%（几乎全部！）', '约 10%'],
    correctIndex: 2,
    hint: '太阳是绝对的重量级老大，八大行星加起来连 1% 都不到！',
    explanation: '太阳占太阳系总质量的 99.86%，靠强大的引力牢牢牵引着八大行星绕它运转。',
  },
  {
    id: 'cq_m7',
    tier: 'medium',
    kind: 'planets',
    focusBodyId: 'jupiter',
    prompt: '木星表面那个刮了数百年、比整个地球还要大的「大红斑」，其实是什么？',
    options: ['一座超级火山', '一个巨型反气旋超级风暴', '一片红色海洋', '撞上去的陨石'],
    correctIndex: 1,
    hint: '木星是气态巨行星没有固体地面，大红斑是一场持续几百年的超级大台风！',
    explanation: '木星大红斑是一个巨大的高压风暴旋涡，宽度足以吞下整个地球！',
  },
  {
    id: 'cq_m8',
    tier: 'medium',
    kind: 'planets',
    focusBodyId: 'mars',
    prompt: '太阳系著名的「小行星带」位于哪两颗行星的轨道之间？',
    options: ['水星和金星之间', '地球和火星之间', '火星和木星之间', '土星和天王星之间'],
    correctIndex: 2,
    hint: '它正好隔开了内圈 4 颗岩石行星和外圈 4 颗巨行星！',
    explanation: '主小行星带位于火星与木星轨道之间，分布着数百万颗大小不一的小行星。',
  },
  {
    id: 'cq_m9',
    tier: 'medium',
    kind: 'extremes',
    focusBodyId: 'venus',
    prompt: '八大行星中，哪一颗「自东向西倒着自转」，站在上面会看到太阳从西边升起？',
    options: ['水星', '金星', '火星', '木星'],
    correctIndex: 1,
    hint: '它是地球的“姐妹星”，不仅最热，而且一天（243天）比一年（225天）还长！',
    explanation: '金星是唯一显著逆向自转的大行星，在金星上太阳西升东落！',
  },

  // ================= MASTER (黑洞大师 · 8题) =================
  {
    id: 'cq_h1',
    tier: 'master',
    kind: 'extremes',
    focusBodyId: 'saturn',
    prompt: '如果宇宙里有一个无限大的超级泳池，八大行星中唯一能「浮在水面上」的是哪一颗？',
    options: ['水星', '土星', '地球', '木星'],
    correctIndex: 1,
    hint: '它的平均密度只有 0.69 g/cm³，比水的密度（1.0 g/cm³）还要轻！',
    explanation: '土星是太阳系平均密度最低的行星（0.69 g/cm³ < 水的 1.0 g/cm³），理论上可以浮在水上！',
  },
  {
    id: 'cq_h2',
    tier: 'master',
    kind: 'extremes',
    focusBodyId: 'jupiter',
    prompt: '别看它体积最大，它却是八大行星中「自转最快」的（不到 10 小时就转一圈！），它是？',
    options: ['水星', '木星', '地球', '火星'],
    correctIndex: 1,
    hint: '它自转一圈只要 9 小时 55 分钟，超快自转把它甩成了微微扁平的椭球！',
    explanation: '木星虽然个头最大，但自转最快，一天仅约 9 小时 55 分钟！',
  },
  {
    id: 'cq_h3',
    tier: 'master',
    kind: 'blackhole',
    prompt: '坐镇在我们银河系正中心、质量约 400 万倍太阳的超大质量黑洞叫什么名字？',
    options: ['人马座 A*（Sagittarius A*）', '猎户座星云', '北极星', '哈雷彗星'],
    correctIndex: 0,
    hint: '它位于人马座方向，名字后面带有一个星号 `*`！',
    explanation: '银河系中心的超大质量黑洞叫「人马座 A*」，2022 年科学家还公布了它的直接成像照片！',
  },
  {
    id: 'cq_h4',
    tier: 'master',
    kind: 'blackhole',
    prompt: '黑洞外围有一道神奇边界，任何物质和光线只要跨过它就再也无法逃出，这道边界叫？',
    options: ['晨昏线', '事件视界（Event Horizon）', '大气层', '小行星带'],
    correctIndex: 1,
    hint: '意思是“过了这条界限，里面发生的任何事件外界都看不见了”！',
    explanation: '事件视界是黑洞的“不归边界”，光也无法从事件视界内部逃逸到宇宙空间。',
  },
  {
    id: 'cq_h5',
    tier: 'master',
    kind: 'galaxy',
    focusBodyId: 'sun',
    prompt: '真空光速约每秒 30 万公里，太阳距离地球约 1.5 亿公里，阳光从太阳飞到地球大约需要多久？',
    options: ['瞬间 0 秒到达', '约 8 秒', '约 8 分 20 秒', '约 1 天'],
    correctIndex: 2,
    hint: '算一算：150,000,000 ÷ 300,000 = 500 秒，500 秒等于几分几秒？',
    explanation: '1.5 亿 ÷ 30 万 = 500 秒 = 8 分 20 秒！我们此刻看到的太阳，其实是 8 分多钟前的太阳！',
  },
  {
    id: 'cq_h6',
    tier: 'master',
    kind: 'planets',
    focusBodyId: 'neptune',
    prompt: '哪一颗行星是人类历史上第一颗先通过「数学公式计算预言位置」，再用望远镜找到的“笔尖上的行星”？',
    options: ['水星', '土星', '海王星', '火星'],
    correctIndex: 2,
    hint: '1846 年科学家发现天王星轨道有异常摆动，靠数学算出了这颗第八颗行星的位置！',
    explanation: '海王星被称为“笔尖上发现的行星”，是数学与天文学完美结合的伟大奇迹！',
  },
  {
    id: 'cq_h7',
    tier: 'master',
    kind: 'galaxy',
    prompt: '距离我们银河系最近的大型螺旋星系邻居（约 254 万光年外）是？',
    options: ['仙女座星系', '太阳系', '猎户座旋臂', '柯伊伯带'],
    correctIndex: 0,
    hint: '它的名字像童话里的美丽仙女，大约 45 亿年后它还会与银河系缓缓融合！',
    explanation: '仙女座星系（M31）是距离银河系最近的大型螺旋星系，包含约 1 万亿颗恒星！',
  },
  {
    id: 'cq_h8',
    tier: 'master',
    kind: 'extremes',
    focusBodyId: 'jupiter',
    prompt: '太阳系中体积「最大的卫星」甚至比水星还要大！它是木星的哪颗卫星？',
    options: ['月球', '木卫三（盖尼米得）', '火卫一', '国际空间站'],
    correctIndex: 1,
    hint: '它是伽利略发现的四颗木星大卫星中的老大，直径 5,268 公里，大于水星的 4,879 公里！',
    explanation: '木卫三（Ganymede）直径 5,268 公里，是太阳系最大卫星，也是唯一拥有自己磁场的卫星！',
  },
];

export interface CosmosQuizRecord {
  questionId: string;
  selectedIndex: number;
  isCorrect: boolean;
  elapsedMs: number;
  pointsEarned: number;
}

export interface CosmosQuizSession {
  mode: CosmosQuizMode;
  tier: CosmosQuizTier;
  isReviewRound: boolean;
  questions: CosmosQuestion[];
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
  results: CosmosQuizRecord[];
}

export interface CosmosQuizStatsRecord {
  id: 'cosmos_extremes';
  totalCorrect: number;
  totalAnswered: number;
  bestScores: Record<CosmosQuizTier, number>;
  bestRanks: Record<CosmosQuizTier, RankGrade | null>;
  wrongQuestionIds: string[];
  activeSession: CosmosQuizSession | null;
  updatedAt: number;
}

export function createDefaultCosmosQuizStats(): CosmosQuizStatsRecord {
  return {
    id: 'cosmos_extremes',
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

export function generateCosmosQuizSession(params: {
  mode: CosmosQuizMode;
  tier: CosmosQuizTier;
  reviewIds?: readonly string[];
}): CosmosQuizSession {
  const cfg = COSMOS_QUIZ_TIER_MAP[params.tier];
  let questions: CosmosQuestion[];
  let isReviewRound = false;

  if (params.reviewIds && params.reviewIds.length > 0) {
    const idSet = new Set(params.reviewIds);
    const matched = COSMOS_QUESTION_BANK.filter((q) => idSet.has(q.id));
    if (matched.length > 0) {
      questions = shuffle(matched).slice(0, 10);
      isReviewRound = true;
    } else {
      questions = pickCosmosQuestions(params.tier, params.mode);
    }
  } else {
    questions = pickCosmosQuestions(params.tier, params.mode);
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

function pickCosmosQuestions(tier: CosmosQuizTier, mode: CosmosQuizMode): CosmosQuestion[] {
  const cfg = COSMOS_QUIZ_TIER_MAP[tier];
  const count = mode === 'competition' ? cfg.competitionCount : cfg.trainingCount;
  const primary = shuffle(COSMOS_QUESTION_BANK.filter((q) => q.tier === tier));
  if (primary.length >= count) {
    return primary.slice(0, count);
  }
  const others = shuffle(COSMOS_QUESTION_BANK.filter((q) => q.tier !== tier));
  return [...primary, ...others].slice(0, count);
}

export function scoreCosmosQuizAnswer(params: {
  tier: CosmosQuizTier;
  mode: CosmosQuizMode;
  isCorrect: boolean;
  elapsedMs: number;
  comboAfter: number;
  usedHint: boolean;
}): number {
  if (!params.isCorrect) return 0;
  const cfg = COSMOS_QUIZ_TIER_MAP[params.tier];
  const speedRatio = Math.max(0, 1 - params.elapsedMs / 15_000);
  const speedBonus =
    params.mode === 'competition' ? Math.round(cfg.basePoints * 0.45 * speedRatio) : 0;
  const comboBonus = Math.min(100, Math.max(0, params.comboAfter - 1) * 15);
  const mult = params.usedHint ? 0.7 : 1;
  return Math.round((cfg.basePoints + speedBonus + comboBonus) * mult);
}

export function gradeCosmosQuiz(
  results: readonly CosmosQuizRecord[],
  total: number,
): { stars: number; rank: RankGrade } {
  const correct = results.filter((r) => r.isCorrect).length;
  const acc = correct / Math.max(1, total);
  const stars = acc >= 0.9 ? 3 : acc >= 0.65 ? 2 : correct > 0 ? 1 : 0;
  const rank: RankGrade = acc >= 0.95 ? 'S' : acc >= 0.8 ? 'A' : acc >= 0.55 ? 'B' : 'C';
  return { stars, rank };
}
