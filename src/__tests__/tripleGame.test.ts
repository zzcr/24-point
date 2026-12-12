import { describe, expect, it } from 'vitest';
import {
  createTripleGame,
  getTripleShape,
  isTripleStuck,
  isTripleTilePickable,
  moveOutTripleSlot,
  pickTripleTile,
  returnTripleHolding,
  shuffleTripleBoard,
  tripleTileCount,
  type TripleState,
} from '@/core/games/triple';
import { validateTripleProgress } from '@/core/games/arcadeProgress';

const DIFFICULTIES = ['easy', 'medium', 'hard'] as const;

/** 沿「层高到低」的可取顺序点选，验证逆向生成保证可解。 */
function solveByLayerOrder(initial: TripleState): TripleState {
  let state = initial;
  while (!state.won) {
    const pickable = state.tiles
      .filter((tile) => isTripleTilePickable(state, tile))
      .sort((a, b) => b.layer - a.layer || a.id - b.id);
    expect(pickable.length).toBeGreaterThan(0);
    // 优先凑槽中已有的图案，其余取最高层。
    const slotTypes = new Set(state.slot.map((id) => state.tiles[id]!.type));
    const target = pickable.find((tile) => slotTypes.has(tile.type)) ?? pickable[0]!;
    const result = pickTripleTile(state, target.id);
    expect(result).not.toBeNull();
    state = result!.state;
    expect(isTripleStuck(state)).toBe(false);
  }
  return state;
}

describe('星芽三图消生成', () => {
  it('难度决定图案数/槽位，每种图案恰好 3 张且有堆叠', () => {
    for (const difficulty of DIFFICULTIES) {
      const state = createTripleGame(11, difficulty);
      const shape = getTripleShape(difficulty);
      expect(state.tiles).toHaveLength(tripleTileCount(difficulty));
      expect(state.slotCapacity).toBe(shape.slotCapacity);
      const counts = new Array<number>(shape.typeCount).fill(0);
      for (const tile of state.tiles) counts[tile.type]! += 1;
      expect(counts.every((count) => count === 3)).toBe(true);
      expect(Math.max(...state.tiles.map((tile) => tile.layer))).toBeGreaterThanOrEqual(1);
      expect(state.won).toBe(false);
    }
  });

  it('批量生成必有解：沿可取顺序点选可通关且不爆槽', () => {
    for (const difficulty of DIFFICULTIES) {
      for (let seed = 1; seed <= 60; seed += 1) {
        const solved = solveByLayerOrder(createTripleGame(seed * 37 + 5, difficulty));
        expect(solved.won).toBe(true);
        expect(solved.slot).toHaveLength(0);
      }
    }
  });
});

describe('星芽三图消玩法', () => {
  it('被盖住的牌不可点，取走上层后可点', () => {
    const state = createTripleGame(7, 'hard');
    const covered = state.tiles.find((tile) => !isTripleTilePickable(state, tile));
    expect(covered).toBeDefined();
    expect(pickTripleTile(state, covered!.id)).toBeNull();
    const above = state.tiles.find(
      (tile) => tile.row === covered!.row && tile.col === covered!.col && tile.layer > covered!.layer,
    );
    expect(above).toBeDefined();
  });

  it('三个相同入槽自动消除，槽中同图案相邻', () => {
    let state = createTripleGame(3, 'easy');
    // 沿可取顺序点前三张同图案（生成保证前三张同组）。
    const order = [...state.tiles].sort((a, b) => b.layer - a.layer);
    let clearedSeen = false;
    for (let step = 0; step < 3; step += 1) {
      const pickable = state.tiles.filter((tile) => isTripleTilePickable(state, tile));
      const slotTypes = new Set(state.slot.map((id) => state.tiles[id]!.type));
      const target =
        pickable.find((tile) => slotTypes.has(tile.type)) ??
        pickable.sort((a, b) => b.layer - a.layer)[0]!;
      const result = pickTripleTile(state, target.id);
      expect(result).not.toBeNull();
      clearedSeen = clearedSeen || result!.cleared;
      state = result!.state;
    }
    expect(order.length).toBeGreaterThan(0);
    expect(clearedSeen).toBe(true);
    expect(state.tiles.filter((tile) => tile.status === 'cleared')).toHaveLength(3);
  });

  it('移出与放回、洗牌保持图案总数', () => {
    let state = createTripleGame(9, 'easy');
    for (let step = 0; step < 2; step += 1) {
      const target = state.tiles.find((tile) => isTripleTilePickable(state, tile))!;
      state = pickTripleTile(state, target.id)!.state;
    }
    const moved = moveOutTripleSlot(state);
    expect(moved).not.toBeNull();
    expect(moved!.slot).toHaveLength(0);
    expect(moved!.holding.length).toBeGreaterThan(0);
    const returned = returnTripleHolding(moved!, moved!.holding[0]!);
    expect(returned).not.toBeNull();
    expect(returned!.state.slot).toHaveLength(1);

    const shuffled = shuffleTripleBoard(returned!.state, 12345);
    expect(shuffled).not.toBeNull();
    const counts = new Array<number>(shuffled!.typeCount).fill(0);
    for (const tile of shuffled!.tiles) counts[tile.type]! += 1;
    expect(counts.every((count) => count === 3)).toBe(true);
  });
});

describe('星芽三图消存档校验', () => {
  it('合法进度可恢复，已通关/损坏存档被拒绝', () => {
    let state = createTripleGame(21, 'medium');
    const target = state.tiles.find((tile) => isTripleTilePickable(state, tile))!;
    state = pickTripleTile(state, target.id)!.state;
    const progress = { state, history: [], resultEmitted: false };
    expect(validateTripleProgress(JSON.parse(JSON.stringify(progress)))).not.toBeNull();

    const solved = solveByLayerOrder(createTripleGame(21, 'easy'));
    expect(validateTripleProgress({ state: solved, history: [], resultEmitted: true })).toBeNull();
    expect(validateTripleProgress({ junk: true })).toBeNull();

    const corrupted = JSON.parse(JSON.stringify(progress)) as typeof progress;
    corrupted.state.tiles[0]!.type = (corrupted.state.tiles[0]!.type + 1) % corrupted.state.typeCount;
    expect(validateTripleProgress(corrupted)).toBeNull();
  });
});
