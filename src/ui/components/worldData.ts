export type WorldCategory = 'all' | 'peaks' | 'water' | 'land' | 'china';

export interface WorldExtremeItem {
  id: string;
  category: Exclude<WorldCategory, 'all' | 'china'>;
  isChinaRelated: boolean;
  icon: string;
  badge: string;
  title: string;
  metric: string;
  location: string;
  lat: number;
  lon: number;
  image: string;
  imageCaption: string;
  accent: string;
  summary: string;
  kidMetaphor: string;
  mathFunFact: string;
}

export interface VerticalMilestone {
  id: string;
  meters: number;
  icon: string;
  name: string;
  location: string;
  color: string;
  desc: string;
  mathCompare: string;
}

export interface ComparisonGroup {
  id: 'peaks' | 'rivers' | 'oceans';
  title: string;
  unit: string;
  items: readonly {
    name: string;
    value: number;
    label: string;
    color: string;
    highlight?: boolean;
  }[];
}

export interface WorldQuizQuestion {
  id: string;
  question: string;
  options: readonly string[];
  correctIndex: number;
  explanation: string;
}

export const WORLD_EXTREMES: readonly WorldExtremeItem[] = [
  {
    id: 'everest',
    category: 'peaks',
    isChinaRelated: true,
    icon: '🏔️',
    badge: '世界最高峰',
    title: '珠穆朗玛峰',
    metric: '海拔 8,848.86 米',
    location: '中国西藏与尼泊尔交界 · 喜马拉雅山脉',
    lat: 27.99,
    lon: 86.93,
    image: './images/world/everest.jpg',
    imageCaption: '喜马拉雅雪山之巅 · 日出金色云海中的珠穆朗玛峰',
    accent: '#38bdf8',
    summary: '地球上海拔最高的山峰，藏语意为“大地之母”，终年积雪、云雾缭绕。',
    kidMetaphor: '大约相当于把将近 3,000 层楼一层层叠起来，云朵都在半山腰飘动！',
    mathFunFact: '珠峰比深圳梧桐山（944 米）高出整整 9 倍多！而且它每年还在悄悄长高约 4 毫米。',
  },
  {
    id: 'mariana',
    category: 'water',
    isChinaRelated: false,
    icon: '🌊',
    badge: '地球最深点',
    title: '马里亚纳海沟',
    metric: '水深 −10,984 米',
    location: '西太平洋 · 挑战者深渊',
    lat: 11.37,
    lon: 142.59,
    image: './images/world/mariana.jpg',
    imageCaption: '万米深海世界 · 海底黑烟囱热液喷口奇观',
    accent: '#6366f1',
    summary: '地球海洋最深的地方，漆黑寒冷、水压极高，我国「奋斗者」号载人潜水器曾成功坐底万米深渊！',
    kidMetaphor: '把整座珠穆朗玛峰放进海沟里，山顶上面还能再盖 2,100 多米的海水！',
    mathFunFact: '从海沟底部到珠峰峰顶，地球表面最大高低落差接近 20 公里（19,833 米）！',
  },
  {
    id: 'dead_sea',
    category: 'peaks',
    isChinaRelated: false,
    icon: '🧂',
    badge: '陆地最低点',
    title: '死海',
    metric: '海拔 −430 米',
    location: '亚洲西部 · 约旦与以色列交界',
    lat: 31.56,
    lon: 35.47,
    image: './images/world/dead_sea.jpg',
    imageCaption: '碧蓝湖水与雪白结晶盐岸 · 地球陆地最低洼处死海',
    accent: '#06b6d4',
    summary: '其实它是一个咸水湖，湖面比海平面低 430 米，是地球陆地表面的最低洼处。',
    kidMetaphor: '死海的盐分比普通海水高近 10 倍，不会游泳的小朋友躺在上面也能轻松浮起来看漫画！',
    mathFunFact: '普通海水含盐约 3.5%，死海高达 34%——大约 1 公斤死海湖水里就能晒出 340 克盐！',
  },
  {
    id: 'pacific',
    category: 'water',
    isChinaRelated: true,
    icon: '🐋',
    badge: '最大最深大洋',
    title: '太平洋',
    metric: '面积约 1.65 亿 km²',
    location: '亚洲、大洋洲与美洲之间',
    lat: 2.0,
    lon: -155.0,
    image: './images/world/pacific.jpg',
    imageCaption: '一望无际的蔚蓝太平洋与翡翠珊瑚环礁',
    accent: '#0ea5e9',
    summary: '地球四大洋中的超级巨无霸，面积占整个地球表面的将近三分之一，平均水深约 4,000 米。',
    kidMetaphor: '把地球上所有七大洲的陆地全拼在一起，依然放得进太平洋里，还空出一大块！',
    mathFunFact: '太平洋大约相当于 17 个中国那么大，储水量占了全球海洋总水量的一半！',
  },
  {
    id: 'nile',
    category: 'water',
    isChinaRelated: false,
    icon: '🏞️',
    badge: '世界最长河流',
    title: '尼罗河',
    metric: '全长约 6,650 公里',
    location: '非洲东北部（流经 11 个国家）',
    lat: 25.7,
    lon: 32.6,
    image: './images/world/nile.jpg',
    imageCaption: '非洲母亲河 · 椰林掩映的尼罗河风光',
    accent: '#10b981',
    summary: '一条自南向北流淌的神奇大河，穿越撒哈拉沙漠汇入地中海，孕育了古老的金字塔文明。',
    kidMetaphor: '如果乘坐每小时 300 公里的高铁沿着尼罗河飞奔，不停歇也要开 22 个多小时！',
    mathFunFact: '6,650 公里大约等于绕标准 400 米学校操场跑 16,625 圈！',
  },
  {
    id: 'amazon',
    category: 'water',
    isChinaRelated: false,
    icon: '🌳',
    badge: '水量最大河流',
    title: '亚马逊河',
    metric: '每秒流量 20.9 万 m³',
    location: '南美洲 · 亚马逊热带雨林',
    lat: -3.1,
    lon: -60.0,
    image: './images/world/amazon.jpg',
    imageCaption: '卫星俯瞰蜿蜒穿越绿海的南美亚马逊河',
    accent: '#22c55e',
    summary: '虽然长度排世界第二（约 6,400 公里），但它的河水流量稳居全球第一，占全球入海河水的 1/5！',
    kidMetaphor: '每过短短 1 秒钟，亚马逊河奔涌入海的水就能瞬间灌满 83 个标准奥运游泳池！',
    mathFunFact: '它每秒的水量大约是长江的 6 倍多、黄河的 100 倍以上！',
  },
  {
    id: 'yangtze',
    category: 'water',
    isChinaRelated: true,
    icon: '🐉',
    badge: '亚洲第一长河',
    title: '长江',
    metric: '全长约 6,300 公里',
    location: '中国（青海发源 → 上海入东海）',
    lat: 30.8,
    lon: 111.0,
    image: './images/world/yangtze.jpg',
    imageCaption: '暮色苍茫、波澜壮阔的中国长江画卷',
    accent: '#34d399',
    summary: '中国第一、世界第三长河，从青藏高原雪山奔腾而下，横穿中国 11 个省区市，滋养了亿万中华儿女。',
    kidMetaphor: '它就像一条银色巨龙横卧在中华大地上，跨越了高山、峡谷和平原。',
    mathFunFact: '长江干流落差高达 5,400 多米，因此建成了世界最大的水电站——三峡工程！',
  },
  {
    id: 'qinghai_tibet',
    category: 'peaks',
    isChinaRelated: true,
    icon: '🗻',
    badge: '世界最高高原',
    title: '青藏高原',
    metric: '平均海拔 4,000+ 米',
    location: '中国西南部 · 世界屋脊',
    lat: 32.5,
    lon: 90.0,
    image: './images/world/qinghai_tibet.jpg',
    imageCaption: '世界屋脊青藏高原 · 雪山映照着湛蓝高原圣湖',
    accent: '#a78bfa',
    summary: '面积约 250 万平方公里，是地球上海拔最高的大高原，被誉为「世界屋脊」和「亚洲水塔」。',
    kidMetaphor: '站在青藏高原的平地上，就已经比中国东部绝大多数高山的峰顶还要高啦！',
    mathFunFact: '长江、黄河、澜沧江、雅鲁藏布江等亚洲大河全都发源于这片雪域高原。',
  },
  {
    id: 'sahara',
    category: 'land',
    isChinaRelated: false,
    icon: '🏜️',
    badge: '最大热带沙漠',
    title: '撒哈拉沙漠',
    metric: '面积约 920 万 km²',
    location: '非洲北部',
    lat: 23.4,
    lon: 10.0,
    image: './images/world/sahara.jpg',
    imageCaption: '金色波浪般的撒哈拉大沙漠沙丘实景',
    accent: '#f59e0b',
    summary: '地球上面积最大的热带沙漠，连绵的金色沙丘在太空中都能一眼看到，昼夜温差非常大。',
    kidMetaphor: '撒哈拉沙漠大到几乎可以装下整个中国，白天沙面能热到 70°C，夜晚却可能接近 0°C！',
    mathFunFact: '920 万 km² 约占整个非洲大陆总面积的 30%（接近三分之一）。',
  },
  {
    id: 'baikal',
    category: 'water',
    isChinaRelated: false,
    icon: '💧',
    badge: '世界最深淡水湖',
    title: '贝加尔湖',
    metric: '最深 1,642 米',
    location: '俄罗斯西伯利亚南部',
    lat: 53.5,
    lon: 108.2,
    image: './images/world/baikal.jpg',
    imageCaption: '西伯利亚明珠 · 贝加尔湖奥尔洪岛清澈碧波',
    accent: '#3b82f6',
    summary: '地球上最古老、最深的淡水湖，湖水清澈见底，冬天会结出晶莹剔透的蓝色气泡冰！',
    kidMetaphor: '虽然面积不算最大，但因为超级深，它装下了全世界地表液态淡水的五分之一！',
    mathFunFact: '如果只喝贝加尔湖的淡水，足够全世界 80 亿人喝上几十年！',
  },
  {
    id: 'greenland',
    category: 'land',
    isChinaRelated: false,
    icon: '🧊',
    badge: '世界最大岛屿',
    title: '格陵兰岛',
    metric: '面积约 216 万 km²',
    location: '北美洲东北部 · 北冰洋与大西洋之间',
    lat: 70.5,
    lon: -42.6,
    image: './images/world/greenland.jpg',
    imageCaption: '格陵兰伊卢利萨特冰峡湾 · 漂浮的巨型蓝白冰山',
    accent: '#60a5fa',
    summary: '地球上面积最大的岛屿（澳大利亚因为太大被归类为大陆），全岛约 80% 覆盖着厚厚的冰盖。',
    kidMetaphor: '面积大约相当于 60 个台湾岛，虽然英文名字叫“绿地”，其实到处都是冰雪与极光！',
    mathFunFact: '岛上冰盖最厚的地方超过 3,000 米，相当于 1,000 层楼那么厚的冰！',
  },
  {
    id: 'angel_falls',
    category: 'land',
    isChinaRelated: false,
    icon: '🌈',
    badge: '落差最大瀑布',
    title: '安赫尔瀑布（天使瀑布）',
    metric: '落差 979 米',
    location: '南美洲 · 委内瑞拉',
    lat: 5.97,
    lon: -62.54,
    image: './images/world/angel_falls.jpg',
    imageCaption: '从近千米绝壁飞流直下的委内瑞拉安赫尔瀑布',
    accent: '#ec4899',
    summary: '世界落差第一大瀑布，河水从云雾缭绕的平顶山崖顶飞泻而下，如银河落九天。',
    kidMetaphor: '落差接近 1 公里！水还没落到谷底就被风吹散成满天细雨和绚丽彩虹！',
    mathFunFact: '它比著名的黄果树瀑布（77.8 米）高出 12 倍多，比深圳平安金融中心（599 米）还要高！',
  },
];

export const VERTICAL_MILESTONES: readonly VerticalMilestone[] = [
  {
    id: 'plane',
    meters: 10000,
    icon: '✈️',
    name: '客机巡航高度',
    location: '对流层顶部 · 万米高空',
    color: '#7dd3fc',
    desc: '大型客机常在约 10,000 米高空飞行，这里气流平稳、万里无云，窗外气温低至 −50°C！',
    mathCompare: '比珠穆朗玛峰峰顶还高出约 1,150 米。',
  },
  {
    id: 'everest_v',
    meters: 8849,
    icon: '🏔️',
    name: '珠穆朗玛峰（最高点）',
    location: '中国西藏 / 尼泊尔',
    color: '#38bdf8',
    desc: '地球最高山峰！峰顶空气含氧量只有海平面的约 1/3，登山队员需要背着氧气瓶攀登。',
    mathCompare: '约等于 2,950 层住宅楼叠在一起的高度！',
  },
  {
    id: 'burj',
    meters: 828,
    icon: '🏙️',
    name: '哈利法塔（世界最高楼）',
    location: '阿联酋 · 迪拜',
    color: '#fbbf24',
    desc: '人类建造的最高摩天大楼，共有 163 层；中国最高楼上海中心大厦高 632 米，深圳平安金融中心高 599 米。',
    mathCompare: '大约需要 10.7 座哈利法塔叠起来，才够得着珠穆朗玛峰！',
  },
  {
    id: 'sealevel',
    meters: 0,
    icon: '🏖️',
    name: '海平面（0 米基准）',
    location: '全球海岸线',
    color: '#34d399',
    desc: '地理学家把海平面定为「海拔 0 米」：比它高记为正数（+），比它低记为负数（−）！',
    mathCompare: '深圳大部分市区就在海平面以上 5~30 米的温暖沿海平原上。',
  },
  {
    id: 'deadsea_v',
    meters: -430,
    icon: '🧂',
    name: '死海（陆地最低点）',
    location: '西亚 · 约旦河谷',
    color: '#2dd4bf',
    desc: '陆地上最低的地方！因为湖水超咸浮力极大，人可以像树叶一样轻松漂浮在水面上。',
    mathCompare: '比海平面低 430 米，约等于地下 140 层楼深。',
  },
  {
    id: 'whale',
    meters: -2200,
    icon: '🐋',
    name: '抹香鲸深潜区',
    location: '深海暗黑带',
    color: '#60a5fa',
    desc: '水深超过 1,000 米后阳光完全消失，抹香鲸屏住呼吸能潜到 2,000 多米深处捕食大王乌贼！',
    mathCompare: '水下 2,200 米深，已经比贝加尔湖（1,642 米）还要深啦！',
  },
  {
    id: 'mariana_v',
    meters: -10984,
    icon: '🦑',
    name: '马里亚纳海沟（最深点）',
    location: '西太平洋 · 挑战者深渊',
    color: '#818cf8',
    desc: '地球最深的海底峡谷！水压高达 1,100 个大气压，2020 年中国「奋斗者」号成功潜至 10,909 米深海！',
    mathCompare: '把整座 8,849 米的珠峰放进去，离海面还差 2,135 米！',
  },
];

export const COMPARISON_GROUPS: readonly ComparisonGroup[] = [
  {
    id: 'peaks',
    title: '🏔️ 高山海拔大 PK',
    unit: '米',
    items: [
      { name: '🏔️ 珠穆朗玛峰（世界第一）', value: 8849, label: '8,849 m', color: '#38bdf8', highlight: true },
      { name: '⛰️ 乔戈里峰 K2（世界第二）', value: 8611, label: '8,611 m', color: '#60a5fa' },
      { name: '🦁 乞力马扎罗山（非洲第一）', value: 5895, label: '5,895 m', color: '#fbbf24' },
      { name: '🗻 泰山（五岳之首）', value: 1545, label: '1,545 m', color: '#34d399' },
      { name: '🌿 深圳梧桐山（鹏城第一峰）', value: 944, label: '944 m', color: '#f472b6' },
    ],
  },
  {
    id: 'rivers',
    title: '🏞️ 大江大河长度大 PK',
    unit: '公里',
    items: [
      { name: '🐫 尼罗河（世界第一长河）', value: 6650, label: '6,650 km', color: '#10b981', highlight: true },
      { name: '🦜 亚马逊河（水量第一）', value: 6400, label: '6,400 km', color: '#22c55e' },
      { name: '🐉 长江（中国与亚洲第一）', value: 6300, label: '6,300 km', color: '#38bdf8', highlight: true },
      { name: '🌾 黄河（中华母亲河）', value: 5464, label: '5,464 km', color: '#f59e0b' },
      { name: '⛵ 珠江（华南大河）', value: 2320, label: '2,320 km', color: '#a78bfa' },
    ],
  },
  {
    id: 'oceans',
    title: '🌊 四大洋面积大比拼',
    unit: '万 km²',
    items: [
      { name: '🐋 太平洋（面积第一）', value: 16525, label: '1.65 亿 km²', color: '#0ea5e9', highlight: true },
      { name: '🚢 大西洋（面积第二）', value: 8513, label: '0.85 亿 km²', color: '#38bdf8' },
      { name: '🌴 印度洋（热带大洋）', value: 7056, label: '0.71 亿 km²', color: '#2dd4bf' },
      { name: '🐻‍❄️ 北冰洋（最小最冷）', value: 1556, label: '0.16 亿 km²', color: '#93c5fd' },
    ],
  },
];

export const WORLD_QUIZ: readonly WorldQuizQuestion[] = [
  {
    id: 'wq_depth',
    question: '1. 如果把世界最高峰珠穆朗玛峰放进马里亚纳海沟，峰顶会露出海面吗？',
    options: [
      'A. 会露出海面 2000 多米',
      'B. 不会！峰顶距离海面还差 2100 多米',
      'C. 刚好和海平面齐平',
    ],
    correctIndex: 1,
    explanation: '答对啦！马里亚纳海沟深约 10,984 米，珠峰高 8,848.86 米，10984 − 8849 ≈ 2135 米，珠峰会完全被海水淹没！',
  },
  {
    id: 'wq_deadsea',
    question: '2. 为什么不会游泳的小朋友在「死海」里也能浮起来？',
    options: [
      'A. 因为死海非常浅',
      'B. 因为死海湖水含盐量极高、密度大，浮力特别强',
      'C. 因为死海下面有喷泉往上吹',
    ],
    correctIndex: 1,
    explanation: '聪明！死海含盐量高达约 34%，是普通海水的近 10 倍，超强的浮力让人可以轻松漂浮！',
  },
  {
    id: 'wq_ocean',
    question: '3. 地球四大洋中，哪一个大洋的面积比地球上所有陆地加起来还要大？',
    options: ['A. 大西洋', 'B. 印度洋', 'C. 太平洋'],
    correctIndex: 2,
    explanation: '太棒了！太平洋面积约 1.65 亿平方公里，而全球七大洲陆地总面积约 1.49 亿平方公里，太平洋真的超大！',
  },
  {
    id: 'wq_river',
    question: '4. 世界上「水量最大」的河流，以及「亚洲第一长河」分别是？',
    options: [
      'A. 亚马逊河 和 长江',
      'B. 尼罗河 和 黄河',
      'C. 长江 和 珠江',
    ],
    correctIndex: 0,
    explanation: '完全正确！南美洲的亚马逊河流量世界第一，我们中国的长江全长约 6,300 公里，是亚洲第一长河！',
  },
];
