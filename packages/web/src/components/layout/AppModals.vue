<script setup lang="ts">
import { ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import OfflinePackSetting from '@/components/layout/OfflinePackSetting.vue';
import { THEME_OPTIONS } from '@/composables/useTheme';
import { FONT_SIZE_OPTIONS, type FontSizeId } from '@/composables/useFontSize';
import { useFocusTrap } from '@/composables/useFocusTrap';
import { NARRATION_PREVIEW_LINE } from '@/core/game/narrationAudio';
import { NARRATION_STYLE_OPTIONS, type NarrationStyleId } from '@/core/game/narrationStyle';
import type { UserSettings } from '@/core/game/types';
import { useOverlayLayer } from '@/composables/useOverlayLayer';
import { narrator } from '@/infrastructure/audio/narrator';
import { praiseVoice } from '@/infrastructure/audio/praiseVoice';
import { useMath24Store } from '@/stores/useMath24Store';

const router = useRouter();
const math24 = useMath24Store();

const confirmResetArmed = ref(false);
const previewingStyle = ref(false);
const tutorialZIndex = useOverlayLayer(() => math24.modal === 'tutorial').zIndex;
const settingsZIndex = useOverlayLayer(() => math24.modal === 'settings').zIndex;
const tutorialDialogRef = ref<HTMLElement | null>(null);
const settingsDialogRef = ref<HTMLElement | null>(null);

const PREVIEW_LINE = NARRATION_PREVIEW_LINE;

watch(
  () => math24.modal,
  () => {
    confirmResetArmed.value = false;
    if (math24.modal !== 'settings') narrator.cancel();
  },
);

function closeModal(): void {
  confirmResetArmed.value = false;
  narrator.cancel();
  math24.openModal('none');
}

// 弹窗焦点 trap + Esc 关闭 + 关闭后返回焦点（App.vue 的全局 Esc 由 trap 截住，不再重复关）。
useFocusTrap(tutorialDialogRef, () => math24.modal === 'tutorial', closeModal);
useFocusTrap(settingsDialogRef, () => math24.modal === 'settings', closeModal);

function toggleSetting(key: keyof Omit<UserSettings, 'id'>): void {
  const cur = math24.settings[key];
  if (typeof cur !== 'boolean') return;
  void math24.updateSettings({ [key]: !cur });
}

// 开启称赞语音的手势内试听一句，同时完成 iOS 首次语音解锁；关闭立即停播。
function togglePraiseVoice(): void {
  const next = !math24.settings.match3PraiseVoiceEnabled;
  void math24.updateSettings({ match3PraiseVoiceEnabled: next });
  if (next) praiseVoice.preview();
  else praiseVoice.cancel();
}

function selectNarrationStyle(styleId: NarrationStyleId): void {
  void math24.updateSettings({ narrationStyle: styleId });
}

function selectFontSize(fontSize: FontSizeId): void {
  void math24.updateSettings({ fontSize });
}

async function previewNarrationStyle(styleId: NarrationStyleId): Promise<void> {
  if (previewingStyle.value) {
    narrator.cancel();
    previewingStyle.value = false;
    return;
  }
  previewingStyle.value = true;
  try {
    await narrator.preview(PREVIEW_LINE, styleId);
  } finally {
    previewingStyle.value = false;
  }
}

async function handleResetAll(): Promise<void> {
  if (!confirmResetArmed.value) {
    confirmResetArmed.value = true;
    math24.showToast('请再次点击按钮以确认清空全部本地存档', 'warning');
    return;
  }
  confirmResetArmed.value = false;
  await math24.resetAllProgress();
  void router.push({ name: 'home' });
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="math24.modal === 'tutorial'"
      class="modal-backdrop"
      :style="{ '--overlay-z-index': tutorialZIndex }"
      @click="closeModal"
    >
      <div
        ref="tutorialDialogRef"
        class="modal-card"
        role="dialog"
        aria-modal="true"
        aria-label="探索与平台指南"
        @click.stop
      >
        <div style="display: flex; justify-content: space-between; align-items: center">
          <h2 class="modal-title">
            <ControlIconSvg name="compass" :size="18" />
            星芽探知馆 · 探索与平台指南
          </h2>
          <button class="icon-btn" aria-label="关闭" @click="closeModal">
            <ControlIconSvg name="close" :size="18" />
          </button>
        </div>

        <div
          style="
            display: flex;
            flex-direction: column;
            gap: var(--ss-space-3);
            font-size: var(--ss-font-size-base);
            color: var(--text-secondary);
            line-height: var(--ss-leading-relaxed);
          "
        >
          <div class="list-row" style="display: block">
            <strong style="color: var(--accent-cyan)">数学思维 · 速算 24 点 & 思维动画</strong>
            <div>
              「速算 24 点」用 4 张数卡练心算与分数巧算；「思维动画」涵盖 1–6 年级 16
              类经典应用题，边看交互动画边听讲解，还能做变式巩固。
            </div>
          </div>
          <div class="list-row" style="display: block">
            <strong style="color: var(--accent-emerald)">3D 互动科普 · 地球 / 世界之最 / 宇宙</strong>
            <div>动手转动 3D 地球仪、太阳系与地理模型，边探索昼夜四季、世界奇观和八大行星，边挑战趣味科普问答。</div>
          </div>
          <div class="list-row" style="display: block">
            <strong style="color: var(--accent-purple)">益智游戏馆 · 12 款轻量思维游戏</strong>
            <div>
              数独、2048、华容道、星块下落、倒水排序等 12 款无广告小游戏，每走一步自动存档，误刷新也不会丢失进度。
            </div>
          </div>
          <div class="list-row" style="display: block">
            <strong style="color: var(--accent-gold)">个人中心 & 全局设置</strong>
            <div>
              点顶栏头像查看学习总览、错题间隔复习、勋章与家长报告；点顶栏齿轮可随时切换 6
              套护眼主题、三档字号与声音动效。各模块具体玩法会在进入页面后逐步引导，答错不扣分，放心探索！
            </div>
          </div>
        </div>

        <button class="btn-cosmic" @click="closeModal">
          <ControlIconSvg name="rocket" :size="18" />
          明白啦，出发！
        </button>
      </div>
    </div>

    <div
      v-else-if="math24.modal === 'settings'"
      class="modal-backdrop"
      :style="{ '--overlay-z-index': settingsZIndex }"
      @click="closeModal"
    >
      <div ref="settingsDialogRef" class="modal-card" role="dialog" aria-modal="true" aria-label="系统设置" @click.stop>
        <div style="display: flex; justify-content: space-between; align-items: center">
          <h2 class="modal-title">
            <ControlIconSvg name="settings" :size="18" />
            飞船控制设置
          </h2>
          <button class="icon-btn" aria-label="关闭" @click="closeModal">
            <ControlIconSvg name="close" :size="18" />
          </button>
        </div>

        <div style="display: flex; flex-direction: column; gap: var(--ss-space-2)">
          <div class="toggle-row theme-setting-row">
            <div>
              <div class="modal-setting-title">
                <ControlIconSvg name="leaf" :size="16" />
                界面主题
              </div>
              <div style="font-size: var(--ss-font-size-sm); color: var(--text-muted)">
                深色专注探索，浅色柔和护眼，可随时切换
              </div>
            </div>
            <div class="theme-picker" role="group" aria-label="界面主题">
              <button
                v-for="option in THEME_OPTIONS"
                :key="option.id"
                type="button"
                class="theme-option"
                :class="{ active: math24.settings.themeId === option.id }"
                :data-theme-option="option.id"
                :aria-pressed="math24.settings.themeId === option.id"
                @click="math24.setTheme(option.id)"
              >
                <span class="theme-option-swatch" aria-hidden="true">
                  <span v-if="math24.settings.themeId === option.id" class="theme-option-check" aria-hidden="true">
                    <ControlIconSvg name="check" :size="9" />
                  </span>
                </span>
                <span class="theme-option-label">{{ option.label }}</span>
              </button>
            </div>
          </div>

          <div class="toggle-row">
            <div>
              <div class="modal-setting-title">
                <ControlIconSvg name="volume-on" :size="16" />
                星际音效
              </div>
              <div style="font-size: var(--ss-font-size-sm); color: var(--text-muted)">合成音符与答对欢呼音效</div>
            </div>
            <button
              class="nav-pill"
              :class="{ active: math24.settings.soundEnabled }"
              @click="toggleSetting('soundEnabled')"
            >
              {{ math24.settings.soundEnabled ? '已开启' : '已关闭' }}
            </button>
          </div>

          <div class="toggle-row">
            <div>
              <div class="modal-setting-title">
                <ControlIconSvg name="volume-on" :size="16" />
                讲解语音
              </div>
              <div style="font-size: var(--ss-font-size-sm); color: var(--text-muted)">
                思维动画的分步讲解朗读，与星际音效独立开关
              </div>
            </div>
            <button
              class="nav-pill"
              :class="{ active: math24.settings.narrationEnabled }"
              :aria-pressed="math24.settings.narrationEnabled"
              data-narration-setting
              @click="toggleSetting('narrationEnabled')"
            >
              {{ math24.settings.narrationEnabled ? '已开启' : '已关闭' }}
            </button>
          </div>

          <div class="toggle-row">
            <div>
              <div class="modal-setting-title">
                <ControlIconSvg name="target" :size="16" />
                星块下落影子
              </div>
              <div style="font-size: var(--ss-font-size-sm); color: var(--text-muted)">
                显示落点影子更容易；关掉更挑战判断
              </div>
            </div>
            <button
              class="nav-pill"
              :class="{ active: math24.settings.fallingGhostEnabled }"
              :aria-pressed="math24.settings.fallingGhostEnabled"
              data-falling-ghost-setting
              @click="toggleSetting('fallingGhostEnabled')"
            >
              {{ math24.settings.fallingGhostEnabled ? '已开启' : '已关闭' }}
            </button>
          </div>

          <div class="toggle-row">
            <div>
              <div class="modal-setting-title">
                <ControlIconSvg name="sparkle" :size="16" />
                场景星芽陪伴
              </div>
              <div style="font-size: var(--ss-font-size-sm); color: var(--text-muted)">
                学科与游戏场景里星芽常驻陪伴，可关闭
              </div>
            </div>
            <button
              class="nav-pill"
              :class="{ active: math24.settings.sceneCompanionEnabled }"
              :aria-pressed="math24.settings.sceneCompanionEnabled"
              data-scene-companion-setting
              @click="toggleSetting('sceneCompanionEnabled')"
            >
              {{ math24.settings.sceneCompanionEnabled ? '已开启' : '已关闭' }}
            </button>
          </div>

          <div class="toggle-row">
            <div>
              <div class="modal-setting-title">
                <ControlIconSvg name="sparkle" :size="16" />
                消消乐称赞语音
              </div>
              <div style="font-size: var(--ss-font-size-sm); color: var(--text-muted)">
                连锁时喊出称赞，默认关，与音效独立
              </div>
            </div>
            <div class="praise-voice-actions">
              <button type="button" class="nav-pill" data-praise-voice-preview @click="praiseVoice.preview()">
                试听
              </button>
              <button
                class="nav-pill"
                :class="{ active: math24.settings.match3PraiseVoiceEnabled }"
                :aria-pressed="math24.settings.match3PraiseVoiceEnabled"
                data-praise-voice-setting
                @click="togglePraiseVoice"
              >
                {{ math24.settings.match3PraiseVoiceEnabled ? '已开启' : '已关闭' }}
              </button>
            </div>
          </div>

          <div class="narration-style-block">
            <div class="modal-setting-title">
              <ControlIconSvg name="sparkle" :size="16" />
              字号大小
            </div>
            <p class="narration-style-copy">三档字号随设置立即生效，也可以在手机上双指放大页面</p>
            <div class="narration-style-grid font-size-grid" role="radiogroup" aria-label="字号大小">
              <button
                v-for="option in FONT_SIZE_OPTIONS"
                :key="option.id"
                type="button"
                class="narration-style-card"
                :class="{ active: math24.settings.fontSize === option.id }"
                :data-font-size-option="option.id"
                role="radio"
                :aria-checked="math24.settings.fontSize === option.id"
                @click="selectFontSize(option.id)"
              >
                <strong>{{ option.label }}</strong>
                <span>{{ option.hint }}</span>
              </button>
            </div>
          </div>

          <div class="narration-style-block">
            <div class="modal-setting-title">
              <ControlIconSvg name="sparkle" :size="16" />
              讲解语气
            </div>
            <p class="narration-style-copy">
              优先播放预生成或神经语音，未命中时自动切换为本机自然断句语音。用于思维动画分步讲解。
            </p>
            <div class="narration-style-grid" role="radiogroup" aria-label="讲解语气">
              <button
                v-for="option in NARRATION_STYLE_OPTIONS"
                :key="option.id"
                type="button"
                class="narration-style-card"
                :class="{ active: math24.settings.narrationStyle === option.id }"
                role="radio"
                :aria-checked="math24.settings.narrationStyle === option.id"
                @click="selectNarrationStyle(option.id)"
              >
                <strong>{{ option.label }}</strong>
                <span>{{ option.hint }}</span>
              </button>
            </div>
            <button
              type="button"
              class="btn-soft narration-preview-btn"
              @click="previewNarrationStyle(math24.settings.narrationStyle)"
            >
              <ControlIconSvg :name="previewingStyle ? 'pause' : 'play'" :size="14" />
              {{ previewingStyle ? '停止试听' : '试听当前语气' }}
            </button>
          </div>

          <div class="toggle-row">
            <div>
              <div class="modal-setting-title">
                <ControlIconSvg name="card" :size="16" />
                显示扑克角标 (A/J/Q/K)
              </div>
              <div style="font-size: var(--ss-font-size-sm); color: var(--text-muted)">
                在 1、11、12、13 卡片右上角显示扑克字母
              </div>
            </div>
            <button
              class="nav-pill"
              :class="{ active: math24.settings.showPokerLabels }"
              @click="toggleSetting('showPokerLabels')"
            >
              {{ math24.settings.showPokerLabels ? '已开启' : '已关闭' }}
            </button>
          </div>

          <div class="toggle-row">
            <div>
              <div class="modal-setting-title">
                <ControlIconSvg name="chevron-right" :size="16" />
                答对后自动进入下一题
              </div>
              <div style="font-size: var(--ss-font-size-sm); color: var(--text-muted)">
                关闭时可停留欣赏多种巧妙解法
              </div>
            </div>
            <button
              class="nav-pill"
              :class="{ active: math24.settings.autoAdvance }"
              @click="toggleSetting('autoAdvance')"
            >
              {{ math24.settings.autoAdvance ? '已开启' : '已关闭' }}
            </button>
          </div>

          <div class="toggle-row">
            <div>
              <div class="modal-setting-title">
                <ControlIconSvg name="moon" :size="16" />
                省电 / 减弱动效
              </div>
              <div style="font-size: var(--ss-font-size-sm); color: var(--text-muted)">静止星空背景并减少粒子动画</div>
            </div>
            <button
              class="nav-pill"
              :class="{ active: math24.settings.reducedMotion }"
              @click="toggleSetting('reducedMotion')"
            >
              {{ math24.settings.reducedMotion ? '已开启' : '已关闭' }}
            </button>
          </div>

          <OfflinePackSetting />
        </div>

        <div
          style="
            border-top: 1px solid var(--border-soft);
            padding-top: var(--ss-space-3);
            display: flex;
            justify-content: space-between;
            align-items: center;
            flex-wrap: wrap;
            gap: var(--ss-space-2);
          "
        >
          <span style="font-size: var(--ss-font-size-sm); color: var(--text-muted)">本地存档会保存在这台设备上</span>
          <button class="btn-soft danger" @click="handleResetAll">
            <ControlIconSvg :name="confirmResetArmed ? 'warning' : 'trash'" :size="16" />
            {{ confirmResetArmed ? '再点一次确认清空全部存档' : '清空所有存档数据' }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
