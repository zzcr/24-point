<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import ControlIconSvg, { type ControlIconId } from '@/components/common/ControlIconSvg.vue';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { praiseVoice } from '@/infrastructure/audio/praiseVoice';
import { useMath24Store } from '@/stores/useMath24Store';
import { useArcadeProgress } from '@/composables/useArcadeProgress';
import { useArcadeConfirm } from '@/composables/useArcadeConfirm';
import type { ArcadeDifficulty } from '@/core/games/types';
import ArcadeConfirmDialog from '../ArcadeConfirmDialog.vue';
import GameCompletionOverlay from '../GameCompletionOverlay.vue';
import Match3Glyph from './Match3Glyph.vue';
import { MATCH3_KINDS, MATCH3_RAINBOW_NAME } from './match3Kinds';
import { validateMatch3Progress, type Match3Progress } from '@/core/games/arcadeProgress';
import {
  createMatch3Game,
  finalizeMatch3Win,
  findMatch3Hint,
  getMatch3Shape,
  match3ClearMs,
  match3DragCommits,
  match3DragVisualOffset,
  match3SnapBackDuration,
  match3SnapDuration,
  match3FallDuration,
  match3ParticleBudget,
  match3PraiseCooldownOk,
  match3PraiseDurationMs,
  match3PraiseForWave,
  match3SettlementStars,
  MATCH3_SETTLEMENT_LINES,
  type Match3PraiseLevel,
  match3SwapDuration,
  match3WaveMs,
  MATCH3_RAINBOW_KIND,
  match3TargetText,
  swapMatch3,
  type Match3Cell,
  type Match3Difficulty,
  type Match3State,
} from '@/core/games/match3';

const emit = defineEmits<{
  status: [
    payload: {
      score?: number;
      moves?: number;
      playing?: boolean;
      label?: string;
      elapsedSeconds?: number;
      restored?: boolean;
      difficulty?: ArcadeDifficulty;
    },
  ];
  result: [result: { won: boolean; score?: number; moves?: number; difficulty?: ArcadeDifficulty }];
  'new-game': [];
  leave: [];
}>();

const DIFFICULTY_OPTIONS: readonly {
  id: Match3Difficulty;
  label: string;
  sizeLabel: string;
  hint: string;
  icon: ControlIconId;
}[] = [
  { id: 'easy', label: '简单', sizeLabel: '7×7', hint: '5 种星球 · 26 步', icon: 'sparkle' },
  { id: 'medium', label: '中等', sizeLabel: '8×8', hint: '5 种星球 · 24 步', icon: 'target' },
  { id: 'hard', label: '困难', sizeLabel: '8×8', hint: '6 种星球 · 星云障碍', icon: 'flame' },
];

interface DisplayItem {
  cell: Match3Cell;
  col: number;
  row: number;
  fallMs?: number;
  fallDelayMs?: number;
}

const math24 = useMath24Store();
const confirm = useArcadeConfirm();
const progress = useArcadeProgress<Match3Progress>('match3', validateMatch3Progress);
const restoredProgress = progress.restored;
const restoredData = restoredProgress?.data;

const started = ref(restoredData !== undefined);
const difficulty = ref<Match3Difficulty>(restoredData?.state.difficulty ?? 'easy');
const state = ref<Match3State>(restoredData?.state ?? createMatch3Game(Date.now(), 'easy'));
const resultEmitted = ref(restoredData?.resultEmitted ?? false);
const overlay = ref(false);
const animating = ref(false);
const swapping = ref(false);
const selected = ref<number | null>(null);
const hintPair = ref<[number, number] | null>(null);
const clearingIds = ref<Set<number>>(new Set());
const burstingIds = ref<Set<number>>(new Set());
const invalidIds = ref<Set<number>>(new Set());
const shuffling = ref(false);
const shuffleHint = ref(false);
const floaters = ref<{ id: number; text: string; left: number; top: number; big: boolean; praise?: boolean }[]>([]);
// 动态称赞界面：棋盘中央大字 + 星芒/光环/彩带图案层，同屏永远一句、点击穿透。
const praise = ref<{
  id: number;
  level: Exclude<Match3PraiseLevel, 0>;
  text: string;
  combo: number;
  durationMs: number;
  reduced: boolean;
} | null>(null);
const clearMs = ref(200);
const spawningId = ref<number | null>(null);
const targetPulse = ref(false);
const targetGloss = ref(false);
// 结算星级在剩余步数转奖励分清零前捕获，弹窗关闭重开不重算。
const settlementStars = ref<0 | 1 | 2 | 3>(0);
const particleLayer = ref<HTMLElement | null>(null);
const displayScore = ref(state.value.score);
// 分数/目标条逐帧量直写 DOM，不写响应式状态，消除期棋盘零逐帧重渲染。
const scoreChipEl = ref<HTMLElement | null>(null);
const targetFillEl = ref<HTMLElement | null>(null);
const targetNumEl = ref<HTMLElement | null>(null);
let scoreShown = state.value.score;
const comboFlash = ref(0);
const falling = ref(false);
const swapMs = ref(160);
const swapEasing = ref('cubic-bezier(0.25, 0.8, 0.35, 1)');
const landedIds = ref<Set<number>>(new Set());

function toItems(cells: Match3Cell[], size: number): DisplayItem[] {
  return cells.map((cell, index) => ({ cell, col: index % size, row: Math.floor(index / size) }));
}
const items = ref<DisplayItem[]>(toItems(state.value.cells, state.value.size));
const displayClouds = ref<number[]>([...state.value.clouds]);

let idleTimer = 0;
let floaterSeq = 0;
const pendingTaps: number[] = [];
let scoreRaf = 0;
let comboTimer = 0;
let praiseTimer = 0;
let praiseSeq = 0;
let praisePick = 0;
let lastPraiseAt = 0;
let lastPraiseLevel: Match3PraiseLevel = 0;
let fallingTimer = 0;
let landedTimers: number[] = [];
let destroyed = false;
// 动画期间的拖动缓冲：记元素 id 与方向，连锁结束后按当前位置补发。
let pendingDragSwap: { id: number; dc: number; dr: number } | null = null;
let bufferedDrag: { id: number; x: number; y: number; axis: '' | 'x' | 'y'; dc: number; dr: number } | null = null;

const difficultyLabel = computed(
  () => DIFFICULTY_OPTIONS.find((option) => option.id === difficulty.value)?.label ?? '简单',
);
const targetText = computed(() => {
  if (state.value.target.type === 'collect') {
    return `收集 ${state.value.target.need} 颗${MATCH3_KINDS[state.value.target.kind]!.name}`;
  }
  return match3TargetText(state.value);
});
const targetGot = computed(() => (state.value.target.type === 'score' ? displayScore.value : state.value.target.got));
const targetPercent = computed(() => Math.min(100, Math.round((targetGot.value / state.value.target.need) * 100)));

function reducedMotion(): boolean {
  return (
    document.body.classList.contains('reduced-motion') || window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, reducedMotion() ? Math.min(ms, 150) : ms));
}

function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(pattern);
  }
}

// 分数滚动到目标值：逐帧直写分数 chip 与目标条，状态通知只在滚动结束发一次。
function writeScoreDom(value: number): void {
  scoreShown = value;
  if (scoreChipEl.value) scoreChipEl.value.textContent = `${value} 分`;
  if (state.value.target.type === 'score') {
    const need = Math.max(1, state.value.target.need);
    if (targetFillEl.value) {
      targetFillEl.value.style.transition = 'none';
      targetFillEl.value.style.transform = `scaleX(${Math.min(1, value / need)})`;
    }
    if (targetNumEl.value) targetNumEl.value.textContent = `${value}/${state.value.target.need}`;
  }
}

function animateScoreTo(target: number): void {
  if (scoreRaf) window.cancelAnimationFrame(scoreRaf);
  const from = scoreShown;
  const delta = target - from;
  if (reducedMotion() || delta === 0) {
    displayScore.value = target;
    writeScoreDom(target);
    emitStatus();
    return;
  }
  const startedAt = performance.now();
  const duration = 260;
  const step = (now: number) => {
    const progress = Math.min(1, (now - startedAt) / duration);
    const eased = 1 - (1 - progress) ** 3;
    writeScoreDom(Math.round(from + delta * eased));
    if (progress < 1) {
      scoreRaf = window.requestAnimationFrame(step);
    } else {
      scoreRaf = 0;
      displayScore.value = target;
      writeScoreDom(target);
      emitStatus();
    }
  };
  scoreRaf = window.requestAnimationFrame(step);
}

function cancelScoreAnim(): void {
  if (scoreRaf) window.cancelAnimationFrame(scoreRaf);
  scoreRaf = 0;
}

function emitStatus(): void {
  emit('status', {
    score: displayScore.value,
    moves: state.value.moves,
    playing: started.value && !overlay.value && !state.value.over,
    difficulty: difficulty.value,
    label: started.value
      ? `${difficultyLabel.value} · ${targetText.value} · 还剩 ${state.value.movesLeft} 步`
      : '完成收集目标',
  });
}

function progressSnapshot(): { data: Match3Progress; moves: number } | null {
  if (!started.value || state.value.over) return null;
  return {
    data: { state: state.value, resultEmitted: resultEmitted.value },
    moves: state.value.moves,
  };
}

function persistProgress(): void {
  const snapshot = progressSnapshot();
  if (snapshot) progress.save(snapshot.data, snapshot.moves);
  else progress.clear();
}

progress.bindSnapshot(progressSnapshot);

function addFloater(text: string, at?: { left: number; top: number }, big = false, praiseStyle = false): void {
  const id = ++floaterSeq;
  floaters.value = [
    ...floaters.value.slice(-2),
    { id, text, left: at?.left ?? 50, top: at?.top ?? 12, big, praise: praiseStyle },
  ];
  window.setTimeout(() => {
    floaters.value = floaters.value.filter((item) => item.id !== id);
  }, 1100);
}

function centroidOf(indices: number[], size: number): { left: number; top: number } {
  if (!indices.length) return { left: 50, top: 12 };
  const col = indices.reduce((sum, index) => sum + (index % size), 0) / indices.length;
  const row = indices.reduce((sum, index) => sum + Math.floor(index / size), 0) / indices.length;
  return { left: ((col + 0.5) / size) * 100, top: ((row + 0.5) / size) * 100 };
}

// 粒子 DOM 池：预创建复用，只动 transform/opacity，结束回收不销毁。
const particlePool: HTMLSpanElement[] = [];
function acquireParticle(layer: HTMLElement): HTMLSpanElement {
  const star = particlePool.pop() ?? document.createElement('span');
  layer.appendChild(star);
  return star;
}
function releaseParticle(star: HTMLSpanElement): void {
  star.remove();
  if (particlePool.length < 64) particlePool.push(star);
}

function spawnParticles(
  indices: number[],
  size: number,
  options: { combo?: number; hasSpecial?: boolean; kinds?: Map<number, number> } = {},
): void {
  if (reducedMotion() || !particleLayer.value) return;
  const layer = particleLayer.value;
  const combo = options.combo ?? 1;
  const { perCell, rings } = match3ParticleBudget(indices.length, combo, options.hasSpecial ?? false);
  // 大环只在特殊/大连锁时于消除重心出一个，普通三消无环。
  if (rings > 0 && indices.length) {
    const center = centroidOf(indices, size);
    const shock = document.createElement('span');
    shock.className = 'match3-shock';
    shock.style.left = `${center.left}%`;
    shock.style.top = `${center.top}%`;
    shock.style.width = `${(100 / size) * 1.6}%`;
    shock.style.height = `${(100 / size) * 1.6}%`;
    layer.appendChild(shock);
    const shockAnim = shock.animate(
      [
        { transform: 'translate(-50%, -50%) scale(0.4)', opacity: 0.9 },
        { transform: 'translate(-50%, -50%) scale(2.4)', opacity: 0 },
      ],
      { duration: 420, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
    );
    shockAnim.onfinish = () => shock.remove();
  }
  for (const index of indices) {
    const col = index % size;
    const row = Math.floor(index / size);
    const kind = options.kinds?.get(index) ?? state.value.cells[index]?.kind ?? 0;
    const kindClass = `match3-kind-${kind}`;
    const left = `${((col + 0.5) / size) * 100}%`;
    const top = `${((row + 0.5) / size) * 100}%`;
    for (let i = 0; i < perCell; i += 1) {
      const star = acquireParticle(layer);
      star.className = `match3-particle ${kindClass}`;
      star.textContent = i % 3 === 0 ? '✦' : '•';
      star.style.left = left;
      star.style.top = top;
      const angle = Math.random() * Math.PI * 2;
      const distance = 16 + Math.random() * 26;
      const anim = star.animate(
        [
          { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
          {
            transform: `translate(calc(-50% + ${Math.cos(angle) * distance}px), calc(-50% + ${Math.sin(angle) * distance + 8}px)) scale(0.3)`,
            opacity: 0,
          },
        ],
        { duration: 380 + Math.random() * 140, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' },
      );
      anim.onfinish = () => releaseParticle(star);
      anim.oncancel = () => releaseParticle(star);
    }
  }
}

/** 特殊触发可视化：横/竖光束、炸弹波纹、彩虹同色牵引亮起。 */
function spawnSpecialFx(
  triggered: { index: number; special: string; kind: number }[],
  clearedIndices: number[],
  size: number,
): void {
  if (reducedMotion() || !particleLayer.value) return;
  const layer = particleLayer.value;
  for (const item of triggered) {
    const col = item.index % size;
    const row = Math.floor(item.index / size);
    if (item.special === 'row' || item.special === 'col') {
      const beam = document.createElement('span');
      beam.className = `match3-beam is-${item.special} match3-kind-${item.kind}`;
      if (item.special === 'row') {
        beam.style.left = '0';
        beam.style.width = '100%';
        beam.style.top = `${((row + 0.5) / size) * 100}%`;
        beam.style.height = `${100 / size}%`;
      } else {
        beam.style.top = '0';
        beam.style.height = '100%';
        beam.style.left = `${((col + 0.5) / size) * 100}%`;
        beam.style.width = `${100 / size}%`;
      }
      layer.appendChild(beam);
      const anim = beam.animate(
        item.special === 'row'
          ? [
              { transform: 'translateY(-50%) scaleX(0.2)', opacity: 0 },
              { transform: 'translateY(-50%) scaleX(1)', opacity: 1, offset: 0.3 },
              { transform: 'translateY(-50%) scaleX(1)', opacity: 0 },
            ]
          : [
              { transform: 'translateX(-50%) scaleY(0.2)', opacity: 0 },
              { transform: 'translateX(-50%) scaleY(1)', opacity: 1, offset: 0.3 },
              { transform: 'translateX(-50%) scaleY(1)', opacity: 0 },
            ],
        { duration: 300, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
      );
      anim.onfinish = () => beam.remove();
    } else if (item.special === 'bomb') {
      const ripple = document.createElement('span');
      ripple.className = `match3-ripple match3-kind-${item.kind}`;
      ripple.style.left = `${((col + 0.5) / size) * 100}%`;
      ripple.style.top = `${((row + 0.5) / size) * 100}%`;
      ripple.style.width = `${(100 / size) * 3}%`;
      ripple.style.height = `${(100 / size) * 3}%`;
      layer.appendChild(ripple);
      const anim = ripple.animate(
        [
          { transform: 'translate(-50%, -50%) scale(0.3)', opacity: 0.95 },
          { transform: 'translate(-50%, -50%) scale(1.15)', opacity: 0 },
        ],
        { duration: 360, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
      );
      anim.onfinish = () => ripple.remove();
    } else if (item.special === 'rainbow') {
      // 同色牵引：被清格依次亮起小星芒，错峰总时长收住。
      clearedIndices.slice(0, 14).forEach((index, order) => {
        const spark = document.createElement('span');
        spark.className = 'match3-particle match3-kind-6';
        spark.textContent = '✦';
        spark.style.left = `${(((index % size) + 0.5) / size) * 100}%`;
        spark.style.top = `${((Math.floor(index / size) + 0.5) / size) * 100}%`;
        layer.appendChild(spark);
        const anim = spark.animate(
          [
            { transform: 'translate(-50%, -50%) scale(0.4)', opacity: 0 },
            { transform: 'translate(-50%, -50%) scale(1.5)', opacity: 1, offset: 0.45 },
            { transform: 'translate(-50%, -50%) scale(0.6)', opacity: 0 },
          ],
          { duration: 320, delay: Math.min(30 * order, 300), easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' },
        );
        anim.onfinish = () => spark.remove();
      });
    }
  }
}

/** 收集目标时小星飞向顶部目标条。 */
function flyToTarget(indices: number[], size: number, kind: number): void {
  if (reducedMotion() || !particleLayer.value || !indices.length) return;
  const layer = particleLayer.value;
  const height = layer.clientHeight;
  indices.slice(0, 3).forEach((index, order) => {
    const star = document.createElement('span');
    star.className = `match3-particle match3-kind-${kind}`;
    star.textContent = '★';
    star.style.left = `${(((index % size) + 0.5) / size) * 100}%`;
    star.style.top = `${((Math.floor(index / size) + 0.5) / size) * 100}%`;
    layer.appendChild(star);
    const anim = star.animate(
      [
        { transform: 'translate(-50%, -50%) scale(1.1)', opacity: 1 },
        {
          transform: `translate(calc(-50% + ${(50 - (((index % size) + 0.5) / size) * 100) * 2.4}px), calc(-50% - ${height * 0.92}px)) scale(0.55)`,
          opacity: 0.9,
        },
      ],
      { duration: 480, delay: order * 70, easing: 'cubic-bezier(0.3, 0.7, 0.4, 1)' },
    );
    anim.onfinish = () => star.remove();
  });
  targetPulse.value = true;
  window.setTimeout(() => {
    targetPulse.value = false;
  }, 520);
}

// 连锁时棋盘轻闪一下，连锁越高越亮；减弱动效不闪。
function flashCombo(combo: number): void {
  if (reducedMotion() || combo < 2) return;
  comboFlash.value = Math.min(combo, 4);
  if (comboTimer) window.clearTimeout(comboTimer);
  comboTimer = window.setTimeout(() => {
    comboFlash.value = 0;
  }, 420);
}

/**
 * 动态称赞：L1 消除处小字弹跳；L2+ 棋盘中央大字 + 图案层。
 * 新称赞替换旧称赞不排队；中称赞 1.2s 冷却防刷屏（期间只升级）。
 * 全程 pointer-events:none，不挡下一次滑动、不阻塞输入缓冲。
 */
function showPraise(wave: {
  combo: number;
  clearedIndices: number[];
  spawnedSpecial: Match3State['cells'][number]['special'] | null;
  triggeredSpecials: { index: number }[];
}): void {
  const result = match3PraiseForWave(
    {
      combo: wave.combo,
      clearedCount: wave.clearedIndices.length,
      spawnedSpecial: wave.spawnedSpecial,
      triggeredCount: wave.triggeredSpecials.length,
    },
    praisePick,
  );
  if (!result) return;
  const now = performance.now();
  if (result.level === 1) {
    praisePick += 1;
    addFloater(result.text, centroidOf(wave.clearedIndices, state.value.size), false, true);
    return;
  }
  if (!match3PraiseCooldownOk(lastPraiseAt, lastPraiseLevel, result.level, now)) return;
  praisePick += 1;
  lastPraiseAt = now;
  lastPraiseLevel = result.level;
  const reduced = reducedMotion();
  praise.value = {
    id: ++praiseSeq,
    level: result.level,
    text: result.text,
    combo: wave.combo,
    durationMs: reduced ? 900 : match3PraiseDurationMs(result.level),
    reduced,
  };
  // 称赞语音默认关；开启后只播 L2+，新句打断旧句（praiseVoice 内 cancel）。
  if (math24.settings.match3PraiseVoiceEnabled) praiseVoice.speak(result.text, result.level);
  if (praiseTimer) window.clearTimeout(praiseTimer);
  praiseTimer = window.setTimeout(() => {
    praise.value = null;
  }, praise.value.durationMs);
}

function clearPraise(): void {
  if (praiseTimer) window.clearTimeout(praiseTimer);
  praiseTimer = 0;
  praise.value = null;
  lastPraiseLevel = 0;
  lastPraiseAt = 0;
}

// 称赞语音一次性小入口：未开启且没见过才出现，可关闭、10s 自动消失、记已读不再弹。
const PRAISE_VOICE_HINT_KEY = 'starsprout.match3.praiseVoiceHint.v1';
const praiseVoiceHintSeen = ref(
  typeof window !== 'undefined' && window.localStorage.getItem(PRAISE_VOICE_HINT_KEY) === '1',
);
const showPraiseVoiceHint = computed(
  () => started.value && !overlay.value && !math24.settings.match3PraiseVoiceEnabled && !praiseVoiceHintSeen.value,
);
let praiseVoiceHintTimer = 0;
function dismissPraiseVoiceHint(): void {
  praiseVoiceHintSeen.value = true;
  try {
    window.localStorage.setItem(PRAISE_VOICE_HINT_KEY, '1');
  } catch {
    /* 隐私模式写失败不阻塞游戏 */
  }
  if (praiseVoiceHintTimer) window.clearTimeout(praiseVoiceHintTimer);
  praiseVoiceHintTimer = 0;
}
function enablePraiseVoice(): void {
  void math24.updateSettings({ match3PraiseVoiceEnabled: true });
  praiseVoice.preview();
  dismissPraiseVoiceHint();
}
watch(showPraiseVoiceHint, (visible) => {
  if (visible && !praiseVoiceHintTimer) {
    praiseVoiceHintTimer = window.setTimeout(dismissPraiseVoiceHint, 10000);
  }
});

// 图案层节点（确定性排布，称赞层总节点 ≤24）：星芒 1 + 光环 ≤2 + 星点 ≤10 + 彩带 ≤10。
const praiseStars = computed(() => {
  if (!praise.value || praise.value.reduced) return [];
  const count = praise.value.level >= 4 ? 10 : praise.value.level === 3 ? 8 : 8;
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 + praise.value!.id * 0.7;
    return {
      left: 50 + Math.cos(angle) * (30 + (i % 3) * 6),
      top: 42 + Math.sin(angle) * (16 + (i % 2) * 5),
      delay: i * 35,
      glyph: i % 3 === 0 ? '✦' : '★',
    };
  });
});
const praiseRibbons = computed(() => {
  if (!praise.value || praise.value.reduced || praise.value.level < 3) return [];
  const count = praise.value.level >= 4 ? 10 : 8;
  return Array.from({ length: count }, (_, i) => ({
    left: 12 + (i * 76) / Math.max(1, count - 1),
    delay: i * 45,
    drift: ((i * 37) % 25) - 12,
    kind: i % 7,
  }));
});

// 目标进度增长时光泽扫过一次（非常驻）；减弱动效不扫。
let glossTimer = 0;
watch(targetGot, (next, prev) => {
  if (!started.value || next <= prev || reducedMotion()) return;
  targetGloss.value = false;
  window.requestAnimationFrame(() => {
    targetGloss.value = true;
    if (glossTimer) window.clearTimeout(glossTimer);
    glossTimer = window.setTimeout(() => {
      targetGloss.value = false;
    }, 760);
  });
});

// 结算彩带：三星 24 片、两星 14 片，一星/未达标不撒（≤30 节点，2s 消退）。
const settlementRibbons = computed(() => {
  const count = settlementStars.value >= 3 ? 24 : settlementStars.value === 2 ? 14 : 0;
  return Array.from({ length: count }, (_, i) => ({
    left: 4 + (i * 92) / Math.max(1, count - 1),
    delay: (i % 8) * 90,
    drift: ((i * 41) % 31) - 15,
    kind: i % 7,
  }));
});

function resetIdleHint(): void {
  hintPair.value = null;
  if (idleTimer) window.clearTimeout(idleTimer);
  idleTimer = window.setTimeout(() => {
    if (started.value && !animating.value && !state.value.over) {
      hintPair.value = findMatch3Hint(state.value.cells, state.value.size);
    }
  }, 6000);
}

function syncItems(cells: Match3Cell[], size: number, animateFall: boolean): number {
  const previous = new Map(items.value.map((item) => [item.cell.id, item]));
  const next = toItems(cells, size);
  if (!animateFall || reducedMotion()) {
    items.value = next;
    return 0;
  }
  // 先摆到旧位置（新元素按列叠在棋盘上方），下一帧滑到新位置形成重力下落。
  const newAbove = new Map<number, number>();
  const columnOrder = new Map<number, number>();
  let maxMs = 0;
  const staged = next.map((item) => {
    const before = previous.get(item.cell.id);
    let fromRow: number;
    if (before) {
      fromRow = before.row;
    } else {
      const stacked = newAbove.get(item.col) ?? 0;
      newAbove.set(item.col, stacked + 1);
      fromRow = -1 - stacked;
    }
    const distance = Math.max(0, item.row - fromRow);
    const order = columnOrder.get(item.col) ?? 0;
    if (distance > 0) columnOrder.set(item.col, order + 1);
    const fallMs = match3FallDuration(distance);
    const fallDelayMs = distance > 0 ? Math.min(60, order * 12) : 0;
    maxMs = Math.max(maxMs, fallMs + fallDelayMs);
    return { ...item, fallMs, fallDelayMs, fromRow, distance };
  });
  items.value = staged.map((item) => ({
    cell: item.cell,
    col: item.col,
    row: item.fromRow,
    fallMs: 0,
    fallDelayMs: 0,
  }));
  falling.value = true;
  if (fallingTimer) window.clearTimeout(fallingTimer);
  fallingTimer = window.setTimeout(() => {
    falling.value = false;
  }, maxMs + 160);
  // 单帧摆位后下一帧起播（去掉双 rAF 空档）；squash 按每颗自己的落定时刻分组触发。
  window.requestAnimationFrame(() => {
    if (destroyed) return;
    items.value = staged.map(({ fromRow: _fromRow, distance: _distance, ...item }) => item);
    const groups = new Map<number, number[]>();
    for (const item of staged) {
      if (item.distance <= 0) continue;
      const at = item.fallMs + item.fallDelayMs;
      groups.set(at, [...(groups.get(at) ?? []), item.cell.id]);
    }
    for (const timer of landedTimers) window.clearTimeout(timer);
    landedTimers = [];
    for (const [at, ids] of groups) {
      landedTimers.push(
        window.setTimeout(() => {
          if (destroyed) return;
          landedIds.value = new Set([...landedIds.value, ...ids]);
          landedTimers.push(
            window.setTimeout(() => {
              const next = new Set(landedIds.value);
              for (const id of ids) next.delete(id);
              landedIds.value = next;
            }, 160),
          );
        }, at),
      );
    }
    landedTimers.push(
      window.setTimeout(() => {
        targetPulse.value = false;
        spawningId.value = null;
      }, maxMs + 160),
    );
  });
  return maxMs;
}

function startGame(nextDifficulty: Match3Difficulty, notify: boolean): void {
  praiseVoice.cancel();
  cancelScoreAnim();
  difficulty.value = nextDifficulty;
  state.value = createMatch3Game(Date.now() ^ (Math.random() * 0x100000000), nextDifficulty);
  displayScore.value = 0;
  scoreShown = 0;
  resultEmitted.value = false;
  overlay.value = false;
  animating.value = false;
  swapping.value = false;
  selected.value = null;
  clearingIds.value = new Set();
  burstingIds.value = new Set();
  invalidIds.value = new Set();
  comboFlash.value = 0;
  settlementStars.value = 0;
  targetGloss.value = false;
  clearPraise();
  floaters.value = [];
  falling.value = false;
  landedIds.value = new Set();
  pendingDragSwap = null;
  bufferedDrag = null;
  pendingTaps.length = 0;
  cancelDragRaf();
  drag.value = null;
  dragStart = null;
  started.value = true;
  syncItems(state.value.cells, state.value.size, false);
  displayClouds.value = [...state.value.clouds];
  if (notify) emit('new-game');
  emitStatus();
  persistProgress();
  resetIdleHint();
}

function changeDifficulty(): void {
  praiseVoice.cancel();
  clearPraise();
  progress.clear();
  cancelScoreAnim();
  started.value = false;
  overlay.value = false;
  resultEmitted.value = false;
  animating.value = false;
  pendingTaps.length = 0;
  emitStatus();
}

function restart(): void {
  if (!started.value) return;
  startGame(difficulty.value, true);
}

async function finishRound(): Promise<void> {
  // 星级先按剩余步数捕获，再走剩余步数转奖励分（会清零 movesLeft）。
  settlementStars.value = match3SettlementStars(
    state.value.won,
    state.value.movesLeft,
    getMatch3Shape(difficulty.value).moves,
  );
  if (state.value.won) targetPulse.value = true;
  if (state.value.won && state.value.movesLeft > 0) {
    // 剩余步数逐个点爆收尾，再转奖励分。
    const bursts = Math.min(state.value.movesLeft, 6);
    for (let i = 0; i < bursts && !destroyed; i += 1) {
      const picks = new Set<number>();
      while (picks.size < 3) picks.add(Math.floor(Math.random() * state.value.cells.length));
      burstingIds.value = new Set([...picks].map((index) => state.value.cells[index]!.id));
      spawnParticles([...picks], state.value.size);
      soundEngine.playMerge('+');
      await wait(260);
    }
    burstingIds.value = new Set();
    const finalized = finalizeMatch3Win(state.value);
    state.value = finalized.state;
    animateScoreTo(state.value.score);
    if (finalized.bonus > 0) addFloater(`剩余步数奖励 +${finalized.bonus}`);
    await wait(400);
  }
  persistProgress();
  if (!resultEmitted.value) {
    resultEmitted.value = true;
    emit('result', {
      won: state.value.won,
      score: state.value.score,
      moves: state.value.moves,
      difficulty: difficulty.value,
    });
  }
  overlay.value = true;
  // 结算称赞播一次（开启称赞语音时）；未达标温和鼓励不催促。
  if (math24.settings.match3PraiseVoiceEnabled) {
    praiseVoice.speak(state.value.won ? '目标完成啦' : '就差一点点，再试一次', state.value.won ? 3 : 2);
  }
  emitStatus();
}

async function attemptSwap(
  a: number,
  b: number,
  dragOffsetPx = 0,
  cellPx = 44,
  snapDurationMs?: number,
): Promise<void> {
  if (animating.value || state.value.over) return;
  const size = state.value.size;
  const result = swapMatch3(state.value, a, b);
  animating.value = true;
  swapping.value = true;
  selected.value = null;
  hintPair.value = null;
  // 拖动直写的 inline transform 保留作过渡起点，互换格子后由 CSS 过渡滑向邻格；
  // 过渡结束（或下一波摆位）时统一清掉，交还 Vue 样式绑定。
  drag.value = null;
  dragStart = null;
  cancelDragRaf();
  if (result) soundEngine.playSelect();
  else soundEngine.playUndo();
  const itemA = items.value.find((item) => item.row * size + item.col === a);
  const itemB = items.value.find((item) => item.row * size + item.col === b);
  if (itemA && itemB) {
    [itemA.col, itemB.col] = [itemB.col, itemA.col];
    [itemA.row, itemB.row] = [itemB.row, itemA.row];
    items.value = [...items.value];
  }
  // 成交吸附时长由松手速度连续决定（点选交换按剩余距离）；无效滑出 90 + 弹回 130。
  // 成交无过冲干脆落位，过冲只留给弹回段。
  swapEasing.value = 'cubic-bezier(0.25, 0.8, 0.35, 1)';
  swapMs.value = result
    ? (snapDurationMs ?? match3SwapDuration(1 - Math.min(1, Math.abs(dragOffsetPx) / Math.max(1, cellPx))))
    : 90;
  await wait(swapMs.value);
  releaseDragElements();
  if (!result) {
    invalidIds.value = new Set([itemA?.cell.id, itemB?.cell.id].filter((id): id is number => id !== undefined));
    swapMs.value = 130;
    swapEasing.value = 'cubic-bezier(0.2, 0.9, 0.25, 1.25)';
    if (itemA && itemB) {
      [itemA.col, itemB.col] = [itemB.col, itemA.col];
      [itemA.row, itemB.row] = [itemB.row, itemA.row];
      items.value = [...items.value];
    }
    vibrate(6);
    await wait(130);
    invalidIds.value = new Set();
    swapping.value = false;
    animating.value = false;
    resetIdleHint();
    if (!drainPendingDrag()) drainPendingTaps();
    return;
  }
  swapping.value = false;
  let runningScore = displayScore.value;
  let currentCells = state.value.cells;
  for (const wave of result.waves) {
    if (destroyed) return;
    clearMs.value = match3ClearMs(wave.combo);
    clearingIds.value = new Set(wave.clearedIds);
    const kinds = new Map(wave.clearedIndices.map((index) => [index, currentCells[index]?.kind ?? 0]));
    spawnParticles(wave.clearedIndices, size, {
      combo: wave.combo,
      hasSpecial: wave.triggeredSpecials.length > 0,
      kinds,
    });
    spawnSpecialFx(wave.triggeredSpecials, wave.clearedIndices, size);
    if (state.value.target.type === 'collect') {
      const collected = wave.clearedIndices.filter((index) => kinds.get(index) === state.value.target.kind);
      if (collected.length) flyToTarget(collected, size, state.value.target.kind);
    }
    runningScore += wave.gained;
    animateScoreTo(runningScore);
    const center = centroidOf(wave.clearedIndices, size);
    // 中央称赞是「全场播报」，消除处飘分是「局部账目」，两者分工。
    showPraise(wave);
    if (wave.gained >= 240) addFloater(`+${wave.gained}`, center, wave.combo >= 3);
    flashCombo(wave.combo);
    soundEngine.playMatch3Clear(wave.combo);
    vibrate(wave.combo > 1 ? [10, 30, 10] : 10);
    // 消除播到约 55% 上方就开始下落，重叠替代串行等待，段间无死时间。
    const overlapMs = Math.round(clearMs.value * 0.55);
    await wait(overlapMs);
    clearingIds.value = new Set();
    displayClouds.value = [...wave.cloudsAfter];
    const fallMs = syncItems(wave.boardAfter, size, true);
    if (wave.spawnedIndex !== null) {
      spawningId.value = wave.boardAfter[wave.spawnedIndex]?.id ?? null;
      window.setTimeout(() => {
        spawningId.value = null;
      }, 320);
    }
    currentCells = wave.boardAfter;
    // 每波总节拍 520→460→400ms 不变（重叠省下的时间不拉长节拍）；下落更久时不截断。
    await wait(
      Math.max(
        match3WaveMs(wave.combo) - clearMs.value,
        Math.min(fallMs + 40, 420) - (clearMs.value - overlapMs),
        100,
      ),
    );
  }
  cancelScoreAnim();
  state.value = result.state;
  displayScore.value = state.value.score;
  scoreShown = state.value.score;
  displayClouds.value = [...state.value.clouds];
  syncItems(state.value.cells, size, false);
  if (result.shuffled) {
    shuffling.value = true;
    shuffleHint.value = true;
    addFloater('重新排一排');
    await wait(600);
    shuffling.value = false;
    window.setTimeout(() => {
      shuffleHint.value = false;
    }, 2600);
  }
  emitStatus();
  persistProgress();
  animating.value = false;
  resetIdleHint();
  if (state.value.over) {
    pendingDragSwap = null;
    await finishRound();
  } else if (!drainPendingDrag()) {
    drainPendingTaps();
  }
}

// 动画期间的点选按顺序补发，快速「点-点-点」不丢操作。
function drainPendingTaps(): void {
  if (!pendingTaps.length || animating.value || state.value.over) return;
  const [first, second] = pendingTaps.splice(0, 2);
  if (second === undefined) {
    selected.value = first!;
    return;
  }
  onCellTap(first!);
  if (selected.value === first) onCellTap(second);
}

function drainPendingDrag(): boolean {
  if (!pendingDragSwap || animating.value || state.value.over) return false;
  const pending = pendingDragSwap;
  pendingDragSwap = null;
  const item = items.value.find((entry) => entry.cell.id === pending.id);
  if (!item) return false;
  const size = state.value.size;
  const col = item.col + pending.dc;
  const row = item.row + pending.dr;
  if (col < 0 || col >= size || row < 0 || row >= size) return false;
  void attemptSwap(item.row * size + item.col, row * size + col);
  return true;
}

function indexOfItem(item: DisplayItem): number {
  return item.row * state.value.size + item.col;
}

function onCellTap(index: number): void {
  if (!started.value || overlay.value) return;
  if (animating.value) {
    if (pendingTaps.length < 2 && !pendingTaps.includes(index)) pendingTaps.push(index);
    return;
  }
  resetIdleHint();
  if (selected.value === null) {
    selected.value = index;
    soundEngine.playSelect();
    return;
  }
  if (selected.value === index) {
    selected.value = null;
    pendingTaps.length = 0;
    return;
  }
  const size = state.value.size;
  const dx = Math.abs((selected.value % size) - (index % size));
  const dy = Math.abs(Math.floor(selected.value / size) - Math.floor(index / size));
  pendingTaps.length = 0;
  if (dx + dy === 1) {
    void attemptSwap(selected.value, index);
  } else {
    selected.value = index;
  }
}

// 滑动跟手：锁定主轴，拖动跟随、邻格让位，松手从手指位置接续交换。
// 逐帧位移直写被拖/邻格两元素的 transform（rAF 合并 pointermove），不写响应式状态，
// 其余格子拖动期零重渲染；drag ref 只在邻格/成交态变化时更新（驱动 class 与层级）。
const drag = ref<{
  index: number;
  neighbor: number | null;
  moved: boolean;
} | null>(null);
let dragStart: {
  x: number;
  y: number;
  index: number;
  col: number;
  row: number;
  axis: '' | 'x' | 'y';
  cellPx: number;
  boardEl: HTMLElement | null;
  el: HTMLElement | null;
  neighborEl: HTMLElement | null;
  neighbor: number | null;
  rawOffset: number;
  visualOffset: number;
  samples: { x: number; y: number; t: number }[];
} | null = null;
let dragRaf = 0;
let dragLatest: { x: number; y: number } | null = null;

function cancelDragRaf(): void {
  if (dragRaf) window.cancelAnimationFrame(dragRaf);
  dragRaf = 0;
  dragLatest = null;
}

function releaseDragElements(): void {
  if (dragStart) {
    dragStart.el = null;
    dragStart.neighborEl = null;
  }
}

function cellTransform(col: number, row: number, dx: number, dy: number): string {
  return `translate(calc(${col * 100}% + ${dx}px), calc(${row * 100}% + ${dy}px))`;
}

function writeDragTransforms(): void {
  if (!dragStart) return;
  const { axis, visualOffset, col, row, neighbor } = dragStart;
  const dx = axis === 'x' ? visualOffset : 0;
  const dy = axis === 'y' ? visualOffset : 0;
  if (dragStart.el) dragStart.el.style.transform = cellTransform(col, row, dx, dy);
  if (dragStart.neighborEl && neighbor !== null) {
    const size = state.value.size;
    dragStart.neighborEl.style.transform = cellTransform(
      neighbor % size,
      Math.floor(neighbor / size),
      -dx * 0.55,
      -dy * 0.55,
    );
  }
}

function clearDragInline(): void {
  if (!dragStart) return;
  // 直写归位到基础 transform（不能 removeProperty：Vue 样式绑定不会自动补回，格子会飞到左上角）。
  const size = state.value.size;
  if (dragStart.el) dragStart.el.style.transform = cellTransform(dragStart.col, dragStart.row, 0, 0);
  if (dragStart.neighborEl && dragStart.neighbor !== null) {
    dragStart.neighborEl.style.transform = cellTransform(
      dragStart.neighbor % size,
      Math.floor(dragStart.neighbor / size),
      0,
      0,
    );
  }
}

function applyDragMove(): void {
  dragRaf = 0;
  if (!dragStart || !dragLatest) return;
  const size = state.value.size;
  const { cellPx, col, row, index } = dragStart;
  let dx = dragLatest.x - dragStart.x;
  let dy = dragLatest.y - dragStart.y;
  if (!dragStart.axis) {
    const ax = Math.abs(dx);
    const ay = Math.abs(dy);
    if (Math.max(ax, ay) < 6) return;
    dragStart.axis = ax > ay ? 'x' : 'y';
  }
  let neighbor: number | null = null;
  let raw = 0;
  if (dragStart.axis === 'x') {
    raw = Math.max(-cellPx, Math.min(cellPx, dx));
    if (raw > 0 && col < size - 1) neighbor = index + 1;
    if (raw < 0 && col > 0) neighbor = index - 1;
    if (neighbor === null) raw = Math.max(-cellPx / 3, Math.min(cellPx / 3, raw));
  } else {
    raw = Math.max(-cellPx, Math.min(cellPx, dy));
    if (raw > 0 && row < size - 1) neighbor = index + size;
    if (raw < 0 && row > 0) neighbor = index - size;
    if (neighbor === null) raw = Math.max(-cellPx / 3, Math.min(cellPx / 3, raw));
  }
  dragStart.rawOffset = raw;
  dragStart.visualOffset = match3DragVisualOffset(raw);
  let stateChanged = false;
  if (neighbor !== dragStart.neighbor) {
    stateChanged = true;
    // 邻格变化：旧邻格直写归位，新邻格缓存元素；drag ref 只此时更新一次。
    if (dragStart.neighborEl && dragStart.neighbor !== null) {
      dragStart.neighborEl.style.transform = cellTransform(
        dragStart.neighbor % size,
        Math.floor(dragStart.neighbor / size),
        0,
        0,
      );
    }
    dragStart.neighbor = neighbor;
    dragStart.neighborEl =
      neighbor !== null && dragStart.boardEl
        ? dragStart.boardEl.querySelector<HTMLElement>(`[data-index="${neighbor}"]`)
        : null;
    drag.value = { index, neighbor, moved: Math.abs(raw) > 6 };
  } else if (drag.value && !drag.value.moved && Math.abs(raw) > 6) {
    stateChanged = true;
    drag.value = { index, neighbor, moved: true };
  }
  writeDragTransforms();
  if (stateChanged) {
    // drag ref 更新触发的重渲染会把 inline transform 写回基础位置，渲染后下一帧再直写一次。
    const session = dragStart;
    window.requestAnimationFrame(() => {
      if (dragStart === session) writeDragTransforms();
    });
  }
}

function onPointerDown(event: PointerEvent, item: DisplayItem): void {
  if (!started.value || overlay.value || drag.value) return;
  if (animating.value) {
    // 动画期拖动先缓冲方向，连锁结束补发，不吞操作。
    bufferedDrag = { id: item.cell.id, x: event.clientX, y: event.clientY, axis: '', dc: 0, dr: 0 };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    return;
  }
  const index = indexOfItem(item);
  const el = event.currentTarget as HTMLElement;
  const boardEl = el.parentElement;
  const size = state.value.size;
  dragStart = {
    x: event.clientX,
    y: event.clientY,
    index,
    col: item.col,
    row: item.row,
    axis: '',
    // 布局只在按下时读一次，move 期不再读 clientWidth 强制回流。
    cellPx: boardEl ? boardEl.clientWidth / size : 44,
    boardEl,
    el,
    neighborEl: null,
    neighbor: null,
    rawOffset: 0,
    visualOffset: 0,
    samples: [{ x: event.clientX, y: event.clientY, t: performance.now() }],
  };
  drag.value = { index, neighbor: null, moved: false };
  el.setPointerCapture(event.pointerId);
}

function onPointerMove(event: PointerEvent): void {
  if (bufferedDrag) {
    const dx = event.clientX - bufferedDrag.x;
    const dy = event.clientY - bufferedDrag.y;
    if (!bufferedDrag.axis && Math.max(Math.abs(dx), Math.abs(dy)) >= 6) {
      bufferedDrag.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    }
    if (bufferedDrag.axis === 'x') {
      bufferedDrag.dc = Math.sign(dx);
      bufferedDrag.dr = 0;
    } else if (bufferedDrag.axis === 'y') {
      bufferedDrag.dc = 0;
      bufferedDrag.dr = Math.sign(dy);
    }
    return;
  }
  if (!dragStart) return;
  dragStart.samples.push({ x: event.clientX, y: event.clientY, t: performance.now() });
  if (dragStart.samples.length > 8) dragStart.samples.shift();
  dragLatest = { x: event.clientX, y: event.clientY };
  if (!dragRaf) dragRaf = window.requestAnimationFrame(applyDragMove);
}

function dragVelocity(): number {
  if (!dragStart || !dragStart.axis) return 0;
  const samples = dragStart.samples;
  const last = samples[samples.length - 1];
  if (!last) return 0;
  // 只看最近约 100ms 的速度，慢拖后快甩/快拖后停住都按松手瞬间算。
  const first = samples.find((sample) => last.t - sample.t <= 100) ?? samples[0]!;
  if (last.t <= first.t) return 0;
  const delta = dragStart.axis === 'x' ? last.x - first.x : last.y - first.y;
  return delta / (last.t - first.t);
}

function onPointerUp(event: PointerEvent): void {
  const cell = event.currentTarget as HTMLElement | null;
  try {
    if (cell?.hasPointerCapture(event.pointerId)) cell.releasePointerCapture(event.pointerId);
  } catch {
    // 指针可能已被系统回收。
  }
  if (bufferedDrag) {
    if (bufferedDrag.dc !== 0 || bufferedDrag.dr !== 0) {
      pendingDragSwap = { id: bufferedDrag.id, dc: bufferedDrag.dc, dr: bufferedDrag.dr };
    }
    bufferedDrag = null;
    return;
  }
  if (!dragStart) return;
  // 松手前把最后一帧位移落到视觉位置，吸附从手指位置接续。
  dragLatest = { x: event.clientX, y: event.clientY };
  if (dragRaf) window.cancelAnimationFrame(dragRaf);
  dragRaf = 0;
  applyDragMove();
  dragLatest = null;
  const current = drag.value;
  const { index, neighbor, rawOffset, visualOffset, cellPx, el, neighborEl, col, row } = dragStart;
  const velocity = dragVelocity();
  if (neighbor !== null && match3DragCommits(rawOffset, cellPx, velocity)) {
    const remaining = cellPx - Math.abs(visualOffset);
    const duration = reducedMotion() ? 150 : match3SnapDuration(remaining, velocity);
    void attemptSwap(index, neighbor, visualOffset, cellPx, duration);
    return;
  }
  drag.value = null;
  dragStart = null;
  if (current?.moved) {
    // 未过成交门槛或拖到边缘：WAAPI 从视觉位置弹性回位，不当点选、不扣步。
    const duration = reducedMotion() ? 150 : match3SnapBackDuration(visualOffset, cellPx);
    const easing = 'cubic-bezier(0.2, 0.9, 0.25, 1.25)';
    const size = state.value.size;
    const animations: Animation[] = [];
    if (el) {
      animations.push(
        el.animate(
          [{ transform: el.style.transform || cellTransform(col, row, 0, 0) }, { transform: cellTransform(col, row, 0, 0) }],
          { duration, easing },
        ),
      );
    }
    if (neighborEl && neighbor !== null) {
      animations.push(
        neighborEl.animate(
          [
            { transform: neighborEl.style.transform || cellTransform(neighbor % size, Math.floor(neighbor / size), 0, 0) },
            { transform: cellTransform(neighbor % size, Math.floor(neighbor / size), 0, 0) },
          ],
          { duration, easing },
        ),
      );
    }
    void Promise.allSettled(animations.map((anim) => anim.finished)).then(() => {
      if (el) el.style.transform = cellTransform(col, row, 0, 0);
      if (neighborEl && neighbor !== null) {
        neighborEl.style.transform = cellTransform(neighbor % size, Math.floor(neighbor / size), 0, 0);
      }
    });
  } else {
    clearDragInline();
    onCellTap(index);
  }
}

function onPointerCancel(): void {
  cancelDragRaf();
  clearDragInline();
  drag.value = null;
  dragStart = null;
  bufferedDrag = null;
}

function itemStyle(item: DisplayItem): Record<string, string> {
  const size = state.value.size;
  const index = indexOfItem(item);
  // 拖动位移由直写 DOM 承担，样式绑定只给基础位置，避免逐帧重渲染覆盖。
  const style: Record<string, string> = {
    width: `calc(100% / ${size})`,
    height: `calc(100% / ${size})`,
    transform: cellTransform(item.col, item.row, 0, 0),
    zIndex:
      drag.value?.index === index ? '4' : drag.value?.neighbor === index ? '3' : selected.value === index ? '2' : '1',
  };
  if (swapping.value) {
    style.transitionDuration = `${swapMs.value}ms`;
    style.transitionTimingFunction = swapEasing.value;
  } else if (falling.value && item.fallMs) {
    style.transitionDuration = `${item.fallMs}ms`;
    style.transitionDelay = `${item.fallDelayMs ?? 0}ms`;
    style.willChange = 'transform';
  }
  return style;
}

function showHint(): void {
  if (animating.value || state.value.over) return;
  hintPair.value = findMatch3Hint(state.value.cells, state.value.size);
  if (idleTimer) window.clearTimeout(idleTimer);
}

function askRestart(): void {
  confirm.ask(
    { title: '重新开始这一局？', text: '现在的进度会清掉，从头开始这一局。', confirmLabel: '重新开始' },
    state.value.moves > 0,
    () => restart(),
  );
}

function askChangeDifficulty(): void {
  confirm.ask(
    { title: '换个难度？', text: '现在的进度会清掉，回到难度选择。', confirmLabel: '换难度' },
    state.value.moves > 0,
    () => changeDifficulty(),
  );
}

defineExpose({ restart });

function onVisibilityChange(): void {
  if (document.hidden) praiseVoice.cancel();
}

onMounted(() => {
  document.addEventListener('visibilitychange', onVisibilityChange);
  if (restoredProgress) {
    emit('status', {
      score: state.value.score,
      moves: state.value.moves,
      playing: true,
      label: `${difficultyLabel.value} · ${targetText.value} · 还剩 ${state.value.movesLeft} 步`,
      elapsedSeconds: restoredProgress.elapsedSeconds,
      restored: true,
      difficulty: difficulty.value,
    });
    resetIdleHint();
  }
});

onBeforeUnmount(() => {
  destroyed = true;
  document.removeEventListener('visibilitychange', onVisibilityChange);
  praiseVoice.cancel();
  if (praiseVoiceHintTimer) window.clearTimeout(praiseVoiceHintTimer);
  cancelScoreAnim();
  cancelDragRaf();
  if (idleTimer) window.clearTimeout(idleTimer);
  if (comboTimer) window.clearTimeout(comboTimer);
  if (praiseTimer) window.clearTimeout(praiseTimer);
  if (fallingTimer) window.clearTimeout(fallingTimer);
  for (const timer of landedTimers) window.clearTimeout(timer);
  if (glossTimer) window.clearTimeout(glossTimer);
});
</script>

<template>
  <div class="focus-arena-main game-arena">
    <div class="game-board-card match3-card" :class="{ 'is-setup': !started, 'is-busy': animating || drag }">
      <span class="match3-ambience" aria-hidden="true" data-match3-ambience></span>
      <div v-if="!started" class="sudoku-start">
        <div class="sudoku-start-brand">
          <div class="sudoku-start-copy">
            <p class="sudoku-start-kicker">益智游戏馆</p>
            <h2>星芽消消乐</h2>
            <p>滑一滑把相同的星球凑成三个，连锁爆开超解压。</p>
          </div>
        </div>
        <div class="sudoku-difficulty-grid" role="group" aria-label="选择难度">
          <button
            v-for="option in DIFFICULTY_OPTIONS"
            :key="option.id"
            class="sudoku-difficulty-card"
            :class="`difficulty-${option.id}`"
            @click="startGame(option.id, true)"
          >
            <span class="sudoku-difficulty-icon" aria-hidden="true">
              <ControlIconSvg :name="option.icon" :size="18" />
            </span>
            <span class="sudoku-difficulty-body">
              <strong>{{ option.label }}</strong>
              <em>{{ option.hint }}</em>
            </span>
            <span class="sudoku-difficulty-clues">
              <b>{{ option.sizeLabel }}</b>
              <i>棋盘</i>
            </span>
            <ControlIconSvg class="sudoku-difficulty-arrow" name="chevron-right" :size="16" />
          </button>
        </div>
      </div>

      <template v-else>
        <div class="game-board-head">
          <div>
            <h2>星芽消消乐</h2>
            <p>{{ difficultyLabel }} · {{ targetText }}</p>
          </div>
          <div class="sudoku-head-chips">
            <span class="game-best-chip">
              <ControlIconSvg name="star" :size="12" />
              <span ref="scoreChipEl">{{ displayScore }} 分</span>
            </span>
            <span class="game-best-chip" :class="{ 'match3-moves-low': state.movesLeft <= 5 }">
              <ControlIconSvg name="footprints" :size="12" />
              还剩 {{ state.movesLeft }} 步
            </span>
          </div>
        </div>

        <div
          class="match3-target"
          role="status"
          :aria-label="`${targetText}，已完成 ${targetGot} / ${state.target.need}`"
        >
          <span class="match3-target-label">{{ targetText }}</span>
          <span
            class="match3-target-track"
            :class="{ 'is-pulse': targetPulse, 'is-gloss': targetGloss, 'is-done': state.won }"
          >
            <span ref="targetFillEl" class="match3-target-fill" :style="{ transform: `scaleX(${targetPercent / 100})` }"></span>
          </span>
          <strong ref="targetNumEl" class="match3-target-num">{{ targetGot }}/{{ state.target.need }}</strong>
        </div>

        <div class="game-board-stage">
          <div
            class="match3-board"
            :class="{
              'is-shuffling': shuffling,
              'is-swapping': swapping,
              'is-falling': falling,
              'is-combo': comboFlash > 0,
              [`is-combo-${comboFlash}`]: comboFlash > 0,
            }"
            role="group"
            aria-label="星芽消消乐棋盘，滑动交换相邻星球"
            data-match3-board
            :style="{ '--match3-size': state.size, '--match3-clear-ms': `${clearMs}ms` }"
          >
            <span class="match3-stars" aria-hidden="true"></span>
            <span
              v-for="(cloud, index) in displayClouds"
              :key="`cloud-${index}`"
              v-show="cloud > 0"
              class="match3-cloud"
              :class="{ 'is-thick': cloud > 1 }"
              :style="{
                width: `calc(100% / ${state.size})`,
                height: `calc(100% / ${state.size})`,
                transform: `translate(${(index % state.size) * 100}%, ${Math.floor(index / state.size) * 100}%)`,
              }"
              aria-hidden="true"
            ></span>
            <button
              v-for="item in items"
              :key="item.cell.id"
              class="match3-cell"
              :class="[
                `match3-kind-${item.cell.kind}`,
                {
                  'is-selected': selected === indexOfItem(item),
                  'is-hint': hintPair?.includes(indexOfItem(item)),
                  'is-clearing': clearingIds.has(item.cell.id),
                  'is-bursting': burstingIds.has(item.cell.id),
                  'is-invalid': invalidIds.has(item.cell.id),
                  'is-dragging': drag?.index === indexOfItem(item),
                  'is-neighbor': drag?.neighbor === indexOfItem(item),
                  'is-landed': landedIds.has(item.cell.id),
                  'is-spawning': spawningId === item.cell.id,
                  [`is-special-${item.cell.special}`]: item.cell.special !== 'none',
                },
              ]"
              :style="itemStyle(item)"
              :data-index="indexOfItem(item)"
              :data-kind="item.cell.kind"
              :aria-label="
                item.cell.kind === MATCH3_RAINBOW_KIND ? MATCH3_RAINBOW_NAME : MATCH3_KINDS[item.cell.kind]!.name
              "
              @pointerdown="onPointerDown($event, item)"
              @pointermove="onPointerMove"
              @pointerup="onPointerUp"
              @pointercancel="onPointerCancel"
            >
              <Match3Glyph :kind="item.cell.kind">
                <i v-if="item.cell.special === 'row'" class="match3-stripe is-row" aria-hidden="true"></i>
                <i v-if="item.cell.special === 'col'" class="match3-stripe is-col" aria-hidden="true"></i>
                <i v-if="item.cell.special === 'bomb'" class="match3-bomb-ring" aria-hidden="true"></i>
              </Match3Glyph>
            </button>
            <span v-if="comboFlash > 0" class="match3-flash" aria-hidden="true"></span>
            <div ref="particleLayer" class="match3-particles" aria-hidden="true"></div>
            <div class="match3-floaters" aria-hidden="true">
              <span
                v-for="floater in floaters"
                :key="floater.id"
                class="match3-floater"
                :class="{ 'is-big': floater.big, 'is-praise': floater.praise }"
                :style="{ left: `${floater.left}%`, top: `${floater.top}%` }"
                >{{ floater.text }}</span
              >
            </div>
            <div
              v-if="praise"
              :key="praise.id"
              class="match3-praise"
              :class="[`is-level-${praise.level}`, { 'is-reduced': praise.reduced }]"
              :style="{ '--praise-ms': `${praise.durationMs}ms` }"
              data-match3-praise
              :data-level="praise.level"
              aria-live="polite"
            >
              <span class="match3-praise-rays" aria-hidden="true"></span>
              <span class="match3-praise-ring" aria-hidden="true"></span>
              <span v-if="praise.level >= 4" class="match3-praise-ring is-second" aria-hidden="true"></span>
              <span
                v-for="(star, index) in praiseStars"
                :key="`star-${index}`"
                class="match3-praise-star"
                :style="{ left: `${star.left}%`, top: `${star.top}%`, animationDelay: `${star.delay}ms` }"
                aria-hidden="true"
                >{{ star.glyph }}</span
              >
              <span
                v-for="(ribbon, index) in praiseRibbons"
                :key="`ribbon-${index}`"
                class="match3-praise-ribbon"
                :class="`match3-kind-${ribbon.kind}`"
                :style="{
                  left: `${ribbon.left}%`,
                  animationDelay: `${ribbon.delay}ms`,
                  '--ribbon-drift': `${ribbon.drift}px`,
                }"
                aria-hidden="true"
              ></span>
              <span class="match3-praise-text">{{ praise.text }}</span>
              <span v-if="praise.combo > 1" class="match3-praise-combo">连锁 ×{{ praise.combo }}</span>
            </div>
          </div>
        </div>

        <p v-if="shuffleHint" class="game-hint-line" role="status">没有能消的啦，帮你重新排一排，不扣步数</p>
        <p v-else class="game-hint-line">滑一滑交换星球，三个相同就消除，换错弹回不扣步</p>
        <div v-if="showPraiseVoiceHint" class="match3-voice-hint" data-praise-voice-hint>
          <span class="match3-voice-hint-text">连锁时可以喊出称赞哦</span>
          <button type="button" class="match3-voice-hint-enable" @click="enablePraiseVoice">开启称赞语音</button>
          <button
            type="button"
            class="match3-voice-hint-close"
            aria-label="关闭称赞语音入口"
            @click="dismissPraiseVoiceHint"
          >
            <ControlIconSvg name="close" :size="16" />
          </button>
        </div>
      </template>

      <GameCompletionOverlay v-if="overlay">
        <span v-if="settlementRibbons.length" class="match3-settle-ribbons" aria-hidden="true">
          <span
            v-for="(ribbon, index) in settlementRibbons"
            :key="`settle-ribbon-${index}`"
            class="match3-settle-ribbon"
            :class="`match3-kind-${ribbon.kind}`"
            :style="{
              left: `${ribbon.left}%`,
              animationDelay: `${ribbon.delay}ms`,
              '--ribbon-drift': `${ribbon.drift}px`,
            }"
          ></span>
        </span>
        <span class="game-overlay-icon">
          <ControlIconSvg :name="state.won ? 'trophy' : 'sparkle'" :size="26" />
        </span>
        <h3 class="game-overlay-title">{{ state.won ? '目标完成啦！' : '就差一点点！' }}</h3>
        <div
          v-if="state.won"
          class="match3-settle-stars"
          role="img"
          :aria-label="`星星评级 ${settlementStars} 星`"
          data-match3-stars
          :data-stars="settlementStars"
        >
          <span
            v-for="star in 3"
            :key="star"
            class="match3-settle-star"
            :class="{ 'is-lit': star <= settlementStars }"
            :style="{ animationDelay: `${(star - 1) * 220}ms` }"
            aria-hidden="true"
          >
            <ControlIconSvg name="star" :size="34" />
          </span>
        </div>
        <p class="match3-settle-line">{{ MATCH3_SETTLEMENT_LINES[settlementStars] }}</p>
        <p class="game-overlay-text">
          {{ difficultyLabel }} · {{ targetText }}，得了 {{ state.score }} 分，用了
          {{ state.moves }} 步，成绩已记入游戏馆。
        </p>
        <div class="game-overlay-actions">
          <button class="btn-cosmic btn-gold" @click="startGame(difficulty, true)">再来一局</button>
          <button class="btn-soft" @click="changeDifficulty">换难度</button>
          <button class="btn-soft" @click="emit('leave')">返回大厅</button>
        </div>
      </GameCompletionOverlay>
    </div>
  </div>

  <footer v-if="started && !overlay" class="focus-bottom-dock game-dock">
    <div class="game-dock-inner">
      <div class="game-dock-side">
        <p class="game-dock-tip">{{ difficultyLabel }} · 提示免费，死局自动洗牌</p>
        <div class="game-dock-actions">
          <button class="btn-soft" @click="showHint">
            <ControlIconSvg name="lightbulb" :size="14" />
            提示
          </button>
          <button class="btn-soft" @click="askRestart">
            <ControlIconSvg name="refresh" :size="14" />
            重开
          </button>
          <button class="btn-soft" @click="askChangeDifficulty">
            <ControlIconSvg name="target" :size="14" />
            难度
          </button>
        </div>
      </div>
    </div>
  </footer>
  <ArcadeConfirmDialog :request="confirm.pending.value" @confirm="confirm.confirm" @cancel="confirm.cancel" />
</template>

<style scoped>
/* 界面氛围：卡片内低对比星光 + 星云光晕，唯一新增常驻循环为星点层慢速漂移。
   颜色全走语义 token，护眼主题随 token 自动降饱和；点击穿透不遮操作。 */
.match3-card {
  isolation: isolate;
  overflow: hidden;
}
.match3-card > :not(.match3-ambience, .game-overlay, .completion-reopen) {
  position: relative;
  z-index: 1;
}
.match3-ambience {
  position: absolute;
  inset: 0;
  z-index: 0;
  border-radius: inherit;
  pointer-events: none;
  background:
    radial-gradient(circle at 16% 8%, color-mix(in srgb, var(--accent-purple) 27%, transparent), transparent 46%),
    radial-gradient(circle at 86% 92%, color-mix(in srgb, var(--accent-cyan) 22%, transparent), transparent 44%),
    radial-gradient(circle at 50% 46%, color-mix(in srgb, var(--accent-gold) 12%, transparent), transparent 58%);
}
.match3-ambience::before,
.match3-ambience::after {
  content: '';
  position: absolute;
  inset: -6%;
  background-repeat: repeat;
  background-size: 180px 180px;
  will-change: transform;
}
.match3-ambience::before {
  background-image:
    radial-gradient(circle, color-mix(in srgb, var(--text-on-brand) 72%, transparent) 1.2px, transparent 1.8px),
    radial-gradient(circle, color-mix(in srgb, var(--accent-gold-bright) 66%, transparent) 1px, transparent 1.6px),
    radial-gradient(circle, color-mix(in srgb, var(--accent-cyan-bright) 60%, transparent) 0.9px, transparent 1.5px);
  background-position:
    12px 22px,
    96px 64px,
    148px 132px;
  opacity: 0.8;
  animation: match3AmbienceDrift 28s ease-in-out infinite alternate;
}
.match3-ambience::after {
  background-image:
    radial-gradient(circle, color-mix(in srgb, var(--text-on-brand) 52%, transparent) 0.8px, transparent 1.4px),
    radial-gradient(circle, color-mix(in srgb, var(--accent-purple-bright) 58%, transparent) 1px, transparent 1.6px);
  background-position:
    58px 118px,
    164px 34px;
  opacity: 0.55;
  animation: match3AmbienceDrift 40s ease-in-out infinite alternate-reverse;
}
/* 消除/拖动期暂停星光漂移省帧，空闲恢复。 */
.match3-card.is-busy .match3-ambience::before,
.match3-card.is-busy .match3-ambience::after {
  animation-play-state: paused;
}
@keyframes match3AmbienceDrift {
  from {
    transform: translate3d(-8px, -5px, 0);
  }
  to {
    transform: translate3d(8px, 6px, 0);
  }
}
.match3-target {
  display: flex;
  align-items: center;
  gap: var(--ss-space-3);
  width: min(100%, 440px);
  margin: 0 auto var(--ss-space-3);
}
.match3-target-label {
  color: var(--text-secondary);
  font-size: var(--ss-font-size-sm);
  font-weight: var(--ss-weight-bold);
  white-space: nowrap;
}
.match3-target-track {
  flex: 1;
  height: 12px;
  border-radius: var(--ss-radius-pill);
  background: var(--surface-sunken-strong);
  border: 1px solid var(--border-faint);
  overflow: hidden;
}
.match3-target-fill {
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
  overflow: hidden;
  transform-origin: left center;
  border-radius: var(--ss-radius-pill);
  background: linear-gradient(
    color-mix(in srgb, var(--accent-gold-bright) 88%, transparent),
    var(--accent-gold)
  );
  transition: transform var(--ss-duration-slow) var(--ss-easing-out);
}
.match3-target-track.is-pulse {
  animation: match3TargetPulse 480ms var(--ss-easing-out);
}
/* 进度增长时光泽扫过一次填充条，非常驻。 */
.match3-target-fill::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(
    100deg,
    transparent 32%,
    color-mix(in srgb, var(--text-on-brand) 62%, transparent) 50%,
    transparent 68%
  );
  transform: translateX(-110%);
  opacity: 0;
  pointer-events: none;
}
.match3-target-track.is-gloss .match3-target-fill::after {
  animation: match3TargetSheen 720ms var(--ss-easing-out);
}
@keyframes match3TargetSheen {
  0% {
    opacity: 0;
    transform: translateX(-110%);
  }
  25% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translateX(110%);
  }
}
@keyframes match3TargetPulse {
  0%,
  100% {
    transform: scale(1);
  }
  40% {
    transform: scale(1.04);
  }
}
.match3-target-track.is-done .match3-target-fill {
  background: linear-gradient(
    100deg,
    var(--accent-gold) 20%,
    var(--text-on-brand) 50%,
    var(--accent-gold) 80%
  );
  background-size: 200% 100%;
  animation: match3TargetGloss 900ms var(--ss-easing-out);
}
@keyframes match3TargetGloss {
  from {
    background-position: 120% 0;
  }
  to {
    background-position: -80% 0;
  }
}
.match3-target-num {
  font-size: var(--ss-font-size-sm);
  color: var(--text-primary);
  white-space: nowrap;
}
.match3-moves-low {
  color: var(--accent-gold);
  border-color: color-mix(in srgb, var(--accent-gold) 60%, transparent);
  /* 步数 ≤5 温和金色呼吸（状态循环，非红色催促）。 */
  animation: match3MovesBreath 1.6s ease-in-out infinite alternate;
}
@keyframes match3MovesBreath {
  from {
    background: var(--accent-gold-soft);
    transform: scale(1);
  }
  to {
    background: color-mix(in srgb, var(--accent-gold) 26%, transparent);
    transform: scale(1.05);
  }
}
/* 结算星星评级：逐颗弹跳点亮，未点亮星温和留白。 */
.match3-settle-stars {
  display: flex;
  gap: var(--ss-space-2);
  align-items: center;
  justify-content: center;
}
.match3-settle-star {
  display: grid;
  place-items: center;
  color: var(--text-muted);
  opacity: 0.38;
  transform: scale(0.82);
}
.match3-settle-star.is-lit {
  color: var(--accent-gold);
  opacity: 1;
  filter: drop-shadow(0 2px 8px color-mix(in srgb, var(--accent-gold) 55%, transparent));
  animation: match3SettleStarPop 560ms var(--ss-easing-out) backwards;
}
.match3-settle-star:nth-child(2) {
  margin-bottom: var(--ss-space-2);
}
@keyframes match3SettleStarPop {
  0% {
    opacity: 0;
    transform: scale(0.3) rotate(-24deg);
  }
  62% {
    opacity: 1;
    transform: scale(1.28) rotate(8deg);
  }
  100% {
    opacity: 1;
    transform: scale(1) rotate(0);
  }
}
.match3-settle-line {
  margin: 0;
  color: var(--accent-gold);
  font-size: var(--ss-font-size-md);
  font-weight: var(--ss-weight-extrabold);
}
/* 结算彩带：弹窗内飘落 2s 消退，点击穿透不挡按钮。 */
.match3-settle-ribbons {
  position: absolute;
  inset: 0;
  overflow: hidden;
  border-radius: inherit;
  pointer-events: none;
}
.match3-settle-ribbon {
  position: absolute;
  top: -18px;
  width: 7px;
  height: 15px;
  border-radius: 2px;
  background: linear-gradient(var(--gem-bright), var(--gem-deep));
  opacity: 0;
  animation: match3SettleRibbon 2s var(--ss-easing-out) forwards;
}
@keyframes match3SettleRibbon {
  0% {
    opacity: 0;
    transform: translate(0, 0) rotate(0);
  }
  12% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translate(var(--ribbon-drift, 0), 300px) rotate(340deg);
  }
}
.match3-board {
  position: relative;
  width: min(100cqw, 100cqh, 440px);
  margin: 0 auto;
  aspect-ratio: 1;
  border-radius: var(--ss-radius-lg);
  /* 玻璃托盘：顶部内高光 + 边缘亮线 + 外投影，浅凹槽棋盘格只做承托。 */
  background:
    conic-gradient(
      color-mix(in srgb, var(--text-on-brand) 4%, transparent) 25%,
      transparent 0 50%,
      color-mix(in srgb, var(--text-on-brand) 4%, transparent) 0 75%,
      transparent 0
    ),
    radial-gradient(circle at 50% 42%, var(--surface-sunken) 0%, var(--surface-sunken-strong) 72%);
  background-size:
    calc(200% / var(--match3-size, 8)) calc(200% / var(--match3-size, 8)),
    100% 100%;
  background-position:
    0 0,
    0 0;
  border: 1px solid var(--border-soft);
  box-shadow:
    inset 0 1px 0 color-mix(in srgb, var(--text-on-brand) 26%, transparent),
    inset 0 0 0 1px color-mix(in srgb, var(--text-on-brand) 7%, transparent),
    inset 0 -14px 24px color-mix(in srgb, var(--surface-backdrop) 34%, transparent),
    var(--shadow-glass);
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  overflow: hidden;
}
/* 每格浅凹槽：内阴影网格线，明暗差克制不抢元素。 */
.match3-board::before {
  content: '';
  position: absolute;
  inset: 0;
  background:
    linear-gradient(to right, color-mix(in srgb, var(--surface-backdrop) 26%, transparent) 1px, transparent 1px),
    linear-gradient(to bottom, color-mix(in srgb, var(--surface-backdrop) 26%, transparent) 1px, transparent 1px),
    linear-gradient(to right, color-mix(in srgb, var(--text-on-brand) 6%, transparent) 1px, transparent 1px),
    linear-gradient(to bottom, color-mix(in srgb, var(--text-on-brand) 6%, transparent) 1px, transparent 1px);
  background-size: calc(100% / var(--match3-size, 8)) calc(100% / var(--match3-size, 8));
  background-position:
    0 0,
    0 0,
    1px 0,
    0 1px;
  pointer-events: none;
}
.match3-stars {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(
      circle at 14% 18%,
      color-mix(in srgb, var(--text-on-brand) 30%, transparent) 0 1px,
      transparent 1.6px
    ),
    radial-gradient(
      circle at 78% 9%,
      color-mix(in srgb, var(--text-on-brand) 26%, transparent) 0 1px,
      transparent 1.6px
    ),
    radial-gradient(
      circle at 91% 36%,
      color-mix(in srgb, var(--text-on-brand) 32%, transparent) 0 1px,
      transparent 1.5px
    ),
    radial-gradient(
      circle at 7% 57%,
      color-mix(in srgb, var(--text-on-brand) 30%, transparent) 0 1px,
      transparent 1.5px
    ),
    radial-gradient(
      circle at 64% 88%,
      color-mix(in srgb, var(--text-on-brand) 36%, transparent) 0 1px,
      transparent 1.6px
    ),
    radial-gradient(
      circle at 30% 92%,
      color-mix(in srgb, var(--text-on-brand) 28%, transparent) 0 1px,
      transparent 1.5px
    );
  pointer-events: none;
}
.match3-flash {
  position: absolute;
  inset: 0;
  background: radial-gradient(
    circle at 50% 50%,
    color-mix(in srgb, var(--accent-gold-bright) 22%, transparent),
    transparent 70%
  );
  pointer-events: none;
  z-index: 7;
  animation: match3Flash 420ms var(--ss-easing-out) forwards;
}
.match3-board.is-combo-3 .match3-flash,
.match3-board.is-combo-4 .match3-flash {
  background: radial-gradient(
    circle at 50% 50%,
    color-mix(in srgb, var(--accent-gold-bright) 34%, transparent),
    transparent 72%
  );
}
@keyframes match3Flash {
  0% {
    opacity: 0;
  }
  25% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}
.match3-board.is-combo {
  animation: match3ComboPulse 420ms var(--ss-easing-out);
}
@keyframes match3ComboPulse {
  0% {
    transform: scale(1);
  }
  30% {
    transform: scale(1.012);
  }
  100% {
    transform: scale(1);
  }
}
.match3-board.is-falling .match3-cell {
  /* 重力加速：起步慢、落地快，砍掉 ease-out 长尾爬行。 */
  transition-timing-function: cubic-bezier(0.5, 0.05, 0.75, 0.4);
}
.match3-cell.is-landed .match3-gem {
  animation: match3LandSquash 140ms var(--ss-easing-out);
  transform-origin: 50% 92%;
}
@keyframes match3LandSquash {
  0% {
    transform: scale(1.06, 0.92);
  }
  55% {
    transform: scale(0.97, 1.04);
  }
  100% {
    transform: scale(1, 1);
  }
}
.match3-board.is-shuffling .match3-gem {
  animation: match3Shuffle 600ms var(--ss-easing-standard);
}
@keyframes match3Shuffle {
  0% {
    transform: scale(1) rotate(0);
    opacity: 1;
  }
  45% {
    transform: scale(0.5) rotate(20deg);
    opacity: 0;
  }
  70% {
    transform: scale(0.7) rotate(-10deg);
    opacity: 0.6;
  }
  100% {
    transform: scale(1) rotate(0);
    opacity: 1;
  }
}
.match3-cloud {
  position: absolute;
  top: 0;
  left: 0;
  background:
    radial-gradient(
      ellipse 30% 24% at 64% 36%,
      color-mix(in srgb, var(--accent-pink-bright) 42%, transparent) 0 40%,
      transparent 100%
    ),
    radial-gradient(
      ellipse 48% 40% at 38% 44%,
      color-mix(in srgb, var(--accent-purple) 52%, transparent) 0 58%,
      transparent 100%
    ),
    radial-gradient(
      ellipse 44% 40% at 62% 62%,
      color-mix(in srgb, var(--accent-purple-deep) 54%, transparent) 0 58%,
      transparent 100%
    ),
    radial-gradient(
      ellipse 34% 30% at 40% 68%,
      color-mix(in srgb, var(--accent-purple) 52%, transparent) 0 56%,
      transparent 100%
    );
  pointer-events: none;
  z-index: 0;
  opacity: 0.62;
}
.match3-cloud::after {
  content: '';
  position: absolute;
  inset: 0;
  background:
    radial-gradient(circle at 30% 34%, var(--text-on-brand) 0 1.5px, transparent 2.5px),
    radial-gradient(circle at 58% 26%, var(--text-on-brand) 0 1px, transparent 2px),
    radial-gradient(circle at 68% 58%, var(--text-on-brand) 0 1.5px, transparent 2.5px),
    radial-gradient(circle at 42% 66%, var(--text-on-brand) 0 1px, transparent 2px),
    radial-gradient(circle at 24% 58%, var(--text-on-brand) 0 1px, transparent 2px);
  opacity: 0.55;
}
.match3-cloud.is-thick {
  background:
    radial-gradient(
      ellipse 30% 24% at 64% 36%,
      color-mix(in srgb, var(--accent-pink-bright) 58%, transparent) 0 40%,
      transparent 100%
    ),
    radial-gradient(
      ellipse 48% 40% at 38% 44%,
      color-mix(in srgb, var(--accent-purple-bright) 42%, transparent) 0 58%,
      transparent 100%
    ),
    radial-gradient(
      ellipse 44% 40% at 62% 62%,
      color-mix(in srgb, var(--accent-purple) 68%, transparent) 0 58%,
      transparent 100%
    ),
    radial-gradient(
      ellipse 34% 30% at 40% 68%,
      color-mix(in srgb, var(--accent-purple-deep) 70%, transparent) 0 56%,
      transparent 100%
    );
}
.match3-cell {
  position: absolute;
  top: 0;
  left: 0;
  display: grid;
  place-items: center;
  padding: 1px;
  border: 0;
  background: transparent;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: transform 300ms var(--ss-easing-out);
}
/* 成交/弹回缓动由内联 transitionTimingFunction 按速度与结果切换。 */
.match3-cell.is-dragging,
.match3-cell.is-neighbor {
  transition: none;
  will-change: transform;
}
/* 缩放只走 gem 一层（cell 不再叠 scale），起拖一次到位不胀两下。 */
.match3-gem {
  transition:
    transform 120ms cubic-bezier(0.2, 0.9, 0.3, 1.2),
    opacity 140ms linear;
}
.match3-cell.is-neighbor .match3-gem {
  transform: scale(0.96);
}
.match3-board.is-swapping .match3-gem {
  transform: scale(1.06);
}
.match3-cell.is-selected .match3-gem,
.match3-cell.is-dragging .match3-gem {
  transform: scale(1.1);
}
.match3-cell.is-selected .match3-gem,
.match3-cell.is-dragging .match3-gem {
  transform: translateY(-2px) scale(1.1);
}
.match3-cell.is-selected .match3-gem :deep(.match3-orb),
.match3-cell.is-dragging .match3-gem :deep(.match3-orb) {
  box-shadow:
    0 0 0 3px var(--accent-gold),
    inset 0 2px 3px color-mix(in srgb, var(--text-on-brand) 55%, transparent),
    inset -4px -6px 9px color-mix(in srgb, var(--gem-deep) 68%, transparent),
    0 8px 12px color-mix(in srgb, var(--surface-backdrop) 58%, transparent);
}
.match3-cell.is-selected .match3-gem::before,
.match3-cell.is-dragging .match3-gem::before {
  transform: scale(1.18);
  opacity: 0.55;
}
.match3-cell.is-neighbor .match3-gem :deep(.match3-orb) {
  box-shadow:
    0 0 0 2px color-mix(in srgb, var(--accent-gold) 70%, transparent),
    inset 0 2px 3px color-mix(in srgb, var(--text-on-brand) 55%, transparent),
    inset -4px -6px 9px color-mix(in srgb, var(--gem-deep) 68%, transparent),
    0 3px 5px color-mix(in srgb, var(--surface-backdrop) 55%, transparent);
}
/* 无效交换只靠快速弹回表达，不再叠抖动拖时长。 */
.match3-cell.is-hint .match3-gem {
  animation: match3HintPulse 700ms var(--ss-easing-standard) infinite alternate;
}
@keyframes match3HintPulse {
  from {
    transform: scale(1);
  }
  to {
    transform: scale(1.1);
  }
}
.match3-cell.is-clearing .match3-gem,
.match3-cell.is-bursting .match3-gem {
  animation: match3ClearPop var(--match3-clear-ms, 200ms) linear forwards;
}
.match3-cell.is-spawning .match3-gem {
  animation: match3SpawnConverge 280ms var(--ss-easing-out);
}
@keyframes match3SpawnConverge {
  0% {
    transform: scale(0.35);
    opacity: 0.4;
  }
  60% {
    transform: scale(1.18);
    opacity: 1;
  }
  100% {
    transform: scale(1);
    opacity: 1;
  }
}
/* 消除三段各带缓动：膨胀 ease-out、塌缩加速，opacity 只在最后一段掉；
   不动 filter，避免整颗渐变+阴影逐帧重绘。 */
@keyframes match3ClearPop {
  0% {
    transform: scale(1);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.2, 0.9, 0.3, 1);
  }
  28% {
    transform: scale(1.14);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.55, 0, 0.85, 0.36);
  }
  62% {
    transform: scale(0.55) rotate(8deg);
    opacity: 1;
  }
  100% {
    transform: scale(0.15) rotate(20deg);
    opacity: 0;
  }
}
.match3-stripe {
  position: absolute;
  z-index: 2;
  background: linear-gradient(
    color-mix(in srgb, var(--text-on-brand) 92%, transparent),
    var(--text-on-brand),
    color-mix(in srgb, var(--accent-gold-bright) 82%, transparent)
  );
  border-radius: var(--ss-radius-pill);
  opacity: 0.96;
  box-shadow:
    0 0 0 1px color-mix(in srgb, var(--accent-gold) 72%, transparent),
    0 0 8px color-mix(in srgb, var(--text-on-brand) 72%, transparent);
  pointer-events: none;
}
/* 方向箭头：静止时也能预示横/竖清的方向。 */
.match3-stripe::before,
.match3-stripe::after {
  content: '';
  position: absolute;
  width: 0;
  height: 0;
  border: 5px solid transparent;
}
.match3-stripe.is-row {
  left: 5%;
  right: 5%;
  top: calc(50% - 3px);
  height: 6px;
}
.match3-stripe.is-row::before {
  left: -3px;
  top: 50%;
  transform: translateY(-50%);
  border-right-color: var(--text-on-brand);
  border-left: 0;
}
.match3-stripe.is-row::after {
  right: -3px;
  top: 50%;
  transform: translateY(-50%);
  border-left-color: var(--text-on-brand);
  border-right: 0;
}
.match3-stripe.is-col {
  top: 5%;
  bottom: 5%;
  left: calc(50% - 3px);
  width: 6px;
}
.match3-stripe.is-col::before {
  top: -3px;
  left: 50%;
  transform: translateX(-50%);
  border-bottom-color: var(--text-on-brand);
  border-top: 0;
}
.match3-stripe.is-col::after {
  bottom: -3px;
  left: 50%;
  transform: translateX(-50%);
  border-top-color: var(--text-on-brand);
  border-bottom: 0;
}
.match3-bomb-ring {
  position: absolute;
  z-index: 2;
  inset: 9%;
  border: 3px solid var(--text-on-brand);
  border-radius: 50%;
  opacity: 0.96;
  box-shadow:
    0 0 0 1px color-mix(in srgb, var(--accent-gold) 72%, transparent),
    0 0 8px color-mix(in srgb, var(--text-on-brand) 72%, transparent),
    inset 0 0 0 2px color-mix(in srgb, var(--text-on-brand) 52%, transparent),
    inset 0 0 8px color-mix(in srgb, var(--text-on-brand) 62%, transparent);
  pointer-events: none;
}
/* 炸弹核心亮点：双环 + 核心，静止可辨。 */
.match3-bomb-ring::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  width: 22%;
  height: 22%;
  border-radius: 50%;
  background: radial-gradient(
    circle at 35% 30%,
    var(--text-on-brand),
    var(--accent-gold-bright) 58%,
    var(--accent-gold) 100%
  );
  transform: translate(-50%, -50%);
  box-shadow: 0 0 8px color-mix(in srgb, var(--accent-gold-bright) 82%, transparent);
}
.match3-particles {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  z-index: 5;
}
.match3-particles :deep(.match3-particle) {
  position: absolute;
  color: var(--gem-bright);
  font-size: var(--ss-font-size-base);
  pointer-events: none;
  text-shadow: 0 0 6px color-mix(in srgb, var(--gem-bright) 80%, transparent);
}
.match3-particles :deep(.match3-shock) {
  position: absolute;
  aspect-ratio: 1;
  border: 2px solid var(--gem-bright);
  border-radius: 50%;
  box-shadow: 0 0 8px color-mix(in srgb, var(--gem-bright) 60%, transparent);
  pointer-events: none;
}
.match3-particles :deep(.match3-beam) {
  position: absolute;
  pointer-events: none;
  border-radius: var(--ss-radius-pill);
  background: linear-gradient(
    color-mix(in srgb, var(--text-on-brand) 88%, transparent),
    color-mix(in srgb, var(--gem-bright) 72%, transparent),
    color-mix(in srgb, var(--text-on-brand) 88%, transparent)
  );
  box-shadow: 0 0 14px color-mix(in srgb, var(--gem-bright) 78%, transparent);
}
.match3-particles :deep(.match3-ripple) {
  position: absolute;
  aspect-ratio: 1;
  border: 3px solid var(--gem-bright);
  border-radius: 50%;
  box-shadow:
    0 0 12px color-mix(in srgb, var(--gem-bright) 66%, transparent),
    inset 0 0 12px color-mix(in srgb, var(--gem-bright) 44%, transparent);
  pointer-events: none;
}
.match3-floaters {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 6;
}
.match3-floater {
  position: absolute;
  transform: translate(-50%, -50%);
  color: var(--accent-gold);
  font-size: var(--ss-font-size-xl);
  font-weight: var(--ss-weight-extrabold);
  white-space: nowrap;
  text-shadow: 0 1px 8px var(--surface-backdrop);
  animation: match3Floater 1.1s var(--ss-easing-out) forwards;
}
.match3-floater.is-big {
  font-size: var(--ss-font-size-2xl);
}
@keyframes match3Floater {
  0% {
    opacity: 0;
    transform: translate(-50%, calc(-50% + 8px)) scale(0.9);
  }
  20% {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1);
  }
  75% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translate(-50%, calc(-50% - 16px));
  }
}
/* 称赞语音一次性小入口：文档流内小条，不遮棋盘与操作区。 */
.match3-voice-hint {
  display: flex;
  align-items: center;
  gap: var(--ss-space-2);
  width: min(100%, 440px);
  margin: var(--ss-space-2) auto 0;
  padding: 0 var(--ss-space-1) 0 var(--ss-space-3);
  border: 1px solid var(--border-soft);
  border-radius: var(--ss-radius-pill);
  background: var(--surface-glass);
}
.match3-voice-hint-text {
  flex: 1;
  color: var(--text-secondary);
  font-size: var(--ss-font-size-sm);
  font-weight: var(--ss-weight-bold);
  white-space: nowrap;
}
.match3-voice-hint-enable {
  min-height: 44px;
  padding: 0 var(--ss-space-3);
  border: 0;
  background: transparent;
  color: var(--accent-gold);
  font-size: var(--ss-font-size-sm);
  font-weight: var(--ss-weight-extrabold);
  white-space: nowrap;
  cursor: pointer;
}
.match3-voice-hint-close {
  display: grid;
  width: 44px;
  height: 44px;
  place-items: center;
  border: 0;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
}
.match3-floater.is-praise {
  color: var(--accent-gold-bright);
  font-size: var(--ss-font-size-2xl);
  text-shadow:
    0 2px 0 color-mix(in srgb, var(--surface-backdrop) 72%, transparent),
    0 0 12px color-mix(in srgb, var(--accent-gold) 72%, transparent);
  animation: match3PraiseSmall 900ms var(--ss-easing-out) forwards;
}
@keyframes match3PraiseSmall {
  0% {
    opacity: 0;
    transform: translate(-50%, -50%) scale(0.5) rotate(-4deg);
  }
  30% {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1.15) rotate(0);
  }
  45% {
    transform: translate(-50%, -50%) scale(1);
  }
  78% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translate(-50%, calc(-50% - 18px)) scale(1);
  }
}
/* 动态称赞界面：中央大字是本屏高光（渐变字/柔光只用在此层），全程点击穿透。 */
.match3-praise {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 8;
  overflow: hidden;
}
.match3-praise-rays {
  position: absolute;
  left: 50%;
  top: 42%;
  width: 92%;
  aspect-ratio: 1;
  border-radius: 50%;
  background: repeating-conic-gradient(
    from 0deg,
    color-mix(in srgb, var(--accent-gold-bright) 36%, transparent) 0deg 7deg,
    transparent 7deg 18deg
  );
  -webkit-mask-image: radial-gradient(circle, var(--text-on-brand) 0 40%, transparent 70%);
  mask-image: radial-gradient(circle, var(--text-on-brand) 0 40%, transparent 70%);
  animation: match3PraiseRays var(--praise-ms, 900ms) var(--ss-easing-out) forwards;
}
@keyframes match3PraiseRays {
  0% {
    opacity: 0;
    transform: translate(-50%, -50%) scale(0.45) rotate(-14deg);
  }
  26% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translate(-50%, -50%) scale(1.08) rotate(16deg);
  }
}
.match3-praise-ring {
  position: absolute;
  left: 50%;
  top: 42%;
  width: 46%;
  aspect-ratio: 1;
  border: 3px solid color-mix(in srgb, var(--accent-gold-bright) 82%, transparent);
  border-radius: 50%;
  box-shadow:
    0 0 18px color-mix(in srgb, var(--accent-gold) 55%, transparent),
    inset 0 0 18px color-mix(in srgb, var(--accent-gold) 38%, transparent);
  animation: match3PraiseRing var(--praise-ms, 900ms) var(--ss-easing-out) forwards;
}
.match3-praise-ring.is-second {
  border-color: color-mix(in srgb, var(--accent-pink-bright) 78%, transparent);
  animation-delay: 110ms;
}
@keyframes match3PraiseRing {
  0% {
    opacity: 0.95;
    transform: translate(-50%, -50%) scale(0.3);
  }
  70% {
    opacity: 0.5;
  }
  100% {
    opacity: 0;
    transform: translate(-50%, -50%) scale(1.9);
  }
}
.match3-praise-star {
  position: absolute;
  transform: translate(-50%, -50%);
  color: var(--accent-gold-bright);
  font-size: var(--ss-font-size-xl);
  text-shadow: 0 0 10px color-mix(in srgb, var(--accent-gold) 85%, transparent);
  animation: match3PraiseStar var(--praise-ms, 900ms) var(--ss-easing-out) forwards;
}
@keyframes match3PraiseStar {
  0% {
    opacity: 0;
    transform: translate(-50%, -50%) scale(0.3) rotate(-30deg);
  }
  30% {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1.35) rotate(8deg);
  }
  100% {
    opacity: 0;
    transform: translate(-50%, calc(-50% - 22px)) scale(0.8) rotate(24deg);
  }
}
.match3-praise-ribbon {
  position: absolute;
  top: 16%;
  width: 7px;
  height: 15px;
  border-radius: 2px;
  background: linear-gradient(var(--gem-bright), var(--gem-deep, var(--gem-bright)));
  opacity: 0;
  animation: match3PraiseRibbon var(--praise-ms, 1100ms) var(--ss-easing-out) forwards;
}
@keyframes match3PraiseRibbon {
  0% {
    opacity: 0;
    transform: translate(0, -12px) rotate(0);
  }
  22% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translate(var(--ribbon-drift, 0), 150px) rotate(320deg);
  }
}
.match3-praise-text {
  position: absolute;
  left: 50%;
  top: 42%;
  transform: translate(-50%, -50%);
  white-space: nowrap;
  font-weight: var(--ss-weight-black);
  letter-spacing: 0.04em;
  background: linear-gradient(
    var(--text-on-brand) 8%,
    var(--accent-gold-bright) 52%,
    var(--accent-gold) 92%
  );
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter:
    drop-shadow(0 2px 0 color-mix(in srgb, var(--surface-backdrop) 78%, transparent))
    drop-shadow(0 0 14px color-mix(in srgb, var(--accent-gold) 62%, transparent));
  animation: match3PraiseText var(--praise-ms, 900ms) var(--ss-easing-out) forwards;
}
.match3-praise.is-level-2 .match3-praise-text {
  font-size: clamp(var(--ss-font-size-4xl), 10vw, var(--ss-font-size-5xl));
}
.match3-praise.is-level-3 .match3-praise-text {
  font-size: clamp(var(--ss-font-size-5xl), 11.5vw, var(--ss-font-size-6xl));
}
.match3-praise.is-level-4 .match3-praise-text {
  font-size: clamp(var(--ss-font-size-6xl), 13.5vw, var(--ss-font-size-7xl));
}
@keyframes match3PraiseText {
  0% {
    opacity: 0;
    transform: translate(-50%, -50%) scale(0.5) rotate(-4deg);
  }
  24% {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1.15) rotate(0);
  }
  38% {
    transform: translate(-50%, -50%) scale(1);
  }
  80% {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1);
  }
  100% {
    opacity: 0;
    transform: translate(-50%, calc(-50% - 26px)) scale(1.02);
  }
}
.match3-praise-combo {
  position: absolute;
  left: 50%;
  top: calc(42% + 44px);
  transform: translateX(-50%);
  white-space: nowrap;
  color: var(--text-on-brand);
  font-size: var(--ss-font-size-xl);
  font-weight: var(--ss-weight-extrabold);
  text-shadow:
    0 2px 0 color-mix(in srgb, var(--surface-backdrop) 78%, transparent),
    0 0 10px color-mix(in srgb, var(--accent-gold) 70%, transparent);
  animation: match3PraiseCombo var(--praise-ms, 900ms) var(--ss-easing-out) forwards;
}
@keyframes match3PraiseCombo {
  0% {
    opacity: 0;
    transform: translateX(-50%) translateY(8px) scale(0.8);
  }
  30% {
    opacity: 1;
    transform: translateX(-50%) translateY(0) scale(1.08);
  }
  45% {
    transform: translateX(-50%) scale(1);
  }
  80% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translateX(-50%) translateY(-16px);
  }
}
/* 减弱动效：150ms 纯淡入淡出、无弹跳无彩带，图案只留静态星芒一帧。 */
.match3-praise.is-reduced .match3-praise-rays {
  animation: match3PraiseFade 900ms linear forwards;
  transform: translate(-50%, -50%);
}
.match3-praise.is-reduced .match3-praise-ring,
.match3-praise.is-reduced .match3-praise-star,
.match3-praise.is-reduced .match3-praise-ribbon {
  display: none;
}
.match3-praise.is-reduced .match3-praise-text {
  animation: match3PraiseFadeText 900ms linear forwards;
}
.match3-praise.is-reduced .match3-praise-combo {
  animation: match3PraiseFade 900ms linear forwards;
}
@keyframes match3PraiseFade {
  0% {
    opacity: 0;
  }
  17% {
    opacity: 1;
  }
  83% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}
@keyframes match3PraiseFadeText {
  0% {
    opacity: 0;
    transform: translate(-50%, -50%);
  }
  17% {
    opacity: 1;
    transform: translate(-50%, -50%);
  }
  83% {
    opacity: 1;
    transform: translate(-50%, -50%);
  }
  100% {
    opacity: 0;
    transform: translate(-50%, -50%);
  }
}
@media (prefers-reduced-motion: reduce) {
  .match3-cell {
    transition-duration: 150ms;
  }
  .match3-cell.is-hint .match3-gem,
  .match3-cell.is-clearing .match3-gem,
  .match3-cell.is-landed .match3-gem,
  .match3-cell.is-spawning .match3-gem,
  .match3-target-track.is-pulse,
  .match3-target-track.is-done .match3-target-fill,
  .match3-board.is-shuffling .match3-gem,
  .match3-board.is-combo,
  .match3-flash,
  .match3-floater,
  .match3-praise-rays,
  .match3-praise-ring,
  .match3-praise-star,
  .match3-praise-ribbon,
  .match3-praise-text,
  .match3-praise-combo {
    animation-duration: 150ms;
    animation-iteration-count: 1;
  }
  .match3-flash {
    animation: none;
  }
  .match3-board.is-swapping .match3-cell {
    transition-duration: 150ms;
  }
  .match3-target-fill {
    transition-duration: 150ms;
  }
  /* 氛围漂移与步数呼吸停，星级只淡入，彩带不飘。 */
  .match3-ambience::before,
  .match3-ambience::after,
  .match3-moves-low,
  .match3-target-track.is-gloss .match3-target-fill::after {
    animation: none;
  }
  .match3-settle-ribbon {
    display: none;
  }
  .match3-settle-star.is-lit {
    animation-duration: 150ms;
  }
}
</style>
