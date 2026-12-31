/**
 * 星芽四态与具体表扬（纯逻辑，可单测）。
 * 待机陪伴 / 卡住思考 / 答对庆祝 / 答错鼓励；表扬说具体动作，不空喊口号，
 * 答错快速回温和鼓励、不惩罚。台词原创，不抄外部产品。
 */
export type XingyaMood = 'idle' | 'thinking' | 'celebrate' | 'encourage';

export const XINGYA_MOOD_LABELS: Record<XingyaMood, string> = {
  idle: '星芽待机陪伴',
  thinking: '星芽陪你思考',
  celebrate: '星芽为你庆祝',
  encourage: '星芽鼓励你再试一次',
};

/** 学科答题：按结果与具体动作生成台词。 */
export function subjectQuizLine(input: {
  subjectCode: string;
  result: boolean | null;
  stuck?: boolean;
  hintOpen?: boolean;
  /** 化学已倒入的试剂种数 */
  pouredCount?: number;
  /** 语文已选中的句子 */
  spokenLine?: string | null;
  /** 数学点亮的星数 */
  litStars?: number;
  /** 选中的选项原文（截断后引用，让表扬落到具体选择上） */
  pickedOption?: string | null;
}): { mood: XingyaMood; line: string } {
  const { subjectCode, result } = input;
  if (result === true) {
    if (subjectCode === 'chemistry' && (input.pouredCount ?? 0) > 0) {
      return { mood: 'celebrate', line: '你把试剂慢慢倒进烧杯，还看清了反应变化。' };
    }
    if (subjectCode === 'chinese' && input.spokenLine) {
      return { mood: 'celebrate', line: '你选的这句话把意思说清楚了，对方一听就懂。' };
    }
    if (input.pickedOption) {
      const picked = input.pickedOption.trim().slice(0, 18);
      return { mood: 'celebrate', line: `你选了「${picked}」，正好对上题目的关键线索。` };
    }
    return { mood: 'celebrate', line: '你先看清题目再下手，这一步选得很稳。' };
  }
  if (result === false) {
    if (subjectCode === 'chinese') {
      return { mood: 'encourage', line: '这句先放一放，看看解析里哪种说法更贴心。' };
    }
    return { mood: 'encourage', line: '你先排除了一种想法，看看解析里哪一步不一样。' };
  }
  if (input.hintOpen) {
    return { mood: 'thinking', line: '我陪你想：把提示和题目里的关键词对一对。' };
  }
  if (input.stuck) {
    return { mood: 'thinking', line: '不着急，我陪你想：先圈出题目里最关键的词。' };
  }
  if (subjectCode === 'chemistry' && (input.pouredCount ?? 0) > 0) {
    return {
      mood: 'celebrate',
      line: `你把 ${input.pouredCount} 种试剂倒进烧杯了，看，气泡冒起来了。`,
    };
  }
  if (subjectCode === 'math' && (input.litStars ?? 0) > 0) {
    const lit = input.litStars ?? 0;
    return lit >= 5
      ? { mood: 'celebrate', line: `你点亮了 ${lit} 颗星，还圈出了 ${Math.floor(lit / 5)} 组。` }
      : { mood: 'idle', line: `你已经点亮 ${lit} 颗星，再数一数就成组了。` };
  }
  if (subjectCode === 'chinese') {
    return { mood: 'idle', line: '选一句你想说的话，我陪你上台说。' };
  }
  if (subjectCode === 'chemistry') {
    return { mood: 'idle', line: '点一瓶试剂倒进烧杯，看看会发生什么。' };
  }
  return { mood: 'idle', line: '我陪你慢慢看，先读完题目再选。' };
}

/** 生活小剧场：按选项档位反应，retry 只鼓励重选。 */
export function lifeTheatreLine(input: {
  tier?: 'best' | 'ok' | 'retry' | null;
  finished?: boolean;
  sceneTitle?: string;
}): { mood: XingyaMood; line: string } {
  if (input.finished) {
    return {
      mood: 'celebrate',
      line: input.sceneTitle
        ? `你把《${input.sceneTitle}》走完了，最后一句也接住了对方。`
        : '你把这个情景走完了，最后一句也接住了对方。',
    };
  }
  if (input.tier === 'best') {
    return { mood: 'celebrate', line: '你刚才那句话先接住了对方，再把想法说清了。' };
  }
  if (input.tier === 'ok') {
    return { mood: 'encourage', line: '这句也能走通，你把意思稳稳送到了。' };
  }
  if (input.tier === 'retry') {
    return { mood: 'encourage', line: '这句先放一放，你已经听出哪里不太合适了，再选一次。' };
  }
  return { mood: 'idle', line: '我陪你听对方怎么说，再选一句你想说的。' };
}

/** 思维动画馆陪伴：短句，不挤字幕。 */
export function puzzleCompanionLine(input: {
  checkpointOpen?: boolean;
  finished?: boolean;
  keyStep?: boolean;
  guided?: boolean;
}): { mood: XingyaMood; line: string } {
  if (input.checkpointOpen) return { mood: 'encourage', line: '先猜一猜' };
  if (input.finished) return { mood: 'celebrate', line: '你跟完了每一步' };
  if (input.keyStep) return { mood: 'thinking', line: '这一步是关键' };
  if (input.guided) return { mood: 'idle', line: '陪你一步步看' };
  return { mood: 'idle', line: '陪你慢慢想' };
}

/** 本轮小结：表扬完成的具体动作，低分也只鼓励。 */
export function roundSummaryLine(input: {
  total: number;
  correct: number;
  wrongCount: number;
}): { mood: XingyaMood; line: string } {
  if (input.wrongCount === 0 && input.total > 0) {
    return {
      mood: 'celebrate',
      line: `你完成了 ${input.total} 题，每一题都先看清线索再选。`,
    };
  }
  if (input.correct > 0) {
    return {
      mood: 'celebrate',
      line: `你完成了 ${input.total} 题、答对 ${input.correct} 题，还把 ${input.wrongCount} 道错题留下来复盘。`,
    };
  }
  return {
    mood: 'encourage',
    line: `你把 ${input.total} 题都试了一遍，错题正是下一次学会的入口。`,
  };
}
