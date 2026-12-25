<script setup lang="ts">
import { computed, onMounted } from 'vue';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import {
  downloadOfflinePack,
  offlinePackState,
  refreshOfflinePackState,
} from '@/infrastructure/pwa/offlinePack';

onMounted(() => {
  void refreshOfflinePackState();
});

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
.offline-pack-bar span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--accent-cyan);
  transition: width 200ms ease;
}
</style>
