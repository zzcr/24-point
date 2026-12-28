/**
 * 小游戏 ↔ 场景 ↔ 学科对齐表：游戏不再是孤立皮肤，
 * 而是发生在学科场景里的一场挑战，结算后可回对应学科继续学。
 */
import type { ArcadeGameId } from '@/core/games/types';
import type { SceneId } from './sceneCatalog';

export interface GameSceneDef {
  sceneId: SceneId;
  /** 结算推荐回流的学科代码。 */
  subjectCode: string;
  subjectName: string;
  /** 场景里的任务说法。 */
  mission: string;
}

export const GAME_SCENES: Record<ArcadeGameId, GameSceneDef> = {
  match3: { sceneId: 'chemistry-lab', subjectCode: 'chemistry', subjectName: '化学', mission: '在实验室里连出反应链' },
  watersort: { sceneId: 'chemistry-lab', subjectCode: 'chemistry', subjectName: '化学', mission: '把试剂分装回各自的瓶子' },
  triple: { sceneId: 'geography-mountains', subjectCode: 'geography', subjectName: '地理', mission: '在山川探险里集齐三件宝物' },
  rainbow: { sceneId: 'cosmos', subjectCode: 'geography', subjectName: '地理', mission: '在太空里接通彩虹航线' },
  falling: { sceneId: 'math-orbit', subjectCode: 'math', subjectName: '数学', mission: '在星轨上接住落下的星块' },
  '2048': { sceneId: 'math-orbit', subjectCode: 'math', subjectName: '数学', mission: '在星轨站合并数字能量' },
  sudoku: { sceneId: 'math-orbit', subjectCode: 'math', subjectName: '数学', mission: '在星轨站排好数字阵列' },
  slide: { sceneId: 'math-orbit', subjectCode: 'math', subjectName: '数学', mission: '把星轨上的数字滑回顺序' },
  block: { sceneId: 'math-orbit', subjectCode: 'math', subjectName: '数学', mission: '在星轨站拼好空间方块' },
  klotski: { sceneId: 'history-gate', subjectCode: 'history', subjectName: '历史', mission: '在城楼下护送队伍出城' },
  memory: { sceneId: 'biology-forest', subjectCode: 'biology', subjectName: '生物', mission: '在森林里记住动物朋友的位置' },
  nonogram: { sceneId: 'chinese-study', subjectCode: 'chinese', subjectName: '语文', mission: '在书房里点亮一幅字画' },
};

export function gameSceneOf(gameId: string): GameSceneDef {
  return GAME_SCENES[gameId as ArcadeGameId] ?? GAME_SCENES.match3;
}
