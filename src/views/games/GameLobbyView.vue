<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { contentCatalog } from '@/application/contentCatalog';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { listArcadeProgressSlots, type ArcadeProgressSlot } from '@/core/games/arcadeProgress';
import { useArcadeStore } from '@/stores/useArcadeStore';
import type { ArcadeAccent, ArcadeGameId } from '@/core/games/types';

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

function bestScoreOf(id: ArcadeGameId): string {
  const best = statsOf(id).bestScore;
  return best > 0 ? `最高 ${best} 分` : '还没玩过';
}

function bestTimeOf(id: ArcadeGameId): string {
  const best = statsOf(id).bestTimeSeconds;
  if (best === null) return '暂无通关时间';
  const minutes = Math.floor(best / 60);
  const seconds = best % 60;
  return `最快 ${minutes}:${String(seconds).padStart(2, '0')}`;
}

function bestMovesOf(id: ArcadeGameId): string {
  const best = statsOf(id).bestMoves;
  return best === null ? '暂无通关步数' : `最少 ${best} 步`;
}

function recordOf(id: ArcadeGameId): string {
  const stats = statsOf(id);
  if (stats.plays === 0) return '等待第一次挑战';
  return `已玩 ${stats.plays} 局 · 通关 ${stats.wins} 次`;
}

function startGame(id: ArcadeGameId): void {
  soundEngine.playSelect();
  void router.push({ name: 'arcade-play', params: { gameId: id } });
}

onMounted(() => {
  progressSlots.value = listArcadeProgressSlots();
  if (!arcade.ready) void arcade.loadStats();
});
</script>

<template>
  <section class="game-lobby">
    <header class="game-lobby-intro">
      <div class="game-lobby-copy">
        <p class="game-kicker">2048 · 数独 · 华容道 · 翻牌 · 滑块 · 颜色排序</p>
        <h1>益智游戏馆</h1>
        <p>
          六款规则轻、单局短的经典益智游戏。滑动合并、数独赛题、华容道名局、记忆配对、数字滑块与水瓶颜色排序，在玩的过程中练数感、逻辑、记忆与空间规划。
        </p>
      </div>
      <div class="game-lobby-progress">
        <b>{{ totalPlays }}</b>
        <span>局已玩 · 通关 {{ totalWins }} 次</span>
      </div>
    </header>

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

      <div class="game-grid">
        <article v-for="game in games" :key="game.id" class="game-card" :style="{ '--game-accent': accentOf(game.id) }">
          <div class="game-card-preview" aria-hidden="true">
            <div v-if="game.id === '2048'" class="mini-board mini-2048">
              <span class="mini-tile tile-4">2</span>
              <span class="mini-tile tile-8">4</span>
              <span class="mini-tile tile-16">8</span>
              <span class="mini-tile tile-32">16</span>
              <span class="mini-tile tile-64">32</span>
              <span class="mini-tile tile-128">64</span>
              <span class="mini-tile tile-256">128</span>
              <span class="mini-tile tile-512">256</span>
            </div>

            <div v-else-if="game.id === 'sudoku'" class="mini-board mini-sudoku">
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

            <div v-else-if="game.id === 'klotski'" class="mini-board mini-klotski">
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

            <div v-else-if="game.id === 'memory'" class="mini-board mini-memory">
              <span class="is-up">星</span>
              <span>?</span>
              <span class="is-up">月</span>
              <span>?</span>
              <span>?</span>
              <span class="is-up">星</span>
            </div>

            <div v-else-if="game.id === 'slide'" class="mini-board mini-slide">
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

            <div v-else class="mini-board mini-watersort">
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
              <span class="game-stat-chip" :class="{ 'is-best': statsOf(game.id).bestScore > 0 }">
                <ControlIconSvg name="star" :size="11" />
                {{ bestScoreOf(game.id) }}
              </span>
              <span class="game-stat-chip">
                <ControlIconSvg name="timer" :size="11" />
                {{ bestTimeOf(game.id) }}
              </span>
              <span class="game-stat-chip">
                <ControlIconSvg name="footprints" :size="11" />
                {{ bestMovesOf(game.id) }}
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
              <button class="btn-cosmic btn-gold game-start-btn" @click="startGame(game.id)">
                开始游戏
                <ControlIconSvg name="arrow-right" :size="14" />
              </button>
            </div>
          </div>
        </article>
      </div>
    </section>
  </section>
</template>
