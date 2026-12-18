<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { contentCatalog } from '@/application/contentCatalog';
import type { CardNode } from '@/core/game/types';
import { isTutorialPuzzleNumbers } from '@/core/math/dailyPuzzle';
import { countdownLevel } from '@/core/game/countdown';
import { Fraction, formatOperatorSymbol, type Operator } from '@/core/math/fraction';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { getOperatorPalette, type Point } from '@/infrastructure/canvas/cosmicFx';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { useFocusTrap } from '@/composables/useFocusTrap';
import { useAppStore } from '@/stores/useAppStore';
import { useMath24Store } from '@/stores/useMath24Store';
import { formatClock, formatPokerLabel } from '@/utils/format';

const OPERATOR_META: Record<Operator, { cls: string; coreBg: string; coreGlow: string }> = {
  '+': {
    cls: 'op-add',
    coreBg: 'linear-gradient(135deg, var(--accent-emerald), var(--accent-emerald-deep))',
    coreGlow: 'color-mix(in srgb, var(--accent-emerald) 80%, transparent)',
  },
  '-': {
    cls: 'op-sub',
    coreBg: 'linear-gradient(135deg, var(--accent-cyan), var(--accent-cyan-deep))',
    coreGlow: 'color-mix(in srgb, var(--accent-cyan) 85%, transparent)',
  },
  '*': {
    cls: 'op-mul',
    coreBg: 'linear-gradient(135deg, var(--accent-pink), var(--accent-purple-deep))',
    coreGlow: 'color-mix(in srgb, var(--accent-pink) 85%, transparent)',
  },
  '/': {
    cls: 'op-div',
    coreBg: 'linear-gradient(135deg, var(--accent-gold), var(--accent-orange-deep))',
    coreGlow: 'color-mix(in srgb, var(--accent-gold) 85%, transparent)',
  },
};

const OPERATORS: readonly Operator[] = ['+', '-', '*', '/'];

const router = useRouter();
const appStore = useAppStore();
const math24 = useMath24Store();

const isAnimatingFusion = ref(false);
const cardsStageEl = ref<HTMLElement | null>(null);
const cardElMap = new Map<string, HTMLElement>();
const opElMap = new Map<Operator, HTMLElement>();

function setCardRef(id: string, el: unknown): void {
  if (el instanceof HTMLElement) cardElMap.set(id, el);
  else cardElMap.delete(id);
}

function setOpRef(op: Operator, el: unknown): void {
  if (el instanceof HTMLElement) opElMap.set(op, el);
  else opElMap.delete(op);
}

function rectCenter(rect: DOMRect): Point {
  return {
    x: rect.left + rect.width * 0.5,
    y: rect.top + rect.height * 0.5,
  };
}

const session = computed(() => math24.activeSession);
const cfg = computed(() => (session.value ? contentCatalog.math24.difficultyMap[session.value.difficulty] : null));
const puzzle = computed(() => (session.value ? (session.value.puzzles[session.value.currentIndex] ?? null) : null));
const board = computed(() => session.value?.board ?? null);

const isEndlessOrBlitz = computed(() => session.value?.variant === 'endless' || session.value?.variant === 'blitz');
const isFinishedQuestion = computed(
  () => board.value?.questionStatus === 'solved' || board.value?.questionStatus === 'skipped',
);
const isLastFixedQuestion = computed(() =>
  session.value ? !isEndlessOrBlitz.value && session.value.currentIndex >= session.value.puzzles.length - 1 : false,
);

const progressPct = computed(() => {
  if (!session.value || !board.value) return 0;
  if (isEndlessOrBlitz.value) {
    return Math.min(100, ((session.value.results.length % 10) / 10) * 100 || 10);
  }
  return Math.min(
    100,
    ((session.value.currentIndex + (isFinishedQuestion.value ? 1 : 0)) / session.value.puzzles.length) * 100,
  );
});

const remainingMs = computed(() => {
  if (!session.value) return 0;
  return session.value.timeLimitMs !== null
    ? Math.max(0, session.value.timeLimitMs - session.value.totalElapsedMs)
    : session.value.totalElapsedMs;
});

/** 倒计时分级（第 15 项）：60 秒变黄、15 秒变红 + 脉冲；不限时对局永远正常档。 */
const countdownLevelValue = computed(() =>
  session.value ? countdownLevel(remainingMs.value, session.value.timeLimitMs !== null) : 'normal',
);
const isWarning = computed(() => countdownLevelValue.value === 'warning');
const isUrgent = computed(() => countdownLevelValue.value === 'urgent');

const isBookmarked = computed(() =>
  puzzle.value ? math24.reviewBank.some((r) => r.key === puzzle.value!.key && r.reason === 'bookmark') : false,
);

const selectedCard = computed(() =>
  board.value?.selectedCardId ? (board.value.cards.find((c) => c.id === board.value!.selectedCardId) ?? null) : null,
);

/** 固定 4 槽位映射：保持每张卡在各自原槽位，合并后空槽原地保留占位，避免跳版 */
const cardSlots = computed<Array<CardNode | null>>(() => {
  const slots: Array<CardNode | null> = [null, null, null, null];
  const cards = board.value?.cards ?? [];
  const overflow: CardNode[] = [];

  for (const card of cards) {
    const idx = ((card.colorIndex % 4) + 4) % 4;
    if (slots[idx] === null) {
      slots[idx] = card;
    } else {
      overflow.push(card);
    }
  }

  for (const card of overflow) {
    const freeIdx = slots.findIndex((s) => s === null);
    if (freeIdx !== -1) slots[freeIdx] = card;
  }

  return slots;
});

const selectedValText = computed(() =>
  selectedCard.value ? Fraction.fromData(selectedCard.value.value).toString() : null,
);

const opMeta = computed(() => (board.value?.selectedOp ? OPERATOR_META[board.value.selectedOp] : null));
const isArmed = computed(() => Boolean(selectedCard.value && board.value?.selectedOp));

const lastResult = computed(() =>
  session.value && session.value.results.length > 0
    ? (session.value.results[session.value.results.length - 1] ?? null)
    : null,
);

const hintsLeftText = computed(() => {
  if (!session.value || !cfg.value || !board.value) return '';
  return session.value.mode === 'competition'
    ? `(${Math.max(0, cfg.value.competitionHintLimit - session.value.hintsUsedTotal)})`
    : `(${board.value.hintLevel}/3)`;
});

const GUIDE_STEPS = [
  '第 1 步：点一张数字卡',
  '第 2 步：点一下 + 号',
  '第 3 步：再点一张数字卡，两张卡融合成一张',
] as const;

/** 新手引导状态：0 未启动，1~3 对应三步。 */
const guideStep = ref(0);
const guideDismissed = ref(false);

const isTutorialPuzzle = computed(
  () => session.value?.currentIndex === 0 && puzzle.value !== null && isTutorialPuzzleNumbers(puzzle.value.numbers),
);

/** 新用户 + 没看过引导 + 首题是演示题 + 本题还没动过，才自动弹出引导。 */
const shouldGuide = computed(
  () =>
    math24.profile.totalSolved === 0 &&
    !math24.settings.hasSeenMath24Guide &&
    isTutorialPuzzle.value &&
    !isFinishedQuestion.value &&
    (board.value?.history.length ?? 0) === 0 &&
    (board.value?.stepsLog.length ?? 0) === 0 &&
    !guideDismissed.value,
);

const guideActive = computed(() => guideStep.value > 0);
const guideText = computed(() => GUIDE_STEPS[guideStep.value - 1] ?? '');

function startGuide(): void {
  if (guideStep.value !== 0) return;
  guideStep.value = 1;
  // 引导期间冻结计时，棋盘仍可正常点卡、选符号。
  math24.pauseActiveSessionTimer();
}

function finishGuide(showGuideToast: boolean): void {
  if (guideStep.value === 0) return;
  guideStep.value = 0;
  guideDismissed.value = true;
  void math24.updateSettings({ hasSeenMath24Guide: true });
  math24.resumeActiveSessionTimer();
  if (showGuideToast) {
    math24.showToast('做得好！继续把剩下的牌合成 24 吧', 'success');
  }
}

function skipGuide(): void {
  finishGuide(false);
}

/** 用户手动暂停：只停计时循环，不改对局状态；引导期间禁用，避免与引导停表打架。 */
const isPaused = ref(false);
const isResuming = ref(false);
const pauseDialogRef = ref<HTMLElement | null>(null);
let resumeTimerHandle: number | null = null;

function pauseGame(): void {
  if (guideActive.value || isFinishedQuestion.value || isPaused.value) return;
  math24.pauseActiveSessionTimer();
  isPaused.value = true;
}

/** 恢复：遮罩先 300ms 淡出，淡出完成后再走表，避免一恢复就超时。 */
function resumeGame(): void {
  if (!isPaused.value || isResuming.value) return;
  isResuming.value = true;
  if (resumeTimerHandle !== null) window.clearTimeout(resumeTimerHandle);
  resumeTimerHandle = window.setTimeout(() => {
    resumeTimerHandle = null;
    isPaused.value = false;
    isResuming.value = false;
    math24.resumeActiveSessionTimer();
  }, 300);
}

/** 重开本局：重置当前题的棋盘并恢复计时。 */
function restartPausedQuestion(): void {
  if (!isPaused.value || isResuming.value) return;
  math24.handleResetBoard();
  resumeGame();
}

function exitPausedGame(): void {
  if (resumeTimerHandle !== null) {
    window.clearTimeout(resumeTimerHandle);
    resumeTimerHandle = null;
  }
  isPaused.value = false;
  isResuming.value = false;
  exitToLobby();
}


/** 第 11 项：死路识别——撤回按钮脉冲高亮一次。deadEndAt 一变就触发，1.6s 后收起。 */
const undoPulse = ref(false);
let undoPulseTimer: number | null = null;

watch(
  () => math24.deadEndAt,
  (value) => {
    if (!value) return;
    undoPulse.value = false;
    if (undoPulseTimer !== null) window.clearTimeout(undoPulseTimer);
    undoPulseTimer = window.setTimeout(() => {
      undoPulse.value = true;
      undoPulseTimer = window.setTimeout(() => {
        undoPulse.value = false;
        undoPulseTimer = null;
      }, 1600);
    }, 30);
  },
);

// 暂停遮罩焦点 trap + Esc 恢复 + 恢复后返回焦点（容器层截住 Esc，窗口级处理不再重复恢复）。
useFocusTrap(pauseDialogRef, isPaused, resumeGame);

/** 底部坞“更多”菜单：收藏 / 重置 / 结算收进菜单，主操作只留撤回、提示、跳过、更多。 */
const moreMenuOpen = ref(false);

function toggleMoreMenu(): void {
  if (guideActive.value) return;
  moreMenuOpen.value = !moreMenuOpen.value;
}

function closeMoreMenu(): void {
  moreMenuOpen.value = false;
}

function moreToggleBookmark(): void {
  math24.toggleBookmarkCurrentPuzzle();
  closeMoreMenu();
}

function moreResetBoard(): void {
  math24.handleResetBoard();
  closeMoreMenu();
}

function moreFinishSession(): void {
  closeMoreMenu();
  math24.finishSession(false);
}

// “更多”菜单开着时，点菜单外任意处先关菜单（捕获阶段拦截，不触发底下棋盘）。
function handleWindowClickForMoreMenu(e: MouseEvent): void {
  if (!moreMenuOpen.value) return;
  const target = e.target as HTMLElement | null;
  if (target && target.closest('.dock-more-wrap')) return;
  e.stopPropagation();
  closeMoreMenu();
}

// 答完题切到反馈坞时关掉菜单，避免下一题进来时菜单还开着。
watch(isFinishedQuestion, (finished) => {
  if (finished) closeMoreMenu();
});

// 跟着棋盘状态推进引导：选卡进第 2 步、选 + 进第 3 步、第一次融合成 3 张卡即完成。
watch(
  () => [board.value?.selectedCardId, board.value?.selectedOp, board.value?.cards.length],
  ([selectedCardId, selectedOp, cardCount]) => {
    if (!guideActive.value) return;
    if (guideStep.value === 1 && selectedCardId) {
      guideStep.value = 2;
    } else if (guideStep.value === 2) {
      if (selectedOp === '+') guideStep.value = 3;
      else if (!selectedCardId) guideStep.value = 1;
    } else if (guideStep.value === 3) {
      if (cardCount === 3) finishGuide(true);
      else if (!selectedOp) guideStep.value = 2;
    }
  },
);

watch(shouldGuide, (value) => {
  if (value) startGuide();
});

function cardClasses(card: CardNode): string[] {
  const b = board.value;
  if (!b) return ['num-card'];
  const isSelected = b.selectedCardId === card.id;
  const isReadyTarget = Boolean(isArmed.value && !isSelected && !isFinishedQuestion.value);
  const isDragSource = dragActive.value && dragSourceId.value === card.id;
  const isDragTarget = dragActive.value && dragOverCardId.value === card.id;
  const isDragInvalid = dragInvalidCardId.value === card.id;
  // 第 10 项：提示高亮的两张牌（解法第一步）。
  const hint = math24.hintHighlight;
  const isHintCard = Boolean(hint && (hint.firstCardId === card.id || hint.secondCardId === card.id));
  const statusClass =
    b.cards.length === 1 && b.questionStatus === 'solved'
      ? 'status-solved'
      : b.cards.length === 1 && b.questionStatus === 'wrong'
        ? 'status-wrong'
        : '';

  // 引导第 1 步高亮全部卡片，第 3 步高亮未选中的卡片（融合目标）。
  const guideHighlight =
    guideActive.value && (guideStep.value === 1 || (guideStep.value === 3 && !isSelected)) ? 'guide-highlight' : '';

  return [
    'num-card',
    card.isOriginal ? `color-${card.colorIndex % 4}` : 'is-merged',
    isSelected ? 'selected' : '',
    isReadyTarget ? 'ready-target' : '',
    card.justMerged ? 'just-merged' : '',
    statusClass,
    guideHighlight,
    isDragSource ? 'dragging' : '',
    isDragTarget ? 'drag-target' : '',
    isDragInvalid ? 'drag-invalid' : '',
    isHintCard ? 'hint-highlight' : '',
  ].filter(Boolean);
}

/** 第 10 项：2 级以上提示在两张高亮牌上加序号徽标（① 先算、② 后算）。 */
function hintBadgeFor(card: CardNode): 0 | 1 | 2 {
  const hint = math24.hintHighlight;
  if (!hint || hint.level < 2) return 0;
  if (hint.firstCardId === card.id) return 1;
  if (hint.secondCardId === card.id) return 2;
  return 0;
}

function getCardFraction(card: CardNode): Fraction {
  return Fraction.fromData(card.value);
}

function getPokerLabel(card: CardNode): string | null {
  return math24.settings.showPokerLabels && card.isOriginal ? formatPokerLabel(card.value.n) : null;
}

/** 触发卡片融合弧线飞入特效并推进状态 */
async function triggerCardAction(cardId: string): Promise<void> {
  // 拖拽结束后的 click 会派发到按住的源牌上，用标记挡掉，避免误触选卡。
  if (suppressNextCardClick) {
    suppressNextCardClick = false;
    return;
  }
  if (isAnimatingFusion.value || isPaused.value) return;

  const s = session.value;
  const b = board.value;
  if (!s || s.status !== 'playing' || !b) return;
  if (b.questionStatus === 'solved' || b.questionStatus === 'skipped') return;

  const targetCard = b.cards.find((c) => c.id === cardId);
  if (!targetCard) return;

  // 引导第 2 步只允许点已选中的卡取消选择，其他卡先锁住。
  if (guideActive.value && guideStep.value === 2 && cardId !== b.selectedCardId) return;

  const targetEl = cardElMap.get(cardId);
  const fx = appStore.getFx();

  // 单选或取消选中
  if (!b.selectedCardId || !b.selectedOp || b.selectedCardId === cardId) {
    if (targetEl) {
      fx?.playTapSpark(rectCenter(targetEl.getBoundingClientRect()), '#38bdf8');
    }
    await math24.handleCardClick(cardId);
    return;
  }

  const firstCard = b.cards.find((c) => c.id === b.selectedCardId);
  if (!firstCard) {
    await math24.handleCardClick(cardId);
    return;
  }

  const op = b.selectedOp;
  const leftVal = Fraction.fromData(firstCard.value);
  const rightVal = Fraction.fromData(targetCard.value);
  const resultVal = leftVal.apply(op, rightVal);

  if (resultVal === null || math24.settings.reducedMotion || !targetEl) {
    await math24.handleCardClick(cardId);
    return;
  }

  const fromEl = cardElMap.get(firstCard.id);
  const opEl = opElMap.get(op);
  if (!fromEl) {
    await math24.handleCardClick(cardId);
    return;
  }

  const fromRect = fromEl.getBoundingClientRect();
  const toRect = targetEl.getBoundingClientRect();
  const fromPt = rectCenter(fromRect);
  const toPt = rectCenter(toRect);
  const opPt = opEl ? rectCenter(opEl.getBoundingClientRect()) : { x: (fromPt.x + toPt.x) * 0.5, y: toPt.y + 110 };

  const pal = getOperatorPalette(op);
  const isSolved24 = b.cards.length === 2 && resultVal.equalsInt(24);
  const equationText = `${leftVal.toString()} ${formatOperatorSymbol(op)} ${rightVal.toString()} = ${resultVal.toString()}`;

  isAnimatingFusion.value = true;

  const ghost = document.createElement('div');
  ghost.className = 'flying-card-ghost';
  ghost.style.width = `${fromRect.width}px`;
  ghost.style.height = `${fromRect.height}px`;
  ghost.style.left = `${fromRect.left}px`;
  ghost.style.top = `${fromRect.top}px`;
  ghost.style.background = window.getComputedStyle(fromEl).background;
  ghost.style.setProperty('--ghost-glow', pal.primary);
  const textEl = document.createElement('div');
  textEl.style.fontSize = '2.4rem';
  textEl.style.textShadow = '0 2px 8px rgba(0,0,0,0.35)';
  textEl.textContent = leftVal.toString();
  ghost.appendChild(textEl);
  document.body.appendChild(ghost);

  fromEl.classList.add('launching');
  soundEngine.playWhoosh(op);
  fx?.playFusionBeam(fromPt, toPt, opPt, op);

  const durationMs = 285;
  const ctrlX = (fromPt.x + toPt.x) * 0.5;
  const ctrlY = Math.min(fromPt.y, toPt.y) - 68;
  const startTime = performance.now();

  await new Promise<void>((resolve) => {
    const step = (now: number) => {
      const rawT = Math.min(1, (now - startTime) / durationMs);
      const t = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
      const inv = 1 - t;

      const curX = inv * inv * fromPt.x + 2 * inv * t * ctrlX + t * t * toPt.x;
      const curY = inv * inv * fromPt.y + 2 * inv * t * ctrlY + t * t * toPt.y;
      const dx = curX - fromPt.x;
      const dy = curY - fromPt.y;
      const scale = 1 - t * 0.34 + Math.sin(t * Math.PI) * 0.14;
      const rot = Math.sin(t * Math.PI) * (toPt.x >= fromPt.x ? 18 : -18);

      ghost.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${scale}) rotate(${rot}deg)`;
      ghost.style.opacity = `${1 - Math.max(0, (rawT - 0.78) / 0.22) * 0.65}`;

      if (rawT >= 0.68 && !targetEl.classList.contains('receiving-impact')) {
        targetEl.classList.add('receiving-impact');
      }

      if (rawT < 1) {
        window.requestAnimationFrame(step);
      } else {
        resolve();
      }
    };
    window.requestAnimationFrame(step);
  });

  ghost.remove();

  try {
    await math24.handleCardClick(cardId);
    fx?.playFusionImpact({
      from: fromPt,
      to: toPt,
      opOrigin: opPt,
      op,
      equationText,
      isSolved24,
    });
  } finally {
    isAnimatingFusion.value = false;
  }
}

/** 第 9 项：拖拽合并。按住已选中的牌拖到另一张牌上松手即融合，复用 selectCard 状态机；
 * 未选中/未选运算符时拖拽无效，原地轻抖回弹、不改棋盘。误操作可用撤回撤销。 */
const DRAG_START_THRESHOLD_PX = 10;

interface CardDragSession {
  cardId: string;
  pointerId: number;
  startX: number;
  startY: number;
  active: boolean;
}

let cardDrag: CardDragSession | null = null;
let dragGhostEl: HTMLElement | null = null;
const dragActive = ref(false);
const dragSourceId = ref<string | null>(null);
const dragOverCardId = ref<string | null>(null);
const dragInvalidCardId = ref<string | null>(null);
let dragInvalidTimer: number | null = null;
let suppressNextCardClick = false;
let suppressClickTimer: number | null = null;

function clearDragGhost(): void {
  if (dragGhostEl) {
    dragGhostEl.remove();
    dragGhostEl = null;
  }
}

function resetDragState(): void {
  cardDrag = null;
  dragActive.value = false;
  dragSourceId.value = null;
  dragOverCardId.value = null;
  clearDragGhost();
}

function armSuppressNextCardClick(): void {
  suppressNextCardClick = true;
  if (suppressClickTimer !== null) window.clearTimeout(suppressClickTimer);
  suppressClickTimer = window.setTimeout(() => {
    suppressNextCardClick = false;
    suppressClickTimer = null;
  }, 600);
}

function cardAtPoint(clientX: number, clientY: number): string | null {
  for (const [id, el] of cardElMap) {
    const r = el.getBoundingClientRect();
    if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) return id;
  }
  return null;
}

function onCardPointerDown(event: PointerEvent, card: CardNode): void {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  if (cardDrag || isAnimatingFusion.value || isPaused.value) return;
  const b = board.value;
  const s = session.value;
  if (!s || s.status !== 'playing' || !b) return;
  if (b.questionStatus === 'solved' || b.questionStatus === 'skipped') return;
  // 引导第 2 步只允许操作已选中的卡，拖拽同样锁住。
  if (guideActive.value && guideStep.value === 2 && card.id !== b.selectedCardId) return;
  cardDrag = {
    cardId: card.id,
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    active: false,
  };
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
}

function onCardPointerMove(event: PointerEvent, card: CardNode): void {
  if (!cardDrag || cardDrag.cardId !== card.id || cardDrag.pointerId !== event.pointerId) return;
  const dx = event.clientX - cardDrag.startX;
  const dy = event.clientY - cardDrag.startY;
  if (!cardDrag.active) {
    if (Math.hypot(dx, dy) < DRAG_START_THRESHOLD_PX) return;
    cardDrag.active = true;
    dragActive.value = true;
    dragSourceId.value = card.id;
    const sourceEl = cardElMap.get(card.id);
    if (sourceEl) {
      const rect = sourceEl.getBoundingClientRect();
      const ghost = document.createElement('div');
      ghost.className = 'drag-ghost';
      ghost.style.width = `${rect.width}px`;
      ghost.style.height = `${rect.height}px`;
      ghost.style.background = window.getComputedStyle(sourceEl).background;
      const textEl = document.createElement('div');
      textEl.style.fontSize = '2.4rem';
      textEl.style.textShadow = '0 2px 8px rgba(0,0,0,0.35)';
      textEl.textContent = getCardFraction(card).toString();
      ghost.appendChild(textEl);
      document.body.appendChild(ghost);
      dragGhostEl = ghost;
    }
  }
  if (dragGhostEl) {
    const w = dragGhostEl.offsetWidth;
    const h = dragGhostEl.offsetHeight;
    dragGhostEl.style.transform = `translate3d(${event.clientX - w / 2}px, ${event.clientY - h / 2}px, 0) scale(1.05)`;
  }
  const overId = cardAtPoint(event.clientX, event.clientY);
  dragOverCardId.value = overId && overId !== card.id ? overId : null;
}

async function finishCardDrag(clientX: number, clientY: number): Promise<void> {
  if (!cardDrag) return;
  const drag = cardDrag;
  const wasActive = drag.active;
  const sourceId = drag.cardId;
  const overId = wasActive ? cardAtPoint(clientX, clientY) : null;
  resetDragState();
  if (!wasActive) return;

  const b = board.value;
  // 只有拖的是已选中牌、且已选运算符、且落点是另一张牌时才融合。
  const canMerge = Boolean(b && b.selectedCardId === sourceId && b.selectedOp && overId && overId !== sourceId);
  if (canMerge && overId) {
    await triggerCardAction(overId);
    armSuppressNextCardClick();
    return;
  }
  // 无效拖拽：原地轻抖回弹，不改棋盘状态。
  soundEngine.playWrong();
  dragInvalidCardId.value = sourceId;
  if (dragInvalidTimer !== null) window.clearTimeout(dragInvalidTimer);
  dragInvalidTimer = window.setTimeout(() => {
    dragInvalidCardId.value = null;
    dragInvalidTimer = null;
  }, 480);
  // 指针捕获下，松手后的 click 一定派发到按住的源牌上（哪怕松在别的牌上），
  // 无论落点都用标记挡掉这次 click，避免无效拖拽顺带把源牌选上。
  armSuppressNextCardClick();
}

function onCardPointerUp(event: PointerEvent, card: CardNode): void {
  if (!cardDrag || cardDrag.cardId !== card.id || cardDrag.pointerId !== event.pointerId) return;
  void finishCardDrag(event.clientX, event.clientY);
}

function onCardPointerCancel(event: PointerEvent): void {
  if (!cardDrag || cardDrag.pointerId !== event.pointerId) return;
  resetDragState();
}

// 兜底：指针捕获丢失、元素重渲染导致牌面 pointerup 没触发时，window 级监听仍能收尾，
// 避免幽灵牌残留。牌面自己的 pointerup 先触发并清掉会话，冒泡到 window 时已是空操作。
function handleWindowPointerUpForCardDrag(event: PointerEvent): void {
  if (!cardDrag || cardDrag.pointerId !== event.pointerId) return;
  void finishCardDrag(event.clientX, event.clientY);
}

function triggerOperatorAction(op: Operator): void {
  if (isAnimatingFusion.value || isPaused.value) return;
  // 引导期间只有第 2 步能点 + 号，其他运算符先锁住。
  if (guideActive.value && (guideStep.value !== 2 || op !== '+')) return;
  const opEl = opElMap.get(op);
  if (opEl) {
    const pal = getOperatorPalette(op);
    appStore.getFx()?.playTapSpark(rectCenter(opEl.getBoundingClientRect()), pal.primary);
  }
  math24.handleOperatorClick(op);
}

function triggerUndoAction(): void {
  if (isAnimatingFusion.value || guideActive.value || isPaused.value) return;
  if (cardsStageEl.value && (board.value?.history.length ?? 0) > 0) {
    appStore.getFx()?.playUndoSwirl(rectCenter(cardsStageEl.value.getBoundingClientRect()));
  }
  math24.handleUndo();
}

function exitToLobby(): void {
  math24.pauseActiveSession();
  void router.push({ name: 'math24' });
}

function goHome(): void {
  void router.push({ name: 'home' });
}

function openSettings(): void {
  math24.openModal('settings');
}

// 打开系统设置时暂停对局计时，关闭后恢复；手动暂停/引导/已完成时不干预。
let pausedForSettings = false;
watch(
  () => math24.modal,
  (modal, prev) => {
    if (modal === 'settings' && prev !== 'settings') {
      if (!isPaused.value && !guideActive.value && !isFinishedQuestion.value) {
        math24.pauseActiveSessionTimer();
        pausedForSettings = true;
      }
    } else if (modal === 'none' && prev === 'settings' && pausedForSettings) {
      pausedForSettings = false;
      math24.resumeActiveSessionTimer();
    }
  },
);

function handleKeyDown(e: KeyboardEvent): void {
  if (math24.modal !== 'none' || !board.value || !session.value) return;
  const tag = (e.target as HTMLElement | null)?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;

  // 手动暂停期间锁住全部对局按键，Esc / P 恢复。
  if (isPaused.value) {
    if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
      e.preventDefault();
      resumeGame();
    }
    return;
  }
  if (isResuming.value) return;

  // “更多”菜单开着时，Esc 先关菜单，不退出大厅。
  if (moreMenuOpen.value) {
    e.preventDefault();
    closeMoreMenu();
    return;
  }

  // P 键暂停（引导期间与答完题后不响应）。
  if ((e.key === 'p' || e.key === 'P') && !guideActive.value && !isFinishedQuestion.value) {
    e.preventDefault();
    pauseGame();
    return;
  }

  // 引导期间只允许按步骤操作：Esc 跳过引导，撤回/重置/提示键先锁住。
  if (guideActive.value) {
    if (e.key === 'Escape') {
      e.preventDefault();
      skipGuide();
      return;
    }
    if (
      e.key === 'Backspace' ||
      e.key.toLowerCase() === 'z' ||
      e.key.toLowerCase() === 'r' ||
      e.key.toLowerCase() === 'h'
    ) {
      e.preventDefault();
      return;
    }
  }

  if (e.key === 'Escape') {
    e.preventDefault();
    exitToLobby();
    return;
  }

  if (isFinishedQuestion.value && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    void math24.goToNextQuestion();
    return;
  }

  if (e.key >= '1' && e.key <= '4') {
    const idx = Number(e.key) - 1;
    const card = cardSlots.value[idx];
    if (card) void triggerCardAction(card.id);
    return;
  }

  if (e.key === '+' || e.key === '=') {
    triggerOperatorAction('+');
  } else if (e.key === '-') {
    triggerOperatorAction('-');
  } else if (e.key === '*' || e.key.toLowerCase() === 'x') {
    triggerOperatorAction('*');
  } else if (e.key === '/') {
    e.preventDefault();
    triggerOperatorAction('/');
  } else if (e.key === 'Backspace' || e.key.toLowerCase() === 'z') {
    e.preventDefault();
    triggerUndoAction();
  } else if (e.key.toLowerCase() === 'r') {
    math24.handleResetBoard();
  } else if (e.key.toLowerCase() === 'h') {
    math24.handleRequestHint();
  }
}

// 监听对局结算后自动跳转到结算战绩页
watch(
  () => math24.state.view,
  (nextView) => {
    if (nextView === 'summary' && math24.lastCompletedSession) {
      void router.replace({ name: 'summary' });
    }
  },
);

// 直链/刷新进入对局页时若无进行中的对局，回到大厅：守卫已在初始化完成
// 后拦过一次，这里是兜底，防止任何漏网的空白页。结算时 session 与 view
// 在同一次 patch 里一起变（view 变为 'summary'），故排除 summary，避免
// 正常结算被误拦回大厅。
watch(
  [() => math24.ready, () => session.value],
  ([ready, currentSession]) => {
    if (ready && !currentSession && math24.state.view !== 'summary') {
      void router.replace({ name: 'math24' });
    }
  },
  { immediate: true },
);

onMounted(() => {
  window.addEventListener('keydown', handleKeyDown);
  window.addEventListener('click', handleWindowClickForMoreMenu, true);
  window.addEventListener('pointerup', handleWindowPointerUpForCardDrag);
  if (shouldGuide.value) startGuide();
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeyDown);
  window.removeEventListener('click', handleWindowClickForMoreMenu, true);
  window.removeEventListener('pointerup', handleWindowPointerUpForCardDrag);
  resetDragState();
  if (undoPulseTimer !== null) {
    window.clearTimeout(undoPulseTimer);
    undoPulseTimer = null;
  }
  if (dragInvalidTimer !== null) {
    window.clearTimeout(dragInvalidTimer);
    dragInvalidTimer = null;
  }
  if (suppressClickTimer !== null) {
    window.clearTimeout(suppressClickTimer);
    suppressClickTimer = null;
  }
  if (resumeTimerHandle !== null) {
    window.clearTimeout(resumeTimerHandle);
    resumeTimerHandle = null;
  }
  if (guideActive.value) {
    // 切页离开时清掉引导状态；恢复计时内部会校验仍在对局页才重启，防止偷跑。
    guideStep.value = 0;
    guideDismissed.value = true;
    math24.resumeActiveSessionTimer();
  }
});
</script>

<template>
  <div v-if="session && cfg && board" class="focus-arena-shell">
    <!-- 顶部精简状态栏 -->
    <header class="focus-topbar math24-topbar">
      <div class="focus-topbar-left">
        <button
          class="focus-topbar-btn focus-util-btn focus-exit-btn"
          title="退出并返回大厅 (Esc)"
          aria-label="退出并返回大厅"
          @click="exitToLobby"
        >
          <ControlIconSvg name="arrow-left" :size="20" />
        </button>
        <span class="planet-tier-pill focus-tier-badge" :style="{ '--tier-accent': cfg.accentColor }">
          <ControlIconSvg :name="session.mode === 'competition' ? 'trophy' : 'target'" :size="14" />
          {{ session.mode === 'competition' ? '赛' : '练' }} · {{ cfg.label }}
        </span>
        <span
          v-if="session.isTrial"
          class="step-chip trial-badge"
          title="试一题不计入正式战绩"
          data-testid="trial-badge"
        >
          <ControlIconSvg name="sparkle" :size="14" />
          试一题 · 不计战绩
        </span>
        <span
          v-if="puzzle?.requiresFraction"
          class="step-chip"
          style="
            background: var(--accent-purple-soft);
            border-color: var(--accent-purple);
            color: var(--accent-purple-bright);
          "
        >
          <ControlIconSvg name="infinity" :size="14" />
          分数题
        </span>
      </div>

      <div class="focus-topbar-center">
        <div class="focus-progress-meta">
          <span>
            {{
              isEndlessOrBlitz
                ? `第 ${session.currentIndex + 1} 题（已对 ${session.results.filter((r) => r.outcome === 'solved').length} 题）`
                : `第 ${session.currentIndex + 1} / ${session.puzzles.length} 题`
            }}
          </span>
          <span class="focus-score-text">得分 {{ session.score }}</span>
        </div>
        <div class="hud-progress-track focus-progress-track">
          <div class="hud-progress-fill" :style="{ width: `${progressPct}%` }"></div>
        </div>
      </div>

      <div class="focus-topbar-right">
        <span v-if="session.combo >= 2" class="combo-pill">
          <ControlIconSvg name="flame" :size="14" />
          {{ session.combo }}
        </span>
        <span v-if="isWarning" class="timer-hint" role="status">还剩 1 分钟</span>
        <div
          class="timer-pill focus-timer-pill"
          :class="{ warning: isWarning, urgent: isUrgent }"
          :title="session.timeLimitMs !== null ? '比赛倒计时' : '本次训练用时'"
        >
          <ControlIconSvg :name="session.timeLimitMs !== null ? 'hourglass' : 'timer'" :size="14" />
          <span>{{ formatClock(remainingMs) }}</span>
        </div>
        <button
          class="focus-topbar-btn focus-util-btn pause-btn"
          :disabled="guideActive || isFinishedQuestion || isPaused"
          title="暂停计时 (P)"
          aria-label="暂停计时"
          @click="pauseGame"
        >
          <ControlIconSvg name="pause" :size="20" />
        </button>
        <button class="focus-topbar-btn focus-util-btn" title="返回首页" aria-label="返回首页" @click="goHome">
          <ControlIconSvg name="home" />
        </button>
        <button class="focus-topbar-btn focus-util-btn" title="系统设置" aria-label="系统设置" @click="openSettings">
          <ControlIconSvg name="settings" />
        </button>
      </div>
    </header>

    <!-- 中央 24 点聚焦操作区 -->
    <div class="focus-arena-main">
      <section class="arena-panel focus-math-arena" aria-label="24点能量融合操作区">
        <!-- 紧凑星宝状态条 -->
        <div class="focus-math-status-strip">
          <span class="focus-math-feedback-text" aria-live="polite">
            <ControlIconSvg
              :name="
                math24.mascotMood === 'celebrate'
                  ? 'sparkle'
                  : math24.mascotMood === 'encourage'
                    ? 'lightbulb'
                    : 'rocket'
              "
              :size="16"
            />
            {{ board.feedbackText }}
          </span>
          <span class="step-chip" style="flex-shrink: 0">目标：24</span>
        </div>

        <!-- 新手 3 步引导横幅：计时已暂停，跟着步骤点一次就会了 -->
        <Transition name="guide-banner">
          <div v-if="guideActive" class="guide-banner" role="status">
            <div class="guide-steps" aria-hidden="true">
              <span
                v-for="n in 3"
                :key="n"
                class="guide-step-dot"
                :class="{ current: guideStep === n, done: guideStep > n }"
              >
                {{ n }}
              </span>
            </div>
            <Transition name="guide-step-text" mode="out-in">
              <span :key="guideStep" class="guide-banner-text">{{ guideText }}</span>
            </Transition>
            <span class="guide-banner-timer">计时已暂停</span>
            <button class="btn-soft guide-skip-btn" @click="skipGuide">跳过引导</button>
          </div>
        </Transition>

        <!-- 能量融合反应堆（完成态原地切换，避免卸载导致舞台跳动） -->
        <div
          class="fusion-reactor"
          :class="{
            'is-armed': !isFinishedQuestion && isArmed,
            'is-solved': isFinishedQuestion && board.questionStatus === 'solved',
            'is-skipped': isFinishedQuestion && board.questionStatus === 'skipped',
          }"
          :style="!isFinishedQuestion && opMeta ? { '--reactor-color': opMeta.coreGlow } : undefined"
          aria-label="能量融合反应堆"
        >
          <template v-if="!isFinishedQuestion">
            <span class="reactor-slot" :class="selectedValText ? 'filled' : 'waiting'">
              {{ selectedValText ?? '?' }}
            </span>
            <span class="reactor-beam" :class="{ lit: Boolean(selectedValText) }"></span>
            <span
              class="reactor-core"
              :class="{ lit: Boolean(opMeta) }"
              :style="opMeta ? { '--core-bg': opMeta.coreBg, '--core-glow': opMeta.coreGlow } : undefined"
            >
              <ControlIconSvg v-if="!board.selectedOp" name="sparkle" :size="18" />
              <template v-else>{{ formatOperatorSymbol(board.selectedOp) }}</template>
            </span>
            <span class="reactor-beam" :class="{ lit: isArmed }"></span>
            <span class="reactor-slot" :class="{ waiting: isArmed }">
              {{ isArmed ? '选卡' : '?' }}
            </span>
            <span class="reactor-target">
              <ControlIconSvg name="bolt" :size="12" />
              目标 24
            </span>
          </template>
          <div v-else class="reactor-finished-summary">
            <ControlIconSvg :name="board.questionStatus === 'solved' ? 'sparkle' : 'book'" :size="18" />
            <span v-if="board.questionStatus === 'solved'">
              破题完成：<strong>{{ board.lastExpression }} = 24</strong>
            </span>
            <span v-else>
              参考解法：<strong>{{ puzzle?.bestExpression ?? '' }} = 24</strong>
            </span>
          </div>
        </div>

        <!-- 步骤轨迹（单行定高，避免从 0 步到多步撑高跳动） -->
        <div class="steps-trail" :class="{ 'is-empty': board.stepsLog.length === 0 }">
          <template v-if="board.stepsLog.length > 0">
            <span v-for="(stepText, idx) in board.stepsLog" :key="idx" class="step-chip">
              第{{ idx + 1 }}步：{{ stepText }}
            </span>
          </template>
          <span v-else class="steps-trail-empty"> 选两张数字卡 + 运算符号，合成 24（快捷键 1~4 和 +-*/） </span>
        </div>

        <!-- 数字卡片舞台（固定 4 槽位，合并后原槽位变为虚线占位凹槽） -->
        <div
          ref="cardsStageEl"
          class="cards-stage"
          :class="{ 'has-first-only': Boolean(selectedCard && !board.selectedOp) }"
          :data-count="board.cards.length"
        >
          <template v-for="(card, slotIdx) in cardSlots" :key="card ? card.id : `empty-slot-${slotIdx}`">
            <button
              v-if="card"
              :ref="(el) => setCardRef(card.id, el)"
              :class="cardClasses(card)"
              :disabled="isFinishedQuestion"
              :aria-pressed="board.selectedCardId === card.id"
              :aria-label="`数字卡片 ${getCardFraction(card).toString()}`"
              @click="triggerCardAction(card.id)"
              @pointerdown="onCardPointerDown($event, card)"
              @pointermove="onCardPointerMove($event, card)"
              @pointerup="onCardPointerUp($event, card)"
              @pointercancel="onCardPointerCancel($event)"
            >
              <span class="num-card-shine" aria-hidden="true"></span>
              <template v-if="board.selectedCardId === card.id">
                <span class="num-card-lock-frame" aria-hidden="true"></span>
                <span class="num-card-selected-badge">
                  <ControlIconSvg name="bolt" :size="12" />
                  已选中
                </span>
              </template>
              <span v-if="hintBadgeFor(card) === 1" class="hint-step-badge" aria-hidden="true">①</span>
              <span v-else-if="hintBadgeFor(card) === 2" class="hint-step-badge" aria-hidden="true">②</span>
              <span class="num-card-hotkey">{{ slotIdx + 1 }}</span>
              <span v-if="getPokerLabel(card)" class="num-card-poker">{{ getPokerLabel(card) }}</span>

              <div v-if="getCardFraction(card).isInteger()" class="num-card-value">
                {{ getCardFraction(card).n }}
              </div>
              <div
                v-else
                class="fraction-stack"
                :aria-label="`${getCardFraction(card).n} 分之 ${getCardFraction(card).d}`"
              >
                <span class="fraction-num">{{ getCardFraction(card).n }}</span>
                <span class="fraction-bar"></span>
                <span class="fraction-den">{{ getCardFraction(card).d }}</span>
              </div>

              <span v-if="!card.isOriginal" class="num-card-expr" :title="card.expr">
                {{ card.expr }}
              </span>
            </button>
            <div v-else class="num-card-slot-empty" aria-hidden="true">
              <span class="num-card-slot-dot">
                <ControlIconSvg name="sparkle" :size="16" />
              </span>
              <span class="num-card-slot-label">已融合</span>
            </div>
          </template>
        </div>

        <!-- 四则运算符球（大号卡通泡泡风格） -->
        <div class="operators-row" role="group" aria-label="四则运算符号">
          <button
            v-for="op in OPERATORS"
            :key="op"
            :ref="(el) => setOpRef(op, el)"
            class="op-orb"
            :class="[
              OPERATOR_META[op].cls,
              { active: board.selectedOp === op },
              { 'guide-highlight': guideActive && guideStep === 2 && op === '+' },
            ]"
            :disabled="isFinishedQuestion || (guideActive && (guideStep !== 2 || op !== '+'))"
            :aria-pressed="board.selectedOp === op"
            :aria-label="`运算符 ${formatOperatorSymbol(op)}`"
            @click="triggerOperatorAction(op)"
          >
            <svg v-if="op === '+'" class="op-orb-svg" viewBox="0 0 64 64" aria-hidden="true">
              <path d="M32 13V51M13 32H51" stroke="currentColor" stroke-width="11" stroke-linecap="round" />
            </svg>
            <svg v-else-if="op === '-'" class="op-orb-svg" viewBox="0 0 64 64" aria-hidden="true">
              <path d="M13 32H51" stroke="currentColor" stroke-width="11" stroke-linecap="round" />
            </svg>
            <svg v-else-if="op === '*'" class="op-orb-svg" viewBox="0 0 64 64" aria-hidden="true">
              <path d="M17 17L47 47M47 17L17 47" stroke="currentColor" stroke-width="11" stroke-linecap="round" />
            </svg>
            <svg v-else class="op-orb-svg" viewBox="0 0 64 64" aria-hidden="true">
              <path d="M13 32H51" stroke="currentColor" stroke-width="10.5" stroke-linecap="round" />
              <circle cx="32" cy="16" r="6.5" fill="currentColor" />
              <circle cx="32" cy="48" r="6.5" fill="currentColor" />
            </svg>
          </button>
        </div>

        <!-- 渐进提示横幅 -->
        <div v-if="math24.activeHintBanner && !isFinishedQuestion" class="hint-banner focus-hint-banner">
          <div class="hint-banner-title">
            <ControlIconSvg name="sparkle" :size="14" />
            {{ math24.activeHintBanner.title }}
          </div>
          <div class="hint-banner-msg">{{ math24.activeHintBanner.message }}</div>
        </div>
      </section>
    </div>

    <!-- 底部固定操作与结算坞（无需滚动直接点击下一题） -->
    <footer
      class="focus-bottom-dock"
      :class="{
        'is-answered': isFinishedQuestion,
        'is-correct': isFinishedQuestion && board.questionStatus === 'solved',
        'is-wrong': isFinishedQuestion && board.questionStatus === 'skipped',
      }"
    >
      <div v-if="!isFinishedQuestion" class="focus-dock-inner dock-action-bar">
        <button
          class="dock-action-btn"
          :class="{ 'undo-pulse': undoPulse }"
          :disabled="guideActive || board.history.length === 0"
          title="撤回上一步 (Z)"
          @click="triggerUndoAction"
        >
          <span class="dock-action-icon">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.3"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M9 14 4 9l5-5" />
              <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
            </svg>
          </span>
          <span class="dock-action-label">撤回<kbd class="kbd-hint">Z</kbd></span>
        </button>

        <button
          class="dock-action-btn is-accent-hint"
          :disabled="guideActive || board.hintLevel >= 3"
          title="查看提示 (H)"
          @click="math24.handleRequestHint()"
        >
          <span class="dock-action-icon">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.3"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path
                d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"
              />
              <path d="M9 18h6" />
              <path d="M10 22h4" />
            </svg>
            <span v-if="hintsLeftText" class="dock-action-badge">{{ hintsLeftText.replace(/[()]/g, '') }}</span>
          </span>
          <span class="dock-action-label">提示<kbd class="kbd-hint">H</kbd></span>
        </button>

        <button
          class="dock-action-btn is-accent-skip"
          :disabled="guideActive"
          title="跳过本题"
          @click="math24.handleSkipQuestion()"
        >
          <span class="dock-action-icon">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.3"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <polygon points="5 4 15 12 5 20 5 4" />
              <line x1="19" y1="5" x2="19" y2="19" />
            </svg>
          </span>
          <span class="dock-action-label">跳过</span>
        </button>

        <div class="dock-more-wrap">
          <button
            class="dock-action-btn"
            :disabled="guideActive"
            :aria-expanded="moreMenuOpen"
            aria-haspopup="menu"
            title="更多操作"
            @click="toggleMoreMenu"
          >
            <span class="dock-action-icon">
              <ControlIconSvg name="menu" :size="20" />
            </span>
            <span class="dock-action-label">更多</span>
          </button>
          <Transition name="dock-more">
            <div v-if="moreMenuOpen" class="dock-more-popover" role="menu" aria-label="更多操作">
              <button
                class="dock-more-item"
                :class="{ 'is-bookmarked': isBookmarked }"
                :disabled="guideActive"
                role="menuitem"
                :title="isBookmarked ? '从我的收藏移除' : '收藏本题'"
                @click="moreToggleBookmark"
              >
                <span class="dock-action-icon">
                  <svg
                    viewBox="0 0 24 24"
                    :fill="isBookmarked ? 'currentColor' : 'none'"
                    stroke="currentColor"
                    stroke-width="2.2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <polygon
                      points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"
                    />
                  </svg>
                </span>
                <span>{{ isBookmarked ? '已收藏' : '收藏' }}</span>
              </button>
              <button
                class="dock-more-item"
                :disabled="guideActive || board.history.length === 0"
                role="menuitem"
                title="重置本题 (R)"
                @click="moreResetBoard"
              >
                <span class="dock-action-icon">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.3"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                    <path d="M3 3v5h5" />
                  </svg>
                </span>
                <span>重置<kbd class="kbd-hint">R</kbd></span>
              </button>
              <button
                v-if="isEndlessOrBlitz && session.results.length > 0"
                class="dock-more-item is-accent-finish"
                :disabled="guideActive"
                role="menuitem"
                title="提前结算战绩"
                @click="moreFinishSession"
              >
                <span class="dock-action-icon">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.3"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
                    <line x1="4" y1="22" x2="4" y2="15" />
                  </svg>
                </span>
                <span>结算</span>
              </button>
            </div>
          </Transition>
        </div>
      </div>

      <div v-else class="focus-dock-inner focus-dock-feedback-col">
        <div class="focus-dock-feedback">
          <div class="focus-feedback-copy">
            <template v-if="board.questionStatus === 'solved'">
              <div class="focus-feedback-title txt-correct">
                <span class="focus-feedback-icon">
                  <ControlIconSvg name="sparkle" :size="20" />
                </span>
                <span>破题成功！+{{ lastResult?.pointsEarned ?? 0 }} 分</span>
              </div>
              <p class="focus-feedback-explain">
                你的算式：<strong>{{ board.lastExpression }} = 24</strong>
              </p>
            </template>
            <template v-else>
              <div class="focus-feedback-title txt-wrong">
                <span class="focus-feedback-icon">
                  <ControlIconSvg name="book" :size="20" />
                </span>
                <span v-if="session.isTrial">本题已跳过，试一题不进错题本</span>
                <span v-else>本题已跳过并收入错题本</span>
              </div>
              <p class="focus-feedback-explain">
                参考解法：<strong>{{ puzzle?.bestExpression ?? '' }} = 24</strong>
              </p>
            </template>
          </div>

          <div class="focus-feedback-actions">
            <button v-if="math24.currentSolutions.length > 0" class="btn-soft" @click="math24.toggleAllSolutions()">
              <ControlIconSvg :name="math24.showAllSolutions ? 'chevron-up' : 'chevron-down'" :size="14" />
              {{ math24.showAllSolutions ? '收起解法' : `全部解法 (${math24.currentSolutions.length})` }}
            </button>
            <button
              class="btn-cosmic focus-next-btn"
              :class="board.questionStatus === 'solved' ? 'btn-emerald' : 'btn-gold'"
              @click="math24.goToNextQuestion()"
            >
              <span class="focus-next-label">
                <ControlIconSvg :name="isLastFixedQuestion ? 'trophy' : 'chevron-right'" :size="15" />
                {{ isLastFixedQuestion ? '完成并查看战绩' : '下一题' }}
              </span>
              <kbd class="kbd-hint kbd-on-primary">Enter</kbd>
            </button>
          </div>
        </div>

        <div v-if="math24.showAllSolutions && math24.currentSolutions.length > 0" class="alt-solutions-list">
          <span v-for="(sol, sIdx) in math24.currentSolutions.slice(0, 8)" :key="sIdx" class="alt-sol-chip">
            {{ sol.expression }} = 24
          </span>
        </div>
      </div>
    </footer>

    <!-- 手动暂停遮罩：继续 / 重开本局 / 退出，进度已保存 -->
    <div
      v-if="isPaused"
      ref="pauseDialogRef"
      class="pause-overlay"
      :class="{ 'is-resuming': isResuming }"
      role="dialog"
      aria-modal="true"
      aria-label="对局已暂停"
    >
      <div class="pause-card">
        <h2 class="pause-title">休息一下</h2>
        <p class="pause-clock">{{ session.timeLimitMs !== null ? '还剩' : '已用时' }} {{ formatClock(remainingMs) }}</p>
        <p class="pause-saved">进度已保存，随时可以回来继续</p>
        <div class="pause-actions">
          <button class="btn-cosmic btn-emerald pause-action-btn" autofocus @click="resumeGame">继续</button>
          <button class="btn-soft pause-action-btn" @click="restartPausedQuestion">重开本局</button>
          <button class="btn-soft pause-action-btn" @click="exitPausedGame">退出到大厅</button>
        </div>
      </div>
    </div>
  </div>

  <!-- 无对局兜底：直链/刷新进入对局页时若无进行中的对局，上面 v-if 不渲染；
       这里给一句提示和回大厅的路，绝不再出现永久空白。正常流程下
       守卫 + 上面的 watcher 会直接带回大厅，这个空态只是最后一道防线。 -->
  <div v-else class="focus-arena-shell" data-testid="no-session-empty-state" style="align-items: center; justify-content: center; text-align: center">
    <section class="glass-panel" style="padding: var(--ss-space-6) var(--ss-space-8); display: flex; flex-direction: column; gap: var(--ss-space-3); align-items: center">
      <h2 style="font-weight: 900; font-size: var(--ss-font-size-lg)">还没有开始的对局</h2>
      <p style="color: var(--text-secondary)">直接打开的对局链接没有进行中的对局，先回大厅开始一局吧。</p>
      <button class="btn-cosmic btn-gold" data-testid="back-to-lobby" @click="exitToLobby">返回大厅</button>
    </section>
  </div>
</template>

<style scoped>

/* 第 9 项：拖拽合并。卡片 touch-action:none 让触屏拖拽不触发页面滚动；
 * 目标卡高亮、幽灵牌跟随、无效松手轻抖回弹。只动 transform/opacity。 */
.num-card {
  touch-action: none;
}

.num-card.dragging {
  opacity: 0.35;
}

.num-card.drag-target {
  border-color: var(--accent-cyan);
  box-shadow:
    0 8px 0 var(--card-shadow),
    0 0 26px color-mix(in srgb, var(--accent-cyan) 70%, transparent);
  transform: translateY(-6px) scale(1.06);
  transition:
    transform 120ms ease-out,
    box-shadow 120ms ease-out,
    border-color 120ms ease-out;
}

.num-card.drag-invalid {
  animation: shakeGentle 0.45s ease-in-out;
}

.drag-ghost {
  position: fixed;
  left: 0;
  top: 0;
  z-index: 65;
  pointer-events: none;
  border-radius: var(--ss-radius-2xl);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-on-brand);
  font-family: var(--ss-font-family-number);
  font-weight: var(--ss-weight-black);
  border: 3px solid var(--border-on-brand);
  box-shadow: 0 12px 26px rgba(0, 0, 0, 0.35);
  will-change: transform;
}

body.reduced-motion .num-card.drag-target {
  transform: none;
  transition-duration: 150ms;
}

/* 第 10 项：提示可视化。复用 readyInvite 呼吸高亮，换紫色区分；2 级加序号徽标；只动 transform/opacity。 */
.num-card.hint-highlight {
  border-color: var(--accent-purple);
  box-shadow:
    0 8px 0 var(--card-shadow),
    0 0 26px color-mix(in srgb, var(--accent-purple) 70%, transparent);
  animation: readyInvite 1.35s ease-in-out infinite;
}

.hint-step-badge {
  position: absolute;
  top: -10px;
  right: -8px;
  z-index: 7;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--accent-purple);
  color: #ffffff;
  font-size: var(--ss-font-size-base);
  font-weight: 900;
  border: 2px solid var(--surface-card);
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.3);
  pointer-events: none;
  animation: badgePop 260ms cubic-bezier(0.34, 1.56, 0.64, 1);
}

body.reduced-motion .num-card.hint-highlight {
  animation: none;
}

/* 第 11 项：死路识别——撤回按钮脉冲高亮一次（金色光晕扩散 + 轻微放大）；只动 transform/opacity 相关。 */
.dock-action-btn.undo-pulse {
  animation: undoPulse 1.5s ease-out 1;
}

@keyframes undoPulse {
  0% {
    box-shadow: 0 0 0 0 rgba(251, 191, 36, 0.55);
    transform: scale(1);
  }
  40% {
    box-shadow: 0 0 0 12px rgba(251, 191, 36, 0);
    transform: scale(1.08);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(251, 191, 36, 0);
    transform: scale(1);
  }
}

body.reduced-motion .dock-action-btn.undo-pulse {
  animation-duration: 150ms;
}

/* 试一题标识：金色描边，提醒这局不计入正式战绩 */
.trial-badge {
  background: var(--accent-gold-soft);
  border-color: var(--accent-gold);
  color: var(--accent-gold-bright);
  white-space: nowrap;
}

.guide-banner {
  display: flex;
  align-items: center;
  gap: var(--ss-space-2);
  flex-wrap: wrap;
  padding: var(--ss-space-2) var(--ss-space-3);
  margin-bottom: var(--ss-space-3);
  border-radius: var(--ss-radius-lg);
  background: var(--accent-gold-soft);
  border: 1.5px solid var(--accent-gold);
}

.guide-steps {
  display: flex;
  gap: var(--ss-space-2);
}

.guide-step-dot {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--ss-font-size-sm);
  font-weight: 900;
  background: var(--surface-option);
  color: var(--text-muted);
  border: 1px solid var(--border-soft);
  transition:
    background-color 160ms ease-out,
    color 160ms ease-out,
    border-color 160ms ease-out;
}

.guide-step-dot.current {
  background: var(--accent-gold);
  color: #1a1200;
  border-color: var(--accent-gold);
}

.guide-step-dot.done {
  background: var(--accent-emerald);
  color: #ffffff;
  border-color: var(--accent-emerald);
}

.guide-banner-text {
  flex: 1;
  min-width: 160px;
  font-size: var(--ss-font-size-base);
  font-weight: 800;
  color: var(--text-primary);
}

.guide-banner-timer {
  font-size: var(--ss-font-size-xs);
  font-weight: 800;
  color: var(--accent-gold-bright);
  white-space: nowrap;
}

.guide-skip-btn {
  position: relative;
  padding: var(--ss-space-2) var(--ss-space-3);
  font-size: var(--ss-font-size-sm);
}

/* 第一批第 6 项：引导跳过按钮视觉高度不变，用透明热区扩展到 44px 触摸目标（不撑高横幅） */
.guide-skip-btn::after {
  content: '';
  position: absolute;
  inset: -8px -10px;
}

.guide-highlight {
  outline: 3px solid var(--accent-gold);
  outline-offset: 3px;
  animation: guide-pulse 1.2s ease-in-out infinite;
}

@keyframes guide-pulse {
  0%,
  100% {
    box-shadow: 0 0 0 0 rgba(251, 191, 36, 0.45);
  }
  50% {
    box-shadow: 0 0 0 10px rgba(251, 191, 36, 0);
  }
}

body.reduced-motion .guide-highlight {
  animation: none;
}

/* 引导横幅动效：入场 200ms 上滑淡入，出场 150ms 缩小淡出再让位；只动 transform/opacity，不动布局高度 */
.guide-banner-enter-active {
  transition:
    opacity 200ms ease-out,
    transform 200ms ease-out;
}

.guide-banner-leave-active {
  transition:
    opacity 150ms ease-in,
    transform 150ms ease-in;
}

.guide-banner-enter-from {
  opacity: 0;
  transform: translateY(-6px);
}

.guide-banner-leave-to {
  opacity: 0;
  transform: translateY(-4px) scale(0.97);
}

/* 步骤文案 160ms 交叉淡入（out-in：旧文案先淡出、新文案再淡入，避免双文案并排撑高横幅） */
.guide-step-text-enter-active,
.guide-step-text-leave-active {
  transition:
    opacity 160ms ease-out,
    transform 160ms ease-out;
}

.guide-step-text-enter-from {
  opacity: 0;
  transform: translateY(2px);
}

.guide-step-text-leave-to {
  opacity: 0;
  transform: translateY(-2px);
}

body.reduced-motion .guide-banner-enter-active,
body.reduced-motion .guide-banner-leave-active,
body.reduced-motion .guide-step-text-enter-active,
body.reduced-motion .guide-step-text-leave-active {
  transition-duration: 150ms;
}

body.reduced-motion .guide-banner-enter-from,
body.reduced-motion .guide-banner-leave-to,
body.reduced-motion .guide-step-text-enter-from,
body.reduced-motion .guide-step-text-leave-to {
  transform: none;
}

@media (prefers-reduced-motion: reduce) {
  .guide-banner-enter-active,
  .guide-banner-leave-active,
  .guide-step-text-enter-active,
  .guide-step-text-leave-active {
    transition-duration: 150ms;
  }

  .guide-banner-enter-from,
  .guide-banner-leave-to,
  .guide-step-text-enter-from,
  .guide-step-text-leave-to {
    transform: none;
  }
}

/* 底部坞“更多”菜单：向上弹出，图标 + 文字标签保留 */
.dock-more-wrap {
  position: relative;
  display: flex;
  min-width: 0;
}

.dock-more-wrap .dock-action-btn {
  flex: 1;
  width: 100%;
}

.dock-more-popover {
  position: absolute;
  right: 0;
  bottom: calc(100% + 8px);
  z-index: 130;
  display: flex;
  flex-direction: column;
  gap: var(--ss-space-1);
  min-width: 168px;
  padding: var(--ss-space-2);
  border-radius: var(--ss-radius-lg);
  background: var(--surface-card);
  border: 1.5px solid var(--border-soft);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
}

.dock-more-item {
  display: flex;
  align-items: center;
  gap: var(--ss-space-2);
  min-height: 44px;
  padding: var(--ss-space-2) var(--ss-space-3);
  border-radius: var(--ss-radius-md);
  background: transparent;
  border: none;
  color: var(--text-primary);
  font-size: var(--ss-font-size-base);
  font-weight: 800;
  cursor: pointer;
  text-align: left;
  white-space: nowrap;
}

.dock-more-item:hover:not(:disabled) {
  background: var(--surface-inset);
}

.dock-more-item:disabled {
  opacity: 0.38;
  cursor: not-allowed;
}

.dock-more-item.is-bookmarked,
.dock-more-item.is-accent-finish {
  color: var(--accent-gold-bright);
}

/* 更多菜单 200ms 进 / 150ms 出，只动 transform/opacity */
.dock-more-enter-active {
  transition:
    opacity 200ms ease-out,
    transform 200ms ease-out;
}

.dock-more-leave-active {
  transition:
    opacity 150ms ease-in,
    transform 150ms ease-in;
}

.dock-more-enter-from {
  opacity: 0;
  transform: translateY(6px);
}

.dock-more-leave-to {
  opacity: 0;
  transform: translateY(4px);
}

body.reduced-motion .dock-more-enter-active,
body.reduced-motion .dock-more-leave-active {
  transition-duration: 150ms;
}

body.reduced-motion .dock-more-enter-from,
body.reduced-motion .dock-more-leave-to {
  transform: none;
}

@media (prefers-reduced-motion: reduce) {
  .dock-more-enter-active,
  .dock-more-leave-active {
    transition-duration: 150ms;
  }

  .dock-more-enter-from,
  .dock-more-leave-to {
    transform: none;
  }
}

/* 显式暂停：按钮不小于 44px；遮罩入场 200ms，出场（恢复）300ms 淡出，只动 transform/opacity */
.pause-btn {
  min-width: 44px;
  min-height: 44px;
}

.pause-overlay {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--ss-space-4);
  background: rgba(5, 8, 24, 0.62);
  animation: pause-overlay-in 200ms ease-out;
  transition: opacity 300ms ease-out;
}

.pause-overlay.is-resuming {
  opacity: 0;
  pointer-events: none;
}

@keyframes pause-overlay-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

.pause-card {
  width: min(360px, 100%);
  padding: var(--ss-space-6) var(--ss-space-6);
  border-radius: var(--ss-radius-lg);
  text-align: center;
  background: var(--surface-card);
  border: 1.5px solid var(--border-soft);
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.35);
  animation: pause-card-in 200ms ease-out;
}

@keyframes pause-card-in {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.97);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.pause-title {
  margin: 0 0 var(--ss-space-2);
  font-size: var(--ss-font-size-2xl);
  font-weight: 900;
  color: var(--text-primary);
}

.pause-clock {
  margin: 0 0 var(--ss-space-1);
  font-size: var(--ss-font-size-lg);
  font-weight: 800;
  color: var(--text-primary);
}

.pause-saved {
  margin: 0 0 var(--ss-space-4);
  font-size: var(--ss-font-size-sm);
  color: var(--text-muted);
}

.pause-actions {
  display: flex;
  flex-direction: column;
  gap: var(--ss-space-2);
}

.pause-action-btn {
  min-height: 44px;
  justify-content: center;
}

body.reduced-motion .pause-overlay,
body.reduced-motion .pause-card {
  animation-duration: 150ms;
}

body.reduced-motion .pause-overlay {
  transition-duration: 150ms;
}

@media (prefers-reduced-motion: reduce) {
  .pause-overlay,
  .pause-card {
    animation-duration: 150ms;
  }

  .pause-overlay {
    transition-duration: 150ms;
  }
}
</style>
