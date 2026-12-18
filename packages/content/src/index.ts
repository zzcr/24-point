import {
  BANK_LABELS,
  QuizQuestionSchema,
  type BankId,
  type BankMeta,
  type QuizQuestion,
} from '@starsprout/shared';
import { EARTH_QUESTION_BANK } from './earth';
import { WORLD_QUESTION_BANK } from './world';
import { COSMOS_QUESTION_BANK } from './cosmos';
import type { CosmosQuestion, EarthQuestion, WorldQuestion } from './types';

export * from './types';
export { EARTH_QUESTION_BANK, EARTH_STARTER_QUESTIONS, EARTH_MEDIUM_QUESTIONS, EARTH_MASTER_QUESTIONS } from './earth';
export { WORLD_QUESTION_BANK, WORLD_STARTER_QUESTIONS, WORLD_MEDIUM_QUESTIONS, WORLD_MASTER_QUESTIONS } from './world';
export { COSMOS_QUESTION_BANK, COSMOS_STARTER_QUESTIONS, COSMOS_MEDIUM_QUESTIONS, COSMOS_MASTER_QUESTIONS } from './cosmos';

/** 打包内容版本：mock 模式与 server 种子基线；admin 改题后数据库版本在此之上递增 */
export const CONTENT_VERSION = 1;

/** 年级学段派生（首版规则）：starter→低+中，medium→中+高，master→高。题干答案不变。 */
export function gradeBandsForTier(tier: string): ('low'|'mid'|'high')[] {
  return tier === 'starter' ? ['low','mid'] : tier === 'medium' ? ['mid','high'] : ['high'];
}

const TIERS = ['starter', 'medium', 'master'] as const;

export function earthToQuiz(q: EarthQuestion): QuizQuestion {
  return QuizQuestionSchema.parse({
    id: q.id, bank: 'earth', tier: q.tier, kind: q.kind, prompt: q.prompt,
    options: [...q.options], correctIndex: q.correctIndex, hint: q.hint,
    explanation: q.explanation, gradeBands: gradeBandsForTier(q.tier), extra: { demoPreset: q.demoPreset },
  });
}

export function worldToQuiz(q: WorldQuestion): QuizQuestion {
  return QuizQuestionSchema.parse({
    id: q.id, bank: 'world', tier: q.tier, kind: q.kind, prompt: q.prompt,
    options: [...q.options], correctIndex: q.correctIndex, hint: q.hint,
    explanation: q.explanation, gradeBands: gradeBandsForTier(q.tier),
    extra: { landmarkId: q.landmarkId, ...(q.image ? { image: q.image } : {}) },
  });
}

export function cosmosToQuiz(q: CosmosQuestion): QuizQuestion {
  return QuizQuestionSchema.parse({
    id: q.id, bank: 'cosmos', tier: q.tier, kind: q.kind, prompt: q.prompt,
    options: [...q.options], correctIndex: q.correctIndex, hint: q.hint,
    explanation: q.explanation, gradeBands: gradeBandsForTier(q.tier),
    extra: { ...(q.focusBodyId ? { focusBodyId: q.focusBodyId } : {}) },
  });
}

export function quizToEarth(q: QuizQuestion): EarthQuestion {
  const demoPreset = (q.extra.demoPreset ?? { mode: 'daynight' }) as EarthQuestion['demoPreset'];
  return {
    id: q.id, tier: q.tier, kind: q.kind as EarthQuestion['kind'], prompt: q.prompt,
    options: q.options, correctIndex: q.correctIndex, hint: q.hint,
    explanation: q.explanation, demoPreset,
  };
}

export function quizToWorld(q: QuizQuestion): WorldQuestion {
  return {
    id: q.id, tier: q.tier, kind: q.kind as WorldQuestion['kind'],
    landmarkId: typeof q.extra.landmarkId === 'string' ? q.extra.landmarkId : '',
    prompt: q.prompt,
    ...(typeof q.extra.image === 'string' ? { image: q.extra.image } : {}),
    options: q.options, correctIndex: q.correctIndex, hint: q.hint, explanation: q.explanation,
  };
}

export function quizToCosmos(q: QuizQuestion): CosmosQuestion {
  return {
    id: q.id, tier: q.tier, kind: q.kind as CosmosQuestion['kind'],
    ...(typeof q.extra.focusBodyId === 'string' ? { focusBodyId: q.extra.focusBodyId } : {}),
    prompt: q.prompt, options: q.options, correctIndex: q.correctIndex,
    hint: q.hint, explanation: q.explanation,
  };
}

/** 三套题库的契约形态（mock 与 server 种子共用同一份） */
export const QUIZ_BANKS: Record<BankId, readonly QuizQuestion[]> = {
  earth: EARTH_QUESTION_BANK.map(earthToQuiz),
  world: WORLD_QUESTION_BANK.map(worldToQuiz),
  cosmos: COSMOS_QUESTION_BANK.map(cosmosToQuiz),
};

export function bankMetas(banks: Record<BankId, readonly QuizQuestion[]> = QUIZ_BANKS): BankMeta[] {
  return (Object.keys(banks) as BankId[]).map((id) => ({
    id,
    label: BANK_LABELS[id],
    questionCount: banks[id].length,
    tiers: TIERS.map((tier) => ({
      tier,
      questionCount: banks[id].filter((q) => q.tier === tier).length,
    })),
  }));
}
