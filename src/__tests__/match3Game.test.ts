import { describe, expect, it } from 'vitest';
import { validateMatch3Progress } from '@/core/games/arcadeProgress';
import {
  createMatch3Game,
  finalizeMatch3Win,
  findMatch3Groups,
  findMatch3Hint,
  getMatch3Shape,
  match3DragCommits,
  match3DragVisualOffset,
  match3SnapBackDuration,
  match3SnapDuration,
  match3ClearMs,
  match3FallDuration,
  match3ParticleBudget,
  match3PraiseCooldownOk,
  match3PraiseDurationMs,
  match3PraiseForWave,
  match3SettlementStars,
  MATCH3_PRAISE_LINES,
  MATCH3_SETTLEMENT_LINES,
  match3WaveMs,
  match3SwapDuration,
  MATCH3_RAINBOW_KIND,
  swapMatch3,
  type Match3Cell,
  type Match3Difficulty,
  type Match3State,
} from '@/core/games/match3';

function boardFromRows(rows: number[][]): Match3Cell[] {
  let id = 1;
  return rows.flatMap((row) => row.map((kind) => ({ id: id++, kind, special: 'none' as const })));
}

function customState(cells: Match3Cell[], size = 5): Match3State {
  return {
    difficulty: 'easy',
    size,
    kindCount: 5,
    cells,
    clouds: Array(size * size).fill(0),
    target: { type: 'score', kind: -1, need: 999999, got: 0 },
    movesLeft: 10,
    moves: 0,
    score: 0,
    won: false,
    over: false,
    nextId: 1000,
    rngSeed: 424242,
  };
}

describe('星芽消消乐引擎', () => {
  it('保解生成批量：无现成三连且至少一步可走', () => {
    for (const difficulty of ['easy', 'medium', 'hard'] as Match3Difficulty[]) {
      const shape = getMatch3Shape(difficulty);
      for (let seed = 1; seed <= 60; seed += 1) {
        const state = createMatch3Game(seed * 31337, difficulty);
        expect(state.size).toBe(shape.size);
        expect(state.cells).toHaveLength(shape.size * shape.size);
        expect(findMatch3Groups(state.cells, state.size)).toHaveLength(0);
        expect(findMatch3Hint(state.cells, state.size)).not.toBeNull();
        expect(state.movesLeft).toBe(shape.moves);
        if (state.target.type === 'cloud') {
          expect(difficulty).toBe('hard');
          expect(state.clouds.reduce((sum, layer) => sum + layer, 0)).toBe(state.target.need);
        }
      }
    }
  });

  it('无效交换弹回不扣步；有效交换扣一步并结算连锁', () => {
    const state = createMatch3Game(12345, 'medium');
    const hint = findMatch3Hint(state.cells, state.size)!;
    const result = swapMatch3(state, hint[0], hint[1])!;
    expect(result).not.toBeNull();
    expect(result.state.movesLeft).toBe(state.movesLeft - 1);
    expect(result.waves.length).toBeGreaterThanOrEqual(1);
    expect(result.gained).toBeGreaterThan(0);
    expect(findMatch3Groups(result.state.cells, result.state.size)).toHaveLength(0);

    // 构造确定无效交换：棋盘格花纹任意相邻交换不成线。
    const pattern = boardFromRows([
      [0, 1, 2, 3, 4],
      [1, 2, 3, 4, 0],
      [2, 3, 4, 0, 1],
      [3, 4, 0, 1, 2],
      [4, 0, 1, 2, 3],
    ]);
    const custom = customState(pattern);
    expect(swapMatch3(custom, 0, 1)).toBeNull();
    expect(custom.movesLeft).toBe(10);
  });

  it('四连生成星光条、五连生成彩虹星、L 形生成星爆果', () => {
    // 横排 0 0 1 0，交换把 0 挪入成四连
    const four = customState(boardFromRows([
      [0, 0, 1, 0, 2],
      [1, 2, 0, 3, 4],
      [2, 3, 4, 1, 2],
      [3, 4, 1, 2, 3],
      [4, 1, 2, 3, 4],
    ]));
    const fourResult = swapMatch3(four, 2, 7)!;
    expect(fourResult.waves[0]!.spawnedIndex).not.toBeNull();
    const spawnedFour = fourResult.waves[0]!.boardAfter[fourResult.waves[0]!.spawnedIndex!]!;
    expect(spawnedFour.special).toBe('row');

    const five = customState(boardFromRows([
      [0, 0, 1, 0, 0],
      [1, 2, 0, 3, 4],
      [2, 3, 4, 1, 2],
      [3, 4, 1, 2, 3],
      [4, 1, 2, 3, 4],
    ]));
    const fiveResult = swapMatch3(five, 2, 7)!;
    const spawnedFive = fiveResult.waves[0]!.boardAfter[fiveResult.waves[0]!.spawnedIndex!]!;
    expect(spawnedFive.special).toBe('rainbow');
    expect(spawnedFive.kind).toBe(MATCH3_RAINBOW_KIND);

    // L 形：横 0 0 ? 与竖 ? 0 0 在交点汇合
    const ell = customState(boardFromRows([
      [0, 0, 1, 0, 3],
      [1, 2, 0, 3, 4],
      [2, 3, 0, 4, 1],
      [3, 4, 1, 2, 3],
      [4, 1, 2, 3, 4],
    ]));
    const ellResult = swapMatch3(ell, 2, 3)!;
    const spawnedEll = ellResult.waves[0]!.boardAfter[ellResult.waves[0]!.spawnedIndex!]!;
    expect(spawnedEll.special).toBe('bomb');
  });

  it('特殊元素触发：星光条清整行，彩虹星清全屏同色', () => {
    const cells = boardFromRows([
      [0, 1, 2, 3, 4],
      [1, 2, 3, 4, 0],
      [2, 3, 4, 0, 1],
      [3, 4, 0, 1, 2],
      [4, 0, 1, 2, 3],
    ]);
    cells[12] = { ...cells[12]!, special: 'row' };
    const rowResult = swapMatch3(customState(cells), 12, 13)!;
    expect(rowResult.waves[0]!.clearedIndices.length).toBeGreaterThanOrEqual(5);

    const rainbowCells = boardFromRows([
      [0, 1, 2, 3, 4],
      [1, 2, 3, 4, 0],
      [2, 3, 0, 0, 1],
      [3, 4, 0, 1, 2],
      [4, 0, 1, 2, 3],
    ]);
    rainbowCells[12] = { id: 999, kind: MATCH3_RAINBOW_KIND, special: 'rainbow' };
    const zerosBefore = rainbowCells.filter((cell) => cell.kind === 0).length;
    const rainbowResult = swapMatch3(customState(rainbowCells), 12, 13)!;
    expect(rainbowResult.waves[0]!.clearedIndices.length).toBeGreaterThanOrEqual(zerosBefore);
  });

  it('连锁倍率与目标结算：达标 won，步数耗尽 over，剩余步数转奖励', () => {
    const state = createMatch3Game(777, 'easy');
    const hint = findMatch3Hint(state.cells, state.size)!;
    const nearWin: Match3State = {
      ...state,
      target: { type: 'score', kind: -1, need: 1, got: 0 },
    };
    const won = swapMatch3(nearWin, hint[0], hint[1])!;
    expect(won.state.won).toBe(true);
    const finalized = finalizeMatch3Win(won.state);
    expect(finalized.bonus).toBe(won.state.movesLeft * 180);
    expect(finalized.state.movesLeft).toBe(0);

    const lastMove: Match3State = {
      ...state,
      movesLeft: 1,
      target: { type: 'score', kind: -1, need: 999999, got: 0 },
    };
    const lost = swapMatch3(lastMove, hint[0], hint[1])!;
    expect(lost.state.over).toBe(true);
    expect(lost.state.won).toBe(false);
  });

  it('死局检测与洗牌后保解（多 seed 模拟整局）', () => {
    for (let seed = 1; seed <= 15; seed += 1) {
      let state = createMatch3Game(seed * 99991, 'medium');
      let guard = 0;
      while (!state.over && guard < 40) {
        guard += 1;
        const hint = findMatch3Hint(state.cells, state.size);
        expect(hint).not.toBeNull();
        const result = swapMatch3(state, hint![0], hint![1]);
        expect(result).not.toBeNull();
        state = result!.state;
        expect(findMatch3Groups(state.cells, state.size)).toHaveLength(0);
        if (!state.over) expect(findMatch3Hint(state.cells, state.size)).not.toBeNull();
      }
      expect(state.over).toBe(true);
    }
  });

  it('存档校验：合法通过，损坏/已结束/现成三连回退 null', () => {
    const state = createMatch3Game(2024, 'medium');
    expect(validateMatch3Progress({ state, resultEmitted: false })?.state.size).toBe(8);
    expect(validateMatch3Progress({ state: { ...state, over: true }, resultEmitted: false })).toBeNull();
    expect(validateMatch3Progress({ state: { ...state, cells: state.cells.slice(1) }, resultEmitted: false })).toBeNull();
    const tripled = {
      ...state,
      cells: state.cells.map((cell, index) => (index < 3 ? { ...cell, kind: 0, special: 'none' as const } : cell)),
    };
    expect(validateMatch3Progress({ state: tripled, resultEmitted: false })).toBeNull();
    expect(validateMatch3Progress(null)).toBeNull();
  });
  it('交换手感：成交门槛、吸附与下落时长按距离', () => {
    expect(match3DragCommits(10, 44, 0)).toBe(false);
    expect(match3DragCommits(15, 44, 0)).toBe(true);
    expect(match3DragCommits(6, 44, 0.4)).toBe(true);
    expect(match3SwapDuration(0)).toBe(110);
    expect(match3SwapDuration(1)).toBe(170);
    expect(match3SwapDuration(0.5)).toBe(140);
    expect(match3FallDuration(0)).toBe(0);
    expect(match3FallDuration(1)).toBe(235);
    expect(match3FallDuration(3)).toBe(345);
    expect(match3FallDuration(9)).toBe(420);
  });
  it('拖动丝滑：死区补偿首帧不跳、吸附时长按松手速度连续', () => {
    expect(match3DragVisualOffset(0)).toBe(0);
    expect(match3DragVisualOffset(4)).toBe(0);
    expect(match3DragVisualOffset(6)).toBeLessThanOrEqual(2);
    expect(match3DragVisualOffset(-6)).toBeGreaterThanOrEqual(-2);
    expect(match3DragVisualOffset(12)).toBe(8);
    expect(match3DragVisualOffset(44)).toBe(40);
    // 慢拖松手吸附不被吸走（长），快甩顺势滑入（短），上下限收住。
    expect(match3SnapDuration(30, 0.1)).toBe(120);
    expect(match3SnapDuration(45, 0.5)).toBe(90);
    expect(match3SnapDuration(10, 2)).toBe(90);
    expect(match3SnapBackDuration(0, 44)).toBe(120);
    expect(match3SnapBackDuration(44, 44)).toBe(160);
  });
  it('连锁节拍逐波加速，粒子预算分层且不超 64 节点', () => {
    expect(match3WaveMs(1)).toBe(520);
    expect(match3WaveMs(2)).toBe(460);
    expect(match3WaveMs(5)).toBe(400);
    expect(match3ClearMs(1)).toBe(220);
    expect(match3ClearMs(3)).toBe(180);
    expect(match3ParticleBudget(3, 1, false)).toEqual({ perCell: 4, rings: 0 });
    expect(match3ParticleBudget(4, 1, false).perCell).toBe(6);
    const big = match3ParticleBudget(20, 3, true);
    expect(big.perCell * 20 + big.rings).toBeLessThanOrEqual(64);
  });
  it('称赞分级：普通三消不喊，成就逐级放大', () => {
    const base = { combo: 1, clearedCount: 3, spawnedSpecial: null, triggeredCount: 0 } as const;
    expect(match3PraiseForWave(base, 0)).toBeNull();
    expect(match3PraiseForWave({ ...base, spawnedSpecial: 'row' }, 0)?.level).toBe(1);
    expect(match3PraiseForWave({ ...base, spawnedSpecial: 'bomb' }, 0)?.level).toBe(1);
    expect(match3PraiseForWave({ ...base, spawnedSpecial: 'rainbow' }, 0)?.level).toBe(2);
    expect(match3PraiseForWave({ ...base, combo: 2 }, 0)?.level).toBe(2);
    expect(match3PraiseForWave({ ...base, triggeredCount: 1 }, 0)?.level).toBe(2);
    expect(match3PraiseForWave({ ...base, clearedCount: 8 }, 0)?.level).toBe(2);
    expect(match3PraiseForWave({ ...base, combo: 3 }, 0)?.level).toBe(3);
    expect(match3PraiseForWave({ ...base, clearedCount: 10 }, 0)?.level).toBe(3);
    expect(match3PraiseForWave({ ...base, combo: 4 }, 0)?.level).toBe(4);
    expect(match3PraiseForWave({ ...base, combo: 9 }, 0)?.level).toBe(4);
    expect(match3PraiseForWave({ ...base, triggeredCount: 2 }, 0)?.level).toBe(4);
    // 高成就覆盖低成就，不降级。
    expect(match3PraiseForWave({ combo: 3, clearedCount: 3, spawnedSpecial: 'row', triggeredCount: 0 }, 0)?.level).toBe(3);
  });
  it('称赞台词轮换、时长与冷却防刷屏', () => {
    const wave = { combo: 2, clearedCount: 3, spawnedSpecial: null, triggeredCount: 0 } as const;
    const first = match3PraiseForWave(wave, 0)!;
    const second = match3PraiseForWave(wave, 1)!;
    expect(MATCH3_PRAISE_LINES[2]).toContain(first.text);
    expect(second.text).not.toBe(first.text);
    for (const lines of Object.values(MATCH3_PRAISE_LINES)) {
      for (const line of lines) expect((line.match(/！/g) ?? []).length).toBeLessThanOrEqual(1);
    }
    expect(match3PraiseDurationMs(2)).toBe(900);
    expect(match3PraiseDurationMs(3)).toBe(1100);
    expect(match3PraiseDurationMs(4)).toBe(1300);
    // 中称赞 1.2s 内同级不重复、升级放行；大/顶格不受冷却限制。
    expect(match3PraiseCooldownOk(1000, 2, 2, 1800)).toBe(false);
    expect(match3PraiseCooldownOk(1000, 2, 2, 2200)).toBe(true);
    expect(match3PraiseCooldownOk(1000, 2, 3, 1100)).toBe(true);
    expect(match3PraiseCooldownOk(1000, 4, 4, 1100)).toBe(true);
    expect(match3PraiseCooldownOk(0, 0, 2, 100)).toBe(true);
  });
  it('结算星级按剩余步数分档，未达标 0 星温和', () => {
    // 简单 26 步：剩 10+ 三星、剩 5–9 两星、剩 0–4 一星保底。
    expect(match3SettlementStars(true, 19, 26)).toBe(3);
    expect(match3SettlementStars(true, 10, 26)).toBe(3);
    expect(match3SettlementStars(true, 9, 26)).toBe(2);
    expect(match3SettlementStars(true, 5, 26)).toBe(2);
    expect(match3SettlementStars(true, 4, 26)).toBe(1);
    expect(match3SettlementStars(true, 0, 26)).toBe(1);
    expect(match3SettlementStars(false, 12, 26)).toBe(0);
    expect(match3SettlementStars(true, 3, 0)).toBe(1);
    for (const line of Object.values(MATCH3_SETTLEMENT_LINES)) {
      expect((line.match(/！/g) ?? []).length).toBeLessThanOrEqual(1);
    }
  });
});
