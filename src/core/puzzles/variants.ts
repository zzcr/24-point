import type { TriFigure } from '@/data/puzzles/figures';
import { fullGrid, tallyShapes, type GridCell } from './geometry';
import type { PuzzleProblem, TriangleProblem } from './types';
import {
  solveArea,
  solveAverage,
  solveBalance,
  solveByAssumption,
  solveCombination,
  solveJourney,
  solveQueue,
  solveCycle,
  solveRemainder,
  solveSurplus,
  surplusBalanceText,
  solveSegment,
  solveSubstitution,
  solveTank,
  treeCount,
  treeModeLabel,
  treeSegments,
} from './wordProblems';

export const FIXED_VARIANT_COUNT = 2;
export const RANDOM_VARIANT_SEED_MAX = 999999999;

export type VariantIndex = 0 | 1 | 2;

export interface ParsedVariantId {
  baseId: string;
  /** 1 / 2 固定变式，0 随机变式 */
  index: VariantIndex;
  /** 仅随机变式携带 */
  seed?: number;
}

const TRIANGLE_FIGURES: TriangleProblem['figureId'][] = [
  'diagonal',
  'midpoint',
  'fan',
  'square-cross',
  'fan-one',
  'center-point',
  'fan-three',
  'tri-grid-3',
];

const TRIANGLE_LABELS: Record<TriangleProblem['figureId'], string> = {
  diagonal: '一条对角线',
  midpoint: '三条中点连线',
  fan: '顶点引出两条线',
  'square-cross': '两条对角线',
  'fan-one': '顶点引出一条线',
  'center-point': '中心点连三个顶点',
  'fan-three': '顶点引出三条线',
  'tri-grid-3': '边长三等分的三角格',
};

function hashString(text: string): number {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function intBetween(random: () => number, min: number, max: number): number {
  if (max < min) return min;
  return min + Math.floor(random() * (max - min + 1));
}

/** 固定变式与随机变式共用的可读 ID。 */
export function variantId(baseId: string, index: VariantIndex, seed?: number): string {
  if (index === 1 || index === 2) return `${baseId}~v${index}`;
  const safeSeed =
    Number.isInteger(seed) && (seed as number) > 0 && (seed as number) <= RANDOM_VARIANT_SEED_MAX
      ? (seed as number)
      : 1;
  return `${baseId}~r${safeSeed}`;
}

export function parseVariantId(id: string): ParsedVariantId | null {
  const fixed = /^(.+)~v([12])$/.exec(id);
  if (fixed) return { baseId: fixed[1] as string, index: Number(fixed[2]) as 1 | 2 };
  const random = /^(.+)~r([1-9]\d{0,8})$/.exec(id);
  if (!random) return null;
  const seed = Number(random[2]);
  if (seed < 1 || seed > RANDOM_VARIANT_SEED_MAX) return null;
  return { baseId: random[1] as string, index: 0, seed };
}

function stableValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === 'object') {
    return Object.keys(value as Record<string, unknown>)
      .sort()
      .reduce<Record<string, unknown>>((result, key) => {
        result[key] = stableValue((value as Record<string, unknown>)[key]);
        return result;
      }, {});
  }
  return value;
}

/**
 * 只比较会影响求解与讲解的参数，忽略 ID 和文案。
 * 用于保证变式真的换了数字，而不是只换标题。
 */
export function variantParamsKey(problem: PuzzleProblem): string {
  const { id, title, question, formula, insight, variantOf, variantNo, difficulty, knowledgePoints, ...params } =
    problem;
  void id;
  void title;
  void question;
  void formula;
  void insight;
  void variantOf;
  void variantNo;
  // 难度/知识点是元数据（第 13 项），不参与求解参数比较。
  void difficulty;
  void knowledgePoints;
  return JSON.stringify(stableValue(params));
}

function makeShapeVariant(
  example: Extract<PuzzleProblem, { kind: 'shape' }>,
  random: () => number,
): Extract<PuzzleProblem, { kind: 'shape' }> | null {
  const rows = intBetween(random, 1, 4);
  const cols = intBetween(random, 1, 4);
  if (rows * cols < 4) return null;

  let cells: GridCell[] = fullGrid(rows, cols);
  let holes = 0;
  if (rows * cols >= 6) {
    holes = intBetween(random, 0, Math.min(2, rows * cols - 4));
    const pool = [...cells];
    for (let index = 0; index < holes; index += 1) {
      pool.splice(intBetween(random, 0, pool.length - 1), 1);
    }
    cells = pool;
  }

  const tally = tallyShapes(cells);
  if (tally.squares === 0 || tally.longs === 0) return null;
  if (example.ask === 'squares' && tally.squares === 0) return null;
  if (example.ask === 'longs' && tally.longs === 0) return null;

  const prefix = `这是一个 ${rows} 行 ${cols} 列的方格${holes ? `，其中挖掉了 ${holes} 格` : ''}。`;
  const question =
    example.ask === 'squares'
      ? `${prefix}请数一数：一共有多少个正方形？记得把不同大小的正方形都数进去。`
      : example.ask === 'longs'
        ? `${prefix}请数一数：一共有多少个四边不全相等的长方形？`
        : `${prefix}请数一数：有多少个正方形？有多少个四边不全相等的长方形？`;
  const formula =
    example.ask === 'squares'
      ? `正方形一共 ${tally.squares} 个`
      : example.ask === 'longs'
        ? `长方形一共 ${tally.longs} 个`
        : `正方形 ${tally.squares} 个，四边不全相等的长方形 ${tally.longs} 个`;

  return {
    ...example,
    cells,
    title: `${rows} 行 ${cols} 列的方格${holes ? '（缺角）' : ''}`,
    question,
    formula,
  };
}

function makeChickenVariant(
  example: Extract<PuzzleProblem, { kind: 'chicken' }>,
  random: () => number,
): Extract<PuzzleProblem, { kind: 'chicken' }> | null {
  const headUnit = example.headUnit ?? '个';
  const headNoun = example.headNoun ?? '头';
  const legUnit = example.legUnit ?? '条';
  const legNoun = example.legNoun ?? '腿';
  const countUnit = example.countUnit ?? '只';
  const countA = intBetween(random, 1, 9);
  const countB = intBetween(random, 1, 9);
  const heads = countA + countB;
  const legs = countA * example.animalA.legs + countB * example.animalB.legs;
  if (!solveByAssumption(heads, legs, example.animalA.legs, example.animalB.legs)) return null;

  return {
    ...example,
    heads,
    legs,
    title: `${example.animalA.name}和${example.animalB.name}`,
    question: `一共有 ${heads} ${headUnit}${headNoun}，${legs} ${legUnit}${legNoun}。${example.animalA.name}每${countUnit}有 ${example.animalA.legs} ${legUnit}${legNoun}，${example.animalB.name}每${countUnit}有 ${example.animalB.legs} ${legUnit}${legNoun}。${example.animalA.name}和${example.animalB.name}各有多少${countUnit}？`,
    formula: `${example.animalB.name} = (${legs} - ${heads}×${example.animalA.legs}) ÷ (${example.animalB.legs} - ${example.animalA.legs}) = ${countB} ${countUnit}，${example.animalA.name} = ${countA} ${countUnit}`,
  };
}

function makeTreesVariant(
  example: Extract<PuzzleProblem, { kind: 'trees' }>,
  random: () => number,
): Extract<PuzzleProblem, { kind: 'trees' }> | null {
  const gapMeters = intBetween(random, 2, 10);
  const segments = intBetween(random, 3, 20);
  const lengthMeters = gapMeters * segments;
  const solved = treeSegments(lengthMeters, gapMeters);
  const trees = treeCount(segments, example.mode);
  if (solved === null || trees < 0) return null;

  const modeLabel = treeModeLabel(example.mode);
  return {
    ...example,
    lengthMeters,
    gapMeters,
    title: example.mode === 'loop' ? '圆形花坛种花' : `${modeLabel}的小路`,
    question:
      example.mode === 'loop'
        ? `圆形花坛的周长是 ${lengthMeters} 米，沿着边缘每隔 ${gapMeters} 米种一棵。一共要种多少棵？`
        : `一条 ${lengthMeters} 米的小路，每隔 ${gapMeters} 米种一棵树，${modeLabel}。一共要种多少棵？`,
    formula: `${modeLabel}：段数 = ${lengthMeters} ÷ ${gapMeters} = ${segments} 段，棵数 = ${trees} 棵`,
  };
}

function makeTrianglesVariant(
  example: Extract<PuzzleProblem, { kind: 'triangles' }>,
  random: () => number,
  figures: readonly TriFigure[],
  index: VariantIndex,
): Extract<PuzzleProblem, { kind: 'triangles' }> | null {
  const current = Math.max(0, TRIANGLE_FIGURES.indexOf(example.figureId));
  const offset = index === 0 ? intBetween(random, 1, TRIANGLE_FIGURES.length - 1) : index;
  const figureId = TRIANGLE_FIGURES[(current + offset) % TRIANGLE_FIGURES.length] as TriangleProblem['figureId'];
  const figure = figures.find((item) => item.id === figureId);
  if (!figure || figure.triangles.length === 0) return null;

  return {
    ...example,
    figureId,
    title: TRIANGLE_LABELS[figureId],
    question: '请数一数：图中有多少个三角形？先找最小的，再找由几个小三角形拼成的。',
    formula: `图中共有 ${figure.triangles.length} 个三角形`,
  };
}

function makeJourneyVariant(
  example: Extract<PuzzleProblem, { kind: 'journey' }>,
  random: () => number,
): Extract<PuzzleProblem, { kind: 'journey' }> | null {
  const hours = intBetween(random, 2, 8);
  if (example.mode === 'meet') {
    const speedA = intBetween(random, 10, 60);
    const speedB = intBetween(random, 10, 60);
    const gapKm = (speedA + speedB) * hours;
    if (!solveJourney({ mode: 'meet', gapKm, speedA, speedB, headStartHours: 0 })) return null;
    return {
      ...example,
      mode: 'meet',
      gapKm,
      speedA,
      speedB,
      headStartHours: 0,
      title: '相向而行',
      question: `${example.nameA}和${example.nameB}相距 ${gapKm} 千米，同时出发相向而行。${example.nameA}每小时 ${speedA} 千米，${example.nameB}每小时 ${speedB} 千米。几小时后相遇？`,
      formula: `相遇时间 = 路程 ÷ 速度和 = ${gapKm} ÷ (${speedA} + ${speedB}) = ${hours} 小时`,
    };
  }

  const speedB = intBetween(random, 5, 30);
  const speedDiff = intBetween(random, 2, 20);
  const speedA = speedB + speedDiff;
  const gapKm = speedDiff * hours;
  if (!solveJourney({ mode: 'chase', gapKm, speedA, speedB, headStartHours: 0 })) return null;
  return {
    ...example,
    mode: 'chase',
    gapKm,
    speedA,
    speedB,
    headStartHours: 0,
    title: '后面的追上前面的',
    question: `${example.nameB}在前面，${example.nameA}在后面，两人相距 ${gapKm} 千米。${example.nameA}每小时 ${speedA} 千米，${example.nameB}每小时 ${speedB} 千米，同方向走。${example.nameA}出发后几小时追上？`,
    formula: `追及时间 = 路程差 ÷ 速度差 = ${gapKm} ÷ (${speedA} - ${speedB}) = ${hours} 小时`,
  };
}

function makeTankVariant(
  example: Extract<PuzzleProblem, { kind: 'tank' }>,
  random: () => number,
): Extract<PuzzleProblem, { kind: 'tank' }> | null {
  const hoursA =
    example.mode === 'two-fill'
      ? ([2, 3, 4, 5, 6, 8, 9, 10, 12, 14, 15, 16, 18, 20][intBetween(random, 0, 13)] ?? 6)
      : intBetween(random, 2, 12);
  const candidates: number[] = [];
  for (let hoursB = example.mode === 'two-fill' ? 2 : hoursA + 1; hoursB <= 20; hoursB += 1) {
    const divisor = example.mode === 'two-fill' ? hoursA + hoursB : hoursB - hoursA;
    if (divisor > 0 && (hoursA * hoursB) % divisor === 0) candidates.push(hoursB);
  }
  const hoursB = candidates[intBetween(random, 0, candidates.length - 1)];
  if (!hoursB) return null;
  const solved = solveTank(example.mode, hoursA, hoursB);
  if (!solved) return null;

  return {
    ...example,
    hoursA,
    hoursB,
    title: example.mode === 'two-fill' ? '两根水管一起灌水' : '一边进水一边排水',
    question:
      example.mode === 'two-fill'
        ? `甲管单独 ${hoursA} 小时灌满一池水，乙管单独 ${hoursB} 小时灌满。两管一起开，几小时灌满？`
        : `进水管单独 ${hoursA} 小时灌满，排水管单独 ${hoursB} 小时排空。两管一起开，几小时灌满？`,
    formula:
      example.mode === 'two-fill'
        ? `1 ÷ (1/${hoursA} + 1/${hoursB}) = ${solved.hours} 小时`
        : `1 ÷ (1/${hoursA} - 1/${hoursB}) = ${solved.hours} 小时`,
  };
}

function makeQueueVariant(
  example: Extract<PuzzleProblem, { kind: 'queue' }>,
  random: () => number,
): Extract<PuzzleProblem, { kind: 'queue' }> | null {
  if (example.mode === 'front-back') {
    const numA = intBetween(random, 1, 12);
    const numB = intBetween(random, 1, 12);
    const solved = solveQueue('front-back', numA, numB);
    if (!solved) return null;
    return {
      ...example,
      numA,
      numB,
      title: `前面 ${numA} 人，后面 ${numB} 人`,
      question: `${example.heroName}前面有 ${numA} 人，后面有 ${numB} 人，这一排一共有多少人？`,
      formula: `总人数 = ${numA} + ${numB} + 1 = ${solved.answer} 人`,
    };
  }

  if (example.mode === 'rank-both') {
    const numA = intBetween(random, 1, 15);
    const numB = intBetween(random, 1, 15);
    const solved = solveQueue('rank-both', numA, numB);
    if (!solved) return null;
    return {
      ...example,
      numA,
      numB,
      title: `从左第 ${numA}，从右第 ${numB}`,
      question: `从左往右数${example.heroName}排第 ${numA} 个，从右往左数排第 ${numB} 个，一共有多少人？`,
      formula: `总人数 = ${numA} + ${numB} - 1 = ${solved.answer} 人`,
    };
  }

  const numA = intBetween(random, 1, 10);
  const numB = numA + intBetween(random, 2, 12);
  const solved = solveQueue('between', numA, numB);
  if (!solved) return null;
  const partnerName = example.partnerName ?? '小红';
  return {
    ...example,
    numA,
    numB,
    title: '两人之间有几人',
    question: `从左数${example.heroName}排第 ${numA} 个，${partnerName}排第 ${numB} 个，两人之间有几个人？`,
    formula: `之间人数 = ${numB} - ${numA} - 1 = ${solved.answer} 人`,
  };
}

function makeBalanceVariant(
  example: Extract<PuzzleProblem, { kind: 'balance' }>,
  random: () => number,
): Extract<PuzzleProblem, { kind: 'balance' }> | null {
  const finalCount = intBetween(random, 3, 15);
  // moveCount 必须小于 finalCount，否则 countB 为负，题面会出现负数个数
  const moveCount = intBetween(random, 1, Math.min(8, finalCount - 1));
  const countA = finalCount + moveCount;
  const countB = finalCount - moveCount;
  if (!solveBalance(countA, countB)) return null;

  return {
    ...example,
    countA,
    countB,
    title: `${example.rowALabel}和${example.rowBLabel}一样多`,
    question: `${example.rowALabel}有 ${countA} 个${example.itemName}，${example.rowBLabel}有 ${countB} 个${example.itemName}。从${example.rowALabel}拿几个到${example.rowBLabel}，两边就一样多？`,
    formula: `移动数 = (${countA} - ${countB}) ÷ 2 = ${moveCount}，最后都是 ${finalCount} 个`,
  };
}

function makeSegmentVariant(
  example: Extract<PuzzleProblem, { kind: 'segment' }>,
  random: () => number,
): Extract<PuzzleProblem, { kind: 'segment' }> | null {
  const { labelSmall, labelLarge, unitLabel } = example;

  if (example.mode === 'sum-diff') {
    const small = intBetween(random, 2, 20);
    const diff = intBetween(random, 1, 10) * 2;
    const sum = small * 2 + diff;
    if (!solveSegment({ mode: 'sum-diff', valA: sum, valB: diff })) return null;
    return {
      ...example,
      valA: sum,
      valB: diff,
      title: `${labelLarge}比${labelSmall}多 ${diff} ${unitLabel}`,
      question: `${labelLarge}和${labelSmall}一共有 ${sum} ${unitLabel}，${labelLarge}比${labelSmall}多 ${diff} ${unitLabel}。${labelSmall}和${labelLarge}各有多少${unitLabel}？`,
      formula: `${labelSmall} = (${sum} - ${diff}) ÷ 2 = ${small} ${unitLabel}，${labelLarge} = ${small + diff} ${unitLabel}`,
    };
  }

  if (example.mode === 'sum-mult') {
    const small = intBetween(random, 2, 15);
    const mult = intBetween(random, 2, 9);
    const sum = small * (mult + 1);
    if (!solveSegment({ mode: 'sum-mult', valA: sum, valB: mult })) return null;
    return {
      ...example,
      valA: sum,
      valB: mult,
      title: `${labelLarge}是${labelSmall}的 ${mult} 倍`,
      question: `${labelLarge}和${labelSmall}一共有 ${sum} ${unitLabel}，${labelLarge}是${labelSmall}的 ${mult} 倍。${labelSmall}和${labelLarge}各有多少${unitLabel}？`,
      formula: `${labelSmall} = ${sum} ÷ (${mult} + 1) = ${small} ${unitLabel}，${labelLarge} = ${small} × ${mult} = ${small * mult} ${unitLabel}`,
    };
  }

  if (example.mode === 'diff-mult') {
    const small = intBetween(random, 2, 15);
    const mult = intBetween(random, 2, 9);
    const diff = small * (mult - 1);
    if (!solveSegment({ mode: 'diff-mult', valA: diff, valB: mult })) return null;
    return {
      ...example,
      valA: diff,
      valB: mult,
      title: `${labelLarge}比${labelSmall}多 ${diff} ${unitLabel}`,
      question: `${labelLarge}是${labelSmall}的 ${mult} 倍，且比${labelSmall}多 ${diff} ${unitLabel}。${labelSmall}和${labelLarge}各有多少${unitLabel}？`,
      formula: `${labelSmall} = ${diff} ÷ (${mult} - 1) = ${small} ${unitLabel}，${labelLarge} = ${small} × ${mult} = ${small * mult} ${unitLabel}`,
    };
  }

  const targetMult = intBetween(random, 2, 5);
  const smallNow = intBetween(random, 2, 15);
  const years = intBetween(random, 1, 10);
  const targetSmall = smallNow + years;
  const diff = (targetMult - 1) * targetSmall;
  const largeNow = smallNow + diff;
  if (!solveSegment({ mode: 'age-diff', valA: smallNow, valB: largeNow, targetMult })) return null;
  return {
    ...example,
    valA: smallNow,
    valB: largeNow,
    targetMult,
    title: `${labelLarge}是${labelSmall}的 ${targetMult} 倍`,
    question: `今年${labelSmall} ${smallNow} 岁，${labelLarge} ${largeNow} 岁。再过几年，${labelLarge}的年龄正好是${labelSmall}的 ${targetMult} 倍？`,
    formula: `年龄差 = ${diff} 岁，${targetMult} 倍时${labelSmall} = ${diff} ÷ ${targetMult - 1} = ${targetSmall} 岁，需过 ${years} 年`,
  };
}

function makeCombinationVariant(
  example: Extract<PuzzleProblem, { kind: 'combination' }>,
  random: () => number,
): Extract<PuzzleProblem, { kind: 'combination' }> | null {
  const groups = example.groups.map((group) => ({
    label: group.label,
    items: group.items.slice(0, intBetween(random, 1, group.items.length)),
  }));
  const counts = groups.map((group) => group.items.length);
  const solved = solveCombination(counts);
  if (!solved) return null;

  return {
    ...example,
    groups,
    title: '搭配一共有多少种',
    question: `搭配时，${groups.map((group) => `${group.label}有 ${group.items.length} 种选择`).join('，')}。每种各选一个，一共有多少种搭配？`,
    formula: `${counts.join(' × ')} = ${solved.total} 种`,
  };
}

function makeSubstitutionVariant(
  example: Extract<PuzzleProblem, { kind: 'substitution' }>,
  random: () => number,
): Extract<PuzzleProblem, { kind: 'substitution' }> | null {
  const chain = example.chain.map((link) => ({
    ...link,
    fromCount: intBetween(random, 2, 5),
    toCount: 1,
  }));
  const solved = solveSubstitution(chain);
  if (!solved || !Number.isInteger(solved.multiplier)) return null;
  const first = chain[0];
  const last = chain[chain.length - 1];
  if (!first || !last) return null;

  return {
    ...example,
    chain,
    title: `${first.fromName}换${last.toName}`,
    question: `${chain.map((link) => `${link.fromCount} 个${link.fromName}可以换 ${link.toCount} 个${link.toName}`).join('，')}。1 个${last.toName}要几个${first.fromName}？`,
    formula: `${chain.map((link) => link.fromCount).join(' × ')} = ${solved.multiplier} 个${first.fromName}`,
  };
}

function makeAverageVariant(
  example: Extract<PuzzleProblem, { kind: 'average' }>,
  random: () => number,
): Extract<PuzzleProblem, { kind: 'average' }> | null {
  const count = example.values.length;
  const average = intBetween(random, 3, 12);
  const values: number[] = [];
  for (let index = 0; index < count - 1; index += 1) {
    values.push(Math.max(0, average + intBetween(random, -2, 2)));
  }
  const last = average * count - values.reduce((sum, value) => sum + value, 0);
  if (last < 0 || last > average * 3) return null;
  values.push(last);
  if (!solveAverage(values)) return null;

  return {
    ...example,
    values,
    title: `${example.rowLabel}的平均数`,
    question: `${example.rowLabel}分别是 ${values.join('、')} ${example.unitLabel}。平均数是多少${example.unitLabel}？`,
    formula: `(${values.join(' + ')}) ÷ ${count} = ${average} ${example.unitLabel}`,
  };
}

function makeAreaVariant(
  example: Extract<PuzzleProblem, { kind: 'area' }>,
  random: () => number,
): Extract<PuzzleProblem, { kind: 'area' }> | null {
  const partCount = intBetween(random, 1, 3);
  const parts = Array.from({ length: partCount }, (_, index) => ({
    label: example.parts[index]?.label ?? `第 ${index + 1} 块`,
    widthMeters: intBetween(random, 2, 9),
    heightMeters: intBetween(random, 2, 9),
  }));
  const solved = solveArea(parts);
  if (!solved) return null;

  return {
    ...example,
    parts,
    title: '组合图形的面积',
    question: `一个组合图形可以分成 ${partCount} 个长方形：${parts.map((part) => `${part.label}宽 ${part.widthMeters} 米、高 ${part.heightMeters} 米`).join('，')}。总面积是多少平方米？`,
    formula: `${parts.map((part) => `${part.widthMeters}×${part.heightMeters}`).join(' + ')} = ${solved.total} 平方米`,
  };
}

function makeRemainderVariant(
  example: Extract<PuzzleProblem, { kind: 'remainder' }>,
  random: () => number,
): Extract<PuzzleProblem, { kind: 'remainder' }> | null {
  const groupSize = intBetween(random, 2, 9);
  const groups = intBetween(random, 2, 9);
  const remainder = intBetween(random, 1, groupSize - 1);
  const totalItems = groups * groupSize + remainder;
  if (!solveRemainder(totalItems, groupSize)) return null;

  return {
    ...example,
    totalItems,
    groupSize,
    title: `${example.itemName}装${example.containerName}`,
    question: `一共有 ${totalItems} 个${example.itemName}，每个${example.containerName}装 ${groupSize} 个。能装满几个${example.containerName}，还剩几个${example.itemName}？`,
    formula: `${totalItems} ÷ ${groupSize} = ${groups} 个${example.containerName}，剩 ${remainder} 个${example.itemName}`,
  };
}

function makeSurplusVariant(
  example: Extract<PuzzleProblem, { kind: 'surplus' }>,
  random: () => number,
): Extract<PuzzleProblem, { kind: 'surplus' }> | null {
  const persons = intBetween(random, 5, 15);
  const perA = intBetween(random, 2, 7);
  const perDiff = intBetween(random, 1, 3);
  const perB = perA + perDiff;
  const totalDiff = persons * perDiff;
  // 保持原题的盈亏类型：一盈一亏 / 两盈 / 两亏，变式不换题型味道。
  let balanceA: number;
  if (example.balanceA > 0 && example.balanceB > 0) {
    balanceA = totalDiff + intBetween(random, 1, 8);
  } else if (example.balanceA < 0 && example.balanceB < 0) {
    balanceA = -intBetween(random, 1, Math.min(8, perA * persons - 1));
  } else {
    if (totalDiff < 2) return null;
    balanceA = intBetween(random, 1, totalDiff - 1);
  }
  const balanceB = balanceA - totalDiff;
  const solved = solveSurplus({ perA, perB, balanceA, balanceB });
  if (!solved || solved.persons !== persons) return null;

  const unit = example.unitLabel;
  return {
    ...example,
    perA,
    perB,
    balanceA,
    balanceB,
    title: `分${example.itemName}的两种分法`,
    question: `把一堆${example.itemName}分给${example.receiverLabel}。每人分 ${perA} ${unit}，${surplusBalanceText(balanceA, unit)}；每人分 ${perB} ${unit}，${surplusBalanceText(balanceB, unit)}。一共有几人？这堆${example.itemName}一共有多少${unit}？`,
    formula: `人数 = (${surplusBalanceText(balanceA, unit)}与${surplusBalanceText(balanceB, unit)}相差 ${totalDiff} ${unit}) ÷ (${perB} - ${perA}) = ${persons} 人，总数 = ${solved.total} ${unit}`,
  };
}

function makeCycleVariant(
  example: Extract<PuzzleProblem, { kind: 'cycle' }>,
  random: () => number,
): Extract<PuzzleProblem, { kind: 'cycle' }> | null {
  const length = example.items.length;
  if (length < 2) return null;
  // 轮换起点 + 换目标数：图案顺序变了，周期方法不变。
  const offset = intBetween(random, 0, length - 1);
  const items = example.items.map((_, index) => example.items[(index + offset) % length]!);
  const countIndex = example.mode === 'count' ? (example.countIndex ?? 0) - offset : example.countIndex;
  const normalizedCountIndex = countIndex === undefined ? undefined : ((countIndex % length) + length) % length;
  const target = intBetween(random, length * 2 + 1, 60);
  const solved = solveCycle(length, target, normalizedCountIndex ?? 0);
  if (!solved) return null;

  const patternText = items.map((item) => item.label).join('、');
  const answerItem = items[solved.answerIndex]!;
  const countItem = items[normalizedCountIndex ?? 0]!;
  return {
    ...example,
    items,
    target,
    ...(normalizedCountIndex === undefined ? {} : { countIndex: normalizedCountIndex }),
    title: example.mode === 'nth' ? `第 ${target} 个是什么` : `前 ${target} 个里有几个${countItem.label}`,
    question:
      example.mode === 'nth'
        ? `图案按${patternText}的顺序一个接一个重复出现。第 ${target} 个图案是什么？`
        : `图案按${patternText}的顺序一个接一个重复出现。前 ${target} 个图案里，${countItem.label}一共有几个？`,
    formula:
      example.mode === 'nth'
        ? `${target} ÷ ${length} = ${solved.groups} 组余 ${solved.remainder}，第 ${target} 个是${answerItem.label}`
        : `${target} ÷ ${length} = ${solved.groups} 组余 ${solved.remainder}，${countItem.label}一共 ${solved.count} 个`,
  };
}

function generateVariant(
  example: PuzzleProblem,
  random: () => number,
  figures: readonly TriFigure[],
  index: VariantIndex,
): PuzzleProblem | null {
  switch (example.kind) {
    case 'shape':
      return makeShapeVariant(example, random);
    case 'chicken':
      return makeChickenVariant(example, random);
    case 'trees':
      return makeTreesVariant(example, random);
    case 'triangles':
      return makeTrianglesVariant(example, random, figures, index);
    case 'journey':
      return makeJourneyVariant(example, random);
    case 'tank':
      return makeTankVariant(example, random);
    case 'queue':
      return makeQueueVariant(example, random);
    case 'balance':
      return makeBalanceVariant(example, random);
    case 'segment':
      return makeSegmentVariant(example, random);
    case 'combination':
      return makeCombinationVariant(example, random);
    case 'substitution':
      return makeSubstitutionVariant(example, random);
    case 'average':
      return makeAverageVariant(example, random);
    case 'area':
      return makeAreaVariant(example, random);
    case 'remainder':
      return makeRemainderVariant(example, random);
    case 'surplus':
      return makeSurplusVariant(example, random);
    case 'cycle':
      return makeCycleVariant(example, random);
  }
}

/**
 * 生成固定变式。index 为 1 / 2；同一个例题的同一个编号结果稳定。
 * 三角形题需要传入图集，其他题型可以不传。
 */
export function buildVariant(
  example: PuzzleProblem,
  index: 1 | 2,
  figures: readonly TriFigure[] = [],
): PuzzleProblem | null {
  const random = mulberry32(hashString(`${example.id}::v${index}`));
  const avoid = new Set([variantParamsKey(example)]);
  if (index === 2) {
    const first = buildVariant(example, 1, figures);
    if (first) avoid.add(variantParamsKey(first));
  }

  for (let attempt = 0; attempt < 24; attempt += 1) {
    const candidate = generateVariant(example, random, figures, index);
    if (!candidate || avoid.has(variantParamsKey(candidate))) continue;
    return {
      ...candidate,
      id: variantId(example.id, index),
      variantOf: example.id,
      variantNo: index,
      // 变式继承例题的难度与知识点元数据（第 13 项）。
      difficulty: example.difficulty,
      knowledgePoints: example.knowledgePoints,
    };
  }
  return null;
}

/** 生成随机变式；同一个 seed 结果稳定，便于刷新与分享。 */
export function buildRandomVariant(
  example: PuzzleProblem,
  seed: number,
  figures: readonly TriFigure[] = [],
): PuzzleProblem | null {
  if (!Number.isInteger(seed) || seed < 1 || seed > RANDOM_VARIANT_SEED_MAX) return null;
  const random = mulberry32(hashString(`${example.id}::r${seed}`));
  const exampleKey = variantParamsKey(example);

  for (let attempt = 0; attempt < 24; attempt += 1) {
    const candidate = generateVariant(example, random, figures, 0);
    if (!candidate || variantParamsKey(candidate) === exampleKey) continue;
    return {
      ...candidate,
      id: variantId(example.id, 0, seed),
      variantOf: example.id,
      variantNo: 0,
      difficulty: example.difficulty,
      knowledgePoints: example.knowledgePoints,
    };
  }
  return null;
}
