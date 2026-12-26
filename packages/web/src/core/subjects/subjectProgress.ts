/**
 * 通用学科（语文/英语/历史/化学/生物）本地学习聚合。
 * localStorage 同步落盘；只存聚合与题目 id，不存题干，损坏静默丢弃。
 */
export const SUBJECT_PROGRESS_KEY = 'starsprout.subjects.progress.v1';
export const SUBJECT_SESSION_KEY = 'starsprout.subjects.session.v1';

export interface SubjectProgress {
  /** 已答对去重题 id（掌握环口径 = 该数 / 题库数） */
  correctIds: string[];
  /** 历史错题 id（答对后移除），供错题回流 */
  wrongIds: string[];
  rounds: number;
  answered: number;
  correct: number;
  lastAt: number;
}

export type SubjectProgressMap = Record<string, SubjectProgress>;

const empty = (): SubjectProgress => ({
  correctIds: [],
  wrongIds: [],
  rounds: 0,
  answered: 0,
  correct: 0,
  lastAt: 0,
});

function normalize(raw: unknown): SubjectProgress {
  if (!raw || typeof raw !== 'object') return empty();
  const r = raw as Record<string, unknown>;
  const ids = (v: unknown): string[] =>
    Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length > 0))] : [];
  const num = (v: unknown): number =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
  return {
    correctIds: ids(r.correctIds),
    wrongIds: ids(r.wrongIds),
    rounds: num(r.rounds),
    answered: num(r.answered),
    correct: num(r.correct),
    lastAt: num(r.lastAt),
  };
}

export function loadSubjectProgress(): SubjectProgressMap {
  try {
    const raw = localStorage.getItem(SUBJECT_PROGRESS_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: SubjectProgressMap = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) out[k] = normalize(v);
    return out;
  } catch {
    return {};
  }
}

export function saveSubjectProgress(map: SubjectProgressMap): void {
  try {
    localStorage.setItem(SUBJECT_PROGRESS_KEY, JSON.stringify(map));
  } catch {
    /* 存储不可用静默降级 */
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('starsprout:sync-dirty'));
}

export function progressOf(map: SubjectProgressMap, subject: string): SubjectProgress {
  return map[subject] ?? empty();
}

/** 记录一轮结果（纯函数）：答对进掌握集并移出错题集，答错进错题集。 */
export function recordRound(
  map: SubjectProgressMap,
  subject: string,
  results: readonly { id: string; correct: boolean }[],
  now = Date.now(),
): SubjectProgressMap {
  const prev = progressOf(map, subject);
  const correctIds = new Set(prev.correctIds);
  const wrongIds = new Set(prev.wrongIds);
  let correct = 0;
  for (const r of results) {
    if (r.correct) {
      correct += 1;
      correctIds.add(r.id);
      wrongIds.delete(r.id);
    } else {
      wrongIds.add(r.id);
    }
  }
  return {
    ...map,
    [subject]: {
      correctIds: [...correctIds],
      wrongIds: [...wrongIds],
      rounds: prev.rounds + 1,
      answered: prev.answered + results.length,
      correct: prev.correct + correct,
      lastAt: now,
    },
  };
}

/** 专题 kind 中文名（未知 kind 回退原文，不剧透题干）。 */
export const TOPIC_LABELS: Record<string, string> = {
  acid: '酸与碱',
  acid_base: '酸碱盐',
  air: '空气与气体',
  animal: '动物世界',
  cell: '细胞探秘',
  change: '物质变化',
  character: '人物故事',
  classical: '古诗文',
  culture: '文化常识',
  dialogue: '情景对话',
  ecology: '生态家园',
  element: '元素家族',
  event: '历史事件',
  experiment: '实验探究',
  figure: '历史人物',
  genetics: '遗传初步',
  grammar: '语法基础',
  human: '人体奥秘',
  idiom: '成语积累',
  life: '生活应用',
  literature: '文学常识',
  map: '地图与疆域',
  plant: '植物世界',
  poetry: '诗词赏析',
  reaction: '化学反应',
  reading: '阅读理解',
  rhetoric: '修辞手法',
  timeline: '朝代脉络',
  vocabulary: '词汇积累',
  word: '字词基础',
};

export function topicLabel(kind: string): string {
  return TOPIC_LABELS[kind] ?? kind;
}

export interface TopicGroup {
  kind: string;
  label: string;
  total: number;
  mastered: number;
}

export function groupTopics(
  questions: readonly { id: string; kind: string }[],
  correctIds: readonly string[],
): TopicGroup[] {
  const mastered = new Set(correctIds);
  const byKind = new Map<string, TopicGroup>();
  for (const q of questions) {
    const g = byKind.get(q.kind) ?? { kind: q.kind, label: topicLabel(q.kind), total: 0, mastered: 0 };
    g.total += 1;
    if (mastered.has(q.id)) g.mastered += 1;
    byKind.set(q.kind, g);
  }
  return [...byKind.values()].sort((a, b) => b.total - a.total || a.label.localeCompare(b.label, 'zh'));
}
