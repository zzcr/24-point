import type { TriFigure } from '@/data/puzzles/figures';
import { tallyShapes } from './geometry';
import type { PuzzleProblem } from './types';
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
  solveSegment,
  solveSubstitution,
  solveTank,
  treeCount,
  treeSegments,
} from './wordProblems';

/**
 * 讲中检查点「你来做一步」（思维动画馆第二批第 7 项）。
 *
 * 每题恰好生成 1 个检查点：连续播放推进到关键揭晓步（beforeStepId）
 * 之前停下，先让孩子选一步，答对或点「先看讲解」后才进入揭晓步，
 * 因此检查点出现时画面与字幕都还停在揭晓步的前一步，不泄露答案。
 * 手动下一步 / 点圆点 / 单步重播不走这条连续播放路径，不被拦截。
 *
 * 3 个选项里 1 个正确、2 个是典型易错项（misconception 写明错法，
 * 只用于生成与测试，不展示给孩子，避免变成判错文案）。
 * prompt / hint 文案守单步讲解的 60 字上限（去空白码点数）。
 */

export interface CheckpointOption {
  id: string;
  label: string;
  correct: boolean;
  /** 易错项的典型错法（正确项没有）；不展示给孩子。 */
  misconception?: string;
}

export interface PuzzleCheckpoint {
  kind: PuzzleProblem['kind'];
  /** 关键揭晓步的步骤 id：连续播放进入这一步之前停下提问。 */
  beforeStepId: string;
  prompt: string;
  options: CheckpointOption[];
  /** 答错 2 次后给的提示，只给方法、不直接报答案。 */
  hint: string;
}

interface Distractor {
  value: number;
  misconception: string;
}

interface CheckpointDraft {
  beforeStepId: string;
  prompt: string;
  hint: string;
  correct: number;
  unit: string;
  distractors: Distractor[];
}

function formatValue(value: number): string {
  return Number.isInteger(value) ? `${value}` : `${Math.round(value * 100) / 100}`;
}

/**
 * 从易错候选里挑 2 个可用干扰项：必须有限、非负、与正确答案和彼此
 * 都不重合（按展示文本判重，避免 2.5 与 2.50 这类撞车）。
 * 候选不够时用正确答案 ±1/+2 兜底（数错一个），保证恰好 3 个选项。
 * 负数候选一律过滤：balance 随机变式可能生成负数 countB，
 * 检查点不引用、不展示任何负数情形。
 */
function pickDistractors(correct: number, candidates: Distractor[]): Distractor[] {
  const picked: Distractor[] = [];
  const used = new Set([formatValue(correct)]);
  const tryAdd = (candidate: Distractor): void => {
    if (picked.length >= 2) return;
    if (!Number.isFinite(candidate.value) || candidate.value < 0) return;
    const text = formatValue(candidate.value);
    if (used.has(text)) return;
    used.add(text);
    picked.push(candidate);
  };
  for (const candidate of candidates) tryAdd(candidate);
  for (const delta of [1, 2, -1, 3]) {
    tryAdd({ value: correct + delta, misconception: '数错了一个' });
  }
  return picked;
}

/** 选项顺序按题目 id 做确定性轮转：同一题每次一致，正确项不总在第一位。 */
function rotateById<T>(items: T[], id: string): T[] {
  let hash = 0;
  for (const ch of id) hash = (hash * 31 + ch.codePointAt(0)!) % 997;
  const offset = items.length ? hash % items.length : 0;
  return [...items.slice(offset), ...items.slice(0, offset)];
}

function finish(problem: PuzzleProblem, draft: CheckpointDraft): PuzzleCheckpoint {
  const distractors = pickDistractors(draft.correct, draft.distractors);
  const raw: Omit<CheckpointOption, 'id'>[] = [
    { label: `${formatValue(draft.correct)} ${draft.unit}`, correct: true },
    ...distractors.map((item) => ({
      label: `${formatValue(item.value)} ${draft.unit}`,
      correct: false,
      misconception: item.misconception,
    })),
  ];
  return {
    kind: problem.kind,
    beforeStepId: draft.beforeStepId,
    prompt: draft.prompt,
    hint: draft.hint,
    options: rotateById(raw, problem.id).map((option, index) => ({ ...option, id: `opt-${index}` })),
  };
}

function draftFor(problem: PuzzleProblem, figures: readonly TriFigure[]): CheckpointDraft {
  switch (problem.kind) {
    case 'shape': {
      const tally = tallyShapes(problem.cells);
      const group = tally.groups.find((item) =>
        problem.ask === 'both' ? true : problem.ask === 'squares' ? item.square : !item.square,
      );
      if (!group) throw new Error(`数图形题没有可数的图形：${problem.id}`);
      const name = group.square ? `边长 ${group.rows} 格的正方形` : `高 ${group.rows} 格、宽 ${group.cols} 格的长方形`;
      return {
        beforeStepId: `g-${group.rows}x${group.cols}`,
        prompt: `你来做一步：先数一数，${name}一共有几个？`,
        hint: '按行慢慢数，数过一个就做个记号，不重不漏。',
        correct: group.count,
        unit: '个',
        distractors: [
          { value: problem.cells.length, misconception: '把所有小格子都数了进去' },
          { value: group.count - 1, misconception: '漏数了一个' },
          { value: group.count + 1, misconception: '重复数了一个' },
        ],
      };
    }
    case 'triangles': {
      const figure = figures.find((item) => item.id === problem.figureId);
      if (!figure) throw new Error(`缺少三角形图：${problem.figureId}`);
      const minSize = Math.min(...figure.triangles.map((item) => item.size));
      const smallest = figure.triangles.filter((item) => item.size === minSize).length;
      return {
        beforeStepId: `size-${minSize}`,
        prompt: '你来做一步：先找最小的三角形，一共有几个？',
        hint: '先只看最小的那一类，拼起来的大三角形先放一边。',
        correct: smallest,
        unit: '个',
        distractors: [
          { value: figure.triangles.length, misconception: '把大大小小的三角形全数了' },
          { value: smallest - 1, misconception: '漏数了一个' },
          { value: smallest + 1, misconception: '重复数了一个' },
        ],
      };
    }
    case 'chicken': {
      const solved = solveByAssumption(problem.heads, problem.legs, problem.animalA.legs, problem.animalB.legs);
      if (!solved) throw new Error(`鸡兔类题目无解：${problem.id}`);
      const countUnit = problem.countUnit ?? '只';
      const legNoun = problem.legNoun ?? '腿';
      return {
        beforeStepId: 'swap',
        prompt: `你来做一步：${problem.animalB.name}一共有几${countUnit}？`,
        hint: `想想多出来的${legNoun}，每换一${countUnit}会多几${problem.legUnit ?? '条'}。`,
        correct: solved.countB,
        unit: countUnit,
        distractors: [
          {
            value: solved.countA,
            misconception: `把${problem.animalA.name}的${countUnit}数当成了${problem.animalB.name}的`,
          },
          { value: solved.extraLegs, misconception: `把多出来的${legNoun}数当成了${countUnit}数` },
          { value: solved.countB + 1, misconception: '多算了一只' },
        ],
      };
    }
    case 'trees': {
      const segments = treeSegments(problem.lengthMeters, problem.gapMeters);
      if (segments === null) throw new Error(`植树间隔不能整除：${problem.id}`);
      return {
        beforeStepId: 'plant',
        prompt: '你来做一步：段数知道了，要种几棵树？',
        hint: '想一想路的起点和终点，到底种不种。',
        correct: treeCount(segments, problem.mode),
        unit: '棵',
        distractors: [
          { value: segments, misconception: '把段数直接当成了棵数' },
          { value: segments + 1, misconception: '不管种法都加一棵' },
          { value: segments - 1, misconception: '不管种法都减一棵' },
        ],
      };
    }
    case 'journey': {
      const solved = solveJourney(problem);
      if (!solved) throw new Error(`行程题无解：${problem.id}`);
      const meet = problem.mode === 'meet';
      return {
        beforeStepId: 'move',
        prompt: meet ? '你来做一步：几小时后两人相遇？' : '你来做一步：几小时后能追上？',
        hint: meet ? '先把两人的速度加起来，再去除距离。' : '先算每小时能追上多少千米。',
        correct: solved.hours,
        unit: '小时',
        distractors: [
          { value: problem.gapKm / problem.speedA, misconception: `只看${problem.nameA}一个人的速度` },
          meet
            ? {
                value: problem.gapKm / Math.abs(problem.speedA - problem.speedB || 1),
                misconception: '相遇问题用了速度差',
              }
            : {
                value: problem.gapKm / (problem.speedA + problem.speedB),
                misconception: '追及问题用了速度和',
              },
          { value: problem.gapKm / problem.speedB, misconception: `只看${problem.nameB}一个人的速度` },
        ],
      };
    }
    case 'tank': {
      const solved = solveTank(problem.mode, problem.hoursA, problem.hoursB);
      if (!solved) throw new Error(`工程题无解：${problem.id}`);
      return {
        beforeStepId: 'together',
        prompt: '你来做一步：两个管子一起开，几小时灌满？',
        hint: problem.mode === 'two-fill' ? '先算每小时一共灌整池的几分之几。' : '先算每小时真正留下整池的几分之几。',
        correct: solved.hours,
        unit: '小时',
        distractors: [
          { value: problem.hoursA, misconception: '只开了甲管' },
          { value: problem.hoursB, misconception: '只开了乙管' },
          { value: (problem.hoursA + problem.hoursB) / 2, misconception: '把两个时间平均了' },
        ],
      };
    }
    case 'queue': {
      const solved = solveQueue(problem.mode, problem.numA, problem.numB);
      if (!solved) throw new Error(`排队题无解：${problem.id}`);
      if (problem.mode === 'front-back') {
        return {
          beforeStepId: 'adjust',
          prompt: '你来做一步：这一排一共有几人？',
          hint: `前面和后面都数完了，别漏掉${problem.heroName}自己。`,
          correct: solved.answer,
          unit: '人',
          distractors: [
            { value: problem.numA + problem.numB, misconception: '忘了加上自己' },
            { value: problem.numA + problem.numB + 2, misconception: '把自己加了两次' },
          ],
        };
      }
      if (problem.mode === 'rank-both') {
        return {
          beforeStepId: 'adjust',
          prompt: '你来做一步：这一排一共有几人？',
          hint: `${problem.heroName}被数了两次，要把多算的那次去掉。`,
          correct: solved.answer,
          unit: '人',
          distractors: [
            { value: problem.numA + problem.numB, misconception: '忘了减去重复数的一次' },
            { value: problem.numA + problem.numB - 2, misconception: '把自己整个人都减掉了' },
          ],
        };
      }
      // between：mark 步的舞台会直接标出中间人数，所以检查点提前到 mark 步之前。
      return {
        beforeStepId: 'mark',
        prompt: `你来做一步：${problem.heroName}和${problem.partnerName ?? '小红'}之间有几人？`,
        hint: '求“之间”不算两头的人，只数中间的。',
        correct: solved.answer,
        unit: '人',
        distractors: [
          { value: problem.numB - problem.numA, misconception: '忘了减去终点本人' },
          { value: problem.numB - problem.numA + 1, misconception: '把两头的人也算了进去' },
        ],
      };
    }
    case 'balance': {
      const solved = solveBalance(problem.countA, problem.countB);
      if (!solved) throw new Error(`移多补少题无解：${problem.id}`);
      // 只用差与移动数生成选项：随机变式可能有负数 countB，
      // prompt/选项/提示都不引用 countB，负数情形被自然过滤。
      return {
        beforeStepId: 'move',
        prompt: `你来做一步：要移几个${problem.itemName}过去，两边才一样多？`,
        hint: '多出来的部分要平分，只移走一半。',
        correct: solved.moveCount,
        unit: '个',
        distractors: [
          { value: solved.diff, misconception: '把多出来的全移过去了' },
          { value: solved.moveCount + 1, misconception: '多移了一个' },
          { value: solved.moveCount - 1, misconception: '少移了一个' },
        ],
      };
    }
    case 'segment': {
      const solved = solveSegment(problem);
      if (!solved) throw new Error(`线段图题无解：${problem.id}`);
      const { labelSmall, labelLarge, unitLabel } = problem;
      const hint =
        problem.mode === 'sum-diff'
          ? '剪掉多出的差以后，两条一样长，再平分。'
          : problem.mode === 'sum-mult'
            ? '先数一共几份，再用总和除以份数。'
            : problem.mode === 'diff-mult'
              ? '多出的份数正好对应多出的数量。'
              : '年龄差永远不变，用它算那时的年龄。';
      return {
        beforeStepId: 'solve',
        prompt:
          problem.mode === 'age-diff'
            ? `你来做一步：那时${labelSmall}是几岁？`
            : `你来做一步：${labelSmall}是多少${unitLabel}？`,
        hint,
        correct: solved.small,
        unit: problem.mode === 'age-diff' ? '岁' : unitLabel,
        distractors: [
          { value: solved.large, misconception: `把${labelLarge}当成了${labelSmall}` },
          problem.mode === 'sum-diff'
            ? { value: solved.sum - solved.diff, misconception: '剪完差忘了再除以 2' }
            : { value: solved.diff, misconception: '把相差的数量当成了答案' },
          { value: solved.small + 1, misconception: '多算了一个' },
        ],
      };
    }
    case 'combination': {
      const solved = solveCombination(problem.groups.map((group) => group.items.length));
      if (!solved) throw new Error(`搭配题无解：${problem.id}`);
      const lastIndex = problem.groups.length - 1;
      const lastGroup = problem.groups[lastIndex]!;
      const previous = solved.partialProducts[lastIndex - 1] ?? 1;
      return {
        beforeStepId: `group-${lastIndex}`,
        prompt: `你来做一步：接上${lastGroup.label}的 ${lastGroup.items.length} 个选择，一共几种？`,
        hint: '不同组之间用乘法连接，不用加法。',
        correct: solved.total,
        unit: '种',
        distractors: [
          { value: previous + lastGroup.items.length, misconception: '把乘法算成了加法' },
          { value: previous, misconception: `忘了乘${lastGroup.label}的选择数` },
          {
            value: problem.groups.reduce((sum, group) => sum + group.items.length, 0),
            misconception: '把每组个数全加起来了',
          },
        ],
      };
    }
    case 'substitution': {
      const solved = solveSubstitution(problem.chain);
      if (!solved || !Number.isInteger(solved.multiplier)) throw new Error(`等量代换题无解：${problem.id}`);
      const first = problem.chain[0]!;
      const last = problem.chain[problem.chain.length - 1]!;
      return {
        beforeStepId: 'multiply',
        prompt: `你来做一步：1 个${last.toName}等于几个${first.fromName}？`,
        hint: '把每一步的倍数串起来，一步一步乘。',
        correct: solved.multiplier,
        unit: '个',
        distractors: [
          { value: first.fromCount, misconception: '只换了第一步就停下' },
          {
            value: problem.chain.reduce((sum, link) => sum + link.fromCount, 0),
            misconception: '把每步的个数加起来了',
          },
          { value: solved.multiplier + 1, misconception: '多算了一个' },
        ],
      };
    }
    case 'average': {
      const solved = solveAverage(problem.values);
      if (!solved) throw new Error(`平均数题无解：${problem.id}`);
      return {
        beforeStepId: 'level',
        prompt: '你来做一步：平均数是多少？',
        hint: '用刚才的总数，除以一共几份。',
        correct: solved.average,
        unit: problem.unitLabel,
        distractors: [
          { value: Math.max(...problem.values), misconception: '把最多的那个当成了平均数' },
          { value: Math.min(...problem.values), misconception: '把最少的那个当成了平均数' },
          { value: solved.total, misconception: '把总数当成了平均数' },
        ],
      };
    }
    case 'area': {
      const solved = solveArea(problem.parts);
      if (!solved) throw new Error(`组合图形面积题无解：${problem.id}`);
      if (problem.parts.length < 2) {
        const part = problem.parts[0]!;
        return {
          beforeStepId: 'part-0',
          prompt: `你来做一步：${part.label}的面积是多少平方米？`,
          hint: '长方形的面积用长乘宽。',
          correct: solved.total,
          unit: '平方米',
          distractors: [
            { value: part.widthMeters + part.heightMeters, misconception: '把长和宽加起来了' },
            { value: (part.widthMeters + part.heightMeters) * 2, misconception: '算成了周长' },
          ],
        };
      }
      return {
        beforeStepId: 'answer',
        prompt: '你来做一步：总面积是多少平方米？',
        hint: '把每一块的面积都加起来，一块都别漏。',
        correct: solved.total,
        unit: '平方米',
        distractors: [
          { value: Math.max(...solved.parts), misconception: '只算了最大的一块' },
          { value: solved.total - Math.min(...solved.parts), misconception: '漏加了最小的一块' },
          { value: solved.total + Math.min(...solved.parts), misconception: '最小的一块加了两次' },
        ],
      };
    }
    case 'remainder': {
      const solved = solveRemainder(problem.totalItems, problem.groupSize);
      if (!solved) throw new Error(`有余数除法题无解：${problem.id}`);
      return {
        beforeStepId: 'remainder',
        prompt: `你来做一步：装满后还剩几个${problem.itemName}？`,
        hint: '先算装满的用掉几个，再看剩下几个。',
        correct: solved.remainder,
        unit: '个',
        distractors: [
          { value: solved.groups, misconception: `把装满的${problem.containerName}数当成了剩下的个数` },
          { value: problem.groupSize - 1, misconception: '把余数能取的最大值当成了余数' },
          { value: solved.remainder + 1, misconception: '多算了一个' },
        ],
      };
    }
    case 'surplus': {
      const solved = solveSurplus(problem);
      if (!solved) throw new Error(`盈亏问题无解：${problem.id}`);
      return {
        beforeStepId: 'divide',
        prompt: '你来做一步：一共有几人？',
        hint: '用两种分法相差的总数，除以每人多分的个数。',
        correct: solved.persons,
        unit: '人',
        distractors: [
          { value: solved.totalDiff, misconception: '把相差的总数当成了人数' },
          {
            value: Math.abs(problem.balanceA) + Math.abs(problem.balanceB),
            misconception: '两盈或两亏时也把盈亏直接相加',
          },
          { value: solved.persons + 1, misconception: '多算了一个人' },
        ],
      };
    }
    case 'cycle': {
      const solved = solveCycle(problem.items.length, problem.target, problem.countIndex ?? 0);
      if (!solved) throw new Error(`周期规律题无解：${problem.id}`);
      return {
        beforeStepId: 'group',
        prompt: `你来做一步：${problem.target} 个图案能分成几整组？`,
        hint: `一组有 ${problem.items.length} 个，用 ${problem.target} 除以 ${problem.items.length} 看商。`,
        correct: solved.groups,
        unit: '组',
        distractors: [
          { value: solved.remainder, misconception: '把余数当成了组数' },
          { value: solved.groups + 1, misconception: '把没数完的一组也算成整组' },
          { value: problem.items.length, misconception: '把一组有几个当成了组数' },
        ],
      };
    }
  }
}

/**
 * 为一道题生成讲中检查点（恰好 1 个）。数三角形题需要传入图集，
 * 与 buildDemo 的约定一致；其余题型可以不传。
 */
export function buildCheckpoint(problem: PuzzleProblem, figures: readonly TriFigure[] = []): PuzzleCheckpoint {
  return finish(problem, draftFor(problem, figures));
}
