import type { EarthQuestion } from '../types';
import { EARTH_MASTER_QUESTIONS } from './master';
import { EARTH_MEDIUM_QUESTIONS } from './medium';
import { EARTH_STARTER_QUESTIONS } from './starter';

export { EARTH_STARTER_QUESTIONS, EARTH_MEDIUM_QUESTIONS, EARTH_MASTER_QUESTIONS };

/** 地球课堂天文赛题总题库（48题，按难度文件拆分以便后续扩展） */
export const EARTH_QUESTION_BANK: readonly EarthQuestion[] = [
  ...EARTH_STARTER_QUESTIONS,
  ...EARTH_MEDIUM_QUESTIONS,
  ...EARTH_MASTER_QUESTIONS,
];
