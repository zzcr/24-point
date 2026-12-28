<script setup lang="ts">
import '@/styles/games.css';
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { contentCatalog } from '@/application/contentCatalog';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import SceneStage from '@/components/scene/SceneStage.vue';
import { gameSceneOf } from '@/core/scene/gameScenes';
import { sceneById, type SceneId } from '@/core/scene/sceneCatalog';
import Match3Glyph from './boards/Match3Glyph.vue';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { prefetchRoute, scheduleIdlePrefetchFor } from '@/router/prefetch';
import { listArcadeProgressSlots, type ArcadeProgressSlot } from '@/core/games/arcadeProgress';
import { useArcadeStore } from '@/stores/useArcadeStore';
import {
  ARCADE_DIFFICULTIES,
  ARCADE_DIFFICULTY_LABELS,
  type ArcadeAccent,
  type ArcadeGameDef,
  type ArcadeGameId,
} from '@/core/games/types';

const router = useRouter();
const arcade = useArcadeStore();

const ACCENT_VARS: Record<ArcadeAccent, string> = {
  cyan: 'var(--accent-cyan)',
  emerald: 'var(--accent-emerald)',
  gold: 'var(--accent-gold)',
  purple: 'var(--accent-purple)',
  pink: 'var(--accent-pink)',
  orange: 'var(--accent-orange)',
};

const games = computed(() => contentCatalog.arcade.games);
/** 游戏馆按场景分组：每个场景是一个摊位区，游戏与学科同世界。 */
const sceneGroups = computed(() => {
  const order: SceneId[] = [];
  const byScene = new Map<SceneId, ArcadeGameDef[]>();
  for (const game of games.value) {
    const sceneId = gameSceneOf(game.id).sceneId;
    if (!byScene.has(sceneId)) { byScene.set(sceneId, []); order.push(sceneId); }
    byScene.get(sceneId)!.push(game);
  }
  return order.map((sceneId) => ({ scene: sceneById(sceneId), games: byScene.get(sceneId)! }));
});
const MATCH3_PREVIEW_KINDS = [0, 1, 2, 0, 3, 0, 4, 1, 2, 5, 0, 3, 4, 2, 1, 5] as const;
// 单局进度存档（localStorage 同步读），有存档的游戏卡片显示「继续」徽标。
const progressSlots = ref<Partial<Record<ArcadeGameId, ArcadeProgressSlot>>>(listArcadeProgressSlots());

function continueLabelOf(id: ArcadeGameId): string | null {
  const slot = progressSlots.value[id];
  if (!slot) return null;
  return slot.moves > 0 ? `继续 · 已走 ${slot.moves} 步` : '继续上次进度';
}
const totalPlays = computed(() => Object.values(arcade.stats.games).reduce((total, game) => total + game.plays, 0));
const totalWins = computed(() => Object.values(arcade.stats.games).reduce((total, game) => total + game.wins, 0));

function accentOf(id: ArcadeGameId): string {
  const game = games.value.find((item) => item.id === id);
  return ACCENT_VARS[game?.accent ?? 'cyan'];
}

function statsOf(id: ArcadeGameId) {
  return arcade.stats.games[id];
}

function formatBestTime(best: number): string {
  const minutes = Math.floor(best / 60);
  const seconds = best % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/** 只展示该游戏相关指标的最佳成绩（聚合），不再三项全摆。 */
function bestLabelOf(game: ArcadeGameDef): string {
  const stats = statsOf(game.id);
  if (game.bestMetric === 'score') return stats.bestScore > 0 ? `最高 ${stats.bestScore} 分` : '还没玩过';
  if (game.bestMetric === 'time') {
    return stats.bestTimeSeconds === null ? '暂无通关时间' : `最快 ${formatBestTime(stats.bestTimeSeconds)}`;
  }
  return stats.bestMoves === null ? '暂无通关步数' : `最少 ${stats.bestMoves} 步`;
}

/** 按难度最佳成绩小字（有记录的难度才显示），让困难档也有自己的正反馈。 */
function difficultyBestOf(game: ArcadeGameDef): string | null {
  if (!game.hasDifficulty) return null;
  const stats = statsOf(game.id);
  const parts: string[] = [];
  for (const difficulty of ARCADE_DIFFICULTIES) {
    const scoped = stats.byDifficulty?.[difficulty];
    if (!scoped) continue;
    const label = ARCADE_DIFFICULTY_LABELS[difficulty];
    if (game.bestMetric === 'score' && scoped.bestScore > 0) parts.push(`${label} ${scoped.bestScore} 分`);
    else if (game.bestMetric === 'time' && scoped.bestTimeSeconds !== null) {
      parts.push(`${label} ${formatBestTime(scoped.bestTimeSeconds)}`);
    } else if (game.bestMetric === 'moves' && scoped.bestMoves !== null) {
      parts.push(`${label} ${scoped.bestMoves} 步`);
    }
  }
  return parts.length > 1 ? parts.join(' · ') : null;
}

function recordOf(id: ArcadeGameId): string {
  const stats = statsOf(id);
  if (stats.plays === 0) return '等待第一次挑战';
  return `已玩 ${stats.plays} 局 · 通关 ${stats.wins} 次`;
}

const enteringGameId = ref('');
// pointerdown 只做即时反馈标记；防重复点用独立标志，不能拿反馈标记当守卫，
// 否则 pointerdown 先标记、click 随即被自己的守卫吞掉，继续/开始都进不去。
const isEnteringGame = ref(false);
function startGame(id: ArcadeGameId): void {
  if (isEnteringGame.value) return;
  isEnteringGame.value = true;
  enteringGameId.value = id;
  soundEngine.playSelect();
  void router.push({ name: 'arcade-play', params: { gameId: id } }).catch(() => {
    isEnteringGame.value = false;
    enteringGameId.value = '';
  });
}

onMounted(() => {
  scheduleIdlePrefetchFor(['arcade-play']);
  progressSlots.value = listArcadeProgressSlots();
  if (!arcade.ready) void arcade.loadStats();
});
</script>

<template>
  <section class="game-lobby">
    <header class="game-lobby-intro">
      <div class="game-lobby-copy">
        <h1 class="module-large-title">益智游戏馆</h1>
        <p class="module-subtitle">{{ games.length }} 款短局益智游戏，练数感、逻辑与空间规划。</p>
      </div>
      <div class="game-lobby-progress">
        <b>{{ totalPlays }}</b>
        <span>局已玩 · 通关 {{ totalWins }} 次</span>
      </div>
    </header>

    <SceneStage scene-id="arcade-plaza" compact />

    <section class="glass-panel game-lobby-section">
      <div class="game-lobby-head">
        <div>
          <h2 class="section-title">
            <ControlIconSvg name="trophy" :size="16" />
            选一款游戏，开动脑筋
          </h2>
          <p class="list-meta">每局进度都会自动保存，刷新或下次再来都能接着玩</p>
        </div>
      </div>

      <div v-for="group in sceneGroups" :key="group.scene.id" class="game-scene-group">
        <h3 class="game-scene-head">
          <span class="game-scene-name">{{ group.scene.name }}</span>
          <span class="game-scene-task">{{ group.scene.task }}</span>
        </h3>
      <div class="game-grid">
        <article v-for="game in group.games" :key="game.id" class="game-card" :style="{ '--game-accent': accentOf(game.id) }">
          <div class="game-card-preview" aria-hidden="true">
            <div v-if="game.preview === '2048'" class="mini-board mini-2048">
              <span class="mini-tile tile-4">2</span>
              <span class="mini-tile tile-8">4</span>
              <span class="mini-tile tile-16">8</span>
              <span class="mini-tile tile-32">16</span>
              <span class="mini-tile tile-64">32</span>
              <span class="mini-tile tile-128">64</span>
              <span class="mini-tile tile-256">128</span>
              <span class="mini-tile tile-512">256</span>
            </div>

            <div v-else-if="game.preview === 'sudoku'" class="mini-board mini-sudoku">
              <span>5</span>
              <span>3</span>
              <i></i>
              <span>6</span>
              <i></i>
              <i></i>
              <i></i>
              <span>9</span>
              <span>8</span>
            </div>

            <div v-else-if="game.preview === 'klotski'" class="mini-board mini-klotski">
              <span class="mk-general mk-left"></span>
              <span class="mk-hero"></span>
              <span class="mk-general mk-right"></span>
              <span class="mk-general mk-bottom-left"></span>
              <span class="mk-horizontal"></span>
              <span class="mk-general mk-bottom-right"></span>
              <span class="mk-soldier mk-soldier-1"></span>
              <span class="mk-soldier mk-soldier-2"></span>
              <span class="mk-soldier mk-soldier-3"></span>
              <span class="mk-soldier mk-soldier-4"></span>
            </div>

            <div v-else-if="game.preview === 'memory'" class="mini-board mini-memory">
              <span class="is-up">星</span>
              <span>?</span>
              <span class="is-up">月</span>
              <span>?</span>
              <span>?</span>
              <span class="is-up">星</span>
            </div>

            <div v-else-if="game.preview === 'slide'" class="mini-board mini-slide">
              <span>1</span>
              <span>2</span>
              <span>3</span>
              <span>4</span>
              <span>5</span>
              <span>6</span>
              <span>7</span>
              <span>8</span>
              <i></i>
            </div>

            <div v-else-if="game.preview === 'watersort'" class="mini-board mini-watersort">
              <span class="mw-tube">
                <i class="water-color-1"></i>
                <i class="water-color-2"></i>
                <i class="water-color-3"></i>
                <i class="water-color-1"></i>
              </span>
              <span class="mw-tube">
                <i class="water-color-2"></i>
                <i class="water-color-3"></i>
                <i class="water-color-2"></i>
                <i class="water-color-1"></i>
              </span>
              <span class="mw-tube is-empty"></span>
              <span class="mw-tube">
                <i class="water-color-3"></i>
                <i class="water-color-1"></i>
                <i class="water-color-2"></i>
                <i class="water-color-3"></i>
              </span>
            </div>

            <div v-else-if="game.preview === 'block'" class="mini-board mini-block">
              <span class="is-filled block-color-1"></span>
              <span class="is-filled block-color-1"></span>
              <span></span>
              <span class="is-filled block-color-3"></span>
              <span class="is-filled block-color-2"></span>
              <span></span>
              <span class="is-filled block-color-2"></span>
              <span class="is-filled block-color-2"></span>
              <span class="is-filled block-color-4"></span>
              <span></span>
              <span class="is-filled block-color-5"></span>
              <span class="is-filled block-color-5"></span>
              <span class="is-filled block-color-6"></span>
              <span></span>
              <span></span>
              <span class="is-filled block-color-3"></span>
            </div>

            <div v-else-if="game.preview === 'rainbow'" class="mini-board mini-rainbow">
              <span class="is-endpoint rainbow-color-1"><i></i></span>
              <span class="is-path rainbow-color-1"><i></i></span>
              <span class="is-path rainbow-color-1"><i></i></span>
              <span class="is-endpoint rainbow-color-2"><i></i></span>
              <span class="is-endpoint rainbow-color-3"><i></i></span>
              <span></span>
              <span></span>
              <span class="is-path rainbow-color-2"><i></i></span>
              <span class="is-path rainbow-color-3"><i></i></span>
              <span class="is-path rainbow-color-3"><i></i></span>
              <span class="is-endpoint rainbow-color-1"><i></i></span>
              <span class="is-endpoint rainbow-color-2"><i></i></span>
              <span></span>
              <span class="is-endpoint rainbow-color-3"><i></i></span>
              <span></span>
              <span></span>
            </div>

            <div v-else-if="game.preview === 'triple'" class="mini-board mini-triple">
              <span>⭐</span>
              <span>🌙</span>
              <span>🚀</span>
              <span>⭐</span>
              <span>🍎</span>
              <span>🌙</span>
              <span>⭐</span>
              <span>🚀</span>
              <span>🍎</span>
            </div>

            <div v-else-if="game.preview === 'nonogram'" class="mini-board mini-nonogram">
              <span></span><span class="is-on"></span><span class="is-on"></span><span></span
              ><span class="is-on"></span> <span class="is-on"></span><span class="is-on"></span
              ><span class="is-on"></span><span class="is-on"></span><span class="is-on"></span>
              <span class="is-on"></span><span class="is-on"></span><span class="is-on"></span
              ><span class="is-on"></span><span class="is-on"></span> <span></span><span class="is-on"></span
              ><span class="is-on"></span><span class="is-on"></span><span></span> <span></span><span></span
              ><span class="is-on"></span><span></span><span></span>
            </div>

            <div v-else-if="game.preview === 'falling'" class="mini-board mini-falling">
              <span></span><span class="is-on falling-color-3"></span><span></span><span></span><span></span>
              <span class="is-on falling-color-3"></span><span class="is-on falling-color-3"></span
              ><span class="is-on falling-color-3"></span><span></span><span></span>
              <span class="is-on falling-color-1"></span><span class="is-on falling-color-1"></span><span></span
              ><span class="is-on falling-color-2"></span><span class="is-on falling-color-2"></span>
              <span class="is-on falling-color-4"></span><span></span><span class="is-on falling-color-5"></span
              ><span class="is-on falling-color-5"></span><span></span> <span class="is-on falling-color-6"></span
              ><span class="is-on falling-color-6"></span><span class="is-on falling-color-7"></span
              ><span class="is-on falling-color-7"></span><span class="is-on falling-color-1"></span>
            </div>

            <div v-else-if="game.preview === 'match3'" class="mini-board mini-match3">
              <Match3Glyph v-for="(kind, index) in MATCH3_PREVIEW_KINDS" :key="index" :kind="kind" />
            </div>

            <div v-else class="mini-board mini-generic">
              <span>{{ game.name.slice(0, 1) }}</span>
            </div>
          </div>

          <div class="game-card-body">
            <div class="game-card-title-row">
              <h3>{{ game.name }}</h3>
              <span class="game-card-tagline">{{ game.tagline }}</span>
            </div>
            <p class="game-card-desc">{{ game.description }}</p>

            <div class="game-card-stats">
              <span v-if="continueLabelOf(game.id)" class="game-stat-chip is-continue">
                <ControlIconSvg name="refresh" :size="11" />
                {{ continueLabelOf(game.id) }}
              </span>
              <span class="game-stat-chip is-best">
                <ControlIconSvg name="star" :size="11" />
                {{ bestLabelOf(game) }}
              </span>
              <span v-if="difficultyBestOf(game)" class="game-stat-chip">
                {{ difficultyBestOf(game) }}
              </span>
            </div>

            <details class="game-rules">
              <summary>玩法说明</summary>
              <ul>
                <li v-for="rule in game.rules" :key="rule">{{ rule }}</li>
              </ul>
            </details>

            <div class="game-card-foot">
              <span class="game-record">{{ recordOf(game.id) }}</span>
              <button class="btn-cosmic btn-gold game-start-btn" :class="{ 'is-entering': enteringGameId === game.id }" :aria-busy="enteringGameId === game.id" @pointerdown="enteringGameId = game.id; prefetchRoute('arcade-play')" @click="startGame(game.id)">
                {{ continueLabelOf(game.id) ? '继续游戏' : '开始游戏' }}
                <ControlIconSvg name="arrow-right" :size="14" />
              </button>
            </div>
          </div>
        </article>
      </div>
      </div>
    </section>
  </section>
</template>
