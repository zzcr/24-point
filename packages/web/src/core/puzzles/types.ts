import type { FoundRect } from './geometry';

export type GradeId = 1 | 2 | 3 | 4 | 5 | 6;

/** both：正方形和长方形都数；squares：只数正方形；longs：只数四边不全相等的长方形 */
export type ShapeAsk = 'both' | 'squares' | 'longs';

export type TreeMode = 'both' | 'one' | 'none' | 'loop';

export type QueueMode = 'front-back' | 'rank-both' | 'between';

export type SegmentMode = 'sum-diff' | 'sum-mult' | 'diff-mult' | 'age-diff';

/** 难度分层（第三批第 13 项）：基础先行，进阶在后；缺失时归一化为基础。 */
export type PuzzleDifficulty = 'basic' | 'advanced';

export interface ProblemBase {
  id: string;
  grade: GradeId;
  topic: string;
  title: string;
  question: string;
  /** 核心算式或口诀，用于解题思路卡片展示 */
  formula?: string;
  /** 讲完后补在口诀里的一句提醒 */
  insight?: string;
  /** 变式题指向的例题 ID；例题本身没有这个字段 */
  variantOf?: string;
  /** 1 / 2 表示固定变式，0 表示随机变式；例题本身没有这个字段 */
  variantNo?: number;
  /**
   * 难度分层（加法字段，老题目/新题缺失时由 difficulty.ts 归一化为「基础」）。
   * 元数据在 src/data/puzzles/metadata.ts 独立维护，不改题面与答案。
   */
  difficulty?: PuzzleDifficulty;
  /** 知识点标签（加法字段，缺失时归一化为 [topic]） */
  knowledgePoints?: string[];
}

export interface ShapeProblem extends ProblemBase {
  kind: 'shape';
  cells: { r: number; c: number }[];
  ask: ShapeAsk;
}

export interface ChickenProblem extends ProblemBase {
  kind: 'chicken';
  heads: number;
  legs: number;
  animalA: { name: string; legs: number; emoji: string };
  animalB: { name: string; legs: number; emoji: string };
  /** 头的量词与名称，车辆题可配置为「辆 / 车」 */
  headUnit?: string;
  headNoun?: string;
  /** 腿的量词与名称，车辆题可配置为「个 / 轮子」 */
  legUnit?: string;
  legNoun?: string;
  /** 动物或车辆本身的量词，默认「只」 */
  countUnit?: string;
}

export interface TreeProblem extends ProblemBase {
  kind: 'trees';
  lengthMeters: number;
  gapMeters: number;
  mode: TreeMode;
}

export interface TriangleProblem extends ProblemBase {
  kind: 'triangles';
  figureId: 'diagonal' | 'midpoint' | 'fan' | 'square-cross' | 'fan-one' | 'center-point' | 'fan-three' | 'tri-grid-3';
}

export interface JourneyProblem extends ProblemBase {
  kind: 'journey';
  mode: 'meet' | 'chase';
  /** 出发时两人相距，或追及时落后的距离（千米） */
  gapKm: number;
  speedA: number;
  speedB: number;
  /** 追及题里，乙先走的小时数。同时出发则为 0 */
  headStartHours: number;
  nameA: string;
  nameB: string;
}

export interface TankProblem extends ProblemBase {
  kind: 'tank';
  mode: 'two-fill' | 'fill-drain';
  hoursA: number;
  hoursB: number;
}

/** 排队问题（一年级、二年级举一反三经典） */
export interface QueueProblem extends ProblemBase {
  kind: 'queue';
  mode: QueueMode;
  /** front-back: 前面人数；rank-both: 从左数第几位；between: 第一人的位次 */
  numA: number;
  /** front-back: 后面人数；rank-both: 从右数第几位；between: 第二人的位次 */
  numB: number;
  heroName: string;
  partnerName?: string;
}

/** 移多补少（一年级、二年级举一反三经典） */
export interface BalanceProblem extends ProblemBase {
  kind: 'balance';
  rowALabel: string;
  rowBLabel: string;
  countA: number;
  countB: number;
  itemName: string;
  itemEmoji: string;
}

/** 动态线段图：和差 / 和倍 / 差倍 / 年龄问题（三至六年级举一反三核心） */
export interface SegmentProblem extends ProblemBase {
  kind: 'segment';
  mode: SegmentMode;
  labelSmall: string;
  labelLarge: string;
  unitLabel: string;
  /** sum-diff / sum-mult: 总和；diff-mult: 差值；age-diff: 当前小方年龄 */
  valA: number;
  /** sum-diff: 差值；sum-mult / diff-mult: 倍数；age-diff: 当前大方年龄 */
  valB: number;
  /** age-diff 专用：目标倍数 */
  targetMult?: number;
}

/** 搭配问题：从每个集合各选一个，数出一共有多少种组合 */
export interface CombinationProblem extends ProblemBase {
  kind: 'combination';
  groups: { label: string; items: string[] }[];
}

/** 等量代换：沿着关系链把第一个物品换成最后一个物品 */
export interface SubstitutionProblem extends ProblemBase {
  kind: 'substitution';
  chain: {
    fromName: string;
    fromCount: number;
    fromEmoji: string;
    toName: string;
    toCount: number;
    toEmoji: string;
  }[];
}

/** 平均数：用移多补少把柱条变平 */
export interface AverageProblem extends ProblemBase {
  kind: 'average';
  values: number[];
  unitLabel: string;
  rowLabel: string;
}

/** 组合图形面积：先拆成矩形，再相加 */
export interface AreaProblem extends ProblemBase {
  kind: 'area';
  parts: { label: string; widthMeters: number; heightMeters: number }[];
}

/** 有余数除法：装袋后看完整袋数和剩余数量 */
export interface RemainderProblem extends ProblemBase {
  kind: 'remainder';
  totalItems: number;
  groupSize: number;
  itemName: string;
  containerName: string;
  itemEmoji: string;
}

/**
 * 盈亏问题：同一批物品两种分法。
 * balanceA / balanceB 带符号：正数表示分完还多，负数表示不够、还少，0 表示正好分完。
 * 约定 perB > perA（第二种每人分得更多），于是 balanceA > balanceB。
 */
export interface SurplusProblem extends ProblemBase {
  kind: 'surplus';
  /** 分给谁，如「小朋友」「同学」 */
  receiverLabel: string;
  itemName: string;
  itemEmoji: string;
  /** 物品量词，如「颗」「本」「支」 */
  unitLabel: string;
  /** 第一种分法每人分几个 */
  perA: number;
  /** 第二种分法每人分几个（大于 perA） */
  perB: number;
  /** 第一种分法的盈亏：正=多，负=少 */
  balanceA: number;
  /** 第二种分法的盈亏：正=多，负=少 */
  balanceB: number;
}

/** 周期规律：一组图案重复出现，问第 N 个是什么，或前 N 个里某图案有几个。 */
export interface CycleProblem extends ProblemBase {
  kind: 'cycle';
  mode: 'nth' | 'count';
  /** 一个周期里的图案（互不相同），按出现顺序 */
  items: { label: string; emoji: string }[];
  /** 问第几个 / 前几个 */
  target: number;
  /** count 模式专用：数 items[countIndex] 在前 target 个里出现几次 */
  countIndex?: number;
}

export type PuzzleProblem =
  | ShapeProblem
  | ChickenProblem
  | TreeProblem
  | TriangleProblem
  | JourneyProblem
  | TankProblem
  | QueueProblem
  | BalanceProblem
  | SegmentProblem
  | CombinationProblem
  | SubstitutionProblem
  | AverageProblem
  | AreaProblem
  | RemainderProblem
  | SurplusProblem
  | CycleProblem;

export type DemoCue =
  | { type: 'shape'; phase: 'intro' | 'sweep' | 'summary'; rects: FoundRect[] }
  | { type: 'chicken'; phase: 'intro' | 'assume' | 'extra' | 'swap' | 'answer' }
  | { type: 'trees'; phase: 'intro' | 'segments' | 'plant' | 'answer' }
  | { type: 'triangles'; phase: 'intro' | 'sweep' | 'summary'; ids: string[] }
  | { type: 'journey'; phase: 'intro' | 'headstart' | 'move' | 'answer' }
  | { type: 'tank'; phase: 'intro' | 'a' | 'b' | 'together' | 'answer' }
  | { type: 'queue'; phase: 'intro' | 'mark' | 'adjust' | 'answer' }
  | { type: 'balance'; phase: 'intro' | 'diff' | 'move' | 'answer' }
  | { type: 'segment'; phase: 'concrete' | 'morph' | 'intro' | 'align' | 'solve' | 'answer' }
  | { type: 'combination'; phase: 'intro' | 'group' | 'pairs' | 'answer'; groupIndex: number }
  | { type: 'substitution'; phase: 'intro' | 'link' | 'multiply' | 'answer'; linkIndex: number }
  | { type: 'average'; phase: 'concrete' | 'morph' | 'intro' | 'total' | 'level' | 'answer' }
  | { type: 'area'; phase: 'intro' | 'split' | 'calculate' | 'answer'; partIndex: number }
  | {
      type: 'remainder';
      phase: 'intro' | 'groups' | 'remainder' | 'answer';
      /** groups 阶段的完整袋数，用于逐袋动画。 */
      groupCount?: number;
    }
  | { type: 'surplus'; phase: 'intro' | 'compare' | 'divide' | 'answer' }
  | { type: 'cycle'; phase: 'intro' | 'group' | 'remainder' | 'answer' };

export interface DemoStep {
  id: string;
  title: string;
  say: string;
  motionMs: number;
  /** 节奏重音（呈现元数据）：key=关键揭晓步，慢演长停；缺省由 choreography 推导。 */
  accent?: 'key' | 'normal';
  cue: DemoCue;
}
