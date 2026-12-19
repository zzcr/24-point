import type { TriFigure } from '@/data/puzzles/figures';
import { tallyShapes } from './geometry';
import type { PuzzleProblem } from './types';
import { buildRandomVariant, buildVariant, variantParamsKey } from './variants';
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

/**
 * 错题拆解支架（思维动画馆第二批第 9 项）。
 *
 * 答错或卡住时不直接给答案，而是把原题拆成 3 步递进小步：
 *   1. picture         回到图画，先看清题目在说什么；
 *   2. small-example   换更小的数字做一道同构小例（小例可以给出结果）；
 *   3. middle-quantity 一次只问一个中间量，只提问、不给结果。
 * 之后再给一道同类题（复用 variants 生成）自己试。
 *
 * 不泄露原题答案的口径：
 * - 拆解文案不出现原题 formula，也不写原题的最终答案；
 * - 第 1、3 步只复述题面已给出的数字（或不用数字）；
 * - 第 2 步小例的数字与同类题题面的数字，若恰好等于原题答案
 *   且该数字没有出现在原题题面里，就换一组候选，避免“顺手报答案”。
 *
 * 与第 8 项（讲后理解检验）的接口对齐：
 * - 第 8 项答错时向父组件 emit `request-scaffold`（可带一句 scaffoldHint），
 *   PuzzleFocusView 的 onRequestScaffold 收到后打开 ErrorScaffold，
 *   并把提示文案经 `scaffoldHint` prop 传给 ErrorScaffold 展示；
 * - 本地先由思考态「卡住了？拆成小步」入口走同一条 onRequestScaffold 通道。
 */

export type ScaffoldStepId = 'picture' | 'small-example' | 'middle-quantity';

export interface ScaffoldStep {
  id: ScaffoldStepId;
  title: string;
  /** 一步只说一件事，去空白后不超过 60 字（与讲解 say 同一护栏口径）。 */
  say: string;
}

export interface ScaffoldSimilar {
  /** 可直接路由打开的题目 id（例题或其变式）。 */
  id: string;
  title: string;
  question: string;
}

export interface ErrorScaffold {
  steps: ScaffoldStep[];
  /** 反复卡住时才展示的策略提示，16 类各一句。 */
  strategyHint: string;
  /** 同类题；生成失败（如三角形题未传图集）时为 null，拆解本身不受影响。 */
  similar: ScaffoldSimilar | null;
}

/** 16 类策略提示：只讲方法，不出现数字，更不出现答案。 */
export const SCAFFOLD_STRATEGY_HINTS: Record<PuzzleProblem['kind'], string> = {
  shape: '策略：按大小分层数，每数完一层就在图上做个记号。',
  triangles: '策略：先数最小的，再数拼起来的，按大小一层层来。',
  chicken: '策略：先假设全是少的那种，多出来的部分再慢慢换。',
  trees: '策略：先数段数，再看两端种不种，棵数跟着段数变。',
  journey: '策略：先看两人是合起来靠近，还是后面追前面。',
  tank: '策略：把整池水看成一整份，先算每小时合起来多少。',
  queue: '策略：把自己标出来，看清谁被数了、谁还没数。',
  balance: '策略：多出来的不能全给对方，只分一半过去。',
  segment: '策略：先把线段对齐，找清一份和多出的部分。',
  combination: '策略：固定第一种选择，再轮流配后面的，不重不漏。',
  substitution: '策略：沿着链一站一站换，不要跳步。',
  average: '策略：先求总数，再平均分；也可以把多的搬给少的。',
  area: '策略：先拆成长方形，逐块算完再相加。',
  remainder: '策略：先想乘法口诀，余数一定要比每份的数小。',
  surplus: '策略：先算两种分法相差多少，再看每人多分了几个。',
  cycle: '策略：先圈出一组，再用总数除以一组的个数看余数。',
};

function numbersIn(text: string): number[] {
  return [...text.matchAll(/\d+(?:\.\d+)?/gu)].map((match) => Number(match[0]));
}

/**
 * 原题最终答案的数值集合，只用于内部避让（不对外展示）。
 * 求解失败（如 balance 随机变式 countB 为负的既有 bug）时返回空集，
 * 拆解文案改走不复述数字的通用说法，不顺手修那个 bug。
 */
function answerValues(problem: PuzzleProblem, figures: readonly TriFigure[]): number[] {
  switch (problem.kind) {
    case 'shape': {
      const tally = tallyShapes(problem.cells);
      if (problem.ask === 'squares') return [tally.squares];
      if (problem.ask === 'longs') return [tally.longs];
      return [tally.squares, tally.longs];
    }
    case 'triangles': {
      const figure = figures.find((item) => item.id === problem.figureId);
      return figure ? [figure.triangles.length] : [];
    }
    case 'chicken': {
      const solved = solveByAssumption(problem.heads, problem.legs, problem.animalA.legs, problem.animalB.legs);
      return solved ? [solved.countA, solved.countB] : [];
    }
    case 'trees': {
      const segments = treeSegments(problem.lengthMeters, problem.gapMeters);
      return segments === null ? [] : [treeCount(segments, problem.mode)];
    }
    case 'journey': {
      const solved = solveJourney(problem);
      return solved ? [solved.hours] : [];
    }
    case 'tank': {
      const solved = solveTank(problem.mode, problem.hoursA, problem.hoursB);
      return solved ? [solved.hours] : [];
    }
    case 'queue': {
      const solved = solveQueue(problem.mode, problem.numA, problem.numB);
      return solved ? [solved.answer] : [];
    }
    case 'balance': {
      const solved = solveBalance(problem.countA, problem.countB);
      return solved ? [solved.moveCount, solved.finalCount] : [];
    }
    case 'segment': {
      const solved = solveSegment(problem);
      if (!solved) return [];
      return problem.mode === 'age-diff' && solved.yearsLater !== undefined
        ? [solved.yearsLater, solved.small, solved.large]
        : [solved.small, solved.large];
    }
    case 'combination': {
      const solved = solveCombination(problem.groups.map((group) => group.items.length));
      return solved ? [solved.total] : [];
    }
    case 'substitution': {
      const solved = solveSubstitution(problem.chain);
      return solved ? [solved.multiplier] : [];
    }
    case 'average': {
      const solved = solveAverage(problem.values);
      return solved ? [solved.average] : [];
    }
    case 'area': {
      const solved = solveArea(problem.parts);
      return solved ? [solved.total] : [];
    }
    case 'remainder': {
      const solved = solveRemainder(problem.totalItems, problem.groupSize);
      return solved ? [solved.groups, solved.remainder] : [];
    }
    case 'surplus': {
      const solved = solveSurplus(problem);
      return solved ? [solved.persons, solved.total] : [];
    }
    case 'cycle': {
      const solved = solveCycle(problem.items.length, problem.target, problem.countIndex ?? 0);
      if (!solved) return [];
      return problem.mode === 'count' ? [solved.count] : [solved.answerIndex + 1];
    }
  }
}

/** 等于原题答案、又没有出现在原题题面里的数字，拆解文案里不许出现。 */
function forbiddenNumbers(problem: PuzzleProblem, figures: readonly TriFigure[]): Set<number> {
  const given = new Set(numbersIn(problem.question));
  return new Set(answerValues(problem, figures).filter((value) => !given.has(value)));
}

function leaksAnswer(text: string, forbidden: ReadonlySet<number>): boolean {
  return numbersIn(text).some((value) => forbidden.has(value));
}

/** 从候选小例里挑第一组不碰原题答案的；候选最后一组不带数字，兜底必过。 */
function pickSmallExample(candidates: string[], forbidden: ReadonlySet<number>): string {
  return candidates.find((candidate) => !leaksAnswer(candidate, forbidden)) ?? candidates[candidates.length - 1] ?? '';
}

function pictureStep(problem: PuzzleProblem): string {
  switch (problem.kind) {
    case 'shape':
      return problem.ask === 'longs'
        ? '先回到方格图：从最小的长方形开始，一层一层往大数。'
        : '先回到方格图：从最小的图形开始，一层一层往大数。';
    case 'triangles':
      return '先回到图上：把最小的三角形一个个点出来，再看拼起来的。';
    case 'chicken': {
      const headUnit = problem.headUnit ?? '个';
      const headNoun = problem.headNoun ?? '头';
      const legNoun = problem.legNoun ?? '腿';
      return `先回到图上：数清一共 ${problem.heads} ${headUnit}${headNoun}，再看${legNoun}的总数。`;
    }
    case 'trees':
      return problem.mode === 'loop'
        ? `先回到花坛边：一圈 ${problem.lengthMeters} 米，每段 ${problem.gapMeters} 米，先数段数。`
        : `先回到小路上：全长 ${problem.lengthMeters} 米，每段 ${problem.gapMeters} 米，先数有几段。`;
    case 'journey':
      return problem.mode === 'meet'
        ? `先回到路上：两人相距 ${problem.gapKm} 千米，正面对面走过来。`
        : `先回到路上：两人相距 ${problem.gapKm} 千米，后面的要追上前面的。`;
    case 'tank':
      return problem.mode === 'two-fill'
        ? '先回到水池边：把整池水想成一大杯，看每小时进多少。'
        : '先回到水池边：一边进水一边排水，看每小时留下多少。';
    case 'queue':
      return problem.mode === 'between'
        ? `先回到队伍里：把${problem.heroName}和${problem.partnerName ?? '另一位同学'}都标出来。`
        : `先回到队伍里：把${problem.heroName}标出来，再数两边的人。`;
    case 'balance':
      // 既有 bug：随机变式可能生成负数 countB，这里不复述数字避开它。
      return problem.countA >= 0 && problem.countB >= 0
        ? `先回到图上：${problem.rowALabel}有 ${problem.countA} 个，${problem.rowBLabel}有 ${problem.countB} 个，先比谁多。`
        : '先回到图上：把两排一个对一个排好，看哪排多出来。';
    case 'segment':
      return '先回到线段图：把两条线段左端对齐，看多出哪一截。';
    case 'combination':
      return '先回到搭配图：固定第一类的一种，再配第二类的每一种。';
    case 'substitution':
      return '先回到关系链：从第一站开始，一站一站往后换。';
    case 'average':
      return `先回到柱条图：把 ${problem.values.join('、')} 摆出来，看谁高谁低。`;
    case 'area':
      return '先回到图形上：沿着分界线把图形拆成长方形。';
    case 'remainder':
      return `先回到图上：${problem.totalItems} 个${problem.itemName}，每${problem.containerName}装 ${problem.groupSize} 个，圈一圈。`;
    case 'surplus':
      return `先回到图上：每人 ${problem.perA} ${problem.unitLabel}${surplusBalanceText(problem.balanceA, problem.unitLabel)}，每人 ${problem.perB} ${problem.unitLabel}${surplusBalanceText(problem.balanceB, problem.unitLabel)}。`;
    case 'cycle':
      return `先回到图上：把${problem.items.map((item) => item.label).join('、')}圈成一组，看它怎么重复。`;
  }
}

function smallExampleCandidates(problem: PuzzleProblem): string[] {
  const generic = '小例：先把数字都换成很小的，照同样的方法慢慢试一遍。';
  switch (problem.kind) {
    case 'shape':
      if (problem.ask === 'squares') {
        return [
          '小例：2 行 2 列方格里，正方形有 5 个，4 个小的加 1 个大的。',
          '小例：1 行 3 列方格里，正方形只有 3 个，都是最小的。',
          '小例：3 行 3 列方格里，正方形有 14 个，要分大小数。',
          generic,
        ];
      }
      if (problem.ask === 'longs') {
        return [
          '小例：1 行 4 列方格里，长方形有 6 个，正方形不算在内。',
          '小例：2 行 3 列方格里，长方形有 10 个，要分大小数。',
          '小例：3 行 4 列方格里，长方形有 40 个，要分大小数。',
          generic,
        ];
      }
      return [
        '小例：2 行 2 列方格里，正方形 5 个、长方形 4 个。',
        '小例：1 行 3 列方格里，正方形 3 个、长方形 3 个。',
        '小例：2 行 3 列方格里，正方形 8 个、长方形 10 个。',
        generic,
      ];
    case 'triangles':
      return [
        '小例：一条对角线把长方形分成 2 个三角形。',
        '小例：从顶点引出一条线，大三角形里有 3 个三角形。',
        '小例：两条对角线交叉，正方形里有 8 个三角形。',
        generic,
      ];
    case 'chicken': {
      const headUnit = problem.headUnit ?? '个';
      const headNoun = problem.headNoun ?? '头';
      const legNoun = problem.legNoun ?? '腿';
      const countUnit = problem.countUnit ?? '只';
      // [countA, countB] 小组合，heads 由两者相加，保证小例自洽。
      return [
        ...(
          [
            [2, 1],
            [1, 3],
            [3, 2],
            [4, 3],
            [5, 2],
            [6, 4],
            [2, 4],
          ] as const
        ).map(
          ([countA, countB]) =>
            `小例：假设全是${problem.animalA.name}，多出的${legNoun}能换出 ${countB} ${countUnit}${problem.animalB.name}，一共 ${countA + countB} ${headUnit}${headNoun}。`,
        ),
        generic,
      ];
    }
    case 'trees': {
      const modeLabel = treeModeLabel(problem.mode);
      return [
        ...(
          [
            [6, 2],
            [12, 3],
            [10, 2],
            [10, 5],
          ] as const
        ).map(([length, gap]) => {
          const segments = length / gap;
          const trees = treeCount(segments, problem.mode);
          return problem.mode === 'loop'
            ? `小例：一圈 ${length} 米，每隔 ${gap} 米一段，有 ${segments} 段，要种 ${trees} 棵。`
            : `小例：${length} 米每隔 ${gap} 米一段，有 ${segments} 段，${modeLabel}要种 ${trees} 棵。`;
        }),
        generic,
      ];
    }
    case 'journey':
      return problem.mode === 'meet'
        ? [
            '小例：相距 40 千米，每小时合走 20 千米，2 小时相遇。',
            '小例：相距 90 千米，每小时合走 30 千米，3 小时相遇。',
            '小例：相距 60 千米，每小时合走 30 千米，2 小时相遇。',
            '小例：相距 160 千米，每小时合走 40 千米，4 小时相遇。',
            generic,
          ]
        : [
            '小例：每小时多追 10 千米，相距 30 千米，3 小时追上。',
            '小例：每小时多追 5 千米，相距 10 千米，2 小时追上。',
            '小例：每小时多追 10 千米，相距 40 千米，4 小时追上。',
            '小例：每小时多追 4 千米，相距 20 千米，5 小时追上。',
            generic,
          ];
    case 'tank':
      return problem.mode === 'two-fill'
        ? [
            '小例：甲管 2 小时、乙管 2 小时灌满，合开 1 小时灌满。',
            '小例：甲管 3 小时、乙管 6 小时灌满，合开 2 小时灌满。',
            '小例：甲管 4 小时、乙管 12 小时灌满，合开 3 小时灌满。',
            '小例：甲管 8 小时、乙管 8 小时灌满，合开 4 小时灌满。',
            generic,
          ]
        : [
            '小例：进水 2 小时灌满、排水 4 小时排空，合开 4 小时。',
            '小例：进水 3 小时灌满、排水 6 小时排空，合开 6 小时。',
            '小例：进水 4 小时灌满、排水 6 小时排空，合开 12 小时。',
            '小例：进水 2 小时灌满、排水 6 小时排空，合开 3 小时。',
            generic,
          ];
    case 'queue':
      if (problem.mode === 'front-back') {
        return [
          '小例：前面 1 人、后面 1 人，加上自己一共 3 人。',
          '小例：前面 2 人、后面 3 人，加上自己一共 6 人。',
          '小例：前面 2 人、后面 1 人，加上自己一共 4 人。',
          '小例：前面 3 人、后面 3 人，加上自己一共 7 人。',
          generic,
        ];
      }
      if (problem.mode === 'rank-both') {
        return [
          '小例：从左第 2、从右第 2，自己数了两次，一共 3 人。',
          '小例：从左第 3、从右第 2，自己数了两次，一共 4 人。',
          '小例：从左第 2、从右第 4，自己数了两次，一共 5 人。',
          '小例：从左第 4、从右第 4，自己数了两次，一共 7 人。',
          generic,
        ];
      }
      return [
        '小例：第 1 个和第 4 个之间，不算两头有 2 人。',
        '小例：第 2 个和第 6 个之间，不算两头有 3 人。',
        '小例：第 1 个和第 6 个之间，不算两头有 4 人。',
        '小例：第 3 个和第 9 个之间，不算两头有 5 人。',
        generic,
      ];
    case 'balance':
      return [
        '小例：一边 5 个、另一边 1 个，多 4 个，只移一半 2 个。',
        '小例：一边 9 个、另一边 3 个，多 6 个，只移一半 3 个。',
        '小例：一边 11 个、另一边 3 个，多 8 个，只移一半 4 个。',
        '小例：一边 7 个、另一边 1 个，多 6 个，只移一半 3 个。',
        generic,
      ];
    case 'segment':
      if (problem.mode === 'sum-diff') {
        return [
          '小例：一共 8、相差 2，把多出的拿走平分，小份是 3。',
          '小例：一共 12、相差 4，把多出的拿走平分，小份是 4。',
          '小例：一共 10、相差 6，把多出的拿走平分，小份是 2。',
          '小例：一共 12、相差 2，把多出的拿走平分，小份是 5。',
          generic,
        ];
      }
      if (problem.mode === 'sum-mult') {
        return [
          '小例：一共 6，大的 2 份加小的一份，小份是 2。',
          '小例：一共 12，大的 3 份加小的一份，小份是 3。',
          '小例：一共 10，大的 4 份加小的一份，小份是 2。',
          '小例：一共 12，大的 2 份加小的一份，小份是 4。',
          generic,
        ];
      }
      if (problem.mode === 'diff-mult') {
        return [
          '小例：相差 2，多出的是小份的 1 倍，小份是 2。',
          '小例：相差 6，多出的是小份的 2 倍，小份是 3。',
          '小例：相差 6，多出的是小份的 3 倍，小份是 2。',
          '小例：相差 8，多出的是小份的 2 倍，小份是 4。',
          generic,
        ];
      }
      return [
        '小例：今年 5 岁和 15 岁，年龄差不变，5 年后成 2 倍。',
        '小例：今年 4 岁和 16 岁，年龄差不变，2 年后成 3 倍。',
        '小例：今年 6 岁和 18 岁，年龄差不变，6 年后成 2 倍。',
        '小例：今年 3 岁和 15 岁，年龄差不变，1 年后成 4 倍。',
        generic,
      ];
    case 'combination': {
      const patterns =
        problem.groups.length >= 3
          ? [
              [2, 2, 2],
              [2, 2, 3],
              [3, 2, 2],
              [2, 3, 2],
            ]
          : [
              [2, 2],
              [2, 3],
              [3, 3],
              [2, 4],
            ];
      return [
        ...patterns.map((counts) => {
          const total = counts.reduce((product, count) => product * count, 1);
          return `小例：每类分别有 ${counts.join('、')} 种，乘起来一共 ${total} 种。`;
        }),
        generic,
      ];
    }
    case 'substitution': {
      const length = Math.max(1, problem.chain.length);
      const patterns = [
        Array.from({ length }, () => 2),
        Array.from({ length }, (_, index) => (index === 0 ? 2 : 3)),
        Array.from({ length }, () => 3),
        Array.from({ length }, (_, index) => (index === length - 1 ? 2 : 3)),
      ];
      return [
        ...patterns.map((factors) => {
          const product = factors.reduce((result, factor) => result * factor, 1);
          return `小例：每站换的倍数是 ${factors.join('、')}，连乘得 ${product}，就是要的个数。`;
        }),
        generic,
      ];
    }
    case 'average':
      return [
        '小例：4、6 的平均数是 5，先加总再平分。',
        '小例：3、6、9 的平均数是 6，先加总再平分。',
        '小例：5、7、9 的平均数是 7，先加总再平分。',
        '小例：2、4、6、8 的平均数是 5，先加总再平分。',
        generic,
      ];
    case 'area':
      return [
        '小例：长方形宽 2 米、高 3 米，面积是 6 平方米。',
        '小例：两块面积分别是 4 和 6 平方米，相加是 10 平方米。',
        '小例：长方形宽 3 米、高 3 米，面积是 9 平方米。',
        '小例：两块面积分别是 8 和 4 平方米，相加是 12 平方米。',
        generic,
      ];
    case 'remainder':
      return [
        '小例：7 个每份 3 个，能装满 2 份，还剩 1 个。',
        '小例：10 个每份 4 个，能装满 2 份，还剩 2 个。',
        '小例：11 个每份 5 个，能装满 2 份，还剩 1 个。',
        '小例：14 个每份 4 个，能装满 3 份，还剩 2 个。',
        generic,
      ];
    case 'surplus':
      return [
        '小例：每人 2 个多 2 个、每人 3 个少 2 个，相差 4 个，有 4 人。',
        '小例：每人 3 个多 3 个、每人 5 个少 7 个，相差 10 个，有 5 人。',
        '小例：每人 2 个多 6 个、每人 4 个多 2 个，相差 4 个，有 2 人。',
        '小例：每人 4 个少 2 个、每人 6 个少 8 个，相差 6 个，有 3 人。',
        generic,
      ];
    case 'cycle':
      return [
        '小例：红、蓝重复，第 5 个除以 2 余 1，是红。',
        '小例：星、月、日重复，第 7 个除以 3 余 1，是星。',
        '小例：红、蓝、黄重复，第 8 个除以 3 余 2，是蓝。',
        '小例：一组 4 个，第 9 个除以 4 余 1，是每组第 1 个。',
        generic,
      ];
  }
}

function middleQuantityStep(problem: PuzzleProblem): string {
  switch (problem.kind) {
    case 'shape':
      return '只问一步：最小的那一层，你数到了几个？先只数这一层。';
    case 'triangles':
      return '只问一步：最小的三角形有几个？先只数最小的。';
    case 'chicken': {
      const legUnit = problem.legUnit ?? '条';
      const legNoun = problem.legNoun ?? '腿';
      return `只问一步：假设全是${problem.animalA.name}，一共会有多少${legUnit}${legNoun}？`;
    }
    case 'trees':
      return `只问一步：${problem.lengthMeters} 米里有几个 ${problem.gapMeters} 米？先算段数。`;
    case 'journey':
      return problem.mode === 'meet'
        ? '只问一步：两人每小时一共走多少千米？先算速度和。'
        : '只问一步：后面的人每小时多走多少千米？先算速度差。';
    case 'tank':
      return problem.mode === 'two-fill'
        ? '只问一步：两管合开，每小时一共灌几分之几池？'
        : '只问一步：两管合开，每小时真正留下几分之几池？';
    case 'queue':
      if (problem.mode === 'front-back') return '只问一步：前面加后面是多少人？别忘了还有自己。';
      if (problem.mode === 'rank-both') return '只问一步：两个位次加起来，自己被数了几次？';
      return '只问一步：两个位次相差多少？再想想两头算不算。';
    case 'balance':
      return '只问一步：两边相差几个？先只算多出来的部分。';
    case 'segment':
      if (problem.mode === 'sum-diff') return '只问一步：把多出的部分拿走，剩下的是几份？';
      if (problem.mode === 'sum-mult') return '只问一步：一共是几份？先数清份数。';
      if (problem.mode === 'diff-mult') return '只问一步：多出的部分是几份？先数清份数。';
      return '只问一步：两人的年龄差是多少岁？它会不会变？';
    case 'combination':
      return '只问一步：固定第一种选择，能配出几种？先只配这一种。';
    case 'substitution':
      return '只问一步：只看第一站，一个能换成几个？';
    case 'average':
      return '只问一步：所有数加起来一共是多少？先只算总数。';
    case 'area':
      return '只问一步：第一块长方形的面积是多少？先只算这一块。';
    case 'remainder':
      return `只问一步：${problem.groupSize} 的乘法口诀里，最接近 ${problem.totalItems} 的是几倍？`;
    case 'surplus':
      return '只问一步：两种分法一共相差多少？先只算这个差。';
    case 'cycle':
      return `只问一步：一组有几个图案？${problem.target} 里面有几组？`;
  }
}

/**
 * 同类题：复用 variants 从例题生成，参数必须与当前题不同，
 * 题面数字不碰原题答案，且避开 balance 负数 countB 的既有 bug。
 * 当前题是变式时需要传入例题 baseProblem，保证展示的题面与 id 打开的题一致；
 * 没传例题又身在变式里时返回 null（拆解步骤仍然完整）。
 */
function similarProblem(
  problem: PuzzleProblem,
  figures: readonly TriFigure[],
  baseProblem: PuzzleProblem | undefined,
  forbidden: ReadonlySet<number>,
): ScaffoldSimilar | null {
  const baseOrNull = baseProblem ?? (problem.variantOf ? null : problem);
  if (!baseOrNull) return null;
  const base: PuzzleProblem = baseOrNull;
  const currentKey = variantParamsKey(problem);

  // 懒生成：固定变式通常第一个就合格，不必把 30 个随机变式全算出来。
  function* candidates(): Generator<PuzzleProblem | null> {
    yield buildVariant(base, 1, figures);
    yield buildVariant(base, 2, figures);
    for (let seed = 1; seed <= 30; seed += 1) {
      yield buildRandomVariant(base, seed, figures);
    }
  }
  for (const candidate of candidates()) {
    if (!candidate) continue;
    if (variantParamsKey(candidate) === currentKey) continue;
    // 既有 bug 避让：balance 变式可能 countB 为负，题面会出现负数，这类候选不用。
    if (candidate.kind === 'balance' && (candidate.countA < 0 || candidate.countB < 0)) continue;
    if (/-\d/u.test(candidate.question)) continue;
    if (leaksAnswer(candidate.question, forbidden)) continue;
    return { id: candidate.id, title: candidate.title, question: candidate.question };
  }
  return null;
}

/**
 * 生成错题拆解。纯函数：同一道题多次调用结果一致，不写任何存储。
 * figures 供三角形题查图集与生成同类题；baseProblem 为当前题的例题（变式时传）。
 */
export function buildErrorScaffold(
  problem: PuzzleProblem,
  figures: readonly TriFigure[] = [],
  baseProblem?: PuzzleProblem,
): ErrorScaffold {
  const forbidden = forbiddenNumbers(problem, figures);
  return {
    steps: [
      { id: 'picture', title: '回到图上', say: pictureStep(problem) },
      {
        id: 'small-example',
        title: '换个小数字试试',
        say: pickSmallExample(smallExampleCandidates(problem), forbidden),
      },
      { id: 'middle-quantity', title: '只问一小步', say: middleQuantityStep(problem) },
    ],
    strategyHint: SCAFFOLD_STRATEGY_HINTS[problem.kind],
    similar: similarProblem(problem, figures, baseProblem, forbidden),
  };
}
