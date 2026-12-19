<script setup lang="ts">
import { ref, watch } from 'vue';
import { NDataTable, NDrawer, NDrawerContent, useMessage, type DataTableColumns } from 'naive-ui';
import type { AuditEntry } from '@starsprout/shared';
import { adminApi } from '../api/admin';

const props = defineProps<{ show: boolean }>();
const emit = defineEmits<{ 'update:show': [boolean] }>();
const message = useMessage();
const entries = ref<AuditEntry[]>([]);
const loading = ref(false);

const columns: DataTableColumns<AuditEntry> = [
  {
    title: '时间',
    key: 'createdAt',
    width: 170,
    render: (row) => row.createdAt.slice(0, 19).replace('T', ' '),
  },
  { title: '详情', key: 'detail' },
];

watch(
  () => props.show,
  async (show) => {
    if (!show) return;
    loading.value = true;
    try {
      entries.value = await adminApi.loadAudit();
    } catch {
      message.error('审计日志加载失败');
    } finally {
      loading.value = false;
    }
  },
);
</script>

<template>
  <NDrawer :show="show" :width="560" @update:show="(v: boolean) => emit('update:show', v)">
    <NDrawerContent title="审计日志" closable>
      <NDataTable
        :columns="columns"
        :data="entries"
        :loading="loading"
        :row-key="(row: AuditEntry) => row.id"
        :pagination="{ pageSize: 10 }"
      />
    </NDrawerContent>
  </NDrawer>
</template>
