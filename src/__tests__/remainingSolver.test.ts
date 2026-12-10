import { describe, expect, it } from 'vitest';
import { Fraction } from '../core/math/fraction';
import { solveRemainingCards, type RemainingCardInput } from '../core/math/solver';

function cards(values: Array<number | [number, number]>): RemainingCardInput[] {
  return values.map((v, idx) => {
    const [n, d] = Array.isArray(v) ? v : [v, 1];
    return { id: `c${idx}`, value: { n, d } };
  });
}

/** 按第一步合并，递归验证剩余牌仍有解（第一步必须在某条解路上）。 */
function firstStepKeepsSolvable(input: RemainingCardInput[]): boolean {
  const sol = solveRemainingCards(input);
  if (!sol) return false;
  const { leftCardId, rightCardId, op } = sol.firstStep;
  const left = input.find((c) => c.id === leftCardId)!;
  const right = input.find((c) => c.id === rightCardId)!;
  const result = Fraction.fromData(left.value).apply(op, Fraction.fromData(right.value));
  if (!result) return false;
  const rest = input.filter((c) => c.id !== leftCardId && c.id !== rightCardId);
  rest.push({ id: 'merged', value: result.toData() });
  if (rest.length === 1) return result.equalsInt(24);
  return solveRemainingCards(rest) !== null;
}

describe('solveRemainingCards（剩余牌求解：第 10/11 项共用）', () => {
  it('两张牌 3 × 8 = 24 直接可解', () => {
    const sol = solveRemainingCards(cards([3, 8]));
    expect(sol).not.toBeNull();
    expect(sol!.firstStep.op).toBe('*');
    expect(sol!.firstStep.resultText).toBe('24');
  });

  it('两张牌 5、5 无解', () => {
    expect(solveRemainingCards(cards([5, 5]))).toBeNull();
  });

  it('三张牌 3、3、8 无解（穷举验证）', () => {
    expect(solveRemainingCards(cards([3, 3, 8]))).toBeNull();
  });

  it('四张牌 8、8、3、3（经典分数题）第一步在解路上', () => {
    const input = cards([8, 8, 3, 3]);
    expect(firstStepKeepsSolvable(input)).toBe(true);
  });

  it('四张牌 10、10、4、4（(10×10−4)/4）第一步在解路上', () => {
    expect(firstStepKeepsSolvable(cards([10, 10, 4, 4]))).toBe(true);
  });

  it('四张牌 5、5、5、1（5×(5−1/5)，需分数中间值）第一步在解路上', () => {
    expect(firstStepKeepsSolvable(cards([5, 5, 5, 1]))).toBe(true);
  });

  it('含分数的剩余牌：8/3 与 3、8（8÷(3−8/3) 的中途态）仍有解', () => {
    // 8、8、3、3 做完 8÷3 后剩 3、8/3、8：3−8/3=1/3，8÷(1/3)=24
    const input: RemainingCardInput[] = [
      { id: 'a', value: { n: 3, d: 1 } },
      { id: 'b', value: { n: 8, d: 3 } },
      { id: 'c', value: { n: 8, d: 1 } },
    ];
    expect(firstStepKeepsSolvable(input)).toBe(true);
  });

  it('少于 2 张牌返回 null', () => {
    expect(solveRemainingCards([])).toBeNull();
    expect(solveRemainingCards(cards([24]))).toBeNull();
  });

  it('第一步的两张牌一定是输入中的原牌', () => {
    const input = cards([6, 6, 6, 6]);
    const sol = solveRemainingCards(input);
    expect(sol).not.toBeNull();
    const ids = input.map((c) => c.id);
    expect(ids).toContain(sol!.firstStep.leftCardId);
    expect(ids).toContain(sol!.firstStep.rightCardId);
    expect(sol!.firstStep.leftCardId).not.toBe(sol!.firstStep.rightCardId);
  });
});
