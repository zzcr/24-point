<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';
import ControlIconSvg, { type ControlIconId } from '@/components/common/ControlIconSvg.vue';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import {
  createMemoryGame,
  flipMemoryCard,
  getMemoryShape,
  isMemoryCardFaceUp,
  resolveMemoryMismatch,
  type MemoryDifficulty,
  type MemoryState,
} from '@/core/games/memory';

const MISMATCH_MS = 700;

const emit = defineEmits<{
  status: [payload: { score?: number; moves?: number; playing?: boolean; label?: string }];
  result: [result: { won: boolean; moves?: number }];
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

const started = ref(false);
const difficulty = ref<MemoryDifficulty>('easy');
const state = ref<MemoryState>(createMemoryGame(Date.now(), 'easy'));
const overlay = ref(false);
const resultEmitted = ref(false);
let mismatchTimer = 0;

const difficultyLabel = computed(
  () => DIFFICULTY_OPTIONS.find((option) => option.id === difficulty.value)?.label ?? '简单',
);
const shape = computed(() => getMemoryShape(state.value.difficulty));
const boardStyle = computed(() => ({
  '--memory-cols': String(state.value.cols),
  '--memory-rows': String(state.value.rows),
}));

function emitStatus(playing: boolean): void {
  emit('status', {
    moves: state.value.moves,
    playing,
    label: started.value ? `${difficultyLabel.value} · ${shape.value.pairCount} 对` : '翻开两张配对',
  });
}

function clearMismatchTimer(): void {
  if (!mismatchTimer) return;
  window.clearTimeout(mismatchTimer);
  mismatchTimer = 0;
}

function startGame(nextDifficulty: MemoryDifficulty, notify: boolean): void {
  clearMismatchTimer();
  difficulty.value = nextDifficulty;
  state.value = createMemoryGame(Date.now() ^ (Math.random() * 0x100000000), nextDifficulty);
  overlay.value = false;
  resultEmitted.value = false;
  started.value = true;
  if (notify) emit('new-game');
  emitStatus(true);
}

function changeDifficulty(): void {
  clearMismatchTimer();
  started.value = false;
  overlay.value = false;
  resultEmitted.value = false;
  emitStatus(false);
}

function restart(): void {
  if (!started.value) return;
  startGame(difficulty.value, true);
}

function onCardClick(index: number): void {
  if (!started.value || overlay.value) return;
  const result = flipMemoryCard(state.value, index);
  if (result.kind === 'ignored') return;

  if (result.kind === 'flip') {
    state.value = result.state;
    soundEngine.playSelect();
    emitStatus(true);
    return;
  }

  state.value = result.state;
  emitStatus(true);

  if (result.kind === 'match' || result.kind === 'won') {
    soundEngine.playMerge('+');
    if (result.kind === 'won' && !resultEmitted.value) {
      resultEmitted.value = true;
      overlay.value = true;
      emitStatus(false);
      emit('result', { won: true, moves: state.value.moves });
    }
    return;
  }

  soundEngine.playWrong();
  clearMismatchTimer();
  mismatchTimer = window.setTimeout(() => {
    state.value = resolveMemoryMismatch(state.value);
    mismatchTimer = 0;
    emitStatus(true);
  }, MISMATCH_MS);
}

function cardClass(index: number): Record<string, boolean> {
  const card = state.value.cards[index];
  return {
    'is-face-up': isMemoryCardFaceUp(state.value, index),
    'is-matched': Boolean(card?.matched),
  };
}

defineExpose({ restart });

onBeforeUnmount(clearMismatchTimer);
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
            <p>
              {{ difficultyLabel }} · {{ state.cols }}×{{ state.rows }} · {{ state.matchedPairs }}/{{
                shape.pairCount
              }}
              对
            </p>
          </div>
          <div class="sudoku-head-chips">
            <span class="game-best-chip">
              <ControlIconSvg name="footprints" :size="12" />
              {{ state.moves }} 步
            </span>
          </div>
        </div>

        <div class="game-board-stage">
          <div class="memory-board" role="grid" aria-label="记忆翻牌棋盘" :style="boardStyle">
            <button
              v-for="card in state.cards"
              :key="card.id"
              class="memory-card"
              :class="cardClass(card.id)"
              role="gridcell"
              :aria-label="isMemoryCardFaceUp(state, card.id) ? `图案 ${card.symbol}` : '未翻开的牌'"
              :disabled="card.matched || state.locked"
              @click="onCardClick(card.id)"
            >
              <span class="memory-card-face memory-card-back" aria-hidden="true">?</span>
              <span class="memory-card-face memory-card-front" aria-hidden="true">{{ card.symbol }}</span>
            </button>
          </div>
        </div>
        <p class="game-hint-line">一次翻两张，相同留下，不同会翻回去</p>
      </template>

      <div v-if="overlay" class="game-overlay">
        <div class="game-overlay-card">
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
        </div>
      </div>
    </div>
  </div>

  <footer v-if="started && !overlay" class="focus-bottom-dock game-dock">
    <div class="game-dock-inner">
      <div class="game-dock-side">
        <p class="game-dock-tip">{{ difficultyLabel }} · 找到全部 {{ shape.pairCount }} 对图案</p>
        <div class="game-dock-actions">
          <button class="btn-soft" @click="restart">
            <ControlIconSvg name="refresh" :size="14" />
            重开
          </button>
          <button class="btn-soft" @click="changeDifficulty">
            <ControlIconSvg name="refresh" :size="14" />
            难度
          </button>
        </div>
      </div>
    </div>
  </footer>
</template>
