import type { AttentionSignal } from './attention';
import type { PuzzleProblem } from './types';
import { surplusBalanceText } from './wordProblems';

/**
 * 思考态脚手架（思维动画馆第二批第 10 项）：集中式题型提示映射。
 *
 * 把 shape 原有的「帮我找下一个」推广到全部 16 类：每类 3 级渐进提示，
 * 一次给一点——先方向、再关键关系、最后接近答案但不直接给答案，
 * 孩子可多次点、也可停在任意一级自己想。求助无惩罚、不记分。
 *
 * 约定：
 * - 每条文案 ≤60 字（去空白码点数，与 puzzleSayLength 护栏同一口径）；
 * - 只用题面已给的数与中间量，不写出最终答案（不求值最后一步）；
 * - signal 复用注意力信号（AttentionSignal）：focus token 必须是思考态
 *   舞台上已存在的 data-attention 标记，AttentionFrame 统一高亮/变淡；
 *   找不到时整场全亮（既有安全兜底），不误导。
 * - balance 随机变式可能生成负数 countB（既有问题，不在本项修）：
 *   文案只用两排之差的绝对值与多/少标签，不直接打印 countA/countB。
 */

export interface ThinkingHint {
  /** 1 方向 / 2 关键关系 / 3 接近答案。 */
  level: 1 | 2 | 3;
  /** 级别短标签，展示在提示卡上。 */
  label: string;
  /** 提示文案，≤60 字，不含最终答案。 */
  text: string;
  /** 复用注意力高亮：指出该看哪里。 */
  signal: AttentionSignal;
}

const LABELS = ['先看方向', '找关键关系', '接近答案'] as const;

function hint(
  level: 1 | 2 | 3,
  text: string,
  focus: readonly string[],
  signalLabel: string,
  marker?: AttentionSignal['marker'],
): ThinkingHint {
  return {
    level,
    label: LABELS[level - 1] ?? LABELS[0],
    text,
    signal: { focus, label: signalLabel, ...(marker ? { marker } : {}) },
  };
}

/** 按题型（与模式、题面参数）生成 3 级渐进提示；变式换数后提示跟着变。 */
export function thinkingHints(problem: PuzzleProblem): ThinkingHint[] {
  switch (problem.kind) {
    case 'shape': {
      const askText = problem.ask === 'squares' ? '正方形' : problem.ask === 'longs' ? '长方形' : '正方形和长方形';
      return [
        hint(1, `先别乱圈：把${askText}按大小分类，从最小的开始一层层数。`, ['cell'], '方格图'),
        hint(2, '数的时候固定一个角，再换对角位置，看看能圈出几种大小。', ['cell'], '固定一个角'),
        hint(3, '最小的数完再数大一号的；卡住时点「帮我找下一个」核对。', ['side'], '数到哪一层'),
      ];
    }
    case 'triangles': {
      return [
        hint(1, '先找最小的三角形，别一上来就数最大的。', ['tri'], '最小的三角形'),
        hint(2, '最小的数完，再看两个小三角形能不能拼成一个更大的。', ['tri'], '拼一拼'),
        hint(3, '按大小一层层点：小的、拼成的、最大的，点一个记一个。', ['line'], '拼图的边'),
      ];
    }
    case 'chicken': {
      const legNoun = problem.legNoun ?? '腿';
      const assumed = problem.heads * problem.animalA.legs;
      const diff = Math.abs(problem.legs - assumed);
      const perSwap = Math.abs(problem.animalB.legs - problem.animalA.legs);
      return [
        hint(1, `先假装全是${problem.animalA.name}，看看${legNoun}会差多少。`, ['meter'], '头和腿的总数'),
        hint(
          2,
          `全是${problem.animalA.name}时有 ${assumed} ${problem.legUnit ?? '条'}${legNoun}，和题目差 ${diff} ${problem.legUnit ?? '条'}。`,
          ['animal-a'],
          `先假装全是${problem.animalA.name}`,
        ),
        hint(
          3,
          `换一只${problem.animalB.name}，${legNoun}变 ${perSwap} ${problem.legUnit ?? '条'}；差的 ${diff} 里面有几个 ${perSwap}？`,
          ['animal-a'],
          '差',
          'diff',
        ),
      ];
    }
    case 'trees': {
      const segments = problem.gapMeters > 0 ? Math.round(problem.lengthMeters / problem.gapMeters) : 0;
      const modeText = {
        both: '两端都种，棵数比段数多 1',
        one: '只种一端，棵数和段数一样多',
        none: '两端都不种，棵数比段数少 1',
        loop: '围成一圈，棵数和段数一样多',
      }[problem.mode];
      return [
        hint(1, '先数段数，再数棵数，别直接数树。', ['board'], '这条路'),
        hint(
          2,
          `${problem.lengthMeters} 米每隔 ${problem.gapMeters} 米一段，先算一共分成了几段。`,
          ['pits'],
          '种树的位置',
        ),
        hint(3, `一共 ${segments} 段。${modeText}，你来算棵数。`, ['pits'], '段与棵', 'diff'),
      ];
    }
    case 'journey': {
      if (problem.mode === 'meet') {
        return [
          hint(1, '两个人一起往中间走，先把两人的速度合起来看。', ['gap'], '还差多远', 'diff'),
          hint(
            2,
            `每小时两人一共靠近 ${problem.speedA} 加 ${problem.speedB} 千米。`,
            ['person-a', 'person-b'],
            '两个人一起走',
          ),
          hint(3, `相距 ${problem.gapKm} 千米，除以每小时靠近的距离，就是几小时相遇。`, ['gap'], '还差多远', 'diff'),
        ];
      }
      const headStart =
        problem.headStartHours > 0
          ? `${problem.nameB}先走了 ${problem.headStartHours} 小时，先算先走的路程。`
          : `先看两人每小时能拉近多少：快的人减慢的人。`;
      return [
        hint(1, '追及先看差距：后面的人每小时能追上多少？', ['gap'], '还差多远', 'diff'),
        hint(2, headStart, ['person-b', 'gap'], '先走的距离'),
        hint(
          3,
          `每小时追上 ${problem.speedA} 减 ${problem.speedB} 千米，再用相距的路程去除。`,
          ['person-a', 'person-b'],
          '速度差',
        ),
      ];
    }
    case 'tank': {
      if (problem.mode === 'two-fill') {
        return [
          hint(1, '把一池水看成整体 1，先看每根管每小时灌多少。', ['tank'], '水池'),
          hint(
            2,
            `甲管每小时灌 1/${problem.hoursA} 池，乙管每小时灌 1/${problem.hoursB} 池。`,
            ['pipe-a', 'pipe-b'],
            '两根管',
          ),
          hint(3, '两管合开，每小时灌的是两份相加；再用 1 去除。', ['pipe-a', 'pipe-b'], '合起来灌'),
        ];
      }
      return [
        hint(1, '一根进水、一根排水，先看每小时真正留下多少。', ['tank'], '水池'),
        hint(
          2,
          `进水管每小时进 1/${problem.hoursA} 池，排水管每小时出 1/${problem.hoursB} 池。`,
          ['pipe-a', 'pipe-b'],
          '进与出',
        ),
        hint(3, '净进水等于进的减出的；再用 1 除以每小时留下的。', ['pipe-a', 'pipe-b'], '净进水', 'diff'),
      ];
    }
    case 'queue': {
      if (problem.mode === 'front-back') {
        return [
          hint(1, `先找到${problem.heroName}，再看前面和后面各有几人。`, ['hero'], '先找到主角'),
          hint(
            2,
            `前面 ${problem.numA} 人、后面 ${problem.numB} 人，别漏掉${problem.heroName}自己。`,
            ['hero'],
            '自己这 1 人',
            'unknown',
          ),
          hint(3, `算 ${problem.numA} 加 ${problem.numB}，再加上自己这 1 人。`, ['hero'], '别漏自己'),
        ];
      }
      if (problem.mode === 'rank-both') {
        return [
          hint(1, `从两头数，${problem.heroName}被数了两次。`, ['hero'], '先找到主角'),
          hint(
            2,
            `一头数第 ${problem.numA} 个、另一头第 ${problem.numB} 个，两次都算了${problem.heroName}。`,
            ['hero'],
            '数了两次',
            'unknown',
          ),
          hint(3, `算 ${problem.numA} 加 ${problem.numB}，再减去重复数的那 1 次。`, ['hero'], '去掉重复'),
        ];
      }
      const partner = problem.partnerName ?? '另一位同学';
      return [
        hint(1, `先找到${problem.heroName}和${partner}，只数他们中间的人。`, ['hero', 'partner'], '两个人'),
        hint(
          2,
          `${problem.heroName}排第 ${problem.numA} 个、${partner}排第 ${problem.numB} 个，中间隔着几位？`,
          ['hero', 'partner'],
          '中间的人',
        ),
        hint(3, `算 ${problem.numB} 减 ${problem.numA}，再减 1，就是中间的人数。`, ['hero', 'partner'], '不算两头'),
      ];
    }
    case 'balance': {
      // 只用差的绝对值与多/少标签：变式负数 countB 时也不打印负数个数。
      const diff = Math.abs(problem.countA - problem.countB);
      const moreLabel = problem.countA >= problem.countB ? problem.rowALabel : problem.rowBLabel;
      const lessLabel = problem.countA >= problem.countB ? problem.rowBLabel : problem.rowALabel;
      const moreToken = problem.countA >= problem.countB ? 'row-a' : 'row-b';
      return [
        hint(1, '两排对齐比一比，先看哪边多、多多少。', ['row-a', 'row-b'], '对齐的两排'),
        hint(
          2,
          `${moreLabel}比${lessLabel}多 ${diff} 个${problem.itemName}，多出来的不能全给${lessLabel}。`,
          [moreToken],
          '差',
          'diff',
        ),
        hint(3, `多出的 ${diff} 个只移一半：算算 ${diff} 的一半是几。`, [moreToken], '平分一半', 'diff'),
      ];
    }
    case 'segment': {
      const { labelSmall, labelLarge, unitLabel, valA, valB } = problem;
      if (problem.mode === 'sum-diff') {
        return [
          hint(1, '先看两条线段：一条长、一条短，长的多出一截。', ['board'], '两条线段'),
          hint(2, `一共 ${valA} ${unitLabel}、相差 ${valB} ${unitLabel}，先把多出的那截拿走。`, ['diff'], '差', 'diff'),
          hint(3, `算 ${valA} 减 ${valB}，剩下的是${labelSmall}的两倍，再平分。`, ['small'], '1 份是多少', 'unknown'),
        ];
      }
      if (problem.mode === 'sum-mult') {
        return [
          hint(1, `把${labelSmall}看成 1 份，${labelLarge}是这样的几份？`, ['unit'], '1 份'),
          hint(
            2,
            `${labelLarge}是 ${valB} 份，加上${labelSmall}这 1 份，一共是几份？`,
            ['extra-unit', 'unit'],
            '一共几份',
          ),
          hint(3, `一共 ${valA} ${unitLabel}，除以总份数，就是 1 份的量。`, ['unit'], '1 份是多少', 'unknown'),
        ];
      }
      if (problem.mode === 'diff-mult') {
        return [
          hint(1, `把${labelSmall}看成 1 份，${labelLarge}比它多出几份？`, ['unit'], '1 份'),
          hint(
            2,
            `${labelLarge}是 ${valB} 份，多出的部分是 ${valB - 1} 份，正好是 ${valA} ${unitLabel}。`,
            ['extra-unit'],
            '多出的份',
            'diff',
          ),
          hint(3, `用 ${valA} 除以多出的份数，先算出 1 份是多少。`, ['unit'], '1 份是多少', 'unknown'),
        ];
      }
      const targetMult = problem.targetMult ?? 2;
      return [
        hint(1, '年龄差不会变：两人一起长大，差的岁数一直一样。', ['board'], '两条线段'),
        hint(
          2,
          `${labelLarge}比${labelSmall}大 ${valB - valA} 岁；到那一年，${labelLarge}是 ${targetMult} 份、${labelSmall}是 1 份。`,
          ['diff'],
          '年龄差',
          'diff',
        ),
        hint(
          3,
          `多出的 ${targetMult - 1} 份就是年龄差，先算那年${labelSmall}几岁。`,
          ['small'],
          '1 份是多少',
          'unknown',
        ),
      ];
    }
    case 'combination': {
      const first = problem.groups[0];
      const second = problem.groups[1];
      const groupText = problem.groups.map((group) => `${group.label} ${group.items.length} 种`).join('、');
      return [
        hint(1, '先固定一类里的一个，再去配其他类，一个一个配。', ['group-0'], '先固定这一组'),
        hint(2, `${groupText}。固定${first?.label ?? '第一类'}的一个，能配出几种？`, ['group-0'], '这一组'),
        hint(
          3,
          second
            ? `${first?.label ?? '第一类'}有几种选择，就有几组搭配；再乘${second.label}的种数。`
            : '每类各选一个，把每类的种数乘起来。',
          ['group-1'],
          '再配这一组',
        ),
      ];
    }
    case 'substitution': {
      const first = problem.chain[0];
      const last = problem.chain[problem.chain.length - 1];
      if (!first || !last) {
        return [
          hint(1, '沿着关系链一站一站换，别跳步。', ['board'], '替换关系'),
          hint(2, '先看第一条关系：几个换几个。', ['link-0'], '这一条关系'),
          hint(3, '把每条关系的倍数连乘，就能换到最后。', ['link-0'], '连乘'),
        ];
      }
      return [
        hint(1, `沿着关系链走：从${first.fromName}一站一站换到${last.toName}。`, ['link-0'], '第一条关系'),
        hint(
          2,
          `${first.fromCount} 个${first.fromName}换 ${first.toCount} 个${first.toName}，先把这一站换清楚。`,
          ['link-0'],
          '这一条关系',
        ),
        hint(3, '每一站的倍数连乘起来，就是最后要换的个数。', [`link-${problem.chain.length - 1}`], '最后一站'),
      ];
    }
    case 'average': {
      const total = problem.values.reduce((sum, value) => sum + value, 0);
      return [
        hint(1, '把高的搬给低的，搬匀了就是平均数。', ['column'], '每一列'),
        hint(2, `先求总数：${problem.values.join(' 加 ')}，一共是多少？`, ['column'], '先求总数'),
        hint(
          3,
          `总数是 ${total} ${problem.unitLabel}，平均分给 ${problem.values.length} 份，每份就是平均数。`,
          ['guess'],
          '平均数',
          'unknown',
        ),
      ];
    }
    case 'area': {
      const first = problem.parts[0];
      return [
        hint(1, '组合图形先拆开：切成几块长方形再分别算。', ['board'], '整体图形'),
        hint(
          2,
          first
            ? `先算${first.label}：宽 ${first.widthMeters} 米、高 ${first.heightMeters} 米，面积是长乘宽。`
            : '每块长方形的面积都是长乘宽。',
          ['part-0'],
          '这一块',
        ),
        hint(3, '每块都算完以后，再把几块的面积加起来。', ['part-1'], '相加'),
      ];
    }
    case 'remainder': {
      return [
        hint(
          1,
          `先一袋一袋装：每${problem.containerName}装 ${problem.groupSize} 个${problem.itemName}。`,
          ['rest'],
          '要装的总数',
        ),
        hint(
          2,
          `${problem.totalItems} 个${problem.itemName}，每 ${problem.groupSize} 个一份，能分成几份？`,
          ['bag'],
          '装满的袋子',
        ),
        hint(
          3,
          `用 ${problem.totalItems} 除以 ${problem.groupSize}，商是袋数，余下的就是剩的个数。`,
          ['rest'],
          '余数',
          'unknown',
        ),
      ];
    }
    case 'surplus': {
      const unit = problem.unitLabel;
      return [
        hint(1, '两种分法分的是同一堆东西，先把两种分法摆在一起比。', ['plan-a', 'plan-b'], '两种分法'),
        hint(
          2,
          `每人 ${problem.perA} ${unit}${surplusBalanceText(problem.balanceA, unit)}，每人 ${problem.perB} ${unit}${surplusBalanceText(problem.balanceB, unit)}，一共相差多少？`,
          ['diff'],
          '相差多少',
          'diff',
        ),
        hint(
          3,
          `每人多分 ${problem.perB - problem.perA} ${unit}；用相差的总数除以它，就是人数。`,
          ['persons'],
          '人数',
          'unknown',
        ),
      ];
    }
    case 'cycle': {
      const patternText = problem.items.map((item) => item.label).join('、');
      const length = problem.items.length;
      return [
        hint(1, `先圈出一组：${patternText}，这一组会一直重复。`, ['pattern'], '一组图案'),
        hint(2, `一组有 ${length} 个。${problem.target} 里面有几整组，还剩几个？`, ['sequence'], '分成的组'),
        hint(
          3,
          problem.mode === 'nth'
            ? `用 ${problem.target} 除以 ${length}，余数是几，就从头数第几个。`
            : `整组里每组数一次，再看剩下的零头里有没有它。`,
          ['target-item'],
          '余数指的位置',
          'unknown',
        ),
      ];
    }
  }
}
