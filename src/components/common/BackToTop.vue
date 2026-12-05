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
  const reducedMotion =
    math24.settings.reducedMotion || document.body.classList.contains('reduced-motion');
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
  border-radius: var(--radius-pill);
  color: #ffffff;
  background: linear-gradient(135deg, rgba(56, 189, 248, 0.94), rgba(99, 102, 241, 0.96));
  border: 1.5px solid rgba(255, 255, 255, 0.38);
  box-shadow: 0 8px 24px rgba(5, 8, 28, 0.42), 0 0 18px rgba(56, 189, 248, 0.28);
  backdrop-filter: blur(12px);
}

.back-to-top svg {
  width: 22px;
  height: 22px;
}

.back-to-top:hover {
  transform: translateY(-2px);
  box-shadow: 0 12px 28px rgba(5, 8, 28, 0.46), 0 0 22px rgba(56, 189, 248, 0.36);
}

.back-to-top:active {
  transform: translateY(1px) scale(0.96);
}

.back-to-top-enter-active,
.back-to-top-leave-active {
  transition: opacity 200ms ease, transform 200ms ease;
}

.back-to-top-enter-from,
.back-to-top-leave-to {
  opacity: 0;
  transform: translateY(10px) scale(0.94);
}

:global(body.eye-care-mode) .back-to-top {
  color: #1f2e24;
  background: linear-gradient(135deg, rgba(248, 250, 241, 0.96), rgba(213, 229, 205, 0.96));
  border-color: rgba(47, 133, 90, 0.45);
  box-shadow: 0 8px 22px rgba(45, 72, 52, 0.16);
}

:global(body.reduced-motion) .back-to-top,
:global(body.reduced-motion) .back-to-top:hover {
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
