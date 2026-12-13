import { describe, expect, it } from 'vitest';
import { validateFallingProgress } from '@/core/games/arcadeProgress';
import {
  canPlaceFalling,
  createFallingGame,
  FALLING_COLS,
  FALLING_PIECE_TYPES,
  FALLING_ROWS,
  fallingGhostY,
  fallingIntervalMs,
  hardDropFalling,
  holdFalling,
  lockFalling,
  moveFalling,
  rotateFalling,
  type FallingState,
} from '@/core/games/falling';

function withBoard(state: FallingState, fill: (board: number[]) => void): FallingState {
  const board = [...state.board];
  fill(board);
  return { ...state, board };
}

describe('星块下落引擎', () => {
  it('7-bag：每 7 块齐 7 种，同块最大间隔不超过 12', () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      let state = createFallingGame(seed * 7919, 'medium');
      const dealt = [state.active.type];
      for (let i = 0; i < 69; i += 1) {
        state = lockFalling({ ...state, board: Array(FALLING_ROWS * FALLING_COLS).fill(0) }).state;
        dealt.push(state.active.type);
      }
      for (let start = 0; start + 7 <= dealt.length; start += 7) {
        expect(new Set(dealt.slice(start, start + 7)).size).toBe(7);
      }
      for (const type of FALLING_PIECE_TYPES) {
        const positions = dealt.flatMap((item, index) => (item === type ? [index] : []));
        for (let i = 1; i < positions.length; i += 1) {
          expect(positions[i]! - positions[i - 1]!).toBeLessThanOrEqual(13);
        }
      }
    }
  });

  it('旋转踢墙：贴左墙的 I 块竖直态可转回横向', () => {
    const base = createFallingGame(42, 'easy');
    const state: FallingState = {
      ...base,
      active: { type: 'I', x: -2, y: 5, rotation: 1 },
    };
    expect(canPlaceFalling(state.board, state.active)).toBe(true);
    const rotated = rotateFalling(state, 1);
    expect(rotated).not.toBeNull();
    expect(rotated!.active.rotation).toBe(2);
    expect(canPlaceFalling(rotated!.board, rotated!.active)).toBe(true);
  });

  it('旋转踢墙：贴地 T 块可旋转（地板踢）', () => {
    const base = createFallingGame(42, 'easy');
    const state: FallingState = {
      ...base,
      active: { type: 'T', x: 4, y: FALLING_ROWS - 2, rotation: 0 },
    };
    const rotated = rotateFalling(state, 1);
    expect(rotated).not.toBeNull();
    expect(canPlaceFalling(rotated!.board, rotated!.active)).toBe(true);
  });

  it('消行计分与 combo：单行 100，连消加成，断连清零', () => {
    const base = createFallingGame(7, 'easy');
    const almostFull = withBoard(
      { ...base, active: { type: 'I', x: 6, y: FALLING_ROWS - 2, rotation: 0 } },
      (board) => {
        for (let col = 0; col < 6; col += 1) board[(FALLING_ROWS - 1) * FALLING_COLS + col] = 1;
      },
    );
    const first = lockFalling(almostFull);
    expect(first.clearedRows).toEqual([FALLING_ROWS - 1]);
    expect(first.gained).toBe(100);
    expect(first.state.combo).toBe(0);
    expect(first.state.lines).toBe(1);

    const again = withBoard(
      { ...first.state, active: { type: 'I', x: 6, y: FALLING_ROWS - 2, rotation: 0 } },
      (board) => {
        for (let col = 0; col < 6; col += 1) board[(FALLING_ROWS - 1) * FALLING_COLS + col] = 1;
      },
    );
    const second = lockFalling(again);
    expect(second.gained).toBe(150);
    expect(second.state.combo).toBe(1);

    const noClear = lockFalling({ ...second.state, active: { type: 'O', x: 0, y: FALLING_ROWS - 2, rotation: 0 } });
    expect(noClear.state.combo).toBe(-1);
  });

  it('四连与 back-to-back：800 分，连续四连加成 50%', () => {
    const base = createFallingGame(9, 'hard');
    const setup = (state: FallingState): FallingState =>
      withBoard({ ...state, active: { type: 'I', x: 7, y: FALLING_ROWS - 4, rotation: 1 } }, (board) => {
        for (let row = FALLING_ROWS - 4; row < FALLING_ROWS; row += 1) {
          for (let col = 0; col < FALLING_COLS; col += 1) {
            if (col !== 9) board[row * FALLING_COLS + col] = 2;
          }
        }
      });
    const first = lockFalling(setup(base));
    expect(first.fourLine).toBe(true);
    expect(first.gained).toBe(800);
    expect(first.state.backToBack).toBe(true);
    const second = lockFalling(setup(first.state));
    expect(second.gained).toBe(1200 + 50);
  });

  it('hold：暂存交换且每块只能暂存一次', () => {
    const base = createFallingGame(11, 'easy');
    const held = holdFalling(base)!;
    expect(held.hold).toBe(base.active.type);
    expect(held.active.type).toBe(base.queue[0]);
    expect(holdFalling(held)).toBeNull();
    const locked = hardDropFalling(held).result.state;
    const swapped = holdFalling(locked)!;
    expect(swapped.active.type).toBe(base.active.type);
    expect(swapped.hold).toBe(locked.active.type);
  });

  it('hard drop 落到影子位置并按距离计分；堆顶出生被堵判结束', () => {
    const base = createFallingGame(13, 'medium');
    const ghostY = fallingGhostY(base);
    const { result, distance } = hardDropFalling(base);
    expect(distance).toBe(ghostY - base.active.y);
    expect(result.state.score).toBeGreaterThanOrEqual(distance * 2);
    expect(result.state.moves).toBe(1);

    const tall = withBoard(base, (board) => {
      for (let row = 2; row < FALLING_ROWS; row += 1) {
        for (let col = 2; col < FALLING_COLS; col += 1) board[row * FALLING_COLS + col] = 3;
      }
    });
    // T 块出生即触堆，整块锁在隐藏出生区内判结束。
    const over = lockFalling({ ...tall, active: { type: 'T', x: 3, y: 0, rotation: 0 } });
    expect(over.state.over).toBe(true);
  });

  it('难度速度曲线：起始与下限符合方案', () => {
    expect(fallingIntervalMs('easy', 1)).toBe(1000);
    expect(fallingIntervalMs('medium', 1)).toBe(700);
    expect(fallingIntervalMs('hard', 1)).toBe(450);
    expect(fallingIntervalMs('easy', 99)).toBe(350);
    expect(fallingIntervalMs('hard', 99)).toBe(120);
  });

  it('存档校验：合法通过，损坏/已结束/重叠回退 null', () => {
    const state = createFallingGame(17, 'easy');
    expect(validateFallingProgress({ state, resultEmitted: false })?.state.score).toBe(0);
    expect(validateFallingProgress({ state: { ...state, over: true }, resultEmitted: false })).toBeNull();
    expect(validateFallingProgress({ state: { ...state, board: [1, 2] }, resultEmitted: false })).toBeNull();
    expect(validateFallingProgress({ state: { ...state, level: 5 }, resultEmitted: false })).toBeNull();
    const overlapped = withBoard(state, (board) => {
      board.fill(1);
    });
    expect(validateFallingProgress({ state: overlapped, resultEmitted: false })).toBeNull();
    expect(validateFallingProgress(null)).toBeNull();
  });

  it('多 seed 模拟自动落块不崩、分数单调', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      let state = createFallingGame(seed * 104729, 'medium');
      let lastScore = 0;
      for (let step = 0; step < 120 && !state.over; step += 1) {
        const shift = (step % 5) - 2;
        for (let i = 0; i < Math.abs(shift); i += 1) {
          state = moveFalling(state, shift > 0 ? 1 : -1, 0) ?? state;
        }
        if (step % 3 === 0) state = rotateFalling(state, 1) ?? state;
        state = hardDropFalling(state).result.state;
        expect(state.score).toBeGreaterThanOrEqual(lastScore);
        lastScore = state.score;
      }
      expect(state.moves).toBeGreaterThan(0);
    }
  });
});
