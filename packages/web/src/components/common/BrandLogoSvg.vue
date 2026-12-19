<script setup lang="ts">
import { useId } from 'vue';

const gradId = `logoPlanet-${useId()}`;
</script>

<template>
  <svg class="brand-logo" viewBox="0 0 64 64" aria-hidden="true">
    <defs>
      <radialGradient :id="gradId" cx="35%" cy="30%" r="72%">
        <stop offset="0%" stop-color="#38bdf8" />
        <stop offset="55%" stop-color="#6366f1" />
        <stop offset="100%" stop-color="#312e81" />
      </radialGradient>
    </defs>
    <ellipse
      cx="32"
      cy="36"
      rx="28"
      ry="10"
      fill="none"
      stroke="#fde047"
      stroke-width="3.2"
      transform="rotate(-18 32 36)"
    />
    <circle cx="32" cy="33" r="18" :fill="`url(#${gradId})`" />
    <path
      d="M32 19 L35.3 28.2 L45 29.2 L37.4 35.4 L39.6 45 L32 39.8 L24.4 45 L26.6 35.4 L19 29.2 L28.7 28.2 Z"
      fill="#fde047"
    />
    <circle cx="54" cy="14" r="3" fill="#34d399" />
    <circle cx="11" cy="17" r="2.2" fill="#f472b6" />
  </svg>
</template>
