<script setup lang="ts">
import { NButton, NSelect, NSpace } from 'naive-ui';
import { BRANDS, BRAND_IDS, type BrandId } from '../theme';
import { useThemeStore } from '../stores/theme';

const theme = useThemeStore();
const brandOptions = BRAND_IDS.map((id) => ({ label: BRANDS[id].label, value: id }));
</script>

<template>
  <NSpace align="center" :size="8">
    <NSelect
      :value="theme.brand.value"
      :options="brandOptions"
      aria-label="品牌色"
      style="width: 120px"
      @update:value="(v: BrandId) => theme.setBrand(v)"
    />
    <NButton @click="theme.toggleMode">
      {{ theme.mode.value === 'dark' ? '切换浅色' : '切换深色' }}
    </NButton>
  </NSpace>
</template>
