<script setup lang="ts">
import { computed, h, onMounted, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NInput,
  NModal,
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
  BANK_LABELS,
  GRADE_BAND_LABELS,
  QuizQuestionInputSchema,
  SUBJECT_LABELS,
  type BankId,
  type GradeBand,
  type QuizQuestion,
  type QuizQuestionInput,
  type SubjectCode,
} from '@starsprout/shared';
import QuestionEditor from '../components/QuestionEditor.vue';
import {
  SUBJECT_BANKS,
  useQuestionsStore,
  type GradeBandFilter,
  type StatusFilter,
  type TierFilter,
} from '../stores/questions';

const store = useQuestionsStore();
const message = useMessage();
const editorShow = ref(false);
const editing = ref<QuizQuestion | null>(null);
const importShow = ref(false);
const importJsonText = ref('');

const QUIZ_SUBJECTS: Exclude<SubjectCode, 'math'>[] = [
  'geography',
  'chinese',
  'english',
  'history',
  'chemistry',
  'biology',
];

const currentSubjectBanks = computed(() => SUBJECT_BANKS[store.subject.value]);

const TIER_LABELS: Record<QuizQuestion['tier'], string> = {
  starter: '启蒙入门',
  medium: '能力进阶',
  master: '挑战拓展',
};

const BAND_SHORT: Record<GradeBand, string> = {
  low: '低段',
  mid: '中段',
  high: '高段',
  junior: '初中',
};

const tierFilterOptions: { label: string; value: TierFilter }[] = [
  { label: '全部难度', value: 'all' },
  { label: '启蒙入门', value: 'starter' },
  { label: '能力进阶', value: 'medium' },
  { label: '挑战拓展', value: 'master' },
];

const gradeBandFilterOptions: { label: string; value: GradeBandFilter }[] = [
  { label: '全部学段', value: 'all' },
  { label: GRADE_BAND_LABELS.low, value: 'low' },
  { label: GRADE_BAND_LABELS.mid, value: 'mid' },
  { label: GRADE_BAND_LABELS.high, value: 'high' },
  { label: GRADE_BAND_LABELS.junior, value: 'junior' },
];

const statusFilterOptions: { label: string; value: StatusFilter }[] = [
  { label: '全部状态', value: 'all' },
  { label: '已发布', value: 'published' },
  { label: '草稿', value: 'draft' },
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

async function handleBatchImport() {
  try {
    const raw = JSON.parse(importJsonText.value);
    if (!Array.isArray(raw) || raw.length === 0) {
      message.warning('请输入非空的 JSON 题目数组');
      return;
    }
    const parsed = raw.map((item) => QuizQuestionInputSchema.parse(item));
    await store.batchImport(parsed);
    message.success(`成功导入 ${parsed.length} 道题目`);
    importShow.value = false;
    importJsonText.value = '';
  } catch {
    message.error('JSON 格式或字段不符合题目契约，请检查后重试');
  }
}

function exportJson() {
  const blob = new Blob([JSON.stringify(store.filtered.value, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `starsprout-${store.bank.value}-questions.json`;
  a.click();
  URL.revokeObjectURL(url);
}

const columns: DataTableColumns<QuizQuestion> = [
  {
    title: '状态',
    key: 'status',
    width: 84,
    render: (row) =>
      h(
        NTag,
        { bordered: false, size: 'small', type: (row.status ?? 'published') === 'published' ? 'success' : 'warning' },
        { default: () => ((row.status ?? 'published') === 'published' ? '已发布' : '草稿') },
      ),
  },
  {
    title: '难度',
    key: 'tier',
    width: 96,
    render: (row) => h(NTag, { bordered: false, size: 'small' }, { default: () => TIER_LABELS[row.tier] }),
  },
  {
    title: '适用学段',
    key: 'gradeBands',
    width: 150,
    render: (row) =>
      h(NSpace, { size: 4, wrap: true }, () =>
        (row.gradeBands ?? []).map((b) =>
          h(NTag, { size: 'tiny', bordered: false, type: 'info' }, { default: () => BAND_SHORT[b] }),
        ),
      ),
  },
  { title: '题干', key: 'prompt', ellipsis: { tooltip: true } },
  { title: 'ID', key: 'id', width: 150, ellipsis: { tooltip: true } },
  {
    title: '操作',
    key: 'actions',
    width: 156,
    render: (row) =>
      h(NSpace, { size: 8 }, () => [
        h(NButton, { size: 'small', onClick: () => startEdit(row) }, { default: () => '编辑' }),
        h(
          NPopconfirm,
          { onPositiveClick: () => remove(row), positiveText: '确定删除', negativeText: '取消' },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error', ghost: true }, { default: () => '删除' }),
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
    <!-- 一级：学科分类 Tabs -->
    <NTabs
      :value="store.subject.value"
      type="line"
      size="large"
      @update:value="(v: Exclude<SubjectCode, 'math'>) => store.switchSubject(v)"
    >
      <NTabPane v-for="sub in QUIZ_SUBJECTS" :key="sub" :name="sub">
        <template #tab>{{ SUBJECT_LABELS[sub] }}</template>
      </NTabPane>
    </NTabs>

    <!-- 二级：学科下属题库模块切换（如地理：地球课堂 / 世界之最 / 宇宙科普） -->
    <NSpace v-if="currentSubjectBanks.length > 1" :size="8" class="sub-bank-bar">
      <NButton
        v-for="id in currentSubjectBanks"
        :key="id"
        size="small"
        :type="store.bank.value === id ? 'primary' : 'default'"
        :secondary="store.bank.value !== id"
        @click="store.switchBank(id as BankId)"
      >
        {{ BANK_LABELS[id] }}
      </NButton>
    </NSpace>

    <!-- 五维筛选 + 批量工具栏 -->
    <NSpace align="center" :size="10" wrap class="toolbar">
      <NText depth="3">筛选 {{ store.filtered.value.length }} / 共 {{ store.questions.value.length }} 题</NText>
      <NSelect
        :value="store.tierFilter.value"
        :options="tierFilterOptions"
        aria-label="难度筛选"
        class="filter-select"
        @update:value="(v: TierFilter) => (store.tierFilter.value = v)"
      />
      <NSelect
        :value="store.gradeBandFilter.value"
        :options="gradeBandFilterOptions"
        aria-label="学段筛选"
        class="filter-select-wide"
        @update:value="(v: GradeBandFilter) => (store.gradeBandFilter.value = v)"
      />
      <NSelect
        :value="store.statusFilter.value"
        :options="statusFilterOptions"
        aria-label="状态筛选"
        class="filter-select"
        @update:value="(v: StatusFilter) => (store.statusFilter.value = v)"
      />
      <NInput
        :value="store.search.value"
        clearable
        placeholder="搜索题干 / 题型 / ID"
        class="search"
        @update:value="(v: string) => (store.search.value = v)"
      />
      <NSpace :size="8" class="right-actions">
        <NButton @click="importShow = true">批量导入</NButton>
        <NButton @click="exportJson">导出 JSON</NButton>
        <NButton type="primary" @click="startCreate">新建题目</NButton>
      </NSpace>
    </NSpace>

    <NDataTable
      :columns="columns"
      :data="store.filtered.value"
      :loading="store.loading.value"
      :row-key="(row: QuizQuestion) => row.id"
      :pagination="{ pageSize: 10, showSizePicker: true, pageSizes: [10, 20, 50] }"
      :scroll-x="920"
    />
  </NCard>

  <QuestionEditor v-model:show="editorShow" :editing="editing" @save="save" />

  <NModal
    v-model:show="importShow"
    preset="card"
    :title="`批量导入到「${BANK_LABELS[store.bank.value]}」`"
    style="width: min(680px, calc(100vw - 32px))"
  >
    <NText depth="3" style="display: block; margin-bottom: 8px; font-size: 12px">
      请粘贴 JSON 数组，每项需包含 tier、kind、prompt、options（4
      项）、correctIndex（0-3）、hint、explanation、gradeBands、status。
    </NText>
    <NInput
      v-model:value="importJsonText"
      type="textarea"
      :autosize="{ minRows: 8, maxRows: 16 }"
      placeholder='[{"tier":"starter","kind":"word","prompt":"示例题干","options":["A","B","C","D"],"correctIndex":0,"hint":"提示","explanation":"解析","gradeBands":["low","mid"],"status":"published"}]'
    />
    <template #footer>
      <NSpace justify="end">
        <NButton @click="importShow = false">取消</NButton>
        <NButton type="primary" @click="handleBatchImport">校验并导入</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.sub-bank-bar {
  margin: 12px 0 4px;
}
.toolbar {
  margin: 12px 0 16px;
}
.filter-select {
  width: 124px;
}
.filter-select-wide {
  width: 170px;
}
.search {
  width: 220px;
}
.right-actions {
  margin-left: auto;
}
</style>
