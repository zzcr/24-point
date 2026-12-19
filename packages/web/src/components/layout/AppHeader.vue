<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { usePopoverDismiss } from '@/composables/usePopoverDismiss';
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
const headerRef = ref<HTMLElement | null>(null);
const mobileMenuBtnRef = ref<HTMLButtonElement | null>(null);

usePopoverDismiss(
  mobileMenuOpen,
  () => {
    mobileMenuOpen.value = false;
  },
  {
    inside: headerRef,
    returnFocusTo: mobileMenuBtnRef,
  },
);

const isMathActive = computed(() => route.name === 'math24' || route.name === 'game' || route.name === 'summary');
const isMeActive = computed(() => route.name === 'me' || route.name === 'archive');

const currentNavLabel = computed(() => {
  if (route.name === 'home') return '首页';
  if (isMathActive.value) return '24点';
  if (route.name === 'puzzles' || route.name === 'puzzle-play') return '思维';
  if (route.name === 'science' || route.name === 'science-quiz') return '地球';
  if (route.name === 'world' || route.name === 'world-quiz') return '世界';
  if (route.name === 'cosmos' || route.name === 'cosmos-quiz') return '宇宙';
  if (route.name === 'games' || route.name === 'arcade-play') return '益智';
  if (route.name === 'me' || route.name === 'archive') return '我的';
  return '菜单';
});

const favoriteCount = computed(() => math24.reviewBank.filter((item) => item.reason === 'bookmark').length);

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
</script>

<template>
  <header
    ref="headerRef"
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
          title="探索与平台指南"
          aria-label="探索与平台指南"
          @click="math24.openModal('tutorial')"
        >
          <ControlIconSvg name="help" :size="18" />
        </button>
        <button class="icon-btn" title="系统设置" aria-label="系统设置" @click="math24.openModal('settings')">
          <ControlIconSvg name="settings" :size="18" />
        </button>
        <button
          class="profile-chip desktop-only-profile"
          :class="{ active: isMeActive }"
          title="打开个人中心"
          aria-label="打开个人中心"
          @pointerenter="prefetchRoute('me')"
          @pointerdown="prefetchRoute('me')"
          @click="go('me', false)"
        >
          <span class="profile-chip-avatar">
            <AvatarSvg :avatar-id="math24.profile.avatarId" :size="32" />
          </span>
          <span class="profile-chip-name">我的</span>
          <span class="profile-chip-stars">
            <ControlIconSvg name="star" :size="14" />
            {{ favoriteCount }}
          </span>
          <span
            v-if="math24.dueReviewCount > 0"
            class="nav-review-dot"
            role="img"
            aria-label="有到期错题待复习"
            title="有到期错题待复习"
          ></span>
        </button>
      </div>

      <div class="mobile-top-right">
        <button
          class="icon-btn mobile-settings-btn"
          title="系统设置"
          aria-label="系统设置"
          @click="math24.openModal('settings')"
        >
          <ControlIconSvg name="settings" :size="20" />
        </button>
        <button
          class="profile-chip mobile-only-profile"
          :class="{ active: isMeActive }"
          title="打开个人中心"
          aria-label="打开个人中心"
          @pointerenter="prefetchRoute('me')"
          @pointerdown="prefetchRoute('me')"
          @click="go('me', false)"
        >
          <span class="profile-chip-avatar">
            <AvatarSvg :avatar-id="math24.profile.avatarId" :size="30" />
          </span>
          <span class="profile-chip-name">我的</span>
          <span class="profile-chip-stars">
            <ControlIconSvg name="star" :size="14" />
            {{ favoriteCount }}
          </span>
          <span
            v-if="math24.dueReviewCount > 0"
            class="nav-review-dot"
            role="img"
            aria-label="有到期错题待复习"
            title="有到期错题待复习"
          ></span>
        </button>
        <button
          ref="mobileMenuBtnRef"
          class="menu-toggle-btn mobile-menu-toggle"
          :class="{ open: mobileMenuOpen }"
          :aria-expanded="mobileMenuOpen"
          :title="mobileMenuOpen ? '收起导航菜单' : '展开导航菜单'"
          aria-label="展开或折叠导航菜单"
          @click="toggleMobileMenu"
        >
          <span class="menu-morph-icon" :class="{ 'is-open': mobileMenuOpen }" aria-hidden="true">
            <span class="menu-morph-line menu-morph-line--top"></span>
            <span class="menu-morph-line menu-morph-line--mid"></span>
            <span class="menu-morph-line menu-morph-line--bot"></span>
          </span>
          <span>{{ mobileMenuOpen ? '收起' : currentNavLabel }}</span>
        </button>
      </div>
    </div>

    <nav class="header-actions" aria-label="主导航">
      <div class="header-actions-inner">
        <div class="header-nav-tabs">
          <button
            class="nav-pill nav-pill-home"
            :class="{ active: route.name === 'home' }"
            @pointerenter="prefetchRoute('home')"
            @pointerdown="prefetchRoute('home')"
            @click="go('home')"
          >
            <ControlIconSvg name="home" :size="16" /><span class="nav-label-full">首页</span
            ><span class="nav-label-short">首页</span>
          </button>
          <button
            class="nav-pill"
            :class="{ active: isMathActive }"
            @pointerenter="prefetchRoute('math24')"
            @pointerdown="prefetchRoute('math24')"
            @click="go('math24')"
          >
            <ModuleIconSvg name="math24" :size="16" /><span class="nav-label-full">速算24点</span
            ><span class="nav-label-short">24点</span>
          </button>
          <button
            class="nav-pill"
            :class="{ active: route.name === 'puzzles' }"
            @pointerenter="prefetchRoute('puzzles')"
            @pointerdown="prefetchRoute('puzzles')"
            @click="go('puzzles')"
          >
            <ModuleIconSvg name="puzzles" :size="16" /><span class="nav-label-full">思维动画</span
            ><span class="nav-label-short">思维</span>
          </button>
          <button
            class="nav-pill"
            :class="{ active: route.name === 'science' }"
            @pointerenter="prefetchRoute('science')"
            @pointerdown="prefetchRoute('science')"
            @click="go('science')"
          >
            <ModuleIconSvg name="science" :size="16" /><span class="nav-label-full">地球课堂</span
            ><span class="nav-label-short">地球</span>
          </button>
          <button
            class="nav-pill"
            :class="{ active: route.name === 'world' }"
            @pointerenter="prefetchRoute('world')"
            @pointerdown="prefetchRoute('world')"
            @click="go('world')"
          >
            <ModuleIconSvg name="world" :size="16" /><span class="nav-label-full">世界之最</span
            ><span class="nav-label-short">世界</span>
          </button>
          <button
            class="nav-pill"
            :class="{ active: route.name === 'cosmos' }"
            @pointerenter="prefetchRoute('cosmos')"
            @pointerdown="prefetchRoute('cosmos')"
            @click="go('cosmos')"
          >
            <ModuleIconSvg name="cosmos" :size="16" /><span class="nav-label-full">宇宙科普</span
            ><span class="nav-label-short">宇宙</span>
          </button>
          <button
            class="nav-pill"
            :class="{ active: route.name === 'games' || route.name === 'arcade-play' }"
            @pointerenter="prefetchRoute('games')"
            @pointerdown="prefetchRoute('games')"
            @click="go('games')"
          >
            <ModuleIconSvg name="games" :size="16" /><span class="nav-label-full">益智游戏</span
            ><span class="nav-label-short">益智</span>
          </button>
        </div>
        <div class="header-utility-row">
          <button class="header-utility-btn" @click="math24.openModal('tutorial')">
            <ControlIconSvg name="compass" :size="18" /><span>探索与平台指南</span>
          </button>
        </div>
      </div>
    </nav>
  </header>
</template>
