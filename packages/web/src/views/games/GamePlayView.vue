<script setup lang="ts">
import '@/styles/games.css';
import { computed, onBeforeUnmount, provide, ref, watch, defineAsyncComponent } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { contentCatalog } from '@/application/contentCatalog';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import SceneStage from '@/components/scene/SceneStage.vue';
import { gameSceneOf } from '@/core/scene/gameScenes';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { bestStatsForDifficulty, type ArcadeResult } from '@/core/games/arcadeStats';
import { ARCADE_DIFFICULTY_LABELS, type ArcadeDifficulty } from '@/core/games/types';
import { useArcadeConfirm } from '@/composables/useArcadeConfirm';
import { usePopoverDismiss } from '@/composables/usePopoverDismiss';
import ArcadeConfirmDialog from './ArcadeConfirmDialog.vue';
import ArcadeGuideOverlay from './ArcadeGuideOverlay.vue';
import { ARCADE_ELAPSED_KEY } from '@/composables/useArcadeProgress';
import { useArcadeStore } from '@/stores/useArcadeStore';
import { useMath24Store } from '@/stores/useMath24Store';
const Game2048Board = defineAsyncComponent(() => import('./boards/Game2048Board.vue'));
const KlotskiBoard = defineAsyncComponent(() => import('./boards/KlotskiBoard.vue'));
const MemoryBoard = defineAsyncComponent(() => import('./boards/MemoryBoard.vue'));
const SlideBoard = defineAsyncComponent(() => import('./boards/SlideBoard.vue'));
const SudokuBoard = defineAsyncComponent(() => import('./boards/SudokuBoard.vue'));
const WaterSortBoard = defineAsyncComponent(() => import('./boards/WaterSortBoard.vue'));
const BlockBoard = defineAsyncComponent(() => import('./boards/BlockBoard.vue'));
const RainbowBoard = defineAsyncComponent(() => import('./boards/RainbowBoard.vue'));
const TripleBoard = defineAsyncComponent(() => import('./boards/TripleBoard.vue'));
const NonogramBoard = defineAsyncComponent(() => import('./boards/NonogramBoard.vue'));
const FallingBoard = defineAsyncComponent(() => import('./boards/FallingBoard.vue'));
const Match3Board = defineAsyncComponent(() => import('./boards/Match3Board.vue'));

interface BoardStatus {
  score?: number;
  moves?: number;
  playing?: boolean;
  label?: string;
  /** 恢复存档时报回的已用秒数，父级据此续计时。 */
  elapsedSeconds?: number;
  /** 本次进局恢复了上次进度，父级展示轻提示。 */
  restored?: boolean;
  /** 当前难度，父级据此展示该难度的最佳成绩并记录成绩。 */
  difficulty?: ArcadeDifficulty;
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
  if (gameId.value === 'block') return BlockBoard;
  if (gameId.value === 'rainbow') return RainbowBoard;
  if (gameId.value === 'triple') return TripleBoard;
  if (gameId.value === 'nonogram') return NonogramBoard;
  if (gameId.value === 'falling') return FallingBoard;
  if (gameId.value === 'match3') return Match3Board;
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
const confirm = useArcadeConfirm();
const currentDifficulty = ref<ArcadeDifficulty | undefined>(undefined);

// 首次进入玩法引导：看过即记 localStorage，之后不再弹。
const GUIDE_SEEN_KEY = 'starsprout.arcade.guideSeen.v1';
function readGuideSeen(): string[] {
  try {
    const raw = window.localStorage.getItem(GUIDE_SEEN_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}
const guideOpen = ref(false);
const moreOpen = ref(false);
const moreWrapRef = ref<HTMLElement | null>(null);
const moreBtnRef = ref<HTMLButtonElement | null>(null);
watch(gameId, () => {
  moreOpen.value = false;
});
usePopoverDismiss(
  moreOpen,
  () => {
    moreOpen.value = false;
  },
  {
    inside: moreWrapRef,
    returnFocusTo: moreBtnRef,
  },
);
watch(
  game,
  (value) => {
    guideOpen.value = !!value && !readGuideSeen().includes(value.id);
  },
  { immediate: true },
);
function closeGuide(): void {
  guideOpen.value = false;
  const current = game.value;
  if (!current) return;
  try {
    const seen = readGuideSeen();
    if (!seen.includes(current.id)) {
      window.localStorage.setItem(GUIDE_SEEN_KEY, JSON.stringify([...seen, current.id]));
    }
  } catch {
    // 存不下就下次再弹，不阻断游玩。
  }
}

// 棋盘存档时需要当前计时，经 provide 传下去（见 useArcadeProgress）。
provide(ARCADE_ELAPSED_KEY, elapsed);

const best = computed(() => (game.value ? arcade.stats.games[game.value.id] : null));
const timeText = computed(() => formatTime(elapsed.value));
// 星块下落移动端顶栏压成一行、最佳徽标隐藏，把最高分并入得分 chip 副字恢复显示。
const fallingBestText = computed(() => {
  if (gameId.value !== 'falling' || !best.value || !game.value) return '';
  const scoped = bestStatsForDifficulty(best.value, currentDifficulty.value);
  return scoped.bestScore > 0 ? `最高 ${scoped.bestScore}` : '';
});
const goalText = computed(() => statusLabel.value || game.value?.goalText || '');
const bestText = computed(() => {
  const record = best.value;
  const def = game.value;
  if (!record || !def) return '暂无记录';
  const scoped = bestStatsForDifficulty(record, def.hasDifficulty ? currentDifficulty.value : undefined);
  const prefix =
    def.hasDifficulty && currentDifficulty.value ? `${ARCADE_DIFFICULTY_LABELS[currentDifficulty.value]} · ` : '';
  if (def.bestMetric === 'score') return scoped.bestScore > 0 ? `${prefix}最高 ${scoped.bestScore}` : '暂无记录';
  if (def.bestMetric === 'time') {
    return scoped.bestTimeSeconds === null ? '暂无记录' : `${prefix}最快 ${formatTime(scoped.bestTimeSeconds)}`;
  }
  return scoped.bestMoves === null ? '暂无记录' : `${prefix}最少 ${scoped.bestMoves} 步`;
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

// 打开系统设置时暂停计时，关闭后恢复（音量钮已换设置钮）。
watch([playing, guideOpen, () => math24.modal], ([isPlaying, isGuideOpen, modal]) => {
  if (isPlaying && !isGuideOpen && modal === 'none') startTimer();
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
  if (status.difficulty !== undefined) currentDifficulty.value = status.difficulty;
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
  await arcade.recordResult(current.id, {
    ...result,
    difficulty: result.difficulty ?? currentDifficulty.value,
    timeSeconds: elapsed.value,
  });
}

function onNewGame(): void {
  resetRound();
}

function restartGame(): void {
  moreOpen.value = false;
  // 有进度时先确认，防误触丢局；顶栏与棋盘 dock 重开语义一致（都是重开本局）。
  confirm.ask(
    { title: '重新开始这一局？', text: '现在的进度会清掉，从头开始这一局。', confirmLabel: '重新开始' },
    moves.value > 0,
    () => {
      resetRound();
      boardRef.value?.restart();
    },
  );
}

function backToLobby(): void {
  soundEngine.playUndo();
  void router.push({ name: 'games' });
}

function goHome(): void {
  moreOpen.value = false;
  void router.push({ name: 'home' });
}

function openSettings(): void {
  moreOpen.value = false;
  math24.openModal('settings');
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
          <span class="focus-goal-text">{{ goalText }}</span>
        </div>
      </div>
      <div class="game-stat-row">
        <span
          class="game-hud-chip is-score"
          :class="{ 'is-bumping': scoreBumping }"
          @animationend="scoreBumping = false"
        >
          <ControlIconSvg name="star" :size="14" />
          <span class="game-hud-score-label">得分</span>
          <span class="game-hud-score-num">{{ score }}</span>
          <span v-if="fallingBestText" class="game-hud-best">{{ fallingBestText }}</span>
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

      <div ref="moreWrapRef" class="focus-topbar-right game-more-wrap">
        <button
          ref="moreBtnRef"
          class="focus-topbar-btn focus-util-btn"
          title="更多操作"
          aria-label="更多操作"
          aria-haspopup="menu"
          :aria-expanded="moreOpen"
          @click="moreOpen = !moreOpen"
        >
          <ControlIconSvg name="more" :size="20" />
        </button>
        <div v-if="moreOpen" class="game-more-menu" role="menu">
          <button role="menuitem" @click="restartGame"><ControlIconSvg name="refresh" :size="16" />重新开始</button>
          <button role="menuitem" @click="goHome"><ControlIconSvg name="home" :size="16" />返回首页</button>
          <button role="menuitem" @click="openSettings"><ControlIconSvg name="settings" :size="16" />系统设置</button>
        </div>
      </div>
    </header>

    <SceneStage
      v-if="game && game.id !== 'falling'"
      class="game-scene-strip"
      :scene-id="gameSceneOf(game.id).sceneId"
      :task="gameSceneOf(game.id).mission"
      slim
      :interactive="false"
    />

    <p v-if="restoredHint" class="game-restored-hint" role="status">
      <ControlIconSvg name="refresh" :size="12" />
      已恢复上次进度，不想继续可点右上角「···」重开
    </p>

    <ArcadeGuideOverlay v-if="guideOpen && game" :game="game" @close="closeGuide" />
    <ArcadeConfirmDialog :request="confirm.pending.value" @confirm="confirm.confirm" @cancel="confirm.cancel" />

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
