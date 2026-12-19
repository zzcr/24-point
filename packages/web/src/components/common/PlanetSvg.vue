<script setup lang="ts">
import { useId } from 'vue';
import type { DifficultyId } from '@/core/math/difficulty';

defineProps<{
  difficulty: DifficultyId;
}>();

const uid = useId();
</script>

<template>
  <svg
    v-if="difficulty === 'starter'"
    viewBox="0 0 80 80"
    width="64"
    height="64"
    aria-hidden="true"
  >
    <defs>
      <radialGradient :id="`pStarter-${uid}`" cx="32%" cy="28%" r="70%">
        <stop offset="0%" stop-color="#a7f3d0" />
        <stop offset="55%" stop-color="#34d399" />
        <stop offset="100%" stop-color="#047857" />
      </radialGradient>
    </defs>
    <circle cx="40" cy="42" r="24" :fill="`url(#pStarter-${uid})`" />
    <circle cx="31" cy="34" r="4.5" fill="rgba(255,255,255,0.28)" />
    <circle cx="49" cy="48" r="6" fill="rgba(4,120,87,0.35)" />
    <path d="M40 18 Q40 8 49 9 Q46 18 40 18 Z" fill="#bef264" />
    <path d="M40 18 Q39 10 31 11 Q34 19 40 18 Z" fill="#4ade80" />
    <circle cx="33" cy="42" r="2.3" fill="#064e3b" />
    <circle cx="47" cy="42" r="2.3" fill="#064e3b" />
    <path
      d="M36 47 Q40 51 44 47"
      stroke="#064e3b"
      stroke-width="2.2"
      fill="none"
      stroke-linecap="round"
    />
  </svg>

  <svg
    v-else-if="difficulty === 'easy'"
    viewBox="0 0 80 80"
    width="64"
    height="64"
    aria-hidden="true"
  >
    <defs>
      <radialGradient :id="`pEasy-${uid}`" cx="30%" cy="28%" r="72%">
        <stop offset="0%" stop-color="#e0f2fe" />
        <stop offset="50%" stop-color="#38bdf8" />
        <stop offset="100%" stop-color="#1d4ed8" />
      </radialGradient>
    </defs>
    <circle cx="40" cy="40" r="25" :fill="`url(#pEasy-${uid})`" />
    <circle cx="28" cy="30" r="5" fill="rgba(255,255,255,0.32)" />
    <circle cx="52" cy="32" r="3.5" fill="rgba(255,255,255,0.25)" />
    <circle cx="50" cy="52" r="5.5" fill="rgba(29,78,216,0.35)" />
    <circle cx="33" cy="41" r="2.4" fill="#0f172a" />
    <circle cx="47" cy="41" r="2.4" fill="#0f172a" />
    <path
      d="M35 47 Q40 52 45 47"
      stroke="#0f172a"
      stroke-width="2.2"
      fill="none"
      stroke-linecap="round"
    />
    <circle cx="64" cy="20" r="3.5" fill="#fde047" />
  </svg>

  <svg
    v-else-if="difficulty === 'medium'"
    viewBox="0 0 80 80"
    width="64"
    height="64"
    aria-hidden="true"
  >
    <defs>
      <radialGradient :id="`pMed-${uid}`" cx="30%" cy="28%" r="72%">
        <stop offset="0%" stop-color="#fef08a" />
        <stop offset="52%" stop-color="#fb923c" />
        <stop offset="100%" stop-color="#c2410c" />
      </radialGradient>
    </defs>
    <circle cx="40" cy="40" r="25" :fill="`url(#pMed-${uid})`" />
    <path d="M18 33 Q40 28 62 34" stroke="rgba(255,255,255,0.28)" stroke-width="4" fill="none" />
    <path d="M17 48 Q40 54 63 47" stroke="rgba(154,52,18,0.32)" stroke-width="4" fill="none" />
    <circle cx="33" cy="40" r="2.5" fill="#431407" />
    <circle cx="47" cy="40" r="2.5" fill="#431407" />
    <path
      d="M36 46 Q40 49 44 46"
      stroke="#431407"
      stroke-width="2.3"
      fill="none"
      stroke-linecap="round"
    />
  </svg>

  <svg
    v-else-if="difficulty === 'hard'"
    viewBox="0 0 80 80"
    width="64"
    height="64"
    aria-hidden="true"
  >
    <defs>
      <radialGradient :id="`pHard-${uid}`" cx="32%" cy="28%" r="70%">
        <stop offset="0%" stop-color="#fbcfe8" />
        <stop offset="52%" stop-color="#f472b6" />
        <stop offset="100%" stop-color="#9d174d" />
      </radialGradient>
    </defs>
    <ellipse
      cx="40"
      cy="42"
      rx="35"
      ry="11"
      fill="none"
      stroke="#fde047"
      stroke-width="4.5"
      transform="rotate(-18 40 42)"
    />
    <circle cx="40" cy="40" r="21" :fill="`url(#pHard-${uid})`" />
    <path
      d="M11 50 Q40 60 69 34"
      fill="none"
      stroke="#fde047"
      stroke-width="4.5"
      stroke-linecap="round"
    />
    <circle cx="34" cy="38" r="2.3" fill="#500724" />
    <circle cx="46" cy="38" r="2.3" fill="#500724" />
    <path
      d="M36 44 Q40 47 44 44"
      stroke="#500724"
      stroke-width="2.2"
      fill="none"
      stroke-linecap="round"
    />
  </svg>

  <svg v-else viewBox="0 0 80 80" width="64" height="64" aria-hidden="true">
    <defs>
      <radialGradient :id="`pProHalo-${uid}`" cx="50%" cy="50%" r="50%">
        <stop offset="35%" stop-color="#090d24" />
        <stop offset="68%" stop-color="#7c3aed" />
        <stop offset="88%" stop-color="#38bdf8" />
        <stop offset="100%" stop-color="rgba(56,189,248,0)" />
      </radialGradient>
    </defs>
    <circle cx="40" cy="40" r="34" :fill="`url(#pProHalo-${uid})`" />
    <ellipse
      cx="40"
      cy="40"
      rx="34"
      ry="10"
      fill="none"
      stroke="#c4b5fd"
      stroke-width="3"
      transform="rotate(-20 40 40)"
    />
    <circle cx="40" cy="40" r="16" fill="#0b0f29" stroke="#a78bfa" stroke-width="2.5" />
    <circle cx="35" cy="38" r="2.4" fill="#fde047" />
    <circle cx="45" cy="38" r="2.4" fill="#fde047" />
    <path
      d="M36 44 Q40 47 44 44"
      stroke="#38bdf8"
      stroke-width="2"
      fill="none"
      stroke-linecap="round"
    />
  </svg>
</template>
