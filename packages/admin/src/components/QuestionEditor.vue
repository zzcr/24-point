<script setup lang="ts">
import { reactive, ref, watch } from 'vue';
import {
  NButton,
  NCheckbox,
  NCheckboxGroup,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NInput,
  NModal,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpace,
  useMessage,
  type FormRules,
} from 'naive-ui';
import {
  GRADE_BANDS,
  GRADE_BAND_LABELS,
  QuizQuestionInputSchema,
  type GradeBand,
  type QuestionStatus,
  type QuizQuestion,
  type QuizQuestionInput,
} from '@starsprout/shared';

const props = defineProps<{ show: boolean; editing: QuizQuestion | null }>();
const emit = defineEmits<{
  'update:show': [boolean];
  save: [input: QuizQuestionInput, editing: QuizQuestion | null];
}>();

const message = useMessage();
const formRef = ref<InstanceType<typeof NForm> | null>(null);
const form = reactive({
  tier: 'starter' as QuizQuestion['tier'],
  kind: '',
  status: 'published' as QuestionStatus,
  gradeBands: ['low', 'mid'] as GradeBand[],
  prompt: '',
  options: ['', '', '', ''],
  correctIndex: 0,
  hint: '',
  explanation: '',
});

const tierOptions = [
  { label: '启蒙入门', value: 'starter' },
  { label: '能力进阶', value: 'medium' },
  { label: '挑战拓展', value: 'master' },
];

const statusOptions = [
  { label: '已发布（前台可见）', value: 'published' },
  { label: '草稿（仅后台可见）', value: 'draft' },
];

const rules: FormRules = {
  prompt: { required: true, message: '题干不能为空', trigger: ['input', 'blur'] },
  hint: { required: true, message: '提示不能为空', trigger: ['input', 'blur'] },
  explanation: { required: true, message: '解析不能为空', trigger: ['input', 'blur'] },
};

watch(
  () => props.show,
  (show) => {
    if (!show) return;
    const q = props.editing;
    form.tier = q?.tier ?? 'starter';
    form.kind = q?.kind ?? '';
    form.status = q?.status ?? 'published';
    form.gradeBands = q?.gradeBands && q.gradeBands.length > 0 ? [...q.gradeBands] : ['low', 'mid'];
    form.prompt = q?.prompt ?? '';
    form.options = q ? [...q.options] : ['', '', '', ''];
    form.correctIndex = q?.correctIndex ?? 0;
    form.hint = q?.hint ?? '';
    form.explanation = q?.explanation ?? '';
  },
);

async function save() {
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }
  if (form.gradeBands.length === 0) {
    message.warning('请至少勾选一个适用学段');
    return;
  }
  const parsed = QuizQuestionInputSchema.safeParse({
    tier: form.tier,
    kind: form.kind || 'fact',
    status: form.status,
    gradeBands: form.gradeBands,
    prompt: form.prompt,
    options: form.options,
    correctIndex: form.correctIndex,
    hint: form.hint,
    explanation: form.explanation,
    extra: props.editing?.extra ?? {},
  });
  if (!parsed.success) {
    message.error('保存失败，请检查字段是否完整（四个选项都不能为空）');
    return;
  }
  emit('save', parsed.data, props.editing);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="editing ? '编辑题目' : '新建题目'"
    style="width: min(720px, calc(100vw - 32px))"
    @update:show="(v: boolean) => emit('update:show', v)"
  >
    <NForm ref="formRef" :model="form" :rules="rules" label-placement="top">
      <NGrid :cols="3" :x-gap="12">
        <NGridItem>
          <NFormItem label="难度" path="tier">
            <NSelect v-model:value="form.tier" :options="tierOptions" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="发布状态" path="status">
            <NSelect v-model:value="form.status" :options="statusOptions" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="题型标签 kind" path="kind">
            <NInput v-model:value="form.kind" placeholder="如 poetry / element / cell" />
          </NFormItem>
        </NGridItem>
      </NGrid>
      <NFormItem label="适用学段（控制按年级筛选范围）">
        <NCheckboxGroup v-model:value="form.gradeBands">
          <NSpace :size="16" wrap>
            <NCheckbox v-for="band in GRADE_BANDS" :key="band" :value="band" :label="GRADE_BAND_LABELS[band]" />
          </NSpace>
        </NCheckboxGroup>
      </NFormItem>
      <NFormItem label="题干" path="prompt">
        <NInput v-model:value="form.prompt" type="textarea" :autosize="{ minRows: 2 }" />
      </NFormItem>
      <NFormItem label="选项（单选标记正确答案）">
        <NRadioGroup v-model:value="form.correctIndex" class="options">
          <div v-for="(_, i) in form.options" :key="i" class="option-row">
            <NRadio :value="i">{{ 'ABCD'[i] }}</NRadio>
            <NInput v-model:value="form.options[i]" :placeholder="`选项 ${'ABCD'[i]}`" class="option-input" />
          </div>
        </NRadioGroup>
      </NFormItem>
      <NFormItem label="提示" path="hint">
        <NInput v-model:value="form.hint" type="textarea" :autosize="{ minRows: 2 }" />
      </NFormItem>
      <NFormItem label="解析" path="explanation">
        <NInput v-model:value="form.explanation" type="textarea" :autosize="{ minRows: 2 }" />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" @click="save">{{ editing ? '保存修改' : '创建题目' }}</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.options {
  display: grid;
  gap: 8px;
  width: 100%;
}
.option-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.option-input {
  flex: 1;
}
</style>
