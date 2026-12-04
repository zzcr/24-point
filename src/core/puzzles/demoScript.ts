import { getTriFigure } from '@/data/puzzles/figures';
import {
  choose2,
  isFullRectangle,
  squareFormulaLines,
  tallyShapes,
} from './geometry';
import type { DemoStep, PuzzleProblem, ShapeAsk } from './types';
import {
  fracSpeech,
  solveByAssumption,
  solveJourney,
  solveTank,
  treeCount,
  treeModeLabel,
  treeSegments,
} from './wordProblems';

function step(partial: DemoStep): DemoStep {
  return partial;
}

function shapeGroupTitle(rows: number, cols: number, square: boolean): string {
  if (square) return `正方形 · 边长 ${rows}`;
  return `长方形 · 高 ${rows} 宽 ${cols}`;
}

function shapeGroupSay(rows: number, cols: number, square: boolean, count: number): string {
  const name = square
    ? `边长 ${rows} 格的正方形`
    : `高 ${rows} 格、宽 ${cols} 格的长方形`;
  return `这一类是${name}，一共 ${count} 个。眼睛跟着金色的框走，每亮一次就数一个。`;
}

function includeGroup(square: boolean, ask: ShapeAsk): boolean {
  if (ask === 'both') return true;
  if (ask === 'squares') return square;
  return !square;
}

function buildShape(problem: Extract<PuzzleProblem, { kind: 'shape' }>): DemoStep[] {
  const tally = tallyShapes(problem.cells);
  const steps: DemoStep[] = [
    step({
      id: 'intro',
      title: '先看整张图',
      say:
        problem.ask === 'squares'
          ? '我们只数正方形。秘诀是按边长分类，从最小的数到最大的，同一类的放在一起数。'
          : '正方形和长方形分开数。这里的长方形，指四条边不全相等的那些。正方形先单独放一堆。秘诀是按大小分类，不要东数一块西数一块。',
      motionMs: 500,
      cue: { type: 'shape', phase: 'intro', rects: [] },
    }),
  ];

  for (const group of tally.groups) {
    if (!includeGroup(group.square, problem.ask)) continue;
    steps.push(
      step({
        id: `g-${group.rows}x${group.cols}`,
        title: shapeGroupTitle(group.rows, group.cols, group.square),
        say: shapeGroupSay(group.rows, group.cols, group.square, group.count),
        motionMs: Math.min(3800, Math.max(700, group.count * 150)),
        cue: { type: 'shape', phase: 'sweep', rects: group.rects },
      }),
    );
  }

  const squares = problem.ask === 'longs' ? 0 : tally.squares;
  const longs = problem.ask === 'squares' ? 0 : tally.longs;
  const shown = squares + longs;
  let say = '';
  if (problem.ask === 'squares') say = `数完了。正方形一共 ${squares} 个。`;
  else if (problem.ask === 'longs') say = `数完了。长方形一共 ${longs} 个。`;
  else {
    say = `数完了。正方形有 ${squares} 个，四条边不全相等的长方形有 ${longs} 个。如果记得正方形是特殊的长方形，矩形一共是 ${shown} 个。`;
  }

  const full = isFullRectangle(problem.cells);
  if (full && problem.grade >= 4) {
    if (problem.ask !== 'longs') {
      const bits = squareFormulaLines(full.rows, full.cols)
        .map((line) => line.replace('：', '，').replace('×', '乘').replace('=', '等于'))
        .join('。');
      say += `完整方格可以记口诀。${bits}。`;
    }
    if (problem.ask !== 'squares') {
      const h = choose2(full.rows + 1);
      const v = choose2(full.cols + 1);
      say += `全部矩形还能这样想：横线有 ${full.rows + 1} 条，选 2 条有 ${h} 种；竖线有 ${full.cols + 1} 条，选 2 条有 ${v} 种。${h} 乘 ${v} 等于 ${h * v}，这里面已经包含正方形。`;
    }
  }
  if (problem.insight) say += problem.insight;

  steps.push(
    step({
      id: 'summary',
      title: '合起来',
      say,
      motionMs: 700,
      cue: { type: 'shape', phase: 'summary', rects: [] },
    }),
  );
  return steps;
}

function buildChicken(problem: Extract<PuzzleProblem, { kind: 'chicken' }>): DemoStep[] {
  const solved = solveByAssumption(problem.heads, problem.legs, problem.animalA.legs, problem.animalB.legs);
  if (!solved) throw new Error(`鸡兔类题目无解：${problem.id}`);
  const { animalA: a, animalB: b } = problem;
  return [
    step({
      id: 'intro',
      title: '读题',
      say: `有 ${problem.heads} 个头，${problem.legs} 条腿。${a.name}有 ${a.legs} 条腿，${b.name}有 ${b.legs} 条腿。头数混在一起，我们用假设法。`,
      motionMs: 600,
      cue: { type: 'chicken', phase: 'intro' },
    }),
    step({
      id: 'assume',
      title: `先假装全是${a.name}`,
      say: `假如 ${problem.heads} 只全是${a.name}，腿一共是 ${problem.heads} 乘 ${a.legs}，等于 ${solved.assumedLegs} 条。`,
      motionMs: 800,
      cue: { type: 'chicken', phase: 'assume' },
    }),
    step({
      id: 'extra',
      title: '多出来的腿',
      say: `实际有 ${problem.legs} 条腿，比假设多了 ${solved.extraLegs} 条。多出来的腿，是因为有些其实是${b.name}。`,
      motionMs: 800,
      cue: { type: 'chicken', phase: 'extra' },
    }),
    step({
      id: 'swap',
      title: `换成${b.name}`,
      say: `每把 1 只${a.name}换成${b.name}，腿就多 ${solved.extraPerSwap} 条。${solved.extraLegs} 除以 ${solved.extraPerSwap} 等于 ${solved.countB}。所以${b.name}有 ${solved.countB} 只。看，它们正在一只一只变过去。`,
      motionMs: Math.min(3200, Math.max(900, solved.countB * 110 + 400)),
      cue: { type: 'chicken', phase: 'swap' },
    }),
    step({
      id: 'answer',
      title: '验算',
      say: `${b.name} ${solved.countB} 只，${a.name} ${solved.countA} 只。验算：${solved.countB} 乘 ${b.legs} 加 ${solved.countA} 乘 ${a.legs} 等于 ${problem.legs}。刚刚好。下面可以拖动滑块，自己试不同的只数。`,
      motionMs: 700,
      cue: { type: 'chicken', phase: 'answer' },
    }),
  ];
}

function treePlantSay(mode: Extract<PuzzleProblem, { kind: 'trees' }>['mode'], segments: number, trees: number): string {
  switch (mode) {
    case 'both':
      return `两端都种：最后一棵要种在终点，所以棵数等于段数加 1。${segments} 加 1 等于 ${trees}。`;
    case 'one':
      return `只种一头：终点那一头空着，棵数刚好等于段数，是 ${trees} 棵。`;
    case 'none':
      return `两头都不种：两头各少一棵，棵数等于段数减 1，是 ${trees} 棵。`;
    case 'loop':
      return `围成圆圈时，起点和终点接在一起，不会多出一棵。棵数等于段数，是 ${trees} 棵。`;
  }
}

function buildTrees(problem: Extract<PuzzleProblem, { kind: 'trees' }>): DemoStep[] {
  const segments = treeSegments(problem.lengthMeters, problem.gapMeters);
  if (segments === null) throw new Error(`植树间隔不能整除：${problem.id}`);
  const trees = treeCount(segments, problem.mode);
  return [
    step({
      id: 'intro',
      title: '先看这条路',
      say: `${problem.mode === 'loop' ? '圆形花坛的周长' : '一条路长'} ${problem.lengthMeters} 米，每隔 ${problem.gapMeters} 米种一棵。先不要急着数树，先把路分成相等的小段。`,
      motionMs: 500,
      cue: { type: 'trees', phase: 'intro' },
    }),
    step({
      id: 'segments',
      title: '分成小段',
      say: `${problem.lengthMeters} 除以 ${problem.gapMeters} 等于 ${segments} 段。段数先记住，种法不同，棵数就不同。`,
      motionMs: 800,
      cue: { type: 'trees', phase: 'segments' },
    }),
    step({
      id: 'plant',
      title: treeModeLabel(problem.mode),
      say: treePlantSay(problem.mode, segments, trees),
      motionMs: Math.min(2600, Math.max(800, trees * 90)),
      cue: { type: 'trees', phase: 'plant' },
    }),
    step({
      id: 'answer',
      title: '答案',
      say: `这道题是${treeModeLabel(problem.mode)}，要种 ${trees} 棵。下面可以换成别的种法，看棵数怎么变。${problem.insight ?? ''}`,
      motionMs: 600,
      cue: { type: 'trees', phase: 'answer' },
    }),
  ];
}

function buildTriangles(problem: Extract<PuzzleProblem, { kind: 'triangles' }>): DemoStep[] {
  const figure = getTriFigure(problem.figureId);
  const sizes = [...new Set(figure.triangles.map((item) => item.size))].sort((a, b) => a - b);
  const maxSize = sizes[sizes.length - 1] ?? 1;
  const steps: DemoStep[] = [
    step({
      id: 'intro',
      title: '先找最小的',
      say: '数三角形要先找最小的，再看哪几个小三角形能拼成更大的。拼的时候三条边都必须是图上的线，四边形不能算进去。',
      motionMs: 500,
      cue: { type: 'triangles', phase: 'intro', ids: [] },
    }),
  ];
  for (const size of sizes) {
    const group = figure.triangles.filter((item) => item.size === size);
    const label = size === 1 ? '最小' : size === maxSize ? '最大' : '中等';
    steps.push(
      step({
        id: `size-${size}`,
        title: `${label}的三角形`,
        say: `${label}的三角形有 ${group.length} 个。金色的会逐个亮起来。`,
        motionMs: Math.min(2400, Math.max(700, group.length * 420)),
        cue: { type: 'triangles', phase: 'sweep', ids: group.map((item) => item.id) },
      }),
    );
  }
  steps.push(
    step({
      id: 'summary',
      title: '加起来',
      say: `全部加起来是 ${figure.triangles.length} 个三角形。你也可以自己点图上的三角形，看有没有漏掉。${problem.insight ?? ''}`,
      motionMs: 600,
      cue: { type: 'triangles', phase: 'summary', ids: figure.triangles.map((item) => item.id) },
    }),
  );
  return steps;
}

function buildJourney(problem: Extract<PuzzleProblem, { kind: 'journey' }>): DemoStep[] {
  const solved = solveJourney(problem);
  if (!solved) throw new Error(`行程题无解：${problem.id}`);
  const hours = solved.hours;
  const steps: DemoStep[] = [
    step({
      id: 'intro',
      title: '出发',
      say:
        problem.mode === 'meet'
          ? `${problem.nameA}和${problem.nameB}相距 ${problem.gapKm} 千米。${problem.nameA}每小时 ${problem.speedA} 千米，${problem.nameB}每小时 ${problem.speedB} 千米，同时面对面出发。`
          : `${problem.nameB}在前面，${problem.nameA}在后面，两人相距 ${problem.gapKm} 千米。${problem.nameA}每小时 ${problem.speedA} 千米，${problem.nameB}每小时 ${problem.speedB} 千米，同方向走。`,
      motionMs: 600,
      cue: { type: 'journey', phase: 'intro' },
    }),
  ];
  if (problem.mode === 'chase' && problem.headStartHours > 0) {
    steps.push(
      step({
        id: 'headstart',
        title: '先走一段',
        say: `${problem.nameB}先走 ${problem.headStartHours} 小时，拉开的距离是 ${problem.speedB} 乘 ${problem.headStartHours}，等于 ${problem.gapKm} 千米。`,
        motionMs: 1200,
        cue: { type: 'journey', phase: 'headstart' },
      }),
    );
  }
  steps.push(
    step({
      id: 'move',
      title: problem.mode === 'meet' ? '面对面走近' : '后面的人追上',
      say:
        problem.mode === 'meet'
          ? `两个人一起把中间的路走完，每小时一共 ${problem.speedA + problem.speedB} 千米。${problem.gapKm} 除以 ${problem.speedA + problem.speedB} 等于 ${hours} 小时。`
          : `${problem.nameA}更快，每小时能追上 ${problem.speedA - problem.speedB} 千米。${problem.gapKm} 除以 ${problem.speedA - problem.speedB} 等于 ${hours} 小时。`,
      motionMs: 1700,
      cue: { type: 'journey', phase: 'move' },
    }),
    step({
      id: 'answer',
      title: '相遇或追上',
      say: `${hours} 小时后${problem.mode === 'meet' ? '相遇' : '追上'}。${problem.nameA}走了 ${solved.walkedA} 千米，${problem.nameB}走了 ${solved.walkedB} 千米。`,
      motionMs: 600,
      cue: { type: 'journey', phase: 'answer' },
    }),
  );
  return steps;
}

function buildTank(problem: Extract<PuzzleProblem, { kind: 'tank' }>): DemoStep[] {
  const solved = solveTank(problem.mode, problem.hoursA, problem.hoursB);
  if (!solved) throw new Error(`工程题无解：${problem.id}`);
  const aText = fracSpeech(solved.partA[0], solved.partA[1]);
  const bText = fracSpeech(solved.partB[0], solved.partB[1]);
  const netText = fracSpeech(solved.net[0], solved.net[1]);
  const bRole = problem.mode === 'two-fill' ? '乙也是进水管' : '乙是排水管';
  return [
    step({
      id: 'intro',
      title: '看水池',
      say:
        problem.mode === 'two-fill'
          ? `水池有甲、乙两个进水管。甲单独 ${problem.hoursA} 小时灌满，乙单独 ${problem.hoursB} 小时灌满。把整池水看成 1。`
          : `甲是进水管，单独 ${problem.hoursA} 小时灌满。乙是排水管，单独 ${problem.hoursB} 小时把满池水排空。把整池水看成 1。`,
      motionMs: 500,
      cue: { type: 'tank', phase: 'intro' },
    }),
    step({
      id: 'a',
      title: '甲单独开 1 小时',
      say: `甲每小时灌整池的 ${aText}。你看水面涨起这么一截。`,
      motionMs: 900,
      cue: { type: 'tank', phase: 'a' },
    }),
    step({
      id: 'b',
      title: '乙单独 1 小时',
      say: `${bRole}，每小时${problem.mode === 'two-fill' ? '灌' : '排掉'}整池的 ${bText}。`,
      motionMs: 900,
      cue: { type: 'tank', phase: 'b' },
    }),
    step({
      id: 'together',
      title: '两个一起开',
      say:
        problem.mode === 'two-fill'
          ? `一起开，每小时灌 ${aText} 加 ${bText}，等于 ${netText}。1 除以 ${netText} 等于 ${solved.hours} 小时。`
          : `一起开，每小时留下 ${aText} 减 ${bText}，等于 ${netText}。灌满需要 ${solved.hours} 小时。`,
      motionMs: 1400,
      cue: { type: 'tank', phase: 'together' },
    }),
    step({
      id: 'answer',
      title: '灌满',
      say: `水面到顶了。这道题的答案是 ${solved.hours} 小时。${problem.insight ?? ''}`,
      motionMs: 600,
      cue: { type: 'tank', phase: 'answer' },
    }),
  ];
}

export function buildDemo(problem: PuzzleProblem): DemoStep[] {
  switch (problem.kind) {
    case 'shape':
      return buildShape(problem);
    case 'chicken':
      return buildChicken(problem);
    case 'trees':
      return buildTrees(problem);
    case 'triangles':
      return buildTriangles(problem);
    case 'journey':
      return buildJourney(problem);
    case 'tank':
      return buildTank(problem);
  }
}
