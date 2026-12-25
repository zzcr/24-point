<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import {
  downloadOfflinePack,
  offlinePackState,
  refreshOfflinePackState,
} from '@/infrastructure/pwa/offlinePack';

const IOS_GUIDE_KEY = 'starsprout.pwa.iosGuide.dismissed.v1';
const showIosGuide = ref(false);
onMounted(() => {
  void refreshOfflinePackState();
  // iOS Safari 无元素级持久保证：引导添加到主屏幕提升离线可靠性，可关闭不常现。
  const ua = navigator.userAgent;
  const isIos = /iPhone|iPad|iPod/.test(ua);
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  let dismissed = false;
  try {
    dismissed = localStorage.getItem(IOS_GUIDE_KEY) === '1';
  } catch { /* 存储不可用静默 */ }
  showIosGuide.value = isIos && !standalone && !dismissed;
});
function dismissIosGuide(): void {
  showIosGuide.value = false;
  try {
    localStorage.setItem(IOS_GUIDE_KEY, '1');
  } catch { /* 静默 */ }
}

const statusText = computed(() => {
  const s = offlinePackState;
  if (s.status === 'unsupported') return '当前浏览器不支持离线包';
  if (s.status === 'downloading') return `正在下载离线包 ${s.done}/${s.total}，下完断网也能玩`;
  if (s.status === 'ready') return `离线包已就绪（${s.total} 个文件），断网也能玩`;
  if (s.total > 0) return `已下载 ${s.done}/${s.total}，空闲时会自动补齐`;
  return '空闲时自动下载约 2.3MB，之后断网也能玩';
});

const percent = computed(() =>
  offlinePackState.total > 0 ? Math.round((offlinePackState.done / offlinePackState.total) * 100) : 0,
);
</script>

<template>
  <div class="toggle-row" data-offline-pack>
    <div>
      <div class="modal-setting-title">
        <ControlIconSvg name="sparkle" :size="16" />
        离线包
      </div>
      <div style="font-size: var(--ss-font-size-sm); color: var(--text-muted)">{{ statusText }}</div>
      <div
        v-if="offlinePackState.status === 'downloading' || percent > 0"
        class="offline-pack-bar"
        role="progressbar"
        :aria-valuenow="percent"
        aria-valuemin="0"
        aria-valuemax="100"
        aria-label="离线包下载进度"
      >
        <span :style="{ width: `${percent}%` }" />
      </div>
    </div>
    <div v-if="showIosGuide" class="offline-ios-guide">
      <span>在 Safari 点分享 →「添加到主屏幕」，离线更可靠。</span>
      <button type="button" class="offline-ios-close" aria-label="关闭引导" @click="dismissIosGuide">×</button>
    </div>
    <button
      type="button"
      class="nav-pill"
      :disabled="offlinePackState.status === 'downloading' || offlinePackState.status === 'ready'"
      @click="downloadOfflinePack()"
    >
      {{ offlinePackState.status === 'ready' ? '已就绪' : '立即下载' }}
    </button>
  </div>
</template>

<style scoped>
.offline-pack-bar {
  margin-top: var(--ss-space-2);
  height: 6px;
  border-radius: var(--ss-radius-pill);
  background: var(--surface-card-inset);
  overflow: hidden;
  max-width: 240px;
}
.offline-ios-guide {
  display: flex;
  align-items: center;
  gap: var(--ss-space-2);
  font-size: var(--ss-font-size-sm);
  color: var(--text-muted);
}
.offline-ios-close {
  min-width: 44px;
  min-height: 44px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
}
.offline-pack-bar span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--accent-cyan);
  transition: width 200ms ease;
}
</style>
