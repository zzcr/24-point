import { describe, expect, it } from 'vitest';
import { ATTENTION_MAP, attentionForCue } from '../core/puzzles/attention';
import { captionLines } from '../core/puzzles/caption';
import { buildDemo } from '../core/puzzles/demoScript';
import type { DemoCue } from '../core/puzzles/types';
import { PUZZLE_BANK } from '../data/puzzles/bank';
import { TRI_FIGURES } from '../data/puzzles/figures';

/** 16 类全部 phase，与 types.ts 的 DemoCue 联合类型一一对应。 */
const ALL_CUES: DemoCue[] = [
  { type: 'shape', phase: 'intro', rects: [] },
  { type: 'shape', phase: 'sweep', rects: [] },
  { type: 'shape', phase: 'summary', rects: [] },
  { type: 'chicken', phase: 'intro' },
  { type: 'chicken', phase: 'assume' },
  { type: 'chicken', phase: 'extra' },
  { type: 'chicken', phase: 'swap' },
  { type: 'chicken', phase: 'answer' },
  { type: 'trees', phase: 'intro' },
  { type: 'trees', phase: 'segments' },
  { type: 'trees', phase: 'plant' },
  { type: 'trees', phase: 'answer' },
  { type: 'triangles', phase: 'intro', ids: [] },
  { type: 'triangles', phase: 'sweep', ids: [] },
  { type: 'triangles', phase: 'summary', ids: [] },
  { type: 'journey', phase: 'intro' },
  { type: 'journey', phase: 'headstart' },
  { type: 'journey', phase: 'move' },
  { type: 'journey', phase: 'answer' },
  { type: 'tank', phase: 'intro' },
  { type: 'tank', phase: 'a' },
  { type: 'tank', phase: 'b' },
  { type: 'tank', phase: 'together' },
  { type: 'tank', phase: 'answer' },
  { type: 'queue', phase: 'intro' },
  { type: 'queue', phase: 'mark' },
  { type: 'queue', phase: 'adjust' },
  { type: 'queue', phase: 'answer' },
  { type: 'balance', phase: 'intro' },
  { type: 'balance', phase: 'diff' },
  { type: 'balance', phase: 'move' },
  { type: 'balance', phase: 'answer' },
  { type: 'segment', phase: 'concrete' },
  { type: 'segment', phase: 'morph' },
  { type: 'segment', phase: 'intro' },
  { type: 'segment', phase: 'align' },
  { type: 'segment', phase: 'solve' },
  { type: 'segment', phase: 'answer' },
  { type: 'combination', phase: 'intro', groupIndex: 0 },
  { type: 'combination', phase: 'group', groupIndex: 0 },
  { type: 'combination', phase: 'pairs', groupIndex: 1 },
  { type: 'combination', phase: 'answer', groupIndex: 0 },
  { type: 'substitution', phase: 'intro', linkIndex: 0 },
  { type: 'substitution', phase: 'link', linkIndex: 1 },
  { type: 'substitution', phase: 'multiply', linkIndex: 0 },
  { type: 'substitution', phase: 'answer', linkIndex: 0 },
  { type: 'average', phase: 'concrete' },
  { type: 'average', phase: 'morph' },
  { type: 'average', phase: 'intro' },
  { type: 'average', phase: 'total' },
  { type: 'average', phase: 'level' },
  { type: 'average', phase: 'answer' },
  { type: 'area', phase: 'intro', partIndex: 0 },
  { type: 'area', phase: 'split', partIndex: 0 },
  { type: 'area', phase: 'calculate', partIndex: 1 },
  { type: 'area', phase: 'answer', partIndex: 0 },
  { type: 'remainder', phase: 'intro' },
  { type: 'remainder', phase: 'groups' },
  { type: 'remainder', phase: 'remainder' },
  { type: 'remainder', phase: 'answer' },
  { type: 'surplus', phase: 'intro' },
  { type: 'surplus', phase: 'compare' },
  { type: 'surplus', phase: 'divide' },
  { type: 'surplus', phase: 'answer' },
  { type: 'cycle', phase: 'intro' },
  { type: 'cycle', phase: 'group' },
  { type: 'cycle', phase: 'remainder' },
  { type: 'cycle', phase: 'answer' },
];

describe('注意力信号映射完整性', () => {
  it('16 类齐全，每个 phase 都有明确聚焦与标签', () => {
    expect(Object.keys(ATTENTION_MAP)).toHaveLength(16);
    for (const cue of ALL_CUES) {
      const signal = attentionForCue(cue);
      expect(signal.focus.length, `${cue.type}/${cue.phase}`).toBeGreaterThan(0);
      expect(signal.label.length, `${cue.type}/${cue.phase}`).toBeGreaterThan(0);
    }
  });

  it('题库每道题的每一步都能取到聚焦信号', () => {
    const kinds = new Set<string>();
    for (const problem of PUZZLE_BANK) {
      kinds.add(problem.kind);
      for (const step of buildDemo(problem, Object.values(TRI_FIGURES))) {
        const signal = attentionForCue(step.cue);
        expect(signal.focus.length, `${problem.id}/${step.id}`).toBeGreaterThan(0);
      }
    }
    expect(kinds.size).toBe(16);
  });

  it('带下标的聚焦按 cue 展开到具体组/关系/块', () => {
    expect(attentionForCue({ type: 'combination', phase: 'pairs', groupIndex: 2 }).focus).toEqual(['group-2']);
    expect(attentionForCue({ type: 'substitution', phase: 'link', linkIndex: 1 }).focus).toEqual(['link-1']);
    expect(attentionForCue({ type: 'area', phase: 'calculate', partIndex: 0 }).focus).toEqual(['part-0']);
  });

  it('差与未知量步骤带括号/问号标记', () => {
    expect(attentionForCue({ type: 'balance', phase: 'diff' }).marker).toBe('diff');
    expect(attentionForCue({ type: 'segment', phase: 'align' }).marker).toBe('diff');
    expect(attentionForCue({ type: 'remainder', phase: 'remainder' }).marker).toBe('unknown');
    expect(attentionForCue({ type: 'average', phase: 'level' }).marker).toBe('unknown');
    expect(attentionForCue({ type: 'queue', phase: 'adjust' }).marker).toBe('unknown');
    expect(attentionForCue({ type: 'surplus', phase: 'compare' }).marker).toBe('diff');
    expect(attentionForCue({ type: 'surplus', phase: 'divide' }).marker).toBe('unknown');
    expect(attentionForCue({ type: 'cycle', phase: 'remainder' }).marker).toBe('unknown');
  });
});

describe('字幕关键词与分行', () => {
  const flat = (say: string, kind?: Parameters<typeof captionLines>[1]) => captionLines(say, kind).flat();

  it('关键词与数字加粗，其余文字原样保留', () => {
    const segments = flat('实际有 30 条腿，比假设多了 8 条。', 'chicken');
    const strong = segments.filter((s) => s.strong).map((s) => s.text);
    expect(strong).toContain('30');
    expect(strong).toContain('假设');
    expect(strong).toContain('8');
    expect(segments.map((s) => s.text).join('')).toBe('实际有 30 条腿，比假设多了 8 条。');
  });

  it('长词优先，不被短词截断', () => {
    const strong = flat('平均数就是把总数平均分。', 'average')
      .filter((s) => s.strong)
      .map((s) => s.text);
    expect(strong).toContain('平均数');
    expect(strong).toContain('总数');
  });

  it('长句按标点分行，每行不超过上限附近且不丢字', () => {
    const say =
      '假如 10 只全是鸡，腿一共是 10 乘 2，等于 20 条。实际有 30 条腿，比假设多了 10 条。多出来的腿，是因为有些其实是兔子。';
    const lines = captionLines(say, 'chicken');
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) {
      expect(line.map((s) => s.text).join('').length).toBeLessThanOrEqual(34);
    }
    expect(
      lines
        .flat()
        .map((s) => s.text)
        .join(''),
    ).toBe(say);
  });

  it('分数与小数整体加粗；空文本返回空行', () => {
    const strong = flat('甲每小时灌整池的 1/4，一共 2.5 小时。', 'tank')
      .filter((s) => s.strong)
      .map((s) => s.text);
    expect(strong).toContain('1/4');
    expect(strong).toContain('2.5');
    expect(captionLines('   ', 'tank')).toEqual([]);
  });

  it('特殊字符只作纯文本片段返回，不产生标记', () => {
    const segments = flat('<b>差</b> & "引号" 3 个', 'balance');
    expect(segments.map((s) => s.text).join('')).toBe('<b>差</b> & "引号" 3 个');
    expect(segments.every((s) => typeof s.text === 'string')).toBe(true);
  });
});
