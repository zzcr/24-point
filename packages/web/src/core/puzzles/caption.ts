import type { PuzzleProblem } from './types';

/**
 * 字幕关键词与分行（思维动画馆第一批第 3 项）。
 *
 * 关键词来源集中维护在这里：通用词 + 按题型补充，组件只渲染分词结果，
 * 不散落字符串替换。分词返回纯文本片段，PuzzleCaption 用文本节点渲染，
 * 天然转义，不走 v-html。
 */

export interface CaptionSegment {
  text: string;
  strong: boolean;
}

/** 所有题型通用的关键词：关系词、运算词与结论词。 */
const COMMON_KEYWORDS: readonly string[] = [
  '一共',
  '总和',
  '总数',
  '相差',
  '多出来',
  '多出',
  '剩下',
  '还差',
  '每份',
  '1 份',
  '平均',
  '一样多',
  '刚刚好',
  '口诀',
  '记住',
  '注意',
  '最后',
];

/** 按题型补充的关键词，避免把无关词在别的题型里也加粗。 */
export const CAPTION_KEYWORDS: Record<PuzzleProblem['kind'], readonly string[]> = {
  shape: ['正方形', '长方形', '边长', '最小', '最大', '逐个'],
  chicken: ['假设', '假装', '换成', '每换', '验算'],
  trees: ['段数', '间隔', '两端', '两头', '环形', '棵数'],
  triangles: ['最小的', '拼成', '三角形', '金色'],
  journey: ['相遇', '追上', '速度和', '速度差', '面对面', '先走'],
  tank: ['整池', '每小时', '一起开', '灌满', '排水'],
  queue: ['前面', '后面', '中间', '重复', '自己', '别忘加自己'],
  balance: ['对齐', '平分一半', '移多补少', '多出来的部分'],
  segment: ['实物', '线段', '剪掉', '补上', '倍', '年龄差', '差不变'],
  combination: ['搭配', '各选一个', '每组'],
  substitution: ['换成', '串起来', '等量', '关系'],
  average: ['方块堆', '条形图', '平均数', '移多补少', '变平', '总数'],
  area: ['拆分', '切成', '面积', '相加', '长乘宽'],
  remainder: ['装满', '余数', '剩下', '不够一袋', '每袋'],
  surplus: ['每人多分', '相差', '盈亏', '正好分完', '两种分法'],
  cycle: ['重复', '一组', '周期', '余数', '从头数'],
};

/** 数字（含小数、分数、百分数）也是关键词。 */
const NUMBER_RE = /\d+(?:\.\d+)?(?:\/\d+)?%?/g;

interface Span {
  start: number;
  end: number;
}

/** 找出文本里所有要加粗的区间：关键词（长词优先）+ 数字，互不重叠。 */
function strongSpans(text: string, keywords: readonly string[]): Span[] {
  const spans: Span[] = [];
  const taken = new Array<boolean>(text.length).fill(false);
  const claim = (start: number, end: number): boolean => {
    for (let i = start; i < end; i += 1) if (taken[i]) return false;
    for (let i = start; i < end; i += 1) taken[i] = true;
    spans.push({ start, end });
    return true;
  };
  // 长词优先，避免「平均数」被「平均」抢先、「多出来的部分」被「多出」抢先。
  for (const word of [...keywords].sort((a, b) => b.length - a.length)) {
    if (!word) continue;
    let from = 0;
    for (;;) {
      const at = text.indexOf(word, from);
      if (at < 0) break;
      claim(at, at + word.length);
      from = at + word.length;
    }
  }
  for (const match of text.matchAll(NUMBER_RE)) {
    claim(match.index, match.index + match[0].length);
  }
  return spans.sort((a, b) => a.start - b.start);
}

function segmentsOf(text: string, keywords: readonly string[]): CaptionSegment[] {
  const spans = strongSpans(text, keywords);
  const segments: CaptionSegment[] = [];
  let cursor = 0;
  for (const span of spans) {
    if (span.start > cursor) segments.push({ text: text.slice(cursor, span.start), strong: false });
    segments.push({ text: text.slice(span.start, span.end), strong: true });
    cursor = span.end;
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor), strong: false });
  return segments.filter((segment) => segment.text.length > 0);
}

/** 一行字幕的目标上限（字符数）；超了就在标点处分行，窄屏仍可自然换行。 */
export const CAPTION_LINE_MAX = 34;

/**
 * 把旁白切成字幕行：先按句末标点断句，长句再按逗号等标点拆分，
 * 然后把短分句拼回不超过上限的行。返回每行的加粗分词结果。
 */
export function captionLines(
  say: string,
  kind?: PuzzleProblem['kind'],
  lineMax: number = CAPTION_LINE_MAX,
): CaptionSegment[][] {
  const text = say.trim();
  if (!text) return [];
  const keywords = [...COMMON_KEYWORDS, ...(kind ? CAPTION_KEYWORDS[kind] : [])];

  // 断句并保留标点；过长的句子再在次级标点后拆开。
  const clauses: string[] = [];
  for (const sentence of text.split(/(?<=[。！？；])/)) {
    if (!sentence) continue;
    if (sentence.length <= lineMax) {
      clauses.push(sentence);
      continue;
    }
    for (const clause of sentence.split(/(?<=[，、：])/)) {
      if (clause) clauses.push(clause);
    }
  }

  const lines: string[] = [];
  let current = '';
  for (const clause of clauses) {
    if (current && current.length + clause.length > lineMax) {
      lines.push(current);
      current = clause;
    } else {
      current += clause;
    }
  }
  if (current) lines.push(current);

  return lines.map((line) => segmentsOf(line, keywords));
}
