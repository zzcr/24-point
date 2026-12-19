import { reactive } from 'vue';
import type { GradeId, PuzzleProblem } from '../core/puzzles/types';
import { sortWithinTopicByDifficulty } from '../core/puzzles/difficulty';
import { buildRandomVariant, buildVariant, parseVariantId } from '../core/puzzles/variants';
import type { AppContent, ContentModuleKey, ContentRepository } from '../core/ports/contentRepository';

/**
 * 内容目录状态：用 reactive 包装，模块分片补齐后正在读它的 computed
 * 会自动重算（首页续玩行在题库到达后补全档位文案就靠这一点）。
 */
const contentState = reactive<{ content: AppContent | null }>({ content: null });
let contentRepo: ContentRepository | null = null;
const moduleLoading = new Map<ContentModuleKey, Promise<void>>();
/** 已加载的模块集合（reactive：首页卡片统计靠它判断是否显示题数）。 */
const loadedModules = reactive(new Set<ContentModuleKey>());

/** 启动时加载一次首屏核心内容，之后所有视图与 store 同步读取。 */
export async function loadContentCatalog(repo: ContentRepository): Promise<AppContent> {
  contentRepo = repo;
  moduleLoading.clear();
  loadedModules.clear();
  contentState.content = await repo.load();
  return contentState.content;
}

function requireContent(): AppContent {
  if (!contentState.content) {
    throw new Error('内容目录尚未加载，请先在应用启动阶段调用 loadContentCatalog');
  }
  return contentState.content;
}

export function resetContentCatalog(): void {
  contentState.content = null;
  contentRepo = null;
  moduleLoading.clear();
  loadedModules.clear();
}

/** 该内容模块是否已加载（进模块时由路由守卫先行补齐）。 */
export function isContentModuleLoaded(key: ContentModuleKey): boolean {
  return loadedModules.has(key);
}

/**
 * 按需加载一个内容模块（题库/拼图题库）：首次调用时动态 import()，
 * 之后直接复用已加载的分片；并发调用共用同一个加载 Promise。
 */
export async function ensureContentModule(key: ContentModuleKey): Promise<void> {
  if (loadedModules.has(key)) return;
  const pending = moduleLoading.get(key);
  if (pending) return pending;
  if (!contentRepo || !contentState.content) {
    throw new Error('内容目录尚未加载，请先在应用启动阶段调用 loadContentCatalog');
  }
  const loading = (async () => {
    const slice = await contentRepo!.loadModule(key);
    // contentState 是 reactive：替换分片会触发依赖它的 computed 重算。
    (contentState.content as unknown as Record<ContentModuleKey, unknown>)[key] = slice;
    loadedModules.add(key);
  })();
  moduleLoading.set(key, loading);
  try {
    await loading;
  } finally {
    moduleLoading.delete(key);
  }
}

export const contentCatalog = {
  get math24() {
    return requireContent().math24;
  },
  get puzzles() {
    return requireContent().puzzles;
  },
  get science() {
    return requireContent().science;
  },
  get world() {
    return requireContent().world;
  },
  get cosmos() {
    return requireContent().cosmos;
  },
  get site() {
    return requireContent().site;
  },
  get arcade() {
    return requireContent().arcade;
  },
  get content(): AppContent {
    return requireContent();
  },
  problemsByGrade(grade: GradeId) {
    // 专题内按难度排序：基础在前、进阶在后（思维动画馆第 13 项）。
    return sortWithinTopicByDifficulty(requireContent().puzzles.bank.filter((problem) => problem.grade === grade));
  },
  /** 按例题 ID 或变式 ID 取题；变式在读取时即时生成，不写入题库与 IndexedDB。 */
  puzzleById(id: string): PuzzleProblem | null {
    const content = requireContent();
    const example = content.puzzles.bank.find((item) => item.id === id);
    if (example) return example;
    const parsed = parseVariantId(id);
    if (!parsed) return null;
    const base = content.puzzles.bank.find((item) => item.id === parsed.baseId);
    if (!base) return null;
    return parsed.index === 0
      ? buildRandomVariant(base, parsed.seed ?? 1, content.puzzles.figures)
      : buildVariant(base, parsed.index, content.puzzles.figures);
  },
  triFigure(id: string) {
    const figure = requireContent().puzzles.figures.find((item) => item.id === id);
    if (!figure) throw new Error(`缺少三角形图：${id}`);
    return figure;
  },
  worldExtremeById(id: string) {
    const item = requireContent().world.extremes.find((entry) => entry.id === id);
    if (!item) throw new Error(`缺少世界之最条目：${id}`);
    return item;
  },
  solarBodyById(id: string) {
    const item = requireContent().cosmos.solarBodies.find((entry) => entry.id === id);
    if (!item) throw new Error(`缺少太阳系天体：${id}`);
    return item;
  },
  cityById(id: string) {
    const item = requireContent().science.cities.find((entry) => entry.id === id);
    if (!item) throw new Error(`缺少城市数据：${id}`);
    return item;
  },
};
