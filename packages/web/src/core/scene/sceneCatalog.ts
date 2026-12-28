/**
 * 场景目录：全站统一的「星空世界观」场景层数据。
 * 学科详情、生活小剧场、答题舞台与小游戏共用同一批场景，
 * 让学习与游戏发生在同一个世界里。素材与台词均为原创。
 */

export type SceneId =
  | 'math-orbit'
  | 'chinese-study'
  | 'english-town'
  | 'geography-mountains'
  | 'history-gate'
  | 'chemistry-lab'
  | 'biology-forest'
  | 'cosmos'
  | 'arcade-plaza';

export interface SceneProp {
  id: string;
  label: string;
  /** 点中道具时星芽的反应台词（原创）。 */
  reaction: string;
}

export interface SceneDef {
  id: SceneId;
  /** 场景名，如「化学实验室」。 */
  name: string;
  /** 任务条文案：进到这个场景要做什么。 */
  task: string;
  /** 场景主强调色（语义变量名，不含 var()）。 */
  accentVar: string;
  props: readonly [SceneProp, SceneProp, SceneProp];
}

export const SCENE_CATALOG: Record<SceneId, SceneDef> = {
  'math-orbit': {
    id: 'math-orbit',
    name: '数学星轨站',
    task: '沿着星轨数一数，数字会排好队',
    accentVar: '--accent-cyan',
    props: [
      { id: 'planet', label: '小行星', reaction: '这颗小行星绕一圈，正好数到十！' },
      { id: 'orbit', label: '星轨', reaction: '星轨像数轴，往前走数字变大啦。' },
      { id: 'telescope', label: '望远镜', reaction: '望远镜里，星星排成了乘法表。' },
    ],
  },
  'chinese-study': {
    id: 'chinese-study',
    name: '语文书房',
    task: '在书房里读一读，好词好句自己来',
    accentVar: '--accent-orange',
    props: [
      { id: 'lamp', label: '台灯', reaction: '灯亮啦，先读题目，再选答案。' },
      { id: 'books', label: '书架', reaction: '这本书里藏着今天的好词。' },
      { id: 'scroll', label: '卷轴', reaction: '卷轴展开，故事开始啦。' },
    ],
  },
  'english-town': {
    id: 'english-town',
    name: '英语小镇',
    task: '走进小镇，和邻居打个招呼吧',
    accentVar: '--accent-pink',
    props: [
      { id: 'house', label: '小房子', reaction: 'Hello! 这是小镇的第一户人家。' },
      { id: 'sign', label: '路牌', reaction: '路牌上写着：Welcome!' },
      { id: 'bus', label: '小巴士', reaction: '巴士到站啦，下一站是学校。' },
    ],
  },
  'geography-mountains': {
    id: 'geography-mountains',
    name: '地理山川',
    task: '翻过山、跨过河，看看大地长什么样',
    accentVar: '--accent-emerald',
    props: [
      { id: 'peak', label: '雪山', reaction: '山顶有雪，山脚却开着花。' },
      { id: 'river', label: '河流', reaction: '河水一路向东，流进大海。' },
      { id: 'compass', label: '指南针', reaction: '指针朝北，方向不会迷路。' },
    ],
  },
  'history-gate': {
    id: 'history-gate',
    name: '历史城楼',
    task: '登上城楼，看朝代一个个走过',
    accentVar: '--accent-gold',
    props: [
      { id: 'gate', label: '城门', reaction: '城门打开，故事从这里开始。' },
      { id: 'lantern', label: '灯笼', reaction: '灯笼亮起，夜市开张啦。' },
      { id: 'banner', label: '旗帜', reaction: '旗帜飘扬，这是朝代的标记。' },
    ],
  },
  'chemistry-lab': {
    id: 'chemistry-lab',
    name: '化学实验室',
    task: '把试剂倒进烧杯，看它变出什么',
    accentVar: '--accent-purple',
    props: [
      { id: 'flask', label: '烧杯', reaction: '烧杯里咕嘟咕嘟，反应开始啦！' },
      { id: 'tube', label: '试管', reaction: '试管里的液体变颜色啦。' },
      { id: 'lamp', label: '酒精灯', reaction: '小火苗加热，要小心慢慢来。' },
    ],
  },
  'biology-forest': {
    id: 'biology-forest',
    name: '生物森林',
    task: '走进森林，观察植物和动物朋友',
    accentVar: '--accent-emerald',
    props: [
      { id: 'tree', label: '大树', reaction: '大树在用叶子做饭，叫光合作用。' },
      { id: 'mushroom', label: '蘑菇', reaction: '蘑菇不是植物，它是真菌哦。' },
      { id: 'butterfly', label: '蝴蝶', reaction: '蝴蝶翅膀上的花纹能保护自己。' },
    ],
  },
  cosmos: {
    id: 'cosmos',
    name: '宇宙空间站',
    task: '飘在太空里，数数行星和恒星',
    accentVar: '--accent-cyan',
    props: [
      { id: 'planet', label: '行星', reaction: '这颗行星绕着恒星转圈圈。' },
      { id: 'rocket', label: '火箭', reaction: '火箭出发，去看看更远的星星！' },
      { id: 'star', label: '恒星', reaction: '恒星自己会发光发热。' },
    ],
  },
  'arcade-plaza': {
    id: 'arcade-plaza',
    name: '星芽广场',
    task: '广场上每个摊位，都是一场小挑战',
    accentVar: '--accent-gold',
    props: [
      { id: 'ferris', label: '摩天轮', reaction: '摩天轮转一圈，脑筋也转起来啦。' },
      { id: 'stall', label: '游戏摊', reaction: '选一个摊位，开始挑战吧！' },
      { id: 'balloon', label: '气球', reaction: '气球飞高高，分数也飞高高。' },
    ],
  },
};

/** 学科代码 → 场景。未知学科回退星芽广场，永不白屏。 */
const SUBJECT_SCENE: Record<string, SceneId> = {
  math: 'math-orbit',
  chinese: 'chinese-study',
  english: 'english-town',
  geography: 'geography-mountains',
  history: 'history-gate',
  chemistry: 'chemistry-lab',
  biology: 'biology-forest',
};

export function sceneForSubject(subjectCode: string): SceneDef {
  return SCENE_CATALOG[SUBJECT_SCENE[subjectCode] ?? 'arcade-plaza'];
}

export function sceneById(id: SceneId): SceneDef {
  return SCENE_CATALOG[id];
}
