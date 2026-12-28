import { describe, expect, it } from 'vitest';
import { SCENE_CATALOG, sceneForSubject } from '@/core/scene/sceneCatalog';
import { createDefaultSettings, normalizeUserSettings } from '@/core/game/defaults';

describe('scene catalog', () => {
  it('七学科各有专属场景，未知学科回退广场', () => {
    expect(sceneForSubject('chemistry').id).toBe('chemistry-lab');
    expect(sceneForSubject('chinese').id).toBe('chinese-study');
    expect(sceneForSubject('math').id).toBe('math-orbit');
    expect(sceneForSubject('geography').id).toBe('geography-mountains');
    expect(sceneForSubject('history').id).toBe('history-gate');
    expect(sceneForSubject('biology').id).toBe('biology-forest');
    expect(sceneForSubject('english').id).toBe('english-town');
    expect(sceneForSubject('unknown').id).toBe('arcade-plaza');
  });

  it('每个场景有任务条与三个可点道具，台词非空', () => {
    for (const scene of Object.values(SCENE_CATALOG)) {
      expect(scene.name.length).toBeGreaterThan(0);
      expect(scene.task.length).toBeGreaterThan(0);
      expect(scene.props).toHaveLength(3);
      for (const prop of scene.props) {
        expect(prop.label.length).toBeGreaterThan(0);
        expect(prop.reaction.length).toBeGreaterThan(0);
      }
    }
  });

  it('星芽陪伴默认开，老存档缺失归一化为开，显式关闭保留', () => {
    expect(createDefaultSettings().sceneCompanionEnabled).toBe(true);
    expect(normalizeUserSettings({}).sceneCompanionEnabled).toBe(true);
    expect(normalizeUserSettings({ sceneCompanionEnabled: false }).sceneCompanionEnabled).toBe(false);
  });
});
