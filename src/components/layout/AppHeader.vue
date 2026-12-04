<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AvatarSvg from '@/components/common/AvatarSvg.vue';
import BrandLogoSvg from '@/components/common/BrandLogoSvg.vue';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { useMath24Store } from '@/stores/useMath24Store';

const route = useRoute();
const router = useRouter();
const math24 = useMath24Store();

const isMathActive = computed(
  () => route.name === 'math24' || route.name === 'game' || route.name === 'summary',
);

function go(name: string, playAudio = true): void {
  if (playAudio) soundEngine.playSelect();
  void router.push({ name });
}

function toggleEyeCare(): void {
  const next = !math24.settings.eyeCareMode;
  void math24.updateSettings({ eyeCareMode: next });
  math24.showToast(
    next ? '🌿 已开启护眼模式（豆沙绿低蓝光 · 柔光防闪烁）' : '🌌 已切换回深空宇宙模式',
    'success',
  );
}

function toggleSound(): void {
  void math24.updateSettings({ soundEnabled: !math24.settings.soundEnabled });
}
</script>

<template>
  <header class="top-header" :class="{ 'is-in-game': route.name === 'game' }">
    <div class="header-top-row">
      <button class="brand-btn" title="返回星芽探知馆首页" @click="go('home', false)">
        <BrandLogoSvg />
        <div class="brand-text">
          <div class="brand-title">星芽探知馆<span class="brand-dot-en"> · StarSprout</span></div>
          <div class="brand-sub">少儿交互科普与趣味赛题综合平台</div>
        </div>
      </button>

      <div class="mobile-top-right">
        <button
          class="icon-btn"
          :class="{ 'eye-care-on': math24.settings.eyeCareMode }"
          title="护眼模式"
          aria-label="切换护眼模式"
          @click="toggleEyeCare"
        >
          🌿
        </button>
        <button class="icon-btn" title="切换音效" aria-label="切换音效" @click="toggleSound">
          {{ math24.settings.soundEnabled ? '🔊' : '🔇' }}
        </button>
        <button
          class="icon-btn"
          title="设置"
          aria-label="系统设置"
          @click="math24.openModal('settings')"
        >
          ⚙️
        </button>
        <button
          class="profile-chip mobile-only-profile"
          title="编辑小探险家资料"
          @click="math24.openModal('profile')"
        >
          <span class="profile-chip-avatar">
            <AvatarSvg :avatar-id="math24.profile.avatarId" :size="26" />
          </span>
          <span class="profile-chip-stars">⭐{{ math24.profile.totalStars }}</span>
        </button>
      </div>
    </div>

    <nav class="header-actions" aria-label="主导航">
      <div class="header-nav-tabs">
        <button
          class="nav-pill"
          :class="{ active: route.name === 'home' }"
          @click="go('home', false)"
        >
          <span>🏠</span><span class="nav-label-full">首页</span
          ><span class="nav-label-short">首页</span>
        </button>
        <button class="nav-pill" :class="{ active: isMathActive }" @click="go('math24')">
          <span>🧮</span><span class="nav-label-full">速算24点</span
          ><span class="nav-label-short">24点</span>
        </button>
        <button class="nav-pill" :class="{ active: route.name === 'puzzles' }" @click="go('puzzles')">
          <span>🎬</span><span class="nav-label-full">思维动画</span
          ><span class="nav-label-short">思维</span>
        </button>
        <button
          class="nav-pill"
          :class="{ active: route.name === 'science' }"
          @click="go('science')"
        >
          <span>🌍</span><span class="nav-label-full">地球课堂</span
          ><span class="nav-label-short">地球</span>
        </button>
        <button class="nav-pill" :class="{ active: route.name === 'world' }" @click="go('world')">
          <span>🏔️</span><span class="nav-label-full">世界之最</span
          ><span class="nav-label-short">世界</span>
        </button>
        <button
          class="nav-pill"
          :class="{ active: route.name === 'cosmos' }"
          @click="go('cosmos')"
        >
          <span>🌌</span><span class="nav-label-full">宇宙科普</span
          ><span class="nav-label-short">宇宙</span>
        </button>
        <button
          class="nav-pill"
          :class="{ active: route.name === 'archive' }"
          @click="go('archive', false)"
        >
          <span>📓</span
          ><span class="nav-label-full"
            >成长档案{{
              math24.unmasteredReviewCount > 0 ? ` (${math24.unmasteredReviewCount})` : ''
            }}</span
          ><span class="nav-label-short">档案</span>
        </button>
      </div>

      <div class="header-util-group desktop-util-group">
        <button
          class="icon-btn"
          :class="{ 'eye-care-on': math24.settings.eyeCareMode }"
          :title="
            math24.settings.eyeCareMode
              ? '关闭护眼模式（切回深空）'
              : '开启护眼模式（柔和低蓝光）'
          "
          aria-label="切换护眼模式"
          @click="toggleEyeCare"
        >
          🌿
        </button>
        <button
          class="icon-btn"
          title="玩法与平台指南"
          aria-label="玩法说明"
          @click="math24.openModal('tutorial')"
        >
          ❓
        </button>
        <button
          class="icon-btn"
          :title="math24.settings.soundEnabled ? '关闭音效' : '开启音效'"
          aria-label="切换音效"
          @click="toggleSound"
        >
          {{ math24.settings.soundEnabled ? '🔊' : '🔇' }}
        </button>
        <button
          class="icon-btn"
          title="系统设置"
          aria-label="系统设置"
          @click="math24.openModal('settings')"
        >
          ⚙️
        </button>
        <button
          class="profile-chip desktop-only-profile"
          title="编辑小探险家资料"
          @click="math24.openModal('profile')"
        >
          <span class="profile-chip-avatar">
            <AvatarSvg :avatar-id="math24.profile.avatarId" :size="32" />
          </span>
          <span class="profile-chip-name">{{ math24.profile.nickname }}</span>
          <span class="profile-chip-stars">⭐ {{ math24.profile.totalStars }}</span>
        </button>
      </div>
    </nav>
  </header>
</template>
