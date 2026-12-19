/** 可复现的伪随机数发生器，保证同一 seed 的游戏与题目完全一致。 */
export interface SeededRandom {
  readonly state: number;
  next(): number;
  int(maxExclusive: number): number;
  shuffle<T>(items: readonly T[]): T[];
}

export function createSeededRandom(seed: number): SeededRandom {
  let state = seed >>> 0;

  function next(): number {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }

  function int(maxExclusive: number): number {
    return Math.floor(next() * maxExclusive);
  }

  function shuffle<T>(items: readonly T[]): T[] {
    const copy = [...items];
    for (let index = copy.length - 1; index > 0; index -= 1) {
      const swapIndex = int(index + 1);
      const current = copy[index]!;
      copy[index] = copy[swapIndex]!;
      copy[swapIndex] = current;
    }
    return copy;
  }

  return {
    get state() {
      return state;
    },
    next,
    int,
    shuffle,
  };
}
