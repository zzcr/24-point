<script setup lang="ts">
import { NButton, NSpace, NTag, NText } from 'naive-ui';
import ThemeControls from './ThemeControls.vue';

defineProps<{ loggedIn: boolean; version: number }>();
defineEmits<{ audit: []; logout: [] }>();
</script>

<template>
  <header class="topbar">
    <NText tag="h1" class="title">星芽探知馆 · 管理后台</NText>
    <NSpace align="center" :size="8" wrap>
      <NTag v-if="loggedIn" type="primary" :bordered="false" size="large">
        内容版本 v{{ version }}
      </NTag>
      <ThemeControls />
      <template v-if="loggedIn">
        <NButton @click="$emit('audit')">审计日志</NButton>
        <NButton @click="$emit('logout')">退出登录</NButton>
      </template>
    </NSpace>
  </header>
</template>

<style scoped>
.topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 20px;
}
.title {
  font-size: 20px;
  font-weight: 800;
  margin: 0;
}
</style>
