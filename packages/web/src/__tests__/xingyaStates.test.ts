import { describe, expect, it } from 'vitest';
import {
  lifeTheatreLine,
  puzzleCompanionLine,
  roundSummaryLine,
  subjectQuizLine,
} from '@/core/scene/xingyaStates';

describe('星芽四态与具体表扬', () => {
  it('待机陪伴、卡住与看提示进入思考态', () => {
    expect(subjectQuizLine({ subjectCode: 'history', result: null }).mood).toBe('idle');
    expect(subjectQuizLine({ subjectCode: 'history', result: null, stuck: true }).mood).toBe(
      'thinking',
    );
    expect(subjectQuizLine({ subjectCode: 'history', result: null, hintOpen: true }).mood).toBe(
      'thinking',
    );
  });

  it('答对庆祝且表扬说具体动作（倒试剂 / 选句 / 选选项）', () => {
    const chem = subjectQuizLine({ subjectCode: 'chemistry', result: true, pouredCount: 2 });
    expect(chem.mood).toBe('celebrate');
    expect(chem.line).toContain('倒进烧杯');
    const chinese = subjectQuizLine({
      subjectCode: 'chinese',
      result: true,
      spokenLine: '谢谢你提醒我。',
    });
    expect(chinese.line).toContain('这句话');
    const picked = subjectQuizLine({
      subjectCode: 'biology',
      result: true,
      pickedOption: '光合作用需要阳光',
    });
    expect(picked.line).toContain('光合作用需要阳光');
  });

  it('答错只鼓励不惩罚，台词无责备词', () => {
    const wrong = subjectQuizLine({ subjectCode: 'english', result: false });
    expect(wrong.mood).toBe('encourage');
    expect(wrong.line).not.toMatch(/错了|不对|失败|扣分/);
    const retry = lifeTheatreLine({ tier: 'retry' });
    expect(retry.mood).toBe('encourage');
    expect(retry.line).toContain('再选一次');
  });

  it('动手动作即时具体反馈：倒试剂与点数分组', () => {
    expect(
      subjectQuizLine({ subjectCode: 'chemistry', result: null, pouredCount: 1 }).line,
    ).toContain('气泡');
    const math = subjectQuizLine({ subjectCode: 'math', result: null, litStars: 7 });
    expect(math.mood).toBe('celebrate');
    expect(math.line).toContain('圈出了 1 组');
  });

  it('小剧场 best 庆祝、ok 鼓励、完成庆祝', () => {
    expect(lifeTheatreLine({ tier: 'best' }).mood).toBe('celebrate');
    expect(lifeTheatreLine({ tier: 'ok' }).mood).toBe('encourage');
    expect(lifeTheatreLine({ finished: true, sceneTitle: '新年第一页' }).line).toContain(
      '新年第一页',
    );
    expect(lifeTheatreLine({}).mood).toBe('idle');
  });

  it('动画馆检查点鼓励、关键步思考、完成庆祝', () => {
    expect(puzzleCompanionLine({ checkpointOpen: true }).mood).toBe('encourage');
    expect(puzzleCompanionLine({ keyStep: true, guided: true }).mood).toBe('thinking');
    expect(puzzleCompanionLine({ finished: true }).mood).toBe('celebrate');
    expect(puzzleCompanionLine({}).mood).toBe('idle');
  });

  it('小结表扬完成动作，全错也只鼓励', () => {
    expect(roundSummaryLine({ total: 8, correct: 8, wrongCount: 0 }).mood).toBe('celebrate');
    expect(roundSummaryLine({ total: 8, correct: 5, wrongCount: 3 }).line).toContain('复盘');
    const zero = roundSummaryLine({ total: 8, correct: 0, wrongCount: 8 });
    expect(zero.mood).toBe('encourage');
    expect(zero.line).not.toMatch(/失败|太差/);
  });
});
