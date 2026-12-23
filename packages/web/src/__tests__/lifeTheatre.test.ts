import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CHINESE_SCENES } from '@/core/life/chineseScenes';
import { ENGLISH_SCENES } from '@/core/life/englishScenes';
import { LIFE_TASKS } from '@/core/life/lifeTasks';
import { BIOLOGY_SCENES, CHEMISTRY_SCENES, GEOGRAPHY_SCENES } from '@/core/life/scienceScenes';
import { HISTORY_SCENES } from '@/core/life/historyScenes';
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
    expect(CHINESE_SCENES).toHaveLength(14);
    const byBand = (b: string) => CHINESE_SCENES.filter((s) => s.band === b).length;
    expect([byBand('low'), byBand('mid'), byBand('high'), byBand('junior')]).toEqual([3, 5, 4, 2]);
    for (const scene of CHINESE_SCENES) {
      expect(validateScene(scene), scene.id).toEqual([]);
      const rounds = scene.nodes.filter((n) => n.choices);
      expect(rounds.length).toBeGreaterThanOrEqual(2);
      for (const node of rounds) {
        expect(node.choices?.map((c) => c.tier).sort()).toEqual(['best', 'ok', 'retry']);
      }
    }
  });

  it('对话英语 10 情景合法且带中文对照；任务卡三科各 6', () => {
    expect(ENGLISH_SCENES).toHaveLength(10);
    for (const scene of ENGLISH_SCENES) {
      expect(validateScene(scene), scene.id).toEqual([]);
      expect(scene.nodes.filter((n) => n.choices).every((n) => n.alt)).toBe(true);
    }
    for (const code of ['chinese', 'math', 'biology']) {
      expect(LIFE_TASKS.filter((t) => t.subject === code)).toHaveLength(6);
    }
    expect(LIFE_TASKS.some((t) => t.family)).toBe(true);
  });

  it('科学观察三科各6、历史穿越6且分支双结局', () => {
    for (const list of [CHEMISTRY_SCENES, BIOLOGY_SCENES, GEOGRAPHY_SCENES, HISTORY_SCENES]) {
      expect(list).toHaveLength(6);
      for (const scene of list) expect(validateScene(scene), scene.id).toEqual([]);
    }
    for (const scene of HISTORY_SCENES) {
      expect(scene.nodes.filter((n) => n.ending)).toHaveLength(2);
    }
    const branching = CHINESE_SCENES.filter((s) => s.nodes.filter((n) => n.ending).length === 2);
    expect(branching).toHaveLength(2);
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
