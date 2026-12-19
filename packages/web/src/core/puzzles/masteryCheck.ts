import type { TriFigure } from '@/data/puzzles/figures';
import { fullGrid, tallyShapes } from './geometry';
import type { PuzzleProblem } from './types';
import {
  gcd,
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

/**
 * 讲后理解检验（思维动画馆第二批第 8 项）。
 *
 * 播完后出 3 道变式小题：同模型换数字 / 同数字换情境 / 未知量换位置，
 * 首答全对才算掌握。掌握与「听完」（seen）分开记录：
 * seen 用 starsprout.puzzle.seen.v1，本模块用 starsprout.puzzle.mastery.v1，
 * IndexedDB v4 不动，也不进家长报告。
 *
 * 生成是纯函数：同一道题（原题或变式）每次生成同样的 3 道检查题，
 * 答案全部由 wordProblems / geometry 的 solver 或构造式算出，不写死。
 * balance 随机变式可能生成负数 countB（既有问题，不在本项修 variants），
 * 这里先把数量归一化到安全的正数再出题，避开负数文案。
 */

export type MasteryCheckVariant = 'same-model' | 'same-numbers' | 'unknown-moved';

export interface MasteryCheck {
  id: string;
  variant: MasteryCheckVariant;
  /** 变式类型给孩子看的短标签 */
  variantLabel: string;
  prompt: string;
  answer: number;
  unit: string;
  /** 3 个选项，含正确答案，顺序由题目 id 确定性打散 */
  options: number[];
  /**
   * 答错时给拆解支架（第 9 项）的提示语：只指方向，不直接给答案。
   * 本项只预留接口，不实现拆解本身。
   */
  scaffoldHint: string;
}

/**
 * 第 9 项错题拆解支架的请求接口（本项预留）：
 * 答错时把原题、检查题与孩子选的答案一起传给支架，
 * 支架据此拆小步；本项答错只温和提示、可重试，无惩罚、无红叉。
 */
export interface MasteryScaffoldRequest {
  problem: PuzzleProblem;
  check: MasteryCheck;
  chosenAnswer: number;
}

export type MasteryScaffoldHandler = (request: MasteryScaffoldRequest) => void;

const VARIANT_LABELS: Record<MasteryCheckVariant, string> = {
  'same-model': '换个数字',
  'same-numbers': '换个情境',
  'unknown-moved': '换个问法',
};

function hashText(text: string): number {
  let hash = 0;
  for (const char of text) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
  return hash;
}

function makeOptions(answer: number, seedKey: string): number[] {
  const step = answer >= 20 ? 5 : answer >= 10 ? 2 : 1;
  const candidates = [answer, answer + step, answer - step >= 0 ? answer - step : answer + step * 2];
  const options = [...new Set(candidates)];
  while (options.length < 3) options.push(answer + step * (options.length + 1));
  // 确定性洗牌：同一道题选项顺序稳定，方便孩子重看、测试断言。
  let seed = hashText(seedKey) || 1;
  for (let i = options.length - 1; i > 0; i -= 1) {
    seed = (seed * 1103515245 + 12345) >>> 0;
    const j = seed % (i + 1);
    [options[i], options[j]] = [options[j] as number, options[i] as number];
  }
  return options;
}

interface CheckDraft {
  variant: MasteryCheckVariant;
  prompt: string;
  answer: number;
  unit: string;
  scaffoldHint: string;
}

function finalize(problem: PuzzleProblem, drafts: CheckDraft[]): MasteryCheck[] {
  return drafts.map((draft) => ({
    id: `${problem.id}-mastery-${draft.variant}`,
    variant: draft.variant,
    variantLabel: VARIANT_LABELS[draft.variant],
    prompt: draft.prompt,
    answer: draft.answer,
    unit: draft.unit,
    options: makeOptions(draft.answer, `${problem.id}:${draft.variant}`),
    scaffoldHint: draft.scaffoldHint,
  }));
}

function shapeChecks(problem: Extract<PuzzleProblem, { kind: 'shape' }>): CheckDraft[] {
  const askName = problem.ask === 'squares' ? '正方形' : problem.ask === 'longs' ? '长方形' : '正方形和长方形';
  const tally = tallyShapes(problem.cells);
  const total = problem.ask === 'squares' ? tally.squares : problem.ask === 'longs' ? tally.longs : tally.total;
  const groups = tally.groups.filter((group) =>
    problem.ask === 'both' ? true : problem.ask === 'squares' ? group.square : !group.square,
  );
  const rows = Math.max(...problem.cells.map((cell) => cell.r)) + 1;
  const cols = Math.max(...problem.cells.map((cell) => cell.c)) + 1;
  const [newRows, newCols] = rows === 2 && cols === 3 ? [3, 3] : [2, 3];
  const newTally = tallyShapes(fullGrid(newRows, newCols));
  const newTotal =
    problem.ask === 'squares' ? newTally.squares : problem.ask === 'longs' ? newTally.longs : newTally.total;
  const smallest = groups[0];
  const rest = smallest ? total - smallest.count : 0;
  return [
    {
      variant: 'same-model',
      prompt: `一个 ${newRows} 行 ${newCols} 列的完整方格里，一共有几个${askName}？`,
      answer: newTotal,
      unit: '个',
      scaffoldHint: '先数最小的，再数大一点的，一层一层来。',
    },
    {
      variant: 'same-numbers',
      prompt: `把刚才的图形印在卡片上，${askName}一共有几个？`,
      answer: total,
      unit: '个',
      scaffoldHint: '图形没变，个数也不会变，按大小再数一遍。',
    },
    smallest && rest > 0
      ? {
          variant: 'unknown-moved',
          prompt: `一共有 ${total} 个${askName}，最小的那种有 ${smallest.count} 个，其余有几个？`,
          answer: rest,
          unit: '个',
          scaffoldHint: '用总数减去已经知道的那一种。',
        }
      : {
          variant: 'unknown-moved',
          prompt: `一共有 ${total} 个${askName}，全部都是同一种大小，这种有几个？`,
          answer: total,
          unit: '个',
          scaffoldHint: '全部都是同一种，个数就是总数。',
        },
  ];
}

const TRI_FIGURE_TEXT: Record<string, string> = {
  diagonal: '一条对角线切开的长方形',
  midpoint: '连起三边中点的大三角形',
  fan: '从顶点引出两条线的大三角形',
  'square-cross': '画了两条对角线的正方形',
  'fan-one': '从顶点引出一条线的大三角形',
  'center-point': '中心点连起三个顶点的大三角形',
  'fan-three': '从顶点引出三条线的大三角形',
  'tri-grid-3': '边长三等分的三角格',
};

function triangleChecks(
  problem: Extract<PuzzleProblem, { kind: 'triangles' }>,
  figures: readonly TriFigure[],
): CheckDraft[] {
  const figure = figures.find((item) => item.id === problem.figureId);
  const total = figure?.triangles.length ?? 0;
  const sizes = [...new Set((figure?.triangles ?? []).map((item) => item.size))].sort((a, b) => a - b);
  const smallestCount = figure?.triangles.filter((item) => item.size === sizes[0]).length ?? 0;
  const other = figures.find((item) => item.id !== problem.figureId);
  const rest = total - smallestCount;
  return [
    other
      ? {
          variant: 'same-model' as const,
          prompt: `${TRI_FIGURE_TEXT[other.id] ?? '另一个图形'}里，一共有几个三角形？`,
          answer: other.triangles.length,
          unit: '个',
          scaffoldHint: '先找最小的，再看几个能拼成更大的。',
        }
      : {
          variant: 'same-model' as const,
          prompt: '从大三角形顶点引出 1 条线到对边，一共有几个三角形？',
          answer: 3,
          unit: '个',
          scaffoldHint: '两个小的，再加上拼起来的大三角形。',
        },
    {
      variant: 'same-numbers',
      prompt: `把刚才的图形印在贴纸上，一共有几个三角形？`,
      answer: total,
      unit: '个',
      scaffoldHint: '图形没变，按大小一层层再数一遍。',
    },
    rest > 0
      ? {
          variant: 'unknown-moved' as const,
          prompt: `一共有 ${total} 个三角形，最小的有 ${smallestCount} 个，其余有几个？`,
          answer: rest,
          unit: '个',
          scaffoldHint: '用总数减去最小的那一种。',
        }
      : {
          variant: 'unknown-moved' as const,
          prompt: `一共有 ${total} 个三角形，全部都是最小的，这种有几个？`,
          answer: total,
          unit: '个',
          scaffoldHint: '全部都是同一种，个数就是总数。',
        },
  ];
}

function chickenChecks(problem: Extract<PuzzleProblem, { kind: 'chicken' }>): CheckDraft[] {
  const { animalA: a, animalB: b } = problem;
  const headUnit = problem.headUnit ?? '个';
  const headNoun = problem.headNoun ?? '头';
  const legUnit = problem.legUnit ?? '条';
  const legNoun = problem.legNoun ?? '腿';
  const countUnit = problem.countUnit ?? '只';
  const solved = solveByAssumption(problem.heads, problem.legs, a.legs, b.legs) ?? {
    countA: 3,
    countB: 2,
    assumedLegs: 0,
    extraLegs: 0,
    extraPerSwap: b.legs - a.legs,
  };
  const heads = solved.countA + solved.countB;
  const legs = solved.countA * a.legs + solved.countB * b.legs;
  const newCountA = solved.countA + 1;
  const newCountB = solved.countB + 1;
  const newHeads = newCountA + newCountB;
  const newLegs = newCountA * a.legs + newCountB * b.legs;
  return [
    {
      variant: 'same-model',
      prompt: `${a.name}和${b.name}共 ${newHeads} ${headUnit}${headNoun}、${newLegs} ${legUnit}${legNoun}，${b.name}有几${countUnit}？`,
      answer: newCountB,
      unit: countUnit,
      scaffoldHint: `先假设全是${a.name}，再看多出来的${legNoun}。`,
    },
    {
      variant: 'same-numbers',
      prompt: `换个地方数：共 ${heads} ${headUnit}${headNoun}、${legs} ${legUnit}${legNoun}，${b.name}有几${countUnit}？`,
      answer: solved.countB,
      unit: countUnit,
      scaffoldHint: '数字没变，假设法照样用。',
    },
    {
      variant: 'unknown-moved',
      prompt: `共 ${heads} ${headUnit}${headNoun}，${b.name}有 ${solved.countB} ${countUnit}，${a.name}有几${countUnit}？`,
      answer: solved.countA,
      unit: countUnit,
      scaffoldHint: '用总数减去已经知道的那一种。',
    },
  ];
}

function treeChecks(problem: Extract<PuzzleProblem, { kind: 'trees' }>): CheckDraft[] {
  const segments = treeSegments(problem.lengthMeters, problem.gapMeters) ?? 4;
  const count = treeCount(segments, problem.mode);
  const modeText = treeModeLabel(problem.mode);
  const newSegments = segments + 2;
  const newLength = newSegments * problem.gapMeters;
  const inverseSegments = problem.mode === 'both' ? count - 1 : problem.mode === 'none' ? count + 1 : count;
  return [
    {
      variant: 'same-model',
      prompt: `${newLength} 米的小路每隔 ${problem.gapMeters} 米种一棵，${modeText}，种几棵？`,
      answer: treeCount(newSegments, problem.mode),
      unit: '棵',
      scaffoldHint: '先用总长除以间隔数段数，再看两端。',
    },
    {
      variant: 'same-numbers',
      prompt: `${problem.lengthMeters} 米长廊每隔 ${problem.gapMeters} 米挂一盏灯，${modeText}，挂几盏？`,
      answer: count,
      unit: '盏',
      scaffoldHint: '段数没变，灯和树的数法一样。',
    },
    {
      variant: 'unknown-moved',
      prompt: `一共种了 ${count} 棵树，${modeText}，小路被分成了几段？`,
      answer: inverseSegments,
      unit: '段',
      scaffoldHint: '想想棵数和段数差几，倒着算回去。',
    },
  ];
}

function journeyChecks(problem: Extract<PuzzleProblem, { kind: 'journey' }>): CheckDraft[] {
  const solved = solveJourney(problem) ?? { hours: 2, leadKm: problem.gapKm, walkedA: 0, walkedB: 0 };
  const rate = problem.mode === 'meet' ? problem.speedA + problem.speedB : problem.speedA - problem.speedB;
  const hours = Number.isInteger(solved.hours) ? solved.hours : Math.max(1, Math.round(solved.hours));
  const gap = rate * hours;
  const newHours = hours + 1;
  const meet = problem.mode === 'meet';
  return [
    {
      variant: 'same-model',
      prompt: meet
        ? `两车相距 ${rate * newHours} 千米相向而行，每小时一共走 ${rate} 千米，几小时相遇？`
        : `快车每小时比慢车多走 ${rate} 千米，相距 ${rate * newHours} 千米，几小时追上？`,
      answer: newHours,
      unit: '小时',
      scaffoldHint: meet ? '用距离除以两人的速度和。' : '用距离除以两人的速度差。',
    },
    {
      variant: 'same-numbers',
      prompt: meet
        ? `两艘船相距 ${gap} 千米相向而行，每小时一共走 ${rate} 千米，几小时相遇？`
        : `两辆车同方向走，相距 ${gap} 千米，每小时追上 ${rate} 千米，几小时追上？`,
      answer: hours,
      unit: '小时',
      scaffoldHint: '数字没变，还是用距离除以每小时走的。',
    },
    {
      variant: 'unknown-moved',
      prompt: meet
        ? `每小时一共走 ${rate} 千米，${hours} 小时相遇，出发时相距几千米？`
        : `每小时追上 ${rate} 千米，${hours} 小时追上，出发时相距几千米？`,
      answer: gap,
      unit: '千米',
      scaffoldHint: '把每小时走的乘上小时数。',
    },
  ];
}

function tankChecks(problem: Extract<PuzzleProblem, { kind: 'tank' }>): CheckDraft[] {
  const solved = solveTank(problem.mode, problem.hoursA, problem.hoursB) ?? {
    partA: [1, 6] as [number, number],
    partB: [1, 3] as [number, number],
    net: [1, 2] as [number, number],
    hours: 2,
    ticks: 6,
  };
  const netDenominator = solved.net[1] / gcd(solved.net[0], solved.net[1]);
  const twoFill = problem.mode === 'two-fill';
  const [newA, newB, newHours] =
    twoFill && problem.hoursA === 4 && problem.hoursB === 4 ? [6, 3, 2] : twoFill ? [4, 4, 2] : [3, 6, 6];
  return [
    {
      variant: 'same-model',
      prompt: twoFill
        ? `甲管 ${newA} 小时、乙管 ${newB} 小时灌满一池水，合开几小时灌满？`
        : `进水管 ${newA} 小时灌满、排水管 ${newB} 小时排空，合开几小时灌满？`,
      answer: newHours,
      unit: '小时',
      scaffoldHint: '先算每小时一共灌几分之几，再用 1 除以它。',
    },
    {
      variant: 'same-numbers',
      prompt: twoFill
        ? `一项工作甲 ${problem.hoursA} 小时、乙 ${problem.hoursB} 小时做完，合作几小时做完？`
        : `水箱进水管 ${problem.hoursA} 小时灌满、漏水 ${problem.hoursB} 小时漏空，合开几小时灌满？`,
      answer: solved.hours,
      unit: '小时',
      scaffoldHint: '把整池水看成 1，每小时的先加减好。',
    },
    {
      variant: 'unknown-moved',
      // 每小时灌的分数分子未必是 1，问法不能写死「几分之一」。
      prompt: `合开每小时灌整池的几分之几？约分后分母是几？`,
      answer: netDenominator,
      unit: '',
      scaffoldHint: '先把两个每小时的分数加减，再约分。',
    },
  ];
}

function queueChecks(problem: Extract<PuzzleProblem, { kind: 'queue' }>): CheckDraft[] {
  const solved = solveQueue(problem.mode, problem.numA, problem.numB) ?? {
    total: problem.numA + problem.numB + 1,
    answer: problem.numA + problem.numB + 1,
    heroIndex: problem.numA,
  };
  const hero = problem.heroName;
  const partner = problem.partnerName ?? '另一位同学';
  if (problem.mode === 'front-back') {
    return [
      {
        variant: 'same-model',
        prompt: `${hero}前面 ${problem.numA + 2} 人、后面 ${problem.numB + 1} 人，一共几人？`,
        answer: problem.numA + 2 + problem.numB + 1 + 1,
        unit: '人',
        scaffoldHint: '前面加后面，别忘了加上自己。',
      },
      {
        variant: 'same-numbers',
        prompt: `排队买票，${hero}前面 ${problem.numA} 人、后面 ${problem.numB} 人，一共几人？`,
        answer: solved.answer,
        unit: '人',
        scaffoldHint: '数字没变，还是别漏掉自己。',
      },
      {
        variant: 'unknown-moved',
        prompt: `一共 ${solved.total} 人，${hero}前面 ${problem.numA} 人，${hero}后面几人？`,
        answer: problem.numB,
        unit: '人',
        scaffoldHint: '用总人数减去前面的人，再减去自己。',
      },
    ];
  }
  if (problem.mode === 'rank-both') {
    return [
      {
        variant: 'same-model',
        prompt: `${hero}从左数第 ${problem.numA + 1} 个、从右数第 ${problem.numB + 2} 个，一共几人？`,
        answer: problem.numA + 1 + problem.numB + 2 - 1,
        unit: '人',
        scaffoldHint: '两边加起来，重复数的自己减掉一次。',
      },
      {
        variant: 'same-numbers',
        prompt: `站成一排拍照，${hero}从左数第 ${problem.numA} 个、从右数第 ${problem.numB} 个，一共几人？`,
        answer: solved.answer,
        unit: '人',
        scaffoldHint: '数字没变，自己被数了两次。',
      },
      {
        variant: 'unknown-moved',
        prompt: `一共 ${solved.total} 人，${hero}从左数第 ${problem.numA} 个，从右数第几个？`,
        answer: problem.numB,
        unit: '个',
        scaffoldHint: '用总人数减去左边的位次，再加回自己。',
      },
    ];
  }
  return [
    {
      variant: 'same-model',
      prompt: `${hero}排第 ${problem.numA + 1} 个、${partner}排第 ${problem.numB + 3} 个，之间几人？`,
      answer: problem.numB + 3 - (problem.numA + 1) - 1,
      unit: '人',
      scaffoldHint: '用后面的位次减前面的，再减去一个人。',
    },
    {
      variant: 'same-numbers',
      prompt: `排队做操，${hero}排第 ${problem.numA} 个、${partner}排第 ${problem.numB} 个，之间几人？`,
      answer: solved.answer,
      unit: '人',
      scaffoldHint: '之间不算两头的他们两个人。',
    },
    {
      variant: 'unknown-moved',
      prompt: `${hero}排第 ${problem.numA} 个，之间有 ${solved.answer} 人，${partner}排第几个？`,
      answer: problem.numB,
      unit: '个',
      scaffoldHint: '从前面的位次往后数，跳过中间的人。',
    },
  ];
}

function balanceChecks(problem: Extract<PuzzleProblem, { kind: 'balance' }>): CheckDraft[] {
  // 既有问题：随机变式可能生成负数 countB。这里只归一化出题数字，
  // 不动 variants 代码，也不把负数写进检查题文案。
  let hi = Math.max(problem.countA, problem.countB);
  let lo = Math.min(problem.countA, problem.countB);
  if (lo < 0 || !solveBalance(hi, lo)) {
    const finalCount = Math.max(5, Math.abs(lo) + 3);
    hi = finalCount + 3;
    lo = finalCount - 3;
  }
  const solved = solveBalance(hi, lo) as { diff: number; moveCount: number; finalCount: number };
  const hiLabel = problem.countA >= problem.countB ? problem.rowALabel : problem.rowBLabel;
  const loLabel = problem.countA >= problem.countB ? problem.rowBLabel : problem.rowALabel;
  return [
    {
      variant: 'same-model',
      prompt: `${hiLabel}有 ${hi + 4} 个${problem.itemName}、${loLabel}有 ${lo + 2} 个，移几个就一样多？`,
      answer: solved.moveCount + 1,
      unit: '个',
      scaffoldHint: '先算多出几个，再把多出的一半移过去。',
    },
    {
      variant: 'same-numbers',
      prompt: `两筐橘子一筐 ${hi} 个、一筐 ${lo} 个，从多的移几个到少的就一样多？`,
      answer: solved.moveCount,
      unit: '个',
      scaffoldHint: '数字没变，还是只移多出来的一半。',
    },
    {
      variant: 'unknown-moved',
      prompt: `移完后每边 ${solved.finalCount} 个，一共移了 ${solved.moveCount} 个，原来多的一边几个？`,
      answer: hi,
      unit: '个',
      scaffoldHint: '把移走的加回移完后的个数。',
    },
  ];
}

function segmentChecks(problem: Extract<PuzzleProblem, { kind: 'segment' }>): CheckDraft[] {
  const { labelSmall: small, labelLarge: large, unitLabel: unit } = problem;
  const solved = solveSegment(problem) ?? { small: 4, large: 12, diff: 8, sum: 16, mult: 3 };
  if (problem.mode === 'sum-diff') {
    return [
      {
        variant: 'same-model',
        prompt: `${large}和${small}一共 ${solved.sum + 4} ${unit}、${large}比${small}多 ${solved.diff} ${unit}，${small}是几${unit}？`,
        answer: solved.small + 2,
        unit,
        scaffoldHint: '先把多出的拿走，剩下的平分。',
      },
      {
        variant: 'same-numbers',
        prompt: `两根绳子一共 ${solved.sum} ${unit}、长比短多 ${solved.diff} ${unit}，短绳几${unit}？`,
        answer: solved.small,
        unit,
        scaffoldHint: '数字没变，还是先拿走多出的部分。',
      },
      {
        variant: 'unknown-moved',
        prompt: `${large}是 ${solved.large} ${unit}、比${small}多 ${solved.diff} ${unit}，${small}是几${unit}？`,
        answer: solved.small,
        unit,
        scaffoldHint: '用大的减去多出的部分。',
      },
    ];
  }
  if (problem.mode === 'sum-mult') {
    const mult = solved.mult;
    return [
      {
        variant: 'same-model',
        prompt: `${large}是${small}的 ${mult} 倍，一共 ${(solved.small + 1) * (mult + 1)} ${unit}，${small}是几${unit}？`,
        answer: solved.small + 1,
        unit,
        scaffoldHint: `一共是 ${mult + 1} 份，先算 1 份。`,
      },
      {
        variant: 'same-numbers',
        prompt: `两堆书一堆是另一堆的 ${mult} 倍，一共 ${solved.sum} ${unit}，少的一堆几${unit}？`,
        answer: solved.small,
        unit,
        scaffoldHint: '数字没变，先找 1 份是多少。',
      },
      {
        variant: 'unknown-moved',
        prompt: `${large}是 ${solved.large} ${unit}、是${small}的 ${mult} 倍，${small}是几${unit}？`,
        answer: solved.small,
        unit,
        scaffoldHint: '用大的除以倍数。',
      },
    ];
  }
  if (problem.mode === 'diff-mult') {
    const mult = solved.mult;
    return [
      {
        variant: 'same-model',
        prompt: `${large}是${small}的 ${mult} 倍、比${small}多 ${(solved.small + 1) * (mult - 1)} ${unit}，${small}是几${unit}？`,
        answer: solved.small + 1,
        unit,
        scaffoldHint: `多出来的是 ${mult - 1} 份。`,
      },
      {
        variant: 'same-numbers',
        prompt: `两条彩带一条是另一条的 ${mult} 倍、长比短多 ${solved.diff} ${unit}，短的几${unit}？`,
        answer: solved.small,
        unit,
        scaffoldHint: '数字没变，看多出的份数。',
      },
      {
        variant: 'unknown-moved',
        prompt: `${large}是 ${solved.large} ${unit}、是${small}的 ${mult} 倍，${small}是几${unit}？`,
        answer: solved.small,
        unit,
        scaffoldHint: '用大的除以倍数。',
      },
    ];
  }
  // age-diff
  const mult = solved.mult;
  const years = solved.yearsLater ?? 0;
  const [newSmallNow, newLargeNow, newYears] =
    years >= 1 ? [problem.valA + 1, problem.valB + 1, years - 1] : [problem.valA, problem.valB + (mult - 1), years + 1];
  return [
    {
      variant: 'same-model',
      prompt: `${small}今年 ${newSmallNow} 岁、${large}今年 ${newLargeNow} 岁，几年后${large}是${small}的 ${mult} 倍？`,
      answer: newYears,
      unit: '年',
      scaffoldHint: '年龄差不变，先算那时小的几岁。',
    },
    {
      variant: 'same-numbers',
      prompt: `弟弟今年 ${problem.valA} 岁、哥哥今年 ${problem.valB} 岁，几年后哥哥是弟弟的 ${mult} 倍？`,
      answer: years,
      unit: '年',
      scaffoldHint: '数字没变，抓住不变的年龄差。',
    },
    {
      variant: 'unknown-moved',
      prompt: `两人相差 ${solved.diff} 岁，大的正好是小的 ${mult} 倍时，小的几岁？`,
      answer: solved.small,
      unit: '岁',
      scaffoldHint: `多出的 ${mult - 1} 份正好是年龄差。`,
    },
  ];
}

function combinationChecks(problem: Extract<PuzzleProblem, { kind: 'combination' }>): CheckDraft[] {
  const counts = problem.groups.map((group) => group.items.length);
  const solved = solveCombination(counts) ?? { total: 6, partialProducts: [2, 6] };
  const restProduct = counts.slice(1).reduce((product, count) => product * count, 1);
  const countsText = counts.join(' 种、');
  return [
    {
      variant: 'same-model',
      prompt: `每类各选一个，分别有 ${(counts[0] ?? 1) + 1} 种、${counts.slice(1).join(' 种、')} 种，一共几种搭配？`,
      answer: solved.total + restProduct,
      unit: '种',
      scaffoldHint: '每类各选一个，把每类的种数乘起来。',
    },
    {
      variant: 'same-numbers',
      prompt: `选一套衣服，每类分别有 ${countsText} 种，一共几种搭配？`,
      answer: solved.total,
      unit: '种',
      scaffoldHint: '数字没变，还是把种数乘起来。',
    },
    {
      variant: 'unknown-moved',
      prompt: `一共 ${solved.total} 种搭配，其余每类乘起来是 ${restProduct}，第一类有几种？`,
      answer: counts[0] ?? 1,
      unit: '种',
      scaffoldHint: '用总搭配数除以其余类的乘积。',
    },
  ];
}

function substitutionChecks(problem: Extract<PuzzleProblem, { kind: 'substitution' }>): CheckDraft[] {
  const first = problem.chain[0];
  const last = problem.chain[problem.chain.length - 1];
  const firstName = first?.fromName ?? '小物品';
  const lastName = last?.toName ?? '大物品';
  let numerator = 1;
  let denominator = 1;
  for (const link of problem.chain) {
    numerator *= link.fromCount;
    denominator *= link.toCount;
    const divisor = gcd(numerator, denominator);
    numerator /= divisor;
    denominator /= divisor;
  }
  if (!solveSubstitution(problem.chain)) {
    numerator = 6;
    denominator = 1;
  }
  return [
    {
      variant: 'same-model',
      prompt: `${denominator * 2} 个${lastName}要几个${firstName}来换？`,
      answer: numerator * 2,
      unit: '个',
      scaffoldHint: '沿着关系链一站一站换过去。',
    },
    {
      variant: 'same-numbers',
      prompt: `在兑换台，${denominator} 个${lastName}要几个${firstName}来换？`,
      answer: numerator,
      unit: '个',
      scaffoldHint: '关系没变，还是沿着链换。',
    },
    {
      variant: 'unknown-moved',
      prompt: `${numerator} 个${firstName}能换几个${lastName}？`,
      answer: denominator,
      unit: '个',
      scaffoldHint: '把刚才的换法倒过来想。',
    },
  ];
}

function averageChecks(problem: Extract<PuzzleProblem, { kind: 'average' }>): CheckDraft[] {
  const solved = solveAverage(problem.values) ?? { total: 20, average: 5, moves: [] };
  const valuesText = problem.values.join('、');
  const newValuesText = problem.values.map((value) => value + 2).join('、');
  return [
    {
      variant: 'same-model',
      prompt: `${newValuesText} ${problem.unitLabel}的平均数是几${problem.unitLabel}？`,
      answer: solved.average + 2,
      unit: problem.unitLabel,
      scaffoldHint: '先求总数，再平均分给每一份。',
    },
    {
      variant: 'same-numbers',
      // 换情境用筐数苹果：原题数值可达 100 上下，温度等情境会不合常理。
      prompt: `${problem.values.length} 筐苹果分别是 ${valuesText} 个，平均每筐几个？`,
      answer: solved.average,
      unit: '个',
      scaffoldHint: '数字没变，先求总数再平均分。',
    },
    {
      variant: 'unknown-moved',
      prompt: `${problem.values.length} 个数的平均数是 ${solved.average}，这几个数一共是多少？`,
      answer: solved.total,
      unit: problem.unitLabel,
      scaffoldHint: '把平均数乘上个数。',
    },
  ];
}

function areaChecks(problem: Extract<PuzzleProblem, { kind: 'area' }>): CheckDraft[] {
  const solved = solveArea(problem.parts) ?? { total: 12, parts: [12] };
  const dimsText = problem.parts.map((part) => `${part.widthMeters}米×${part.heightMeters}米`).join('、');
  const first = problem.parts[0] ?? { label: '一块', widthMeters: 3, heightMeters: 4 };
  const restArea = solved.total - (solved.parts[0] ?? 0);
  return [
    {
      variant: 'same-model',
      prompt: `一块长方形宽 ${first.widthMeters + 1} 米、高 ${first.heightMeters} 米，面积几平方米？`,
      answer: (first.widthMeters + 1) * first.heightMeters,
      unit: '平方米',
      scaffoldHint: '长方形面积是宽乘高。',
    },
    {
      variant: 'same-numbers',
      prompt: `拼地毯的几块分别是 ${dimsText}，一共几平方米？`,
      answer: solved.total,
      unit: '平方米',
      scaffoldHint: '每块先算面积，再加起来。',
    },
    {
      variant: 'unknown-moved',
      prompt: `总面积 ${solved.total} 平方米，其余几块共 ${restArea} 平方米，第一块几平方米？`,
      answer: solved.parts[0] ?? solved.total,
      unit: '平方米',
      scaffoldHint: '用总面积减去其余几块的。',
    },
  ];
}

function remainderChecks(problem: Extract<PuzzleProblem, { kind: 'remainder' }>): CheckDraft[] {
  const solved = solveRemainder(problem.totalItems, problem.groupSize) ?? { groups: 3, remainder: 1 };
  return [
    {
      variant: 'same-model',
      prompt: `${problem.totalItems + problem.groupSize} 个${problem.itemName}，每个${problem.containerName}装 ${problem.groupSize} 个，装满几个？`,
      answer: solved.groups + 1,
      unit: '个',
      scaffoldHint: '用总数除以每个装的个数，看商。',
    },
    {
      variant: 'same-numbers',
      prompt: `${problem.totalItems} 颗糖每 ${problem.groupSize} 颗装一袋，装满几袋？`,
      answer: solved.groups,
      unit: '袋',
      scaffoldHint: '数字没变，余数要比每袋的个数小。',
    },
    {
      variant: 'unknown-moved',
      prompt: `装满 ${solved.groups} 个${problem.containerName}、还剩 ${solved.remainder} 个，每个装 ${problem.groupSize} 个，原来几个？`,
      answer: problem.totalItems,
      unit: '个',
      scaffoldHint: '把装满的乘回去，再加上剩下的。',
    },
  ];
}

function surplusChecks(problem: Extract<PuzzleProblem, { kind: 'surplus' }>): CheckDraft[] {
  const solved = solveSurplus(problem) ?? { persons: 6, total: 30, perDiff: 2, totalDiff: 12 };
  const unit = problem.unitLabel;
  // 换数字：人数多 2 人，每人分法与第一种盈亏不变，第二种盈亏跟着变。
  const newPersons = solved.persons + 2;
  const newBalanceB = problem.balanceA - solved.perDiff * newPersons;
  const planText = (balanceA: number, balanceB: number) =>
    `每人 ${problem.perA} ${unit}${surplusBalanceText(balanceA, unit)}、每人 ${problem.perB} ${unit}${surplusBalanceText(balanceB, unit)}`;
  return [
    {
      variant: 'same-model',
      prompt: `分${problem.itemName}：${planText(problem.balanceA, newBalanceB)}，一共有几人？`,
      answer: newPersons,
      unit: '人',
      scaffoldHint: '先算两种分法相差多少，再除以每人多分的。',
    },
    {
      variant: 'same-numbers',
      prompt: `换个情境分东西：${planText(problem.balanceA, problem.balanceB)}，一共有几人？`,
      answer: solved.persons,
      unit: '人',
      scaffoldHint: '数字没变，盈亏总差除以每人多分的个数。',
    },
    {
      variant: 'unknown-moved',
      prompt: `${solved.persons} 人分${problem.itemName}，每人 ${problem.perA} ${unit}${surplusBalanceText(problem.balanceA, unit)}，一共多少${unit}？`,
      answer: solved.total,
      unit,
      scaffoldHint: '每人分的乘人数，再把多或少的部分算进去。',
    },
  ];
}

function cycleChecks(problem: Extract<PuzzleProblem, { kind: 'cycle' }>): CheckDraft[] {
  const length = problem.items.length;
  const countIndex = problem.countIndex ?? 0;
  const solved = solveCycle(length, problem.target, countIndex) ?? {
    cycleLength: length,
    groups: 3,
    remainder: 1,
    answerIndex: 0,
    count: 3,
  };
  const patternText = problem.items.map((item) => item.label).join('、');
  const countItem = problem.items[countIndex];
  if (problem.mode === 'count' && countItem) {
    return [
      {
        variant: 'same-model',
        prompt: `图案按${patternText}重复，前 ${problem.target + length} 个里${countItem.label}有几个？`,
        answer: solved.count + 1,
        unit: '个',
        scaffoldHint: '多出一整组，每组里它出现一次。',
      },
      {
        variant: 'same-numbers',
        prompt: `换成贴纸按${patternText}重复，前 ${problem.target} 个里${countItem.label}有几个？`,
        answer: solved.count,
        unit: '个',
        scaffoldHint: '先分组，整组数完再看零头里有没有它。',
      },
      {
        variant: 'unknown-moved',
        prompt: `一组 ${length} 个图案，分了 ${solved.groups} 整组还剩 ${solved.remainder} 个，一共几个？`,
        answer: problem.target,
        unit: '个',
        scaffoldHint: '整组的个数乘组数，再加上剩下的。',
      },
    ];
  }
  return [
    {
      variant: 'same-model',
      prompt: `图案按${patternText}重复，第 ${problem.target + length} 个是每组的第几个？`,
      answer: solved.answerIndex + 1,
      unit: '个',
      scaffoldHint: '多出一整组，位置和原来一样，看余数。',
    },
    {
      variant: 'same-numbers',
      prompt: `换成贴纸按${patternText}重复，第 ${problem.target} 个是每组的第几个？`,
      answer: solved.answerIndex + 1,
      unit: '个',
      scaffoldHint: '用目标数除以一组个数，余数是几就是第几个。',
    },
    {
      variant: 'unknown-moved',
      prompt: `一组 ${length} 个图案，分了 ${solved.groups} 整组还剩 ${solved.remainder} 个，一共几个？`,
      answer: problem.target,
      unit: '个',
      scaffoldHint: '整组的个数乘组数，再加上剩下的。',
    },
  ];
}

/**
 * 生成讲后 3 道检查题：同模型换数字 / 同数字换情境 / 未知量换位置。
 * triangles 需要图集算总数（与 buildDemo 同样由调用方传入）。
 */
export function buildMasteryChecks(problem: PuzzleProblem, figures: readonly TriFigure[] = []): MasteryCheck[] {
  switch (problem.kind) {
    case 'shape':
      return finalize(problem, shapeChecks(problem));
    case 'triangles':
      return finalize(problem, triangleChecks(problem, figures));
    case 'chicken':
      return finalize(problem, chickenChecks(problem));
    case 'trees':
      return finalize(problem, treeChecks(problem));
    case 'journey':
      return finalize(problem, journeyChecks(problem));
    case 'tank':
      return finalize(problem, tankChecks(problem));
    case 'queue':
      return finalize(problem, queueChecks(problem));
    case 'balance':
      return finalize(problem, balanceChecks(problem));
    case 'segment':
      return finalize(problem, segmentChecks(problem));
    case 'combination':
      return finalize(problem, combinationChecks(problem));
    case 'substitution':
      return finalize(problem, substitutionChecks(problem));
    case 'average':
      return finalize(problem, averageChecks(problem));
    case 'area':
      return finalize(problem, areaChecks(problem));
    case 'remainder':
      return finalize(problem, remainderChecks(problem));
    case 'surplus':
      return finalize(problem, surplusChecks(problem));
    case 'cycle':
      return finalize(problem, cycleChecks(problem));
  }
}

/** 首答是否全对：只有 3 道都第一次就答对才算掌握。 */
export function isFirstTryAllCorrect(firstTryCorrect: readonly boolean[]): boolean {
  return firstTryCorrect.length === 3 && firstTryCorrect.every(Boolean);
}

/* ------------------------------------------------------------------ */
/* 掌握记录：localStorage starsprout.puzzle.mastery.v1，与 seen 分开。 */
/* ------------------------------------------------------------------ */

export const MASTERY_STORAGE_KEY = 'starsprout.puzzle.mastery.v1';

export interface MasteryRecord {
  /** 首次标掌握的时间戳（毫秒）；老存档没有时间时为 0 */
  masteredAt: number;
}

export type MasteryMap = Record<string, MasteryRecord>;

export interface MasteryStorage {
  version: 1;
  mastered: MasteryMap;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function toRecord(value: unknown): MasteryRecord | null {
  if (value === true) return { masteredAt: 0 };
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return { masteredAt: value };
  if (value && typeof value === 'object') {
    const masteredAt = (value as { masteredAt?: unknown }).masteredAt;
    if (typeof masteredAt === 'number' && Number.isFinite(masteredAt) && masteredAt >= 0) {
      return { masteredAt };
    }
    return { masteredAt: 0 };
  }
  return null;
}

/**
 * 老存档归一化：接受数组（id 列表）、裸对象（id → true/时间戳/记录）、
 * { mastered: [...] } 与当前 { version: 1, mastered: {...} }，
 * 其余垃圾值一律归一化为空记录，不抛错、不丢已掌握的题。
 */
export function normalizeMasteryStorage(raw: unknown): MasteryStorage {
  const mastered: MasteryMap = {};
  const add = (id: unknown, value: unknown) => {
    if (typeof id !== 'string' || !id) return;
    const record = toRecord(value);
    if (record && !(id in mastered)) mastered[id] = record;
  };
  const ingest = (value: unknown) => {
    if (Array.isArray(value)) {
      for (const id of value) add(id, true);
    } else if (value && typeof value === 'object') {
      for (const [id, record] of Object.entries(value)) add(id, record);
    }
  };
  if (Array.isArray(raw)) {
    ingest(raw);
  } else if (raw && typeof raw === 'object') {
    const container = raw as { mastered?: unknown };
    if ('mastered' in container) ingest(container.mastered);
    else ingest(raw);
  }
  return { version: 1, mastered };
}

export function loadMastery(storage: StorageLike | null = defaultStorage()): MasteryStorage {
  if (!storage) return { version: 1, mastered: {} };
  try {
    const raw = storage.getItem(MASTERY_STORAGE_KEY);
    if (!raw) return { version: 1, mastered: {} };
    return normalizeMasteryStorage(JSON.parse(raw) as unknown);
  } catch {
    return { version: 1, mastered: {} };
  }
}

export function saveMastery(data: MasteryStorage, storage: StorageLike | null = defaultStorage()): void {
  if (!storage) return;
  try {
    storage.setItem(MASTERY_STORAGE_KEY, JSON.stringify(normalizeMasteryStorage(data)));
  } catch {
    // 掌握记录写失败不应影响答题流程。
  }
}

export function isMastered(data: MasteryStorage, problemId: string): boolean {
  return problemId in data.mastered;
}

export function masteredIds(data: MasteryStorage): string[] {
  return Object.keys(data.mastered);
}

/** 标掌握（已掌握的不覆盖首次时间），返回新记录并写回存储。 */
export function markMastered(
  problemId: string,
  storage: StorageLike | null = defaultStorage(),
  now: number = Date.now(),
): MasteryStorage {
  const data = loadMastery(storage);
  if (!(problemId in data.mastered)) {
    data.mastered[problemId] = { masteredAt: now };
    saveMastery(data, storage);
  }
  return data;
}
