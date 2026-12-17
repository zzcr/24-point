<script setup lang="ts">
import { ref } from 'vue';
import { NButton, NCard, NForm, NFormItem, NInput, NText, useMessage } from 'naive-ui';
import { ApiError } from '../api/client';
import { useSessionStore } from '../stores/session';

const session = useSessionStore();
const message = useMessage();
const password = ref('');
const submitting = ref(false);

async function login() {
  if (!password.value) {
    message.warning('请输入管理口令');
    return;
  }
  submitting.value = true;
  try {
    await session.login(password.value);
    password.value = '';
    message.success('登录成功');
  } catch (error) {
    if (error instanceof ApiError && error.status === 429) {
      message.error('尝试过多，请稍后再试');
    } else {
      message.error('口令不正确');
    }
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <NCard title="管理员登录" class="login">
    <NText depth="3">仅运营者本人使用。儿童端无账号、进度只存本机。</NText>
    <NForm class="form" @submit.prevent="login">
      <NFormItem label="管理口令" path="password">
        <NInput
          v-model:value="password"
          type="password"
          show-password-on="click"
          autocomplete="current-password"
          placeholder="请输入管理口令"
          @keyup.enter="login"
        />
      </NFormItem>
      <NButton type="primary" block :loading="submitting" @click="login">登录</NButton>
    </NForm>
  </NCard>
</template>

<style scoped>
.login {
  max-width: 420px;
  margin: 64px auto;
}
.form {
  margin-top: 16px;
}
</style>
