/**
 * 生活小剧场：情景对话选择引擎（纯数据 + 纯函数，可单测）。
 * 选项三档：best 更恰当 / ok 也可以 / retry 不太合适（温和反应、可重选、不扣分）。
 * 进度只存本机 localStorage，additive，不动 IndexedDB v4，不收集家庭信息。
 */
import type { GradeBand } from '@starsprout/shared';

export const LIFE_THEATRE_KEY = 'starsprout.life.theatre.v1';

export type ChoiceTier = 'best' | 'ok' | 'retry';

export interface LifeChoice {
  text: string;
  /** 英文情景的中文对照（可选切换显示） */
  alt?: string;
  tier: ChoiceTier;
  /** 对方的反应 */
  reaction: string;
  /** 下一节点 id；retry 档忽略（停留在当前节点重选） */
  next?: string;
}

export interface LifeNode {
  id: string;
  speaker: string;
  text: string;
  alt?: string;
  choices?: LifeChoice[];
  /** 结局节点：无 choices，展示小结 */
  ending?: string;
}

export interface LifeFestival {
  label: string;
  /** 每年重复的节日窗口（月/日，含起止日；支持跨年窗口） */
  startMonth: number;
  startDay: number;
  endMonth: number;
  endDay: number;
}

export interface LifeScene {
  id: string;
  subject: string;
  title: string;
  band: GradeBand;
  place: string;
  intro: string;
  goal: string;
  start: string;
  nodes: LifeNode[];
  summary: string;
  festival?: LifeFestival;
}

/** 圣诞节日窗口：12 月 20–26 日置顶，节后自动沉底但不删除。 */
export const CHRISTMAS_FESTIVAL: LifeFestival = {
  label: '圣诞',
  startMonth: 12,
  startDay: 20,
  endMonth: 12,
  endDay: 26,
};

export const NEWYEAR_FESTIVAL: LifeFestival = {
  label: '元旦',
  startMonth: 12,
  startDay: 30,
  endMonth: 1,
  endDay: 2,
};

export function isFestivalActive(festival: LifeFestival | undefined, date = new Date()): boolean {
  if (!festival) return false;
  const value = (date.getMonth() + 1) * 100 + date.getDate();
  const start = festival.startMonth * 100 + festival.startDay;
  const end = festival.endMonth * 100 + festival.endDay;
  return start <= end ? value >= start && value <= end : value >= start || value <= end;
}

/** 节日窗口内置顶；窗口外节日内容沉底保留；普通内容保持原相对顺序。 */
export function sortByFestival<T extends { festival?: LifeFestival }>(items: T[], date = new Date()): T[] {
  const rank = (item: T) => (!item.festival ? 0 : isFestivalActive(item.festival, date) ? -1 : 1);
  return items
    .map((item, index) => ({ item, index, rank: rank(item) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map(({ item }) => item);
}

type ChoiceTuple = [ChoiceTier, string, string] | [ChoiceTier, string, string, string];
type RoundTuple = [string, string, ChoiceTuple[]];

/** 线性情景构建器：每轮 best/ok 前进到下一轮，retry 停留重选；末轮前进到结局。 */
export function linearScene(
  meta: Omit<LifeScene, 'start' | 'nodes'>,
  rounds: RoundTuple[],
  ending: string,
): LifeScene {
  const nodes: LifeNode[] = rounds.map(([speaker, text, choices], i) => ({
    id: `n${i}`,
    speaker,
    text,
    choices: choices.map(([tier, ctext, reaction, next]) => ({
      tier,
      text: ctext,
      reaction,
      next: next ?? (i + 1 < rounds.length ? `n${i + 1}` : 'end'),
    })),
  }));
  nodes.push({ id: 'end', speaker: '星芽', text: ending, ending });
  return { ...meta, start: 'n0', nodes };
}

export function nodeOf(scene: LifeScene, nodeId: string): LifeNode | null {
  return scene.nodes.find((n) => n.id === nodeId) ?? null;
}

/** 校验：节点 id 唯一、start 存在、所有 next 可达、每个节点都能走到结局、无死胡同。 */
export function validateScene(scene: LifeScene): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  for (const n of scene.nodes) {
    if (ids.has(n.id)) errors.push(`duplicate node ${n.id}`);
    ids.add(n.id);
    if (!n.ending && (!n.choices || n.choices.length < 2)) errors.push(`node ${n.id} needs choices`);
    if (n.choices && !n.choices.some((c) => c.tier !== 'retry')) errors.push(`node ${n.id} has no advancing choice`);
    for (const c of n.choices ?? []) {
      if (c.tier !== 'retry' && (!c.next || !scene.nodes.some((x) => x.id === c.next))) {
        errors.push(`node ${n.id} choice next missing: ${c.next ?? ''}`);
      }
    }
  }
  if (!ids.has(scene.start)) errors.push('start missing');
  if (!scene.nodes.some((n) => n.ending)) errors.push('ending missing');
  // 从 start 出发可达性（retry 不前进，不计入）
  const seen = new Set<string>();
  const queue = [scene.start];
  while (queue.length) {
    const id = queue.pop() as string;
    if (seen.has(id)) continue;
    seen.add(id);
    const node = nodeOf(scene, id);
    for (const c of node?.choices ?? []) if (c.tier !== 'retry' && c.next) queue.push(c.next);
  }
  for (const n of scene.nodes) if (!seen.has(n.id)) errors.push(`unreachable node ${n.id}`);
  return errors;
}

export interface LifeTranscriptLine {
  who: 'other' | 'me' | 'reaction';
  speaker: string;
  text: string;
}

export interface LifeSession {
  sceneId: string;
  nodeId: string;
  transcript: LifeTranscriptLine[];
  /** 当前节点已试过的不太合适选项文案（重选时置灰） */
  tried: string[];
}

export interface LifeState {
  completed: string[];
  session: LifeSession | null;
  tasksDone: string[];
}

const emptyState = (): LifeState => ({ completed: [], session: null, tasksDone: [] });

function normalize(raw: unknown): LifeState {
  if (!raw || typeof raw !== 'object') return emptyState();
  const r = raw as Record<string, unknown>;
  const ids = (v: unknown): string[] =>
    Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length > 0))] : [];
  let session: LifeSession | null = null;
  const s = r.session as Record<string, unknown> | null;
  if (s && typeof s === 'object' && typeof s.sceneId === 'string' && typeof s.nodeId === 'string') {
    const transcript = Array.isArray(s.transcript)
      ? s.transcript.filter(
          (l): l is LifeTranscriptLine =>
            !!l && typeof l === 'object' &&
            ['other', 'me', 'reaction'].includes(String((l as LifeTranscriptLine).who)) &&
            typeof (l as LifeTranscriptLine).speaker === 'string' &&
            typeof (l as LifeTranscriptLine).text === 'string',
        )
      : [];
    session = { sceneId: s.sceneId, nodeId: s.nodeId, transcript, tried: ids(s.tried) };
  }
  return { completed: ids(r.completed), session, tasksDone: ids(r.tasksDone) };
}

export function loadLifeState(): LifeState {
  try {
    const raw = localStorage.getItem(LIFE_THEATRE_KEY);
    return raw ? normalize(JSON.parse(raw)) : emptyState();
  } catch {
    return emptyState();
  }
}

export function saveLifeState(state: LifeState): void {
  try {
    localStorage.setItem(LIFE_THEATRE_KEY, JSON.stringify(state));
  } catch {
    /* 存储不可用静默降级 */
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('starsprout:sync-dirty'));
}
