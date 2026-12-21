<script setup lang="ts">
export type ModuleIconId =
  | 'math24'
  | 'puzzles'
  | 'science'
  | 'world'
  | 'cosmos'
  | 'games'
  | 'chinese'
  | 'english'
  | 'chemistry'
  | 'biology'
  | 'history'
  | 'home'
  | 'archive';

withDefaults(
  defineProps<{
    name: ModuleIconId;
    size?: number;
  }>(),
  {
    size: 28,
  },
);
</script>

<template>
  <!-- 速算 24 点：圆润几何 24 数字方块 -->
  <svg v-if="name === 'math24'" :width="size" :height="size" viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <rect x="4" y="4" width="14" height="14" rx="4.5" fill="currentColor" fill-opacity="0.95" />
    <rect x="22" y="4" width="14" height="14" rx="4.5" fill="currentColor" fill-opacity="0.45" />
    <rect x="4" y="22" width="14" height="14" rx="4.5" fill="currentColor" fill-opacity="0.45" />
    <rect x="22" y="22" width="14" height="14" rx="4.5" fill="currentColor" fill-opacity="0.95" />
    <path d="M11 8.5V13.5M8.5 11H13.5" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round" />
    <path d="M26.8 26.8L31.2 31.2M31.2 26.8L26.8 31.2" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round" />
  </svg>

  <!-- 思维动画馆：积木三角与播放按钮 -->
  <svg v-else-if="name === 'puzzles'" :width="size" :height="size" viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <rect
      x="5"
      y="7"
      width="30"
      height="26"
      rx="7"
      fill="currentColor"
      fill-opacity="0.24"
      stroke="currentColor"
      stroke-width="2.6"
    />
    <path
      d="M17 14.5L26.5 20L17 25.5V14.5Z"
      fill="currentColor"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linejoin="round"
    />
  </svg>

  <!-- 地球课堂：倾斜地轴与光环地球 -->
  <svg v-else-if="name === 'science'" :width="size" :height="size" viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <circle cx="20" cy="20" r="12.5" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="2.6" />
    <ellipse cx="20" cy="20" rx="6" ry="12.5" stroke="currentColor" stroke-width="2.2" />
    <path d="M8.5 20H31.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
    <path
      d="M27.5 6.5L12.5 33.5"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-dasharray="3 3"
      opacity="0.85"
    />
  </svg>

  <!-- 世界之最：层叠雪峰与坐标点 -->
  <svg v-else-if="name === 'world'" :width="size" :height="size" viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <path
      d="M5 31L16.5 12L23.5 23L27.5 17.5L35 31H5Z"
      fill="currentColor"
      fill-opacity="0.26"
      stroke="currentColor"
      stroke-width="2.6"
      stroke-linejoin="round"
    />
    <path
      d="M13 17.8L16.5 12L20 17.8"
      stroke="currentColor"
      stroke-width="2.6"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
    <circle cx="29" cy="10.5" r="3" fill="currentColor" />
  </svg>

  <!-- 宇宙科普：土星光环与星芒 -->
  <svg v-else-if="name === 'cosmos'" :width="size" :height="size" viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <circle cx="20" cy="20" r="8.5" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="2.5" />
    <ellipse cx="20" cy="20" rx="16" ry="5.5" transform="rotate(-22 20 20)" stroke="currentColor" stroke-width="2.5" />
    <circle cx="31.5" cy="9.5" r="2.2" fill="currentColor" />
  </svg>

  <!-- 益智游戏馆：手柄与方向键 -->
  <svg v-else-if="name === 'games'" :width="size" :height="size" viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <path
      d="M12 9.5h16a7.5 7.5 0 0 1 7.2 9.7l-1.7 5.2a3.3 3.3 0 0 1-5.8 1L25.4 23H14.6l-2.3 2.4a3.3 3.3 0 0 1-5.8-1l-1.7-5.2A7.5 7.5 0 0 1 12 9.5Z"
      fill="currentColor"
      fill-opacity="0.24"
      stroke="currentColor"
      stroke-width="2.4"
      stroke-linejoin="round"
    />
    <path d="M13 15.5v6M10 18.5h6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
    <circle cx="26.5" cy="16.5" r="1.9" fill="currentColor" />
    <circle cx="30" cy="20.5" r="1.9" fill="currentColor" />
  </svg>

  <!-- 语文：书卷与毛笔折页 -->
  <svg v-else-if="name === 'chinese'" :width="size" :height="size" viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <path
      d="M7 9.5C7 8.1 8.1 7 9.5 7H19c2.2 0 4 1.8 4 4v21c-1.4-1.3-3.2-2-5.2-2H9.5A2.5 2.5 0 0 1 7 27.5v-18Z"
      fill="currentColor"
      fill-opacity="0.24"
      stroke="currentColor"
      stroke-width="2.4"
      stroke-linejoin="round"
    />
    <path
      d="M33 9.5C33 8.1 31.9 7 30.5 7H21c-2.2 0-4 1.8-4 4v21c1.4-1.3 3.2-2 5.2-2h8.3A2.5 2.5 0 0 0 33 27.5v-18Z"
      fill="currentColor"
      fill-opacity="0.14"
      stroke="currentColor"
      stroke-width="2.4"
      stroke-linejoin="round"
    />
    <path
      d="M11.5 14h5M11.5 19h4.5M23.5 14h5M23.5 19h4.5"
      stroke="currentColor"
      stroke-width="2.1"
      stroke-linecap="round"
    />
  </svg>

  <!-- 英语：对话气泡与字母 A -->
  <svg v-else-if="name === 'english'" :width="size" :height="size" viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <path
      d="M7 10.5A4.5 4.5 0 0 1 11.5 6h17A4.5 4.5 0 0 1 33 10.5v13A4.5 4.5 0 0 1 28.5 28H17l-6.5 5v-5h-1A2.5 2.5 0 0 1 7 25.5v-15Z"
      fill="currentColor"
      fill-opacity="0.22"
      stroke="currentColor"
      stroke-width="2.4"
      stroke-linejoin="round"
    />
    <path
      d="M15.5 22L20 11.5L24.5 22M17 19h6"
      stroke="currentColor"
      stroke-width="2.4"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>

  <!-- 化学：锥形烧瓶与气泡 -->
  <svg v-else-if="name === 'chemistry'" :width="size" :height="size" viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <path
      d="M15.5 7h9M17 7v7.5L9.5 28.5A3.2 3.2 0 0 0 12.3 33h15.4a3.2 3.2 0 0 0 2.8-4.5L23 14.5V7"
      fill="currentColor"
      fill-opacity="0.2"
      stroke="currentColor"
      stroke-width="2.4"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
    <path d="M12.8 24.5h14.4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
    <circle cx="17.5" cy="28.5" r="1.6" fill="currentColor" />
    <circle cx="22.8" cy="27.2" r="1.3" fill="currentColor" />
  </svg>

  <!-- 生物：舒展绿叶与叶脉 -->
  <svg v-else-if="name === 'biology'" :width="size" :height="size" viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <path
      d="M31.5 8.5C20 8.5 10.5 14 9.5 26.5c-.2 2.2 1.6 4 3.8 3.8C26 29.3 31.5 20 31.5 8.5Z"
      fill="currentColor"
      fill-opacity="0.24"
      stroke="currentColor"
      stroke-width="2.4"
      stroke-linejoin="round"
    />
    <path
      d="M9.5 31.5L25 16M16.5 24.5v-5M21 20h5"
      stroke="currentColor"
      stroke-width="2.2"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>

  <!-- 历史：卷轴与时光沙漏 -->
  <svg v-else-if="name === 'history'" :width="size" :height="size" viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <path
      d="M11 7h18a3 3 0 0 1 3 3v20a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3V10a3 3 0 0 1 3-3Z"
      fill="currentColor"
      fill-opacity="0.2"
      stroke="currentColor"
      stroke-width="2.4"
      stroke-linejoin="round"
    />
    <path
      d="M14 12h12M14 28h12M15.5 12l4.5 6 4.5-6M15.5 28l4.5-6 4.5 6"
      stroke="currentColor"
      stroke-width="2.1"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>

  <!-- 首页 -->
  <svg
    v-else-if="name === 'home'"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2.2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path d="M3 10.5L12 3l9 7.5" />
    <path d="M5.5 9.5V20h13V9.5" />
  </svg>

  <!-- 成长档案 -->
  <svg
    v-else
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2.2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
  </svg>
</template>
