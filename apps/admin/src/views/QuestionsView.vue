<script setup lang="ts">
import { h, onMounted, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NInput,
  NPopconfirm,
  NSelect,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  NText,
  useMessage,
  type DataTableColumns,
} from 'naive-ui';
import {
  BANK_IDS,
  BANK_LABELS,
  type BankId,
  type QuizQuestion,
  type QuizQuestionInput,
} from '@starsprout/shared';
import QuestionEditor from '../components/QuestionEditor.vue';
import { useQuestionsStore, type TierFilter } from '../stores/questions';

const store = useQuestionsStore();
const message = useMessage();
const editorShow = ref(false);
const editing = ref<QuizQuestion | null>(null);

const TIER_LABELS: Record<QuizQuestion['tier'], string> = {
  starter: '入门',
  medium: '进阶',
  master: '大师',
};
const tierFilterOptions: { label: string; value: TierFilter }[] = [
  { label: '全部难度', value: 'all' },
  { label: '入门', value: 'starter' },
  { label: '进阶', value: 'medium' },
  { label: '大师', value: 'master' },
];

function startCreate() {
  editing.value = null;
  editorShow.value = true;
}
function startEdit(q: QuizQuestion) {
  editing.value = q;
  editorShow.value = true;
}
async function save(input: QuizQuestionInput, target: QuizQuestion | null) {
  try {
    if (target) {
      await store.update(target.id, input);
      message.success('题目已更新，自部署前端刷新即可见');
    } else {
      await store.create(input);
      message.success('题目已新建');
    }
    editorShow.value = false;
  } catch {
    message.error('保存失败，请检查字段是否完整');
  }
}
async function remove(q: QuizQuestion) {
  try {
    await store.remove(q.id);
    message.success('题目已删除');
  } catch {
    message.error('删除失败');
  }
}

const columns: DataTableColumns<QuizQuestion> = [
  {
    title: '难度',
    key: 'tier',
    width: 90,
    render: (row) => h(NTag, { bordered: false }, { default: () => TIER_LABELS[row.tier] }),
  },
  { title: '题干', key: 'prompt', ellipsis: { tooltip: true } },
  { title: 'ID', key: 'id', width: 180, ellipsis: { tooltip: true } },
  {
    title: '操作',
    key: 'actions',
    width: 190,
    render: (row) =>
      h(NSpace, { size: 8 }, () => [
        h(NButton, { onClick: () => startEdit(row) }, { default: () => '编辑' }),
        h(
          NPopconfirm,
          { onPositiveClick: () => remove(row), positiveText: '确定删除', negativeText: '取消' },
          {
            trigger: () => h(NButton, { type: 'error', ghost: true }, { default: () => '删除' }),
            default: () => `确定删除这道题吗？${row.prompt}`,
          },
        ),
      ]),
  },
];

onMounted(() => {
  void store.load();
});
</script>

<template>
  <NCard>
    <NTabs
      :value="store.bank.value"
      type="line"
      size="large"
      @update:value="(v: BankId) => store.switchBank(v)"
    >
      <NTabPane v-for="id in BANK_IDS" :key="id" :name="id"><template #tab>{{ BANK_LABELS[id] }}</template></NTabPane>
    </NTabs>
    <NSpace align="center" :size="12" wrap class="toolbar">
      <NText depth="3">共 {{ store.questions.value.length }} 题</NText>
      <NSelect
        :value="store.tierFilter.value"
        :options="tierFilterOptions"
        aria-label="难度筛选"
        class="tier-filter"
        @update:value="(v: TierFilter) => (store.tierFilter.value = v)"
      />
      <NInput
        :value="store.search.value"
        clearable
        placeholder="搜索题干或 ID"
        class="search"
        @update:value="(v: string) => (store.search.value = v)"
      />
      <NButton type="primary" class="create" @click="startCreate">新建题目</NButton>
    </NSpace>
    <NDataTable
      :columns="columns"
      :data="store.filtered.value"
      :loading="store.loading.value"
      :row-key="(row: QuizQuestion) => row.id"
      :pagination="{ pageSize: 10, showSizePicker: true, pageSizes: [10, 20, 50] }"
      :scroll-x="760"
    />
  </NCard>
  <QuestionEditor v-model:show="editorShow" :editing="editing" @save="save" />
</template>

<style scoped>
.toolbar {
  margin: 8px 0 16px;
}
.tier-filter {
  width: 140px;
}
.search {
  width: 260px;
}
.create {
  margin-left: auto;
}
</style>
