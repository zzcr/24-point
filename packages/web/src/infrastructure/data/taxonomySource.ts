import type { BankId, QuizQuestion, SubjectWithModules } from '@starsprout/shared';
import { currentDataMode } from '@/core/account/guest';
import { loadQuizBank } from './quizBankSource';

const API_BASE = '/api';

/**
 * 轻量首屏分类树（不含任何题目正文，避免把大题库 chunk 打进首页首屏）。
 * mock 模式直接使用；api 模式拉取 /api/taxonomy，失败时回退本表。
 */
const STATIC_TAXONOMY: readonly SubjectWithModules[] = [
  {
    id: 'sub_math',
    code: 'math',
    name: '数学',
    description: '速算 24 点与思维动画馆，锻炼数感、运算与逻辑推理',
    icon: 'math24',
    colorToken: '--module-math24-accent',
    sortOrder: 1,
    enabled: true,
    gradeMin: 1,
    gradeMax: 9,
    questionCount: 0,
    modules: [
      {
        id: 'mod_math24',
        subjectCode: 'math',
        code: 'math24',
        name: '速算 24 点',
        kind: 'interactive_app',
        bankId: null,
        routePath: '/math24',
        description: '5 档难度星球 · 能量合成 24 与每日一题',
        sortOrder: 1,
        enabled: true,
        gradeBands: ['low', 'mid', 'high', 'junior'],
        questionCount: 0,
      },
      {
        id: 'mod_puzzles',
        subjectCode: 'math',
        code: 'puzzles',
        name: '思维动画馆',
        kind: 'interactive_app',
        bankId: null,
        routePath: '/puzzles',
        description: '经典思维题型 · 交互动画讲解与变式练习',
        sortOrder: 2,
        enabled: true,
        gradeBands: ['low', 'mid', 'high', 'junior'],
        questionCount: 0,
      },
    ],
  },
  {
    id: 'sub_chinese',
    code: 'chinese',
    name: '语文',
    description: '字词积累、古诗名句与阅读表达，打牢母语素养',
    icon: 'chinese',
    colorToken: '--module-chinese-accent',
    sortOrder: 2,
    enabled: true,
    gradeMin: 1,
    gradeMax: 9,
    questionCount: 60,
    modules: [
      {
        id: 'mod_chinese_quiz',
        subjectCode: 'chinese',
        code: 'chinese',
        name: '语文精练',
        kind: 'quiz_bank',
        bankId: 'chinese',
        routePath: '/subjects/chinese',
        description: '字词辨析、古诗名句、成语典故与阅读理解',
        sortOrder: 1,
        enabled: true,
        gradeBands: ['low', 'mid', 'high', 'junior'],
        questionCount: 60,
      },
    ],
  },
  {
    id: 'sub_english',
    code: 'english',
    name: '英语',
    description: '高频词汇、日常对话与基础语法，轻松开口学英语',
    icon: 'english',
    colorToken: '--module-english-accent',
    sortOrder: 3,
    enabled: true,
    gradeMin: 1,
    gradeMax: 9,
    questionCount: 60,
    modules: [
      {
        id: 'mod_english_quiz',
        subjectCode: 'english',
        code: 'english',
        name: '英语词句',
        kind: 'quiz_bank',
        bankId: 'english',
        routePath: '/subjects/english',
        description: '常用词汇、情景问答与核心句型语法练习',
        sortOrder: 1,
        enabled: true,
        gradeBands: ['low', 'mid', 'high', 'junior'],
        questionCount: 60,
      },
    ],
  },
  {
    id: 'sub_geography',
    code: 'geography',
    name: '地理',
    description: '地球昼夜四季、世界奇观与宇宙天体 3D 交互探索',
    icon: 'science',
    colorToken: '--module-science-accent',
    sortOrder: 4,
    enabled: true,
    gradeMin: 1,
    gradeMax: 9,
    questionCount: 172,
    modules: [
      {
        id: 'mod_earth',
        subjectCode: 'geography',
        code: 'earth',
        name: '地球课堂',
        kind: 'quiz_bank',
        bankId: 'earth',
        routePath: '/science',
        description: '3D 昼夜四季实验室与天文地理赛题',
        sortOrder: 1,
        enabled: true,
        gradeBands: ['low', 'mid', 'high', 'junior'],
        questionCount: 56,
      },
      {
        id: 'mod_world',
        subjectCode: 'geography',
        code: 'world',
        name: '世界之最',
        kind: 'quiz_bank',
        bankId: 'world',
        routePath: '/world',
        description: '3D 地球仪 · 自然奇观与人文地标图鉴赛题',
        sortOrder: 2,
        enabled: true,
        gradeBands: ['low', 'mid', 'high', 'junior'],
        questionCount: 60,
      },
      {
        id: 'mod_cosmos',
        subjectCode: 'geography',
        code: 'cosmos',
        name: '宇宙科普',
        kind: 'quiz_bank',
        bankId: 'cosmos',
        routePath: '/cosmos',
        description: '3D 太阳系行星、银河黑洞与深空探索赛题',
        sortOrder: 3,
        enabled: true,
        gradeBands: ['low', 'mid', 'high', 'junior'],
        questionCount: 56,
      },
    ],
  },
  {
    id: 'sub_history',
    code: 'history',
    name: '历史',
    description: '从神话传说、朝代兴替到世界文明，沿时间长河读懂过去',
    icon: 'history',
    colorToken: '--module-history-accent',
    sortOrder: 5,
    enabled: true,
    gradeMin: 1,
    gradeMax: 9,
    questionCount: 72,
    modules: [
      {
        id: 'mod_history_quiz',
        subjectCode: 'history',
        code: 'history',
        name: '历史长河',
        kind: 'quiz_bank',
        bankId: 'history',
        routePath: '/subjects/history',
        description: '人物故事、朝代脉络与中外文明大事记',
        sortOrder: 1,
        enabled: true,
        gradeBands: ['low', 'mid', 'high', 'junior'],
        questionCount: 72,
      },
    ],
  },
  {
    id: 'sub_chemistry',
    code: 'chemistry',
    name: '化学',
    description: '生活中的物质变化、元素周期与实验原理探秘',
    icon: 'chemistry',
    colorToken: '--module-chemistry-accent',
    sortOrder: 6,
    enabled: true,
    gradeMin: 1,
    gradeMax: 9,
    questionCount: 48,
    modules: [
      {
        id: 'mod_chemistry_quiz',
        subjectCode: 'chemistry',
        code: 'chemistry',
        name: '化学探秘',
        kind: 'quiz_bank',
        bankId: 'chemistry',
        routePath: '/subjects/chemistry',
        description: '生活化学启蒙、元素符号、酸碱与常见反应',
        sortOrder: 1,
        enabled: true,
        gradeBands: ['low', 'mid', 'high', 'junior'],
        questionCount: 48,
      },
    ],
  },
  {
    id: 'sub_biology',
    code: 'biology',
    name: '生物',
    description: '植物动物、人体奥秘、细胞结构与生态系统探索',
    icon: 'biology',
    colorToken: '--module-biology-accent',
    sortOrder: 7,
    enabled: true,
    gradeMin: 1,
    gradeMax: 9,
    questionCount: 48,
    modules: [
      {
        id: 'mod_biology_quiz',
        subjectCode: 'biology',
        code: 'biology',
        name: '生物探索',
        kind: 'quiz_bank',
        bankId: 'biology',
        routePath: '/subjects/biology',
        description: '动植物世界、人体奥秘、细胞结构与生态平衡',
        sortOrder: 1,
        enabled: true,
        gradeBands: ['low', 'mid', 'high', 'junior'],
        questionCount: 48,
      },
    ],
  },
];

/**
 * 加载学科与模块分类树：
 * - mock 模式直接使用轻量静态分类树，首屏零大题库 chunk；
 * - api 模式拉取 /api/taxonomy，失败或超时自动回退静态分类树。
 */
export async function loadTaxonomy(grade?: number): Promise<SubjectWithModules[]> {
  const fallback = STATIC_TAXONOMY.filter((s) => {
    if (!s.enabled) return false;
    if (grade !== undefined && (grade < s.gradeMin || grade > s.gradeMax)) return false;
    return true;
  });
  if (currentDataMode() !== 'api') {
    return fallback;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const query = grade !== undefined ? `?grade=${encodeURIComponent(String(grade))}` : '';
    const res = await fetch(`${API_BASE}/taxonomy${query}`, {
      signal: controller.signal,
      headers: { accept: 'application/json' },
    });
    if (!res.ok) return fallback;
    const payload = (await import('@starsprout/shared')).TaxonomyPayloadSchema.parse(await res.json());
    return payload.subjects.length > 0 ? payload.subjects : fallback;
  } catch {
    return fallback;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 按需懒加载任意学科赛题题库（支持后台实时改题，失败回退打包题库）。
 */
export async function loadSubjectQuizBank(bank: BankId): Promise<readonly QuizQuestion[]> {
  const { QUIZ_BANKS } = await import('@starsprout/content');
  return loadQuizBank(bank, QUIZ_BANKS[bank], {
    mode: currentDataMode(),
    apiBaseUrl: API_BASE,
  });
}
