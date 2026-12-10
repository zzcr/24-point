import type { DifficultyConfig, DifficultyId } from '../math/difficulty';
import { Fraction, formatOperatorSymbol, type Operator } from '../math/fraction';
import type { PuzzleItem } from '../math/puzzleGenerator';
import type {
  ActiveSession,
  BoardState,
  CardNode,
  CompetitionVariant,
  GameMode,
  QuestionRecord,
  RankGrade,
  TrainingVariant,
} from './types';

export function createInitialBoard(puzzle: PuzzleItem): BoardState {
  const cards: CardNode[] = puzzle.numbers.map((num, idx) => ({
    id: `c_${idx}_${num}`,
    value: { n: num, d: 1 },
    expr: `${num}`,
    isOriginal: true,
    colorIndex: idx,
  }));
  return {
    cards,
    selectedCardId: null,
    selectedOp: null,
    history: [],
    stepsLog: [],
    hintLevel: 0,
    questionStatus: 'solving',
    feedbackText: '选一张数字卡，再选运算符号，合成 24 吧！',
    lastExpression: '',
  };
}

export function createActiveSession(
  params: {
    mode: GameMode;
    variant: TrainingVariant | CompetitionVariant;
    difficulty: DifficultyId;
    puzzles: PuzzleItem[];
    /** 试一题单题局：不计入正式战绩。 */
    isTrial?: boolean;
  },
  difficultyMap: Record<DifficultyId, DifficultyConfig>,
): ActiveSession {
  const cfg = difficultyMap[params.difficulty];
  const now = Date.now();
  let timeLimitMs: number | null = null;
  if (params.mode === 'competition') {
    timeLimitMs = params.variant === 'blitz' ? 180_000 : cfg.competitionTimeLimitSec * 1000;
  }

  const firstPuzzle = params.puzzles[0];
  if (!firstPuzzle) {
    throw new Error('Cannot create session without puzzles');
  }

  return {
    id: 'current',
    sessionId: `sess_${now}_${Math.random().toString(36).slice(2, 7)}`,
    mode: params.mode,
    variant: params.variant,
    difficulty: params.difficulty,
    status: 'playing',
    puzzles: params.puzzles,
    currentIndex: 0,
    board: createInitialBoard(firstPuzzle),
    timeLimitMs,
    totalElapsedMs: 0,
    questionElapsedMs: 0,
    score: 0,
    combo: 0,
    maxCombo: 0,
    hintsUsedTotal: 0,
    results: [],
    startedAt: now,
    updatedAt: now,
    ...(params.isTrial ? { isTrial: true } : {}),
  };
}

export interface MergeOutcome {
  board: BoardState;
  event: 'selected' | 'deselected' | 'merged' | 'solved' | 'wrong' | 'invalid_div_zero' | 'noop';
  mergedResultText?: string;
}

/**
 * Pure interaction handler when a student taps/clicks a number card.
 */
export function selectCard(board: BoardState, cardId: string): MergeOutcome {
  if (board.questionStatus === 'solved' || board.questionStatus === 'skipped') {
    return { board, event: 'noop' };
  }

  const targetCard = board.cards.find((c) => c.id === cardId);
  if (!targetCard) return { board, event: 'noop' };

  // Clear temporary wrong state if user starts interacting again
  const baseBoard: BoardState = board.questionStatus === 'wrong' ? { ...board, questionStatus: 'solving' } : board;

  // Clicking the already selected card deselects it
  if (baseBoard.selectedCardId === cardId) {
    return {
      board: {
        ...baseBoard,
        selectedCardId: null,
        selectedOp: null,
        feedbackText: '已取消选中，请选择一张数字卡。',
      },
      event: 'deselected',
    };
  }

  // If no first card or no operator selected yet, select this card as first operand
  if (!baseBoard.selectedCardId || !baseBoard.selectedOp) {
    const valText = Fraction.fromData(targetCard.value).toString();
    return {
      board: {
        ...baseBoard,
        selectedCardId: cardId,
        feedbackText: `已选中 ${valText}，接下来选一个运算符号吧！`,
      },
      event: 'selected',
    };
  }

  // Both first card and operator are selected -> MERGE!
  const firstCard = baseBoard.cards.find((c) => c.id === baseBoard.selectedCardId);
  if (!firstCard) return { board: baseBoard, event: 'noop' };

  const leftVal = Fraction.fromData(firstCard.value);
  const rightVal = Fraction.fromData(targetCard.value);
  const op = baseBoard.selectedOp;
  const resultVal = leftVal.apply(op, rightVal);

  if (resultVal === null) {
    return {
      board: {
        ...baseBoard,
        selectedOp: null,
        feedbackText: '哎呀，不能除以 0 哦！换个符号或数字试试~',
      },
      event: 'invalid_div_zero',
    };
  }

  const opSym = formatOperatorSymbol(op);
  const leftExpr = firstCard.isOriginal ? firstCard.expr : `(${firstCard.expr})`;
  const rightExpr = targetCard.isOriginal ? targetCard.expr : `(${targetCard.expr})`;
  const combinedExpr = `${leftExpr} ${opSym} ${rightExpr}`;
  const stepLog = `${leftVal.toString()} ${opSym} ${rightVal.toString()} = ${resultVal.toString()}`;

  const mergedCard: CardNode = {
    id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    value: resultVal.toData(),
    expr: combinedExpr,
    isOriginal: false,
    colorIndex: targetCard.colorIndex,
    justMerged: true,
  };

  // Preserve visual position: place merged card at second card's slot, removing first card
  const nextCards: CardNode[] = [];
  for (const card of baseBoard.cards) {
    if (card.id === firstCard.id) continue;
    if (card.id === targetCard.id) {
      nextCards.push(mergedCard);
    } else {
      nextCards.push({ ...card, justMerged: false });
    }
  }

  const snapshot = {
    cards: baseBoard.cards.map((c) => ({ ...c, justMerged: false })),
    stepsLog: [...baseBoard.stepsLog],
  };

  const nextStepsLog = [...baseBoard.stepsLog, stepLog];

  // Check if only 1 card remains -> auto judge!
  if (nextCards.length === 1) {
    if (resultVal.equalsInt(24)) {
      return {
        board: {
          ...baseBoard,
          cards: nextCards,
          selectedCardId: null,
          selectedOp: null,
          history: [...baseBoard.history, snapshot],
          stepsLog: nextStepsLog,
          questionStatus: 'solved',
          feedbackText: `太棒啦！${combinedExpr} = 24！`,
          lastExpression: combinedExpr,
        },
        event: 'solved',
        mergedResultText: resultVal.toString(),
      };
    } else {
      return {
        board: {
          ...baseBoard,
          cards: nextCards,
          selectedCardId: null,
          selectedOp: null,
          history: [...baseBoard.history, snapshot],
          stepsLog: nextStepsLog,
          questionStatus: 'wrong',
          feedbackText: `算出的是 ${resultVal.toString()}，离 24 还差一点点，点「撤回」换个思路试试！`,
          lastExpression: combinedExpr,
        },
        event: 'wrong',
        mergedResultText: resultVal.toString(),
      };
    }
  }

  return {
    board: {
      ...baseBoard,
      cards: nextCards,
      selectedCardId: mergedCard.id,
      selectedOp: null,
      history: [...baseBoard.history, snapshot],
      stepsLog: nextStepsLog,
      questionStatus: 'solving',
      feedbackText: `合成成功：${stepLog}！已自动选中 ${resultVal.toString()}，可直接点运算符号继续！`,
    },
    event: 'merged',
    mergedResultText: resultVal.toString(),
  };
}

export function selectOperator(board: BoardState, op: Operator): BoardState {
  if (board.questionStatus === 'solved' || board.questionStatus === 'skipped') {
    return board;
  }
  if (!board.selectedCardId) {
    return {
      ...board,
      feedbackText: '请先点选一张数字卡，再点运算符号哦！',
    };
  }
  const firstCard = board.cards.find((c) => c.id === board.selectedCardId);
  const firstVal = firstCard ? Fraction.fromData(firstCard.value).toString() : '';
  return {
    ...board,
    selectedOp: op,
    feedbackText: `${firstVal} ${formatOperatorSymbol(op)} ? —— 再选一张数字卡进行融合！`,
  };
}

export function undoMove(board: BoardState): BoardState {
  if (board.questionStatus === 'solved' || board.questionStatus === 'skipped') {
    return board;
  }
  if (board.history.length === 0) return board;
  const previous = board.history[board.history.length - 1]!;
  return {
    ...board,
    cards: previous.cards,
    stepsLog: previous.stepsLog,
    history: board.history.slice(0, -1),
    selectedCardId: null,
    selectedOp: null,
    questionStatus: 'solving',
    feedbackText: '已撤回上一步，重新组合试试看！',
  };
}

export function resetBoard(puzzle: PuzzleItem, keepHintLevel: 0 | 1 | 2 | 3): BoardState {
  const fresh = createInitialBoard(puzzle);
  return {
    ...fresh,
    hintLevel: keepHintLevel,
    feedbackText: '卡片已归位，深呼吸重新出发！',
  };
}

/**
 * Computes points earned for a single solved question.
 */
export function calculateQuestionPoints(
  params: {
    difficulty: DifficultyId;
    elapsedMs: number;
    hintsUsed: number;
    comboAfterSolve: number;
    mode: GameMode;
  },
  difficultyMap: Record<DifficultyId, DifficultyConfig>,
): number {
  const cfg = difficultyMap[params.difficulty];
  const base = cfg.basePoints;
  const elapsedSec = params.elapsedMs / 1000;

  // Speed bonus: up to +60% of base if solved well within fast threshold
  const speedRatio = Math.max(0, 1 - elapsedSec / (cfg.fastSolveThresholdSec * 2));
  const speedBonus = Math.round(base * 0.6 * speedRatio);

  // Combo bonus: +15 per consecutive streak (capped at +150)
  const comboBonus = Math.min(150, Math.max(0, params.comboAfterSolve - 1) * 15);

  // Hint penalty: -25% per hint level used (never below 20% of base)
  const hintMultiplier = Math.max(0.2, 1 - params.hintsUsed * 0.25);

  const raw = Math.round((base + speedBonus + comboBonus) * hintMultiplier);
  return params.mode === 'competition' ? raw : Math.round(raw * 0.8);
}

export function evaluateSessionGrade(params: {
  results: readonly QuestionRecord[];
  totalQuestions: number;
  hintsUsedTotal: number;
}): { stars: number; rank: RankGrade } {
  const solvedCount = params.results.filter((r) => r.outcome === 'solved').length;
  const denominator = Math.max(1, params.totalQuestions);
  const accuracy = solvedCount / denominator;

  let stars = 1;
  if (accuracy >= 0.9 && params.hintsUsedTotal <= 2) {
    stars = 3;
  } else if (accuracy >= 0.6) {
    stars = 2;
  } else if (solvedCount === 0) {
    stars = 0;
  }

  let rank: RankGrade = 'C';
  if (accuracy >= 0.95 && params.hintsUsedTotal === 0) {
    rank = 'S';
  } else if (accuracy >= 0.8) {
    rank = 'A';
  } else if (accuracy >= 0.5) {
    rank = 'B';
  }

  return { stars, rank };
}
