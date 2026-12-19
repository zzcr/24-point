<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import ControlIconSvg, { type ControlIconId } from '@/components/common/ControlIconSvg.vue';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { useArcadeProgress } from '@/composables/useArcadeProgress';
import { useArcadeConfirm } from '@/composables/useArcadeConfirm';
import type { ArcadeDifficulty } from '@/core/games/types';
import ArcadeConfirmDialog from '../ArcadeConfirmDialog.vue';
import GameCompletionOverlay from '../GameCompletionOverlay.vue';
import { validateMemoryProgress, type MemoryProgress } from '@/core/games/arcadeProgress';
import {
  createMemoryGame,
  flipMemoryCard,
  getMemoryShape,
  isMemoryCardFaceUp,
  resolveMemoryMismatch,
  type MemoryDifficulty,
  type MemoryState,
} from '@/core/games/memory';

const MISMATCH_MS = 850;
const MATCH_POP_MS = 420;
const WIN_OVERLAY_MS = 480;
const DEAL_MS = 520;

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
  result: [result: { won: boolean; moves?: number; difficulty?: ArcadeDifficulty }];
  'new-game': [];
  leave: [];
}>();

const DIFFICULTY_OPTIONS: readonly {
  id: MemoryDifficulty;
  label: string;
  sizeLabel: string;
  hint: string;
  icon: ControlIconId;
}[] = [
  { id: 'easy', label: '简单', sizeLabel: '4×3', hint: '6 对汉字图案', icon: 'sparkle' },
  { id: 'medium', label: '中等', sizeLabel: '4×4', hint: '8 对汉字图案', icon: 'target' },
  { id: 'hard', label: '困难', sizeLabel: '5×4', hint: '10 对汉字图案', icon: 'flame' },
];

// 单局进度持久化：进局先读档，恢复牌面/已配对/步数/计时（半翻不存）。
const confirm = useArcadeConfirm();
const progress = useArcadeProgress<MemoryProgress>('memory', validateMemoryProgress);
const restoredProgress = progress.restored;
const restoredData = restoredProgress?.data;

const started = ref(restoredData !== undefined);
const dealing = ref(false);
const difficulty = ref<MemoryDifficulty>(restoredData?.state.difficulty ?? 'easy');
const state = ref<MemoryState>(
  restoredData
    ? { ...restoredData.state, cards: restoredData.state.cards.map((card) => ({ ...card })) }
    : createMemoryGame(Date.now(), 'easy'),
);
const overlay = ref(false);
const resultEmitted = ref(false);
const poppingIds = ref<number[]>([]);
const mismatchIds = ref<number[]>([]);
const boardRef = ref<HTMLElement | null>(null);

/**
 * 键盘操作（无障碍补齐）：方向键在牌间移动焦点，Enter/空格由原生按钮触发翻牌。
 * 上/下箭头按列数跳行，Home/End 到首/末张；已配对或锁定中的牌不可聚焦，跳过。
 */
function focusMemoryCard(index: number): void {
  const buttons = boardRef.value?.querySelectorAll<HTMLButtonElement>('.memory-card');
  const target = buttons?.[index];
  if (target && !target.disabled) target.focus();
}

function onCardKeyDown(event: KeyboardEvent, index: number): void {
  const cols = state.value.cols;
  const total = state.value.cards.length;
  let next: number | null = null;
  if (event.key === 'ArrowRight') next = index + 1;
  else if (event.key === 'ArrowLeft') next = index - 1;
  else if (event.key === 'ArrowDown') next = index + cols;
  else if (event.key === 'ArrowUp') next = index - cols;
  else if (event.key === 'Home') next = 0;
  else if (event.key === 'End') next = total - 1;
  else return;
  event.preventDefault();
  if (next === null || next < 0 || next >= total) return;
  focusMemoryCard(next);
}

let mismatchTimer = 0;
let matchPopTimer = 0;
let winTimer = 0;
let dealTimer = 0;

const difficultyLabel = computed(
  () => DIFFICULTY_OPTIONS.find((option) => option.id === difficulty.value)?.label ?? '简单',
);
const shape = computed(() => getMemoryShape(state.value.difficulty));
const boardStyle = computed(() => ({
  '--memory-cols': String(state.value.cols),
  '--memory-rows': String(state.value.rows),
}));

function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(pattern);
  }
}

function emitStatus(playing: boolean): void {
  emit('status', {
    moves: state.value.moves,
    playing,
    difficulty: difficulty.value,
    label: started.value ? `${difficultyLabel.value} · ${shape.value.pairCount} 对` : '翻开两张配对',
  });
}

function clearTimers(): void {
  if (mismatchTimer) window.clearTimeout(mismatchTimer);
  if (matchPopTimer) window.clearTimeout(matchPopTimer);
  if (winTimer) window.clearTimeout(winTimer);
  if (dealTimer) window.clearTimeout(dealTimer);
  mismatchTimer = 0;
  matchPopTimer = 0;
  winTimer = 0;
  dealTimer = 0;
}

function progressSnapshot(): { data: MemoryProgress; moves: number } | null {
  // 未开局或已通关不存档，刷新不复活旧局；半翻/锁定是瞬态，落盘时归位。
  if (!started.value || state.value.won) return null;
  return {
    data: {
      state: {
        ...state.value,
        cards: state.value.cards.map((card) => ({ ...card })),
        flipped: [],
        locked: false,
      },
    },
    moves: state.value.moves,
  };
}

function persistProgress(): void {
  const snapshot = progressSnapshot();
  if (snapshot) progress.save(snapshot.data, snapshot.moves);
  else progress.clear();
}

progress.bindSnapshot(progressSnapshot);

function startGame(nextDifficulty: MemoryDifficulty, notify: boolean): void {
  clearTimers();
  difficulty.value = nextDifficulty;
  state.value = createMemoryGame(Date.now() ^ (Math.random() * 0x100000000), nextDifficulty);
  overlay.value = false;
  resultEmitted.value = false;
  poppingIds.value = [];
  mismatchIds.value = [];
  started.value = true;
  dealing.value = true;
  dealTimer = window.setTimeout(() => {
    dealing.value = false;
    dealTimer = 0;
  }, DEAL_MS);
  if (notify) emit('new-game');
  emitStatus(true);
  persistProgress();
}

function changeDifficulty(): void {
  progress.clear();
  clearTimers();
  started.value = false;
  dealing.value = false;
  overlay.value = false;
  resultEmitted.value = false;
  poppingIds.value = [];
  mismatchIds.value = [];
  emitStatus(false);
}

function restart(): void {
  if (!started.value) return;
  startGame(difficulty.value, true);
}

function onCardClick(index: number): void {
  if (!started.value || overlay.value || dealing.value) return;
  const result = flipMemoryCard(state.value, index);
  if (result.kind === 'ignored') return;

  if (result.kind === 'flip') {
    state.value = result.state;
    soundEngine.playSelect();
    vibrate(6);
    emitStatus(true);
    return;
  }

  state.value = result.state;
  emitStatus(true);

  if (result.kind === 'match' || result.kind === 'won') {
    soundEngine.playMerge('+');
    vibrate(10);
    poppingIds.value = [result.first, result.second];
    if (matchPopTimer) window.clearTimeout(matchPopTimer);
    matchPopTimer = window.setTimeout(() => {
      poppingIds.value = [];
      matchPopTimer = 0;
    }, MATCH_POP_MS);

    if (result.kind === 'won' && !resultEmitted.value) {
      resultEmitted.value = true;
      emitStatus(false);
      emit('result', { won: true, moves: state.value.moves, difficulty: difficulty.value });
      winTimer = window.setTimeout(() => {
        overlay.value = true;
        winTimer = 0;
      }, WIN_OVERLAY_MS);
    }
    persistProgress();
    return;
  }

  soundEngine.playWrong();
  vibrate([8, 30, 8]);
  persistProgress();
  mismatchIds.value = [result.first, result.second];
  clearMismatchOnly();
  mismatchTimer = window.setTimeout(() => {
    state.value = resolveMemoryMismatch(state.value);
    mismatchIds.value = [];
    mismatchTimer = 0;
    emitStatus(true);
  }, MISMATCH_MS);
}

function clearMismatchOnly(): void {
  if (!mismatchTimer) return;
  window.clearTimeout(mismatchTimer);
  mismatchTimer = 0;
}

function cardClass(index: number): Record<string, boolean> {
  const card = state.value.cards[index];
  return {
    'is-face-up': isMemoryCardFaceUp(state.value, index),
    'is-matched': Boolean(card?.matched),
    'is-match-pop': poppingIds.value.includes(index),
    'is-mismatch': mismatchIds.value.includes(index),
  };
}

function cardDealStyle(index: number): Record<string, string> {
  return {
    '--deal-delay': `${Math.min(index * 28, 360)}ms`,
  };
}


// 防误触：有进度时重开/换难度先确认，没进度直接执行。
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

onMounted(() => {
  if (restoredProgress) {
    emit('status', {
      moves: state.value.moves,
      playing: true,
      label: `${difficultyLabel.value} · ${shape.value.pairCount} 对`,
      elapsedSeconds: restoredProgress.elapsedSeconds,
      restored: true,
      difficulty: difficulty.value,
    });
  }
});

onBeforeUnmount(clearTimers);
</script>

<template>
  <div class="focus-arena-main game-arena">
    <div class="game-board-card" :class="{ 'is-setup': !started }">
      <div v-if="!started" class="sudoku-start">
        <div class="sudoku-start-brand">
          <div class="sudoku-start-copy">
            <p class="sudoku-start-kicker">益智游戏馆</p>
            <h2>记忆翻牌</h2>
            <p>记住图案位置，翻开两张找到相同的一对。</p>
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
            <h2>记忆翻牌</h2>
            <p>{{ difficultyLabel }} · {{ state.cols }}×{{ state.rows }}</p>
          </div>
          <div class="sudoku-head-chips">
            <span class="game-best-chip">
              <ControlIconSvg name="target" :size="12" />
              已配 {{ state.matchedPairs }}/{{ shape.pairCount }}
            </span>
            <span class="game-best-chip">
              <ControlIconSvg name="footprints" :size="12" />
              {{ state.moves }} 步
            </span>
          </div>
        </div>

        <div class="game-board-stage">
          <div
            ref="boardRef"
            class="memory-board"
            :class="{ 'is-dealing': dealing }"
            role="grid"
            aria-label="记忆翻牌棋盘"
            :style="boardStyle"
          >
            <button
              v-for="(card, idx) in state.cards"
              :key="card.id"
              class="memory-card"
              :class="cardClass(card.id)"
              :style="cardDealStyle(card.id)"
              role="gridcell"
              :aria-label="isMemoryCardFaceUp(state, card.id) ? `图案 ${card.symbol}` : '未翻开的牌'"
              :disabled="card.matched || state.locked || dealing"
              @click="onCardClick(card.id)"
              @keydown="onCardKeyDown($event, idx)"
            >
              <span class="memory-card-inner">
                <span class="memory-card-face memory-card-back" aria-hidden="true">
                  <i class="memory-card-pattern"></i>
                </span>
                <span class="memory-card-face memory-card-front" aria-hidden="true">
                  <em>{{ card.symbol }}</em>
                </span>
              </span>
            </button>
          </div>
        </div>
        <p class="game-hint-line">一次翻两张，相同留下，不同会翻回去</p>
      </template>

      <GameCompletionOverlay v-if="overlay">
        <span class="game-overlay-icon">
          <ControlIconSvg name="trophy" :size="26" />
        </span>
        <h3 class="game-overlay-title">全部配对！</h3>
        <p class="game-overlay-text">{{ difficultyLabel }} · 用了 {{ state.moves }} 步，成绩已记入游戏馆。</p>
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
        <p class="game-dock-tip">{{ difficultyLabel }} · 找到全部 {{ shape.pairCount }} 对图案</p>
        <div class="game-dock-actions">
          <button class="btn-soft" @click="askRestart">
            <ControlIconSvg name="refresh" :size="14" />
            重开
          </button>
          <button class="btn-soft" @click="askChangeDifficulty">
            <ControlIconSvg name="refresh" :size="14" />
            难度
          </button>
        </div>
      </div>
    </div>
  </footer>
  <ArcadeConfirmDialog :request="confirm.pending.value" @confirm="confirm.confirm" @cancel="confirm.cancel" />
</template>
