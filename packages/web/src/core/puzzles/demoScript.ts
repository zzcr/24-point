import type { TriFigure } from '@/data/puzzles/figures';
import { choose2, isFullRectangle, squareFormulaLines, tallyShapes } from './geometry';
import type { DemoCue, DemoStep, PuzzleProblem, ShapeAsk } from './types';
import {
  solveArea,
  solveAverage,
  solveCombination,
  fracSpeech,
  solveBalance,
  solveByAssumption,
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

function step(partial: DemoStep): DemoStep {
  return partial;
}

/**
 * 步内信息拆分（第一批第 6 项）：一步只讲一件事，单步 say 不超过 60 字
 * （去空白码点数，护栏见 puzzleSayLength.test.ts）。
 * 拆出的续步复用原步的 cue/phase：舞台状态机与注意力信号不变，
 * 画面停在原步终态，只把讲解拆开念；续步 motionMs 取较小的保持时长，
 * 实际停留由语音/阅读时长决定，总时长不因拆分翻倍。
 * insight（小提醒）不再拼在答案步尾巴上，单独成一步。
 */
function insightStep(problem: { insight?: string }, cue: DemoCue): DemoStep[] {
  if (!problem.insight) return [];
  return [step({ id: 'insight', title: '小提醒', say: problem.insight, motionMs: 400, accent: 'key', cue })];
}

function shapeGroupTitle(rows: number, cols: number, square: boolean): string {
  if (square) return `正方形 · 边长 ${rows}`;
  return `长方形 · 高 ${rows} 宽 ${cols}`;
}

function shapeGroupSay(rows: number, cols: number, square: boolean, count: number): string {
  const name = square ? `边长 ${rows} 格的正方形` : `高 ${rows} 格、宽 ${cols} 格的长方形`;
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
          : '正方形和长方形分开数。这里的长方形，指四条边不全相等的那些。',
      motionMs: 500,
      cue: { type: 'shape', phase: 'intro', rects: [] },
    }),
  ];
  if (problem.ask !== 'squares') {
    steps.push(
      step({
        id: 'intro-method',
        title: '按大小分类',
        say: '正方形先单独放一堆。秘诀是按大小分类，不要东数一块西数一块。',
        motionMs: 400,
        cue: { type: 'shape', phase: 'intro', rects: [] },
      }),
    );
  }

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
  const summaryCue: DemoCue = { type: 'shape', phase: 'summary', rects: [] };

  // 总结拆开讲：先报数，再讲矩形总数、口诀、组合规则，一步一件事。
  if (problem.ask === 'squares') {
    steps.push(
      step({
        id: 'summary',
        title: '合起来',
        say: `数完了。正方形一共 ${squares} 个。`,
        motionMs: 500,
        cue: summaryCue,
      }),
    );
  } else if (problem.ask === 'longs') {
    steps.push(
      step({
        id: 'summary',
        title: '合起来',
        say: `数完了。长方形一共 ${longs} 个。`,
        motionMs: 500,
        cue: summaryCue,
      }),
    );
  } else {
    steps.push(
      step({
        id: 'summary',
        title: '合起来',
        say: `数完了。正方形有 ${squares} 个，四条边不全相等的长方形有 ${longs} 个。`,
        motionMs: 500,
        cue: summaryCue,
      }),
      step({
        id: 'summary-rectangles',
        title: '矩形一共多少',
        say: `如果记得正方形是特殊的长方形，矩形一共是 ${shown} 个。`,
        motionMs: 400,
        cue: summaryCue,
      }),
    );
  }

  const full = isFullRectangle(problem.cells);
  if (full && problem.grade >= 4) {
    if (problem.ask !== 'longs') {
      const lines = squareFormulaLines(full.rows, full.cols).map((line) =>
        line.replace('：', '，').replace('×', '乘').replace('=', '等于'),
      );
      lines.forEach((line, index) => {
        steps.push(
          step({
            id: `summary-formula-${index + 1}`,
            title: `口诀 · 边长 ${index + 1} 格`,
            say: index === 0 ? `完整方格可以记口诀。${line}。` : `${line}。`,
            motionMs: 400,
            cue: summaryCue,
          }),
        );
      });
    }
    if (problem.ask !== 'squares') {
      const h = choose2(full.rows + 1);
      const v = choose2(full.cols + 1);
      steps.push(
        step({
          id: 'summary-choose-rows',
          title: '选横线',
          say: `全部矩形还能这样想：横线有 ${full.rows + 1} 条，选 2 条有 ${h} 种。`,
          motionMs: 400,
          cue: summaryCue,
        }),
        step({
          id: 'summary-choose-cols',
          title: '选竖线',
          say: `竖线有 ${full.cols + 1} 条，选 2 条有 ${v} 种。`,
          motionMs: 400,
          cue: summaryCue,
        }),
        step({
          id: 'summary-choose-product',
          title: '横竖相乘',
          say: `${h} 乘 ${v} 等于 ${h * v}，这里面已经包含正方形。`,
          motionMs: 400,
          cue: summaryCue,
        }),
      );
    }
  }
  steps.push(...insightStep(problem, summaryCue));
  return steps;
}

function buildChicken(problem: Extract<PuzzleProblem, { kind: 'chicken' }>): DemoStep[] {
  const solved = solveByAssumption(problem.heads, problem.legs, problem.animalA.legs, problem.animalB.legs);
  if (!solved) throw new Error(`鸡兔类题目无解：${problem.id}`);
  const { animalA: a, animalB: b } = problem;
  const headUnit = problem.headUnit ?? '个';
  const headNoun = problem.headNoun ?? '头';
  const legUnit = problem.legUnit ?? '条';
  const legNoun = problem.legNoun ?? '腿';
  const countUnit = problem.countUnit ?? '只';
  return [
    step({
      id: 'intro',
      title: '读题',
      say: `有 ${problem.heads} ${headUnit}${headNoun}，${problem.legs} ${legUnit}${legNoun}。${a.name}每${countUnit}有 ${a.legs} ${legUnit}${legNoun}，${b.name}每${countUnit}有 ${b.legs} ${legUnit}${legNoun}。${headNoun}数混在一起，我们用假设法。`,
      motionMs: 600,
      cue: { type: 'chicken', phase: 'intro' },
    }),
    step({
      id: 'assume',
      title: `先假装全是${a.name}`,
      say: `假如 ${problem.heads} ${countUnit}全是${a.name}，${legNoun}一共是 ${problem.heads} 乘 ${a.legs}，等于 ${solved.assumedLegs} ${legUnit}。`,
      motionMs: 800,
      cue: { type: 'chicken', phase: 'assume' },
    }),
    step({
      id: 'extra',
      title: `多出来的${legNoun}`,
      say: `实际有 ${problem.legs} ${legUnit}${legNoun}，比假设多了 ${solved.extraLegs} ${legUnit}。多出来的${legNoun}，是因为有些其实是${b.name}。`,
      motionMs: 800,
      cue: { type: 'chicken', phase: 'extra' },
    }),
    step({
      id: 'swap',
      title: `换成${b.name}`,
      say: `每把 1 ${countUnit}${a.name}换成${b.name}，${legNoun}就多 ${solved.extraPerSwap} ${legUnit}。${solved.extraLegs} 除以 ${solved.extraPerSwap} 等于 ${solved.countB}。所以${b.name}有 ${solved.countB} ${countUnit}。看，它们正在逐个变过去。`,
      motionMs: Math.min(3200, Math.max(900, solved.countB * 110 + 400)),
      cue: { type: 'chicken', phase: 'swap' },
    }),
    step({
      id: 'answer',
      title: '验算',
      say: `${b.name} ${solved.countB} ${countUnit}，${a.name} ${solved.countA} ${countUnit}。验算：${solved.countB} 乘 ${b.legs} 加 ${solved.countA} 乘 ${a.legs} 等于 ${problem.legs}。刚刚好。下面可以拖动滑块，自己试不同的${countUnit}数。`,
      motionMs: 700,
      cue: { type: 'chicken', phase: 'answer' },
    }),
  ];
}

function treePlantSay(
  mode: Extract<PuzzleProblem, { kind: 'trees' }>['mode'],
  segments: number,
  trees: number,
): string {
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
      say: `这道题是${treeModeLabel(problem.mode)}，要种 ${trees} 棵。下面可以换成别的种法，看棵数怎么变。`,
      motionMs: 600,
      cue: { type: 'trees', phase: 'answer' },
    }),
    ...insightStep(problem, { type: 'trees', phase: 'answer' }),
  ];
}

function buildTriangles(
  problem: Extract<PuzzleProblem, { kind: 'triangles' }>,
  figures: readonly TriFigure[],
): DemoStep[] {
  const figure = figures.find((item) => item.id === problem.figureId);
  if (!figure) throw new Error(`缺少三角形图：${problem.figureId}`);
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
      say: `全部加起来是 ${figure.triangles.length} 个三角形。你也可以自己点图上的三角形，看有没有漏掉。`,
      motionMs: 600,
      cue: { type: 'triangles', phase: 'summary', ids: figure.triangles.map((item) => item.id) },
    }),
  );
  steps.push(
    ...insightStep(problem, {
      type: 'triangles',
      phase: 'summary',
      ids: figure.triangles.map((item) => item.id),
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
      say: `水面到顶了。这道题的答案是 ${solved.hours} 小时。`,
      motionMs: 600,
      cue: { type: 'tank', phase: 'answer' },
    }),
    ...insightStep(problem, { type: 'tank', phase: 'answer' }),
  ];
}

function buildQueue(problem: Extract<PuzzleProblem, { kind: 'queue' }>): DemoStep[] {
  const solved = solveQueue(problem.mode, problem.numA, problem.numB);
  if (!solved) throw new Error(`排队题无解：${problem.id}`);

  if (problem.mode === 'front-back') {
    return [
      step({
        id: 'intro',
        title: '画出队伍',
        say: `我们先画一排小朋友。${problem.heroName}戴着金色皇冠站在队伍里，先找到${problem.heroName}的位置。`,
        motionMs: 600,
        cue: { type: 'queue', phase: 'intro' },
      }),
      step({
        id: 'mark',
        title: '标出前后人数',
        say: `${problem.heroName}前面有 ${problem.numA} 人，后面有 ${problem.numB} 人。注意看，这两个数都没有把${problem.heroName}自己算进去！`,
        motionMs: 900,
        cue: { type: 'queue', phase: 'mark' },
      }),
      step({
        id: 'adjust',
        title: '加上自己',
        say: `前面 ${problem.numA} 人，加后面 ${problem.numB} 人，再加上${problem.heroName}自己这 1 人：${problem.numA} + ${problem.numB} + 1 = ${solved.answer} 人。`,
        motionMs: 900,
        cue: { type: 'queue', phase: 'adjust' },
      }),
      step({
        id: 'answer',
        title: '记住口诀',
        say: `所以这排一共有 ${solved.answer} 人。记住口诀：有前有后，别忘加自己！`,
        motionMs: 600,
        cue: { type: 'queue', phase: 'answer' },
      }),
      ...insightStep(problem, { type: 'queue', phase: 'answer' }),
    ];
  }

  if (problem.mode === 'rank-both') {
    return [
      step({
        id: 'intro',
        title: '画出队伍',
        say: `从左数${problem.heroName}排第 ${problem.numA} 个，从右数排第 ${problem.numB} 个。我们用两种颜色把两次数的范围圈出来。`,
        motionMs: 600,
        cue: { type: 'queue', phase: 'intro' },
      }),
      step({
        id: 'mark',
        title: '看谁被数了两次',
        say: `蓝色从左数到${problem.heroName}有 ${problem.numA} 人，橙色从右数到${problem.heroName}有 ${problem.numB} 人。你发现了吗？${problem.heroName}头上同时有两种颜色，被重复数了 2 次！`,
        motionMs: 1000,
        cue: { type: 'queue', phase: 'mark' },
      }),
      step({
        id: 'adjust',
        title: '减去重复的 1',
        say: `把两次加起来 ${problem.numA} + ${problem.numB} = ${problem.numA + problem.numB}，再减去多算的那 1 次：${problem.numA + problem.numB} - 1 = ${solved.answer} 人。`,
        motionMs: 900,
        cue: { type: 'queue', phase: 'adjust' },
      }),
      step({
        id: 'answer',
        title: '记住口诀',
        say: `所以一共有 ${solved.answer} 人。口诀：两头都数到自己，记得减 1 去重复！`,
        motionMs: 600,
        cue: { type: 'queue', phase: 'answer' },
      }),
      ...insightStep(problem, { type: 'queue', phase: 'answer' }),
    ];
  }

  // between
  const p2 = problem.partnerName ?? '小红';
  return [
    step({
      id: 'intro',
      title: '标出两人位置',
      say: `从左往右数，${problem.heroName}排第 ${problem.numA} 个，${p2}排第 ${problem.numB} 个。我们要数的是他们「中间」隔着几个人。`,
      motionMs: 600,
      cue: { type: 'queue', phase: 'intro' },
    }),
    step({
      id: 'mark',
      title: '圈出中间的人',
      say: `从第 1 个到第 ${problem.numB} 个有 ${problem.numB} 人，去掉前面包括${problem.heroName}在内的 ${problem.numA} 人，还剩 ${problem.numB - problem.numA} 人。`,
      motionMs: 950,
      cue: { type: 'queue', phase: 'mark' },
    }),
    step({
      id: 'adjust',
      title: '再减去终点本人',
      say: `剩下的 ${problem.numB - problem.numA} 人里还包含${p2}自己，因为求「之间」不算两头，所以还要再减 1：${problem.numB} - ${problem.numA} - 1 = ${solved.answer} 人。`,
      motionMs: 950,
      cue: { type: 'queue', phase: 'adjust' },
    }),
    step({
      id: 'answer',
      title: '记住口诀',
      say: `所以两人之间有 ${solved.answer} 人。口诀：求之间，大数减小数，再减 1！`,
      motionMs: 600,
      cue: { type: 'queue', phase: 'answer' },
    }),
    ...insightStep(problem, { type: 'queue', phase: 'answer' }),
  ];
}

function buildBalance(problem: Extract<PuzzleProblem, { kind: 'balance' }>): DemoStep[] {
  const solved = solveBalance(problem.countA, problem.countB);
  if (!solved) throw new Error(`移多补少题无解：${problem.id}`);
  return [
    step({
      id: 'intro',
      title: '一一对齐排两排',
      say: `${problem.rowALabel}有 ${problem.countA} 个${problem.itemName}，${problem.rowBLabel}有 ${problem.countB} 个${problem.itemName}。先把它们上下一一对齐排好。`,
      motionMs: 600,
      cue: { type: 'balance', phase: 'intro' },
    }),
    step({
      id: 'diff',
      title: '切出多出来的部分',
      say: `看虚线右边！${problem.rowALabel}比${problem.rowBLabel}多出 ${problem.countA} - ${problem.countB} = ${solved.diff} 个。如果把这 ${solved.diff} 个全给下面，下面反而会变多哦！`,
      motionMs: 900,
      cue: { type: 'balance', phase: 'diff' },
    }),
    step({
      id: 'move',
      title: '多的部分平分一半',
      say: `把多出来的 ${solved.diff} 个平均分成两份，每份 ${solved.moveCount} 个。飞一半（${solved.moveCount} 个）到下面去！`,
      motionMs: 1300,
      cue: { type: 'balance', phase: 'move' },
    }),
    step({
      id: 'answer',
      title: '两排一样多啦',
      say: `现在上下两排都是 ${solved.finalCount} 个，完全一样多！所以要移 ${solved.moveCount} 个。你也可以点击上面的${problem.itemName}自己搬搬看！`,
      motionMs: 600,
      cue: { type: 'balance', phase: 'answer' },
    }),
    ...insightStep(problem, { type: 'balance', phase: 'answer' }),
  ];
}

/**
 * CPA 过渡（第三批第 16 项）：segment / average 入门即抽象图形，
 * 在 intro 前加「具体 → 变形」两步：先摆实物/具体量（方块堆），
 * 再变形为线段/条形，长短高矮不变，之后 intro 才讲抽象图。
 * 过渡步只复述题面已知关系，不报未知量答案（检查点在揭晓步前，
 * 过渡步在 intro 前，触发步序不变）；say 守 60 字上限。
 */
function segmentCpaSteps(
  problem: Extract<PuzzleProblem, { kind: 'segment' }>,
  solved: { diff: number; mult: number },
): DemoStep[] {
  const u = problem.unitLabel;
  const concreteSay =
    problem.mode === 'sum-diff'
      ? `先看实物：${problem.labelSmall}是一堆，${problem.labelLarge}是同样的一堆，还多出 ${solved.diff} ${u}。`
      : problem.mode === 'sum-mult'
        ? `先看实物：${problem.labelSmall}是 1 堆，${problem.labelLarge}是同样大小的 ${solved.mult} 堆。`
        : problem.mode === 'diff-mult'
          ? `先看实物：${problem.labelSmall}是 1 堆，${problem.labelLarge}有 ${solved.mult} 堆，比它多 ${solved.diff} ${u}。`
          : `先看具体岁数：${problem.labelSmall} ${problem.valA} 岁，${problem.labelLarge} ${problem.valB} 岁，多出的那截是年龄差。`;
  return [
    step({
      id: 'cpa-concrete',
      title: problem.mode === 'age-diff' ? '先看具体岁数' : '先看实物',
      say: concreteSay,
      motionMs: 700,
      cue: { type: 'segment', phase: 'concrete' },
    }),
    step({
      id: 'cpa-morph',
      title: '实物变线段',
      say:
        problem.mode === 'age-diff'
          ? '把岁数拉直、连成线段，长短没变，多出的那截就是年龄差。'
          : '把每一堆拉直、连成一条，就是线段。长短没变，关系也没变。',
      motionMs: 900,
      cue: { type: 'segment', phase: 'morph' },
    }),
  ];
}

function averageCpaSteps(problem: Extract<PuzzleProblem, { kind: 'average' }>): DemoStep[] {
  return [
    step({
      id: 'cpa-concrete',
      title: '先看方块堆',
      say: `先看具体量：${problem.rowLabel}一列一列摆成方块堆，高矮就是多少。`,
      motionMs: 700,
      cue: { type: 'average', phase: 'concrete' },
    }),
    step({
      id: 'cpa-morph',
      title: '方块变条形',
      say: '把方块堆连成一整条，就是条形图。高矮没变，还是原来的数。',
      motionMs: 900,
      cue: { type: 'average', phase: 'morph' },
    }),
  ];
}

function buildSegment(problem: Extract<PuzzleProblem, { kind: 'segment' }>): DemoStep[] {
  const solved = solveSegment(problem);
  if (!solved) throw new Error(`线段图题无解：${problem.id}`);
  const u = problem.unitLabel;

  if (problem.mode === 'sum-diff') {
    return [
      ...segmentCpaSteps(problem, solved),
      step({
        id: 'intro',
        title: '画出两条线段',
        say: `${problem.labelLarge}和${problem.labelSmall}一共 ${solved.sum} ${u}，${problem.labelLarge}比${problem.labelSmall}多 ${solved.diff} ${u}。我们用一长一短两条线段表示它们。`,
        motionMs: 600,
        cue: { type: 'segment', phase: 'intro' },
      }),
      step({
        id: 'align',
        title: '剪掉多出来的差',
        say: `把${problem.labelLarge}多出来的 ${solved.diff} ${u} 先剪掉！总和也跟着少 ${solved.diff}，变成 ${solved.sum} - ${solved.diff} = ${solved.sum - solved.diff} ${u}，现在两条线段一样长啦！`,
        motionMs: 1000,
        cue: { type: 'segment', phase: 'align' },
      }),
      step({
        id: 'solve',
        title: '除以 2 算小数',
        say: `两条同样长的线段一共 ${solved.sum - solved.diff} ${u}，除以 2 得到${problem.labelSmall}是 ${solved.small} ${u}。`,
        motionMs: 700,
        cue: { type: 'segment', phase: 'solve' },
      }),
      step({
        id: 'solve-large',
        title: '加回剪掉的差',
        say: `再把剪掉的 ${solved.diff} ${u} 加回来，${problem.labelLarge}是 ${solved.large} ${u}！`,
        motionMs: 500,
        cue: { type: 'segment', phase: 'solve' },
      }),
      step({
        id: 'answer',
        title: '口诀总结',
        say: `答案：${problem.labelSmall} ${solved.small} ${u}，${problem.labelLarge} ${solved.large} ${u}。和差口诀：（和减差）除以 2 得小数，（和加差）除以 2 得大数！`,
        motionMs: 600,
        cue: { type: 'segment', phase: 'answer' },
      }),
      ...insightStep(problem, { type: 'segment', phase: 'answer' }),
    ];
  }

  if (problem.mode === 'sum-mult') {
    const totalParts = solved.mult + 1;
    return [
      ...segmentCpaSteps(problem, solved),
      step({
        id: 'intro',
        title: '把小数看成 1 份',
        say: `${problem.labelLarge}是${problem.labelSmall}的 ${solved.mult} 倍，一共 ${solved.sum} ${u}。我们把${problem.labelSmall}画成 1 格，${problem.labelLarge}就是同样长的 ${solved.mult} 格。`,
        motionMs: 600,
        cue: { type: 'segment', phase: 'intro' },
      }),
      step({
        id: 'align',
        title: '数一数一共几份',
        say: `${problem.labelSmall}占 1 份，${problem.labelLarge}占 ${solved.mult} 份，合起来一共是 1 + ${solved.mult} = ${totalParts} 等份，正好对应总和 ${solved.sum} ${u}！`,
        motionMs: 1000,
        cue: { type: 'segment', phase: 'align' },
      }),
      step({
        id: 'solve',
        title: '算出每 1 份',
        say: `用总和除以总份数：${solved.sum} 除以 ${totalParts} 等于 ${solved.small} ${u}，这就是 1 份（${problem.labelSmall}）。`,
        motionMs: 700,
        cue: { type: 'segment', phase: 'solve' },
      }),
      step({
        id: 'solve-large',
        title: `算出${problem.labelLarge}`,
        say: `${problem.labelLarge}有 ${solved.mult} 份，就是 ${solved.small} 乘 ${solved.mult} 等于 ${solved.large} ${u}。`,
        motionMs: 500,
        cue: { type: 'segment', phase: 'solve' },
      }),
      step({
        id: 'answer',
        title: '口诀总结',
        say: `答案：${problem.labelSmall} ${solved.small} ${u}，${problem.labelLarge} ${solved.large} ${u}。和倍口诀：和除以（倍数加 1）得 1 份！`,
        motionMs: 600,
        cue: { type: 'segment', phase: 'answer' },
      }),
      ...insightStep(problem, { type: 'segment', phase: 'answer' }),
    ];
  }

  if (problem.mode === 'diff-mult') {
    const diffParts = solved.mult - 1;
    return [
      ...segmentCpaSteps(problem, solved),
      step({
        id: 'intro',
        title: '按倍数画线段',
        say: `${problem.labelLarge}是${problem.labelSmall}的 ${solved.mult} 倍，且比${problem.labelSmall}多 ${solved.diff} ${u}。把${problem.labelSmall}画成 1 份，${problem.labelLarge}画成 ${solved.mult} 份。`,
        motionMs: 600,
        cue: { type: 'segment', phase: 'intro' },
      }),
      step({
        id: 'align',
        title: '看多出来的几份',
        say: `上下对齐看！${problem.labelLarge}比${problem.labelSmall}多出了 ${solved.mult} - 1 = ${diffParts} 份，这多出来的 ${diffParts} 份正好就是 ${solved.diff} ${u}！`,
        motionMs: 1000,
        cue: { type: 'segment', phase: 'align' },
      }),
      step({
        id: 'solve',
        title: '算出每 1 份',
        say: `${solved.diff} 除以 ${diffParts} 等于 ${solved.small} ${u}，所以${problem.labelSmall}是 ${solved.small} ${u}。`,
        motionMs: 700,
        cue: { type: 'segment', phase: 'solve' },
      }),
      step({
        id: 'solve-large',
        title: `算出${problem.labelLarge}`,
        say: `${problem.labelLarge}是 ${solved.small} 乘 ${solved.mult} 等于 ${solved.large} ${u}！`,
        motionMs: 500,
        cue: { type: 'segment', phase: 'solve' },
      }),
      step({
        id: 'answer',
        title: '口诀总结',
        say: `答案：${problem.labelSmall} ${solved.small} ${u}，${problem.labelLarge} ${solved.large} ${u}。差倍口诀：差除以（倍数减 1）得 1 份！`,
        motionMs: 600,
        cue: { type: 'segment', phase: 'answer' },
      }),
      ...insightStep(problem, { type: 'segment', phase: 'answer' }),
    ];
  }

  // age-diff
  const years = solved.yearsLater ?? 0;
  return [
    ...segmentCpaSteps(problem, solved),
    step({
      id: 'intro',
      title: '先算年龄差',
      say: `今年${problem.labelSmall} ${problem.valA} 岁，${problem.labelLarge} ${problem.valB} 岁，两人相差 ${problem.valB} - ${problem.valA} = ${solved.diff} 岁。`,
      motionMs: 600,
      cue: { type: 'segment', phase: 'intro' },
    }),
    step({
      id: 'align',
      title: '年龄差永远不变',
      say: `不管过多少年，两人都同时长大 1 岁，所以两人的年龄差永远是 ${solved.diff} 岁不变！你可以拖动下面的年份滑块亲眼验证。`,
      motionMs: 1000,
      cue: { type: 'segment', phase: 'align' },
    }),
    step({
      id: 'solve',
      title: '变成差倍问题',
      say: `当${problem.labelLarge}是${problem.labelSmall}的 ${solved.mult} 倍时，多出来的 ${solved.mult - 1} 份正好等于年龄差 ${solved.diff} 岁。`,
      motionMs: 700,
      cue: { type: 'segment', phase: 'solve' },
    }),
    step({
      id: 'solve-small',
      title: '算出那时的年龄',
      say: `所以那时${problem.labelSmall}是 ${solved.diff} 除以 ${solved.mult - 1}，等于 ${solved.small} 岁！`,
      motionMs: 500,
      cue: { type: 'segment', phase: 'solve' },
    }),
    step({
      id: 'answer',
      title: '算出过了几年',
      say: `从 ${problem.valA} 岁长到 ${solved.small} 岁，需要经过 ${solved.small} - ${problem.valA} = ${years} 年！那时${problem.labelLarge} ${solved.large} 岁，正好是 ${solved.mult} 倍。`,
      motionMs: 600,
      cue: { type: 'segment', phase: 'answer' },
    }),
    ...insightStep(problem, { type: 'segment', phase: 'answer' }),
  ];
}

function buildCombination(problem: Extract<PuzzleProblem, { kind: 'combination' }>): DemoStep[] {
  const solved = solveCombination(problem.groups.map((group) => group.items.length));
  if (!solved) throw new Error(`搭配题无解：${problem.id}`);
  const steps: DemoStep[] = [
    step({
      id: 'intro',
      title: '每组各选一个',
      say: `搭配时不能在同一个组里选两个。先把${problem.groups.map((group) => group.label).join('、')}排好，再看每组有几个选择。`,
      motionMs: 550,
      cue: { type: 'combination', phase: 'intro', groupIndex: 0 },
    }),
  ];

  problem.groups.forEach((group, index) => {
    const previous = index === 0 ? 0 : solved.partialProducts[index - 1];
    const current = solved.partialProducts[index];
    steps.push(
      step({
        id: `group-${index}`,
        title: `${group.label}有 ${group.items.length} 个`,
        say:
          index === 0
            ? `先看${group.label}，它有 ${group.items.length} 个选择。`
            : `接上${group.label}的 ${group.items.length} 个选择：${previous} 乘 ${group.items.length} 等于 ${current} 种。`,
        motionMs: 850,
        cue: { type: 'combination', phase: index === 0 ? 'group' : 'pairs', groupIndex: index },
      }),
    );
  });

  steps.push(
    step({
      id: 'answer',
      title: '搭配总数',
      say: `所以每组各选一个时，一共 ${solved.total} 种搭配。记住：不同组之间用乘法连接。`,
      motionMs: 650,
      cue: { type: 'combination', phase: 'answer', groupIndex: problem.groups.length - 1 },
    }),
  );
  steps.push(
    ...insightStep(problem, {
      type: 'combination',
      phase: 'answer',
      groupIndex: problem.groups.length - 1,
    }),
  );
  return steps;
}

function buildSubstitution(problem: Extract<PuzzleProblem, { kind: 'substitution' }>): DemoStep[] {
  const solved = solveSubstitution(problem.chain);
  if (!solved || !Number.isInteger(solved.multiplier)) {
    throw new Error(`等量代换题无解：${problem.id}`);
  }
  const firstLink = problem.chain[0];
  const lastLink = problem.chain[problem.chain.length - 1];
  if (!firstLink || !lastLink) throw new Error(`等量代换关系为空：${problem.id}`);
  const firstName = firstLink.fromName;
  const lastName = lastLink.toName;
  const steps: DemoStep[] = [
    step({
      id: 'intro',
      title: '先看替换关系',
      say: '替换关系要一句一句读，下面一条一条看，不要一口气全读完。',
      motionMs: 500,
      cue: { type: 'substitution', phase: 'intro', linkIndex: 0 },
    }),
  ];

  problem.chain.forEach((link, index) => {
    steps.push(
      step({
        id: `link-${index}`,
        title: `${link.fromName}换成${link.toName}`,
        say: `${link.fromCount} 个${link.fromName}可以换 ${link.toCount} 个${link.toName}。也就是说 1 个${link.toName}值 ${link.fromCount} 个${link.fromName}。`,
        motionMs: 850,
        cue: { type: 'substitution', phase: 'link', linkIndex: index },
      }),
    );
  });

  steps.push(
    step({
      id: 'multiply',
      title: '串起来换',
      say: `把每一步的倍数串起来：${problem.chain
        .map((link) => `${link.fromCount}÷${link.toCount}`)
        .join(' × ')}，等于 ${solved.multiplier} 个${firstName}。`,
      motionMs: 1000,
      cue: { type: 'substitution', phase: 'multiply', linkIndex: problem.chain.length - 1 },
    }),
    step({
      id: 'answer',
      title: '答案',
      say: `所以 1 个${lastName}等于 ${solved.multiplier} 个${firstName}。`,
      motionMs: 650,
      cue: { type: 'substitution', phase: 'answer', linkIndex: problem.chain.length - 1 },
    }),
  );
  steps.push(
    ...insightStep(problem, {
      type: 'substitution',
      phase: 'answer',
      linkIndex: problem.chain.length - 1,
    }),
  );
  return steps;
}

function buildAverage(problem: Extract<PuzzleProblem, { kind: 'average' }>): DemoStep[] {
  const solved = solveAverage(problem.values);
  if (!solved) throw new Error(`平均数题无解：${problem.id}`);
  return [
    ...averageCpaSteps(problem),
    step({
      id: 'intro',
      title: '先看每列',
      say: `${problem.rowLabel}分别是 ${problem.values.join('、')} ${problem.unitLabel}。先不急着算，看看哪列高、哪列矮。`,
      motionMs: 600,
      cue: { type: 'average', phase: 'intro' },
    }),
    step({
      id: 'total',
      title: '先求总数',
      say: `把${problem.values.length}列合起来：${problem.values.join(' 加 ')}等于 ${solved.total} ${problem.unitLabel}。`,
      motionMs: 850,
      cue: { type: 'average', phase: 'total' },
    }),
    step({
      id: 'level',
      title: '平均分成几份',
      say: `${solved.total} 除以 ${problem.values.length} 等于 ${solved.average}。高的柱子把多出的方块搬给矮的，最后每列都变成 ${solved.average}。`,
      motionMs: 1300,
      cue: { type: 'average', phase: 'level' },
    }),
    step({
      id: 'answer',
      title: '答案',
      say: `平均数是 ${solved.average} ${problem.unitLabel}。记住：平均数不是最多的那个，也不是最少的那个，是“移多补少后大家都一样”的那个。`,
      motionMs: 650,
      cue: { type: 'average', phase: 'answer' },
    }),
    ...insightStep(problem, { type: 'average', phase: 'answer' }),
  ];
}

function buildArea(problem: Extract<PuzzleProblem, { kind: 'area' }>): DemoStep[] {
  const solved = solveArea(problem.parts);
  if (!solved) throw new Error(`组合图形面积题无解：${problem.id}`);
  const steps: DemoStep[] = [
    step({
      id: 'intro',
      title: '看整体',
      say: '这个图形看起来复杂，但可以切成几个长方形。切完后每一块都能直接用长乘宽。',
      motionMs: 550,
      cue: { type: 'area', phase: 'intro', partIndex: 0 },
    }),
    step({
      id: 'split',
      title: '切成矩形',
      say: `沿虚线切开，分成${problem.parts.map((part) => part.label).join('和')}。切开不是为了变小，而是为了每一块都好算。`,
      motionMs: 900,
      cue: { type: 'area', phase: 'split', partIndex: 0 },
    }),
  ];

  problem.parts.forEach((part, index) => {
    steps.push(
      step({
        id: `part-${index}`,
        title: part.label,
        say: `${part.label}宽 ${part.widthMeters} 米、高 ${part.heightMeters} 米，面积是 ${part.widthMeters} 乘 ${part.heightMeters} 等于 ${solved.parts[index]} 平方米。`,
        motionMs: 900,
        cue: { type: 'area', phase: 'calculate', partIndex: index },
      }),
    );
  });

  steps.push(
    step({
      id: 'answer',
      title: '相加',
      say: `把各块加起来：${solved.parts.join(' 加 ')}等于 ${solved.total}，所以总面积是 ${solved.total} 平方米。`,
      motionMs: 650,
      cue: { type: 'area', phase: 'answer', partIndex: problem.parts.length - 1 },
    }),
  );
  steps.push(...insightStep(problem, { type: 'area', phase: 'answer', partIndex: problem.parts.length - 1 }));
  return steps;
}

function buildRemainder(problem: Extract<PuzzleProblem, { kind: 'remainder' }>): DemoStep[] {
  const solved = solveRemainder(problem.totalItems, problem.groupSize);
  if (!solved) throw new Error(`有余数除法题无解：${problem.id}`);
  return [
    step({
      id: 'intro',
      title: '先装满一袋',
      say: `一共有 ${problem.totalItems} 个${problem.itemName}，每个${problem.containerName}装 ${problem.groupSize} 个。先数出 ${problem.groupSize} 个装满一袋。`,
      motionMs: 600,
      cue: { type: 'remainder', phase: 'intro' },
    }),
    step({
      id: 'groups',
      title: '能装几袋',
      say: `${problem.totalItems} 除以 ${problem.groupSize}，商是 ${solved.groups}。也就是说能装 ${solved.groups} 袋${problem.containerName}。`,
      motionMs: 900,
      cue: { type: 'remainder', phase: 'groups', groupCount: solved.groups },
    }),
    step({
      id: 'remainder',
      title: '剩下的不够一袋',
      say: `${solved.groups} 袋用掉 ${solved.groups * problem.groupSize} 个，还剩 ${solved.remainder} 个。剩下的 ${solved.remainder} 个不够再装满一袋。`,
      motionMs: 950,
      cue: { type: 'remainder', phase: 'remainder' },
    }),
    step({
      id: 'answer',
      title: '答案',
      say: `所以能装 ${solved.groups} 袋，剩 ${solved.remainder} 个。有余数的除法里，余数一定要比除数小。`,
      motionMs: 650,
      cue: { type: 'remainder', phase: 'answer' },
    }),
    ...insightStep(problem, { type: 'remainder', phase: 'answer' }),
  ];
}

function buildSurplus(problem: Extract<PuzzleProblem, { kind: 'surplus' }>): DemoStep[] {
  const solved = solveSurplus(problem);
  if (!solved) throw new Error(`盈亏问题无解：${problem.id}`);
  const { unitLabel: unit, itemName, receiverLabel } = problem;
  const balancePart =
    problem.balanceA > 0 ? ` 加 ${problem.balanceA}` : problem.balanceA < 0 ? ` 减 ${-problem.balanceA}` : '';
  return [
    step({
      id: 'intro',
      title: '两种分法',
      say: `把${itemName}分给${receiverLabel}。每人 ${problem.perA} ${unit}，${surplusBalanceText(problem.balanceA, unit)}；每人 ${problem.perB} ${unit}，${surplusBalanceText(problem.balanceB, unit)}。`,
      motionMs: 700,
      cue: { type: 'surplus', phase: 'intro' },
    }),
    step({
      id: 'compare',
      title: '比一比差多少',
      say: `每人多分 ${solved.perDiff} ${unit}，两种分法一共相差 ${solved.totalDiff} ${unit}。这 ${solved.totalDiff} ${unit}就是多分出去的。`,
      motionMs: 900,
      cue: { type: 'surplus', phase: 'compare' },
    }),
    step({
      id: 'divide',
      title: '算人数',
      say: `相差的 ${solved.totalDiff} 除以每人多分的 ${solved.perDiff}，等于 ${solved.persons}。所以一共有 ${solved.persons} 人。`,
      motionMs: 900,
      cue: { type: 'surplus', phase: 'divide' },
    }),
    step({
      id: 'answer',
      title: '答案',
      say: `总数是 ${problem.perA} 乘 ${solved.persons}${balancePart}，等于 ${solved.total} ${unit}。答案：${solved.persons} 人，${solved.total} ${unit}${itemName}。`,
      motionMs: 700,
      cue: { type: 'surplus', phase: 'answer' },
    }),
    ...insightStep(problem, { type: 'surplus', phase: 'answer' }),
  ];
}

function buildCycle(problem: Extract<PuzzleProblem, { kind: 'cycle' }>): DemoStep[] {
  const countIndex = problem.countIndex ?? 0;
  const solved = solveCycle(problem.items.length, problem.target, countIndex);
  if (!solved) throw new Error(`周期规律题无解：${problem.id}`);
  const patternText = problem.items.map((item) => item.label).join('、');
  const answerItem = problem.items[solved.answerIndex];
  const countItem = problem.items[countIndex];
  if (!answerItem || !countItem) throw new Error(`周期规律题图案缺失：${problem.id}`);
  const extra = solved.remainder > countIndex ? 1 : 0;
  const steps: DemoStep[] = [
    step({
      id: 'intro',
      title: '先找一组',
      say:
        problem.mode === 'nth'
          ? `图案按${patternText}的顺序重复，一组有 ${solved.cycleLength} 个。先找到一组，再看第 ${problem.target} 个落在哪。`
          : `图案按${patternText}的顺序重复，一组有 ${solved.cycleLength} 个。先找到一组，再数前 ${problem.target} 个。`,
      motionMs: 700,
      cue: { type: 'cycle', phase: 'intro' },
    }),
    step({
      id: 'group',
      title: '分成几组',
      say:
        solved.remainder > 0
          ? `${problem.target} 除以 ${solved.cycleLength}，等于 ${solved.groups} 组，还剩 ${solved.remainder} 个。完整的组不用一个个数。`
          : `${problem.target} 除以 ${solved.cycleLength}，正好 ${solved.groups} 组，没有剩下。`,
      motionMs: 900,
      cue: { type: 'cycle', phase: 'group' },
    }),
  ];
  if (problem.mode === 'nth') {
    steps.push(
      step({
        id: 'remainder',
        title: '看余数',
        say:
          solved.remainder > 0
            ? `剩下的 ${solved.remainder} 个从头数：第 ${solved.remainder} 个是${answerItem.label}。所以第 ${problem.target} 个也是它。`
            : `没有剩下，说明第 ${problem.target} 个正好是一组的最后一个，是${answerItem.label}。`,
        motionMs: 900,
        cue: { type: 'cycle', phase: 'remainder' },
      }),
      step({
        id: 'answer',
        title: '答案',
        say: `所以第 ${problem.target} 个是${answerItem.label}。记住：先除以周期长度，再看余数。`,
        motionMs: 650,
        cue: { type: 'cycle', phase: 'answer' },
      }),
    );
  } else {
    steps.push(
      step({
        id: 'remainder',
        title: '整组加零头',
        say:
          solved.remainder > 0
            ? `每组有 1 个${countItem.label}，${solved.groups} 组就是 ${solved.groups} 个。剩下的 ${solved.remainder} 个里${extra ? '还有 1 个' : '没有它'}。`
            : `每组有 1 个${countItem.label}，正好 ${solved.groups} 组，没有剩下。`,
        motionMs: 900,
        cue: { type: 'cycle', phase: 'remainder' },
      }),
      step({
        id: 'answer',
        title: '答案',
        say: `一共 ${solved.groups} 加 ${extra}，等于 ${solved.count} 个。所以前 ${problem.target} 个里有 ${solved.count} 个${countItem.label}。`,
        motionMs: 650,
        cue: { type: 'cycle', phase: 'answer' },
      }),
    );
  }
  steps.push(...insightStep(problem, { type: 'cycle', phase: 'answer' }));
  return steps;
}

export function buildDemo(problem: PuzzleProblem, figures: readonly TriFigure[] = []): DemoStep[] {
  switch (problem.kind) {
    case 'shape':
      return buildShape(problem);
    case 'chicken':
      return buildChicken(problem);
    case 'trees':
      return buildTrees(problem);
    case 'triangles':
      return buildTriangles(problem, figures);
    case 'journey':
      return buildJourney(problem);
    case 'tank':
      return buildTank(problem);
    case 'queue':
      return buildQueue(problem);
    case 'balance':
      return buildBalance(problem);
    case 'segment':
      return buildSegment(problem);
    case 'combination':
      return buildCombination(problem);
    case 'substitution':
      return buildSubstitution(problem);
    case 'average':
      return buildAverage(problem);
    case 'area':
      return buildArea(problem);
    case 'remainder':
      return buildRemainder(problem);
    case 'surplus':
      return buildSurplus(problem);
    case 'cycle':
      return buildCycle(problem);
  }
}
