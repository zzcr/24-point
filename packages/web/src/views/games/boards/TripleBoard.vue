<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import ControlIconSvg, { type ControlIconId } from '@/components/common/ControlIconSvg.vue';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { useArcadeProgress } from '@/composables/useArcadeProgress';
import { useArcadeConfirm } from '@/composables/useArcadeConfirm';
import type { ArcadeDifficulty } from '@/core/games/types';
import ArcadeConfirmDialog from '../ArcadeConfirmDialog.vue';
import GameCompletionOverlay from '../GameCompletionOverlay.vue';
import {
  ARCADE_PROGRESS_MAX_HISTORY,
  validateTripleProgress,
  type TripleProgress,
} from '@/core/games/arcadeProgress';
import {
  createTripleGame,
  isTripleStuck,
  isTripleTilePickable,
  moveOutTripleSlot,
  pickTripleTile,
  returnTripleHolding,
  shuffleTripleBoard,
  tripleClearedCount,
  TRIPLE_ICONS,
  type TripleDifficulty,
  type TripleState,
  type TripleTile,
} from '@/core/games/triple';

const WIN_OVERLAY_MS = 520;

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
  id: TripleDifficulty;
  label: string;
  sizeLabel: string;
  hint: string;
  icon: ControlIconId;
}[] = [
  { id: 'easy', label: '简单', sizeLabel: '9 格槽', hint: '6 种图案 · 18 张', icon: 'sparkle' },
  { id: 'medium', label: '中等', sizeLabel: '8 格槽', hint: '10 种图案 · 30 张', icon: 'target' },
  { id: 'hard', label: '困难', sizeLabel: '7 格槽', hint: '14 种图案 · 42 张', icon: 'flame' },
];

// 单局进度持久化：进局先读档，恢复牌堆/槽位/移出区/步数/撤销栈/计时。
const confirm = useArcadeConfirm();
const progress = useArcadeProgress<TripleProgress>('triple', validateTripleProgress);
const restoredProgress = progress.restored;
const restoredData = restoredProgress?.data;

const started = ref(restoredData !== undefined);
const difficulty = ref<TripleDifficulty>(restoredData?.state.difficulty ?? 'easy');
const state = ref<TripleState>(restoredData?.state ?? createTripleGame(Date.now(), 'easy'));
const history = ref<TripleState[]>(restoredData?.history ?? []);
const overlay = ref(false);
const resultEmitted = ref(restoredData?.resultEmitted ?? false);
const justCleared = ref(false);

let winTimer = 0;
let clearTimer = 0;

const difficultyLabel = computed(
  () => DIFFICULTY_OPTIONS.find((option) => option.id === difficulty.value)?.label ?? '简单',
);
const boardTiles = computed(() => state.value.tiles.filter((tile) => tile.status === 'board'));
const slotTiles = computed(() => state.value.slot.map((id) => state.value.tiles[id]!));
const holdingTiles = computed(() => state.value.holding.map((id) => state.value.tiles[id]!));
const cleared = computed(() => tripleClearedCount(state.value));
const stuck = computed(() => started.value && isTripleStuck(state.value));
const boardStyle = computed(() => ({
  '--triple-cols': String(state.value.cols),
  '--triple-rows': String(state.value.rows),
}));

function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(pattern);
  }
}

function emitStatus(playing: boolean): void {
  emit('status', {
    score: cleared.value,
    moves: state.value.moves,
    playing,
    difficulty: difficulty.value,
    label: started.value
      ? `${difficultyLabel.value} · 已消 ${cleared.value}/${state.value.tiles.length} 张`
      : '三个相同消除',
  });
}

function progressSnapshot(): { data: TripleProgress; moves: number } | null {
  if (!started.value || state.value.won) return null;
  return {
    data: {
      state: state.value,
      history: history.value.slice(-ARCADE_PROGRESS_MAX_HISTORY),
      resultEmitted: resultEmitted.value,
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

function pushHistory(): void {
  history.value = [...history.value, state.value].slice(-ARCADE_PROGRESS_MAX_HISTORY);
}

function startGame(nextDifficulty: TripleDifficulty, notify: boolean): void {
  if (winTimer) window.clearTimeout(winTimer);
  difficulty.value = nextDifficulty;
  state.value = createTripleGame(Date.now() ^ (Math.random() * 0x100000000), nextDifficulty);
  history.value = [];
  overlay.value = false;
  resultEmitted.value = false;
  started.value = true;
  if (notify) emit('new-game');
  emitStatus(true);
  persistProgress();
}

function changeDifficulty(): void {
  progress.clear();
  if (winTimer) window.clearTimeout(winTimer);
  started.value = false;
  overlay.value = false;
  resultEmitted.value = false;
  history.value = [];
  emitStatus(false);
}

function restart(): void {
  if (!started.value) return;
  startGame(difficulty.value, true);
}

function onWon(): void {
  emitStatus(false);
  persistProgress();
  if (!resultEmitted.value) {
    resultEmitted.value = true;
    emit('result', { won: true, moves: state.value.moves, difficulty: difficulty.value });
  }
  winTimer = window.setTimeout(() => {
    overlay.value = true;
    winTimer = 0;
  }, WIN_OVERLAY_MS);
}

function applyResult(next: TripleState, clearedGroup: boolean): void {
  state.value = next;
  if (clearedGroup) {
    soundEngine.playMerge('+');
    vibrate(12);
    justCleared.value = true;
    if (clearTimer) window.clearTimeout(clearTimer);
    clearTimer = window.setTimeout(() => {
      justCleared.value = false;
      clearTimer = 0;
    }, 600);
  } else {
    soundEngine.playSelect();
    vibrate(6);
  }
  emitStatus(!state.value.won);
  persistProgress();
  if (state.value.won) onWon();
}

function pick(tile: TripleTile): void {
  if (!started.value || overlay.value) return;
  const result = pickTripleTile(state.value, tile.id);
  if (!result) {
    vibrate(4);
    return;
  }
  pushHistory();
  applyResult(result.state, result.cleared);
}

function returnHolding(tile: TripleTile): void {
  if (!started.value || overlay.value) return;
  const result = returnTripleHolding(state.value, tile.id);
  if (!result) return;
  pushHistory();
  applyResult(result.state, result.cleared);
}

function undo(): void {
  const previous = history.value[history.value.length - 1];
  if (!previous) return;
  if (winTimer) window.clearTimeout(winTimer);
  history.value = history.value.slice(0, -1);
  state.value = previous;
  overlay.value = false;
  soundEngine.playUndo();
  vibrate(6);
  emitStatus(true);
  persistProgress();
}

function shuffle(): void {
  const next = shuffleTripleBoard(state.value, Date.now() ^ (Math.random() * 0x100000000));
  if (!next) return;
  pushHistory();
  state.value = next;
  soundEngine.playSelect();
  vibrate(8);
  emitStatus(true);
  persistProgress();
}

function moveOut(): void {
  const next = moveOutTripleSlot(state.value);
  if (!next) return;
  pushHistory();
  state.value = next;
  soundEngine.playUndo();
  vibrate(8);
  emitStatus(true);
  persistProgress();
}

function tileStyle(tile: TripleTile): Record<string, string> {
  return {
    left: `calc(${(tile.col / state.value.cols) * 100}% + ${tile.layer * 3}px)`,
    top: `calc(${(tile.row / state.value.rows) * 100}% - ${tile.layer * 3}px)`,
    width: `calc(${100 / state.value.cols}% - 4px)`,
    height: `calc(${100 / state.value.rows}% - 4px)`,
    zIndex: String(tile.layer + 1),
  };
}

function tileClass(tile: TripleTile): Record<string, boolean> {
  return {
    'is-covered': !isTripleTilePickable(state.value, tile),
    'is-pickable': isTripleTilePickable(state.value, tile),
  };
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

onMounted(() => {
  if (restoredProgress) {
    emit('status', {
      score: cleared.value,
      moves: state.value.moves,
      playing: true,
      label: `${difficultyLabel.value} · 已消 ${cleared.value}/${state.value.tiles.length} 张`,
      elapsedSeconds: restoredProgress.elapsedSeconds,
      restored: true,
      difficulty: difficulty.value,
    });
  }
});

onBeforeUnmount(() => {
  if (winTimer) window.clearTimeout(winTimer);
  if (clearTimer) window.clearTimeout(clearTimer);
});
</script>

<template>
  <div class="focus-arena-main game-arena">
    <div class="game-board-card" :class="{ 'is-setup': !started }">
      <div v-if="!started" class="sudoku-start">
        <div class="sudoku-start-brand">
          <div class="sudoku-start-copy">
            <p class="sudoku-start-kicker">益智游戏馆</p>
            <h2>星芽三图消</h2>
            <p>点选图案放进槽里，三个相同就消除。</p>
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
              <i>槽位</i>
            </span>
            <ControlIconSvg class="sudoku-difficulty-arrow" name="chevron-right" :size="16" />
          </button>
        </div>
      </div>

      <template v-else>
        <div class="game-board-head">
          <div>
            <h2>星芽三图消</h2>
            <p>{{ difficultyLabel }} · {{ state.typeCount }} 种图案</p>
          </div>
          <div class="sudoku-head-chips">
            <span class="game-best-chip">
              <ControlIconSvg name="target" :size="12" />
              已消 {{ cleared }}/{{ state.tiles.length }} 张
            </span>
            <span class="game-best-chip">
              <ControlIconSvg name="sparkle" :size="12" />
              槽 {{ state.slot.length }}/{{ state.slotCapacity }}
            </span>
          </div>
        </div>

        <div class="game-board-stage">
          <div class="triple-board" role="group" aria-label="星芽三图消牌堆" :style="boardStyle">
            <button
              v-for="tile in boardTiles"
              :key="tile.id"
              class="triple-tile"
              :class="tileClass(tile)"
              :style="tileStyle(tile)"
              :data-tile="tile.id"
              :data-type="tile.type"
              :aria-label="`图案 ${TRIPLE_ICONS[tile.type]}${isTripleTilePickable(state, tile) ? '' : '，被盖住'}`"
              @click="pick(tile)"
            >
              {{ TRIPLE_ICONS[tile.type] }}
            </button>
          </div>
        </div>

        <div v-if="holdingTiles.length > 0" class="triple-holding" aria-label="移出区，点选放回槽里">
          <span class="triple-holding-label">移出区</span>
          <button
            v-for="tile in holdingTiles"
            :key="tile.id"
            class="triple-tray-tile is-holding"
            :data-holding="tile.id"
            :aria-label="`把图案 ${TRIPLE_ICONS[tile.type]} 放回槽里`"
            @click="returnHolding(tile)"
          >
            {{ TRIPLE_ICONS[tile.type] }}
          </button>
        </div>

        <div class="triple-slot" :class="{ 'is-full': stuck, 'is-cleared-flash': justCleared }" aria-label="图案槽">
          <span
            v-for="index in state.slotCapacity"
            :key="index"
            class="triple-slot-cell"
            :class="{ 'is-filled': slotTiles[index - 1] }"
          >
            <template v-if="slotTiles[index - 1]">{{ TRIPLE_ICONS[slotTiles[index - 1]!.type] }}</template>
          </span>
        </div>

        <p v-if="stuck" class="game-hint-line triple-stuck-hint" role="status">
          槽满啦，别急——用下面的撤销、洗牌或移出腾个位置
        </p>
        <p v-else class="game-hint-line">点选没被盖住的图案，三个相同自动消除</p>
      </template>

      <GameCompletionOverlay v-if="overlay">
        <span class="game-overlay-icon">
          <ControlIconSvg name="trophy" :size="26" />
        </span>
        <h3 class="game-overlay-title">全部消完啦！</h3>
        <p class="game-overlay-text">
          {{ difficultyLabel }} · {{ state.tiles.length }} 张图案全部消除，用了 {{ state.moves }} 步，成绩已记入游戏馆。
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
        <p class="game-dock-tip">{{ difficultyLabel }} · 工具免费不限次，槽满了就用工具帮忙</p>
        <div class="game-dock-actions">
          <button class="btn-soft" :disabled="history.length === 0" @click="undo">
            <ControlIconSvg name="arrow-left" :size="14" />
            撤销
          </button>
          <button class="btn-soft" @click="shuffle">
            <ControlIconSvg name="refresh" :size="14" />
            洗牌
          </button>
          <button class="btn-soft" :disabled="state.slot.length === 0" @click="moveOut">
            <ControlIconSvg name="arrow-right" :size="14" />
            移出
          </button>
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
