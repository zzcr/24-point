import type { FoundRect } from './geometry';

export type GradeId = 1 | 2 | 3 | 4 | 5 | 6;

/** both：正方形和长方形都数；squares：只数正方形；longs：只数四边不全相等的长方形 */
export type ShapeAsk = 'both' | 'squares' | 'longs';

export type TreeMode = 'both' | 'one' | 'none' | 'loop';

export interface ProblemBase {
  id: string;
  grade: GradeId;
  topic: string;
  title: string;
  question: string;
  /** 讲完后补在口诀里的一句提醒 */
  insight?: string;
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
}

export interface TreeProblem extends ProblemBase {
  kind: 'trees';
  lengthMeters: number;
  gapMeters: number;
  mode: TreeMode;
}

export interface TriangleProblem extends ProblemBase {
  kind: 'triangles';
  figureId: 'diagonal' | 'midpoint' | 'fan' | 'square-cross';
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

export type PuzzleProblem =
  | ShapeProblem
  | ChickenProblem
  | TreeProblem
  | TriangleProblem
  | JourneyProblem
  | TankProblem;

export type DemoCue =
  | { type: 'shape'; phase: 'intro' | 'sweep' | 'summary'; rects: FoundRect[] }
  | { type: 'chicken'; phase: 'intro' | 'assume' | 'extra' | 'swap' | 'answer' }
  | { type: 'trees'; phase: 'intro' | 'segments' | 'plant' | 'answer' }
  | { type: 'triangles'; phase: 'intro' | 'sweep' | 'summary'; ids: string[] }
  | { type: 'journey'; phase: 'intro' | 'headstart' | 'move' | 'answer' }
  | { type: 'tank'; phase: 'intro' | 'a' | 'b' | 'together' | 'answer' };

export interface DemoStep {
  id: string;
  title: string;
  say: string;
  motionMs: number;
  cue: DemoCue;
}
