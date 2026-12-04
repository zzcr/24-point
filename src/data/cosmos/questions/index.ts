import type { CosmosQuestion } from '../quizTiers';
import { COSMOS_MASTER_QUESTIONS } from './master';
import { COSMOS_MEDIUM_QUESTIONS } from './medium';
import { COSMOS_STARTER_QUESTIONS } from './starter';

export { COSMOS_STARTER_QUESTIONS, COSMOS_MEDIUM_QUESTIONS, COSMOS_MASTER_QUESTIONS };

/** 宇宙之最赛题总题库（26题，按难度文件拆分） */
export const COSMOS_QUESTION_BANK: readonly CosmosQuestion[] = [
  ...COSMOS_STARTER_QUESTIONS,
  ...COSMOS_MEDIUM_QUESTIONS,
  ...COSMOS_MASTER_QUESTIONS,
];
