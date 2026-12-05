import type { QueueMode, SegmentMode, TreeMode } from './types';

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

export interface QueueSolution {
  total: number;
  answer: number;
  heroIndex: number;
  partnerIndex?: number;
}

export function solveQueue(mode: QueueMode, numA: number, numB: number): QueueSolution | null {
  if (numA <= 0 || numB <= 0) return null;
  if (mode === 'front-back') {
    const total = numA + numB + 1;
    return { total, answer: total, heroIndex: numA };
  }
  if (mode === 'rank-both') {
    const total = numA + numB - 1;
    if (total <= 0) return null;
    return { total, answer: total, heroIndex: numA - 1 };
  }
  // between: numA < numB
  if (numB <= numA + 1) return null;
  const answer = numB - numA - 1;
  return {
    total: numB + 2,
    answer,
    heroIndex: numA - 1,
    partnerIndex: numB - 1,
  };
}

export interface BalanceSolution {
  diff: number;
  moveCount: number;
  finalCount: number;
}

export function solveBalance(countA: number, countB: number): BalanceSolution | null {
  const diff = countA - countB;
  if (diff <= 0 || diff % 2 !== 0) return null;
  const moveCount = diff / 2;
  return {
    diff,
    moveCount,
    finalCount: countB + moveCount,
  };
}

export interface SegmentSolution {
  small: number;
  large: number;
  diff: number;
  sum: number;
  mult: number;
  /** 仅用于 age-diff：经过几年后达到目标倍数 */
  yearsLater?: number;
}

export function solveSegment(input: {
  mode: SegmentMode;
  valA: number;
  valB: number;
  targetMult?: number;
}): SegmentSolution | null {
  const { mode, valA, valB, targetMult } = input;
  if (mode === 'sum-diff') {
    if (valA <= valB || (valA - valB) % 2 !== 0) return null;
    const small = (valA - valB) / 2;
    const large = small + valB;
    return { small, large, diff: valB, sum: valA, mult: large / Math.max(1, small) };
  }
  if (mode === 'sum-mult') {
    if (valB <= 0 || valA % (valB + 1) !== 0) return null;
    const small = valA / (valB + 1);
    const large = small * valB;
    return { small, large, diff: large - small, sum: valA, mult: valB };
  }
  if (mode === 'diff-mult') {
    if (valB <= 1 || valA % (valB - 1) !== 0) return null;
    const small = valA / (valB - 1);
    const large = small * valB;
    return { small, large, diff: valA, sum: small + large, mult: valB };
  }
  // age-diff: valA = smallNow, valB = largeNow, targetMult = k
  const k = targetMult ?? 3;
  const diff = valB - valA;
  if (diff <= 0 || k <= 1 || diff % (k - 1) !== 0) return null;
  const targetSmall = diff / (k - 1);
  const yearsLater = targetSmall - valA;
  if (yearsLater < 0 || !Number.isInteger(yearsLater)) return null;
  const targetLarge = targetSmall * k;
  return {
    small: targetSmall,
    large: targetLarge,
    diff,
    sum: targetSmall + targetLarge,
    mult: k,
    yearsLater,
  };
}
