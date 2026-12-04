import type { TreeMode } from './types';

export function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) {
    const next = x % y;
    x = y;
    y = next;
  }
  return x || 1;
}

export function lcm(a: number, b: number): number {
  return (Math.abs(a) / gcd(a, b)) * Math.abs(b);
}

/** 把正分数写成算式，例如 1/6、2 */
export function fracText(numerator: number, denominator: number): string {
  const g = gcd(numerator, denominator);
  const n = numerator / g;
  const d = denominator / g;
  if (d === 1) return `${n}`;
  return `${n}/${d}`;
}

/** 给语音用的读法，例如「六分之一」 */
export function fracSpeech(numerator: number, denominator: number): string {
  const text = fracText(numerator, denominator);
  const parts = text.split('/');
  if (parts.length !== 2) return text;
  return `${parts[1]}分之${parts[0]}`;
}

export interface LegSolution {
  countA: number;
  countB: number;
  assumedLegs: number;
  extraLegs: number;
  extraPerSwap: number;
}

/**
 * 假设法：先假装全是腿少的那种动物。
 * animalA 腿数应小于 animalB。
 */
export function solveByAssumption(
  heads: number,
  legs: number,
  legsA: number,
  legsB: number,
): LegSolution | null {
  if (heads < 0 || legsA <= 0 || legsB <= legsA) return null;
  const extraPerSwap = legsB - legsA;
  const assumedLegs = heads * legsA;
  const extraLegs = legs - assumedLegs;
  if (extraLegs < 0 || extraLegs % extraPerSwap !== 0) return null;
  const countB = extraLegs / extraPerSwap;
  const countA = heads - countB;
  if (countA < 0 || !Number.isInteger(countA) || !Number.isInteger(countB)) return null;
  if (countA * legsA + countB * legsB !== legs) return null;
  return { countA, countB, assumedLegs, extraLegs, extraPerSwap };
}

export function treeSegments(lengthMeters: number, gapMeters: number): number | null {
  if (gapMeters <= 0 || lengthMeters <= 0) return null;
  if (lengthMeters % gapMeters !== 0) return null;
  return lengthMeters / gapMeters;
}

export function treeCount(segments: number, mode: TreeMode): number {
  switch (mode) {
    case 'both':
      return segments + 1;
    case 'one':
      return segments;
    case 'none':
      return Math.max(0, segments - 1);
    case 'loop':
      return segments;
  }
}

export function treeModeLabel(mode: TreeMode): string {
  switch (mode) {
    case 'both':
      return '两端都种';
    case 'one':
      return '只种一头';
    case 'none':
      return '两头都不种';
    case 'loop':
      return '围成圆圈';
  }
}

export interface JourneySolution {
  hours: number;
  leadKm: number;
  walkedA: number;
  walkedB: number;
}

export function solveJourney(input: {
  mode: 'meet' | 'chase';
  gapKm: number;
  speedA: number;
  speedB: number;
  headStartHours: number;
}): JourneySolution | null {
  const { mode, gapKm, speedA, speedB, headStartHours } = input;
  if (gapKm <= 0 || speedA <= 0 || speedB <= 0 || headStartHours < 0) return null;
  if (mode === 'meet') {
    const hours = gapKm / (speedA + speedB);
    if (!Number.isFinite(hours)) return null;
    return { hours, leadKm: gapKm, walkedA: speedA * hours, walkedB: speedB * hours };
  }
  const relative = speedA - speedB;
  if (relative <= 0) return null;
  const hours = gapKm / relative;
  return { hours, leadKm: gapKm, walkedA: speedA * hours, walkedB: speedB * hours };
}

export interface TankSolution {
  /** 把整池水看作 1 时，甲每小时的工作量（分子、分母） */
  partA: [number, number];
  partB: [number, number];
  /** 合开每小时实际变化 */
  net: [number, number];
  hours: number;
  ticks: number;
}

export function solveTank(mode: 'two-fill' | 'fill-drain', hoursA: number, hoursB: number): TankSolution | null {
  if (hoursA <= 0 || hoursB <= 0) return null;
  if (mode === 'fill-drain' && hoursB <= hoursA) return null;
  const ticks = Math.min(12, lcm(hoursA, hoursB));
  const partA: [number, number] = [1, hoursA];
  const partB: [number, number] = [1, hoursB];
  if (mode === 'two-fill') {
    const netNum = hoursA + hoursB;
    const netDen = hoursA * hoursB;
    const hours = netDen / netNum;
    if (!Number.isInteger(hours)) return null;
    return { partA, partB, net: [netNum, netDen], hours, ticks };
  }
  const netNum = hoursB - hoursA;
  const netDen = hoursA * hoursB;
  const hours = netDen / netNum;
  if (!Number.isInteger(hours)) return null;
  return { partA, partB, net: [netNum, netDen], hours, ticks };
}
