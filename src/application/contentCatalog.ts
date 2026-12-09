import type { GradeId, PuzzleProblem } from '../core/puzzles/types';
import { buildRandomVariant, buildVariant, parseVariantId } from '../core/puzzles/variants';
import type { AppContent, ContentRepository } from '../core/ports/contentRepository';

let loadedContent: AppContent | null = null;

/** 启动时加载一次，之后所有视图与 store 同步读取。 */
export async function loadContentCatalog(repo: ContentRepository): Promise<AppContent> {
  loadedContent = await repo.load();
  return loadedContent;
}

function requireContent(): AppContent {
  if (!loadedContent) {
    throw new Error('内容目录尚未加载，请先在应用启动阶段调用 loadContentCatalog');
  }
  return loadedContent;
}

export function resetContentCatalog(): void {
  loadedContent = null;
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
    return requireContent().puzzles.bank.filter((problem) => problem.grade === grade);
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
