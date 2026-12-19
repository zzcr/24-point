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
export function solveByAssumption(heads: number, legs: number, legsA: number, legsB: number): LegSolution | null {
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
  if (countA < 0 || countB < 0) return null;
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

export interface CombinationSolution {
  total: number;
  /** 每接入一个集合后的累计搭配数，用于分步动画 */
  partialProducts: number[];
}

export function solveCombination(counts: number[]): CombinationSolution | null {
  if (counts.length < 2 || counts.some((count) => !Number.isInteger(count) || count <= 0)) {
    return null;
  }
  const partialProducts: number[] = [];
  let product = 1;
  for (const count of counts) {
    product *= count;
    partialProducts.push(product);
  }
  return { total: product, partialProducts };
}

export interface SubstitutionSolution {
  multiplier: number;
  multiplierText: string;
}

export function solveSubstitution(chain: { fromCount: number; toCount: number }[]): SubstitutionSolution | null {
  if (
    chain.length === 0 ||
    chain.some(
      ({ fromCount, toCount }) =>
        !Number.isInteger(fromCount) || !Number.isInteger(toCount) || fromCount <= 0 || toCount <= 0,
    )
  ) {
    return null;
  }
  let numerator = 1;
  let denominator = 1;
  for (const { fromCount, toCount } of chain) {
    numerator *= fromCount;
    denominator *= toCount;
    const divisor = gcd(numerator, denominator);
    numerator /= divisor;
    denominator /= divisor;
  }
  return {
    multiplier: numerator / denominator,
    multiplierText: fracText(numerator, denominator),
  };
}

export interface AverageSolution {
  total: number;
  average: number;
  /** 正数表示移出，负数表示需要补入 */
  moves: number[];
}

export function solveAverage(values: number[]): AverageSolution | null {
  if (values.length < 2 || values.some((value) => !Number.isInteger(value) || value < 0)) {
    return null;
  }
  const total = values.reduce((sum, value) => sum + value, 0);
  if (total % values.length !== 0) return null;
  const average = total / values.length;
  return { total, average, moves: values.map((value) => value - average) };
}

export interface AreaSolution {
  total: number;
  parts: number[];
}

export function solveArea(parts: { widthMeters: number; heightMeters: number }[]): AreaSolution | null {
  if (
    parts.length === 0 ||
    parts.some(
      ({ widthMeters, heightMeters }) =>
        !Number.isInteger(widthMeters) || !Number.isInteger(heightMeters) || widthMeters <= 0 || heightMeters <= 0,
    )
  ) {
    return null;
  }
  const areas = parts.map(({ widthMeters, heightMeters }) => widthMeters * heightMeters);
  return { total: areas.reduce((sum, area) => sum + area, 0), parts: areas };
}

export interface RemainderSolution {
  groups: number;
  remainder: number;
}

export function solveRemainder(totalItems: number, groupSize: number): RemainderSolution | null {
  if (!Number.isInteger(totalItems) || !Number.isInteger(groupSize) || totalItems < 0 || groupSize <= 0) {
    return null;
  }
  const groups = Math.floor(totalItems / groupSize);
  const remainder = totalItems % groupSize;
  if (groups * groupSize + remainder !== totalItems) return null;
  return { groups, remainder };
}

export interface SurplusSolution {
  /** 人数 */
  persons: number;
  /** 物品总数 */
  total: number;
  /** 每人多分几个（perB - perA） */
  perDiff: number;
  /** 两种分法一共相差几个（balanceA - balanceB，盈亏总差） */
  totalDiff: number;
}

/**
 * 盈亏问题：balance 带符号（正=多、负=少），perB > perA。
 * 人数 = 盈亏总差 ÷ 每人多分的个数；总数 = perA × 人数 + balanceA。
 * 一盈一亏、两盈、两亏、正好分完都走同一条公式。
 */
export function solveSurplus(input: {
  perA: number;
  perB: number;
  balanceA: number;
  balanceB: number;
}): SurplusSolution | null {
  const { perA, perB, balanceA, balanceB } = input;
  if (![perA, perB, balanceA, balanceB].every((value) => Number.isInteger(value))) return null;
  if (perA <= 0 || perB <= perA) return null;
  const perDiff = perB - perA;
  const totalDiff = balanceA - balanceB;
  if (totalDiff <= 0 || totalDiff % perDiff !== 0) return null;
  const persons = totalDiff / perDiff;
  const total = perA * persons + balanceA;
  if (persons <= 0 || total <= 0) return null;
  if (perB * persons + balanceB !== total) return null;
  return { persons, total, perDiff, totalDiff };
}

/** 盈亏的中文说法：多 4 颗 / 少 4 颗 / 正好分完。 */
export function surplusBalanceText(balance: number, unitLabel: string): string {
  if (balance > 0) return `多 ${balance} ${unitLabel}`;
  if (balance < 0) return `少 ${-balance} ${unitLabel}`;
  return '正好分完';
}

export interface CycleSolution {
  /** 一个周期有几个 */
  cycleLength: number;
  /** 完整的周期组数 */
  groups: number;
  /** 余数：最后一组里数到第几个（0 表示正好数完整组） */
  remainder: number;
  /** 第 target 个在周期里的下标（0 起；余数为 0 时是最后一个） */
  answerIndex: number;
  /** count 模式：被数图案在前 target 个里出现几次 */
  count: number;
}

/** 周期规律：先除以周期长度看余数，余数是几就从头数第几个。 */
export function solveCycle(cycleLength: number, target: number, countIndex = 0): CycleSolution | null {
  if (!Number.isInteger(cycleLength) || !Number.isInteger(target)) return null;
  if (cycleLength < 2 || target <= 0) return null;
  if (!Number.isInteger(countIndex) || countIndex < 0 || countIndex >= cycleLength) return null;
  const groups = Math.floor(target / cycleLength);
  const remainder = target % cycleLength;
  const answerIndex = remainder === 0 ? cycleLength - 1 : remainder - 1;
  const count = groups + (remainder > countIndex ? 1 : 0);
  return { cycleLength, groups, remainder, answerIndex, count };
}
