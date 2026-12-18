<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useMath24Store } from '@/stores/useMath24Store';

const math24 = useMath24Store();
const visible = ref(false);
let ticking = false;

function updateVisibility(): void {
  visible.value = window.scrollY > 420;
  ticking = false;
}

function handleScroll(): void {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(updateVisibility);
}

function scrollToTop(): void {
  const reducedMotion = math24.settings.reducedMotion || document.body.classList.contains('reduced-motion');
  window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
}

onMounted(() => {
  updateVisibility();
  window.addEventListener('scroll', handleScroll, { passive: true });
});

onBeforeUnmount(() => {
  window.removeEventListener('scroll', handleScroll);
});
</script>

<template>
  <Transition name="back-to-top">
    <button
      v-if="visible"
      class="back-to-top"
      type="button"
      aria-label="返回顶部"
      title="返回顶部"
      @click="scrollToTop"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.4"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <polyline points="6 14 12 8 18 14" />
        <line x1="12" y1="8" x2="12" y2="20" />
      </svg>
    </button>
  </Transition>
</template>

<style scoped>
.back-to-top {
  position: fixed;
  right: max(18px, env(safe-area-inset-right, 0px));
  bottom: calc(22px + env(safe-area-inset-bottom, 0px));
  z-index: 58;
  width: 46px;
  height: 46px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--ss-radius-pill);
  color: #ffffff;
  background: #4f46e5;
  border: 1px solid rgba(255, 255, 255, 0.22);
  box-shadow: var(--shadow-flat);
}

.back-to-top svg {
  width: 22px;
  height: 22px;
}

.back-to-top:hover {
  background: #4338ca;
  box-shadow: var(--shadow-flat-hover);
}

.back-to-top:active {
  transform: scale(0.96);
}

.back-to-top-enter-active,
.back-to-top-leave-active {
  transition:
    opacity 200ms ease,
    transform 200ms ease;
}

.back-to-top-enter-from,
.back-to-top-leave-to {
  opacity: 0;
  transform: translateY(10px) scale(0.94);
}

body.eye-care-mode .back-to-top {
  color: #1f2e24;
  background: rgba(232, 241, 226, 0.96);
  border-color: rgba(47, 133, 90, 0.45);
  box-shadow: var(--shadow-flat);
}

body.reduced-motion .back-to-top,
body.reduced-motion .back-to-top:hover {
  transition: none;
  transform: none;
}

@media (max-width: 640px) {
  .back-to-top {
    right: max(14px, env(safe-area-inset-right, 0px));
    bottom: calc(16px + env(safe-area-inset-bottom, 0px));
    width: 42px;
    height: 42px;
  }

  .back-to-top svg {
    width: 20px;
    height: 20px;
  }
}
</style>
