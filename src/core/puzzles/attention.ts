import type { DemoCue } from './types';

/**
 * 注意力信号集中映射（思维动画馆第一批第 3 项）。
 *
 * 舞台只在区域/元素上打 `data-attention="board diff"` 这类语义标记
 * （空格分隔多个 token：第一个通常是所属大区，后面是细分语义），
 * 本表按题型 + 步骤 phase 决定当前步聚焦哪些 token。
 * AttentionFrame 统一负责高亮聚焦元素、把其余已标记元素降到约 40% 不透明度，
 * 舞台不各自复制聚光逻辑。
 *
 * 约定 token：
 * - legend 顶部标签行 / board 主舞台 / formula 算式盒 / side 侧栏 / meter 仪表
 * - 其余为各题型细分语义（diff 差、hero 主角、group-N 第 N 组……）
 * 交互控件（滑块、按钮栏）不打标记，永远不被变淡、不被遮挡。
 */

/** diff：括号标「差」；unknown：问号块标未知量。 */
export type AttentionMarker = 'diff' | 'unknown';

export interface AttentionSignal {
  /** 当前步要聚焦的 token 列表；命中任一 token 的已标记元素保持全亮并描边。 */
  focus: readonly string[];
  /** 可选的括号/问号标记，贴在第一个聚焦元素旁。 */
  marker?: AttentionMarker;
  /** 标记旁的短标签，如「差」「未知量」；无 marker 时不展示。 */
  label: string;
}

type PhaseMap = Record<string, AttentionSignal>;

const sig = (focus: readonly string[], label: string, marker?: AttentionMarker): AttentionSignal => ({
  focus,
  label,
  ...(marker ? { marker } : {}),
});

/**
 * 16 类 × 全部 phase 的映射。新增题型/phase 时必须在这里补一行，
 * puzzleAttention.test.ts 会遍历题库全部讲解步校验完整性。
 * group-N / link-N / part-N 这类带下标的聚焦在 attentionForCue 里按 cue 展开。
 */
export const ATTENTION_MAP: Record<DemoCue['type'], PhaseMap> = {
  shape: {
    intro: sig(['board'], '整张图'),
    sweep: sig(['active-shape', 'side'], '正在数的图形'),
    summary: sig(['side'], '合起来数'),
  },
  chicken: {
    intro: sig(['meter'], '头和腿的总数'),
    assume: sig(['animal-a'], '先假装全是它'),
    extra: sig(['formula'], '差', 'diff'),
    swap: sig(['animal-b'], '逐个换过去'),
    answer: sig(['formula'], '验算'),
  },
  trees: {
    intro: sig(['board'], '这条路'),
    segments: sig(['segments'], '分成的段'),
    plant: sig(['pits'], '种树的位置'),
    answer: sig(['formula'], '口诀'),
  },
  triangles: {
    intro: sig(['board'], '整张图'),
    sweep: sig(['active-tri', 'side'], '正在数的三角形'),
    summary: sig(['side'], '加起来'),
  },
  journey: {
    intro: sig(['board'], '出发位置'),
    headstart: sig(['person-b', 'gap'], '先走的距离'),
    move: sig(['gap', 'person-a', 'person-b'], '还差多远', 'diff'),
    answer: sig(['formula'], '算式'),
  },
  tank: {
    intro: sig(['tank'], '水池'),
    a: sig(['pipe-a'], '甲管'),
    b: sig(['pipe-b'], '乙管'),
    together: sig(['tank'], '一起开的水位'),
    answer: sig(['formula'], '算式'),
  },
  queue: {
    intro: sig(['hero'], '先找到主角'),
    mark: sig(['board'], '前后的人'),
    adjust: sig(['hero'], '自己这 1 人', 'unknown'),
    answer: sig(['formula'], '口诀'),
  },
  balance: {
    intro: sig(['board'], '对齐的两排'),
    diff: sig(['excess'], '差', 'diff'),
    move: sig(['moved'], '平分一半', 'diff'),
    answer: sig(['board'], '两排一样多'),
  },
  segment: {
    concrete: sig(['cpa-pile'], '先看实物'),
    morph: sig(['cpa-bar'], '变成线段'),
    intro: sig(['board'], '两条线段'),
    align: sig(['diff', 'extra-unit'], '差', 'diff'),
    solve: sig(['formula'], '1 份是多少', 'unknown'),
    answer: sig(['formula'], '口诀'),
  },
  combination: {
    intro: sig(['board'], '每一组'),
    group: sig(['group'], '这一组'),
    pairs: sig(['group'], '再配这一组'),
    answer: sig(['formula'], '搭配总数'),
  },
  substitution: {
    intro: sig(['board'], '替换关系'),
    link: sig(['link'], '这一条关系'),
    multiply: sig(['formula'], '未知量', 'unknown'),
    answer: sig(['formula'], '答案'),
  },
  average: {
    concrete: sig(['cpa-pile'], '先看方块堆'),
    morph: sig(['cpa-bar'], '变成条形'),
    intro: sig(['board'], '每一列'),
    total: sig(['formula'], '先求总数'),
    level: sig(['board'], '平均数', 'unknown'),
    answer: sig(['formula'], '答案'),
  },
  area: {
    intro: sig(['board'], '整体图形'),
    split: sig(['board'], '切成的矩形'),
    calculate: sig(['part'], '这一块'),
    answer: sig(['formula'], '相加'),
  },
  remainder: {
    intro: sig(['rest'], '要装的总数'),
    groups: sig(['latest-bag'], '刚装满的这一袋'),
    remainder: sig(['rest'], '余数', 'unknown'),
    answer: sig(['formula'], '算式'),
  },
  surplus: {
    intro: sig(['plan-a', 'plan-b'], '两种分法'),
    compare: sig(['diff'], '相差多少', 'diff'),
    divide: sig(['persons'], '人数', 'unknown'),
    answer: sig(['formula'], '算式'),
  },
  cycle: {
    intro: sig(['pattern'], '一组图案'),
    group: sig(['sequence'], '分成的组'),
    remainder: sig(['target-item'], '余数指的位置', 'unknown'),
    answer: sig(['formula'], '算式'),
  },
};

/** 按 cue 取当前步的注意力信号；带下标的聚焦 token 在这里展开成 group-0 等。 */
export function attentionForCue(cue: DemoCue): AttentionSignal {
  const base = ATTENTION_MAP[cue.type][cue.phase];
  if (!base) {
    // 映射缺失时不聚焦任何东西（AttentionFrame 会保持全亮），而不是误导孩子看错地方。
    return { focus: [], label: '' };
  }
  if (cue.type === 'combination' && base.focus.includes('group')) {
    return { ...base, focus: [`group-${cue.groupIndex}`] };
  }
  if (cue.type === 'substitution' && base.focus.includes('link')) {
    return { ...base, focus: [`link-${cue.linkIndex}`] };
  }
  if (cue.type === 'area' && base.focus.includes('part')) {
    return { ...base, focus: [`part-${cue.partIndex}`] };
  }
  return base;
}
