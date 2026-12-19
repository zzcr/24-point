import type { ControlIconId } from '@/components/common/ControlIconSvg.vue';

export interface SolarBody {
  id: string;
  order: number;
  name: string;
  enName: string;
  icon: ControlIconId;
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
  /** 视觉轨道半径比例 0..1 */
  orbitRadiusFactor: number;
  /** 相对公转角速度 */
  orbitSpeed: number;
  visualRadius: number;
  summary: string;
  kidMetaphor: string;
  mathFunFact: string;
}

export interface DeepSpaceTopic {
  id: string;
  icon: ControlIconId;
  badge: string;
  title: string;
  scaleText: string;
  accent: string;
  summary: string;
  highlights: readonly string[];
  funFact: string;
}

/** 太阳及八大行星科普数据 */
export const SOLAR_BODIES: readonly SolarBody[] = [
  {
    id: 'sun',
    order: 0,
    name: '太阳',
    enName: 'Sun',
    icon: 'sun',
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
    icon: 'planet',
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
    icon: 'planet',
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
    icon: 'globe',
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
    icon: 'planet',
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
    icon: 'planet',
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
    icon: 'planet',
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
    icon: 'planet',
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
    icon: 'planet',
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

/** 深空百科主题卡片数据 */
export const DEEP_SPACE_TOPICS: readonly DeepSpaceTopic[] = [
  {
    id: 'solar_system',
    icon: 'sun',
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
    icon: 'galaxy',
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
    icon: 'black-hole',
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
    icon: 'sparkle',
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

export function getSolarBodyById(id: string): SolarBody {
  return SOLAR_BODIES.find((b) => b.id === id) ?? SOLAR_BODIES[6]!;
}
