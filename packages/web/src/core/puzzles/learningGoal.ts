import type { PuzzleProblem } from './types';
import { surplusBalanceText } from './wordProblems';

/**
 * 目标先行：按题型、模式与题目参数生成一句话学习目标。
 *
 * 不新增存储字段；变式换了数字/图形后，目标句跟着参数一起变。
 * 开头与结尾共用同一个函数、同一个 computed，保证两处目标句完全一致。
 * 目标句只说要学会的方法，不直接给出答案。
 */
export function learningGoal(problem: PuzzleProblem): string {
  switch (problem.kind) {
    case 'shape': {
      const rows = Math.max(...problem.cells.map((cell) => cell.r)) + 1;
      const cols = Math.max(...problem.cells.map((cell) => cell.c)) + 1;
      const holes = rows * cols - problem.cells.length;
      const askText =
        problem.ask === 'squares'
          ? '大大小小的正方形'
          : problem.ask === 'longs'
            ? '四边不全相等的长方形'
            : '正方形和四边不全相等的长方形';
      const holeText = holes > 0 ? `、有 ${holes} 格缺口` : '';
      const holeRule = holes > 0 ? '，盖住缺口的不算' : '';
      return `学会按大小一层层数图形：在 ${rows} 行 ${cols} 列${holeText}的方格里，不重不漏地数出${askText}${holeRule}。`;
    }
    case 'triangles': {
      const figureText = {
        diagonal: '一条对角线切开的长方形',
        midpoint: '连起三边中点的大三角形',
        fan: '从顶点引出两条线的大三角形',
        'square-cross': '画了两条对角线的正方形',
        'fan-one': '从顶点引出一条线的大三角形',
        'center-point': '中心点连起三个顶点的大三角形',
        'fan-three': '从顶点引出三条线的大三角形',
        'tri-grid-3': '边长三等分的三角格',
      }[problem.figureId];
      return `学会先找最小的三角形，再看几个小三角形能拼成更大的：在${figureText}里不重不漏地数清。`;
    }
    case 'chicken': {
      const headUnit = problem.headUnit ?? '个';
      const headNoun = problem.headNoun ?? '头';
      const legUnit = problem.legUnit ?? '条';
      const legNoun = problem.legNoun ?? '腿';
      const countUnit = problem.countUnit ?? '只';
      return `学会用假设法分清${problem.animalA.name}和${problem.animalB.name}：共 ${problem.heads} ${headUnit}${headNoun}、${problem.legs} ${legUnit}${legNoun}，先假设全是${problem.animalA.name}，再用多出来的${legNoun}算出${problem.animalB.name}有几${countUnit}。`;
    }
    case 'trees': {
      const modeText = {
        both: '两端都种',
        one: '只种一端',
        none: '两端都不种',
        loop: '围成一圈种',
      }[problem.mode];
      const lengthText =
        problem.mode === 'loop' ? `周长 ${problem.lengthMeters} 米` : `${problem.lengthMeters} 米的小路`;
      return `学会先数段数、再数棵数：${lengthText}每隔 ${problem.gapMeters} 米一段，${modeText}时分清棵数和段数差几。`;
    }
    case 'journey': {
      if (problem.mode === 'meet') {
        return `学会把两个人合起来看：${problem.nameA}和${problem.nameB}相距 ${problem.gapKm} 千米相向而行，${problem.nameA}每小时 ${problem.speedA} 千米、${problem.nameB}每小时 ${problem.speedB} 千米，用速度和算几小时相遇。`;
      }
      if (problem.headStartHours > 0) {
        return `学会先算先走的路程、再用速度差追赶：${problem.nameB}每小时 ${problem.speedB} 千米先走 ${problem.headStartHours} 小时，${problem.nameA}每小时 ${problem.speedA} 千米去追，算几小时追上。`;
      }
      return `学会用速度差算追及：${problem.nameA}在后面每小时 ${problem.speedA} 千米，${problem.nameB}在前面每小时 ${problem.speedB} 千米，两人相距 ${problem.gapKm} 千米，算几小时追上。`;
    }
    case 'tank': {
      if (problem.mode === 'two-fill') {
        return `学会把一池水看成整体 1：甲管 ${problem.hoursA} 小时、乙管 ${problem.hoursB} 小时灌满，合开时先把每小时灌的加起来。`;
      }
      return `学会算净进水：进水管 ${problem.hoursA} 小时灌满、排水管 ${problem.hoursB} 小时排空，合开时每小时真正留下多少。`;
    }
    case 'queue': {
      if (problem.mode === 'front-back') {
        return `学会数队伍时别漏掉自己：${problem.heroName}前面 ${problem.numA} 人、后面 ${problem.numB} 人，再加上${problem.heroName}本人算总人数。`;
      }
      if (problem.mode === 'rank-both') {
        return `学会处理被数了两次的人：${problem.heroName}从一头数第 ${problem.numA} 个、从另一头数第 ${problem.numB} 个，算总人数时去掉重复的一次。`;
      }
      const partner = problem.partnerName ?? '另一位同学';
      return `学会数“之间”的人：${problem.heroName}排第 ${problem.numA} 个、${partner}排第 ${problem.numB} 个，不算两头的他们，只数中间的。`;
    }
    case 'balance': {
      const moreLabel = problem.countA >= problem.countB ? problem.rowALabel : problem.rowBLabel;
      const lessLabel = problem.countA >= problem.countB ? problem.rowBLabel : problem.rowALabel;
      return `学会移多补少：${problem.rowALabel}有 ${problem.countA} 个${problem.itemName}、${problem.rowBLabel}有 ${problem.countB} 个${problem.itemName}，只把多出来的一半从${moreLabel}移到${lessLabel}，两边就一样多。`;
    }
    case 'segment': {
      const { labelSmall, labelLarge, unitLabel, valA, valB } = problem;
      if (problem.mode === 'sum-diff') {
        return `学会用线段图分和与差：${labelLarge}和${labelSmall}一共 ${valA} ${unitLabel}、${labelLarge}比${labelSmall}多 ${valB} ${unitLabel}，先把多出的部分拿走再平分。`;
      }
      if (problem.mode === 'sum-mult') {
        return `学会找“1 份”：${labelLarge}是${labelSmall}的 ${valB} 倍，两者一共 ${valA} ${unitLabel}，先算${labelSmall}这一份是多少。`;
      }
      if (problem.mode === 'diff-mult') {
        return `学会看多出的份数：${labelLarge}是${labelSmall}的 ${valB} 倍、比${labelSmall}多 ${valA} ${unitLabel}，用多出的 ${valB - 1} 份算${labelSmall}。`;
      }
      const targetMult = problem.targetMult ?? 2;
      return `学会抓住不变的年龄差：${labelSmall}今年 ${valA} 岁、${labelLarge}今年 ${valB} 岁，算几年后${labelLarge}正好是${labelSmall}的 ${targetMult} 倍。`;
    }
    case 'combination': {
      const groupsText = problem.groups.map((group) => `${group.label} ${group.items.length} 种`).join('、');
      return `学会不重不漏地搭配：${groupsText}，每类各选一个，用乘法数出一共几种。`;
    }
    case 'substitution': {
      const first = problem.chain[0];
      const last = problem.chain[problem.chain.length - 1];
      if (!first || !last) return '学会沿着关系链等量代换，一站一站换到最后。';
      const chainText = problem.chain
        .map((link) => `${link.fromCount} 个${link.fromName}换 ${link.toCount} 个${link.toName}`)
        .join('、');
      return `学会沿着关系链等量代换：${chainText}，算 1 个${last.toName}要几个${first.fromName}。`;
    }
    case 'average': {
      return `学会移多补少求平均：把${problem.rowLabel}的 ${problem.values.join('、')} ${problem.unitLabel}搬匀，先求总数再平均分给 ${problem.values.length} 份。`;
    }
    case 'area': {
      const partsText = problem.parts
        .map((part) => `${part.label}宽 ${part.widthMeters} 米高 ${part.heightMeters} 米`)
        .join('、');
      return `学会把组合图形拆开算面积：${partsText}，每块长方形算完再相加。`;
    }
    case 'remainder': {
      return `学会用有余数除法装东西：${problem.totalItems} 个${problem.itemName}、每个${problem.containerName}装 ${problem.groupSize} 个，算能装满几个、还剩几个，并检查余数比 ${problem.groupSize} 小。`;
    }
    case 'surplus': {
      return `学会用盈亏总差算人数：每人 ${problem.perA} ${problem.unitLabel}${surplusBalanceText(problem.balanceA, problem.unitLabel)}、每人 ${problem.perB} ${problem.unitLabel}${surplusBalanceText(problem.balanceB, problem.unitLabel)}，先算两种分法相差多少。`;
    }
    case 'cycle': {
      const patternText = problem.items.map((item) => item.label).join('、');
      if (problem.mode === 'count') {
        const countItem = problem.items[problem.countIndex ?? 0];
        return `学会按周期分组数个数：图案按${patternText}重复，前 ${problem.target} 个里数清${countItem?.label ?? '目标图案'}有几个，先分组再看零头。`;
      }
      return `学会用余数找位置：图案按${patternText}重复，一组 ${problem.items.length} 个，算第 ${problem.target} 个时先除以周期长度再看余数。`;
    }
  }
}
