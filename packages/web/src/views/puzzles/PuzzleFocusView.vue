<script setup lang="ts">
import '@/styles/puzzles.css';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, defineAsyncComponent } from 'vue';
import { useRouter } from 'vue-router';
import { usePopoverDismiss } from '@/composables/usePopoverDismiss';
import { contentCatalog } from '@/application/contentCatalog';
const ShapeStage = defineAsyncComponent(() => import('@/views/puzzles/stages/ShapeStage.vue'));
const ChickenStage = defineAsyncComponent(() => import('@/views/puzzles/stages/ChickenStage.vue'));
const TreeStage = defineAsyncComponent(() => import('@/views/puzzles/stages/TreeStage.vue'));
const TriangleStage = defineAsyncComponent(() => import('@/views/puzzles/stages/TriangleStage.vue'));
const JourneyStage = defineAsyncComponent(() => import('@/views/puzzles/stages/JourneyStage.vue'));
const TankStage = defineAsyncComponent(() => import('@/views/puzzles/stages/TankStage.vue'));
const QueueStage = defineAsyncComponent(() => import('@/views/puzzles/stages/QueueStage.vue'));
const BalanceStage = defineAsyncComponent(() => import('@/views/puzzles/stages/BalanceStage.vue'));
const SegmentStage = defineAsyncComponent(() => import('@/views/puzzles/stages/SegmentStage.vue'));
const CombinationStage = defineAsyncComponent(() => import('@/views/puzzles/stages/CombinationStage.vue'));
const SubstitutionStage = defineAsyncComponent(() => import('@/views/puzzles/stages/SubstitutionStage.vue'));
const AverageStage = defineAsyncComponent(() => import('@/views/puzzles/stages/AverageStage.vue'));
const AreaStage = defineAsyncComponent(() => import('@/views/puzzles/stages/AreaStage.vue'));
const RemainderStage = defineAsyncComponent(() => import('@/views/puzzles/stages/RemainderStage.vue'));
const SurplusStage = defineAsyncComponent(() => import('@/views/puzzles/stages/SurplusStage.vue'));
const CycleStage = defineAsyncComponent(() => import('@/views/puzzles/stages/CycleStage.vue'));
import { buildDemo } from '@/core/puzzles/demoScript';
import { buildCheckpoint } from '@/core/puzzles/checkpoint';
import { learningGoal } from '@/core/puzzles/learningGoal';
import { thinkingHints } from '@/core/puzzles/thinkingHints';
import ThinkingHintPanel from '@/views/puzzles/ThinkingHintPanel.vue';
import {
  isSolidRect,
  makeRect,
  occupiedSet,
  tallyShapes,
  type FoundRect,
  type GridCell,
} from '@/core/puzzles/geometry';
import { chineseVoiceReady, narrator } from '@/infrastructure/audio/narrator';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { sharedActivityCache } from '@/stores';
import { useMath24Store } from '@/stores/useMath24Store';
import { usePuzzlePlayer } from '@/views/puzzles/usePuzzlePlayer';
import AttentionFrame from '@/views/puzzles/AttentionFrame.vue';
import ErrorScaffold from '@/views/puzzles/ErrorScaffold.vue';
import PuzzleCaption from '@/views/puzzles/PuzzleCaption.vue';
import PuzzleCheckpointCard from '@/views/puzzles/PuzzleCheckpoint.vue';
import { attentionForCue } from '@/core/puzzles/attention';
import { puzzleSpeedOption } from '@/core/puzzles/puzzleRhythm';
import {
  cameraScale,
  completionStars,
  CONFETTI_COUNT,
  scrubStepIndex,
  swipeDirection,
  stepAccent,
} from '@/core/puzzles/choreography';
import StarMascot from '@/components/common/StarMascot.vue';
import { puzzleCompanionLine } from '@/core/scene/xingyaStates';
import type { PuzzleSpeed } from '@/core/puzzles/puzzleRhythm';
import { variantId } from '@/core/puzzles/variants';
import MasteryCheckPanel from '@/views/puzzles/MasteryCheckPanel.vue';
import { isMastered, loadMastery, markMastered, type MasteryScaffoldRequest } from '@/core/puzzles/masteryCheck';
import { recordPuzzleListen } from '@/core/puzzles/puzzleStats';

const props = defineProps<{
  id: string;
}>();

const router = useRouter();
const math24 = useMath24Store();

const seen = ref<string[]>([]);
// 掌握与听完分开记：mastery 用 starsprout.puzzle.mastery.v1，按例题 id 记，
// 变式检验全对也标到例题上，大厅徽章才查得到。
const mastery = ref(loadMastery());
// 第 8 项答错的拆解请求（第 9 项支架消费）：记下是哪道检查题触发的。
const scaffoldRequest = ref<MasteryScaffoldRequest | null>(null);
const guided = ref(false);
const moreMenuOpen = ref(false);
const variantMenuOpen = ref(false);
const moreWrapRef = ref<HTMLElement | null>(null);
const moreBtnRef = ref<HTMLButtonElement | null>(null);
const variantThinkingBtnRef = ref<HTMLButtonElement | null>(null);
const variantGuidedBtnRef = ref<HTMLButtonElement | null>(null);
const variantPopoverRef = ref<HTMLElement | null>(null);

usePopoverDismiss(
  moreMenuOpen,
  () => {
    moreMenuOpen.value = false;
  },
  {
    inside: [moreWrapRef, variantGuidedBtnRef],
    returnFocusTo: moreBtnRef,
  },
);

usePopoverDismiss(
  variantMenuOpen,
  () => {
    variantMenuOpen.value = false;
  },
  {
    inside: [variantThinkingBtnRef, variantGuidedBtnRef, variantPopoverRef, moreBtnRef],
    returnFocusTo: () => variantGuidedBtnRef.value ?? variantThinkingBtnRef.value,
  },
);
const anchor = ref<GridCell | null>(null);
const hover = ref<GridCell | null>(null);
const foundKeys = ref<string[]>([]);
const hint = ref<FoundRect | null>(null);
// 思考态脚手架：已展开的渐进提示级数（0 未点，1 方向，2 关键关系，3 接近答案）。
const hintLevel = ref(0);
const triFound = ref<string[]>([]);
const flash = ref('');
const voiceHint = ref('');
// 错题拆解支架（第 9 项）：思考态入口与第 8 项答错回调共用 onRequestScaffold 通道。
const scaffoldOpen = ref(false);
const scaffoldHint = ref('');
let flashTimer = 0;

const problem = computed(() => {
  const found = contentCatalog.puzzleById(props.id) ?? contentCatalog.puzzles.bank[0];
  if (!found) throw new Error('思维题库是空的');
  return found;
});

const exampleId = computed(() => problem.value.variantOf ?? problem.value.id);
const variantLabel = computed(() => {
  if (problem.value.variantNo === 1) return ' · 变式一';
  if (problem.value.variantNo === 2) return ' · 变式二';
  if (problem.value.variantNo === 0) return ' · 随机变式';
  return '';
});
const gradeProblems = computed(() => contentCatalog.problemsByGrade(problem.value.grade));
// 当前题的例题：拆解同类题从例题生成，保证展示题面与打开的题一致。
const baseProblem = computed(() => contentCatalog.puzzleById(exampleId.value) ?? problem.value);
const currentGradeIndex = computed(() =>
  Math.max(
    0,
    gradeProblems.value.findIndex((item) => item.id === exampleId.value),
  ),
);
const prevProblem = computed(() =>
  currentGradeIndex.value > 0 ? (gradeProblems.value[currentGradeIndex.value - 1] ?? null) : null,
);
const nextProblem = computed(() =>
  currentGradeIndex.value < gradeProblems.value.length - 1
    ? (gradeProblems.value[currentGradeIndex.value + 1] ?? null)
    : null,
);

const steps = computed(() => buildDemo(problem.value, contentCatalog.puzzles.figures));
const reduced = computed(() => math24.settings.reducedMotion);
// 讲解语音与全局音效解绑：只看独立的 narrationEnabled，关音效不影响讲解。
const narrationEnabled = computed(() => math24.settings.narrationEnabled);

// 讲中检查点「你来做一步」：每题 1 个，连续播放进入关键揭晓步之前
// 停下提问；答对或「先看讲解」后继续。手动下一步/圆点/单步重播不拦截，
// 手动跳到揭晓步之后视为已看过揭晓，本轮不再提问；重播/重新开始会重置。
const checkpoint = computed(() => buildCheckpoint(problem.value, contentCatalog.puzzles.figures));
const checkpointTriggerIndex = computed(() =>
  steps.value.findIndex((step) => step.id === checkpoint.value.beforeStepId),
);
const checkpointOpen = ref(false);
const checkpointDone = ref(false);
let checkpointResolve: ((proceed: boolean) => void) | null = null;

function checkpointGate(nextIndex: number): Promise<boolean> | null {
  if (checkpointDone.value || nextIndex !== checkpointTriggerIndex.value) return null;
  checkpointOpen.value = true;
  return new Promise<boolean>((resolve) => {
    checkpointResolve = resolve;
  });
}

function resolveCheckpoint(): void {
  checkpointDone.value = true;
  checkpointOpen.value = false;
  checkpointResolve?.(true);
  checkpointResolve = null;
}

function resetCheckpoint(): void {
  checkpointDone.value = false;
  checkpointOpen.value = false;
  checkpointResolve = null;
}

/**
 * 学习统计（第 15 项）：一轮连续播放完整播完（onDone）记 1 次听讲，
 * 时长为本轮实际播放累计——playing 且不在检查点等待时计时，
 * 暂停/检查点作答/切题（未播完）的时间不计、未播完的累计丢弃。
 * 手动翻到最后一步只标听完（下方 watch），不计听讲次数与时长。
 */
let listenAccumMs = 0;
let listenStartedAt: number | null = null;
// 本轮是否从第 1 步开始连续播放过：只播最后一步到结束不算一次听讲，
// 暂停后继续仍算同一轮。
let listenFromStart = false;

function resetListenRound(): void {
  listenAccumMs = 0;
  listenStartedAt = null;
  listenFromStart = false;
}

function flushListenInterval(): void {
  if (listenStartedAt === null) return;
  listenAccumMs += Math.max(0, Date.now() - listenStartedAt);
  listenStartedAt = null;
}

const player = usePuzzlePlayer(
  steps,
  reduced,
  narrationEnabled,
  () => {
    markSeen(problem.value.id);
    flushListenInterval();
    if (listenFromStart) {
      recordPuzzleListen({
        grade: problem.value.grade,
        topic: problem.value.topic,
        durationMs: listenAccumMs,
      });
    }
    resetListenRound();
    soundEngine.playSolved();
  },
  { checkpointGate },
);

watch(
  () => [player.playing.value, player.waitingCheckpoint.value, player.stepIndex.value] as const,
  ([playing, waiting, index]) => {
    if (playing && !waiting) {
      if (index === 0) listenFromStart = true;
      if (listenStartedAt === null) listenStartedAt = Date.now();
    } else {
      flushListenInterval();
    }
  },
);

// 检查点等待中按暂停/点圆点/切题：播放器已解除等待，卡片随之收起，
// 本轮未答完不算完成，下次连续播放推进到揭晓步前会再问。
watch(
  () => player.waitingCheckpoint.value,
  (waiting) => {
    if (!waiting && checkpointOpen.value) {
      checkpointOpen.value = false;
      checkpointResolve = null;
    }
  },
);

const current = computed(() => (guided.value ? player.current.value : null));
// 舞台渲染步：单步重播 priming 时先回上一步终态（初态），再演到目标步终态。
const stageStep = computed(() => (guided.value ? player.displayStep.value : null));
// 思考态渐进提示（16 类集中映射）；展开哪一级，就高亮那一级指向的位置。
const hints = computed(() => thinkingHints(problem.value));
const hintSignal = computed(() =>
  !guided.value && hintLevel.value > 0 ? (hints.value[hintLevel.value - 1]?.signal ?? null) : null,
);
// 注意力信号跟随舞台实际渲染步：思考态默认不传信号（全亮可动手），
// 展开提示后传当前级信号指出该看哪里；重播 priming 时按初态聚焦，
// 切到目标步后再同步切换，避免提前高亮。
const attentionSignal = computed(() => (stageStep.value ? attentionForCue(stageStep.value.cue) : hintSignal.value));
const attentionActive = computed(() => guided.value || hintSignal.value !== null);
const speedOption = computed(() => puzzleSpeedOption(player.speed.value));
const cameraZoom = computed(() =>
  guided.value && !player.priming.value
    ? cameraScale(stageStep.value, {
        reduced: reduced.value,
        desktop: typeof window !== 'undefined' && window.innerWidth >= 900,
        isLast: player.stepIndex.value >= steps.value.length - 1,
      })
    : 1,
);
const companion = computed(() =>
  puzzleCompanionLine({
    checkpointOpen: checkpointOpen.value,
    finished: guided.value && player.stepIndex.value >= steps.value.length - 1,
    keyStep: Boolean(current.value && stepAccent(current.value) === 'key'),
    guided: guided.value,
  }),
);
const companionMood = computed(() => companion.value.mood);
const stars = computed(() =>
  completionStars({ mastered: mastered.value, seen: seen.value.includes(problem.value.id) }),
);
const guessOpen = ref(false);
const guessPicked = ref<string | null>(null);
function pickGuess(id: string): void {
  guessPicked.value = id;
}
function closeCompanion(): void {
  void math24.updateSettings({ puzzleCompanionEnabled: false });
}

// 减弱动效：舞台状态变化用 150ms 淡入替代补间/瞬跳。舞台实际显示步
// （含单步重播的初态→目标步）每次变化都翻转淡入动画名，重新触发淡入。
const fadeTick = ref(0);
watch(
  () => stageStep.value?.id,
  () => {
    fadeTick.value += 1;
  },
);
const reducedFadeClass = computed(() => {
  if (!guided.value || !reduced.value) return '';
  return fadeTick.value % 2 === 0 ? 'reduced-fade-a' : 'reduced-fade-b';
});
// 目标先行：开头与结尾共用同一句。思考态和引导第一步显示开头目标，
// 中间步骤收起给舞台让位，最后一步在口诀卡片旁复现同一句对照。
const goal = computed(() => learningGoal(problem.value));
// 题干/目标关键数字 L2 强调：只加呈现标记，不改题干文字。
function numberSegments(text: string): { text: string; isNumber: boolean }[] {
  return text
    .split(/(\d+(?:\.\d+)?(?:\/\d+)?)/g)
    .filter(Boolean)
    .map((part) => ({ text: part, isNumber: /^\d/.test(part) }));
}
const questionSegments = computed(() => numberSegments(problem.value.question));
const goalSegments = computed(() => numberSegments(goal.value));
const showOpeningGoal = computed(() => !guided.value || player.stepIndex.value === 0);
const showGoalReview = computed(
  () => guided.value && steps.value.length > 0 && player.stepIndex.value >= steps.value.length - 1,
);
const stepProgressPct = computed(() =>
  guided.value && steps.value.length > 0 ? Math.round(((player.stepIndex.value + 1) / steps.value.length) * 100) : 0,
);
const shapePhase = computed(() => (stageStep.value?.cue.type === 'shape' ? stageStep.value.cue.phase : 'intro'));
const targets = computed(() => {
  if (problem.value.kind !== 'shape') return [];
  return tallyShapes(problem.value.cells)
    .groups.filter((group) => {
      if (problem.value.kind !== 'shape') return false;
      if (problem.value.ask === 'squares') return group.square;
      if (problem.value.ask === 'longs') return !group.square;
      return true;
    })
    .flatMap((group) => group.rects);
});
const foundRects = computed(() => targets.value.filter((rect) => foundKeys.value.includes(rect.key)));
const preview = computed(() => {
  if (problem.value.kind !== 'shape' || !anchor.value || !hover.value) return null;
  if (anchor.value.r === hover.value.r && anchor.value.c === hover.value.c) return null;
  const rect = makeRect(anchor.value.r, anchor.value.c, hover.value.r, hover.value.c);
  return {
    rect,
    solid: isSolidRect(occupiedSet(problem.value.cells), rect.r1, rect.c1, rect.r2, rect.c2),
  };
});
const activeRect = computed(() => {
  const step = stageStep.value;
  if (!step || step.cue.type !== 'shape' || step.cue.phase !== 'sweep') return null;
  return step.cue.rects[player.sweepIndex.value] ?? null;
});
const sweepText = computed(() => {
  const step = stageStep.value;
  if (!step || step.cue.type !== 'shape' || step.cue.phase !== 'sweep') return '';
  const rect = step.cue.rects[player.sweepIndex.value];
  if (!rect) return '';
  const name = rect.square ? `边长 ${rect.rows} 的正方形` : `高 ${rect.rows}、宽 ${rect.cols} 的长方形`;
  return `第 ${player.sweepIndex.value + 1} / ${step.cue.rects.length} 个 · ${name}`;
});

watch(
  () => problem.value.id,
  () => {
    // 切题时未播完的听讲不计数，累计时长一并丢弃。
    resetListenRound();
    guided.value = false;
    moreMenuOpen.value = false;
    variantMenuOpen.value = false;
    anchor.value = null;
    hover.value = null;
    foundKeys.value = [];
    hint.value = null;
    hintLevel.value = 0;
    triFound.value = [];
    flash.value = '';
    resetCheckpoint();
    scaffoldOpen.value = false;
    scaffoldHint.value = '';
    scaffoldRequest.value = null;
  },
);

watch(
  () => [guided.value, player.stepIndex.value] as const,
  ([isGuided, index]) => {
    if (isGuided && index >= steps.value.length - 1 && steps.value.length > 0) {
      markSeen(problem.value.id);
    }
  },
);

/**
 * 打开错题拆解支架，一条通道三个入口：
 * - 思考态「卡住了？拆成小步」无参调用；
 * - 第 8 项理解检验答错点「拆小步帮帮我」，MasteryCheckPanel emit
 *   `request-scaffold` 带 MasteryScaffoldRequest，这里收下请求、把检查题的
 *   scaffoldHint 经 scaffoldHint prop 传给 ErrorScaffold 并滚到支架处；
 * - 支架已打开时孩子点「还是卡住」无参再请求，回填一句安抚提示，不重复开关。
 * 答错只拆小步、不给答案、无惩罚。
 */
function onRequestScaffold(input?: string | MasteryScaffoldRequest): void {
  if (input && typeof input === 'object') {
    scaffoldRequest.value = input;
    scaffoldHint.value = input.check.scaffoldHint;
    if (!scaffoldOpen.value) {
      scaffoldOpen.value = true;
      soundEngine.playSelect();
    }
    void nextTick(() => {
      document.querySelector('[data-error-scaffold]')?.scrollIntoView({ block: 'center', behavior: 'auto' });
    });
    return;
  }
  if (scaffoldOpen.value) {
    if (!scaffoldHint.value) scaffoldHint.value = '没关系，慢慢来，我们一小步一小步看。';
    return;
  }
  scaffoldHint.value = input ?? '';
  scaffoldOpen.value = true;
  soundEngine.playSelect();
}

function closeScaffold(): void {
  scaffoldOpen.value = false;
  scaffoldHint.value = '';
  soundEngine.playUndo();
}

function openSimilarProblem(id: string): void {
  scaffoldOpen.value = false;
  scaffoldHint.value = '';
  goProblem(id);
}

function revealHint(): void {
  if (hintLevel.value >= hints.value.length) return;
  hintLevel.value += 1;
  soundEngine.playSelect();
}

function resetHints(): void {
  hintLevel.value = 0;
  soundEngine.playUndo();
}

function startGuided(autoPlay: boolean): void {
  resetListenRound();
  scaffoldOpen.value = false;
  scaffoldHint.value = '';
  hintLevel.value = 0;
  guided.value = true;
  resetCheckpoint();
  soundEngine.playMerge('+');
  if (autoPlay) {
    player.replay();
  } else {
    player.go(0, { replay: false });
  }
}

function resetToThink(): void {
  resetListenRound();
  if (player.playing.value) player.toggle();
  resetCheckpoint();
  player.go(0, { replay: false });
  moreMenuOpen.value = false;
  variantMenuOpen.value = false;
  hintLevel.value = 0;
  guided.value = false;
  soundEngine.playUndo();
}

function toggleMoreMenu(): void {
  moreMenuOpen.value = !moreMenuOpen.value;
  if (moreMenuOpen.value) variantMenuOpen.value = false;
}

function toggleVariantMenu(): void {
  variantMenuOpen.value = !variantMenuOpen.value;
  if (variantMenuOpen.value) moreMenuOpen.value = false;
}

function jumpToStep(index: number): void {
  moreMenuOpen.value = false;
  // 手动跳转不拦截检查点；跳到揭晓步之后视为已看过揭晓，本轮不再提问。
  if (index >= checkpointTriggerIndex.value) checkpointDone.value = true;
  player.go(index);
}

function stepManually(delta: number): void {
  const target = player.stepIndex.value + delta;
  if (target >= checkpointTriggerIndex.value) checkpointDone.value = true;
  if (delta > 0) player.next();
  else player.prev();
}

// 手势（PR C）：进度 scrub、舞台左右滑切步、长按慢放、播放中点舞台暂停。
const scrubIndex = ref<number | null>(null);
let scrubbing = false;
let scrubStartX = 0;
let scrubMoved = false;
function scrubRatio(event: PointerEvent): number {
  const el = event.currentTarget as HTMLElement;
  const rect = el.getBoundingClientRect();
  return rect.width ? (event.clientX - rect.left) / rect.width : 0;
}
function onScrubDown(event: PointerEvent): void {
  scrubbing = true;
  scrubMoved = false;
  scrubStartX = event.clientX;
}
function onScrubMove(event: PointerEvent): void {
  if (!scrubbing) return;
  // 超过 6px 才算拖动 scrub；单纯点击不捕获指针，圆点 click 照常重播该步。
  if (!scrubMoved && Math.abs(event.clientX - scrubStartX) < 6) return;
  if (!scrubMoved) {
    scrubMoved = true;
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
  }
  scrubIndex.value = scrubStepIndex(scrubRatio(event), steps.value.length);
}
function onScrubUp(): void {
  if (!scrubbing) return;
  scrubbing = false;
  const target = scrubMoved ? scrubIndex.value : null;
  scrubIndex.value = null;
  scrubMoved = false;
  if (target !== null && target !== player.stepIndex.value) jumpToStep(target);
}
let stagePointer: {
  x: number;
  y: number;
  at: number;
  longTimer: number;
  slowed: boolean;
  prevSpeed: PuzzleSpeed;
} | null = null;
function onStagePointerDown(event: PointerEvent): void {
  if (!guided.value) return;
  const prevSpeed = player.speed.value;
  const state = { x: event.clientX, y: event.clientY, at: Date.now(), longTimer: 0, slowed: false, prevSpeed };
  state.longTimer = window.setTimeout(() => {
    if (stagePointer === state && player.playing.value) {
      state.slowed = true;
      player.setSpeed('slowest');
    }
  }, 500);
  stagePointer = state;
}
function onStagePointerUp(event: PointerEvent): void {
  const state = stagePointer;
  stagePointer = null;
  if (!state || !guided.value) return;
  window.clearTimeout(state.longTimer);
  if (state.slowed) {
    player.setSpeed(state.prevSpeed);
    return;
  }
  const dx = event.clientX - state.x;
  const dy = event.clientY - state.y;
  const dir = swipeDirection(dx, dy);
  if (dir !== 0) {
    const target = player.stepIndex.value + dir;
    if (target >= 0 && target < steps.value.length) stepManually(dir);
    return;
  }
  // 轻点舞台（非按钮/输入）且播放中：暂停进入可摸状态。
  const targetEl = event.target as HTMLElement;
  if (
    player.playing.value &&
    Math.hypot(dx, dy) < 10 &&
    Date.now() - state.at < 350 &&
    !targetEl.closest('button, input, a')
  ) {
    player.toggle();
  }
}
function onStagePointerCancel(): void {
  if (stagePointer) window.clearTimeout(stagePointer.longTimer);
  if (stagePointer?.slowed) player.setSpeed(stagePointer.prevSpeed);
  stagePointer = null;
}

function replayGuided(): void {
  resetCheckpoint();
  player.replay();
}

function refreshVoices(): void {
  const ready = chineseVoiceReady();
  voiceHint.value = ready === false ? '这台设备没有中文语音，讲解会显示在字幕里。' : '';
}

async function loadSeen(): Promise<void> {
  seen.value = await sharedActivityCache.loadSeenPuzzleIds();
}

const mastered = computed(() => isMastered(mastery.value, exampleId.value));

function onMastered(): void {
  mastery.value = markMastered(exampleId.value);
  showFlash('已掌握！大厅里能看到「已掌握」徽章啦。');
}

async function markSeen(id: string): Promise<void> {
  if (seen.value.includes(id)) return;
  seen.value = [...seen.value, id];
  await sharedActivityCache.saveSeenPuzzleIds(seen.value);
}

function showFlash(text: string): void {
  flash.value = text;
  if (flashTimer) window.clearTimeout(flashTimer);
  flashTimer = window.setTimeout(() => {
    flash.value = '';
  }, 2400);
}

function backToList(): void {
  soundEngine.playUndo();
  void router.push({ name: 'puzzles', query: { grade: String(problem.value.grade) } });
}

function goHome(): void {
  void router.push({ name: 'home' });
}

function goProblem(id: string): void {
  soundEngine.playSelect();
  void router.replace({ name: 'puzzle-play', params: { id } });
}

function openVariant(index: 1 | 2): void {
  variantMenuOpen.value = false;
  goProblem(variantId(exampleId.value, index));
}

function randomVariant(): void {
  variantMenuOpen.value = false;
  const seed = Date.now() % 1000000000 || 1;
  goProblem(variantId(exampleId.value, 0, seed));
}

function backToExample(): void {
  variantMenuOpen.value = false;
  goProblem(exampleId.value);
}

function openSettings(): void {
  math24.openModal('settings');
}

// 打开系统设置时暂停讲解播放，关闭后若打开前在播则恢复。
let wasPlayingBeforeSettings = false;
watch(
  () => math24.modal,
  (modal, prev) => {
    if (modal === 'settings' && prev !== 'settings') {
      wasPlayingBeforeSettings = player.playing.value;
      if (wasPlayingBeforeSettings) player.toggle();
    } else if (modal === 'none' && prev === 'settings' && wasPlayingBeforeSettings) {
      wasPlayingBeforeSettings = false;
      if (!player.playing.value) player.toggle();
    }
  },
);

function onPick(cell: GridCell): void {
  if (problem.value.kind !== 'shape') return;
  if (!anchor.value) {
    anchor.value = cell;
    soundEngine.playSelect();
    return;
  }
  if (anchor.value.r === cell.r && anchor.value.c === cell.c) {
    anchor.value = null;
    return;
  }
  const rect = makeRect(anchor.value.r, anchor.value.c, cell.r, cell.c);
  anchor.value = null;
  if (!isSolidRect(occupiedSet(problem.value.cells), rect.r1, rect.c1, rect.r2, rect.c2)) {
    soundEngine.playWrong();
    showFlash('这里有缺口，圈不住一个完整的图形。');
    return;
  }
  const wanted = targets.value.some((item) => item.key === rect.key);
  if (!wanted) {
    soundEngine.playWrong();
    showFlash(rect.square ? '这是正方形。这道题现在要找的是另一类。' : '这是长方形。这道题先只数正方形。');
    return;
  }
  if (foundKeys.value.includes(rect.key)) {
    soundEngine.playUndo();
    showFlash('这个已经圈过了。');
    return;
  }
  foundKeys.value = [...foundKeys.value, rect.key];
  if (hint.value?.key === rect.key) hint.value = null;
  if (foundKeys.value.length === targets.value.length) {
    soundEngine.playSolved();
    showFlash('全部找齐了！');
    return;
  }
  soundEngine.playMerge('+');
}

function showHint(): void {
  const next = targets.value.find((rect) => !foundKeys.value.includes(rect.key)) ?? null;
  hint.value = next;
  if (!next) showFlash('这一题的图形都找到了。');
  else soundEngine.playSelect();
}

function onTri(id: string): void {
  if (problem.value.kind !== 'triangles') return;
  if (triFound.value.includes(id)) {
    triFound.value = triFound.value.filter((item) => item !== id);
    soundEngine.playUndo();
    return;
  }
  triFound.value = [...triFound.value, id];
  const total = contentCatalog.triFigure(problem.value.figureId).triangles.length;
  if (triFound.value.length === total) {
    soundEngine.playSolved();
    showFlash('三角形都点到了！');
    return;
  }
  soundEngine.playSelect();
}

function toggleVoice(): void {
  // 独立讲解语音开关：持久化到 narrationEnabled，不动全局音效 soundEnabled。
  void math24.updateSettings({ narrationEnabled: !math24.settings.narrationEnabled });
  soundEngine.playSelect();
}

function cycleSpeed(): void {
  // 三档循环：正常 → 稍慢 → 慢放 → 正常；播放中切换会按新档重演当前步。
  player.cycleSpeed();
  soundEngine.playSelect();
}

function handleKeyDown(e: KeyboardEvent): void {
  if (math24.modal !== 'none') return;
  const tag = (e.target as HTMLElement | null)?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  // 焦点在检查点卡片内时，空格/回车用于选选项，不触发全局播放快捷键。
  if ((e.target as HTMLElement | null)?.closest?.('.puzzle-checkpoint')) return;

  if (e.key === 'Escape') {
    e.preventDefault();
    backToList();
  } else if (e.key === ' ') {
    e.preventDefault();
    if (!guided.value) startGuided(true);
    else player.toggle();
  } else if (e.key === 'ArrowLeft' && guided.value) {
    e.preventDefault();
    if (player.stepIndex.value > 0) stepManually(-1);
  } else if (e.key === 'ArrowRight' && guided.value) {
    e.preventDefault();
    if (player.stepIndex.value < steps.value.length - 1) stepManually(1);
  }
}

onMounted(() => {
  narrator.prime();
  void loadSeen();
  refreshVoices();
  window.speechSynthesis?.addEventListener('voiceschanged', refreshVoices);
  window.addEventListener('keydown', handleKeyDown);
});

onBeforeUnmount(() => {
  window.speechSynthesis?.removeEventListener('voiceschanged', refreshVoices);
  window.removeEventListener('keydown', handleKeyDown);
  if (flashTimer) window.clearTimeout(flashTimer);
});
</script>

<template>
  <div class="focus-arena-shell">
    <!-- 顶部精简状态栏 -->
    <header class="focus-topbar">
      <div class="focus-topbar-left">
        <button class="focus-topbar-btn focus-back-btn" title="返回思维题库 (Esc)" @click="backToList">
          <ControlIconSvg name="arrow-left" />
          <span class="focus-label-full">返回题库</span><span class="focus-label-short">返回</span>
        </button>
        <span class="world-badge focus-tier-badge focus-mobile-hide">
          {{ problem.grade }} 年级 · {{ problem.topic }}
        </span>
        <span
          v-if="seen.includes(problem.id)"
          class="step-chip focus-mobile-hide"
          style="border-color: var(--accent-emerald); color: var(--accent-emerald-bright)"
        >
          <ControlIconSvg name="check" :size="13" />
          已听完
        </span>
        <span v-if="mastered" class="puzzle-mastered-pill focus-mobile-hide" data-mastered-badge>
          <ControlIconSvg name="medal" :size="12" />
          已掌握
        </span>
      </div>

      <div class="focus-topbar-center">
        <div class="focus-progress-meta">
          <span class="focus-progress-title">
            {{ problem.title }}（{{ currentGradeIndex + 1 }}/{{ gradeProblems.length }}）
            <em v-if="seen.includes(problem.id)" class="focus-seen-inline">
              <ControlIconSvg name="check" :size="12" />
            </em>
          </span>
          <span class="focus-goal-text">
            <ControlIconSvg v-if="!guided" name="help" :size="13" />
            {{ guided ? `步骤 ${player.stepIndex.value + 1}/${steps.length}` : '思考中' }}
          </span>
        </div>
        <div class="hud-progress-track focus-progress-track">
          <div class="hud-progress-fill" :style="{ width: `${stepProgressPct}%` }"></div>
        </div>
      </div>

      <div class="focus-topbar-right">
        <button
          class="focus-topbar-btn focus-nav-step-btn"
          :disabled="!prevProblem"
          title="上一题"
          aria-label="上一题"
          @click="prevProblem && goProblem(prevProblem.id)"
        >
          <ControlIconSvg name="chevron-left" />
        </button>
        <button
          class="focus-topbar-btn focus-nav-step-btn"
          :disabled="!nextProblem"
          title="下一题"
          aria-label="下一题"
          @click="nextProblem && goProblem(nextProblem.id)"
        >
          <ControlIconSvg name="chevron-right" />
        </button>
        <button class="focus-topbar-btn focus-util-btn" title="返回首页" aria-label="返回首页" @click="goHome">
          <ControlIconSvg name="home" />
        </button>
        <button class="focus-topbar-btn focus-util-btn" title="系统设置" aria-label="系统设置" @click="openSettings">
          <ControlIconSvg name="settings" />
        </button>
      </div>
    </header>

    <!-- 中央聚焦动画与作答舞台 -->
    <div class="focus-arena-main">
      <div class="puzzle-paper focus-puzzle-paper">
        <div class="puzzle-q">
          <span>{{ problem.grade }} 年级 · {{ problem.topic }}{{ variantLabel }}</span>
          <h2>{{ problem.title }}</h2>
          <p>
            <template v-for="(seg, i) in questionSegments" :key="i">
              <span v-if="seg.isNumber" class="key-num">{{ seg.text }}</span>
              <template v-else>{{ seg.text }}</template>
            </template>
          </p>
          <div v-if="showOpeningGoal" class="puzzle-goal puzzle-goal-opening">
            <span class="puzzle-goal-label">
              <ControlIconSvg name="target" :size="14" />
              本题目标
            </span>
            <p class="puzzle-goal-text">
              <template v-for="(seg, i) in goalSegments" :key="i">
                <span v-if="seg.isNumber" class="key-num is-goal">{{ seg.text }}</span>
                <template v-else>{{ seg.text }}</template>
              </template>
            </p>
          </div>
        </div>

        <div
          class="puzzle-stage-shell choreo-stage"
          :class="reducedFadeClass"
          :style="{ '--puzzle-pace': player.pace.value, '--camera-zoom': cameraZoom }"
          :data-speed="player.speed.value"
          :data-reduced-fade="reducedFadeClass ? 'true' : 'false'"
          :data-priming="player.priming.value ? 'true' : 'false'"
          :data-camera="cameraZoom > 1 ? 'key' : 'wide'"
          @pointerdown="onStagePointerDown"
          @pointerup="onStagePointerUp"
          @pointercancel="onStagePointerCancel"
        >
          <AttentionFrame :signal="attentionSignal" :active="attentionActive">
            <ShapeStage
              v-if="problem.kind === 'shape'"
              :cells="problem.cells"
              :phase="shapePhase"
              :ask="problem.ask"
              :grade="problem.grade"
              :active="activeRect"
              :found="foundRects"
              :preview="preview"
              :hint="hint"
              :anchor-key="anchor ? `${anchor.r},${anchor.c}` : null"
              :sweep-text="sweepText"
              :reduced="reduced"
              :pace="player.pace.value"
              @pick="onPick"
              @hover="hover = $event"
            />
            <ChickenStage
              v-else-if="problem.kind === 'chicken'"
              :problem="problem"
              :step="stageStep"
              :playing="player.playing.value"
              :reduced="reduced"
              :pace="player.pace.value"
            />
            <TreeStage
              v-else-if="problem.kind === 'trees'"
              :problem="problem"
              :step="stageStep"
              :playing="player.playing.value"
              :reduced="reduced"
            />
            <TriangleStage
              v-else-if="problem.kind === 'triangles'"
              :problem="problem"
              :step="stageStep"
              :sweep-index="player.sweepIndex.value"
              :found-ids="triFound"
              @pick="onTri"
            />
            <JourneyStage
              v-else-if="problem.kind === 'journey'"
              :problem="problem"
              :step="stageStep"
              :playing="player.playing.value"
              :reduced="reduced"
              :pace="player.pace.value"
            />
            <TankStage
              v-else-if="problem.kind === 'tank'"
              :problem="problem"
              :step="stageStep"
              :playing="player.playing.value"
              :reduced="reduced"
              :pace="player.pace.value"
            />
            <QueueStage
              v-else-if="problem.kind === 'queue'"
              :problem="problem"
              :step="stageStep"
              :playing="player.playing.value"
            />
            <BalanceStage
              v-else-if="problem.kind === 'balance'"
              :problem="problem"
              :step="stageStep"
              :playing="player.playing.value"
              :reduced="reduced"
              :pace="player.pace.value"
            />
            <CombinationStage
              v-else-if="problem.kind === 'combination'"
              :problem="problem"
              :step="stageStep"
              :playing="player.playing.value"
            />
            <SubstitutionStage
              v-else-if="problem.kind === 'substitution'"
              :problem="problem"
              :step="stageStep"
              :playing="player.playing.value"
            />
            <AverageStage
              v-else-if="problem.kind === 'average'"
              :problem="problem"
              :step="stageStep"
              :playing="player.playing.value"
            />
            <AreaStage
              v-else-if="problem.kind === 'area'"
              :problem="problem"
              :step="stageStep"
              :playing="player.playing.value"
            />
            <RemainderStage
              v-else-if="problem.kind === 'remainder'"
              :problem="problem"
              :step="stageStep"
              :playing="player.playing.value"
              :sweep-index="player.sweepIndex.value"
            />
            <SurplusStage
              v-else-if="problem.kind === 'surplus'"
              :problem="problem"
              :step="stageStep"
              :playing="player.playing.value"
            />
            <CycleStage
              v-else-if="problem.kind === 'cycle'"
              :problem="problem"
              :step="stageStep"
              :playing="player.playing.value"
            />
            <SegmentStage
              v-else
              :problem="problem"
              :step="stageStep"
              :playing="player.playing.value"
              :reduced="reduced"
              :pace="player.pace.value"
            />
          </AttentionFrame>
        </div>
        <ErrorScaffold
          v-if="scaffoldOpen"
          :key="problem.id"
          :problem="problem"
          :figures="contentCatalog.puzzles.figures"
          :base-problem="baseProblem"
          :scaffold-hint="scaffoldHint"
          :reduced="reduced"
          @close="closeScaffold"
          @open-similar="openSimilarProblem"
          @request-scaffold="onRequestScaffold()"
        />
        <div
          v-if="guided && problem.formula && player.stepIndex.value >= steps.length - 1"
          class="puzzle-takeaway-card"
        >
          <span class="focus-inline-icon-title">
            <ControlIconSvg name="lightbulb" :size="15" />
            举一反三核心口诀
          </span>
          <strong>{{ problem.formula }}</strong>
          <div class="completion-stars" :data-stars="stars" aria-label="完成星级">
            <span
              v-for="n in 3"
              :key="n"
              class="completion-star"
              :class="{ lit: n <= stars }"
              :style="{ '--star-i': n }"
              >★</span
            >
          </div>
          <div v-if="!reduced" class="completion-confetti" aria-hidden="true">
            <i v-for="n in CONFETTI_COUNT" :key="n" :style="{ '--conf-i': n }"></i>
          </div>
        </div>

        <div v-if="showGoalReview" class="puzzle-goal puzzle-goal-review">
          <span class="puzzle-goal-label">
            <ControlIconSvg name="target" :size="14" />
            回头看目标
          </span>
          <p class="puzzle-goal-text">{{ goal }}</p>
          <p class="puzzle-goal-check">你学会了吗？能自己说说刚才的方法吗？</p>
        </div>

        <MasteryCheckPanel
          v-if="showGoalReview"
          :problem="problem"
          :figures="contentCatalog.puzzles.figures"
          :mastered="mastered"
          :data-scaffold-check="scaffoldRequest?.check.id"
          @mastered="onMastered"
          @request-scaffold="onRequestScaffold"
        />

        <p v-if="flash" class="puzzle-flash">{{ flash }}</p>
        <!-- 思考态脚手架：16 类都有提示入口，渐进展开且联动注意力高亮 -->
        <ThinkingHintPanel v-if="!guided" :hints="hints" :level="hintLevel" @reveal="revealHint" @reset="resetHints" />
        <div v-if="problem.kind === 'shape'" class="practice-row">
          <span>
            {{ guided ? `自己圈：${foundKeys.length} / ${targets.length}` : `已自己圈出：${foundKeys.length} 个图形` }}
          </span>
          <button class="btn-soft" @click="showHint">
            <ControlIconSvg name="lightbulb" :size="15" />
            帮我找下一个
          </button>
          <button
            class="btn-soft"
            @click="
              foundKeys = [];
              hint = null;
            "
          >
            清空
          </button>
        </div>
      </div>
    </div>

    <!-- 底部固定讲解与控制坞 -->
    <footer class="focus-bottom-dock focus-puzzle-dock">
      <!-- 未开始引导前：先让小朋友独立思考 & 动手试一试 -->
      <div v-if="!guided" class="focus-dock-inner focus-dock-feedback focus-think-dock">
        <div class="focus-feedback-copy">
          <div class="focus-feedback-title" style="color: var(--accent-gold)">
            <span class="focus-feedback-icon">
              <ControlIconSvg name="help" :size="20" />
            </span>
            <span>先自己想一想，也可以在上方动手试一试！</span>
          </div>
          <p class="focus-feedback-explain focus-mobile-hide">
            想好了答案，或者遇到困难时，点击右侧按钮开始一步步动画引导~
          </p>
          <button class="btn-soft guess-toggle" @click="guessOpen = !guessOpen">先猜一猜</button>
        </div>
        <div class="focus-feedback-actions">
          <button
            ref="variantThinkingBtnRef"
            class="btn-soft focus-step-btn focus-variant-btn"
            :class="{ active: variantMenuOpen }"
            :aria-expanded="variantMenuOpen"
            title="举一反三：换个数字再练"
            aria-label="举一反三：换个数字再练"
            @click="toggleVariantMenu"
          >
            <ControlIconSvg name="book" :size="15" />
            <span class="focus-variant-btn-text">换个数字</span>
          </button>
          <button
            class="btn-soft focus-step-btn"
            :class="{ active: scaffoldOpen }"
            title="卡住了？把这道题拆成小步"
            @click="onRequestScaffold()"
          >
            <ControlIconSvg name="lightbulb" :size="15" />
            <span class="focus-label-full">卡住了？拆成小步</span><span class="focus-label-short">拆成小步</span>
          </button>
          <button class="btn-soft focus-step-btn" @click="startGuided(false)">
            <ControlIconSvg name="footprints" :size="15" />
            一步步看
          </button>
          <button class="btn-cosmic btn-gold focus-play-btn" @click="startGuided(true)">
            <ControlIconSvg name="sparkle" :size="15" />
            开始分步引导
            <kbd class="kbd-hint kbd-on-primary">Space</kbd>
          </button>
        </div>
      </div>

      <div v-if="!guided && guessOpen" class="guess-panel" data-guess-panel>
        <p>先猜一猜（不计分）：{{ checkpoint.prompt }}</p>
        <div class="guess-options">
          <button
            v-for="option in checkpoint.options"
            :key="option.id"
            class="btn-soft guess-option"
            :class="{ picked: guessPicked === option.id }"
            @click="pickGuess(option.id)"
          >
            {{ option.label }}
          </button>
        </div>
        <p v-if="guessPicked" aria-live="polite">
          {{
            checkpoint.options.find((o) => o.id === guessPicked)?.correct
              ? '猜对啦！带着这个想法看讲解。'
              : '好想法！看讲解验证一下。'
          }}
        </p>
      </div>

      <!-- 已进入分步引导模式（极简单行视频播放器风格控制栏，把空间留给题目与动画） -->
      <div v-if="guided" class="focus-dock-inner puzzle-mini-dock">
        <!-- 可点击的细条步骤进度点 -->
        <div
          class="mini-step-dots scrub-track"
          role="tablist"
          aria-label="讲解步骤进度，可拖动"
          :data-scrub-index="scrubIndex ?? ''"
          @pointerdown="onScrubDown"
          @pointermove="onScrubMove"
          @pointerup="onScrubUp"
          @pointercancel="onScrubUp"
        >
          <button
            v-for="(step, index) in steps"
            :key="step.id"
            class="mini-step-dot"
            :class="{
              active: index === (scrubIndex ?? player.stepIndex.value),
              passed: index < (scrubIndex ?? player.stepIndex.value),
            }"
            :title="`${index + 1}. ${step.title}`"
            :aria-label="`跳到第 ${index + 1} 步：${step.title}`"
            @click="jumpToStep(index)"
          ></button>
        </div>

        <PuzzleCheckpointCard
          v-if="checkpointOpen"
          :checkpoint="checkpoint"
          :reduced="reduced"
          @resolved="resolveCheckpoint"
        />

        <div class="caption-companion-row">
          <span
            v-if="math24.settings.puzzleCompanionEnabled"
            class="companion-wrap"
            :key="`${problem.id}-${player.stepIndex.value}-${companionMood}`"
          >
            <StarMascot :mood="companionMood" :size="40" />
            <span class="companion-line" role="status">{{ companion.line }}</span>
            <button class="companion-close" aria-label="关闭星芽陪伴" title="关闭星芽陪伴" @click="closeCompanion">
              ×
            </button>
          </span>
          <PuzzleCaption
            :key="`${problem.id}-${player.stepIndex.value}`"
            :tag="
              scrubIndex !== null
                ? `${scrubIndex + 1}/${steps.length} ${steps[scrubIndex]?.title ?? ''}`
                : `${player.stepIndex.value + 1}/${steps.length} ${current?.title ?? ''}`
            "
            :text="current?.say ?? ''"
            :kind="problem.kind"
            :playing="player.playing.value"
            :motion-ms="current?.motionMs ?? 600"
            :reduced="reduced"
          />
        </div>
        <p v-if="voiceHint" class="dock-note">{{ voiceHint }}</p>

        <!-- 单行精简控制条 -->
        <div class="mini-player-bar">
          <button
            class="mini-ctrl-btn"
            :disabled="player.stepIndex.value === 0"
            title="上一步 (←)"
            aria-label="上一步"
            @click="stepManually(-1)"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.5"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>

          <button class="btn-cosmic mini-play-btn" @click="player.toggle()">
            <ControlIconSvg :name="player.playing.value ? 'pause' : 'play'" :size="14" />
            {{ player.playing.value ? '暂停' : '播放讲解' }}
          </button>

          <button
            class="mini-ctrl-btn"
            :disabled="player.stepIndex.value >= steps.length - 1"
            title="下一步 (→)"
            aria-label="下一步"
            @click="stepManually(1)"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.5"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>

          <button class="mini-ctrl-btn" title="重播本动画" aria-label="重播" @click="replayGuided">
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
          </button>

          <div ref="moreWrapRef" class="mini-more-wrap">
            <button
              ref="moreBtnRef"
              class="mini-ctrl-btn"
              :class="{ active: moreMenuOpen }"
              :aria-expanded="moreMenuOpen"
              title="步骤目录与语音设置"
              aria-label="更多设置"
              @click="toggleMoreMenu"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.3"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="1.5" />
                <circle cx="19" cy="12" r="1.5" />
                <circle cx="5" cy="12" r="1.5" />
              </svg>
            </button>

            <!-- 折叠气泡菜单：放低频选项与步骤跳转 -->
            <div v-if="moreMenuOpen" class="mini-more-popover">
              <div class="mini-popover-row">
                <button
                  class="btn-soft mini-pop-chip"
                  :class="{ 'active-chip': narrationEnabled }"
                  :aria-pressed="narrationEnabled"
                  data-narration-toggle
                  @click="toggleVoice"
                >
                  <ControlIconSvg :name="narrationEnabled ? 'volume-on' : 'volume-off'" :size="14" />
                  {{ narrationEnabled ? '讲解语音开' : '讲解语音关' }}
                </button>
                <button
                  class="btn-soft mini-pop-chip"
                  :class="{ 'active-chip': player.speed.value !== 'normal' }"
                  :aria-label="`讲解速度：${speedOption.label}，点击切换`"
                  :title="`讲解速度：${speedOption.label}（正常 / 稍慢 / 慢放）`"
                  data-speed-toggle
                  :data-speed="player.speed.value"
                  @click="cycleSpeed"
                >
                  <ControlIconSvg :name="player.speed.value === 'normal' ? 'bolt' : 'slow'" :size="14" />
                  {{ speedOption.label }}
                </button>
                <button class="btn-soft mini-pop-chip" @click="resetToThink">
                  <ControlIconSvg name="eye-off" :size="14" />
                  重新思考
                </button>
              </div>
              <div class="mini-popover-steps">
                <button
                  v-for="(step, index) in steps"
                  :key="step.id"
                  class="step-chip"
                  :class="{ active: index === player.stepIndex.value }"
                  @click="jumpToStep(index)"
                >
                  {{ index + 1 }}. {{ step.title }}
                </button>
              </div>
            </div>
          </div>

          <button
            ref="variantGuidedBtnRef"
            class="mini-ctrl-btn"
            :class="{ active: variantMenuOpen }"
            :aria-expanded="variantMenuOpen"
            title="举一反三：换个数字再练"
            aria-label="举一反三：换个数字再练"
            @click="toggleVariantMenu"
          >
            <ControlIconSvg name="book" :size="18" />
          </button>
        </div>
      </div>

      <!-- 举一反三：同一思路的固定变式与随机参数练习 -->
      <div v-if="variantMenuOpen" ref="variantPopoverRef" class="mini-more-popover puzzle-variant-popover">
        <p class="puzzle-variant-hint">同一道例题，换个数字再练一遍。</p>
        <div class="mini-popover-row">
          <button v-if="problem.variantOf" class="btn-soft mini-pop-chip" @click="backToExample">
            <ControlIconSvg name="arrow-left" :size="14" />
            回到例题
          </button>
          <button
            class="btn-soft mini-pop-chip"
            :class="{ 'active-chip': problem.variantNo === 1 }"
            @click="openVariant(1)"
          >
            变式 1
          </button>
          <button
            class="btn-soft mini-pop-chip"
            :class="{ 'active-chip': problem.variantNo === 2 }"
            @click="openVariant(2)"
          >
            变式 2
          </button>
          <button class="btn-soft mini-pop-chip" @click="randomVariant">
            <ControlIconSvg name="dice" :size="14" />
            换一组数字
          </button>
        </div>
      </div>
    </footer>
  </div>
</template>
