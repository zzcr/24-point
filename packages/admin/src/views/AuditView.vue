<script setup lang="ts">
import { computed, h, onMounted, ref } from 'vue';
import { NButton, NCard, NDataTable, NSelect, NSpace, NTag, useMessage, type DataTableColumns } from 'naive-ui';
import type { AuditEntry } from '@starsprout/shared';
import { adminApi } from '../api/admin';

const message = useMessage();
const loading = ref(false);
const entries = ref<AuditEntry[]>([]);
const actionFilter = ref<string>('all');

const actionOptions = [
  { label: '全部操作', value: 'all' },
  { label: '新建题目 (create)', value: 'create' },
  { label: '更新题目 (update)', value: 'update' },
  { label: '删除题目 (delete)', value: 'delete' },
  { label: '批量导入 (batch_import)', value: 'batch_import' },
  { label: '学科配置 (subject_update)', value: 'subject_update' },
  { label: '模块配置 (module_update)', value: 'module_update' },
  { label: '登录 (login)', value: 'login' },
  { label: '种子导入 (seed)', value: 'seed' },
];

const filtered = computed(() =>
  actionFilter.value === 'all' ? entries.value : entries.value.filter((e) => e.action === actionFilter.value),
);

const columns: DataTableColumns<AuditEntry> = [
  { title: 'ID', key: 'id', width: 70 },
  {
    title: '动作',
    key: 'action',
    width: 130,
    render: (row) => h(NTag, { size: 'small', bordered: false, type: 'info' }, { default: () => row.action }),
  },
  {
    title: '题库',
    key: 'bank',
    width: 110,
    render: (row) => row.bank ?? '—',
  },
  { title: '详情', key: 'detail' },
  {
    title: '时间',
    key: 'createdAt',
    width: 190,
    render: (row) => new Date(row.createdAt).toLocaleString(),
  },
];

async function load() {
  loading.value = true;
  try {
    entries.value = await adminApi.loadAudit();
  } catch {
    message.error('加载审计日志失败');
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  void load();
});
</script>

<template>
  <NCard title="操作审计日志">
    <template #header-extra>
      <NSpace :size="10">
        <NSelect v-model:value="actionFilter" :options="actionOptions" style="width: 210px" />
        <NButton @click="load">刷新</NButton>
      </NSpace>
    </template>
    <NDataTable
      :columns="columns"
      :data="filtered"
      :loading="loading"
      :row-key="(row: AuditEntry) => row.id"
      :pagination="{ pageSize: 15 }"
      :scroll-x="720"
    />
  </NCard>
</template>
