<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import MascotBar from '@/components/common/MascotBar.vue';
import NextModuleCard from '@/components/common/NextModuleCard.vue';
import PlanetSvg from '@/components/common/PlanetSvg.vue';
import { contentCatalog } from '@/application/contentCatalog';
import { useFocusTrap } from '@/composables/useFocusTrap';
import { useOverlayLayer } from '@/composables/useOverlayLayer';
import type { DifficultyId } from '@/core/math/difficulty';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { useMath24Store } from '@/stores/useMath24Store';
import { formatClock } from '@/utils/format';

const router = useRouter();
const math24 = useMath24Store();
const difficultyList = computed(() => contentCatalog.math24.difficultyList);
const difficultyMap = computed(() => contentCatalog.math24.difficultyMap);

const launchModalOpen = ref(false);
const launchModalZIndex = useOverlayLayer(launchModalOpen).zIndex;
const launchDialogRef = ref<HTMLElement | null>(null);

const currentCfg = computed(() => difficultyMap.value[math24.selectedDifficulty]);
const currentStats = computed(() => math24.difficultyStats.find((d) => d.difficulty === math24.selectedDifficulty));

const resumeBanner = computed(() => {
  const s = math24.activeSession;
  if (!s || s.status === 'completed') return null;
  const cfg = difficultyMap.value[s.difficulty];
  const modeLabel = s.mode === 'competition' ? '银河速算赛' : '星际训练营';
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

function selectPlanetAndOpenModal(id: DifficultyId): void {
  math24.setDifficulty(id);
  launchModalOpen.value = true;
}

function closeLaunchModal(): void {
  if (!launchModalOpen.value) return;
  soundEngine.playUndo();
  launchModalOpen.value = false;
}

// 弹窗焦点 trap + Esc 关闭 + 关闭后返回焦点（容器层截住 Esc，窗口级处理不再重复关）。
useFocusTrap(launchDialogRef, launchModalOpen, closeLaunchModal);

async function handleStart(): Promise<void> {
  launchModalOpen.value = false;
  // 新用户第一次开局走演示题引导对局，计时在引导期间冻结。
  if (math24.profile.totalSolved === 0 && !math24.settings.hasSeenMath24Guide) {
    await math24.startTutorialSession();
  } else {
    await math24.startNewSession();
  }
  void router.push({ name: 'game' });
}

async function handleResume(): Promise<void> {
  await math24.resumeActiveSession();
  void router.push({ name: 'game' });
}

async function handleTryOne(id: DifficultyId): Promise<void> {
  math24.setDifficulty(id);
  await math24.startTrialSession(id);
  void router.push({ name: 'game' });
}

function handleKeyDown(e: KeyboardEvent): void {
  if (e.key === 'Escape' && launchModalOpen.value) {
    e.preventDefault();
    closeLaunchModal();
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeyDown);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeyDown);
});
</script>

<template>
  <section v-if="resumeBanner" class="resume-banner" aria-label="继续未完成任务">
    <div>
      <div class="resume-badge">
        <ControlIconSvg name="save" :size="14" />
        本地存档已就绪
      </div>
      <div style="font-size: var(--ss-font-size-lg); font-weight: 900">
        {{ resumeBanner.modeLabel }} · {{ resumeBanner.cfg.label }}（{{ resumeBanner.cfg.planetName }}）
      </div>
      <div style="font-size: var(--ss-font-size-sm); color: var(--text-secondary); margin-top: var(--ss-space-1)">
        进度：{{ resumeBanner.progressText }} ｜ 得分：{{ resumeBanner.score }} ｜
        {{ resumeBanner.timeText }}
      </div>
    </div>
    <div class="resume-actions">
      <button class="btn-cosmic btn-gold" @click="handleResume">
        <ControlIconSvg name="play" :size="16" />
        继续上次进度
      </button>
      <button class="btn-soft danger" @click="math24.abandonActiveSession()">放弃任务</button>
    </div>
  </section>

  <MascotBar
    mood="idle"
    :text="`你好呀 ${math24.profile.nickname}！点击下方任意一颗难度星球，即可弹出选择「训练营」或「速算赛」立即开战！拿不准难度，就点星球下的「试一题」先做一道试试，不计入正式战绩。`"
    :tag="`已解 ${math24.profile.totalSolved} 题`"
  />

  <section class="glass-panel" aria-label="选择 5 个难度星球">
    <div
      style="
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--ss-space-2);
        margin-bottom: var(--ss-space-3);
        flex-wrap: wrap;
      "
    >
      <div>
        <h2 class="section-title">
          <ControlIconSvg name="globe" :size="18" />
          选择难度星球 · 点击即刻出征
        </h2>
        <p style="font-size: var(--ss-font-size-sm); color: var(--text-muted); margin-top: var(--ss-space-hairline)">
          从「上手」到「专业」科学分级，点击星球后在弹窗中选择训练或比赛模式，无需上下滚动
        </p>
      </div>
      <span style="font-size: var(--ss-font-size-sm); color: var(--accent-gold); font-weight: 800">
        上次选择：{{ currentCfg.label }} · {{ currentCfg.planetName }}
      </span>
    </div>

    <div class="planet-grid">
      <div v-for="cfg in difficultyList" :key="cfg.id" class="planet-cell">
        <button
          class="planet-card"
          :class="{ selected: cfg.id === math24.selectedDifficulty }"
          :style="{ '--planet-accent': cfg.accentColor, '--planet-glow': cfg.accentGlow }"
          :aria-label="`${cfg.label} · ${cfg.planetName}，点击选择模式`"
          @click="selectPlanetAndOpenModal(cfg.id)"
        >
          <div class="planet-svg-wrap">
            <PlanetSvg :difficulty="cfg.id" />
          </div>
          <div class="planet-card-body">
            <div class="planet-card-head">
              <span class="planet-tier-pill" :style="{ background: cfg.badgeGradient }">{{ cfg.label }}</span>
              <div class="planet-name">{{ cfg.planetName }}</div>
            </div>
            <div class="planet-stars" :aria-label="`难度${cfg.stars}星`">
              <ControlIconSvg
                v-for="n in 5"
                :key="`${cfg.id}-${n}`"
                name="star"
                :size="14"
                :class="{ 'star-inactive': n > cfg.stars }"
              />
            </div>
            <div class="planet-grade-chip">{{ cfg.gradeHint }}</div>
            <div class="planet-meta">
              已破 {{ getStatFor(cfg.id)?.uniqueSolved ?? 0 }} 题{{
                getStatFor(cfg.id)?.bestCompetitionRank ? ` · 赛评 ${getStatFor(cfg.id)?.bestCompetitionRank}` : ''
              }}
            </div>
            <div class="planet-tap-cue">
              选择模式
              <ControlIconSvg name="chevron-right" :size="12" />
            </div>
          </div>
        </button>
        <button
          class="planet-try-btn"
          :aria-label="`试一题：先做一道${cfg.label}难度的题试试，不计入正式战绩`"
          @click="handleTryOne(cfg.id)"
        >
          <ControlIconSvg name="sparkle" :size="14" />
          试一题
        </button>
      </div>
    </div>
  </section>

  <!-- 第三批第 17 项：跨模块推荐——进大厅也能看到接下来玩什么。 -->
  <NextModuleCard />

  <!-- 难度选定后的模式选择弹窗（桌面居中 / 手机底部抽屉） -->
  <Teleport to="body">
    <Transition name="launch-modal-fade">
      <div
        v-if="launchModalOpen"
        ref="launchDialogRef"
        class="launch-modal-backdrop"
        :style="{ '--overlay-z-index': launchModalZIndex }"
        role="dialog"
        aria-modal="true"
        aria-labelledby="launch-modal-title"
        @click.self="closeLaunchModal"
      >
        <div class="launch-modal-sheet">
          <!-- 顶部拖拽条（移动端视觉提示） -->
          <div class="launch-sheet-handle" aria-hidden="true"></div>

          <!-- 弹窗头部：已选星球信息 + 快捷切换 -->
          <div class="launch-modal-head">
            <div class="launch-planet-info">
              <div class="launch-planet-icon">
                <PlanetSvg :difficulty="currentCfg.id" />
              </div>
              <div>
                <div class="launch-title-row">
                  <span class="planet-tier-pill" :style="{ background: currentCfg.badgeGradient }">
                    {{ currentCfg.label }}
                  </span>
                  <h3 id="launch-modal-title" class="launch-planet-name">
                    {{ currentCfg.planetName }}
                  </h3>
                </div>
                <div class="launch-planet-sub">
                  {{ currentCfg.gradeHint }} · 已破 {{ currentStats?.uniqueSolved ?? 0 }} 题
                  <template v-if="(currentStats?.bestCompetitionScore ?? 0) > 0">
                    · 最高 {{ currentStats?.bestCompetitionScore }} 分
                  </template>
                </div>
              </div>
            </div>
            <button class="icon-btn launch-close-btn" aria-label="关闭弹窗" @click="closeLaunchModal">
              <ControlIconSvg name="close" :size="18" />
            </button>
          </div>

          <!-- 快捷切换其他难度（不关弹窗也能切） -->
          <div class="launch-diff-switcher" role="tablist" aria-label="切换难度">
            <button
              v-for="cfg in difficultyList"
              :key="cfg.id"
              class="launch-diff-chip"
              :class="{ active: cfg.id === math24.selectedDifficulty }"
              :style="cfg.id === math24.selectedDifficulty ? { borderColor: cfg.accentColor } : undefined"
              @click="math24.setDifficulty(cfg.id)"
            >
              {{ cfg.label }}
            </button>
          </div>

          <!-- 模式二选一：训练营 vs 速算赛 -->
          <div class="launch-section">
            <div class="launch-section-label">选择玩法模式</div>
            <div class="launch-mode-grid">
              <button
                class="mode-card launch-mode-card"
                :class="{ selected: math24.selectedMode === 'training' }"
                @click="math24.setMode('training')"
              >
                <div class="mode-card-title">
                  <span><ControlIconSvg name="target" :size="18" /></span>
                  <span>星际训练营</span>
                </div>
                <div class="mode-card-desc">无倒计时 · 3级分步提示 · 稳步练数感</div>
              </button>
              <button
                class="mode-card comp launch-mode-card"
                :class="{ selected: math24.selectedMode === 'competition' }"
                @click="math24.setMode('competition')"
              >
                <div class="mode-card-title">
                  <span><ControlIconSvg name="trophy" :size="18" /></span>
                  <span>银河速算赛</span>
                </div>
                <div class="mode-card-desc">限时竞速 · 连击加分 · 冲击 S 级勋章</div>
              </button>
            </div>
          </div>

          <!-- 子赛制选择 -->
          <div class="launch-section">
            <div class="launch-section-label">
              {{ math24.selectedMode === 'training' ? '选择训练方式' : '选择赛制' }}
            </div>
            <div
              v-if="math24.selectedMode === 'training'"
              class="launch-variant-grid"
              role="group"
              aria-label="训练类型"
            >
              <button
                class="variant-pill launch-variant-pill"
                :class="{ active: math24.trainingVariant === 'mission' }"
                @click="math24.setTrainingVariant('mission')"
              >
                <ControlIconSvg name="sparkle" :size="14" />
                闯关任务（{{ currentCfg.defaultQuestionCount }} 题）
              </button>
              <button
                class="variant-pill launch-variant-pill"
                :class="{ active: math24.trainingVariant === 'endless' }"
                @click="math24.setTrainingVariant('endless')"
              >
                <ControlIconSvg name="infinity" :size="14" />
                无限自由练
              </button>
            </div>

            <div v-else class="launch-variant-grid" role="group" aria-label="赛制选择">
              <button
                class="variant-pill launch-variant-pill"
                :class="{ active: math24.competitionVariant === 'standard' }"
                @click="math24.setCompetitionVariant('standard')"
              >
                <ControlIconSvg name="flag" :size="14" />
                标准赛（{{ currentCfg.defaultQuestionCount }} 题 ·
                {{ Math.round(currentCfg.competitionTimeLimitSec / 60) }} 分钟）
              </button>
              <button
                class="variant-pill launch-variant-pill"
                :class="{ active: math24.competitionVariant === 'blitz' }"
                @click="math24.setCompetitionVariant('blitz')"
              >
                <ControlIconSvg name="bolt" :size="14" />
                3 分钟极限冲刺
              </button>
            </div>
          </div>

          <!-- 底部立即开战主按钮 -->
          <div class="launch-modal-footer">
            <div class="launch-random-note">
              <ControlIconSvg name="dice" :size="14" />
              每局从题库随机抽取 {{ currentCfg.defaultQuestionCount }} 题 · 自动避开最近做过的题
            </div>
            <button
              class="btn-cosmic launch-start-btn"
              :class="{ 'btn-gold': math24.selectedMode === 'competition' }"
              @click="handleStart"
            >
              <ControlIconSvg name="rocket" :size="18" />
              {{
                math24.selectedMode === 'competition'
                  ? `开启「${currentCfg.label}」银河速算赛`
                  : `进入「${currentCfg.label}」星际训练营`
              }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
