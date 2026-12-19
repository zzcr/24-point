import { describe, expect, it } from 'vitest';
import {
  BLOCK_SHAPES,
  canPlaceBlock,
  createBlockGame,
  getBlockShape,
  getBlockSize,
  hasBlockPlacement,
  isBlockOver,
  placeBlock,
  type BlockState,
} from '@/core/games/block';
import { validateBlockProgress } from '@/core/games/arcadeProgress';

function stateWith(overrides: Partial<BlockState> = {}): BlockState {
  const base = createBlockGame(42, 'easy');
  return { ...base, ...overrides };
}

describe('星芽方块引擎', () => {
  it('难度决定棋盘尺寸，开局待放区 3 块且至少一块可放', () => {
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      const state = createBlockGame(7, difficulty);
      expect(state.size).toBe(getBlockSize(difficulty));
      expect(state.board).toHaveLength(state.size * state.size);
      expect(state.tray.filter(Boolean)).toHaveLength(3);
      expect(state.over).toBe(false);
    }
  });

  it('友好发块：批量随机局进行中待放区总有一块可放（除非已满局）', () => {
    for (let seed = 1; seed <= 300; seed += 1) {
      let state = createBlockGame(seed, seed % 3 === 0 ? 'hard' : seed % 2 === 0 ? 'medium' : 'easy');
      for (let step = 0; step < 60 && !state.over; step += 1) {
        // 贪心找第一个可放位置放下，模拟真实对局推进。
        let placed = false;
        for (let trayIndex = 0; trayIndex < 3 && !placed; trayIndex += 1) {
          const piece = state.tray[trayIndex];
          if (!piece) continue;
          const shapeDef = getBlockShape(piece.shapeId)!;
          for (let row = 0; row < state.size && !placed; row += 1) {
            for (let col = 0; col < state.size && !placed; col += 1) {
              if (canPlaceBlock(state.board, state.size, shapeDef, row, col)) {
                const result = placeBlock(state, trayIndex, row, col);
                expect(result).not.toBeNull();
                state = result!.state;
                placed = true;
              }
            }
          }
        }
        expect(placed).toBe(true);
        if (!state.over) {
          const anyPlaceable = state.tray.some((piece) => {
            if (!piece) return false;
            const shapeDef = getBlockShape(piece.shapeId);
            return shapeDef ? hasBlockPlacement(state.board, state.size, shapeDef) : false;
          });
          expect(anyPlaceable).toBe(true);
        }
      }
    }
  });

  it('满行消除计分：放置格 1 分、消除格 2 分', () => {
    const board = new Array<number>(36).fill(0);
    // 第一行只差最后一格。
    for (let col = 0; col < 5; col += 1) board[col] = 1;
    const state = stateWith({
      board,
      tray: [{ shapeId: 'single', color: 2 }, null, null],
      score: 0,
      moves: 0,
    });
    const result = placeBlock(state, 0, 0, 5);
    expect(result).not.toBeNull();
    expect(result!.clearedRows).toEqual([0]);
    expect(result!.gained).toBe(1 + 6 * 2);
    expect(result!.state.board.slice(0, 6).every((cell) => cell === 0)).toBe(true);
    expect(result!.state.streak).toBe(1);
    // 三块放完自动发新三块。
    expect(result!.state.tray.filter(Boolean)).toHaveLength(3);
  });

  it('行列同消有多条奖励，连消有 streak 奖励', () => {
    const board = new Array<number>(36).fill(0);
    for (let col = 0; col < 5; col += 1) board[col] = 1;
    for (let row = 1; row < 6; row += 1) board[row * 6 + 5] = 1;
    const state = stateWith({
      board,
      tray: [{ shapeId: 'single', color: 3 }, { shapeId: 'single', color: 3 }, null],
      streak: 1,
    });
    const result = placeBlock(state, 0, 0, 5);
    expect(result).not.toBeNull();
    expect(result!.clearedRows).toEqual([0]);
    expect(result!.clearedCols).toEqual([5]);
    // 1 放置 + 11 消除格×2 + 多一条 10 + 连消 (2-1)×5
    expect(result!.gained).toBe(1 + 22 + 10 + 5);
    expect(result!.state.streak).toBe(2);
  });

  it('放不下返回 null 且不改状态；三块都放不下判定满局', () => {
    const board = new Array<number>(36).fill(1);
    board[0] = 0;
    const state = stateWith({
      board,
      tray: [
        { shapeId: 'square2', color: 1 },
        { shapeId: 'line3-h', color: 1 },
        { shapeId: 'domino-v', color: 1 },
      ],
    });
    expect(isBlockOver(state)).toBe(true);
    expect(placeBlock({ ...state, over: true }, 0, 0, 0)).toBeNull();

    const open = stateWith({ tray: [{ shapeId: 'square2', color: 1 }, null, null] });
    open.board[0] = 1;
    expect(placeBlock(open, 0, 0, 0)).toBeNull();
    expect(placeBlock(open, 0, 5, 5)).toBeNull();
  });

  it('形状目录 id 唯一且格子归一化', () => {
    const ids = BLOCK_SHAPES.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const item of BLOCK_SHAPES) {
      expect(Math.min(...item.cells.map(([row]) => row))).toBe(0);
      expect(Math.min(...item.cells.map(([, col]) => col))).toBe(0);
    }
  });
});

describe('星芽方块存档校验', () => {
  it('合法存档可恢复，满局/损坏存档被拒绝', () => {
    const state = createBlockGame(99, 'medium');
    const placed = placeBlock(state, 0, 0, 0) ?? placeBlock(state, 1, 0, 0);
    expect(placed).not.toBeNull();
    const progress = { state: placed!.state, history: [state], resultEmitted: false };
    expect(validateBlockProgress(progress)).not.toBeNull();

    expect(validateBlockProgress({ junk: true })).toBeNull();
    expect(validateBlockProgress({ ...progress, state: { ...placed!.state, board: [1, 2] } })).toBeNull();
    expect(
      validateBlockProgress({
        ...progress,
        state: { ...placed!.state, tray: [{ shapeId: 'nope', color: 1 }, null, null] },
      }),
    ).toBeNull();
    // 满局状态不恢复（结算清槽兜底）。
    const fullBoard = new Array<number>(36).fill(1);
    fullBoard[0] = 0;
    const overState = stateWith({
      board: fullBoard,
      tray: [{ shapeId: 'square2', color: 1 }, null, null],
      over: true,
    });
    expect(validateBlockProgress({ state: overState, history: [], resultEmitted: true })).toBeNull();
  });
});
