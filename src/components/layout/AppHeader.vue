<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AvatarSvg from '@/components/common/AvatarSvg.vue';
import BrandLogoSvg from '@/components/common/BrandLogoSvg.vue';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import ModuleIconSvg from '@/components/common/ModuleIconSvg.vue';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { prefetchRoute } from '@/router/prefetch';
import { useMath24Store } from '@/stores/useMath24Store';

const route = useRoute();
const router = useRouter();
const math24 = useMath24Store();

const mobileMenuOpen = ref(false);
const desktopMenuCollapsed = ref(false);

const isMathActive = computed(
  () => route.name === 'math24' || route.name === 'game' || route.name === 'summary',
);

const currentNavLabel = computed(() => {
  if (route.name === 'home') return '首页';
  if (isMathActive.value) return '24点';
  if (route.name === 'puzzles' || route.name === 'puzzle-play') return '思维';
  if (route.name === 'science' || route.name === 'science-quiz') return '地球';
  if (route.name === 'world' || route.name === 'world-quiz') return '世界';
  if (route.name === 'cosmos' || route.name === 'cosmos-quiz') return '宇宙';
  if (route.name === 'archive') return '档案';
  return '菜单';
});

const favoriteCount = computed(
  () => math24.reviewBank.filter((item) => item.reason === 'bookmark').length,
);

watch(
  () => route.fullPath,
  () => {
    mobileMenuOpen.value = false;
  },
);

function go(name: string, playAudio = true): void {
  if (playAudio) soundEngine.playSelect();
  mobileMenuOpen.value = false;
  void router.push({ name });
}

function toggleMobileMenu(): void {
  soundEngine.playSelect();
  mobileMenuOpen.value = !mobileMenuOpen.value;
}

function toggleDesktopMenu(): void {
  soundEngine.playSelect();
  desktopMenuCollapsed.value = !desktopMenuCollapsed.value;
}

function toggleEyeCare(): void {
  const next = !math24.settings.eyeCareMode;
  void math24.updateSettings({ eyeCareMode: next });
  math24.showToast(
    next ? '已开启护眼模式（豆沙绿低蓝光 · 柔光防闪烁）' : '已切换回深空宇宙模式',
    'success',
  );
}

function toggleSound(): void {
  void math24.updateSettings({ soundEnabled: !math24.settings.soundEnabled });
}
</script>

<template>
  <header
    class="top-header"
    :class="{
      'is-in-game': route.name === 'game',
      'mobile-menu-open': mobileMenuOpen,
      'desktop-menu-collapsed': desktopMenuCollapsed,
    }"
  >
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
          <ControlIconSvg name="leaf" :size="18" />
        </button>
        <button class="icon-btn" title="切换音效" aria-label="切换音效" @click="toggleSound">
          <ControlIconSvg
            :name="math24.settings.soundEnabled ? 'volume-on' : 'volume-off'"
            :size="18"
          />
        </button>
        <button
          class="profile-chip mobile-only-profile"
          title="打开个人中心 · 查看收藏、资料与成长档案"
          aria-label="打开个人中心"
          @click="math24.openModal('profile')"
        >
          <span class="profile-chip-avatar">
            <AvatarSvg :avatar-id="math24.profile.avatarId" :size="24" />
          </span>
          <span class="profile-chip-stars">
            <ControlIconSvg name="star" :size="14" />
            {{ favoriteCount }}
          </span>
        </button>
        <button
          class="menu-toggle-btn mobile-menu-toggle"
          :class="{ open: mobileMenuOpen }"
          :aria-expanded="mobileMenuOpen"
          aria-label="展开或折叠导航菜单"
          @click="toggleMobileMenu"
        >
          <ControlIconSvg :name="mobileMenuOpen ? 'close' : 'menu'" :size="18" />
          <span>{{ mobileMenuOpen ? '收起' : currentNavLabel }}</span>
        </button>
      </div>
    </div>

    <nav class="header-actions" aria-label="主导航">
      <div class="header-nav-tabs">
        <button
          class="nav-pill"
          :class="{ active: route.name === 'home' }"
          @pointerenter="prefetchRoute('home')"
          @click="go('home', false)"
        >
          <ModuleIconSvg name="home" :size="16" /><span class="nav-label-full">首页</span
          ><span class="nav-label-short">首页</span>
        </button>
        <button
          class="nav-pill"
          :class="{ active: isMathActive }"
          @pointerenter="prefetchRoute('math24')"
          @click="go('math24')"
        >
          <ModuleIconSvg name="math24" :size="16" /><span class="nav-label-full">速算24点</span
          ><span class="nav-label-short">24点</span>
        </button>
        <button
          class="nav-pill"
          :class="{ active: route.name === 'puzzles' }"
          @pointerenter="prefetchRoute('puzzles')"
          @click="go('puzzles')"
        >
          <ModuleIconSvg name="puzzles" :size="16" /><span class="nav-label-full">思维动画</span
          ><span class="nav-label-short">思维</span>
        </button>
        <button
          class="nav-pill"
          :class="{ active: route.name === 'science' }"
          @pointerenter="prefetchRoute('science')"
          @click="go('science')"
        >
          <ModuleIconSvg name="science" :size="16" /><span class="nav-label-full">地球课堂</span
          ><span class="nav-label-short">地球</span>
        </button>
        <button
          class="nav-pill"
          :class="{ active: route.name === 'world' }"
          @pointerenter="prefetchRoute('world')"
          @click="go('world')"
        >
          <ModuleIconSvg name="world" :size="16" /><span class="nav-label-full">世界之最</span
          ><span class="nav-label-short">世界</span>
        </button>
        <button
          class="nav-pill"
          :class="{ active: route.name === 'cosmos' }"
          @pointerenter="prefetchRoute('cosmos')"
          @click="go('cosmos')"
        >
          <ModuleIconSvg name="cosmos" :size="16" /><span class="nav-label-full">宇宙科普</span
          ><span class="nav-label-short">宇宙</span>
        </button>
        <button
          class="nav-pill"
          :class="{ active: route.name === 'archive' }"
          @pointerenter="prefetchRoute('archive')"
          @click="go('archive', false)"
        >
          <ModuleIconSvg name="archive" :size="16" /><span class="nav-label-full"
            >成长档案{{
              math24.unmasteredReviewCount > 0 ? ` (${math24.unmasteredReviewCount})` : ''
            }}</span
          ><span class="nav-label-short">档案</span>
        </button>
      </div>

      <div class="header-util-group desktop-util-group">
        <button
          class="menu-toggle-btn desktop-menu-toggle"
          :class="{ open: !desktopMenuCollapsed }"
          :title="desktopMenuCollapsed ? '展开导航菜单' : '折叠导航菜单'"
          :aria-expanded="!desktopMenuCollapsed"
          @click="toggleDesktopMenu"
        >
          <ControlIconSvg :name="desktopMenuCollapsed ? 'menu' : 'chevron-up'" :size="16" />
          <span>{{ desktopMenuCollapsed ? currentNavLabel : '收起' }}</span>
        </button>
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
          <ControlIconSvg name="leaf" :size="18" />
        </button>
        <button
          class="icon-btn"
          title="玩法与平台指南"
          aria-label="玩法说明"
          @click="math24.openModal('tutorial')"
        >
          <ControlIconSvg name="help" :size="18" />
        </button>
        <button
          class="icon-btn"
          :title="math24.settings.soundEnabled ? '关闭音效' : '开启音效'"
          aria-label="切换音效"
          @click="toggleSound"
        >
          <ControlIconSvg
            :name="math24.settings.soundEnabled ? 'volume-on' : 'volume-off'"
            :size="18"
          />
        </button>
        <button
          class="icon-btn"
          title="系统设置"
          aria-label="系统设置"
          @click="math24.openModal('settings')"
        >
          <ControlIconSvg name="settings" :size="18" />
        </button>
        <button
          class="profile-chip desktop-only-profile"
          title="打开个人中心 · 查看收藏、资料与成长档案"
          aria-label="打开个人中心"
          @click="math24.openModal('profile')"
        >
          <span class="profile-chip-avatar">
            <AvatarSvg :avatar-id="math24.profile.avatarId" :size="32" />
          </span>
          <span class="profile-chip-name">{{ math24.profile.nickname }}</span>
          <span class="profile-chip-stars">
            <ControlIconSvg name="star" :size="14" />
            {{ favoriteCount }}
          </span>
        </button>
      </div>
    </nav>
  </header>
</template>
