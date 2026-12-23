import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CHINESE_SCENES } from '@/core/life/chineseScenes';
import { LIFE_THEATRE_KEY, loadLifeState, saveLifeState, validateScene } from '@/core/life/lifeTheatre';

describe('life theatre', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
  });

  it('生活语文 12 情景学段分层且对话图合法', () => {
    expect(CHINESE_SCENES).toHaveLength(12);
    const byBand = (b: string) => CHINESE_SCENES.filter((s) => s.band === b).length;
    expect([byBand('low'), byBand('mid'), byBand('high'), byBand('junior')]).toEqual([3, 4, 3, 2]);
    for (const scene of CHINESE_SCENES) {
      expect(validateScene(scene), scene.id).toEqual([]);
      const rounds = scene.nodes.filter((n) => n.choices);
      expect(rounds.length).toBeGreaterThanOrEqual(3);
      for (const node of rounds) {
        expect(node.choices?.map((c) => c.tier).sort()).toEqual(['best', 'ok', 'retry']);
      }
    }
  });

  it('进度存储 normalize：损坏数据静默降级', () => {
    localStorage.setItem(LIFE_THEATRE_KEY, '{broken');
    expect(loadLifeState()).toEqual({ completed: [], session: null, tasksDone: [] });
    saveLifeState({
      completed: ['cn-greet', 'cn-greet'],
      session: { sceneId: 'cn-note', nodeId: 'n1', transcript: [{ who: 'me', speaker: '我', text: '好' }], tried: [] },
      tasksDone: [],
    });
    const loaded = loadLifeState();
    expect(loaded.completed).toEqual(['cn-greet']);
    expect(loaded.session?.nodeId).toBe('n1');
  });
});
