<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NInput,
  NInputNumber,
  NModal,
  NSpace,
  NSpin,
  NSwitch,
  NTag,
  NText,
  useMessage,
} from 'naive-ui';
import {
  GRADE_BANDS,
  GRADE_BAND_LABELS,
  gradeShortLabel,
  type GradeBand,
  type ModuleMeta,
  type SubjectWithModules,
} from '@starsprout/shared';
import { adminApi } from '../api/admin';

const message = useMessage();
const loading = ref(false);
const subjects = ref<SubjectWithModules[]>([]);

const subjectModalShow = ref(false);
const editingSubject = ref<SubjectWithModules | null>(null);
const subjectForm = reactive({
  name: '',
  description: '',
  sortOrder: 1,
  enabled: true,
  gradeMin: 1,
  gradeMax: 9,
});

const moduleModalShow = ref(false);
const editingModule = ref<ModuleMeta | null>(null);
const moduleForm = reactive({
  name: '',
  description: '',
  sortOrder: 1,
  enabled: true,
  gradeBands: ['low', 'mid', 'high', 'junior'] as GradeBand[],
});

async function load() {
  loading.value = true;
  try {
    const res = await adminApi.loadTaxonomy();
    subjects.value = res.subjects;
  } catch {
    message.error('加载学科结构失败');
  } finally {
    loading.value = false;
  }
}

function openSubjectEdit(sub: SubjectWithModules) {
  editingSubject.value = sub;
  subjectForm.name = sub.name;
  subjectForm.description = sub.description;
  subjectForm.sortOrder = sub.sortOrder;
  subjectForm.enabled = sub.enabled;
  subjectForm.gradeMin = sub.gradeMin;
  subjectForm.gradeMax = sub.gradeMax;
  subjectModalShow.value = true;
}

async function saveSubject() {
  if (!editingSubject.value) return;
  try {
    await adminApi.updateSubject(editingSubject.value.code, {
      name: subjectForm.name,
      description: subjectForm.description,
      sortOrder: subjectForm.sortOrder,
      enabled: subjectForm.enabled,
      gradeMin: subjectForm.gradeMin,
      gradeMax: subjectForm.gradeMax,
    });
    message.success(`学科「${subjectForm.name}」配置已更新`);
    subjectModalShow.value = false;
    await load();
  } catch {
    message.error('保存失败，请检查年级范围与字段');
  }
}

function openModuleEdit(mod: ModuleMeta) {
  editingModule.value = mod;
  moduleForm.name = mod.name;
  moduleForm.description = mod.description;
  moduleForm.sortOrder = mod.sortOrder;
  moduleForm.enabled = mod.enabled;
  moduleForm.gradeBands = [...mod.gradeBands];
  moduleModalShow.value = true;
}

async function saveModule() {
  if (!editingModule.value) return;
  if (moduleForm.gradeBands.length === 0) {
    message.warning('请至少勾选一个适用学段');
    return;
  }
  try {
    await adminApi.updateModule(editingModule.value.code, {
      name: moduleForm.name,
      description: moduleForm.description,
      sortOrder: moduleForm.sortOrder,
      enabled: moduleForm.enabled,
      gradeBands: moduleForm.gradeBands,
    });
    message.success(`模块「${moduleForm.name}」配置已更新`);
    moduleModalShow.value = false;
    await load();
  } catch {
    message.error('保存模块配置失败');
  }
}

onMounted(() => {
  void load();
});
</script>

<template>
  <NSpin :show="loading">
    <div class="taxonomy-page">
      <NSpace justify="space-between" align="center" class="page-head">
        <div>
          <NText strong style="font-size: 16px">学科与子模块层级配置</NText>
          <NText depth="3" style="display: block; font-size: 12px; margin-top: 2px">
            修改学科适用年级、启停状态或排序后，自部署前台刷新立即按新配置渲染。
          </NText>
        </div>
        <NButton @click="load">刷新目录</NButton>
      </NSpace>

      <NGrid cols="1 l:2" responsive="screen" :x-gap="16" :y-gap="16">
        <NGridItem v-for="sub in subjects" :key="sub.code">
          <NCard size="small">
            <template #header>
              <NSpace align="center" :size="8">
                <span>{{ sub.name }}</span>
                <NTag size="small" :bordered="false" type="info">{{ sub.code }}</NTag>
                <NTag size="small" :bordered="false" :type="sub.enabled ? 'success' : 'default'">
                  {{ sub.enabled ? '已启用' : '已停用' }}
                </NTag>
              </NSpace>
            </template>
            <template #header-extra>
              <NButton size="small" @click="openSubjectEdit(sub)">编辑学科</NButton>
            </template>

            <NText depth="2" style="display: block; margin-bottom: 8px">{{ sub.description }}</NText>
            <NSpace :size="8" style="margin-bottom: 12px">
              <NTag size="small" :bordered="false">
                适用年级：{{ gradeShortLabel(sub.gradeMin) }} ~ {{ gradeShortLabel(sub.gradeMax) }}
              </NTag>
              <NTag size="small" :bordered="false">排序：{{ sub.sortOrder }}</NTag>
              <NTag size="small" :bordered="false">题量：{{ sub.questionCount }} 题</NTag>
            </NSpace>

            <div class="module-list">
              <div v-for="mod in sub.modules" :key="mod.code" class="module-row">
                <div class="module-info">
                  <NSpace align="center" :size="6">
                    <strong>{{ mod.name }}</strong>
                    <NTag size="tiny" :bordered="false">{{ mod.kind }}</NTag>
                    <NTag v-if="!mod.enabled" size="tiny" type="warning" :bordered="false">停用</NTag>
                  </NSpace>
                  <NText depth="3" class="module-desc">{{ mod.description }}（路由：{{ mod.routePath }}）</NText>
                </div>
                <NButton size="tiny" secondary @click="openModuleEdit(mod)">配置</NButton>
              </div>
            </div>
          </NCard>
        </NGridItem>
      </NGrid>
    </div>
  </NSpin>

  <!-- 学科编辑弹窗 -->
  <NModal
    v-model:show="subjectModalShow"
    preset="card"
    title="编辑学科配置"
    style="width: min(540px, calc(100vw - 32px))"
  >
    <NForm label-placement="top">
      <NFormItem label="学科名称">
        <NInput v-model:value="subjectForm.name" />
      </NFormItem>
      <NFormItem label="学科简介">
        <NInput v-model:value="subjectForm.description" type="textarea" :autosize="{ minRows: 2 }" />
      </NFormItem>
      <NGrid :cols="3" :x-gap="12">
        <NGridItem>
          <NFormItem label="最低年级 (1-9)">
            <NInputNumber v-model:value="subjectForm.gradeMin" :min="1" :max="9" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="最高年级 (1-9)">
            <NInputNumber v-model:value="subjectForm.gradeMax" :min="1" :max="9" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="展示排序">
            <NInputNumber v-model:value="subjectForm.sortOrder" :min="0" :max="99" />
          </NFormItem>
        </NGridItem>
      </NGrid>
      <NFormItem label="启用状态">
        <NSwitch v-model:value="subjectForm.enabled" />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="subjectModalShow = false">取消</NButton>
        <NButton type="primary" @click="saveSubject">保存</NButton>
      </NSpace>
    </template>
  </NModal>

  <!-- 模块编辑弹窗 -->
  <NModal
    v-model:show="moduleModalShow"
    preset="card"
    title="编辑模块配置"
    style="width: min(560px, calc(100vw - 32px))"
  >
    <NForm label-placement="top">
      <NFormItem label="模块名称">
        <NInput v-model:value="moduleForm.name" />
      </NFormItem>
      <NFormItem label="模块描述">
        <NInput v-model:value="moduleForm.description" type="textarea" :autosize="{ minRows: 2 }" />
      </NFormItem>
      <NFormItem label="适用学段">
        <NCheckboxGroup v-model:value="moduleForm.gradeBands">
          <NSpace :size="12" wrap>
            <NCheckbox v-for="band in GRADE_BANDS" :key="band" :value="band" :label="GRADE_BAND_LABELS[band]" />
          </NSpace>
        </NCheckboxGroup>
      </NFormItem>
      <NGrid :cols="2" :x-gap="12">
        <NGridItem>
          <NFormItem label="排序">
            <NInputNumber v-model:value="moduleForm.sortOrder" :min="0" :max="99" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="启用状态">
            <NSwitch v-model:value="moduleForm.enabled" />
          </NFormItem>
        </NGridItem>
      </NGrid>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="moduleModalShow = false">取消</NButton>
        <NButton type="primary" @click="saveModule">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.taxonomy-page {
  display: grid;
  gap: 16px;
}
.module-list {
  display: grid;
  gap: 8px;
}
.module-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 8px;
  background: rgba(128, 128, 128, 0.08);
}
.module-info {
  display: grid;
  gap: 2px;
}
.module-desc {
  font-size: 12px;
}
</style>
