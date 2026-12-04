<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import MascotBar from '@/components/common/MascotBar.vue';
import PlanetSvg from '@/components/common/PlanetSvg.vue';
import { DIFFICULTY_LIST, DIFFICULTY_MAP, type DifficultyId } from '@/core/math/difficulty';
import { useMath24Store } from '@/stores/useMath24Store';
import { formatClock } from '@/utils/format';

const router = useRouter();
const math24 = useMath24Store();

const currentCfg = computed(() => DIFFICULTY_MAP[math24.selectedDifficulty]);
const currentStats = computed(() =>
  math24.difficultyStats.find((d) => d.difficulty === math24.selectedDifficulty),
);

const resumeBanner = computed(() => {
  const s = math24.activeSession;
  if (!s || s.status === 'completed') return null;
  const cfg = DIFFICULTY_MAP[s.difficulty];
  const modeLabel = s.mode === 'competition' ? '🏆 银河速算赛' : '🎯 星际训练营';
  const progressText =
    s.variant === 'endless' || s.variant === 'blitz'
      ? `已挑战 ${s.currentIndex + 1} 题`
      : `第 ${s.currentIndex + 1} / ${s.puzzles.length} 题`;
  const timeText =
    s.timeLimitMs !== null
      ? `剩余 ${formatClock(Math.max(0, s.timeLimitMs - s.totalElapsedMs))}`
      : `已用时 ${formatClock(s.totalElapsedMs)}`;
  return { cfg, modeLabel, progressText, timeText, score: s.score };
});

function getStatFor(id: DifficultyId) {
  return math24.difficultyStats.find((s) => s.difficulty === id);
}

async function handleStart(): Promise<void> {
  await math24.startNewSession();
  void router.push({ name: 'game' });
}

async function handleResume(): Promise<void> {
  await math24.resumeActiveSession();
  void router.push({ name: 'game' });
}
</script>

<template>
  <section v-if="resumeBanner" class="resume-banner" aria-label="继续未完成任务">
    <div>
      <div class="resume-badge">💾 IndexedDB 本地存档已就绪</div>
      <div style="font-size: 1.08rem; font-weight: 900">
        {{ resumeBanner.modeLabel }} · {{ resumeBanner.cfg.label }}（{{
          resumeBanner.cfg.planetName
        }}）
      </div>
      <div style="font-size: 0.86rem; color: var(--text-secondary); margin-top: 4px">
        进度：{{ resumeBanner.progressText }} ｜ 得分：{{ resumeBanner.score }} ｜
        {{ resumeBanner.timeText }}
      </div>
    </div>
    <div class="resume-actions">
      <button class="btn-cosmic btn-gold" @click="handleResume">▶️ 继续上次进度</button>
      <button class="btn-soft danger" @click="math24.abandonActiveSession()">放弃任务</button>
    </div>
  </section>

  <MascotBar
    mood="idle"
    :text="`你好呀 ${math24.profile.nickname}！选好模式和难度星球，我们一起把 4 个数字能量合成「24」吧！所有进度都会自动保存哦~`"
    :tag="`已解 ${math24.profile.totalSolved} 题`"
  />

  <section class="glass-panel" aria-label="选择 5 个难度星球">
    <div
      style="
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin-bottom: 14px;
        flex-wrap: wrap;
      "
    >
      <div>
        <h2 style="font-size: 1.15rem; font-weight: 900">🪐 第一步：选择 5 维度难度星球</h2>
        <p style="font-size: 0.84rem; color: var(--text-muted); margin-top: 2px">
          赛题与训练均严格按「上手 · 容易 · 中等 · 困难 · 专业」科学分级出题
        </p>
      </div>
      <span style="font-size: 0.82rem; color: var(--accent-gold); font-weight: 800">
        当前已选：{{ currentCfg.label }} · {{ currentCfg.planetName }}
      </span>
    </div>

    <div class="planet-grid">
      <button
        v-for="cfg in DIFFICULTY_LIST"
        :key="cfg.id"
        class="planet-card"
        :class="{ selected: cfg.id === math24.selectedDifficulty }"
        :style="{ '--planet-accent': cfg.accentColor, '--planet-glow': cfg.accentGlow }"
        :aria-pressed="cfg.id === math24.selectedDifficulty"
        @click="math24.setDifficulty(cfg.id)"
      >
        <div class="planet-svg-wrap">
          <PlanetSvg :difficulty="cfg.id" />
        </div>
        <div class="planet-card-body">
          <div class="planet-card-head">
            <span class="planet-tier-pill" :style="{ background: cfg.badgeGradient }">{{
              cfg.label
            }}</span>
            <div class="planet-name">{{ cfg.planetName }}</div>
          </div>
          <div class="planet-stars" :aria-label="`难度${cfg.stars}星`">
            {{ '★'.repeat(cfg.stars) + '☆'.repeat(5 - cfg.stars) }}
          </div>
          <div class="planet-meta">
            已破 {{ getStatFor(cfg.id)?.uniqueSolved ?? 0 }} 题{{
              getStatFor(cfg.id)?.bestCompetitionRank
                ? ` · 赛评 ${getStatFor(cfg.id)?.bestCompetitionRank}`
                : ''
            }}
          </div>
        </div>
      </button>
    </div>
  </section>

  <section class="hero-grid">
    <div
      class="glass-panel"
      style="display: flex; flex-direction: column; justify-content: space-between; gap: 14px"
    >
      <div>
        <h2 style="font-size: 1.12rem; font-weight: 900; margin-bottom: 12px">
          🎮 第二步：选择训练或比赛模式
        </h2>
        <div class="mode-tabs">
          <button
            class="mode-card"
            :class="{ selected: math24.selectedMode === 'training' }"
            @click="math24.setMode('training')"
          >
            <div class="mode-card-title"><span>🎯</span><span>星际训练营</span></div>
            <div class="mode-card-desc">
              轻松无倒计时压力，支持 3 级分步提示、多解学习与错题积累，稳步提升数感。
            </div>
          </button>
          <button
            class="mode-card comp"
            :class="{ selected: math24.selectedMode === 'competition' }"
            @click="math24.setMode('competition')"
          >
            <div class="mode-card-title"><span>🏆</span><span>银河速算赛</span></div>
            <div class="mode-card-desc">
              倒计时竞速 + 连击加成 + 速度加分，冲击 S 级勋章与各难度最高分纪录！
            </div>
          </button>
        </div>

        <div
          v-if="math24.selectedMode === 'training'"
          class="variant-pills"
          role="group"
          aria-label="训练类型"
        >
          <button
            class="variant-pill"
            :class="{ active: math24.trainingVariant === 'mission' }"
            @click="math24.setTrainingVariant('mission')"
          >
            🌟 闯关任务（{{ currentCfg.defaultQuestionCount }} 题拿星）
          </button>
          <button
            class="variant-pill"
            :class="{ active: math24.trainingVariant === 'endless' }"
            @click="math24.setTrainingVariant('endless')"
          >
            ♾️ 无限自由练（随时结算）
          </button>
        </div>

        <div v-else class="variant-pills" role="group" aria-label="赛制选择">
          <button
            class="variant-pill"
            :class="{ active: math24.competitionVariant === 'standard' }"
            @click="math24.setCompetitionVariant('standard')"
          >
            🏁 标准赛（{{ currentCfg.defaultQuestionCount }} 题 · 限时
            {{ Math.round(currentCfg.competitionTimeLimitSec / 60) }} 分钟）
          </button>
          <button
            class="variant-pill"
            :class="{ active: math24.competitionVariant === 'blitz' }"
            @click="math24.setCompetitionVariant('blitz')"
          >
            ⚡ 3分钟极限冲刺赛
          </button>
        </div>
      </div>
    </div>

    <div
      class="glass-panel"
      style="display: flex; flex-direction: column; justify-content: space-between; gap: 14px"
      :style="{ borderColor: currentCfg.accentColor }"
    >
      <div style="display: flex; align-items: center; gap: 14px">
        <div style="flex-shrink: 0">
          <PlanetSvg :difficulty="currentCfg.id" />
        </div>
        <div>
          <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap">
            <span class="planet-tier-pill" :style="{ background: currentCfg.badgeGradient }">{{
              currentCfg.label
            }}</span>
            <span style="font-size: 1.1rem; font-weight: 900">{{ currentCfg.planetName }}</span>
          </div>
          <div style="font-size: 0.82rem; color: var(--accent-cyan); font-weight: 700; margin-top: 4px">
            {{ currentCfg.gradeHint }}
          </div>
        </div>
      </div>

      <p style="font-size: 0.9rem; color: var(--text-secondary); line-height: 1.55">
        {{ currentCfg.description }}
      </p>

      <div style="display: flex; gap: 12px; flex-wrap: wrap; font-size: 0.82rem; color: var(--text-muted)">
        <span>
          🏅 本星已破：<strong style="color: #fff">{{ currentStats?.uniqueSolved ?? 0 }}</strong> 题
        </span>
        <span>
          🏆 赛场最高：<strong style="color: #fde047">{{
            currentStats?.bestCompetitionScore ?? 0
          }}</strong>
          分
        </span>
        <span v-if="math24.selectedMode === 'competition'">
          💡 赛场提示上限：<strong style="color: #fff">{{
            currentCfg.competitionHintLimit
          }}</strong>
          次
        </span>
        <span v-else>
          💡 提示支持：<strong style="color: #34d399">3级分步引导</strong>
        </span>
      </div>

      <button
        class="btn-cosmic desktop-only-launch-btn"
        :class="{ 'btn-gold': math24.selectedMode === 'competition' }"
        style="width: 100%"
        @click="handleStart"
      >
        🚀
        {{
          math24.selectedMode === 'competition'
            ? `开启「${currentCfg.label}」银河速算赛`
            : `进入「${currentCfg.label}」星际训练营`
        }}
      </button>
    </div>
  </section>

  <!-- 移动端底部悬浮快速开始坞（无需滚到底部即可直接出发） -->
  <div class="mobile-sticky-launch-spacer" aria-hidden="true"></div>
  <div class="mobile-sticky-launch-bar" role="region" aria-label="快速开始任务">
    <div class="mobile-launch-summary">
      <div class="mobile-launch-title">
        <span class="planet-tier-pill" :style="{ background: currentCfg.badgeGradient }">
          {{ currentCfg.label }}
        </span>
        <span>{{ math24.selectedMode === 'competition' ? '🏆 速算赛' : '🎯 训练营' }}</span>
      </div>
      <div class="mobile-launch-sub">
        {{
          math24.selectedMode === 'competition'
            ? math24.competitionVariant === 'blitz'
              ? '⚡ 3分钟冲刺'
              : `🏁 ${currentCfg.defaultQuestionCount} 题 · ${Math.round(currentCfg.competitionTimeLimitSec / 60)}分钟`
            : math24.trainingVariant === 'endless'
              ? '♾️ 无限自由练'
              : `🌟 ${currentCfg.defaultQuestionCount} 题闯关`
        }}
      </div>
    </div>
    <button
      class="btn-cosmic mobile-launch-cta"
      :class="{ 'btn-gold': math24.selectedMode === 'competition' }"
      @click="handleStart"
    >
      🚀 立即开始
    </button>
  </div>
</template>
