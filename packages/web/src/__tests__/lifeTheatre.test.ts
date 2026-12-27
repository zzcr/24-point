import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CHINESE_SCENES } from '@/core/life/chineseScenes';
import { ENGLISH_SCENES } from '@/core/life/englishScenes';
import { LIFE_TASKS } from '@/core/life/lifeTasks';
import { BIOLOGY_SCENES, CHEMISTRY_SCENES, GEOGRAPHY_SCENES } from '@/core/life/scienceScenes';
import { HISTORY_SCENES } from '@/core/life/historyScenes';
import { CHRISTMAS_FESTIVAL, NEWYEAR_FESTIVAL, isFestivalActive, LIFE_THEATRE_KEY, loadLifeState, saveLifeState, sortByFestival, validateScene } from '@/core/life/lifeTheatre';

describe('life theatre', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
  });

  it('生活语文情景学段分层且对话图合法（含圣诞节日情景）', () => {
    expect(CHINESE_SCENES).toHaveLength(16);
    const byBand = (b: string) => CHINESE_SCENES.filter((s) => s.band === b).length;
    expect([byBand('low'), byBand('mid'), byBand('high'), byBand('junior')]).toEqual([5, 5, 4, 2]);
    for (const scene of CHINESE_SCENES) {
      expect(validateScene(scene), scene.id).toEqual([]);
      const rounds = scene.nodes.filter((n) => n.choices);
      expect(rounds.length).toBeGreaterThanOrEqual(2);
      for (const node of rounds) {
        expect(node.choices?.map((c) => c.tier).sort()).toEqual(['best', 'ok', 'retry']);
      }
    }
  });

  it('对话英语情景合法且带中文对照（含圣诞）；任务卡含圣诞亲子卡', () => {
    expect(ENGLISH_SCENES).toHaveLength(12);
    for (const scene of ENGLISH_SCENES) {
      expect(validateScene(scene), scene.id).toEqual([]);
      expect(scene.nodes.filter((n) => n.choices).every((n) => n.alt)).toBe(true);
    }
    expect(LIFE_TASKS.filter((t) => t.subject === 'chinese')).toHaveLength(8);
    for (const code of ['math', 'biology']) {
      expect(LIFE_TASKS.filter((t) => t.subject === code)).toHaveLength(6);
    }
    const christmasTask = LIFE_TASKS.find((t) => t.id === 'task-cn-christmas-star');
    expect(christmasTask?.family).toBe(true);
    expect(christmasTask?.festival?.label).toBe('圣诞');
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

  it('圣诞情景轮次与节日置顶/节后沉底', () => {
    const cn = CHINESE_SCENES.find((s) => s.id === 'cn-christmas-star');
    const en = ENGLISH_SCENES.find((s) => s.id === 'en-merry-christmas');
    expect(cn?.nodes.filter((n) => n.choices)).toHaveLength(4);
    expect(en?.nodes.filter((n) => n.choices)).toHaveLength(2);
    expect(isFestivalActive(CHRISTMAS_FESTIVAL, new Date(2026, 11, 25))).toBe(true);
    expect(isFestivalActive(CHRISTMAS_FESTIVAL, new Date(2026, 11, 27))).toBe(false);
    const items = [{ id: 'a' }, { id: 'xmas', festival: CHRISTMAS_FESTIVAL }, { id: 'b' }];
    expect(sortByFestival(items, new Date(2026, 11, 25)).map((i) => i.id)).toEqual(['xmas', 'a', 'b']);
    expect(sortByFestival(items, new Date(2026, 11, 27)).map((i) => i.id)).toEqual(['a', 'b', 'xmas']);
  });

  it('元旦情景轮次与跨年窗口置顶/窗口外沉底', () => {
    const cn = CHINESE_SCENES.find((s) => s.id === 'cn-newyear-first-page');
    const en = ENGLISH_SCENES.find((s) => s.id === 'en-happy-new-year');
    const task = LIFE_TASKS.find((t) => t.id === 'task-cn-newyear-letter');
    expect(cn?.nodes.filter((n) => n.choices)).toHaveLength(4);
    expect(en?.nodes.filter((n) => n.choices)).toHaveLength(2);
    expect(task?.family).toBe(true);
    expect(task?.festival?.label).toBe('元旦');
    expect(isFestivalActive(NEWYEAR_FESTIVAL, new Date(2026, 11, 30))).toBe(true);
    expect(isFestivalActive(NEWYEAR_FESTIVAL, new Date(2027, 0, 1))).toBe(true);
    expect(isFestivalActive(NEWYEAR_FESTIVAL, new Date(2027, 0, 2))).toBe(true);
    expect(isFestivalActive(NEWYEAR_FESTIVAL, new Date(2027, 0, 3))).toBe(false);
    expect(isFestivalActive(NEWYEAR_FESTIVAL, new Date(2026, 11, 29))).toBe(false);
    const items = [{ id: 'a' }, { id: 'ny', festival: NEWYEAR_FESTIVAL }, { id: 'b' }];
    expect(sortByFestival(items, new Date(2027, 0, 1)).map((i) => i.id)).toEqual(['ny', 'a', 'b']);
    expect(sortByFestival(items, new Date(2027, 0, 3)).map((i) => i.id)).toEqual(['a', 'b', 'ny']);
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
