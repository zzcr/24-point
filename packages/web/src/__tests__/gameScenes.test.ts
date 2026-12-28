import { describe, expect, it } from 'vitest';
import { ARCADE_GAME_IDS } from '@/core/games/types';
import { GAME_SCENES, gameSceneOf } from '@/core/scene/gameScenes';
import { SCENE_CATALOG } from '@/core/scene/sceneCatalog';

describe('game scenes alignment', () => {
  it('12 款游戏全部对齐场景与学科', () => {
    for (const id of ARCADE_GAME_IDS) {
      const def = GAME_SCENES[id];
      expect(def, id).toBeDefined();
      expect(SCENE_CATALOG[def.sceneId]).toBeDefined();
      expect(def.subjectCode.length).toBeGreaterThan(0);
      expect(def.mission.length).toBeGreaterThan(0);
    }
  });
  it('代表游戏进对应场景', () => {
    expect(gameSceneOf('match3').sceneId).toBe('chemistry-lab');
    expect(gameSceneOf('triple').sceneId).toBe('geography-mountains');
    expect(gameSceneOf('rainbow').sceneId).toBe('cosmos');
    expect(gameSceneOf('falling').sceneId).toBe('math-orbit');
  });
});
