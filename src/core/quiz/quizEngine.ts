import type { RankGrade } from '../game/types';

export type QuizTier = 'starter' | 'medium' | 'master';
export type QuizMode = 'training' | 'competition';

export interface BaseQuizQuestion<TKind extends string = string> {
  id: string;
  tier: QuizTier;
  kind: TKind;
  prompt: string;
  options: readonly [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  hint: string;
  explanation: string;
  image?: string;
}

export interface QuizTierConfig<TTier extends QuizTier = QuizTier> {
  id: TTier;
  label: string;
  badge: string;
  subtitle: string;
  color: string;
  trainingCount: number;
  competitionCount: number;
  competitionTimeSec: number;
  basePoints: number;
}

export interface QuizAnswerRecord {
  questionId: string;
  selectedIndex: number;
  isCorrect: boolean;
  elapsedMs: number;
  pointsEarned: number;
}

export interface QuizSession<TQuestion extends BaseQuizQuestion = BaseQuizQuestion> {
  mode: QuizMode;
  tier: QuizTier;
  isReviewRound: boolean;
  questions: TQuestion[];
  currentIndex: number;
  selectedOption: number | null;
  showHint: boolean;
  score: number;
  combo: number;
  maxCombo: number;
  totalElapsedMs: number;
  questionElapsedMs: number;
  timeLimitMs: number | null;
  status: 'playing' | 'summary';
  results: QuizAnswerRecord[];
}

export interface QuizStatsRecord<
  TId extends string = string,
  TQuestion extends BaseQuizQuestion = BaseQuizQuestion,
> {
  id: TId;
  totalCorrect: number;
  totalAnswered: number;
  bestScores: Record<QuizTier, number>;
  bestRanks: Record<QuizTier, RankGrade | null>;
  wrongQuestionIds: string[];
  activeSession: QuizSession<TQuestion> | null;
  updatedAt: number;
}

/** 创建默认学科赛题统计记录 */
export function createDefaultQuizStats<
  TId extends string,
  TQuestion extends BaseQuizQuestion,
>(id: TId): QuizStatsRecord<TId, TQuestion> {
  return {
    id,
    totalCorrect: 0,
    totalAnswered: 0,
    bestScores: { starter: 0, medium: 0, master: 0 },
    bestRanks: { starter: null, medium: null, master: null },
    wrongQuestionIds: [],
    activeSession: null,
    updatedAt: Date.now(),
  };
}

function shuffle<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

function normalizeText(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

function correctAnswerText(question: BaseQuizQuestion): string {
  return normalizeText(question.options[question.correctIndex]);
}

/**
 * 从已洗牌的候选池里挑题：优先保证同局题干与正确答案文本都不重复。
 * 候选不足时逐级降级（先允许正确答案重复、最后允许题干重复），
 * 保证题量与旧行为一致，不会因为去重而少题或跨难度凑题。
 */
function pickDeduped<TQuestion extends BaseQuizQuestion>(
  candidates: readonly TQuestion[],
  count: number,
  alreadyPicked: readonly TQuestion[] = [],
): TQuestion[] {
  const picked: TQuestion[] = [];
  const seenPrompts = new Set(alreadyPicked.map((q) => normalizeText(q.prompt)));
  const seenAnswers = new Set(alreadyPicked.map(correctAnswerText));
  const pickedIds = new Set(alreadyPicked.map((q) => q.id));

  const passes: Array<(q: TQuestion) => boolean> = [
    (q) => !seenPrompts.has(normalizeText(q.prompt)) && !seenAnswers.has(correctAnswerText(q)),
    (q) => !seenPrompts.has(normalizeText(q.prompt)),
    () => true,
  ];

  for (const accept of passes) {
    for (const question of candidates) {
      if (picked.length >= count) return picked;
      if (pickedIds.has(question.id) || !accept(question)) continue;
      picked.push(question);
      pickedIds.add(question.id);
      seenPrompts.add(normalizeText(question.prompt));
      seenAnswers.add(correctAnswerText(question));
    }
  }
  return picked;
}

/** 洗牌单题选项并重映射 correctIndex，题目其余字段原样保留 */
export function shuffleQuestionOptions<TQuestion extends BaseQuizQuestion>(
  question: TQuestion,
): TQuestion {
  const order = shuffle([0, 1, 2, 3] as const);
  const options = order.map((index) => question.options[index]) as unknown as TQuestion['options'];
  const correctIndex = order.indexOf(question.correctIndex) as TQuestion['correctIndex'];
  return { ...question, options, correctIndex };
}

function pickTierQuestions<TQuestion extends BaseQuizQuestion>(
  bank: readonly TQuestion[],
  tierMap: Record<QuizTier, QuizTierConfig>,
  tier: QuizTier,
  mode: QuizMode,
): TQuestion[] {
  const cfg = tierMap[tier];
  const count = mode === 'competition' ? cfg.competitionCount : cfg.trainingCount;
  const primary = shuffle(bank.filter((q) => q.tier === tier));
  if (primary.length >= count) {
    return pickDeduped(primary, count);
  }
  // 本档题量不足需跨档补题时合并候选池（本档优先），
  // 避免先吞下本档全部题目把重复答案带进同局。
  const others = shuffle(bank.filter((q) => q.tier !== tier));
  return pickDeduped([...primary, ...others], count);
}

/** 生成一局学科赛题会话 */
export function generateQuizSession<TQuestion extends BaseQuizQuestion>(params: {
  bank: readonly TQuestion[];
  tierMap: Record<QuizTier, QuizTierConfig>;
  mode: QuizMode;
  tier: QuizTier;
  reviewIds?: readonly string[];
  grade?: number;
  showAllGrades?: boolean;
}): QuizSession<TQuestion> {
  const cfg = params.tierMap[params.tier];
  if (params.grade && !params.showAllGrades && !(params.reviewIds && params.reviewIds.length > 0)) {
    const band = params.grade <= 2 ? 'low' : params.grade <= 4 ? 'mid' : 'high';
    const bands = (t: string) => t === 'starter' ? ['low','mid'] : t === 'medium' ? ['mid','high'] : ['high'];
    const inBand = params.bank.filter((q) => bands(q.tier).includes(band));
    // 显式选择挑战档位时尊重选择（挑战高年级例外），不被年级过滤吞掉
    if (bands(params.tier).includes(band) && inBand.length >= 10) params = { ...params, bank: inBand };
  }
  let questions: TQuestion[];
  let isReviewRound = false;

  if (params.reviewIds && params.reviewIds.length > 0) {
    const idSet = new Set(params.reviewIds);
    const matched = params.bank.filter((q) => idSet.has(q.id));
    if (matched.length > 0) {
      questions = pickDeduped(shuffle(matched), Math.min(10, matched.length));
      isReviewRound = true;
    } else {
      questions = pickTierQuestions(params.bank, params.tierMap, params.tier, params.mode);
    }
  } else {
    questions = pickTierQuestions(params.bank, params.tierMap, params.tier, params.mode);
  }

  return {
    mode: params.mode,
    tier: params.tier,
    isReviewRound,
    // 选项顺序在生成时洗牌并随题目整体存入 session，刷新恢复保持同一顺序；
    // 旧版本存下的 activeSession 不经此处，原样恢复、判定不受影响。
    questions: questions.map(shuffleQuestionOptions),
    currentIndex: 0,
    selectedOption: null,
    showHint: false,
    score: 0,
    combo: 0,
    maxCombo: 0,
    totalElapsedMs: 0,
    questionElapsedMs: 0,
    timeLimitMs: params.mode === 'competition' ? cfg.competitionTimeSec * 1000 : null,
    status: 'playing',
    results: [],
  };
}

/** 计算单道科普选择题得分 */
export function scoreQuizAnswer(params: {
  tierMap: Record<QuizTier, QuizTierConfig>;
  tier: QuizTier;
  mode: QuizMode;
  isCorrect: boolean;
  elapsedMs: number;
  comboAfter: number;
  usedHint: boolean;
}): number {
  if (!params.isCorrect) return 0;
  const cfg = params.tierMap[params.tier];
  const speedRatio = Math.max(0, 1 - params.elapsedMs / 15_000);
  const speedBonus =
    params.mode === 'competition' ? Math.round(cfg.basePoints * 0.45 * speedRatio) : 0;
  const comboBonus = Math.min(100, Math.max(0, params.comboAfter - 1) * 15);
  const mult = params.usedHint ? 0.7 : 1;
  return Math.round((cfg.basePoints + speedBonus + comboBonus) * mult);
}

/** 评定整局科普赛题星级与等级 */
export function gradeQuiz(
  results: readonly QuizAnswerRecord[],
  total: number,
): { stars: number; rank: RankGrade } {
  const correct = results.filter((r) => r.isCorrect).length;
  const acc = correct / Math.max(1, total);
  const stars = acc >= 0.9 ? 3 : acc >= 0.65 ? 2 : correct > 0 ? 1 : 0;
  const rank: RankGrade = acc >= 0.95 ? 'S' : acc >= 0.8 ? 'A' : acc >= 0.55 ? 'B' : 'C';
  return { stars, rank };
}
