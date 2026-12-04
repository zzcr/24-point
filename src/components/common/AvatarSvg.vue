<script setup lang="ts">
import type { AvatarId } from '@/core/game/types';

withDefaults(
  defineProps<{
    avatarId: AvatarId;
    size?: number;
  }>(),
  {
    size: 36,
  },
);
</script>

<template>
  <svg
    v-if="avatarId === 'astronaut'"
    viewBox="0 0 64 64"
    :width="size"
    :height="size"
    aria-hidden="true"
  >
    <circle cx="32" cy="32" r="28" fill="#1e3a8a" />
    <circle cx="32" cy="32" r="21" fill="#f8fafc" />
    <rect x="16" y="21" width="32" height="22" rx="11" fill="#0f172a" />
    <path
      d="M21 25 Q26 23 30 25"
      stroke="#38bdf8"
      stroke-width="2.5"
      stroke-linecap="round"
      fill="none"
    />
    <circle cx="26" cy="33" r="2.6" fill="#38bdf8" />
    <circle cx="38" cy="33" r="2.6" fill="#38bdf8" />
    <path
      d="M29 38 Q32 41 35 38"
      stroke="#fde047"
      stroke-width="2.2"
      fill="none"
      stroke-linecap="round"
    />
  </svg>

  <svg
    v-else-if="avatarId === 'bunny'"
    viewBox="0 0 64 64"
    :width="size"
    :height="size"
    aria-hidden="true"
  >
    <circle cx="32" cy="32" r="28" fill="#4c1d95" />
    <ellipse cx="23" cy="18" rx="5.5" ry="13" fill="#fdf2f8" transform="rotate(-10 23 18)" />
    <ellipse cx="41" cy="18" rx="5.5" ry="13" fill="#fdf2f8" transform="rotate(10 41 18)" />
    <ellipse cx="23" cy="18" rx="2.8" ry="8" fill="#f472b6" transform="rotate(-10 23 18)" />
    <ellipse cx="41" cy="18" rx="2.8" ry="8" fill="#f472b6" transform="rotate(10 41 18)" />
    <circle cx="32" cy="38" r="17" fill="#fdf2f8" />
    <circle cx="26" cy="36" r="2.5" fill="#1e1b4b" />
    <circle cx="38" cy="36" r="2.5" fill="#1e1b4b" />
    <circle cx="32" cy="40" r="2" fill="#f472b6" />
    <path
      d="M29 43 Q32 46 35 43"
      stroke="#1e1b4b"
      stroke-width="2"
      fill="none"
      stroke-linecap="round"
    />
  </svg>

  <svg
    v-else-if="avatarId === 'cat'"
    viewBox="0 0 64 64"
    :width="size"
    :height="size"
    aria-hidden="true"
  >
    <circle cx="32" cy="32" r="28" fill="#0f766e" />
    <polygon points="15,32 19,14 31,24" fill="#fde68a" />
    <polygon points="49,32 45,14 33,24" fill="#fde68a" />
    <circle cx="32" cy="37" r="18" fill="#fde68a" />
    <circle cx="25" cy="35" r="2.6" fill="#1c1917" />
    <circle cx="39" cy="35" r="2.6" fill="#1c1917" />
    <polygon points="30,39 34,39 32,42" fill="#fb7185" />
    <path
      d="M28 44 Q32 47 36 44"
      stroke="#1c1917"
      stroke-width="2"
      fill="none"
      stroke-linecap="round"
    />
  </svg>

  <svg v-else viewBox="0 0 64 64" :width="size" :height="size" aria-hidden="true">
    <circle cx="32" cy="32" r="28" fill="#9a3412" />
    <circle cx="19" cy="21" r="7" fill="#d97706" />
    <circle cx="45" cy="21" r="7" fill="#d97706" />
    <circle cx="32" cy="37" r="18" fill="#f59e0b" />
    <ellipse cx="32" cy="42" rx="8" ry="6" fill="#fef3c7" />
    <circle cx="25" cy="34" r="2.6" fill="#291300" />
    <circle cx="39" cy="34" r="2.6" fill="#291300" />
    <circle cx="32" cy="40" r="2.4" fill="#291300" />
    <path
      d="M29 44 Q32 47 35 44"
      stroke="#291300"
      stroke-width="2"
      fill="none"
      stroke-linecap="round"
    />
  </svg>
</template>
