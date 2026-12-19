<script setup lang="ts">
import { NConfigProvider, NDialogProvider, NGlobalStyle, NMessageProvider } from 'naive-ui';
import AdminShell from './components/AdminShell.vue';
import { useAdminTheme } from './theme';

const { naiveTheme, overrides, cssVars } = useAdminTheme();
</script>

<template>
  <NConfigProvider :theme="naiveTheme" :theme-overrides="overrides">
    <NGlobalStyle />
    <NMessageProvider>
      <NDialogProvider>
        <div class="admin-root" :style="cssVars">
          <AdminShell />
        </div>
      </NDialogProvider>
    </NMessageProvider>
  </NConfigProvider>
</template>

<style scoped>
.admin-root {
  min-height: 100vh;
  background: var(--admin-bg);
  color: var(--admin-text);
  font-variant-numeric: tabular-nums;
}
</style>
