<script setup lang="ts">
import { computed, onBeforeUnmount, provide, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { contentCatalog } from '@/application/contentCatalog';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import type { ArcadeResult } from '@/core/games/arcadeStats';
import { ARCADE_ELAPSED_KEY } from '@/composables/useArcadeProgress';
import { useArcadeStore } from '@/stores/useArcadeStore';
import { useMath24Store } from '@/stores/useMath24Store';
import Game2048Board from './boards/Game2048Board.vue';
import KlotskiBoard from './boards/KlotskiBoard.vue';
import MemoryBoard from './boards/MemoryBoard.vue';
import SlideBoard from './boards/SlideBoard.vue';
import SudokuBoard from './boards/SudokuBoard.vue';
import WaterSortBoard from './boards/WaterSortBoard.vue';

interface BoardStatus {
  score?: number;
  moves?: number;
  playing?: boolean;
  label?: string;
  /** 恢复存档时报回的已用秒数，父级据此续计时。 */
  elapsedSeconds?: number;
  /** 本次进局恢复了上次进度，父级展示轻提示。 */
  restored?: boolean;
}

interface BoardHandle {
  restart: () => void;
}

const route = useRoute();
const router = useRouter();
const arcade = useArcadeStore();
const math24 = useMath24Store();

const gameId = computed(() => String(route.params.gameId));
const game = computed(() => contentCatalog.arcade.games.find((item) => item.id === gameId.value) ?? null);
const board = computed(() => {
  if (gameId.value === '2048') return Game2048Board;
  if (gameId.value === 'sudoku') return SudokuBoard;
  if (gameId.value === 'klotski') return KlotskiBoard;
  if (gameId.value === 'memory') return MemoryBoard;
  if (gameId.value === 'slide') return SlideBoard;
  if (gameId.value === 'watersort') return WaterSortBoard;
  return null;
});

const boardRef = ref<BoardHandle | null>(null);
const score = ref(0);
const moves = ref(0);
const elapsed = ref(0);
const playing = ref(false);
const scoreBumping = ref(false);
const statusLabel = ref('');
const restoredHint = ref(false);
let timer = 0;
let restoredHintTimer = 0;
let resultRecorded = false;

// 棋盘存档时需要当前计时，经 provide 传下去（见 useArcadeProgress）。
provide(ARCADE_ELAPSED_KEY, elapsed);

const best = computed(() => (game.value ? arcade.stats.games[game.value.id] : null));
const timeText = computed(() => formatTime(elapsed.value));
const goalText = computed(() => {
  if (statusLabel.value) return statusLabel.value;
  if (gameId.value === '2048') return '目标 2048';
  if (gameId.value === 'sudoku') return '赛题闯关';
  if (gameId.value === 'klotski') return '曹操抵达出口';
  if (gameId.value === 'memory') return '翻开两张配对';
  if (gameId.value === 'slide') return '按顺序排好数字';
  if (gameId.value === 'watersort') return '把颜色倒整齐';
  return '';
});
const bestText = computed(() => {
  const record = best.value;
  if (!record) return '暂无记录';
  if (gameId.value === '2048') return record.bestScore > 0 ? `最高 ${record.bestScore}` : '暂无记录';
  if (gameId.value === 'sudoku') {
    return record.bestTimeSeconds === null ? '暂无记录' : `最快 ${formatTime(record.bestTimeSeconds)}`;
  }
  return record.bestMoves === null ? '暂无记录' : `最少 ${record.bestMoves} 步`;
});

function formatTime(total: number): string {
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function startTimer(): void {
  if (timer) return;
  timer = window.setInterval(() => {
    elapsed.value += 1;
  }, 1000);
}

function stopTimer(): void {
  if (!timer) return;
  window.clearInterval(timer);
  timer = 0;
}

watch(playing, (value) => {
  if (value) startTimer();
  else stopTimer();
});

watch(score, (value, previous) => {
  if (value <= previous) return;
  scoreBumping.value = false;
  window.requestAnimationFrame(() => {
    scoreBumping.value = true;
  });
});

function resetRound(): void {
  stopTimer();
  elapsed.value = 0;
  score.value = 0;
  moves.value = 0;
  playing.value = false;
  statusLabel.value = '';
  restoredHint.value = false;
  resultRecorded = false;
}

function onStatus(status: BoardStatus): void {
  if (status.score !== undefined) score.value = status.score;
  if (status.moves !== undefined) moves.value = status.moves;
  if (status.playing !== undefined) playing.value = status.playing;
  if (status.label !== undefined) statusLabel.value = status.label;
  if (status.elapsedSeconds !== undefined) elapsed.value = status.elapsedSeconds;
  if (status.restored) {
    restoredHint.value = true;
    if (restoredHintTimer) window.clearTimeout(restoredHintTimer);
    restoredHintTimer = window.setTimeout(() => {
      restoredHint.value = false;
      restoredHintTimer = 0;
    }, 4000);
  }
}

async function onResult(result: ArcadeResult): Promise<void> {
  const current = game.value;
  if (resultRecorded || !current) return;
  resultRecorded = true;
  if (result.won) soundEngine.playSolved();
  await arcade.recordResult(current.id, { ...result, timeSeconds: elapsed.value });
}

function onNewGame(): void {
  resetRound();
}

function restartGame(): void {
  resetRound();
  boardRef.value?.restart();
}

function backToLobby(): void {
  soundEngine.playUndo();
  void router.push({ name: 'games' });
}

function goHome(): void {
  void router.push({ name: 'home' });
}

function toggleSound(): void {
  void math24.updateSettings({ soundEnabled: !math24.settings.soundEnabled });
}

onBeforeUnmount(() => {
  stopTimer();
  if (restoredHintTimer) window.clearTimeout(restoredHintTimer);
});
</script>

<template>
  <div class="focus-arena-shell game-play-shell">
    <header class="focus-topbar game-play-topbar">
      <div class="focus-topbar-left">
        <button
          class="focus-topbar-btn focus-exit-btn"
          title="返回益智游戏馆"
          aria-label="返回益智游戏馆"
          @click="backToLobby"
        >
          <ControlIconSvg name="arrow-left" :size="16" />
          <span class="focus-label-full">游戏馆</span>
        </button>
      </div>

      <div class="focus-topbar-center">
        <div class="focus-progress-meta">
          <span class="focus-progress-title">
            {{ game?.name }}
            <em class="game-best-badge">{{ bestText }}</em>
          </span>
          <span class="focus-score-text">{{ goalText }}</span>
        </div>
        <div class="game-stat-row">
          <span class="game-hud-chip" :class="{ 'is-bumping': scoreBumping }" @animationend="scoreBumping = false">
            <ControlIconSvg name="star" :size="12" />
            {{ score }}
          </span>
          <span class="game-hud-chip">
            <ControlIconSvg name="footprints" :size="12" />
            {{ moves }} 步
          </span>
          <span class="game-hud-chip">
            <ControlIconSvg name="timer" :size="12" />
            {{ timeText }}
          </span>
        </div>
      </div>

      <div class="focus-topbar-right">
        <button class="focus-topbar-btn focus-util-btn" title="重新开始" aria-label="重新开始" @click="restartGame">
          <ControlIconSvg name="refresh" :size="16" />
        </button>
        <button class="focus-topbar-btn focus-util-btn" title="返回首页" aria-label="返回首页" @click="goHome">
          <ControlIconSvg name="home" :size="16" />
        </button>
        <button class="focus-topbar-btn focus-util-btn" title="切换音效" aria-label="切换音效" @click="toggleSound">
          <ControlIconSvg :name="math24.settings.soundEnabled ? 'volume-on' : 'volume-off'" :size="16" />
        </button>
      </div>
    </header>

    <p v-if="restoredHint" class="game-restored-hint" role="status">
      <ControlIconSvg name="refresh" :size="12" />
      已恢复上次进度，不想继续可点右上角重开
    </p>

    <component
      :is="board"
      v-if="board"
      :key="gameId"
      ref="boardRef"
      @status="onStatus"
      @result="onResult"
      @new-game="onNewGame"
      @leave="backToLobby"
    />
  </div>
</template>
