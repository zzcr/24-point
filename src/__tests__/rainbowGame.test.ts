import { describe, expect, it } from 'vitest';
import {
  areRainbowCellsAdjacent,
  createRainbowGame,
  extendRainbowPath,
  getRainbowShape,
  isRainbowColorComplete,
  isRainbowWon,
  rainbowCoverage,
  startRainbowPath,
  type RainbowState,
} from '@/core/games/rainbow';
import { validateRainbowProgress } from '@/core/games/arcadeProgress';

describe('彩虹连线生成', () => {
  it('难度决定尺寸与颜色数，端点成对且互不重叠', () => {
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      const state = createRainbowGame(11, difficulty);
      const shape = getRainbowShape(difficulty);
      expect(state.size).toBe(shape.size);
      expect(state.endpoints).toHaveLength(shape.colorCount);
      const dots = state.endpoints.flat();
      expect(new Set(dots).size).toBe(dots.length);
      expect(state.won).toBe(false);
      expect(rainbowCoverage(state).filled).toBe(0);
    }
  });

  it('批量生成必有解：解切分铺满全盘、段内相邻、端点与段两端一致', () => {
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      for (let seed = 1; seed <= 120; seed += 1) {
        const state = createRainbowGame(seed * 31 + 7, difficulty);
        const covered = new Set<number>();
        state.solution.forEach((segment, color) => {
          expect(segment.length).toBeGreaterThanOrEqual(3);
          expect(state.endpoints[color]).toEqual([segment[0], segment[segment.length - 1]]);
          segment.forEach((cell, index) => {
            expect(covered.has(cell)).toBe(false);
            covered.add(cell);
            if (index > 0) {
              expect(areRainbowCellsAdjacent(segment[index - 1]!, cell, state.size)).toBe(true);
            }
          });
        });
        expect(covered.size).toBe(state.size * state.size);
      }
    }
  });

  it('沿解逐格画线可通关，铺满率 100%', () => {
    let state = createRainbowGame(2026, 'easy');
    state.solution.forEach((segment, color) => {
      const started = startRainbowPath(state, segment[0]!);
      expect(started).not.toBeNull();
      state = started!.state;
      for (const cell of segment.slice(1)) {
        const result = extendRainbowPath(state, color, cell);
        expect(result).not.toBeNull();
        state = result!.state;
      }
      expect(isRainbowColorComplete(state, color)).toBe(true);
    });
    expect(isRainbowWon(state)).toBe(true);
    expect(rainbowCoverage(state).percent).toBe(100);
  });
});

describe('彩虹连线拖线规则', () => {
  function twoColorState(): RainbowState {
    // 5×5 手工局：颜色 0 端点 (0,0)-(0,4)，颜色 1 端点 (2,0)-(2,4)，
    // 其余颜色端点放角落，解用蛇形切分占位（仅校验端点一致性时用）。
    const base = createRainbowGame(5, 'easy');
    return {
      ...base,
      endpoints: [
        [0, 4],
        [10, 14],
        [20, 24],
        [8, 18],
      ],
      paths: [[], [], [], []],
      moves: 0,
      won: false,
    };
  }

  it('回退擦除与碰自己线截断', () => {
    let state = twoColorState();
    state = startRainbowPath(state, 0)!.state;
    state = extendRainbowPath(state, 0, 1)!.state;
    state = extendRainbowPath(state, 0, 2)!.state;
    expect(state.paths[0]).toEqual([0, 1, 2]);
    // 退回上一格擦除。
    state = extendRainbowPath(state, 0, 1)!.state;
    expect(state.paths[0]).toEqual([0, 1]);
    // 绕一圈碰到自己的起点截断。
    state = extendRainbowPath(state, 0, 6)!.state;
    state = extendRainbowPath(state, 0, 5)!.state;
    expect(state.paths[0]).toEqual([0, 1, 6, 5]);
    state = extendRainbowPath(state, 0, 0)!.state;
    expect(state.paths[0]).toEqual([0]);
  });

  it('交叉别色的线会截断对方，别色圆点不可进入', () => {
    let state = twoColorState();
    state = startRainbowPath(state, 10)!.state;
    state = extendRainbowPath(state, 1, 11)!.state;
    state = extendRainbowPath(state, 1, 12)!.state;
    expect(state.paths[1]).toEqual([10, 11, 12]);

    state = startRainbowPath(state, 0)!.state;
    state = extendRainbowPath(state, 0, 5)!.state;
    // (2,0)=10 是别色圆点，不能进入。
    expect(extendRainbowPath(state, 0, 10)).toBeNull();
    state = extendRainbowPath(state, 0, 6)!.state;
    // 进入 (2,1)=11 交叉颜色 1 的线，对方截断到只剩起始圆点。
    state = extendRainbowPath(state, 0, 11)!.state;
    expect(state.paths[1]).toEqual([10]);
    expect(state.paths[0]).toEqual([0, 5, 6, 11]);
  });

  it('按在已有路径上截断续画，按圆点重画本色', () => {
    let state = twoColorState();
    state = startRainbowPath(state, 0)!.state;
    state = extendRainbowPath(state, 0, 1)!.state;
    state = extendRainbowPath(state, 0, 2)!.state;
    const resumed = startRainbowPath(state, 1);
    expect(resumed!.color).toBe(0);
    expect(resumed!.state.paths[0]).toEqual([0, 1]);
    const redrawn = startRainbowPath(state, 4);
    expect(redrawn!.state.paths[0]).toEqual([4]);
    expect(startRainbowPath(state, 12)).toBeNull();
  });
});

describe('彩虹连线存档校验', () => {
  it('合法存档可恢复，损坏/已通关存档被拒绝', () => {
    let state = createRainbowGame(77, 'medium');
    const segment = state.solution[0]!;
    state = startRainbowPath(state, segment[0]!)!.state;
    state = extendRainbowPath(state, 0, segment[1]!)!.state;
    const progress = { state, history: [], resultEmitted: false };
    expect(validateRainbowProgress(progress)).not.toBeNull();

    expect(validateRainbowProgress({ junk: true })).toBeNull();
    // 路径进入别色圆点是损坏存档。
    const badPaths = state.paths.map((path) => [...path]);
    badPaths[1] = [state.endpoints[1]![0], state.endpoints[0]![0]];
    expect(validateRainbowProgress({ ...progress, state: { ...state, paths: badPaths } })).toBeNull();
    // 端点与解不一致是损坏存档。
    const badEndpoints = state.endpoints.map((pair) => [...pair] as [number, number]);
    badEndpoints[0] = [badEndpoints[0]![1], badEndpoints[0]![0]];
    expect(
      validateRainbowProgress({ ...progress, state: { ...state, endpoints: badEndpoints } }),
    ).toBeNull();
  });
});
