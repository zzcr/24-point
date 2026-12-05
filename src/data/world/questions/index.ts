import type { WorldQuestion } from '../quizTiers';
import { WORLD_MASTER_QUESTIONS } from './master';
import { WORLD_MEDIUM_QUESTIONS } from './medium';
import { WORLD_STARTER_QUESTIONS } from './starter';

export { WORLD_STARTER_QUESTIONS, WORLD_MEDIUM_QUESTIONS, WORLD_MASTER_QUESTIONS };

/** 世界之最地理赛题总题库（52题，按难度文件拆分） */
export const WORLD_QUESTION_BANK: readonly WorldQuestion[] = [
  ...WORLD_STARTER_QUESTIONS,
  ...WORLD_MEDIUM_QUESTIONS,
  ...WORLD_MASTER_QUESTIONS,
];
