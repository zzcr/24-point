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
  stampToday,
  localDateKey,
  evaluateBadges,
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

  it('daily stamp: same day once, next day again, no streak reset', () => {
    const day1 = new Date(2026, 11, 12, 23, 59);
    const day2 = new Date(2026, 11, 13, 0, 1);
    expect(localDateKey(day1)).toBe('2026-12-12');
    let state = createDefaultExploreState();
    const first = stampToday(state, day1);
    expect(first.stamped).toBe(true);
    state = first.state;
    const again = stampToday(state, day1);
    expect(again.stamped).toBe(false);
    expect(again.state.stamps).toEqual(['2026-12-12']);
    const next = stampToday(state, day2);
    expect(next.stamped).toBe(true);
    expect(next.state.stamps).toEqual(['2026-12-12', '2026-12-13']);
  });

  it('badges unlock by exploration, route and stamps', () => {
    let state = createDefaultExploreState();
    expect(evaluateBadges(state)).toContain('first-light'); // 世界默认已探索珠峰
    for (const id of ['shenzhen', 'beijing', 'shanghai', 'harbin']) {
      state = markExplored(state, 'earth', id);
    }
    expect(state.badges).toContain('seasons-observer');
    state = setRouteProgress(state, 'earth', 5, true);
    expect(state.badges).toContain('route-finisher');
    for (const d of [new Date(2026, 11, 10), new Date(2026, 11, 11), new Date(2026, 11, 12)]) {
      state = stampToday(state, d).state;
    }
    expect(state.badges).toContain('stamp-collector');
    // 旧存档无 stamps/badges 字段 normalize 补默认不崩。
    const legacy = normalizeExploreState({ explored: { earth: ['sanya'] } });
    expect(legacy.stamps).toEqual([]);
    expect(legacy.badges).toEqual([]);
  });

  it('corrupt storage falls back to defaults without throwing', () => {
    const storage = fakeStorage();
    storage.setItem(SCIENCE_EXPLORE_KEY, '{broken json');
    expect(loadExploreState(storage)).toEqual(createDefaultExploreState());
  });
});
