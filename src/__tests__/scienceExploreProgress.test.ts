import { describe, expect, it } from 'vitest';
import {
  createDefaultExploreState,
  EXPLORE_TARGETS,
  GUIDED_ROUTES,
  loadExploreState,
  markExplored,
  markGuideSeen,
  normalizeExploreState,
  pickRandomTarget,
  saveExploreState,
  SCIENCE_EXPLORE_KEY,
  setRouteProgress,
  type ExploreStorage,
} from '@/core/science/exploreProgress';
import { CHINA_CITIES } from '@/data/science/cities';
import { WORLD_EXTREMES } from '@/data/world/extremes';
import { SOLAR_BODIES } from '@/data/cosmos/solarBodies';

function fakeStorage(): ExploreStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

describe('science explore progress', () => {
  it('routes have 4-6 stations whose targets exist in the atlas', () => {
    for (const module of ['earth', 'world', 'cosmos'] as const) {
      const route = GUIDED_ROUTES[module];
      expect(route.stations.length).toBeGreaterThanOrEqual(4);
      expect(route.stations.length).toBeLessThanOrEqual(6);
      const ids = new Set(EXPLORE_TARGETS[module].map((t) => t.id));
      for (const s of route.stations) expect(ids.has(s.targetId)).toBe(true);
    }
  });

  it('atlas target ids match the module data files', () => {
    expect(EXPLORE_TARGETS.earth.map((t) => t.id)).toEqual(CHINA_CITIES.map((c) => c.id));
    expect(EXPLORE_TARGETS.world.map((t) => t.id)).toEqual(WORLD_EXTREMES.map((w) => w.id));
    expect(EXPLORE_TARGETS.cosmos.map((t) => t.id)).toEqual(SOLAR_BODIES.map((b) => b.id));
  });

  it('markExplored lights once and ignores unknown ids', () => {
    let state = createDefaultExploreState();
    state = markExplored(state, 'cosmos', 'mars');
    state = markExplored(state, 'cosmos', 'mars');
    state = markExplored(state, 'cosmos', 'pluto-nope');
    expect(state.explored.cosmos).toEqual(['mars']);
  });

  it('route progress clamps and persists through save/load', () => {
    const storage = fakeStorage();
    let state = createDefaultExploreState();
    state = setRouteProgress(state, 'world', 99, true);
    expect(state.routeIndex.world).toBe(GUIDED_ROUTES.world.stations.length - 1);
    state = markGuideSeen(state, 'world');
    saveExploreState(state, storage);
    expect(storage.data.has(SCIENCE_EXPLORE_KEY)).toBe(true);
    const loaded = loadExploreState(storage);
    expect(loaded.routeDone.world).toBe(true);
    expect(loaded.guideSeen.world).toBe(true);
    expect(loaded.explored.world).toContain('everest');
  });

  it('normalize drops corrupt data and unknown ids, keeps defaults', () => {
    expect(normalizeExploreState('garbage').explored.world).toEqual(['everest']);
    const state = normalizeExploreState({
      explored: { cosmos: ['mars', 'nope', 42, 'mars'] },
      routeIndex: { cosmos: -3 },
      guideSeen: { earth: 'yes' },
    });
    expect(state.explored.cosmos).toEqual(['mars']);
    expect(state.routeIndex.cosmos).toBe(0);
    expect(state.guideSeen.earth).toBe(false);
  });

  it('dice prefers unexplored targets', () => {
    let state = createDefaultExploreState();
    for (const t of EXPLORE_TARGETS.earth.slice(0, -1)) {
      state = markExplored(state, 'earth', t.id);
    }
    const last = EXPLORE_TARGETS.earth[EXPLORE_TARGETS.earth.length - 1]!;
    for (const rng of [0, 0.5, 0.999]) {
      expect(pickRandomTarget(state, 'earth', () => rng).id).toBe(last.id);
    }
    // 全部点亮后仍能随机重访。
    state = markExplored(state, 'earth', last.id);
    expect(EXPLORE_TARGETS.earth.some((t) => t.id === pickRandomTarget(state, 'earth', () => 0).id)).toBe(true);
  });

  it('corrupt storage falls back to defaults without throwing', () => {
    const storage = fakeStorage();
    storage.setItem(SCIENCE_EXPLORE_KEY, '{broken json');
    expect(loadExploreState(storage)).toEqual(createDefaultExploreState());
  });
});
